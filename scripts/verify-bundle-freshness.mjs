/**
 * 产物新鲜度守卫（A2 分离后）。
 *
 * 仓库检查（任何环境硬失败）：
 *   ① dist/client.js 与 lib/client.js 必须存在且内容 SHA-256 一致。
 *
 * 部署检查（默认只报告，--require 才硬失败）：
 *   ② 部署目录不存在 → NOT_APPLICABLE；
 *   ③ 部署 client.js 必须匹配 client.js.sha；
 *   ④ 仓库 lib/client.js 与部署 client.js 内容必须一致。
 *
 * mtime 只作为诊断信息。部署漂移的修复必须走显式 deploy 审批，不能用 sync:repo 代替。
 * 副作用：只读。不修改任何文件。
 */
import { readFileSync, statSync, existsSync, realpathSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const DEPLOY_ROOT = join(homedir(), '.dsh/profiles/desktop/node_modules/dsh-zcode-ui')
export const DEPLOY_DRIFT_MESSAGE = '仓库产物已同步；部署位仍是旧版。需要显式 deploy 审批后同步。'

const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex')

export function verifyBundleFreshness({ repo = REPO, deployRoot = DEPLOY_ROOT, requireDeployment = false } = {}) {
  const errors = []
  const warnings = []
  const notes = []
  const repoClient = join(repo, 'lib/client.js')
  const distClient = join(repo, 'dist/client.js')
  const deployClient = join(deployRoot, 'lib/client.js')
  const deploySha = join(deployRoot, 'lib/client.js.sha')
  let repoSynced = false
  let deploymentStatus = 'current'

  if (!existsSync(repoClient)) errors.push(`缺少仓库产物：${repoClient}；修复：npm run build && npm run sync:repo`)
  if (!existsSync(distClient)) errors.push(`缺少构建产物：${distClient}；修复：npm run build`)
  if (existsSync(repoClient) && existsSync(distClient)) {
    const repoHash = sha(repoClient)
    const distHash = sha(distClient)
    if (repoHash !== distHash) {
      errors.push(`dist/client.js 与 lib/client.js 内容不同（${distHash.slice(0, 16)}… vs ${repoHash.slice(0, 16)}…）；修复：npm run build && npm run sync:repo`)
    } else {
      repoSynced = true
      notes.push(`✓ lib/ 与 dist/ 内容 SHA-256 一致：${repoHash.slice(0, 16)}…`)
      const distMtime = statSync(distClient).mtimeMs
      const libMtime = statSync(repoClient).mtimeMs
      if (distMtime > libMtime + 1000) {
        notes.push(`· 诊断：dist/client.js 的 mtime 比 lib/ 新 ${Math.round((distMtime - libMtime) / 1000)}s，但内容 SHA 相同，不作为失败条件`)
      }
    }
  }

  if (!existsSync(deployRoot)) {
    deploymentStatus = 'not-applicable'
    notes.push('NOT_APPLICABLE: 部署目录不存在（本机未装此插件）')
  } else {
    const deploymentProblems = []
    if (!existsSync(deployClient)) {
      deploymentProblems.push('部署目录缺少 lib/client.js')
    } else if (!existsSync(deploySha)) {
      deploymentProblems.push('部署目录缺少 lib/client.js.sha')
    } else {
      try {
        const recorded = JSON.parse(readFileSync(deploySha, 'utf8'))
        if (typeof recorded.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(recorded.sha256)) {
          deploymentProblems.push('部署 client.js.sha 缺少有效的 sha256 字段')
        } else {
          const actual = sha(deployClient)
          if (actual !== recorded.sha256) {
            deploymentProblems.push(`部署产物与指纹不符（记录 ${recorded.sha256.slice(0, 16)}… / 实际 ${actual.slice(0, 16)}…）`)
          } else {
            notes.push(`✓ 部署产物指纹自洽：${actual.slice(0, 16)}…（构建于 ${recorded.builtAt}）`)
          }
        }
      } catch (error) {
        deploymentProblems.push(`部署 client.js.sha 无法读取：${error.message}`)
      }
    }

    if (existsSync(repoClient) && existsSync(deployClient)) {
      const repoHash = sha(repoClient)
      const deployHash = sha(deployClient)
      if (repoHash !== deployHash) {
        deploymentProblems.push(`仓库 lib/ 与部署目录 client.js 不一致（${repoHash.slice(0, 16)}… vs ${deployHash.slice(0, 16)}…）`)
      }
    }

    if (deploymentProblems.length > 0) {
      deploymentStatus = 'stale'
      for (const problem of deploymentProblems) warnings.push(`⚠ ${problem}`)
      if (repoSynced) warnings.push(`⚠ ${DEPLOY_DRIFT_MESSAGE}`)
      if (requireDeployment) {
        for (const problem of deploymentProblems) errors.push(`${problem}；需要显式 deploy 审批后同步`)
      }
    } else {
      notes.push('✓ 仓库 lib/ 与部署目录内容 SHA-256 一致')
    }
  }

  const ok = errors.length === 0
  const status = !ok ? 'FAIL' : deploymentStatus === 'not-applicable' ? 'NOT_APPLICABLE' : 'PASS'
  if (ok && deploymentStatus === 'stale') notes.push('✓ 仓库产物检查通过；部署漂移仅报告（未阻断）')
  return { ok, status, errors, warnings, notes, repoSynced, deploymentStatus }
}

const isMain = process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
if (isMain) {
  const result = verifyBundleFreshness({ requireDeployment: process.argv.includes('--require') })
  for (const note of result.notes) console.log(note)
  for (const warning of result.warnings) console.warn(warning)
  for (const error of result.errors) console.error(`✗ ${error}`)
  if (!result.ok) process.exit(1)
  if (result.deploymentStatus === 'not-applicable') console.log('\n✓ 仓库产物检查通过；部署检查 NOT_APPLICABLE')
  else if (result.deploymentStatus === 'stale') console.log('\n✓ 仓库产物已同步；部署漂移仅报告（未阻断）')
  else console.log('\n✓ 产物新鲜度检查通过：仓库产物已同步，部署位一致')
}
