export const CHANNELS_ENDPOINT = '/api/dsh-im-connect/channels'
/**
 * 频道会话的 id 前缀——外来契约，真值在 IM Connect 插件里（`lib/engine/session-id.js`）。
 *
 * 2026-12-07（GLM 审计第 3 批查实）：IM Connect 1.0.19（2026-10-27）起，新建会话统一为
 * `dsh-im-session-<uuid>`；`im:` 是早期的语义化 ID（`im:<渠道>:<类型>:<对象>`），只用于存量会话。
 * 此前这里只有 `im:`，新前缀的频道会话于是被当成普通任务：混进任务树（workspace-browser.ts）、
 * 漏出定时树的排除名单（ScheduleBrowser.tsx）、被自动起标题（session-title.ts）。
 * 取证对象：`@michengai/dsh-im-connect@1.0.58` 的 `IM_SESSION_PREFIX` / `IM_SESSION_PREFIX_LEGACY`
 * 与其 CHANGELOG 1.0.19；对方自己的 `isImSessionId` 两代都认，这里与它保持一致。
 * 判定一律走 isChannelSession，不要直接拿某一个前缀常量去匹配。
 * 复核条件：IM Connect 再改 id 格式，或宣布不再兼容 `im:` 存量。
 */
export const CHANNEL_SESSION_PREFIX = 'dsh-im-session-'
/** 早期语义化 ID 前缀，仅存量会话使用。 */
export const LEGACY_CHANNEL_SESSION_PREFIX = 'im:'

export type ChannelSession = {
  sessionId: string
  title: string
  updatedAt?: number
  running: boolean
}

export type ChannelGroup = {
  id: string
  label: string
  sessions: ChannelSession[]
}

/** DSH 会话头不能写 origin=im，频道会话只靠 id 前缀（新旧两代都认）。 */
export function isChannelSession(id: string): boolean {
  return id.startsWith(CHANNEL_SESSION_PREFIX) || id.startsWith(LEGACY_CHANNEL_SESSION_PREFIX)
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback
}

function updatedAt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value !== '') {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

export function parseChannelSession(value: unknown): ChannelSession | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  const sessionId = text(row.sessionId)
  if (sessionId === '') return undefined
  return {
    sessionId,
    title: text(row.title) || text(row.chatId) || sessionId,
    updatedAt: updatedAt(row.updatedAt),
    running: row.running === true,
  }
}

export function parseChannelGroups(payload: unknown, fallbackLabel = ''): ChannelGroup[] {
  const root = payload !== null && typeof payload === 'object' ? payload as Record<string, unknown> : {}
  const raw = Array.isArray(root.groups) ? root.groups : Array.isArray(payload) ? payload : []
  return raw.flatMap((item, index) => {
    if (item === null || typeof item !== 'object') return []
    const group = item as Record<string, unknown>
    const sessions = Array.isArray(group.sessions) ? group.sessions.flatMap(session => {
      const parsed = parseChannelSession(session)
      return parsed === undefined ? [] : [parsed]
    }) : []
    return [{
      id: text(group.id, `channel-${index}`),
      label: text(group.label, text(group.title, fallbackLabel)),
      sessions,
    }]
  })
}

/** 读取 IM 频道分组；失败时交给界面显示空态或错误。 */
export async function loadChannelGroups(signal?: AbortSignal, fallbackLabel = ''): Promise<ChannelGroup[]> {
  const response = await fetch(CHANNELS_ENDPOINT, { cache: 'no-store', signal })
  let payload: unknown
  try {
    payload = await response.json() as unknown
  } catch {
    throw new Error(response.ok ? '频道会话数据格式无效' : '无法读取频道会话')
  }
  const root = payload !== null && typeof payload === 'object' ? payload as Record<string, unknown> : {}
  if (!response.ok) throw new Error(text(root.error, '无法读取频道会话'))
  if (root.ok === false) throw new Error(text(root.error, '无法读取频道会话'))
  return parseChannelGroups(payload, fallbackLabel)
}
