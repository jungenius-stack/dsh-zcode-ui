/**
 * 3.4-1 npm 下载统计取消回归：shared pending 与可取消队列。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { DependencyInstallCancelledError } from '../src/install-cancellation.ts'
import { npmTotalDownloads } from '../src/npm-downloads.ts'

let packageSequence = 0
function packageName(prefix) { return `dcu-${prefix}-${Date.now()}-${++packageSequence}` }

function deferred() {
  let resolve
  const promise = new Promise(res => { resolve = res })
  return { promise, resolve }
}

test('关于页先发起：安装调用方取消立即拒绝，但不 abort 共享 fetch', async (t) => {
  const pkg = packageName('shared-about')
  const request = deferred()
  const fetched = deferred()
  t.mock.method(globalThis, 'fetch', async (_input, init) => { fetched.resolve(init.signal); return request.promise })
  const about = npmTotalDownloads(pkg)
  const sharedSignal = await fetched.promise
  const controller = new AbortController()
  const install = npmTotalDownloads(pkg, controller.signal)
  const rejection = assert.rejects(install, DependencyInstallCancelledError)
  controller.abort()
  await rejection
  assert.equal(sharedSignal.aborted, false)
  request.resolve(new Response(JSON.stringify({}), { status: 200 }))
  assert.equal(await about, undefined)
})

test('安装先发起：取消 abort 底层 metadata fetch', async (t) => {
  const pkg = packageName('shared-install')
  const request = deferred()
  const fetched = deferred()
  t.mock.method(globalThis, 'fetch', async (_input, init) => { fetched.resolve(init.signal); return request.promise })
  const controller = new AbortController()
  const install = npmTotalDownloads(pkg, controller.signal)
  const rejection = assert.rejects(install, DependencyInstallCancelledError)
  const requestSignal = await fetched.promise
  controller.abort()
  assert.equal(requestSignal.aborted, true)
  await rejection
  request.resolve(new Response(JSON.stringify({}), { status: 200 }))
  await new Promise(resolve => setTimeout(resolve, 0))
})

test('安装取消传播到 downloads fetch，而不只 metadata fetch', async (t) => {
  const pkg = packageName('downloads-signal')
  const downloads = deferred()
  const downloadsStarted = deferred()
  let call = 0
  t.mock.method(globalThis, 'fetch', async (_input, init) => {
    call += 1
    if (call === 1) return new Response(JSON.stringify({ time: { created: '2020-01-01T00:00:00Z' } }), { status: 200 })
    downloadsStarted.resolve(init.signal)
    return downloads.promise
  })
  const controller = new AbortController()
  const install = npmTotalDownloads(pkg, controller.signal)
  const rejection = assert.rejects(install, DependencyInstallCancelledError)
  const requestSignal = await downloadsStarted.promise
  controller.abort()
  assert.equal(requestSignal.aborted, true)
  await rejection
  downloads.resolve(new Response(JSON.stringify({}), { status: 200 }))
  await new Promise(resolve => setTimeout(resolve, 0))
})

test('查询队列中的请求可取消，且不占用后续下载名额', async (t) => {
  const requests = []
  const fourStarted = deferred()
  t.mock.method(globalThis, 'fetch', () => {
    const request = deferred()
    requests.push(request)
    if (requests.length === 4) fourStarted.resolve()
    return request.promise
  })
  const active = Array.from({ length: 4 }, () => npmTotalDownloads(packageName('queue-active')))
  await fourStarted.promise
  const controller = new AbortController()
  const queued = npmTotalDownloads(packageName('queue-cancelled'), controller.signal)
  const rejection = assert.rejects(queued, DependencyInstallCancelledError)
  controller.abort()
  await rejection
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(requests.length, 4)
  for (const request of requests) request.resolve(new Response(JSON.stringify({}), { status: 200 }))
  assert.deepEqual(await Promise.all(active), [undefined, undefined, undefined, undefined])
})
