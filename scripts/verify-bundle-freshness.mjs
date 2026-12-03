/**
 * 产物新鲜度守卫。
 *
 * 判定只看内容 SHA-256：
 *   ① 部署目录 client.js 必须匹配 client.js.sha 里的部署指纹；
 *   ② 仓库 lib/client.js 与 dist/client.js 内容必须一致；
 *   ③ 仓库 lib/client.js 与部署目录 client.js 内容必须一致（软链同理）。
 *
 * mtime 只作为诊断信息：重新构建可以产生字节完全相同的新文件，不能据此判红。
 * 未安装部署目录时 NOT_APPLICABLE；已安装但缺文件、指纹不符或内容漂移均失败。
 * 副作用：只读。不修改任何文件。
 */
import { readFileSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

// 仓库根从脚本自身位置推导，换机器/换目录不再失效。
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO_LIB = join(REPO, 'lib')
const DIST = join(REPO, 'dist')
const DEPLOY_ROOT = join(homedir(), '.dsh/profiles/desktop/node_modules/dsh-zcode-ui')
const DEPLOY_LIB = join(DEPLOY_ROOT, 'lib')

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const fail = (msg, fix) => {
  console.error(`✗ ${msg}`)
  console.error(`  修复：${fix}`)
  process.exitCode = 1
}
const requireFile = (file, fix) => {
  if (existsSync(file)) return true
  fail(`缺少产物：${file}`, fix)
  return false
}

if (!existsSync(DEPLOY_ROOT)) {
  console.log('NOT_APPLICABLE: 部署目录不存在（本机未装此插件）')
  process.exit(0)
}

const repoClient = join(REPO_LIB, 'client.js')
const distClient = join(DIST, 'client.js')
const deployClient = join(DEPLOY_LIB, 'client.js')
const deploySha = join(DEPLOY_LIB, 'client.js.sha')
const hasRepo = requireFile(repoClient, 'npm run build && npm run sync:repo')
const hasDist = requireFile(distClient, 'pnpm run build')
const hasDeploy = requireFile(deployClient, 'npm run build && npm run sync:repo')

// ① 部署目录的指纹必须自洽。
if (!requireFile(deploySha, 'npm run build && npm run sync:repo')) {
  // 缺指纹已经记失败，继续检查其余内容，一次报全。
} else {
  try {
    const recorded = JSON.parse(readFileSync(deploySha, 'utf8'))
    if (typeof recorded.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(recorded.sha256)) {
      fail('client.js.sha 缺少有效的 sha256 字段', 'npm run build && npm run sync:repo')
    } else if (hasDeploy) {
      const actual = sha(deployClient)
      if (actual !== recorded.sha256) {
        fail(`部署产物与指纹不符——页面加载的可能不是最新构建\n    指纹记录 ${recorded.sha256.slice(0, 16)}…（${recorded.builtAt}）\n    实际计算 ${actual.slice(0, 16)}…`,
          'npm run build && npm run sync:repo  然后重启应用')
      } else {
        console.log(`✓ 部署产物指纹自洽：${actual.slice(0, 16)}…（构建于 ${recorded.builtAt}）`)
      }
    }
  } catch (error) {
    fail(`client.js.sha 无法读取：${error.message}`, 'npm run build && npm run sync:repo')
  }
}

// ②③ 内容必须一致；相同 SHA 即通过，不用 mtime 制造假红。
if (hasRepo && hasDist) {
  const repoHash = sha(repoClient)
  const distHash = sha(distClient)
  if (repoHash !== distHash) {
    fail(`dist/client.js 与 lib/client.js 内容不同（${distHash.slice(0, 16)}… vs ${repoHash.slice(0, 16)}…）`,
      'npm run build && npm run sync:repo')
  } else {
    console.log(`✓ lib/ 与 dist/ 内容 SHA-256 一致：${repoHash.slice(0, 16)}…`)
  }
  const distMtime = statSync(distClient).mtimeMs
  const libMtime = statSync(repoClient).mtimeMs
  if (distMtime > libMtime + 1000) {
    console.log(`· 诊断：dist/client.js 的 mtime 比 lib/ 新 ${Math.round((distMtime - libMtime) / 1000)}s，但内容 SHA 相同，不作为失败条件`)
  }
}

if (hasRepo && hasDeploy) {
  const repoHash = sha(repoClient)
  const deployHash = sha(deployClient)
  if (repoHash !== deployHash) {
    fail(`仓库 lib/ 与部署目录 client.js 不一致（${repoHash.slice(0, 16)}… vs ${deployHash.slice(0, 16)}…）`,
      'npm run build && npm run sync:repo')
  } else {
    console.log(`✓ 仓库 lib/ 与部署目录内容 SHA-256 一致：${repoHash.slice(0, 16)}…`)
  }
}

if (process.exitCode === 1) {
  assert.fail('产物新鲜度检查未通过（见上方修复建议）')
}
console.log('\n✓ 产物新鲜度检查通过：当前部署的就是最新构建')
