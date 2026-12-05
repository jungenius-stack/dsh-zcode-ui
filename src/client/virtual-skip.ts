/**
 * 会话消息的离屏跳过（CSS-only，**默认关闭**，需显式 opt-in）。
 *
 * ## ⚠️ 2026-11-10：本模块在真实宿主结构下**从不激活**，默认已改为关闭
 *
 * 用 §50.1 记录的真实结构（23231 节点 / `conversation.session` 内 21815 元素）复算：
 *
 * | 层级 | 元素 | 子元素数 | 状况 |
 * | --- | --- | --- | --- |
 * | 0 `conversation.session` | — | 2 | < 300 |
 * | 1–3 `viewArea` / `view` / `frame` | — | 各 1 | < 300 |
 * | 4 `root` | — | 1 | **探测循环在此结束**（上限 4 层） |
 * | 7 `chat.flow` | — | **19** | 真实消息层在这里，但**深度超限且只有 19 个子元素** |
 *
 * 两道闸门同时关死：深度到不了，数量也永远不满足 `>= 300`。
 * 每次 mutation 都落到 `layer === null` → `uninstall()` → 什么都不做。
 * 也就是说：**历史版本里它一直是空转的**，9 组契约断言锁的是一个不运行的分支。
 *
 * 为什么不去修探测器把它打开：§51.5 已在真实结构上精确施加过
 * （`session` + `chat.flow` 改 block，686 单元加 CV），
 * 实测 13.8ms → 12.2ms，**只有 1.13×**；而 §48.6 明确记录
 * 「真实会话的消息类型（图片、代码块、折叠块）可能带来间距或对齐差异」未验证。
 * 1.6ms 的收益配不上这个风险，故保持 opt-in。
 *
 * 空转本身不贵：同规模的 22850 节点合成页实测 `installIfNeeded` 每次 **0.0026ms**
 * （Blink 缓存了 `getElementsByTagName('*').length`），
 * 按 120 次 mutation/s 推算也只占帧预算 1.9%。见 `scripts/perf-virtual-skip-idle.mjs`。
 * 所以它不是性能问题，是**诚实性问题**：代码说开着，实际没开。
 *
 * ## 问题
 *
 * 宿主 `ChatNodeList` 对消息是 `entries.map(...)` **全量渲染，没有任何虚拟化**
 * （宿主全文件仅 2 处 `useVirtualizer`，且都在右侧 turn 导航条上）。
 * 长会话会把上千条消息同时挂进 DOM，而全站 4681 条 CSS 规则要对每个节点匹配 ——
 * 实测样式匹配占交互成本 **98.9%**（有 CSS 9.5ms / 无 CSS 0.1ms）。
 *
 * ## 为什么之前插 wrapper 的方案失败了
 *
 * `[data-slot="conversation.session"]` 的内联样式是 `display: contents`，
 * 它**不产生盒子**，所以其子元素无法建立 size containment 上下文
 * （W3C CSSWG Issue #10848；css-contain-2 规定 `content-visibility`
 * 仅适用于支持 size containment 的元素）。
 *
 * 之前的做法是插入一层 wrapper 来"造"一个盒子 —— 高度算对了，
 * 但**插入了新的 DOM 节点**，React 子树结构被改变，宿主布局假设失效，
 * 用户实测出现「组件乱飘」（对话框跳到顶部，加载完才复位）。**已回滚。**
 *
 * ## 本方案：只改 CSS，不插节点
 *
 * 不去加节点，而是**把 `display: contents` 覆盖成 `display: block`**：
 *
 * ```css
 * [data-slot="conversation.session"]{ display:block !important; height:auto !important; }
 * [data-slot="conversation.session"] > *{ content-visibility:auto; contain-intrinsic-size:auto Npx; }
 * ```
 *
 * 于是该元素自己产生盒子，子元素的 size containment 成立，
 * `content-visibility` 正常工作。**DOM 结构完全不变，React 无感知。**
 *
 * ### 实测（真实宿主，1000 单元）
 *
 * | 方案 | 耗时 | scrollHeight |
 * | --- | --- | --- |
 * | 仅 block | 6.7ms | 66760 |
 * | **block + content-visibility** | **4.4ms** | **66760** |
 *
 * - 提速 **1.52×**
 * - 滚动高度偏差 **0%**
 * - 输入框位置偏差 **0px**（与原生 `display:contents` 状态完全一致）
 * - 滚动到底可达、中段滚动正常
 *
 * ## 为什么这次不会"飘"
 *
 * | | 旧方案（wrapper） | 本方案（CSS-only） |
 * | --- | --- | --- |
 * | 改动类型 | 插入 DOM 节点 | 只改 CSS 属性 |
 * | React 是否感知 | **是**（子树结构变了） | **否** |
 * | 实测布局位移 | 有（用户报告乱飘） | **0px** |
 *
 * ## 安全网
 *
 * 1. **默认不跑**：`localStorage['dcu-virtual-skip'] = '1'` 才启用（见文件头的空转说明）；
 * 2. **只在超长会话启用**：消息数 < `ACTIVATE_ABOVE_UNITS` 时不注入任何样式
 *    （短会话本来就不卡，没必要承担任何风险）；
 * 3. **幂等**：样式标签按 id 管理，重复调用不会叠加；
 * 4. **卸载干净**：只移除自己的样式标签。内联 `display:contents` 从头到尾没被改过
 *    （我们是靠 CSS 覆盖，不是写内联），所以卸载后必然完整复原。
 *
 * ## 已知限制
 *
 * - **探测器与真实结构不匹配**：`findMessageLayer` 上限 4 层、判据 `>= 300`，
 *   而真实消息层在第 7 层且只有 19 个直接子元素 ⇒ 即使显式打开也大概率不激活。
 *   要真正启用它，需要先按 §50.1 的结构改探测器，并重做 §48.6 的验证；
 * - `contain-intrinsic-size` 是单一固定值（见 `VIRTUAL_SKIP_UNIT_PX` 的校准说明）；
 *   宿主换字号或消息类型分布变化后需要重新校准；
 * - 若宿主将来自己引入虚拟滚动，本模块应停用（届时 `display:block` 覆盖无意义）；
 * - **未在用户真实超长会话上直接验证**（隔离环境读不到该会话），
 *   所有数据来自同规模注入测量。
 */

