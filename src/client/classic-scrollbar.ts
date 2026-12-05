/**
 * 滚动条 gutter 降级（2026-11-10）。
 *
 * 背景：`conversation-layout.ts` 的 X2 把会话滚动区设成
 * `scrollbar-gutter:stable both-edges`，照抄 ZCode。那条规则的原始注释假设
 * **覆盖式滚动条宽度为 0**，双边预留不花钱。
 *
 * **那个假设是错的。** 2026-11-10 活体实测：DSH 宿主自带
 * `::-webkit-scrollbar{width:var(--dsh-scrollbar-width)}`（=14px，
 * 见 zcode-tokens.ts:581），所以滚动条在**所有平台**都是真占位的经典式——
 * macOS 上 `[data-conversation-scroll]` 的 offsetWidth−clientWidth 就是 14。
 * both-edges 于是在每边各留 14px，合计 28px 从内容宽度里永久消失。
 *
 * 后果是连锁的：
 *   · 848px 主列 + 864px 输入卡（C1）在 1280 断点上够不着；
 *   · `@container (min-width:1280px)` 的宽档可能永不触发；
 *   · 内容整体收窄，侧栏宽度、刻度条位置按「完整视口」算——相对关系错位。
 * Windows 的滚动条更宽（100% 缩放 15–17px，125% 约 20px），把这条一直存在的
 * 宽度损失推到了肉眼可见的程度，用户因此报「刻度漂浮」与「整片发虚」。
 *
 * 修法：**实测**滚动条宽度，>0 就降级成单边 `stable`。不猜操作系统名，因为
 *   · Electron 可以强制 overlay；
 *   · Win11 的 overlay 开关由系统设置决定，同一台机器能变；
 *   · Linux 各桌面环境行为不一；
 *   · 将来 Chrome 把 overlay 推回 Windows，猜平台的代码立刻过期。
 * 实测法对以上全部自动正确，也对「宿主某天把 --dsh-scrollbar-width 改成 0」
 * 这种上游变化自动正确。
 *
 * 降级后仍保留单边 `stable`：滚动条出现/消失时右侧不跳——这是 both-edges 原本
 * 要解决的次要问题，白留着。只把左边那一半还回内容宽度。
 *
 * 多 owner 共享 resize listener/rAF；动态根属性由 owned-dynamic-attribute 管理，
 * 最后一个 owner dispose 时恢复宿主原值。
 */

import { acquireOwnedController } from './owned-controller.ts'
import { installOwnedDynamicAttribute, type OwnedDynamicAttribute } from './owned-dynamic-attribute.ts'

/** 承载降级开关的属性；CSS 侧挂在 `html[...]` 上。 */
export const CLASSIC_SCROLLBAR_ATTR = 'data-dcu-classic-scrollbar'
const RESOURCE_KEY = 'dsh-zcode-ui/classic-scrollbar'

/** 判定阈值：覆盖式滚动条宽度为 0，经典式至少 10px；>2px 即认为「真的占位」。 */
const CLASSIC_THRESHOLD_PX = 2

/**
 * 实测滚动条占位宽度。
 *
 * 造一个 `overflow:scroll` 的离屏盒，比较 `offsetWidth - clientWidth`：
 * 覆盖式滚动条不占布局宽度，差值为 0；经典式差值就是滚动条宽度。
 * 盒子挂在 body 上（而不是 detached），否则部分引擎不给它算布局。
 */
function measureScrollbarWidth(doc: Document): number {
  const probe = doc.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = [
    'position:absolute',
    'top:-9999px',
    'left:0',
    'width:100px',
    'height:100px',
    'overflow:scroll',
    'visibility:hidden',
    'pointer-events:none',
  ].join(';')
  doc.body.appendChild(probe)
  const width = probe.offsetWidth - probe.clientWidth
  probe.remove()
  return width
}

interface ClassicScrollbarController {
  dispose: () => void
}

function createClassicScrollbarController(doc: Document): ClassicScrollbarController {
  const root = doc.documentElement
  const win = doc.defaultView
  if (win === null) throw new Error('classic-scrollbar: 文档没有 defaultView')

  const cleanups: Array<() => void> = []
  let attribute: OwnedDynamicAttribute | undefined
  let frame = 0
  let disposed = false

  const sync = (): void => {
    if (disposed || attribute === undefined) return
    if (measureScrollbarWidth(doc) > CLASSIC_THRESHOLD_PX) attribute.set('')
    else attribute.remove()
  }

  const onResize = (): void => {
    if (disposed || frame !== 0) return
    frame = win.requestAnimationFrame(() => {
      frame = 0
      if (!disposed) sync()
    })
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    const attempt = (cleanup: () => void): void => {
      try { cleanup() } catch (error) { errors.push(error) }
    }

    for (const cleanup of cleanups.reverse()) attempt(cleanup)
    if (frame !== 0) attempt(() => win.cancelAnimationFrame(frame))
    frame = 0
    // 属性恢复必须最后执行，不能被前序清理异常跳过。
    if (attribute !== undefined) attempt(() => attribute!.dispose())
    attribute = undefined
    if (errors.length > 0) throw new AggregateError(errors, 'classic-scrollbar: teardown 清理失败')
  }

  try {
    attribute = installOwnedDynamicAttribute(root, CLASSIC_SCROLLBAR_ATTR, RESOURCE_KEY)
    win.addEventListener('resize', onResize)
    cleanups.push(() => win.removeEventListener('resize', onResize))
    sync()
    return { dispose }
  } catch (error) {
    const cleanupErrors: unknown[] = []
    for (const cleanup of cleanups.reverse()) {
      try { cleanup() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
    }
    if (frame !== 0) {
      try { win.cancelAnimationFrame(frame) } catch (cleanupError) { cleanupErrors.push(cleanupError) }
      frame = 0
    }
    if (attribute !== undefined) {
      try { attribute.dispose() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
      attribute = undefined
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], 'classic-scrollbar: 安装失败且清理异常')
    }
    throw error
  }
}

/**
 * 安装：立即测一次，之后窗口尺寸变化重测（跨屏拖动 / 系统缩放 / overlay 开关）。
 * 多 owner 共享 controller；最后一个 owner dispose 时恢复宿主原属性。
 */
export function observeClassicScrollbar(): () => void {
  if (typeof document === 'undefined' || !document.body) return () => {}
  const doc = document
  return acquireOwnedController(
    doc.documentElement,
    RESOURCE_KEY,
    () => createClassicScrollbarController(doc),
    controller => controller.dispose(),
  )
}
