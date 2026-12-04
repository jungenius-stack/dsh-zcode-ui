/**
 * 3.4-1 Host 依赖安装取消回归。
 *
 * 隔离约定：
 * - 每个测试使用临时 Profile；
 * - pre-spawn 使用 deferred fetch 与 beforeProfileWrite fs 边界注入；
 * - 子进程使用 fake child / fake desktop handle；
 * - 测试结束等待 install Promise 结算，确保 installing/session/active Set 由 finally/finish 释放；
 * - Date.now 按测试递增，绕过 npm latest 缓存。
 */
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import {
  DependencyInstallCancelledError,
  disposeDependencyInstaller,
  installDependency,
  monitorPluginChild,
  scheduleParentPluginReload,
  updateAllDependencies,
} from '../src/dependency-manager.ts'

let cacheClock = Date.now()

function isolate(t) {
  t.mock.method(Date, 'now', () => cacheClock)
  t.after(() => { cacheClock += 6 * 60 * 1000 })
  t.after(() => disposeDependencyInstaller())
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function versionResponse(version = '9.9.9') {
  return new Response(JSON.stringify({ version }), { status: 200 })
}

async function profileFixture(t, { bundles = [], installed = false } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'dcu-install-cancel-'))
  const profile = join(root, 'profile')
  await mkdir(profile, { recursive: true })
  await writeFile(join(profile, 'package.json'), JSON.stringify({ dsh: { profile: { bundles } } }))
  if (installed) {
    const packageDir = join(profile, 'node_modules', 'dsh-zcode-ui')
    await mkdir(packageDir, { recursive: true })
    await writeFile(join(packageDir, 'package.json'), JSON.stringify({ name: 'dsh-zcode-ui', version: '9.9.9' }))
  }
  t.after(() => rm(root, { recursive: true, force: true }))
  return { root, profile }
}

function runtimeFor(profile, runPlugin) {
  return {
    environmentKind: 'desktop',
    profileName: 'test',
    profileDir: profile,
    runtimeRoots: [],
    desktopPnpm: { runPlugin },
  }
}

function fakeHandle() {
  const done = deferred()
  const handle = {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    done: done.promise,
    cancelCount: 0,
    cancel() { this.cancelCount += 1 },
  }
  return { handle, done }
}

function fakeChild() {
  const child = new EventEmitter()
  Object.assign(child, {
    stdout: null,
    stderr: null,
    exitCode: null,
    killed: false,
    killCount: 0,
    kill(signal = 'SIGTERM') {
      this.killCount += 1
      this.killed = true
      this.killedSignal = signal
      return true
    },
  })
  return child
}

async function exists(path) {
  try { await readFile(path); return true } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

test('pre-spawn：install 启动后立即 dispose，不 fetch、不写 Profile、不 spawn', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t)
  let fetchCalls = 0
  let spawnCalls = 0
  t.mock.method(globalThis, 'fetch', async () => { fetchCalls += 1; return versionResponse() })
  const runtime = runtimeFor(profile, () => { spawnCalls += 1; throw new Error('不应 spawn') })
  const promise = installDependency('ui', () => { throw new Error('不应 hot update') }, runtime)
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  disposeDependencyInstaller()
  await rejection
  assert.equal(fetchCalls, 0)
  assert.equal(spawnCalls, 0)
  assert.equal(await exists(join(profile, 'pnpm-workspace.yaml')), false)
  assert.equal(await exists(join(profile, '.dsh-pending-updates.json')), false)
})

test('npm 查询中 dispose：取消错误不吞成 undefined，且不继续 spawn', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t)
  const query = deferred()
  const fetched = deferred()
  let spawnCalls = 0
  t.mock.method(globalThis, 'fetch', async (_input, init) => { fetched.resolve(init.signal); return query.promise })
  const runtime = runtimeFor(profile, () => { spawnCalls += 1; throw new Error('不应 spawn') })
  const promise = installDependency('ui', () => { throw new Error('不应 hot update') }, runtime)
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  const requestSignal = await fetched.promise
  disposeDependencyInstaller()
  assert.equal(requestSignal.aborted, true)
  query.resolve(versionResponse())
  await rejection
  assert.equal(spawnCalls, 0)
  assert.equal(await exists(join(profile, 'pnpm-workspace.yaml')), false)
  assert.equal(await exists(join(profile, '.dsh-pending-updates.json')), false)
})

test('fs 写边界注入中 dispose：不写 workspace/pending，也不 spawn', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t)
  const boundary = deferred()
  const reached = deferred()
  let spawnCalls = 0
  t.mock.method(globalThis, 'fetch', async () => versionResponse())
  const runtime = runtimeFor(profile, () => { spawnCalls += 1; throw new Error('不应 spawn') })
  const promise = installDependency('ui', () => { throw new Error('不应 hot update') }, runtime, {
    beforeProfileWrite(target) {
      if (target === 'pnpm-workspace.yaml') {
        reached.resolve()
        return boundary.promise
      }
    },
  })
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  await reached.promise
  disposeDependencyInstaller()
  boundary.resolve()
  await rejection
  assert.equal(spawnCalls, 0)
  assert.equal(await exists(join(profile, 'pnpm-workspace.yaml')), false)
  assert.equal(await exists(join(profile, '.dsh-pending-updates.json')), false)
})

