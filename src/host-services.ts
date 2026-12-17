import type { Context } from '@deepseek-ai/cordis'
import type { SessionMigrationServices } from './session-migration.ts'

type HostTool = { name: string; description?: string }

type HttpRequest = {
  method?: string
  url?: string
  /** Node 原生请求头（小写键名），用于跨站请求判定。 */
  headers?: Record<string, string | string[] | undefined>
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | string>
}
type HttpResponse = {
  writeHead: (status: number, headers?: Record<string, string>) => void
  end: (body?: string) => void
}

type HostPeer = unknown

type HostRoute = {
  kind: 'exact'
  path: string
  /**
   * 2026-12-15（DSH 0.2.2-rc.2 `connection-page-peer`）：路由新增 `auth` 策略，默认 `required`。
   * 显式写出，避免依赖默认值；同时 handler 末尾多收一个准入 Peer。
   */
  auth?: 'anonymous' | 'required' | 'deny'
  handler: (request: HttpRequest, response: HttpResponse, peer?: HostPeer) => Promise<void>
}

type HostServices = SessionMigrationServices & {
  webServer: { register: (route: HostRoute) => () => void }
  /**
   * 2026-12-15（DSH 0.2.3-alpha.2 `tool-registry-roots`）：`ctx.tools.schemas()` 已随
   * `register/resolve/executable/definitions/schemas` 一起移除，`ctx.tools` 改为根注册表，
   * 列表能力迁到 `getAll(scope)`（返回 `ToolDefinition`，含 `name` / `description`）。
   * 旧写法会让 `requireService` 抛错 → `apply()` 整体失败 → 五个业务路由全部不注册
   * （活体表现为 `/api/dsh-codex-ui/*` 一律 404，而客户端皮肤照常生效）。
   */
  tools: { getAll: (scope?: unknown) => readonly HostTool[] }
}

function requireService<T extends object>(ctx: Context, key: string, method: keyof T): T {
  const service = ctx.get(key) as unknown
  if (service === null || typeof service !== 'object' || typeof (service as Record<string, unknown>)[method as string] !== 'function') {
    throw new Error(`zcode-ui-for-dsh 需要宿主服务 “${key}.${String(method)}”`)
  }
  return service as T
}

/** 在唯一的宿主边界校验服务能力；宿主 API 变更时立即失败，不会静默返回 503。 */
export function hostServices(ctx: Context): HostServices {
  const emit = ctx.emit as unknown as (event: string, ...args: unknown[]) => void
  return {
    webServer: requireService<HostServices['webServer']>(ctx, 'webServer', 'register'),
    agents: requireService<HostServices['agents']>(ctx, 'agents', 'get'),
    sessions: requireService<HostServices['sessions']>(ctx, 'sessions', 'get'),
    sessionPersistence: requireService<HostServices['sessionPersistence']>(ctx, 'sessionPersistence', 'list'),
    // 0.3 新增的 SessionData 服务（0.2 没有）：存在时走 0.3 的会话恢复路径，见 session-migration.ts。
    sessionData: ctx.get('sessionData') as HostServices['sessionData'],
    tools: requireService<HostServices['tools']>(ctx, 'tools', 'getAll'),
    workspaceRegistry: requireService<HostServices['workspaceRegistry']>(ctx, 'workspaceRegistry', 'list'),
    sessionProjectionCache: ctx.get('sessionProjectionCache') as HostServices['sessionProjectionCache'],
    emit: (event, ...args) => { emit.call(ctx, event, ...args) },
    logger: {
      warn: message => { ctx.logger.warn('%s', message) },
      info: message => { ctx.logger.info('%s', message) },
    },
  }
}