import { acquireOwnedController } from './owned-controller.ts'
import { installOwnedDynamicAttribute, type OwnedDynamicAttribute } from './owned-dynamic-attribute.ts'
import { installOwnedStyle } from './owned-style.ts'

/** 开关的 localStorage 键。**默认关闭**；设为 '1' 才启用。 */
export const VIRTUAL_SKIP_FLAG = 'dcu-virtual-skip'

/**
 * 单个消息单元的估算高度（px）——**必须按目标字体/内容校准**。
 *
 * 校准方法（**不能在 content-visibility 已生效时量**：那时
 * `getBoundingClientRect()` 对离屏元素返回的是估算值本身，量到的是"自己的回声"）：
 *
 * ```js
 * // 先关闭本功能：localStorage.setItem('dcu-virtual-skip','0')，重启，然后：
 * const s = document.querySelector('[data-slot="conversation.session"]')
 * const hs = [...s.children].map(e => e.getBoundingClientRect().height)
 * console.log(Math.round(hs.reduce((a,b)=>a+b,0) / hs.length))
 * ```
 *
 * 275 是含推理块的长会话实测均值（纯文本短消息约 84px，方差极大）。
 * 单一固定值只能取平均，总量误差实测约 0.3%。
 */
export const VIRTUAL_SKIP_UNIT_PX = 275

/**
 * 消息数超过这个阈值才启用。
 *
 * 短会话（< 300 条）交互成本本来就在 2–4ms，没必要为它承担任何布局风险。
 * 300 单元实测 ≈4.3ms = 一帧的 26%，是"开始能感觉到"的经验分界。
 */
export const ACTIVATE_ABOVE_UNITS = 300

/** 样式标签 id（幂等与卸载靠它）。 */
const STYLE_ID = 'dsh-zcode-ui/virtual-skip.css'
const RESOURCE_KEY = 'dsh-zcode-ui/virtual-skip'

