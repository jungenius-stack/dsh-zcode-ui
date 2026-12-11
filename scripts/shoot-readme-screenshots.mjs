#!/usr/bin/env node
/**
 * 用隔离宿主重拍 README 截图（2026-12-10）。
 *
 * ## 为什么写这个
 *
 * README 里六张截图是 2026-10-18 / 10-29 拍的，比 2.3.13 落后近两个月；其中两张
 * 还带着真实账户信息（账户名、余额、五个真实项目名、会话标题、本轮费用与 token 统计）。
 * 本脚本只负责产出**干净的新图**；历史清理是另一件事。
 *
 * ## 怎么保证干净
 *
 * 不碰用户正在跑的 DSH。起一个隔离实例：
 *   - `DSH_HOME` 指向临时目录 → 没有真实项目、没有会话、没有余额
 *   - workspace 也是临时目录
 *   - 用本仓库打包出的 tarball 装插件（不是部署位那份）
 *   - `--port 0` 让宿主自己挑空闲端口，不与用户实例抢
 *
 * 跑完临时目录整个删掉，用户侧零残留。
 *
 * ## 用法
 *
 *   node scripts/shoot-readme-screenshots.mjs
 *   node scripts/shoot-readme-screenshots.mjs --keep      # 保留隔离目录以便排查
 *   node scripts/shoot-readme-screenshots.mjs --tarball=<path>
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const KEEP = process.argv.includes('--keep')
const DSH_BIN = process.env.DCU_DSH_BIN
  ?? '/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh'

const explicitTarball = process.argv.find(a => a.startsWith('--tarball='))?.slice('--tarball='.length)
const version = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).version
const TARBALL = explicitTarball ?? join(REPO, 'dist-artifacts', `dsh-zcode-ui-${version}.tgz`)

if (!existsSync(DSH_BIN)) {
  console.error(`找不到 dsh CLI：${DSH_BIN}`)
  process.exit(2)
}
if (!existsSync(TARBALL)) {
  console.error(`找不到 tarball：${TARBALL}\n先跑 npm run release:prepare`)
  process.exit(2)
}

/**
 * CLI 有两种形态：桌面版 App 的 shell 垫片（直接执行，自己解析 node），
 * 和 npm 安装的 JS 入口（用当前 node 跑）。判据是文件头有没有 node shebang。
 */
function cliCommand(args) {
  let head = ''
  try { head = readFileSync(DSH_BIN, 'utf8').slice(0, 120) } catch { /* 读不到就当垫片 */ }
  const isNodeScript = /^#![^\n]*\bnode\b/.test(head)
  return isNodeScript ? { file: process.execPath, args: [DSH_BIN, ...args] } : { file: DSH_BIN, args }
}

