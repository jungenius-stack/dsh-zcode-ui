/**
 * 重型档：把 compat harness 包成一条命令。
 *
 *   npm run gate:host
 *
 * 与 `scripts/gate.mjs` 的分工：那个是**每次提交都跑**的快速档；这个是**只在改动宿主交互时
 * 才跑**的重型档——它会构建、在隔离 staging 打包、装进隔离 DSH_HOME、起一个真实 `dsh web`，
 * 再跑四个活宿主脚本（约 1～2 分钟）。
 *
 * 打包口径（2026-12-03，阶段 1.3）：
 *   - 复用 scripts/pack-staging.mjs，tarball 的 lib/ 逐文件取自当前 dist/；
 *   - **不读仓库 lib/**，不写活动部署位；
 *   - 打包后校验 dist/client.js 与 tarball 内 client.js 的 SHA-256 一致，否则中止。
 *
 * 结果口径（2026-12-03，阶段 1.7）：
 *   - 与 gate.mjs 共用 PASS / FAIL / SKIP / NOT_APPLICABLE / BLOCKED 模型；
 *   - 解析 compat harness 的 checks：出现「⚠ 跳过」即 SKIP，未命中允许清单就阻断；
 *   - 允许清单见 scripts/lane-allowlist.json（必须带理由与到期日）。
 *
 * 前置条件（详见 docs/KNOWN-ISSUES.md §5 / §10）：
 *   - Node 22.22.x：**不要**把 DSH 自带的 Node 24 放到 PATH 前面，它在 macOS 上加载不了 rolldown 原生绑定；
 *   - 已安装 Playwright 自带的 Chromium：`./node_modules/.bin/playwright install chromium`；
 *   - 能找到 dsh CLI：默认取 DSH 桌面版 App 内的 CLI，可用环境变量 DCU_DSH_BIN 覆盖。
 *
 * 版本不写死：直接读 `<cli> --version`（宿主版本就是它报的值）。
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { packStaging } from './pack-staging.mjs'
import {
  STATUS,
  compatChecksToResults,
  formatSummary,
  loadAllowlist,
  makeResult,
  summarize,
} from './lib/lane-result.mjs'

const REPO = fileURLToPath(new URL('../', import.meta.url))
const results = []
const add = (check, status, reason) => results.push(makeResult({ lane: 'gate-host', check, status, reason }))
const lastLines = (text, count = 8) => text.trim().split('\n').slice(-count).join(' | ')

function finish() {
  let allowlist
  try {
    allowlist = loadAllowlist(REPO)
  } catch (error) {
    console.error(`✗ 允许清单不可用：${error.message}`)
    process.exit(1)
  }
  const summary = summarize(results, { allowlist })
  console.log(formatSummary(summary))
  process.exit(summary.exitCode)
}

const candidates = [
  process.env.DCU_DSH_BIN,
  '/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh',
].filter(candidate => candidate !== undefined && candidate !== '')
const cli = candidates.find(candidate => existsSync(candidate))
if (cli === undefined) {
  add('dsh-cli', STATUS.FAIL, '找不到 dsh CLI：请设置 DCU_DSH_BIN 指向一个可用的 dsh')
  finish()
}

const versionResult = spawnSync(cli, ['--version'], { encoding: 'utf8' })
// 桌面 CLI 是 Electron 垫片：在被其它 App 环境变量污染（NODE_OPTIONS/ELECTRON_RUN_AS_NODE）时
// 会先往 stderr 打一行 ERROR 再输出版本。因此不能取「最后一行」，要扫全部行找版本号。
const reported = `${versionResult.stdout ?? ''}`
  .split('\n')
  .map(line => line.trim())
  .filter(line => /^\d+\.\d+\.\d+/.test(line))
  .pop() ?? ''
if (!/^\d+\.\d+\.\d+/.test(reported)) {
  add('dsh-version', STATUS.FAIL, `无法从 \`${cli} --version\` 读到版本号：${`${versionResult.stdout ?? ''}${versionResult.stderr ?? ''}`.trim()}`)
  finish()
}
add('dsh-version', STATUS.PASS, `宿主 ${reported}`)
console.log(`宿主 CLI：${cli}\n宿主机版本：${reported}`)

const packDir = mkdtempSync(path.join(tmpdir(), 'dcu-gate-host-'))

// 先构建再打包：tarball 的 lib/ 来自 dist/，src 改动后不 build 就打包，测的会是旧 bundle。
console.log('构建插件（npm run build）…')
const build = spawnSync('npm', ['run', 'build'], { cwd: REPO, encoding: 'utf8', stdio: 'inherit' })
if (build.status !== 0) {
  add('build', STATUS.FAIL, `npm run build 退出 ${build.status ?? 'unknown'}`)
  finish()
}
add('build', STATUS.PASS, 'npm run build')

console.log('在隔离 staging 打包（产物取自 dist/，不读仓库 lib/）…')
let packed
try {
  packed = packStaging({ repo: REPO, outDir: packDir })
} catch (error) {
  add('pack', STATUS.FAIL, `打包失败：${error.message}`)
  finish()
}
add('pack', STATUS.PASS, 'pack-staging')
const tarball = packed.tarball
if (!existsSync(tarball)) {
  add('tarball-exists', STATUS.FAIL, `未生成 tarball：${tarball}`)
  finish()
}
add('tarball-exists', STATUS.PASS, tarball)

const sha256 = buffer => createHash('sha256').update(buffer).digest('hex')
const tarballSha = sha256(readFileSync(tarball))
const distClient = path.join(REPO, 'dist', 'client.js')
const distClientSha = sha256(readFileSync(distClient))
const inner = spawnSync('tar', ['-xOf', tarball, 'package/lib/client.js'], {
  encoding: 'buffer',
  maxBuffer: 64 * 1024 * 1024,
})
if (inner.status !== 0 || !inner.stdout) {
  add('tarball-client-sha', STATUS.FAIL, `无法从 tarball 读取 package/lib/client.js：${`${inner.stderr ?? ''}`.slice(0, 400)}`)
  finish()
}
const innerClientSha = sha256(inner.stdout)

console.log(`产物：${tarball}`)
console.log(`  tarball SHA-256（容器）：${tarballSha}`)
console.log(`  dist/client.js SHA-256：${distClientSha}`)
console.log(`  tarball 内 client.js SHA-256：${innerClientSha}`)
if (distClientSha !== innerClientSha) {
  add('tarball-client-sha', STATUS.FAIL, `dist/client.js ${distClientSha} 与 tarball 内 ${innerClientSha} 不一致`)
  finish()
}
add('tarball-client-sha', STATUS.PASS, `dist/client.js 与 tarball 内 client.js 均为 ${distClientSha}`)
console.log('✓ dist/client.js 与 tarball 内 client.js SHA 一致（tarball 容器摘要见上）')
console.log('\n运行 compat harness（隔离宿主，约 1～2 分钟）…\n')

const reportDir = mkdtempSync(path.join(tmpdir(), 'dcu-gate-host-report-'))
const reportPath = path.join(reportDir, 'compat-report.json')
const result = spawnSync(process.execPath, ['scripts/run-compat-host.mjs'], {
  cwd: REPO,
  stdio: 'inherit',
  env: {
    ...process.env,
    DCU_DSH_BIN: cli,
    DCU_E2E_TARBALL: tarball,
    DCU_E2E_VERSION: reported,
    DCU_E2E_REPORT: reportPath,
  },
})
if (result.status !== 0) {
  add('compat-harness', STATUS.FAIL, `run-compat-host 退出 ${result.status ?? 'unknown'}`)
  finish()
}

if (!existsSync(reportPath)) {
  add('compat-report', STATUS.BLOCKED, `未生成 compat 报告：${reportPath}`)
  finish()
}
let report
try {
  report = JSON.parse(readFileSync(reportPath, 'utf8'))
} catch (error) {
  add('compat-report', STATUS.BLOCKED, `compat 报告不是合法 JSON：${error.message}`)
  finish()
}

const checks = Array.isArray(report.checks) ? report.checks : []
if (checks.length === 0) {
  add('compat-checks', STATUS.BLOCKED, 'compat 报告没有任何 checks')
  finish()
}
results.push(...compatChecksToResults(checks))

const pageErrors = Array.isArray(report.pageErrors) ? report.pageErrors : []
if (pageErrors.length > 0) {
  add('page-errors', STATUS.FAIL, JSON.stringify(pageErrors).slice(0, 500))
}
if (report.failure) {
  add('compat-failure', STATUS.FAIL, String(report.failure).split('\n')[0])
}

finish()
