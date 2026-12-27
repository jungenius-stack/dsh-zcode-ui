import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { npmTotalDownloads } from './npm-downloads.ts'
import { DependencyInstallCancelledError, installSignalWithTimeout, throwIfInstallCancelled } from './install-cancellation.ts'
import { MANAGED_DEPENDENCIES, SUITE_MEMBER_PACKAGES, SUITE_PACKAGE, managedDependency, type ManagedDependencyId } from './dependencies.ts'

export { DependencyInstallCancelledError } from './install-cancellation.ts'

export const PROFILE_PENDING_UPDATES_FILE = '.dsh-pending-updates.json'
export const APPLY_PLUGIN_UPDATES_IPC = 'apply-plugin-updates'
export const PLUGIN_INSTALL_TIMEOUT_MS = 10 * 60 * 1000
export const PLUGIN_MOUNT_TIMEOUT_MS = 15_000

let installerGeneration = 0

export function dependencyInstallGeneration(): number {
  return installerGeneration
}

export function isDependencyInstallGenerationActive(generation: number): boolean {
  return generation === installerGeneration
}

export function assertDependencyInstallGeneration(generation: number): void {
  if (!isDependencyInstallGenerationActive(generation)) throw new DependencyInstallCancelledError()
}

function assertInstallActive(signal?: AbortSignal): void {
  throwIfInstallCancelled(signal)
}

type PackageManifest = { version?: string }

export type DependencyStatus = {
  id: ManagedDependencyId
  packageName: string
  installed: boolean
  version?: string
  latestVersion?: string
  totalDownloads?: number
  updateAvailable: boolean
}

type OptionalServiceContext = {
  get?: (name: string) => unknown
}

type DesktopProfilesService = {
  current?: { name?: unknown; dir?: unknown }
}

type DesktopPnpmHandle = {
  stdout?: NodeJS.ReadableStream
  stderr?: NodeJS.ReadableStream
  done: Promise<{ exitCode: number | null; signal: NodeJS.Signals | null }>
  cancel(): void
}

type DesktopPnpmService = {
  runPlugin(args: readonly string[], invokingDir: string, signal?: AbortSignal): DesktopPnpmHandle
}

export type DependencyRuntime = {
  environmentKind: 'desktop' | 'cli'
  profileName: string
  profileDir: string
  runtimeRoots: readonly string[]
  desktopPnpm?: DesktopPnpmService
  /** 官方 Desktop 交给 profile 的 pnpm 启动方式。没有 desktopPnpm 时用它安装，不再去启动 asar 里的 CLI。 */
  packageManager?: ProfilePackageManager
  /** 当前进程不是 dsh CLI 时，从公开 profileContext 解析出的 CLI 入口。 */
  cliEntry?: string
  /** 官方 Desktop Host 交给包管理的环境；只合并字符串项。 */
  pluginEnv?: NodeJS.ProcessEnv
}

type ProfilePackageManager = {
  command: string
  args: readonly string[]
  env?: NodeJS.ProcessEnv
}

type LaunchedProfileService = {
  name?: unknown
  dir?: unknown
  installAnchor?: unknown
  packageManager?: { command?: unknown; args?: unknown; env?: unknown }
}

export type DependencyRuntimeOptions = {
  env?: NodeJS.ProcessEnv
  argv?: readonly string[]
  cwd?: string
  homeDir?: string
}

function optionalService<T>(ctx: OptionalServiceContext | undefined, name: string): T | undefined {
  if (ctx === undefined) return undefined
  return (typeof ctx.get === 'function' ? ctx.get(name) : (ctx as Record<string, unknown>)[name]) as T | undefined
}

function validProfileName(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && value !== '.' && value !== '..'
    && value !== 'node_modules' && !value.includes('/') && !value.includes('\\') && !/[\0-\x1f\x7f]/.test(value)
}

function profileNameFromArgv(argv: readonly string[]): string | undefined {
  for (let index = 2; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--profile') return argv[index + 1]
    if (argument?.startsWith('--profile=')) return argument.slice('--profile='.length)
  }
  return argv[2] === 'web' ? 'web' : undefined
}

/**
 * Desktop 通过可选 Host service 暴露当前 profile；普通 Web/CLI 继续使用
 * DSH_PROFILE_DIR、命令行 profile 与默认 web profile。
 */
export function resolveDependencyRuntime(ctx?: OptionalServiceContext, options: DependencyRuntimeOptions = {}): DependencyRuntime {
  const env = options.env ?? process.env
  const argv = options.argv ?? process.argv
  const cwd = options.cwd ?? process.cwd()
  const home = options.homeDir ?? homedir()
  const profiles = optionalService<DesktopProfilesService>(ctx, 'desktopProfiles')
  const desktopPnpm = optionalService<DesktopPnpmService>(ctx, 'desktopPnpm')
  if (profiles === undefined && desktopPnpm !== undefined) {
    throw new Error('DSH Desktop Profile 服务尚未就绪，请重启 Desktop 后重试。')
  }
  if (profiles !== undefined) {
    const current = profiles.current
    if (!validProfileName(current?.name) || typeof current.dir !== 'string' || !isAbsolute(current.dir)) {
      throw new Error('DSH Desktop 当前 Profile 信息无效，请重启 Desktop 后重试。')
    }
    if (typeof desktopPnpm?.runPlugin !== 'function') {
      throw new Error('DSH Desktop 包管理服务尚未就绪，请重启 Desktop 后重试。')
    }
    const profileDir = resolve(current.dir)
    // 只接受公开 Host contract 与旧 Desktop 明确提供的运行目录；
    // launcher-private bootstrap 路径不属于第三方插件兼容边界。
    const runtimeRoots = typeof env.DSH_RUNTIME_DIR === 'string' && isAbsolute(env.DSH_RUNTIME_DIR)
      ? [resolve(env.DSH_RUNTIME_DIR)]
      : []
    return {
      environmentKind: 'desktop',
      profileName: current.name,
      profileDir,
      runtimeRoots,
      desktopPnpm,
    }
  }
  const launched = optionalService<LaunchedProfileService>(ctx, 'profileContext')
  const launchedDir = typeof launched?.dir === 'string' && isAbsolute(launched.dir) ? resolve(launched.dir) : undefined
  const launchedName = validProfileName(launched?.name) ? launched.name : undefined
  const hostProfileDir = isOfficialDesktopHostEntry(argv[1]) && existsSync(resolve(cwd, 'package.json')) ? resolve(cwd) : undefined
  const profileDir = launchedDir ?? hostProfileDir ?? resolve(env.DSH_PROFILE_DIR ?? resolve(home, '.dsh', 'profiles', 'web'))
  const selected = profileNameFromArgv(argv)
  const profileName = launchedName ?? (validProfileName(selected) ? selected : validProfileName(basename(profileDir)) ? basename(profileDir) : 'web')
  const cliEntry = resolveCliFromInstallAnchor(launched?.installAnchor) ?? resolveCliBesideDesktopHost(argv[1])
  const cliRuntimeRoot = argv[1] === undefined ? undefined : resolveDshRuntimeRoot(argv[1], cwd)
  const anchorRoot = cliEntry === undefined ? undefined : resolveDshRuntimeRoot(cliEntry)
  const runtimeRoots = [env.DSH_RUNTIME_DIR, anchorRoot, cliRuntimeRoot]
    .filter((root): root is string => root !== undefined && root !== '')
  const pluginEnv = stringEnvironment(launched?.packageManager?.env)
  const packageManager = profilePackageManager(launched?.packageManager) ?? desktopPackageManagerFromArgv(argv)
  return {
    environmentKind: 'cli',
    profileName,
    profileDir,
    runtimeRoots,
    ...(cliEntry === undefined ? {} : { cliEntry }),
    ...(pluginEnv === undefined ? {} : { pluginEnv }),
    ...(packageManager === undefined ? {} : { packageManager }),
  }
}

