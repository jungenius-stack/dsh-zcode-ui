import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  main?: string
  types?: string
  packageManager?: string
  engines?: { node?: string; dsh?: string }
  exports?: Record<string, unknown>
  files?: string[]
  dsh?: { client?: { inject?: string[] } }
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, unknown>
  devDependencies?: Record<string, string>
}
const bundle = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const hostBundle = readFileSync(new URL('../lib/index.mjs', import.meta.url), 'utf8')
const runtimeRequires = [...new Set([...bundle.matchAll(/\brequire\("([^"]+)"\)/g)].map(match => match[1]))].sort()
const staticWebModules = [
  '@deepseek-ai/dsh-client-ui-primitives',
  'react',
  // DSH Web 启动器静态表包含 react-dom；新建页 portal 复用同一宿主渲染器。
  'react-dom',
  'react/jsx-runtime',
].sort()

assert.deepEqual(runtimeRequires, staticWebModules, '客户端 bundle 只能要求 DSH Web 启动器稳定提供的静态模块')
assert.doesNotMatch(hostBundle, /from ["']@deepseek-ai\/dsh-client-ui-settings-general["']/, '宿主入口不得再按包名导入 settings-general，否则会向上解析到旧副本')
// 与上游不同（有意为之）：上游 monorepo 固定在 pnpm@11.22.0；本 fork 的依赖树实际由
// pnpm@11.28.5 安装——依据是 node_modules/.modules.yaml 的 packageManager 字段为
// "pnpm@11.28.5"，且 package.json 已同步声明该值。此处对齐为 11.28.5 而非沿用上游值。
assert.equal(manifest.packageManager, 'pnpm@11.28.5', '仓库固定使用统一 pnpm 版本')
assert.equal(manifest.engines?.node, '^22.19.0 || >=24.0.0', '仓库使用统一 Node LTS 基线')
assert.doesNotMatch(bundle, /createLucideIcon\("alarm-clock"/, '客户端 bundle 不得包含未使用的 Lucide 图标')
assert.equal(manifest.main, 'lib/index.mjs', '服务端入口必须从 lib 发布目录加载')
assert.equal(manifest.types, 'lib/index.d.mts', '类型声明必须从 lib 发布目录加载')
assert.deepEqual(manifest.exports?.['.'], {
  types: './lib/index.d.mts',
  default: './lib/index.mjs',
}, '包根导出必须从 lib 发布目录加载')
assert.deepEqual(manifest.exports?.['./client'], {
  default: './lib/client.js',
}, '客户端导出必须从 lib 发布目录加载')
assert.deepEqual(manifest.exports?.['./session-title'], {
  types: './lib/session-title-plugin.d.mts',
  default: './lib/session-title-plugin.mjs',
}, '会话标题提供方必须作为独立宿主入口发布')
assert.equal(manifest.exports?.['./locale/*.json'], './locale/*.json', '已安装列表必须能解析 locale/en.json 与 locale/zh.json')
assert.equal(manifest.exports?.['./session-title/locale/*.json'], './locale/session-title/*.json', '会话标题子入口必须有自己的显示名')
assert.equal(manifest.files?.includes('locale'), true, '发布文件必须包含插件显示名语言包')
assert.equal(manifest.files?.includes('lib'), true, '发布文件必须包含 lib 目录')
assert.equal(manifest.files?.includes('dist'), false, '发布文件不得继续包含旧 dist 目录')
assert.equal(manifest.dsh?.client?.inject?.includes('@deepseek-ai/dsh-client-ui-primitives'), false, '静态模块不应误写成信息性的 dsh.client.inject 边')
assert.equal(manifest.dsh?.client?.inject?.includes('@deepseek-ai/dsh-client-ui-slots'), false, '仅类型导入不得产生运行时模块声明')

// fork 改用区间而非上游的显式 rc 枚举：DSH 版本门禁会静默 disable 不在 peer 范围内的插件。
//
// 下界 = 构建基线（devDependencies 全部钉在 0.2.0-rc.2）：声明比构建基线更早的版本，
// 等于对从未编译过的宿主做兼容承诺。2026-10-18 之前这里是 `>=0.1.6-alpha.2`，
// 而本仓从未在 pre-0.2.0 上构建过。
// 上界**不能**收窄到 `<0.2.1`：作者本人每天在 0.2.1-rc.2 上运行这个插件，
// 收窄会让真实用户被版本门禁静默挡住；0.2.1 未进入构建矩阵这件事写在 CHANGELOG 里。
//
// 2026-12-15（DSH 0.2.1-rc.2 → 0.3.0-rc.2 升级）：上界从 `<0.3.0-0` 放宽到 `<0.4.0-0`。
// 实测依据：0.3.0-rc.2 的 `dsh plugin why` 会把声明 `<0.3.0-0` 的插件判为
// 「incompatible with dsh 0.3.0-rc.2」，并明确写「profile startup denies it」——
// 插件保持安装但**客户端完全不加载**（活体表现为皮肤静默消失、无任何报错）。
// 放宽的前提是隔离验证已通过：断言 68 PASS、单测 489 PASS、活体锚点契约 missing:[]、
// 皮肤实装后 skinAttr=true / 轮次导航识别=true / 内容列 848px。详见
// docs/HOST-UPGRADE-PROTOCOL.md §6.5。
// 2026-12-15（DSH 0.3.0-rc.2 适配）：下界从 `>=0.2.0-rc.2` 抬到 `>=0.2.3-alpha.2`。
// 依据是插件现在硬依赖三个 0.2.2~0.2.3 才有的宿主能力，少一个都跑不起来：
//   · `ctx.tools.getAll()` —— 0.2.3-alpha.2 `tool-registry-roots`（`schemas()` 已移除）；
//   · 路由 `auth` 策略 + handler 末尾 Peer —— 0.2.2-rc.2 `connection-page-peer`
//     （`connection.requestRejection` 已移除）；
//   · React 19 客户端运行时 —— 0.2.3-alpha.2 `react-19-client-runtime`（宿主不再支持 React 18）。
// 继续声明 0.2.0~0.2.2 会变成「装了但宿主侧整片静默失效」：宿主侧 apply() 抛错、
// 五个业务路由全部 404，而客户端皮肤照常生效——这是最难发现的一种坏法。
// 下界高于 devDependencies 的编译基线（0.2.0-rc.2）是有意的：宿主服务一律经
// `ctx.get()` + 显式形状校验接入，不依赖编译期宿主类型，因此编译基线不需要跟着抬。
const supportedDshRange = '>=0.2.3-alpha.2 <0.4.0-0'
const hostDevDshVersion = '0.2.0-rc.2'
const versionedClientPackages = [
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-ui-conversation',
  '@deepseek-ai/dsh-client-ui-input-trigger',
  '@deepseek-ai/dsh-client-ui-layout',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-settings',
  '@deepseek-ai/dsh-client-ui-settings-general',
  '@deepseek-ai/dsh-client-ui-sidebar',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-workspace',
]

for (const packageName of versionedClientPackages) {
  assert.equal(manifest.peerDependencies?.[packageName], supportedDshRange, `${packageName} 必须使用统一的 DSH Peer 范围`)
  assert.equal(manifest.devDependencies?.[packageName], hostDevDshVersion, `${packageName} 必须钉在当前宿主开发版本`)
}
// 官方插件市场只读 `engines.dsh`（存在时独占决定，peer 被忽略）；桌面安装门读 peer。
// 两者不同源会让同一个插件在两个通道上得到两种兼容判断，因此在这里焊死。
assert.equal(manifest.engines?.dsh, supportedDshRange, 'engines.dsh 必须与 peer 的 DSH 范围同源')
assert.equal(manifest.peerDependencies?.['@deepseek-ai/dsh-client-runtime'], undefined, '客户端不再导入运行时包，不得写成 peer，否则桌面安装门会拿宿主版本去对这条范围')
assert.equal(manifest.dsh?.client?.inject?.includes('@deepseek-ai/dsh-client-runtime'), false, '客户端不再 require 运行时包，不得写成 inject')
assert.equal(manifest.devDependencies?.['@deepseek-ai/dsh-client-runtime'], undefined, '上游已停更该包，测试改用 0.2.0 生产的 SlotRegistry，不得再声明这条依赖')
for (const [packageName, version] of Object.entries(manifest.devDependencies ?? {})) {
  if (!packageName.startsWith('@deepseek-ai/dsh-')) continue
  // 0.2.0-rc.2 没有再发布这个仅测试用的包，next 仍停在 0.2.0-rc.1。
  const expected = packageName === '@deepseek-ai/dsh-client-test-runtime' ? '0.2.0-rc.1' : hostDevDshVersion
  assert.equal(version, expected, `${packageName} 必须钉在当前宿主开发版本`)
}
assert.equal(manifest.peerDependencies?.['@deepseek-ai/cordis'], '>=4.0.2 <5.0.0', 'Cordis 必须覆盖宿主认证服务的兼容范围')
assert.equal(manifest.peerDependencies?.['@deepseek-ai/dsh-client-connection'], supportedDshRange, '业务 REST 与其他客户端包使用同一 DSH peer 区间')
assert.equal(manifest.devDependencies?.['@deepseek-ai/cordis'], '4.0.4', 'Cordis 编译版本必须对齐当前 DSH 开发依赖')
assert.equal(manifest.peerDependencies?.['@michengai/dsh-agency-agents'], undefined, '不得把专家插件写成 Codex UI 的 peer')
assert.equal(manifest.peerDependencies?.['@michengai/dsh-skills-manager'], undefined, '不得把技能插件写成 Codex UI 的 peer')
assert.equal(manifest.peerDependenciesMeta, undefined, '自研配套插件不再需要 optional peer 元数据')