function run(args, env) {
  return new Promise((resolveRun, reject) => {
    const { file, args: commandArgs } = cliCommand(args)
    const child = spawn(file, commandArgs, { cwd: REPO, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', d => { output += d })
    child.stderr.on('data', d => { output += d })
    child.on('error', reject)
    child.on('exit', code => (code === 0 ? resolveRun(output) : reject(new Error(`${args.join(' ')} 失败：\n${output}`))))
  })
}

// 隔离根目录必须 realpath：macOS 的 /var → /private/var 符号链接会让宿主的 cwd 规范化不一致。
const root = realpathSync(mkdtempSync(join(tmpdir(), 'dcu-shots-')))
const home = join(root, 'home')
const workspace = join(root, 'workspace')
mkdirSync(workspace, { recursive: true })
/*
 * 隔离必须同时覆盖两个变量：
 *
 * - `DSH_HOME` 管宿主的 storages / sessions / profiles 安装目录；
 * - `DSH_PROFILE_DIR` 管插件自己读写偏好的位置。
 *
 * 只设 `DSH_HOME` 不够：`workspacePreferencesPath()`（src/workspace-preferences.ts:19）
 * 的默认值是 `resolve(homedir(), '.dsh', 'profiles', 'web')`——用的是 **homedir**，
 * 不读 `DSH_HOME`。2026-12-10 实测：只设 DSH_HOME 时，隔离实例照样渲染出用户
 * 真实的四个项目名（AI短剧学习区 / 免费MiniMax H3项目 / 小短剧 / ai模型测试区），
 * 来源正是 `~/.dsh/profiles/web/.dsh-codex-ui-preferences.json`。
 * 截图前的泄漏断言把这件事拦了下来——这正是它存在的意义。
 */
/*
 * `DCU_SEED_ROUNDS=1` 让测试夹具（scripts/fixtures/compat-panel）往会话里播种
 * 四轮**合成**对话（scripts/fixtures/rounds-session.json，文案全是关于本插件的假对话）。
 * 没有它，隔离实例是空的，README 头图只能截到一个空工作区。
 *
 * 夹具的播种条件是「session.cwd 以 /visual 结尾」，所以演示工作区路径也必须那样收尾。
 */
// 路径必须以 /visual 结尾——夹具（compat-panel/index.mjs 的 shouldSeed）按这个后缀
// 决定要不要播种合成轮次。显示名由下面 seedDemo 里传的 title 决定。
const visualWorkspace = join(root, 'visual')
mkdirSync(visualWorkspace, { recursive: true })
/*
 * 演示工作区的子目录必须先落地：宿主拒绝在不存在的路径上建工作区
 * （实测 workspace/invalid-path: ENOENT）。
 * 名字与 shoot-screenshots.mjs 的 DEMO_WORKSPACES 一一对应；
 * 尾部 `visual` 不能省——夹具（compat-panel 的 shouldSeed）按 `/visual`
 * 后缀决定要不要往会话里播种轮次。
 */
for (const dir of ['ui', 'web', 'cli']) {
  mkdirSync(join(visualWorkspace, dir, 'visual'), { recursive: true })
}
const env = {
  ...process.env,
  DSH_HOME: home,
  DSH_PROFILE_DIR: join(home, 'profiles', 'web'),
  DCU_SEED_ROUNDS: '1',
  // 截图专用夹具：自然对话，而不是 rounds-session.json 里为撑滚动写的测试填充。
  DCU_ROUNDS_FIXTURE: 'readme-screenshots.json',
}

let server
console.log(`隔离宿主：${root}`)
try {
  console.log(`· 安装插件（${version}）…`)
  await run([
    'plugin', '--profile', 'web', 'add',
    TARBALL,
    // 测试夹具插件：它把宿主的 ctx 暴露成 window.__dcuE2E.ctx，截图脚本靠它建
    // 演示工作区与会话（否则隔离实例是空的，只能截到引导页）。
    // 不装它也能跑，只是截出来的界面更空。
    join(REPO, 'scripts', 'fixtures', 'compat-panel'),
  ], env)

  console.log('· 启动 dsh web（自动选端口）…')
  const { file: serverFile, args: serverArgs } = cliCommand(['web', '--no-open', '--port', '0'])
  server = spawn(serverFile, serverArgs, { cwd: workspace, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })

  const url = await new Promise((resolveUrl, reject) => {
    let output = ''
    const timer = setTimeout(() => reject(new Error(`宿主启动超时：\n${output.slice(-800)}`)), 120000)
    const inspect = data => {
      output += data
      const match = output.match(/dsh web: (http:\/\/[^\s]+)/)
      if (match) { clearTimeout(timer); resolveUrl(match[1]) }
    }
    server.stdout.on('data', inspect)
    server.stderr.on('data', inspect)
    server.once('error', error => { clearTimeout(timer); reject(error) })
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`宿主提前退出 ${code}：\n${output.slice(-800)}`)) })
  })
  console.log(`· 已启动：${url}`)

  const outDir = join(REPO, 'assets', 'screenshots')
  const { shoot } = await import('./lib/shoot-screenshots.mjs')
  const written = await shoot({ url, outDir, workspace: visualWorkspace })
  console.log(`\n✓ 产出 ${written.length} 张：`)
  for (const file of written) console.log(`  ${file}`)
} finally {
  if (server !== undefined) {
    server.kill()
    if (server.exitCode === null) await new Promise(r => server.once('exit', r))
  }
  if (KEEP) console.log(`· 保留隔离目录：${root}`)
  else { rmSync(root, { recursive: true, force: true }); console.log('· 隔离目录已清理') }
}