/**
 * 只认「当前 profile 目录」的调用方（工作区偏好文件等）用这个，不要用 resolveDependencyRuntime：
 * 后者在 Desktop 上还要求包管理服务就绪，服务晚启动时它会抛错，而偏好读写并不需要 pnpm。
 *
 * 2026-12-27 修复：此前偏好路径只看 DSH_PROFILE_DIR，而 Desktop Host 不设这个变量，
 * 桌面端的置顶/分组会落到 web profile 的目录。两个 profile 共用一份文件后，
 * 客户端按各自的工作区列表剪枝并写回，后打开的一方会把对方的分组成员清空。
 */
export function resolveProfileDirectory(ctx?: OptionalServiceContext, options: DependencyRuntimeOptions = {}): string {
  const env = options.env ?? process.env
  const argv = options.argv ?? process.argv
  const cwd = options.cwd ?? process.cwd()
  const home = options.homeDir ?? homedir()
  const profiles = optionalService<DesktopProfilesService>(ctx, 'desktopProfiles')
  if (profiles !== undefined) {
    try {
      const current = profiles.current
      if (validProfileName(current?.name) && typeof current.dir === 'string' && isAbsolute(current.dir)) return resolve(current.dir)
    } catch {
      // 服务尚未就绪或读取失败：按未提供处理，走下面的通用回退。
    }
  }
  const launched = optionalService<LaunchedProfileService>(ctx, 'profileContext')
  if (typeof launched?.dir === 'string' && isAbsolute(launched.dir)) return resolve(launched.dir)
  const hostProfileDir = isOfficialDesktopHostEntry(argv[1]) && existsSync(resolve(cwd, 'package.json')) ? resolve(cwd) : undefined
  return hostProfileDir ?? resolve(env.DSH_PROFILE_DIR ?? resolve(home, '.dsh', 'profiles', 'web'))
}

function profilePackageManager(value: LaunchedProfileService['packageManager']): ProfilePackageManager | undefined {
  if (typeof value?.command !== 'string' || value.command === '') return undefined
  if (!Array.isArray(value.args) || !value.args.every(item => typeof item === 'string')) return undefined
  const env = stringEnvironment(value.env)
  return { command: value.command, args: value.args, ...(env === undefined ? {} : { env }) }
}

/** 官方 Desktop Host 把 pnpm 入口放在 argv[5]，bin 放在 argv[6]，不提供 desktopPnpm。 */
export function desktopPackageManagerFromArgv(
  argv: readonly string[],
  command = process.execPath,
): ProfilePackageManager | undefined {
  if (!isOfficialDesktopHostEntry(argv[1])) return undefined
  const pnpm = argv[5]
  if (typeof pnpm !== 'string' || !isAbsolute(pnpm) || !existsSync(pnpm)) return undefined
  const bin = argv[6]
  const path = typeof bin === 'string' && bin !== '' ? `${bin}${delimiter}${process.env.PATH ?? ''}` : process.env.PATH
  return {
    command,
    args: ['--expose-internals', pnpm],
    env: {
      ELECTRON_RUN_AS_NODE: '1',
      ...(typeof path === 'string' && path !== '' ? { PATH: path } : {}),
    },
  }
}

function stringEnvironment(value: unknown): NodeJS.ProcessEnv | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const env: NodeJS.ProcessEnv = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string') env[key] = item
  }
  return Object.keys(env).length === 0 ? undefined : env
}

/** 从公开 profileContext.installAnchor 读出 dsh bin，不把 Desktop Host 入口当成 CLI。 */
export function resolveCliFromInstallAnchor(anchor: unknown): string | undefined {
  if (typeof anchor !== 'string' || anchor === '' || !isAbsolute(anchor)) return undefined
  try {
    const manifest = JSON.parse(readFileSync(anchor, 'utf8')) as { bin?: unknown }
    const bin = manifest.bin
    const relative = typeof bin === 'string'
      ? bin
      : bin !== null && typeof bin === 'object' && typeof (bin as { dsh?: unknown }).dsh === 'string'
        ? (bin as { dsh: string }).dsh
        : undefined
    if (relative === undefined || relative === '') return undefined
    const entry = resolve(dirname(anchor), relative)
    return existsSync(entry) ? entry : undefined
  } catch {
    return undefined
  }
}

/** 官方 Desktop Host 是 Electron 的 IPC 子进程；父进程只接受带 type 的事件。 */
export function isOfficialDesktopHostEntry(entry = process.argv[1]): boolean {
  if (entry === undefined || entry === '') return false
  return entry.replaceAll('\\', '/').includes('/dsh-desktop-host/')
}

/** 从公开包布局定位同一次安装里的 dsh CLI，不读取 launcher 私有 service。 */
export function resolveCliBesideDesktopHost(entry = process.argv[1]): string | undefined {
  if (!isOfficialDesktopHostEntry(entry)) return undefined
  const normalized = entry.replaceAll('\\', '/')
  const marker = '/node_modules/@deepseek-ai/dsh-desktop-host/'
  const index = normalized.toLowerCase().lastIndexOf(marker)
  if (index < 0) return undefined
  return resolveCliFromInstallAnchor(resolve(entry.slice(0, index), 'node_modules', '@deepseek-ai', 'dsh', 'package.json'))
}

function profileDirectory(runtime: DependencyRuntime): string {
  return runtime.profileDir
}

type ProfileManifest = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  dsh?: { profile?: { bundles?: string[] } }
}

async function readProfileManifest(runtime: DependencyRuntime): Promise<ProfileManifest> {
  try {
    return JSON.parse(await readFile(resolve(profileDirectory(runtime), 'package.json'), 'utf8')) as ProfileManifest
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw error
  }
}

async function declaredPluginNames(runtime: DependencyRuntime): Promise<string[]> {
  const manifest = await readProfileManifest(runtime)
  return [...new Set([
    ...Object.keys({ ...manifest.devDependencies, ...manifest.dependencies }),
    ...(manifest.dsh?.profile?.bundles ?? []),
  ])]
}

/** 真正挂进 Profile 的插件名单；残留 node_modules 或仅写在 dependencies 里都不算。 */
async function profileBundleNames(runtime: DependencyRuntime): Promise<string[]> {
  const manifest = await readProfileManifest(runtime)
  return manifest.dsh?.profile?.bundles ?? []
}