test('已 spawn 的 desktop handle 仍被 cancel，且不继续写 Profile/hot update', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t)
  const started = deferred()
  const { handle, done } = fakeHandle()
  let hotUpdates = 0
  t.mock.method(globalThis, 'fetch', async () => versionResponse())
  const runtime = runtimeFor(profile, () => { started.resolve(); return handle })
  const promise = installDependency('ui', () => { hotUpdates += 1; return true }, runtime)
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  await started.promise
  const pendingBefore = await readFile(join(profile, '.dsh-pending-updates.json'), 'utf8')
  disposeDependencyInstaller()
  assert.equal(handle.cancelCount, 1)
  done.resolve({ exitCode: 0, signal: null })
  await rejection
  assert.equal(hotUpdates, 0)
  assert.equal(await readFile(join(profile, '.dsh-pending-updates.json'), 'utf8'), pendingBefore)
})

test('mount 等待中 dispose：立即退出等待并拒绝，不 hot update', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t, { bundles: ['dsh-zcode-ui'] })
  const started = deferred()
  const { handle, done } = fakeHandle()
  let hotUpdates = 0
  t.mock.method(globalThis, 'fetch', async () => versionResponse())
  const runtime = runtimeFor(profile, () => { started.resolve(); return handle })
  const promise = installDependency('ui', () => { hotUpdates += 1; return true }, runtime)
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  await started.promise
  done.resolve({ exitCode: 0, signal: null })
  await new Promise(resolve => setTimeout(resolve, 20))
  disposeDependencyInstaller()
  await rejection
  assert.equal(hotUpdates, 0)
  assert.equal(handle.cancelCount, 0)
})

test('updateAll 下载统计挂起时 dispose 快速拒绝，且新安装可开始', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t)
  const query = deferred()
  const fetched = deferred()
  const secondStarted = deferred()
  const secondHandle = fakeHandle()
  let firstFetch = true
  let spawnCalls = 0
  t.mock.method(globalThis, 'fetch', async (_input, init) => {
    if (firstFetch) {
      firstFetch = false
      fetched.resolve(init.signal)
      return query.promise
    }
    return versionResponse()
  })
  const runtime = runtimeFor(profile, () => {
    spawnCalls += 1
    secondStarted.resolve()
    return secondHandle.handle
  })
  const promise = updateAllDependencies(() => { throw new Error('不应 hot update') }, runtime)
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  const requestSignal = await fetched.promise
  disposeDependencyInstaller()
  assert.equal(requestSignal.aborted, true)
  let timer
  const result = await Promise.race([
    rejection.then(() => 'cancelled'),
    new Promise(resolve => { timer = setTimeout(() => resolve('timeout'), 500) }),
  ])
  clearTimeout(timer)
  assert.equal(result, 'cancelled')
  assert.equal(spawnCalls, 0)

  const second = installDependency('ui', () => { throw new Error('不应 hot update') }, runtime)
  const secondRejection = assert.rejects(second, DependencyInstallCancelledError)
  await secondStarted.promise
  disposeDependencyInstaller()
  secondHandle.done.resolve({ exitCode: 0, signal: null })
  await secondRejection
  assert.equal(spawnCalls, 1)
  query.resolve(new Response(JSON.stringify({}), { status: 200 }))
})

test('monitor abort 只终止一次，finish 移除 abort listener 并释放 active Set', async (t) => {
  isolate(t)
  const child = fakeChild()
  const controller = new AbortController()
  const removals = []
  const nativeRemove = controller.signal.removeEventListener.bind(controller.signal)
  controller.signal.removeEventListener = (type, listener, options) => {
    removals.push(type)
    return nativeRemove(type, listener, options)
  }
  const promise = monitorPluginChild(child, 1_000, 'cli', controller.signal)
  const rejection = assert.rejects(promise, DependencyInstallCancelledError)
  controller.abort()
  controller.abort()
  await rejection
  assert.equal(child.killCount, 1)
  assert.ok(removals.includes('abort'))
  disposeDependencyInstaller()
  assert.equal(child.killCount, 1)
})

test('parent reload guard 在 dispose/invalidate 后不发送 IPC', async (t) => {
  isolate(t)
  const previousSend = process.send
  const previousConnected = process.connected
  let sent = 0
  process.send = () => { sent += 1; return true }
  process.connected = true
  try {
    scheduleParentPluginReload(0, () => false)
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(sent, 0)
  } finally {
    process.send = previousSend
    process.connected = previousConnected
  }
})

test('正常 install/dispose 10 次无 active handle、pending 文件或迟到 hot update', async (t) => {
  isolate(t)
  const { profile } = await profileFixture(t, { bundles: ['dsh-zcode-ui'], installed: true })
  t.mock.method(globalThis, 'fetch', async input => {
    const url = String(input)
    return url.endsWith('/latest') || url.endsWith('/next') ? versionResponse() : new Response(JSON.stringify({}), { status: 200 })
  })
  const handles = []
  const runtime = runtimeFor(profile, () => {
    const fake = fakeHandle()
    handles.push(fake.handle)
    fake.done.resolve({ exitCode: 0, signal: null })
    return fake.handle
  })
  let hotUpdates = 0
  for (let index = 0; index < 10; index += 1) {
    await installDependency('ui', () => { hotUpdates += 1; return true }, runtime)
    disposeDependencyInstaller()
    assert.equal(await exists(join(profile, '.dsh-pending-updates.json')), false)
  }
  assert.equal(handles.length, 10)
  assert.equal(handles.every(handle => handle.cancelCount === 0), true)
  assert.equal(hotUpdates, 0)
})
