/** Host 安装与 npm 查询共用的取消原语，避免 dependency-manager 与 npm-downloads 循环依赖。 */
export class DependencyInstallCancelledError extends Error {
  constructor() {
    super('依赖安装已取消。')
    this.name = 'DependencyInstallCancelledError'
  }
}

export function throwIfInstallCancelled(signal?: AbortSignal): void {
  if (signal?.aborted === true) throw new DependencyInstallCancelledError()
}

/** 合并调用方取消信号与单次请求超时；调用方未提供 signal 时仅使用 timeout。 */
export function installSignalWithTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  if (signal?.aborted === true) return signal
  const timeout = AbortSignal.timeout(timeoutMs)
  if (signal === undefined) return timeout
  const controller = new AbortController()
  const fromInstall = (): void => { controller.abort(signal.reason) }
  const fromTimeout = (): void => { controller.abort(timeout.reason) }
  const cleanup = (): void => {
    signal.removeEventListener('abort', fromInstall)
    timeout.removeEventListener('abort', fromTimeout)
  }
  controller.signal.addEventListener('abort', cleanup, { once: true })
  signal.addEventListener('abort', fromInstall, { once: true })
  timeout.addEventListener('abort', fromTimeout, { once: true })
  if (timeout.aborted) fromTimeout()
  return controller.signal
}
