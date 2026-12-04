/**
 * Node 运行时版本门禁（2026-12-04）。
 *
 * 支持范围与 package.json engines.node 保持一致：^22.19.0 || >=24.0.0。
 * 纯函数便于回归测试；gate 在运行任何 lane 之前调用。
 */
export const SUPPORTED_NODE_RANGE = '^22.19.0 || >=24.0.0'
export const SUGGESTED_NODE_VERSION = '22.23.4'

export function parseNodeVersion(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(version))
  if (match === null) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  }
}

export function isSupportedNode(version) {
  const parsed = parseNodeVersion(version)
  if (parsed === null) return false
  return (parsed.major === 22 && parsed.minor >= 19) || parsed.major >= 24
}

export function formatNodePrecheckError(currentVersion, suggestedVersion = SUGGESTED_NODE_VERSION) {
  return `Node 运行时版本不受支持：当前 ${currentVersion}；支持范围 ${SUPPORTED_NODE_RANGE}；建议使用 ${suggestedVersion}（或 >=24.0.0）。`
}
