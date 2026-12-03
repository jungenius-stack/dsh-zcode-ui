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

const REPO = fileURLToPath(new URL('../', import.meta.url))

const candidates = [
  process.env.DCU_DSH_BIN,
  '/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh',
].filter(candidate => candidate !== undefined && candidate !== '')
const cli = candidates.find(candidate => existsSync(candidate))
if (cli === undefined) {
  console.error('找不到 dsh CLI：请设置 DCU_DSH_BIN 指向一个可用的 dsh。')
  process.exit(1)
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
  console.error(`无法从 \`${cli} --version\` 读到版本号，实测输出：${`${versionResult.stdout ?? ''}${versionResult.stderr ?? ''}`.trim()}`)
  process.exit(1)
}
console.log(`宿主 CLI：${cli}\n宿主机版本：${reported}`)

const packDir = mkdtempSync(path.join(tmpdir(), 'dcu-gate-host-'))

// 先构建再打包：tarball 的 lib/ 来自 dist/，src 改动后不 build 就打包，测的会是旧 bundle。
console.log('构建插件（npm run build）…')
const build = spawnSync('npm', ['run', 'build'], { cwd: REPO, encoding: 'utf8', stdio: 'inherit' })
if (build.status !== 0) {
  console.error('构建失败，中止活宿主门禁。')
  process.exit(build.status ?? 1)
}

console.log('在隔离 staging 打包（产物取自 dist/，不读仓库 lib/）…')
let packed
try {
  packed = packStaging({ repo: REPO, outDir: packDir })
} catch (error) {
  console.error(`打包失败：${error.message}`)
  process.exit(1)
}
const tarball = packed.tarball
if (!existsSync(tarball)) {
  console.error(`未生成 tarball：${tarball}`)
  process.exit(1)
}

const sha256 = buffer => createHash('sha256').update(buffer).digest('hex')
const tarballSha = sha256(readFileSync(tarball))
const distClient = path.join(REPO, 'dist', 'client.js')
const distClientSha = sha256(readFileSync(distClient))
const inner = spawnSync('tar', ['-xOf', tarball, 'package/lib/client.js'], {
  encoding: 'buffer',
  maxBuffer: 64 * 1024 * 1024,
})
if (inner.status !== 0 || !inner.stdout) {
  console.error(`无法从 tarball 读取 package/lib/client.js：${`${inner.stderr ?? ''}`.slice(0, 400)}`)
  process.exit(1)
}
const innerClientSha = sha256(inner.stdout)

console.log(`产物：${tarball}`)
console.log(`  tarball SHA-256（容器）：${tarballSha}`)
console.log(`  dist/client.js SHA-256：${distClientSha}`)
console.log(`  tarball 内 client.js SHA-256：${innerClientSha}`)
if (distClientSha !== innerClientSha) {
  console.error('✗ dist/client.js 与 tarball 内 client.js 不一致：打到了旧产物，中止活宿主门禁。')
  process.exit(1)
}
console.log('✓ dist/client.js 与 tarball 内 client.js SHA 一致（tarball 容器摘要见上）')
console.log('\n运行 compat harness（隔离宿主，约 1～2 分钟）…\n')

const result = spawnSync(process.execPath, ['scripts/run-compat-host.mjs'], {
  cwd: REPO,
  stdio: 'inherit',
  env: { ...process.env, DCU_DSH_BIN: cli, DCU_E2E_TARBALL: tarball, DCU_E2E_VERSION: reported },
})
process.exit(result.status ?? 1)
