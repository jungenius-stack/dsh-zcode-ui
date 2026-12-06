import assert from 'node:assert/strict'
import { CHANNELS_ENDPOINT, isChannelSession, loadChannelGroups, parseChannelGroups, parseChannelSession } from '../src/client/channel-api.ts'

assert.equal(CHANNELS_ENDPOINT, '/api/dsh-im-connect/channels')

assert.equal(parseChannelSession({}), undefined)
assert.deepEqual(parseChannelSession({ sessionId: 's1', title: '你好', updatedAt: '2026-08-18T10:00:00.000Z', running: true })?.title, '你好')
assert.equal(parseChannelGroups({ ok: true, groups: [{ id: 'telegram', label: 'Telegram', sessions: [{ sessionId: 's1', title: '你好' }] }] }).length, 1)
assert.equal(parseChannelGroups({ ok: true, groups: [{ id: 'telegram', label: 'Telegram', sessions: [{ sessionId: 's1', title: '你好' }] }] })[0].sessions[0].sessionId, 's1')
assert.equal(parseChannelGroups({ ok: true, groups: [{ id: 'custom', sessions: [] }] }, 'Channel')[0].label, 'Channel')
assert.equal(parseChannelGroups({ ok: true, groups: [{ id: 'custom', sessions: [] }] }, '频道')[0].label, '频道')
assert.equal(isChannelSession('im:telegram:dm:1:x'), true, '早期语义化 ID（存量会话）必须仍被认出')
// 2026-12-07（GLM 审计第 3 批查实）：IM Connect 1.0.19（2026-10-27）起新建频道会话为
// dsh-im-session-<uuid>；此前这里只认 im:，新会话被当成普通任务（见 channel-api.ts 头注）。
assert.equal(isChannelSession('dsh-im-session-3f2a9c1e-8b7d-4e6f-9a0b-1c2d3e4f5a6b'), true, 'IM Connect 1.0.19 起的新建频道会话必须被认出')
assert.equal(isChannelSession('dsh-im-connect'), false)
assert.equal(isChannelSession('dsh-im-session'), false, '前缀必须完整匹配，不得把同名开头的其他 id 当成频道会话')
assert.equal(isChannelSession('a'), false)

const originalFetch = globalThis.fetch
try {
  globalThis.fetch = async () => new Response('<html>Bad gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } })
  await assert.rejects(loadChannelGroups(), /无法读取频道会话/, '非 JSON 网关错误必须保留稳定错误文案')
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'IM 服务暂不可用' }), { status: 503, headers: { 'content-type': 'application/json' } })
  await assert.rejects(loadChannelGroups(), /IM 服务暂不可用/, '非 2xx JSON 响应必须保留服务端 error')
} finally {
  globalThis.fetch = originalFetch
}