/** 安装缺失插件前移除卸载遗留的目录或 Junction；已挂载插件绝不触碰。 */
export async function removeUnmountedPackagePath(packageName: string, runtime: DependencyRuntime, signal?: AbortSignal): Promise<void> {
  if (!MANAGED_DEPENDENCIES.some(dependency => dependency.packageName === packageName)) {
    throw new Error('不支持清理该依赖。')
  }
  const bundles = await profileBundleNames(runtime)
  assertInstallActive(signal)
  if (isManagedPackageDeclared(packageName, bundles)) return
  const packagePath = resolve(profileDirectory(runtime), 'node_modules', ...packageName.split('/'))
  assertInstallActive(signal)
  await rm(packagePath, { recursive: true, force: true, maxRetries: 2, retryDelay: 50 })
}

/** 单独更新子插件时先卸套件，避免两套 patch 冲突。 */
export function pluginsToRemoveBeforeInstall(declared: readonly string[], installing: string): string[] {
  if ((SUITE_MEMBER_PACKAGES as readonly string[]).includes(installing) && declared.includes(SUITE_PACKAGE)) {
    return [SUITE_PACKAGE]
  }
  if (installing === SUITE_PACKAGE) {
    return SUITE_MEMBER_PACKAGES.filter(name => declared.includes(name))
  }
  return []
}

/** 点击哪个包就更新哪个包，不再把子插件重定向到套件。 */
export function resolveDshPluginTarget(installing: string, _declared: readonly string[] = []): string {
  return installing
}

export function isOfficialRuntimePackage(packageName: string): boolean {
  return packageName === '@deepseek-ai/dsh' || packageName.startsWith('@deepseek-ai/dsh-')
}

/** 从全局 npm 安装的 dsh CLI 入口反推出包含 node_modules 的运行时目录；源码启动不匹配该目录结构。 */
export function resolveDshRuntimeRoot(entry = process.argv[1], cwd = process.cwd()): string | undefined {
  if (entry === undefined || entry === '') return undefined
  const cliEntry = resolveDshCliEntry(entry, cwd)
  const marker = ['node_modules', '@deepseek-ai', 'dsh'].join(sep)
  const index = cliEntry.toLowerCase().lastIndexOf(marker.toLowerCase())
  if (index === -1) return undefined
  const end = index + marker.length
  if (end !== cliEntry.length && cliEntry[end] !== sep) return undefined
  const root = cliEntry.slice(0, index)
  return root.endsWith(sep) ? root.slice(0, -1) : root
}

function packageLookupRoots(packageName: string, runtime: DependencyRuntime): string[] {
  if (!isOfficialRuntimePackage(packageName)) return [profileDirectory(runtime)]
  return [...new Set([...runtime.runtimeRoots, profileDirectory(runtime)])]
}

