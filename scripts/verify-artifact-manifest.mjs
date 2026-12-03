/**
 * 包级产物 manifest 门禁（2026-12-03，阶段 1.4）。
 *
 * 用同一份运行时文件清单（scripts/lib/runtime-files.mjs）校验四个位置：
 *
 *   dist/           构建产物（lib/ 映射为 lib/*，client.js.sha 由 dist 现算）
 *   仓库根           lib/ + assets/ + locale/ + 静态条目 + package.json
 *   部署实体目录      活动 DSH 部署位（软链形态跳过）
 *   release tarball  隔离 staging 打包产物内的 package/
 *
 * 判定规则：
 *   - dist 与仓库不一致      → 失败，提示 npm run sync:repo
 *   - 仓库与部署位不一致      → 默认仅报告；--require 才失败（发布 lane 用）
 *   - tarball 与 dist 不一致  → 失败
 *
 * lib/client.js.sha 按 JSON 内的 sha256 + bytes 比较（builtAt 是构建时钟，
 * 重跑构建会变但内容不变），详见 scripts/lib/artifact-manifest.mjs。
 *
 * 用法:
 *   node scripts/verify-artifact-manifest.mjs [--repo <path>] [--deploy <path>]
 *     [--tarball <path>] [--require] [--json] [--no-files]
 *
 *   --repo      仓库根，默认取本脚本上一级（不写死路径）
 *   --deploy    部署位，默认 $DCU_DEPLOY_DIR 或 ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui
 *   --tarball   现成 tarball；省略时在隔离 staging 现打一个（产物取自 dist/）
 *   --require   仓库与部署位不一致时硬失败
 *   --json      只输出 JSON（含四个 manifest 的逐文件 SHA）
 *   --no-files  文本输出省略逐文件明细（默认输出）
 */
import { existsSync, lstatSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  compareManifests,
  formatComparison,
  formatManifest,
  manifestFromDir,
  manifestFromDist,
  manifestFromTarball,
} from './lib/artifact-manifest.mjs'
import { packStaging } from './pack-staging.mjs'

const VALUE_FLAGS = new Set(['--repo', '--deploy', '--tarball'])
const BOOL_FLAGS = new Set(['--require', '--json', '--no-files'])

function fail(message, code = 2) {
  console.error(`✗ ${message}`)
  process.exit(code)
}

function parseArgs(argv) {
  const values = {}
  const flags = new Set()
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (VALUE_FLAGS.has(token)) {
      const value = argv[i + 1]
      if (value === undefined || value.startsWith('--')) fail(`${token} 缺少取值`)
      values[token] = value
      i += 1
    } else if (BOOL_FLAGS.has(token)) {
      flags.add(token)
    } else {
      fail(token.startsWith('-') ? `未知开关：${token}` : `未知位置参数：${token}`)
    }
  }
  return { values, flags }
}

function describeDiff(diff, labels) {
  const lines = []
  for (const path of diff.added) lines.push(`  ${labels.added}：${path}`)
  for (const path of diff.removed) lines.push(`  ${labels.removed}：${path}`)
  for (const path of diff.changed) lines.push(`  ${labels.changed}：${path}`)
  return lines
}

const { values, flags } = parseArgs(process.argv.slice(2))
const json = flags.has('--json')
const requireDeploy = flags.has('--require')
const showFiles = !flags.has('--no-files')

const repo = resolve(values['--repo'] ?? join(dirname(fileURLToPath(import.meta.url)), '..'))
const deployPath = resolve(
  values['--deploy']
  ?? process.env.DCU_DEPLOY_DIR
  ?? join(homedir(), '.dsh/profiles/desktop/node_modules/dsh-zcode-ui'),
)