/** 会话容器的选择器。 */
const SESSION_SELECTOR = '[data-conversation-scroll] [data-slot="conversation.session"]'

function enabled(): boolean {
  try {
    // 2026-11-10：改为 opt-in。本模块在真实宿主结构下从不激活（见文件头），
    // 默认开着只是让读者以为它在工作。显式设 '1' 才跑，保留给愿意承担
    // §48.6 未验证项（图片/代码块/折叠块间距）的人手验证。
    return window.localStorage.getItem(VIRTUAL_SKIP_FLAG) === '1'
  } catch {
    // localStorage 不可用（隐私模式等）时**不启用**：
    // 默认值必须与 enabled() 的常态一致，否则隐私模式用户会静默拿到另一套行为。
    return false
  }
}

/**
 * 探测「消息所在的那一层」。
 *
 * ## 为什么必须探测
 *
 * 宿主真实结构未知，可能是：
 *   A: `session > 消息 × 490`       （直接子元素就是消息）
 *   B: `session > turn > 消息 × 490`（消息被 turn 包了一层）
 *
 * 若在情况 B 下只给 `session > *` 加 `content-visibility`，
 * 命中的是 **turn 容器**——它内部含 490 条消息、高度上万像素，
 * 用 `contain-intrinsic-size` 估算必然严重偏离 ⇒ 滚动条崩塌。
 *
 * 所以必须先找出「子元素数量足够多」的那一层，只给那一层的子元素打标记。
 *
 * ## 判定规则
 *
 * 从 session 起逐层向下（最多 4 层）：
 * 1. 若当前层子元素 ≥ `ACTIVATE_ABOVE_UNITS` → 就是消息层；
 * 2. 否则选「子元素最多的那个孩子」继续下探（跳过装饰性的单子元素包裹）；
 * 3. 探不到就返回 null，**什么都不做**（宁可不动，也不能乱动）。
 *
 * ## ⚠️ 这两条规则在真实宿主上永远不成立（2026-11-10 复算）
 *
 * 真实结构里 session 到消息是一条**单链**，消息层 `chat.flow` 在第 **7** 层、
 * 直接子元素只有 **19** 个。深度上限 4 到不了它，数量判据 `>= 300` 也永不满足。
 *
 * 保留本函数原样而不再加深度：放开深度也不会有用（19 < 300），
 * 而把它改成「认 `chat.flow` 类名」等于把自己焊死在宿主哈希类名上。
 * 正确的改法是按 §50.1 的结构重写判据，并重做 §48.6 的视觉验证——
 * 那是 1.13× 收益（§51.5）换不确定性，暂不做。
 */
function findMessageLayer(session: HTMLElement): HTMLElement | null {
  let layer: HTMLElement = session
  for (let depth = 0; depth < 4; depth++) {
    if (layer.children.length >= ACTIVATE_ABOVE_UNITS) return layer
    // 选子元素最多的孩子继续下沉
    let next: HTMLElement | null = null
    let bestCount = 0
    for (const child of Array.from(layer.children)) {
      if (!(child instanceof HTMLElement)) continue
      if (child.children.length > bestCount) { bestCount = child.children.length; next = child }
    }
    if (next === null || bestCount === 0) return null
    layer = next
  }
  return layer.children.length >= ACTIVATE_ABOVE_UNITS ? layer : null
}

/** 打标记用的属性名（只加属性，不改结构）。 */
const UNIT_ATTR = 'data-dcu-viskip'

/** 生成样式表。 */
function buildStyle(): string {
  return [
    // 1) 让容器产生真实盒子（覆盖宿主的内联 display:contents）。
    //    这是 content-visibility 能工作的前提，也是本方案与旧方案的核心差别：
    //    只改属性，不加节点。
    `${SESSION_SELECTOR}{display:block !important;height:auto !important}`,
    // 2) 只给**被探测标记过的消息元素**加离屏跳过。
    `[${UNIT_ATTR}]{content-visibility:auto;contain-intrinsic-size:auto ${VIRTUAL_SKIP_UNIT_PX}px}`,
  ].join('\n')
}

