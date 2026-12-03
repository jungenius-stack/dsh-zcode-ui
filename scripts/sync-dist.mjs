/**
 * 把 dist/ 的构建产物原子同步到仓库 lib/。
 *
 * 为什么需要它：tsdown 的 outDir 是 dist/（2026-10-27），因为 lib/ 是 DSH
 * 实际加载的目录。若构建直接写 lib/，覆写瞬间被 reload 就会读到半截文件
 * → `dsh-zcode-ui: import failed` → web boot 崩。一天内发生过 3 次。
 *
 * 本脚本只做三件事：
 *   1) 校验 dist/client.js 语法（坏了拒绝同步，lib/ 保持上一次的完整产物）；
 *   2) 逐文件 cp 到临时名再 mv -f 覆盖 —— mv 在同一文件系统内是原子的；
 *   3) 写 lib/client.js.sha 产物指纹。
 *
 * **只写 <root>/lib，不写任何部署位。** 部署位由 scripts/deploy.mjs 显式处理；
 * 自 2026-12-03（阶段 1.2）起，同步与部署分离。
 *
 * 用法: node scripts/sync-dist.mjs [--root <repo>]
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, renameSync, copyFileSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clientStamp, clientStampJson } from './lib/runtime-files.mjs'

const args = process.argv.slice(2)
const rootIndex = args.indexOf('--root')
const REPO = rootIndex >= 0 && args[rootIndex + 1]
  ? resolve(args[rootIndex + 1])
  : join(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(REPO, 'dist')
const LIB = join(REPO, 'lib')
const CLIENT = join(DIST, 'client.js')

if (!existsSync(DIST)) {
  console.error(`✗ dist/ 不存在：${DIST}（先运行 npm run build）`)
  process.exit(1)
}
if (!existsSync(CLIENT)) {
  console.error(`✗ dist/client.js 不存在：${CLIENT}（先运行 npm run build）`)
  process.exit(1)
}

// 1) 语法校验
const check = spawnSync(process.execPath, ['--input-type=module', '--check'], {
  input: readFileSync(CLIENT),
  encoding: 'utf8',
})
if (check.status !== 0) {
  console.error('✗ dist/client.js 语法错误，拒绝同步（lib/ 保持原样）')
  console.error((check.stderr || '').slice(0, 400))
  process.exit(1)
}
console.log('✓ dist/client.js 语法校验通过')

// 2) 逐文件原子落盘（只写仓库 lib/）
mkdirSync(LIB, { recursive: true })
let synced = 0
for (const name of readdirSync(DIST)) {
  const src = join(DIST, name)
  if (!statSync(src).isFile()) continue
  const dst = join(LIB, name)
  const tmp = join(LIB, `.${name}.tmp-sync-${process.pid}`)
  copyFileSync(src, tmp)
  renameSync(tmp, dst) // 原子替换
  synced += 1
}

// 3) 产物指纹
const stamp = clientStamp(DIST)
writeFileSync(join(LIB, 'client.js.sha'), clientStampJson(DIST))

console.log(`✓ 已原子同步 ${synced} 个文件到仓库 lib/`)
console.log(`  ${LIB}: ${statSync(join(LIB, 'client.js')).size} bytes`)
console.log(`  产物指纹 sha256=${stamp.sha256.slice(0, 16)}…`)