function main() {
  if (!existsSync(repo)) fail(`仓库不存在：${repo}`)

  let packDir
  try {
    const distManifest = manifestFromDist('dist', repo)
    const repoManifest = manifestFromDir('repo', repo, { source: repo })

    let deployManifest = null
    let deployState = { path: deployPath, present: false, symlink: false }
    if (existsSync(deployPath)) {
      deployState = { path: deployPath, present: true, symlink: lstatSync(deployPath).isSymbolicLink() }
      if (!deployState.symlink) {
        deployManifest = manifestFromDir('deploy', deployPath)
      }
    }

    let tarball = values['--tarball'] !== undefined ? resolve(values['--tarball']) : undefined
    if (tarball === undefined) {
      packDir = mkdtempSync(join(tmpdir(), 'dcu-manifest-pack-'))
      tarball = packStaging({ repo, outDir: packDir }).tarball
    }
    if (!existsSync(tarball)) {
      console.error(`✗ tarball 不存在：${tarball}`)
      return 1
    }
    const tarballManifest = manifestFromTarball('tarball', tarball)

    const distVsRepo = compareManifests(repoManifest, distManifest)
    const tarballVsDist = compareManifests(distManifest, tarballManifest)
    const repoVsDeploy = deployManifest === null ? null : compareManifests(repoManifest, deployManifest)

    const failures = []
    if (!distVsRepo.equal) {
      failures.push({
        id: 'dist-vs-repo',
        message: 'dist/ 与仓库 lib/ 不一致（可能只构建未同步）',
        hint: 'npm run sync:repo',
        detail: describeDiff(distVsRepo, {
          added: '仓库缺失（dist 有）',
          removed: '仓库多出（dist 无）',
          changed: '内容不同',
        }),
      })
    }
    if (!tarballVsDist.equal) {
      failures.push({
        id: 'tarball-vs-dist',
        message: 'tarball 内 package/ 与 dist/ 不一致（打到了旧产物）',
        hint: '重新运行 npm run gate:host 或 npm run release:prepare',
        detail: describeDiff(tarballVsDist, {
          added: 'tarball 多出',
          removed: 'tarball 缺失',
          changed: '内容不同',
        }),
      })
    }
    if (requireDeploy && repoVsDeploy !== null && !repoVsDeploy.equal) {
      failures.push({
        id: 'repo-vs-deploy',
        message: '仓库与部署实体目录不一致（--require）',
        hint: 'npm run deploy（先 dry-run，确认后加 --apply 与审批记录）',
        detail: describeDiff(repoVsDeploy, {
          added: '部署位多出',
          removed: '部署位缺失',
          changed: '内容不同',
        }),
      })
    }

    const ok = failures.length === 0

    if (json) {
      console.log(JSON.stringify({
        ok,
        schemaVersion: distManifest.schemaVersion,
        require: requireDeploy,
        repo,
        deploy: deployState,
        tarball,
        manifests: {
          dist: distManifest,
          repo: repoManifest,
          deploy: deployManifest,
          tarball: tarballManifest,
        },
        comparisons: { distVsRepo, repoVsDeploy, tarballVsDist },
        failures,
      }, null, 2))
      return ok ? 0 : 1
    }

    console.log('== 包级产物 manifest ==\n')
    console.log(formatManifest(distManifest, { files: showFiles }))
    console.log('')
    console.log(formatManifest(repoManifest, { files: showFiles }))
    console.log('')
    if (deployManifest !== null) {
      console.log(formatManifest(deployManifest, { files: showFiles }))
    } else if (!deployState.present) {
      console.log(`[deploy] 部署位不存在，跳过：${deployState.path}`)
    } else {
      console.log(`[deploy] 部署位是软链，天然同源，跳过：${deployState.path}`)
    }
    console.log('')
    console.log(formatManifest(tarballManifest, { files: showFiles }))

    console.log('\n== 判定 ==')
    const mark = diff => (diff.equal ? '✓' : '✗')
    const printEquivalent = diff => {
      for (const item of diff.equivalent) console.log(`  · 等价差异：${item.path}（${item.detail}）`)
    }
    console.log(`${mark(distVsRepo)} dist/ ↔ 仓库 lib/：${formatComparison(distVsRepo)}`)
    printEquivalent(distVsRepo)
    console.log(`${mark(tarballVsDist)} tarball ↔ dist/：${formatComparison(tarballVsDist)}`)
    printEquivalent(tarballVsDist)
    if (repoVsDeploy === null) {
      console.log('· 仓库 ↔ 部署位：跳过（无实体部署目录）')
    } else if (repoVsDeploy.equal) {
      console.log(`✓ 仓库 ↔ 部署位：${formatComparison(repoVsDeploy)}`)
      printEquivalent(repoVsDeploy)
    } else if (requireDeploy) {
      console.log(`✗ 仓库 ↔ 部署位：${formatComparison(repoVsDeploy)}（--require 硬失败）`)
    } else {
      console.log(`⚠ 仓库 ↔ 部署位：${formatComparison(repoVsDeploy)}（默认仅报告；发布 lane 加 --require 硬失败）`)
    }

    if (repoVsDeploy !== null && !repoVsDeploy.equal && !requireDeploy) {
      for (const line of describeDiff(repoVsDeploy, {
        added: '部署位多出',
        removed: '部署位缺失',
        changed: '内容不同',
      })) console.log(line)
    }
    if (!ok) {
      console.log('')
      for (const failure of failures) {
        console.log(`✗ ${failure.message}`)
        console.log(`  → ${failure.hint}`)
        for (const line of failure.detail) console.log(line)
      }
      return 1
    }
    console.log('\n✓ 包级产物 manifest 通过')
    return 0
  } finally {
    if (packDir !== undefined) rmSync(packDir, { recursive: true, force: true })
  }
}

process.exitCode = main()