async function installedPackageVersion(packageName: string, runtime: DependencyRuntime): Promise<string | undefined> {
  for (const root of packageLookupRoots(packageName, runtime)) {
    try {
      const manifest = JSON.parse(await readFile(resolve(root, 'node_modules', ...packageName.split('/'), 'package.json'), 'utf8')) as PackageManifest
      if (typeof manifest.version === 'string' && manifest.version !== '') return manifest.version
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  return undefined
}

/** 磁盘有包且仍在 profile 声明里，才算已安装。卸载后残留的 node_modules 不算。 */
export function isManagedPackageInstalled(input: { installedVersion: string | undefined; declared: boolean }): boolean {
  return input.declared && input.installedVersion !== undefined && input.installedVersion !== ''
}

/** 旧 Suite 对其六个成员拥有声明权；迁移成直接依赖前也应显示真实安装版本。 */
export function isManagedPackageDeclared(packageName: string, declared: readonly string[]): boolean {
  return declared.includes(packageName)
    || (declared.includes(SUITE_PACKAGE) && (SUITE_MEMBER_PACKAGES as readonly string[]).includes(packageName))
}

/** 更新旧 Suite 中任一成员时，必须一次提升全部成员，避免移除 Suite 后只剩一个插件。 */
export function directPackagesForInstall(requested: readonly string[], declared: readonly string[]): string[] {
  const migrateSuite = declared.includes(SUITE_PACKAGE)
    && requested.some(packageName => (SUITE_MEMBER_PACKAGES as readonly string[]).includes(packageName))
  return [...new Set(migrateSuite ? [...SUITE_MEMBER_PACKAGES, ...requested] : requested)]
}

/** npm latest 查询缓存有效期：避免每次打开“关于”页都打 7 个 registry 请求。 */
const LATEST_CACHE_TTL_MS = 5 * 60 * 1000

const latestCache = new Map<string, { version: string; at: number }>()

function cacheKey(packageName: string, tag: string): string {
  return packageName + '@' + tag
}

async function npmTaggedVersion(packageName: string, tag: 'latest' | 'next', signal?: AbortSignal): Promise<string | undefined> {
  assertInstallActive(signal)
  const key = cacheKey(packageName, tag)
  const hit = latestCache.get(key)
  if (hit !== undefined && Date.now() - hit.at < LATEST_CACHE_TTL_MS) return hit.version
  const requestSignal = installSignalWithTimeout(signal, 5_000)
  try {
    const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}/${tag}`, { signal: requestSignal })
    assertInstallActive(signal)
    if (!response.ok) return undefined
    const manifest = await response.json() as PackageManifest
    assertInstallActive(signal)
    if (typeof manifest.version !== 'string') return undefined
    latestCache.set(key, { version: manifest.version, at: Date.now() })
    return manifest.version
  } catch (error) {
    if (signal?.aborted === true) throw new DependencyInstallCancelledError()
    return undefined
  }
}

async function npmLatestVersion(packageName: string, signal?: AbortSignal): Promise<string | undefined> {
  if (isOfficialRuntimePackage(packageName)) {
    const next = await npmTaggedVersion(packageName, 'next', signal)
    assertInstallActive(signal)
    if (next !== undefined) return next
    return await npmTaggedVersion(packageName, 'latest', signal)
  }
  return npmTaggedVersion(packageName, 'latest', signal)
}

/**
 * pnpm 11 会在首次解析带 install script 的传递依赖时中止并写入占位值。
 * 这些依赖的运行时不需要 postinstall，因此在调用 DSH plugin add 之前显式
 * 记录拒绝执行，保证“关于”页单独安装和 Suite Installer 行为一致。
 */
export function applyRequiredBuildPolicies(source: string): string {
  const eol = source.includes('\r\n') ? '\r\n' : '\n'
  const lines = source.split(/\r?\n/)
  const start = lines.findIndex(line => line === 'allowBuilds:')
  if (start === -1) {
    return `${source}${source === '' || source.endsWith('\n') ? '' : eol}allowBuilds:${eol}  protobufjs: false${eol}  koffi: false${eol}`
  }
  let end = start + 1
  while (end < lines.length && (lines[end] === '' || /^\s/.test(lines[end]!))) end += 1
  const body = lines.slice(start + 1, end).filter(line => !/^\s{2}(?:protobufjs|koffi):/.test(line))
  lines.splice(start + 1, end - start - 1, '  protobufjs: false', '  koffi: false', ...body)
  return lines.join(eol)
}

async function ensureRequiredBuildPolicies(runtime: DependencyRuntime, signal?: AbortSignal): Promise<void> {
  const path = resolve(profileDirectory(runtime), 'pnpm-workspace.yaml')
  let source: string
  try {
    source = await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    source = ''
  }
  assertInstallActive(signal)
  const next = applyRequiredBuildPolicies(source)
  if (next !== source) {
    assertInstallActive(signal)
    await writeFile(path, next, 'utf8')
  }
}

type Semver = {
  core: readonly [number, number, number]
  prerelease: readonly string[]
}

function parseSemver(version: string): Semver | undefined {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(version)
  if (match === null) return undefined
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] === undefined ? [] : match[4].split('.'),
  }
}

function comparePrerelease(left: readonly string[], right: readonly string[]): number {
  if (left.length === 0 || right.length === 0) return left.length === right.length ? 0 : left.length === 0 ? 1 : -1
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const a = left[index]
    const b = right[index]
    if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? -1 : 1
    if (a === b) continue
    const aNumeric = /^\d+$/.test(a)
    const bNumeric = /^\d+$/.test(b)
    if (aNumeric && bNumeric) return Number(a) > Number(b) ? 1 : -1
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1
    return a > b ? 1 : -1
  }
  return 0
}

export function newerVersion(installed: string, latest: string): boolean {
  const current = parseSemver(installed)
  const candidate = parseSemver(latest)
  if (current === undefined || candidate === undefined) return false
  for (let index = 0; index < current.core.length; index += 1) {
    if (candidate.core[index] !== current.core[index]) return candidate.core[index]! > current.core[index]!
  }
  return comparePrerelease(candidate.prerelease, current.prerelease) > 0
}

const OFFICIAL_TURN_NAVIGATOR_MIN_VERSION = '0.1.2-alpha.2'

/** 官方轮次导航从 DSH alpha.2 起成为运行时能力；版本判断不依赖其私有 DOM。 */
export function supportsOfficialTurnNavigator(version: string): boolean {
  return version === OFFICIAL_TURN_NAVIGATOR_MIN_VERSION
    || newerVersion(OFFICIAL_TURN_NAVIGATOR_MIN_VERSION, version)
}

/** 只读取本地运行时清单，不访问 npm registry。 */
export async function runtimeSupportsOfficialTurnNavigator(runtime: DependencyRuntime = resolveDependencyRuntime()): Promise<boolean> {
  const version = await installedPackageVersion('@deepseek-ai/dsh', runtime)
  return version !== undefined && supportsOfficialTurnNavigator(version)
}

/** 返回当前 profile 中固定管理插件的实际安装版本与 npm latest 状态。 */
export async function dependencyStatuses(runtime: DependencyRuntime = resolveDependencyRuntime(), signal?: AbortSignal): Promise<readonly DependencyStatus[]> {
  assertInstallActive(signal)
  const bundleNames = await profileBundleNames(runtime)
  assertInstallActive(signal)
  const statuses = await Promise.all(MANAGED_DEPENDENCIES.map(async entry => {
    const [status, totalDownloads] = await Promise.all([readStatus(entry), npmTotalDownloads(entry.packageName, signal)])
    assertInstallActive(signal)
    return { ...status, totalDownloads }
  }))
  assertInstallActive(signal)
  return statuses
  async function readStatus(dependency: typeof MANAGED_DEPENDENCIES[number]): Promise<DependencyStatus> {
    const version = await installedPackageVersion(dependency.packageName, runtime)
    assertInstallActive(signal)
    // Desktop 本身已由 DSH runtime 启动。若宿主没有通过公开兼容路径暴露
    // runtime 目录，仍应显示为已安装，但不能伪造版本或提供升级操作。
    if (version === undefined && runtime.environmentKind === 'desktop' && isOfficialRuntimePackage(dependency.packageName)) {
      return { ...dependency, installed: true, updateAvailable: false }
    }
    const declared = isOfficialRuntimePackage(dependency.packageName) || isManagedPackageDeclared(dependency.packageName, bundleNames)
    if (version === undefined || !isManagedPackageInstalled({ installedVersion: version, declared })) return { ...dependency, installed: false, updateAvailable: false }
    const latestVersion = await npmLatestVersion(dependency.packageName, signal)
    assertInstallActive(signal)
    return { ...dependency, installed: true, version, latestVersion, updateAvailable: latestVersion !== undefined && newerVersion(version, latestVersion) }
  }
}

/**
 * 把当前进程的 CLI 入口收成绝对路径。源码启动时 argv[1] 常是相对路径，
 * 若再把 cwd 切到 dirname(entry)，子进程会去错误目录找 bin.ts。
 */
export function resolveDshCliEntry(entry = process.argv[1], cwd = process.cwd()): string {
  if (entry === undefined || entry === '') throw new Error('无法定位 DSH CLI。请从 DSH 命令启动 Web 服务后重试。')
  if (entry.startsWith('file:')) return fileURLToPath(entry)
  return resolve(cwd, entry)
}

export function requestDesktopHotUpdate(send: NodeJS.Process['send'] = process.send): boolean {
  if (typeof send !== 'function') return false
  try {
    // process.send 依赖 this。拆出来调用会在严格模式下读到 undefined.connected，并把 Desktop Host 打成未捕获异常。
    if (send === process.send) {
      if (process.connected !== true) return false
      process.send?.(APPLY_PLUGIN_UPDATES_IPC)
    } else {
      send(APPLY_PLUGIN_UPDATES_IPC)
    }
    return true
  } catch {
    return false
  }
}

/** Desktop 的包管理服务会自行安排重载；只有父进程能识别该消息的独立 Web 子进程才通知。 */
export function canRequestParentReload(
  runtime: DependencyRuntime,
  send: NodeJS.Process['send'] = process.send,
  entry = process.argv[1],
): boolean {
  return runtime.environmentKind === 'cli'
    && !isOfficialDesktopHostEntry(entry)
    && typeof send === 'function'
    && (send !== process.send || process.connected === true)
}

/** 响应已经发出后再通知父进程；通知失败不能变成未捕获异常。 */
export function scheduleParentPluginReload(delayMs = 150, isActive: () => boolean = () => true): void {
  const timer = setTimeout(() => {
    if (!isActive()) return
    try { requestDesktopHotUpdate() } catch { /* 宿主必须留下来接收安装结果 */ }
  }, delayMs)
  timer.unref?.()
}

export function isRestartableInstallError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /完全退出桌面端|正在运行的插件|pnpm 仓库不一致/.test(message)
}

async function recordPendingUpdate(packageName: string, version: string, runtime: DependencyRuntime, signal?: AbortSignal): Promise<void> {
  const pendingPath = resolve(profileDirectory(runtime), PROFILE_PENDING_UPDATES_FILE)
  let packages: Array<{ packageName: string; version: string }> = []
  try {
    const parsed = JSON.parse(await readFile(pendingPath, 'utf8')) as { packages?: unknown }
    if (Array.isArray(parsed.packages)) {
      packages = parsed.packages.flatMap((item) => {
        if (item === null || typeof item !== 'object') return []
        const record = item as { packageName?: unknown; version?: unknown }
        if (typeof record.packageName !== 'string' || typeof record.version !== 'string') return []
        return [{ packageName: record.packageName, version: record.version }]
      })
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  packages = packages.filter((item) => item.packageName !== packageName)
  packages.push({ packageName, version })
  assertInstallActive(signal)
  await writeFile(pendingPath, `${JSON.stringify({ packages }, undefined, 2)}\n`, 'utf8')
}

async function removePendingUpdate(packageName: string, runtime: DependencyRuntime, signal?: AbortSignal): Promise<void> {
  const pendingPath = resolve(profileDirectory(runtime), PROFILE_PENDING_UPDATES_FILE)
  try {
    const parsed = JSON.parse(await readFile(pendingPath, 'utf8')) as { packages?: unknown }
    if (!Array.isArray(parsed.packages)) return
    const packages = parsed.packages.filter((item) => item === null || typeof item !== 'object' || (item as { packageName?: unknown }).packageName !== packageName)
    if (packages.length === parsed.packages.length) return
    assertInstallActive(signal)
    if (packages.length === 0) {
      await unlink(pendingPath)
      return
    }
    assertInstallActive(signal)
    await writeFile(pendingPath, `${JSON.stringify({ packages }, undefined, 2)}\n`, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

/** pnpm add 不会写 bundles。官方 Desktop 直接调宿主 pnpm 时，要自己把插件挂进 profile。 */
export async function declareProfileBundle(packageName: string, runtime: DependencyRuntime, signal?: AbortSignal): Promise<void> {
  if (isOfficialRuntimePackage(packageName)) return
  const manifestPath = resolve(profileDirectory(runtime), 'package.json')
  let manifest: ProfileManifest
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as ProfileManifest
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    manifest = {}
  }
  const bundles = manifest.dsh?.profile?.bundles ?? []
  if (bundles.includes(packageName)) return
  manifest.dsh = { ...manifest.dsh, profile: { ...manifest.dsh?.profile, bundles: [...bundles, packageName] } }
  assertInstallActive(signal)
  await writeFile(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`, 'utf8')
}

async function recordDeclaredVersion(packageName: string, version: string, runtime: DependencyRuntime, signal?: AbortSignal): Promise<void> {
  const manifestPath = resolve(profileDirectory(runtime), 'package.json')
  let manifest: { dependencies?: Record<string, string> }
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as { dependencies?: Record<string, string> }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    manifest = {}
  }
  manifest.dependencies = { ...manifest.dependencies, [packageName]: version }
  assertInstallActive(signal)
  await writeFile(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`, 'utf8')
}
export type InstallProgressPhase = 'resolving' | 'downloading' | 'linking' | 'building' | null

export type InstallProgressView = {
  active: boolean
  target: string
  seconds: number
  lastLine: string
  phase: InstallProgressPhase
  done: number
  total: number | null
  percent: number | null
  currentPackage: string | null
}

const progressState: InstallProgressView & { leftover: string; startedAt: number } = {
  active: false,
  target: '',
  seconds: 0,
  lastLine: '',
  phase: null,
  done: 0,
  total: null,
  percent: null,
  currentPackage: null,
  leftover: '',
  startedAt: 0,
}

export function beginInstallProgress(target: string): void {
  progressState.active = true
  progressState.target = target
  progressState.startedAt = Date.now()
  progressState.seconds = 0
  progressState.lastLine = ''
  progressState.phase = null
  progressState.done = 0
  progressState.total = null
  progressState.percent = null
  progressState.currentPackage = null
  progressState.leftover = ''
}

export function endInstallProgress(): void {
  if (progressState.leftover !== '') applyProgressLine(progressState.leftover.trim())
  progressState.active = false
  progressState.leftover = ''
}

export function installProgressSnapshot(): InstallProgressView {
  return {
    active: progressState.active,
    target: progressState.target,
    seconds: progressState.active && progressState.startedAt > 0
      ? Math.max(0, Math.round((Date.now() - progressState.startedAt) / 1000))
      : 0,
    lastLine: progressState.lastLine,
    phase: progressState.phase,
    done: progressState.done,
    total: progressState.total,
    percent: progressState.percent,
    currentPackage: progressState.currentPackage,
  }
}

function applyProgressLine(line: string): void {
  if (line === '') return
  const human = /Progress:\s*resolved\s+(\d+),\s*reused\s+(\d+),\s*downloaded\s+(\d+),\s*added\s+(\d+)/.exec(line)
  if (human !== null) {
    const resolved = Number(human[1])
    const added = Number(human[4])
    progressState.lastLine = line.slice(0, 200)
    progressState.total = resolved
    progressState.done = added
    progressState.percent = resolved > 0
      ? Math.max(1, Math.min(/done/i.test(line) ? 100 : 99, Math.round(added / resolved * 100)))
      : null
    if (added > 0) progressState.phase = 'linking'
    else if (Number(human[3]) > 0) progressState.phase = 'downloading'
    else progressState.phase = 'resolving'
    return
  }
  if (/^Done in /i.test(line)) {
    progressState.lastLine = line.slice(0, 200)
    if (progressState.percent !== null) progressState.percent = 100
    progressState.phase = 'linking'
    return
  }
  if (line.startsWith('{')) {
    try {
      const event = JSON.parse(line) as { name?: unknown; stage?: unknown; packageId?: unknown; status?: unknown }
      if (typeof event.name !== 'string' || !event.name.startsWith('pnpm:')) return
      if (event.name === 'pnpm:stage' && typeof event.stage === 'string') {
        if (event.stage.includes('resolution')) progressState.phase = 'resolving'
        else if (event.stage.includes('import')) progressState.phase = 'linking'
        else if (event.stage.includes('build')) progressState.phase = 'building'
      }
      if (event.name === 'pnpm:progress' && typeof event.packageId === 'string' && event.packageId !== '') {
        progressState.currentPackage = event.packageId.split('>')[0] ?? event.packageId
        if (event.status === 'fetched') progressState.phase = 'downloading'
      }
    } catch {
      return
    }
    return
  }
  progressState.lastLine = line.slice(0, 200)
}

/** 把 pnpm / dsh plugin 的输出收成关于页可轮询的进度。 */
export function noteInstallOutput(chunk: string): void {
  if (!progressState.active) return
  const text = `${progressState.leftover}${chunk}`
  const lines = text.split(/\r?\n/)
  progressState.leftover = lines.pop() ?? ''
  for (const line of lines) applyProgressLine(line.trim())
}

export function pluginUnchangedError(): Error {
  return new Error('安装命令已结束，但插件没有进入当前 Profile。请重试。')
}

async function waitUntilPluginMounted(
  packageName: string,
  version: string,
  runtime: DependencyRuntime,
  timeoutMs = PLUGIN_MOUNT_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() <= deadline) {
    assertInstallActive(signal)
    const bundles = await profileBundleNames(runtime)
    assertInstallActive(signal)
    const inBundles = isOfficialRuntimePackage(packageName) || isManagedPackageDeclared(packageName, bundles)
    const installed = await installedPackageVersion(packageName, runtime)
    assertInstallActive(signal)
    if (inBundles && installed === version) return
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(done, 80)
      const onAbort = (): void => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
        reject(new DependencyInstallCancelledError())
      }
      function done() {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }
      signal?.addEventListener('abort', onAbort, { once: true })
    })
  }
  throw pluginUnchangedError()
}

export function pluginCommandError(
  stderr: string,
  environmentKind: DependencyRuntime['environmentKind'] = 'desktop',
): Error {
  const detail = stderr.replace(/\s+/g, ' ').trim()
  const isWeb = environmentKind === 'cli'
  if (/EPERM|EBUSY|EACCES|unable to unlink|ERR_PNPM_LOCKED|Lock/i.test(detail)) {
    return new Error(isWeb
      ? '无法覆盖正在运行的插件文件。请停止当前 DSH Web 后，在终端更新插件，再重新启动 DSH Web。'
      : '无法覆盖正在运行的插件文件。请先完全退出桌面端，再重新打开后更新。')
  }
  if (/UNEXPECTED_STORE|Unexpected store location/i.test(detail)) {
    return new Error(isWeb
      ? '插件目录与 pnpm 仓库不一致。请停止当前 DSH Web 后重试；仍失败时重新安装该 Profile 的依赖。'
      : '插件目录和 pnpm 仓库不一致。请完全退出桌面端后再更新。')
  }
  if (/ERR_PNPM_IGNORED_BUILDS|Ignored build scripts/i.test(detail)) {
    return new Error('插件依赖的 pnpm 构建脚本策略尚未确认。请更新 Profile 的 allowBuilds 配置后重试。')
  }
  if (/ERR_PNPM_NO_MATURE_MATCHING_VERSION|minimumReleaseAge/i.test(detail)) {
    return new Error('这个版本刚发布，还在 pnpm 的发布冷静期内。请稍后再试，或在该 Profile 的 pnpm 配置里为它豁免。')
  }
  if (/pnpm not found|未找到 pnpm/i.test(detail)) {
    return new Error('当前环境找不到 pnpm。请确认已安装 pnpm 后重启 DSH 再试。')
  }
  return new Error(isWeb
    ? '插件更新失败。请查看 DSH Web 终端输出后重试。'
    : '无法在应用运行时更新插件。请先完全退出桌面端，再重新打开后更新。')
}

/**
 * 图形界面或桌面启动往往没有 shell PATH。把 pnpm 常见安装目录补进去，
 * 让 `dsh plugin add` 能找到本机已有的 pnpm，而不是直接启动它。
 */
export function pluginToolSearchDirs(
  platform: string = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
  nodeDir: string = dirname(process.execPath),
): string[] {
  const dirs: string[] = []
  const pnpmHome = (env.PNPM_HOME ?? '').trim()
  if (pnpmHome !== '') dirs.push(pnpmHome)
  if (platform === 'win32') {
    const local = (env.LOCALAPPDATA ?? '').trim()
    const roaming = (env.APPDATA ?? '').trim()
    if (local !== '') dirs.push(join(local, 'pnpm'))
    if (roaming !== '') dirs.push(join(roaming, 'npm'))
  } else {
    dirs.push('/opt/homebrew/bin', '/usr/local/bin', join(home, '.local', 'bin'), join(home, '.local', 'share', 'pnpm'))
  }
  if (nodeDir.trim() !== '') dirs.push(nodeDir)
  return [...new Set(dirs.filter(dir => dir.trim() !== ''))]
}

export function pluginSpawnEnv(
  env: NodeJS.ProcessEnv = process.env,
  platform: string = process.platform,
  home: string = homedir(),
  nodeDir: string = dirname(process.execPath),
): NodeJS.ProcessEnv {
  const separator = platform === 'win32' ? ';' : ':'
  const parts = (env.PATH ?? env.Path ?? '').split(separator).filter(part => part !== '')
  for (const dir of pluginToolSearchDirs(platform, env, home, nodeDir)) {
    if (!parts.includes(dir)) parts.push(dir)
  }
  return { ...env, CI: 'true', PATH: parts.join(separator) }
}

/** Desktop 桥接在 Web 下不会设置 DSH_PNPM_ENTRY；补上 Node 自带的 corepack pnpm。 */
export function ensurePnpmEntry(
  env: NodeJS.ProcessEnv = process.env,
  nodeDir: string = dirname(process.execPath),
): string | undefined {
  const existing = (env.DSH_PNPM_ENTRY ?? '').trim()
  if (existing !== '') return existing
  const candidate = join(nodeDir, 'node_modules', 'corepack', 'dist', 'pnpm.js')
  if (!existsSync(candidate)) return undefined
  return candidate
}

/** Desktop 桥接当前从 process.env 同步读取 pnpm 入口；调用结束后立即恢复，避免污染后续子进程。 */
export function withPnpmEntry<T>(
  callback: () => T,
  env: NodeJS.ProcessEnv = process.env,
  nodeDir: string = dirname(process.execPath),
): T {
  const entry = ensurePnpmEntry(env, nodeDir)
  if (entry === undefined) return callback()
  const hadEntry = Object.prototype.hasOwnProperty.call(env, 'DSH_PNPM_ENTRY')
  const previous = env.DSH_PNPM_ENTRY
  env.DSH_PNPM_ENTRY = entry
  try {
    return callback()
  } finally {
    if (hadEntry) env.DSH_PNPM_ENTRY = previous
    else delete env.DSH_PNPM_ENTRY
  }
}

/**
 * 复用启动当前服务的 DSH CLI：它会通过 pnpm 从 npm 安装或更新，并自动维护
 * dsh.profile.bundles，避免浏览器端直接管理 profile 文件。
 */
export function pluginExecArgv(args: readonly string[] = process.execArgv): string[] {
  return args.filter(arg => !/^--(?:inspect|inspect-brk|debug|debug-brk)(?:=|$)/.test(arg))
}

export type DependencyInstallHooks = {
  /** 可选观察/测试注入点；在 Profile 写盘边界调用，调用后再次检查取消状态。 */
  beforeProfileWrite?: (target: string) => void | Promise<void>
}

interface InstallSession {
  generation: number
  controller: AbortController
  signal: AbortSignal
  hooks: DependencyInstallHooks
}

const activePluginChildren = new Set<ChildProcess>()
const activeDesktopPluginHandles = new Set<DesktopPnpmHandle>()
const terminatedPluginChildren = new WeakSet<ChildProcess>()
const cancelledDesktopPluginHandles = new WeakSet<DesktopPnpmHandle>()
let activeInstallSession: InstallSession | undefined

function terminatePluginChild(child: ChildProcess): void {
  if (terminatedPluginChildren.has(child) || child.exitCode !== null || child.killed) return
  terminatedPluginChildren.add(child)
  if (process.platform === 'win32' && child.pid !== undefined) {
    const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
    killer.once('error', () => { child.kill('SIGTERM') })
    killer.unref()
    return
  }
  child.kill('SIGTERM')
}

function cancelDesktopPluginHandle(handle: DesktopPnpmHandle): void {
  if (cancelledDesktopPluginHandles.has(handle)) return
  cancelledDesktopPluginHandles.add(handle)
  handle.cancel()
}

/** 插件停用时使全部在途安装失效，并终止仍在运行的安装进程。 */
export function disposeDependencyInstaller(): void {
  installerGeneration += 1
  activeInstallSession?.controller.abort()
  for (const child of activePluginChildren) terminatePluginChild(child)
  for (const handle of activeDesktopPluginHandles) cancelDesktopPluginHandle(handle)
}

export function monitorPluginChild(
  child: ChildProcess,
  timeoutMs = PLUGIN_INSTALL_TIMEOUT_MS,
  environmentKind: DependencyRuntime['environmentKind'] = 'cli',
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    activePluginChildren.add(child)
    let output = ''
    let settled = false
    let timeout: NodeJS.Timeout | undefined
    const collect = (chunk: Buffer): void => {
      const text = String(chunk)
      output = `${output}${text}`.slice(-64 * 1024)
      noteInstallOutput(text)
    }
    const onAbort = (): void => {
      terminatePluginChild(child)
      finish(new DependencyInstallCancelledError())
    }
    const finish = (error?: Error): void => {
      if (settled) return
      settled = true
      if (timeout !== undefined) clearTimeout(timeout)
      signal?.removeEventListener('abort', onAbort)
      activePluginChildren.delete(child)
      error === undefined ? resolvePromise() : reject(error)
    }
    child.stdout?.on('data', collect)
    child.stderr?.on('data', collect)
    child.once('error', () => { finish(new Error('无法启动 DSH 插件安装命令。请确认 Node.js 与 pnpm 可用后重试。')) })
    child.once('exit', code => { finish(code === 0 ? undefined : pluginCommandError(output, environmentKind)) })
    timeout = setTimeout(() => {
      terminatePluginChild(child)
      finish(new Error('插件安装超时，已终止安装进程。请检查网络后重试。'))
    }, timeoutMs)
    timeout.unref?.()
    if (signal?.aborted === true) onAbort()
    else signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function monitorDesktopPlugin(handle: DesktopPnpmHandle, timeoutMs = PLUGIN_INSTALL_TIMEOUT_MS, signal?: AbortSignal): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    activeDesktopPluginHandles.add(handle)
    let output = ''
    let settled = false
    let timeout: NodeJS.Timeout | undefined
    const collect = (chunk: Buffer | string): void => {
      const text = String(chunk)
      output = `${output}${text}`.slice(-64 * 1024)
      noteInstallOutput(text)
    }
    const onAbort = (): void => {
      cancelDesktopPluginHandle(handle)
      finish(new DependencyInstallCancelledError())
    }
    const finish = (error?: Error): void => {
      if (settled) return
      settled = true
      if (timeout !== undefined) clearTimeout(timeout)
      signal?.removeEventListener('abort', onAbort)
      activeDesktopPluginHandles.delete(handle)
      error === undefined ? resolvePromise() : reject(error)
    }
    handle.stdout?.on('data', collect)
    handle.stderr?.on('data', collect)
    handle.stdout?.once('error', () => { cancelDesktopPluginHandle(handle); finish(new Error('无法读取 DSH Desktop 插件安装输出。')) })
    handle.stderr?.once('error', () => { cancelDesktopPluginHandle(handle); finish(new Error('无法读取 DSH Desktop 插件安装输出。')) })
    void handle.done.then(
      outcome => { finish(outcome.exitCode === 0 && outcome.signal === null ? undefined : pluginCommandError(output, 'desktop')) },
      () => { finish(pluginCommandError(output, 'desktop')) },
    )
    timeout = setTimeout(() => {
      cancelDesktopPluginHandle(handle)
      finish(new Error('插件安装超时，已终止安装进程。请检查网络后重试。'))
    }, timeoutMs)
    timeout.unref?.()
    if (signal?.aborted === true) onAbort()
    else signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export function runDshPlugin(
  args: readonly string[],
  runtime: DependencyRuntime = resolveDependencyRuntime(),
  timeoutMs = PLUGIN_INSTALL_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<void> {
  assertInstallActive(signal)
  const desktopPnpm = runtime.desktopPnpm
  if (desktopPnpm !== undefined) {
    const handle = withPnpmEntry(() => desktopPnpm.runPlugin(args, runtime.profileDir, signal))
    try {
      assertInstallActive(signal)
    } catch (error) {
      cancelDesktopPluginHandle(handle)
      throw error
    }
    return monitorDesktopPlugin(handle, timeoutMs, signal)
  }
  const packageManager = runtime.packageManager
  if (packageManager !== undefined) {
    assertInstallActive(signal)
    const child = spawn(packageManager.command, [...packageManager.args, ...args], {
      cwd: runtime.profileDir,
      env: { ...pluginSpawnEnv(), ...runtime.pluginEnv, ...packageManager.env },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      signal,
    })
    return monitorPluginChild(child, timeoutMs, 'desktop', signal)
  }
  const entry = runtime.cliEntry ?? resolveDshCliEntry()
  if (isOfficialDesktopHostEntry(entry)) throw new Error('无法定位 DSH CLI。请从 DSH 命令启动 Web 服务后重试。')
  assertInstallActive(signal)
  const child = spawn(process.execPath, [...pluginExecArgv(), entry, 'plugin', '--profile', runtime.profileName, ...args], {
    cwd: process.cwd(),
    env: { ...pluginSpawnEnv(), ...runtime.pluginEnv },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    signal,
  })
  return monitorPluginChild(child, timeoutMs, runtime.environmentKind, signal)
}

/** 并发安装互斥：pnpm 锁文件竞争会触发 EPERM/EBUSY，同一时间只允许一个安装进程。 */
let installing = false

function beginInstallSession(hooks: DependencyInstallHooks): InstallSession {
  if (installing) throw new Error('已有依赖安装正在进行，请等待完成后再试。')
  installing = true
  const controller = new AbortController()
  const session: InstallSession = { generation: installerGeneration, controller, signal: controller.signal, hooks }
  activeInstallSession = session
  return session
}

async function beforeProfileWrite(session: InstallSession, target: string): Promise<void> {
  await session.hooks.beforeProfileWrite?.(target)
  assertInstallActive(session.signal)
}

function finishInstallSession(session: InstallSession): void {
  if (activeInstallSession === session) {
    activeInstallSession = undefined
    installing = false
  }
}

/** 仅允许安装固定依赖，避免把浏览器输入转成任意命令。 */
export async function installDependency(
  id: string | null,
  requestHotUpdate: () => boolean = requestDesktopHotUpdate,
  runtime: DependencyRuntime = resolveDependencyRuntime(),
  hooks: DependencyInstallHooks = {},
): Promise<readonly DependencyStatus[]> {
  const session = beginInstallSession(hooks)
  try {
    return await installDependenciesLocked([id], requestHotUpdate, runtime, session)
  } finally {
    finishInstallSession(session)
  }
}

export type UpdateAllDependenciesResult = {
  dependencies: readonly DependencyStatus[]
  updatedCount: number
}

/** 顶部批量操作同时安装缺失插件并更新落后版本。 */
export function updatableDependencyIds(statuses: readonly DependencyStatus[]): ManagedDependencyId[] {
  return statuses.filter(status => !status.installed || status.updateAvailable).map(status => status.id)
}

/** 把所有待安装/更新版本一次写入清单，最后只请求一次桌面热更新。 */
export async function updateAllDependencies(
  requestHotUpdate: () => boolean = requestDesktopHotUpdate,
  runtime: DependencyRuntime = resolveDependencyRuntime(),
  hooks: DependencyInstallHooks = {},
): Promise<UpdateAllDependenciesResult> {
  const session = beginInstallSession(hooks)
  try {
    const current = await dependencyStatuses(runtime, session.signal)
    assertInstallActive(session.signal)
    const ids = updatableDependencyIds(current)
    if (ids.length === 0) return { dependencies: current, updatedCount: 0 }
    const dependencies = await installDependenciesLocked(ids, requestHotUpdate, runtime, session)
    return { dependencies, updatedCount: ids.length }
  } finally {
    finishInstallSession(session)
  }
}

async function installDependenciesLocked(
  ids: readonly (string | null)[],
  requestHotUpdate: () => boolean,
  runtime: DependencyRuntime,
  session: InstallSession,
): Promise<readonly DependencyStatus[]> {
  const { signal } = session
  assertInstallActive(signal)
  const dependencies = [...new Set(ids)].map((id) => {
    const dependency = managedDependency(id)
    if (dependency === undefined) throw new Error('不支持安装该依赖。')
    return dependency
  })
  const declared = await declaredPluginNames(runtime)
  assertInstallActive(signal)
  const requestedTargets = await Promise.all(dependencies.map(async (dependency) => {
    const latestVersion = await npmLatestVersion(dependency.packageName, signal)
    assertInstallActive(signal)
    if (latestVersion === undefined) throw new Error('无法获取 npm 最新版本，请检查网络或 npm registry 后重试。')
    const packageName = resolveDshPluginTarget(dependency.packageName, declared)
    const version = packageName === dependency.packageName ? latestVersion : await npmLatestVersion(packageName, signal)
    assertInstallActive(signal)
    if (version === undefined) throw new Error('无法获取 npm 最新版本，请检查网络或 npm registry 后重试。')
    return { packageName, version }
  }))
  assertInstallActive(signal)
  const requestedVersions = new Map(requestedTargets.map(target => [target.packageName, target.version]))
  const targetPackages = directPackagesForInstall(requestedTargets.map(target => target.packageName), declared)
  const targets = await Promise.all(targetPackages.map(async (packageName) => {
    const requestedVersion = requestedVersions.get(packageName)
    if (requestedVersion !== undefined) return { packageName, version: requestedVersion }
    let version = await installedPackageVersion(packageName, runtime)
    assertInstallActive(signal)
    version ??= await npmLatestVersion(packageName, signal)
    assertInstallActive(signal)
    if (version === undefined) throw new Error('无法读取 Suite 成员版本，请检查 npm 安装后重试。')
    return { packageName, version }
  }))
  assertInstallActive(signal)
  beginInstallProgress(targets.map(target => `${target.packageName}@${target.version}`).join(', '))
  try {
    const remove = [...new Set(targets.flatMap(target => pluginsToRemoveBeforeInstall(declared, target.packageName)))]
    await beforeProfileWrite(session, 'pnpm-workspace.yaml')
    await ensureRequiredBuildPolicies(runtime, signal)
    assertInstallActive(signal)
    for (const target of targets) {
      assertInstallActive(signal)
      if (!isOfficialRuntimePackage(target.packageName)) {
        await beforeProfileWrite(session, `remove:${target.packageName}`)
        await removeUnmountedPackagePath(target.packageName, runtime, signal)
      }
      assertInstallActive(signal)
      await beforeProfileWrite(session, `pending:${target.packageName}`)
      await recordPendingUpdate(target.packageName, target.version, runtime, signal)
    }
    if (remove.length > 0) {
      assertInstallActive(signal)
      await runDshPlugin(['remove', ...remove], runtime, PLUGIN_INSTALL_TIMEOUT_MS, signal)
      assertInstallActive(signal)
    }
    assertInstallActive(signal)
    if (runtime.desktopPnpm === undefined && requestHotUpdate()) {
      assertInstallActive(signal)
      for (const target of targets) {
        assertInstallActive(signal)
        if (!isOfficialRuntimePackage(target.packageName)) {
          await beforeProfileWrite(session, `declared:${target.packageName}`)
          await recordDeclaredVersion(target.packageName, target.version, runtime, signal)
        }
      }
      assertInstallActive(signal)
      return await dependencyStatuses(runtime, signal)
    }
    const officialTargets = targets.filter(target => isOfficialRuntimePackage(target.packageName))
    const communityTargets = targets.filter(target => !isOfficialRuntimePackage(target.packageName))
    const batches = [
      ...officialTargets.map(target => [target]),
      ...(communityTargets.length === 0 ? [] : [communityTargets]),
    ]
    /*
     * 2026-12-27：不再传 `--config.minimumReleaseAge=0`。那是上游为了让「用户点名的版本立刻装上」
     * 而单次关闭 pnpm 的发布冷静期。实测（pnpm 11.28.5）：DSH profile 没有显式配置冷静期时，
     * 内置默认 1440 分钟是**非严格**的——太新的精确版本会被 pnpm 自动记进 profile 的豁免名单后照装，
     * 点名安装不受影响；而按范围解析的传递依赖重新获得冷静期（这正是它防的那类供应链事故）。
     * 只有 profile 显式配置了冷静期（= 严格模式）才会报 ERR_PNPM_NO_MATURE_MATCHING_VERSION，
     * 由 pluginCommandError 翻译成可读提示。
     */
    for (const batch of batches) {
      assertInstallActive(signal)
      await runDshPlugin(['add', ...batch.map(target => `${target.packageName}@${target.version}`), '--registry=https://registry.npmjs.org/'], runtime, PLUGIN_INSTALL_TIMEOUT_MS, signal)
      assertInstallActive(signal)
      for (const target of batch) {
        if (runtime.packageManager !== undefined) {
          await beforeProfileWrite(session, `bundle:${target.packageName}`)
          await declareProfileBundle(target.packageName, runtime, signal)
        }
        assertInstallActive(signal)
        await waitUntilPluginMounted(target.packageName, target.version, runtime, PLUGIN_MOUNT_TIMEOUT_MS, signal)
        assertInstallActive(signal)
        if (!isOfficialRuntimePackage(target.packageName)) {
          await beforeProfileWrite(session, `declared:${target.packageName}`)
          await recordDeclaredVersion(target.packageName, target.version, runtime, signal)
        }
        assertInstallActive(signal)
        await beforeProfileWrite(session, `pending-remove:${target.packageName}`)
        await removePendingUpdate(target.packageName, runtime, signal)
      }
    }
    assertInstallActive(signal)
    return await dependencyStatuses(runtime, signal)
  } finally {
    endInstallProgress()
  }
}
