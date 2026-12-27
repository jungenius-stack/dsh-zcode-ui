import { Menu as HostMenu, type MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import type { ComponentProps, ComponentType } from 'react'

/**
 * 2026-12-18（DSH 0.3.0-rc.2 适配）：宿主 primitives 的 Menu 移除了 `getAnchorRect`，
 * 改为 `anchorPoint`（指针/坐标锚点，根 span 以 fixed 0×0 定位到该点，菜单用 CSS anchor
 * 定位相对它展开）与 `anchorRef`（外部锚点元素）。
 *
 * 仓库的 `@deepseek-ai/dsh-client-ui-primitives` 类型声明仍是 0.2.0-rc.2（没有 anchorPoint），
 * 所以运行时 0.3 已经忽略 getAnchorRect 但 typecheck 不会报错——实测后果是顶栏「更多操作」
 * 菜单跑到侧栏会话行附近、右键菜单不跟鼠标。这里补齐 0.3 的 props 形状；调用点同时传
 * `getAnchorRect`（0.2 用）与 `anchorPoint`（0.3 用），两版宿主各取所需、忽略不认识的 prop。
 *
 * ⚠ 0.3 使用 anchorPoint 时 anchor 必须为空（null / 不可见占位）：根 span 会变成
 * `position:fixed; left:x; top:y; width:0; height:0`，若 anchor 仍是行内可见按钮，按钮会被
 * 一起拽到坐标点。右键打开菜单时调用点因此把可见按钮渲染在 Menu 外、Menu 的 anchor 传 null。
 */
export type MenuAnchorPoint = { x: number; y: number }

export type HostMenuCompatProps = {
  anchorPoint?: MenuAnchorPoint
  anchorRef?: { current: HTMLElement | null }
}

export const Menu = HostMenu as unknown as ComponentType<ComponentProps<typeof HostMenu> & HostMenuCompatProps>
export type { MenuEntry }