interface VirtualSkipController {
  dispose: () => void
}

function createVirtualSkipController(doc: Document): VirtualSkipController {
  const messages = new Map<HTMLElement, OwnedDynamicAttribute>()
  let styleOwner: (() => void) | undefined
  let observer: MutationObserver | undefined
  let disposed = false

  const pruneDetachedMessages = (): void => {
    if (disposed) return
    const errors: unknown[] = []
    for (const [node, handle] of messages) {
      // 只处理 detached；连接中的消息节点保留 handle 与当前标记。
      if (node.isConnected) continue
      try { handle.dispose() } catch (error) { errors.push(error) }
      messages.delete(node)
    }
    if (errors.length > 0) throw new AggregateError(errors, 'virtual-skip: detached message 清理失败')
  }

  const deactivate = (): void => {
    const errors: unknown[] = []
    try {
      if (styleOwner !== undefined) styleOwner()
    } catch (error) {
      errors.push(error)
    } finally {
      styleOwner = undefined
      try {
        for (const handle of messages.values()) {
          try { handle.dispose() } catch (error) { errors.push(error) }
        }
      } finally {
        messages.clear()
      }
    }
    if (errors.length > 0) throw new AggregateError(errors, 'virtual-skip: deactivate 清理失败')
  }

  const installIfNeeded = (): void => {
    if (disposed) return
    pruneDetachedMessages()
    const session = doc.querySelector<HTMLElement>(SESSION_SELECTOR)
    // 结构不符 → 确保没有残留样式和标记，然后什么都不做。
    if (session === null) {
      deactivate()
      return
    }
    // 先按总元素数快速排除，再自动探测消息层。
    if (session.getElementsByTagName('*').length < ACTIVATE_ABOVE_UNITS) {
      deactivate()
      return
    }

    const layer = findMessageLayer(session)
    // 探不到消息层 → 什么都不做（宁可不动，也不能乱动）。
    if (layer === null) {
      deactivate()
      return
    }

    // 每次都补标记（React 重建子元素后旧标记会丢，这里幂等补齐）。
    for (const child of Array.from(layer.children)) {
      if (!(child instanceof HTMLElement)) continue
      let handle = messages.get(child)
      if (handle === undefined) {
        handle = installOwnedDynamicAttribute(child, UNIT_ATTR, RESOURCE_KEY)
        messages.set(child, handle)
      }
      handle.set('')
    }

    if (styleOwner === undefined) {
      styleOwner = installOwnedStyle(doc, { id: STYLE_ID }, buildStyle())
    }
  }

  const onMutation = (): void => {
    if (!disposed) installIfNeeded()
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    try {
      observer?.disconnect()
    } catch (error) {
      errors.push(error)
    } finally {
      try { deactivate() } catch (error) { errors.push(error) }
    }
    if (errors.length > 0) throw new AggregateError(errors, 'virtual-skip: teardown 清理失败')
  }

  try {
    observer = new MutationObserver(onMutation)
    observer.observe(doc.body, { childList: true, subtree: true })
    installIfNeeded()
    return { dispose }
  } catch (error) {
    const cleanupErrors: unknown[] = []
    try {
      try { observer?.disconnect() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
      try { deactivate() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
    } finally {
      messages.clear()
      styleOwner = undefined
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], 'virtual-skip: 安装失败且清理异常')
    }
    throw error
  }
}

/**
 * 安装离屏跳过。返回卸载函数。
 *
 * 用 MutationObserver 持续重试：插件初始化时 `conversation.session` 往往为空
 * （首屏在首页，或会话未加载），只跑一次会让功能完全失效。
 * 多 owner 共享 observer/style/标记；最后一个 owner dispose 时恢复宿主原状态。
 */
export function installVirtualSkip(): () => void {
  if (!enabled()) return () => { /* 未启用：不做事 */ }
  const doc = document
  return acquireOwnedController(
    doc.documentElement,
    RESOURCE_KEY,
    () => createVirtualSkipController(doc),
    controller => controller.dispose(),
  )
}
