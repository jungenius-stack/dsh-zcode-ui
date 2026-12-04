/**
 * DSH 令牌兼容入口。
 *
 * 映射真源：docs/design-language/token-layers.json + docs/design-language/model.json。
 * 生成产物：zcode-tokens.generated.ts（由 scripts/generate-token-maps.mjs 生成，勿手改）。
 * 本文件只保留类型、renderTokenBlock 与兼容 re-export。
 */
export type TokenMap = Readonly<Record<string, string>>

export { ZCODE_LIGHT, ZCODE_DARK, ZCODE_STRUCTURAL } from './zcode-tokens.generated.ts'

/**
 * 渲染一个 CSS 变量块。
 * @param selector - 目标选择器。
 * @param tokens - 令牌映射。
 * @returns 形如 `selector{--a:b;--c:d}` 的 CSS 文本。
 */
export function renderTokenBlock(selector: string, tokens: TokenMap): string {
  const body = Object.entries(tokens)
    .map(([name, value]) => `${name}:${value}`)
    .join(';')
  return `${selector}{${body}}`
}
