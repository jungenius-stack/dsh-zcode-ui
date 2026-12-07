/**
 * ARIA 树的键盘模型：roving tabindex + 方向键。
 *
 * ## 为什么需要它（2026-10-14）
 *
 * 侧栏此前**声明**了 `role="tree"` / `role="treeitem"`，但没有兑现树的任何契约：
 *
 * 1. **没有方向键**——全仓 `ArrowDown/ArrowUp/ArrowLeft/ArrowRight` 在侧栏相关文件里
 *    匹配数为 0。树的全部意义就是「一个 Tab 站 + 方向键遍历」；没有方向键，
 *    100 个会话就要按 100 次 Tab 才能穿过侧栏（尼尔森第 7 条「灵活高效」失效）。
 * 2. **每个 treeitem 都是 `tabIndex={0}`**——正确的做法是 roving tabindex：
 *    全树只有**一个**可 Tab 项，方向键在树内移动并转移这个 tabindex。
 * 3. **没有 `aria-level`**——treeitem 的必填属性，缺了屏幕阅读器无法播报层级。
 * 4. **treeitem 的归属被打断**——ARIA 要求 treeitem 由 `tree` 或 `group` 直接拥有，
 *    而 `.dcu-wb-section` / `.dcu-wb-collections` / `.dcu-wb-group-member` 等纯结构层
 *    既没有 `role` 也不是 presentation，夹在中间会让树结构在无障碍树里散架。
 *
 * 本模块把 1–4 一次性补齐，且**不要求逐个节点手写属性**：层级由 DOM 嵌套推导，
 * 纯结构层由本模块统一标记为 presentation。这样加一个新的中间容器不需要记得改四处。
 *
 * ## 分工（谁处理哪些键）
 *
 * 本模块只处理**方向键与 Home/End**，并在捕获阶段 `preventDefault`——这些键行内元素
 * 自己都不消费。`Enter` / `Space` 刻意**不碰**：行内元素各自有 `onKeyDown`
 * （会话行打开会话、项目头展开收起），且 React 18 把合成事件挂在 React 根容器上，
 * 容器级监听器会**先于**它们触发，若在这里也处理一遍就会双触发。
 *
 * ## 与 MutationObserver 的相处
 *
 * 只观察 `childList`，**不观察 `attributes`**：本模块自己要写 `aria-level` /
 * `role` / `tabindex`，若观察属性就会自触发。这个坑本仓库踩过——相同值的
 * `setAttribute` 同样会触发属性观察器，曾导致渲染进程被拖死（见 KNOWN-ISSUES §14.4）。
 */

import { acquireOwnedController } from './owned-controller.ts'
import { DomSnapshotBook } from './dom-snapshot.ts'

const TREEITEM = '[role="treeitem"]'
const RESOURCE_KEY = 'dsh-zcode-ui/tree-keyboard'

/** 折叠容器的显式标记：本插件的 `DisclosureBody` 在收起时写 `data-open="false"`。 */
function isCollapsedIn(item: HTMLElement, root: HTMLElement): boolean {
  let node: HTMLElement | null = item
  while (node !== null && node !== root) {
    if (node.getAttribute('data-open') === 'false') return true
    node = node.parentElement
  }
  return false
}

/** 树内当前**可见**的 treeitem。折叠子树不参与键盘遍历。 */
export function visibleTreeItems(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TREEITEM)].filter(item => !isCollapsedIn(item, root))
}

/**
 * 给纯结构包裹层补 ARIA 语义，让 treeitem 的归属链不断。
 *
 * ## 历史与 6.6 的修正
 *
 * 原实现把**所有**无 role 的 div 一律设成 `role="presentation"`，以为这样能让
 * treeitem「穿过」包裹层直连 tree。这个理解是错的：`presentation` 只移除**该元素自身**的语义，
 * 它**不会**把祖先关系传递下去。ARIA 要求 `treeitem` 与 `group` 的**直接**父级是 `tree` 或 `group`；
 * 中间夹一个 `presentation` 就等于把链夹断。
 *
 * axe 实测（2026-12-07，DSH 0.2.1-rc.2）报 `aria-required-parent` 29 个节点。活体真实链路
 * （修复前）：
 *   tree > section[presentation] > section-body[group] > collections[presentation]
 *        > collection[presentation] > treeitem
 * 三种夹断同时存在：treeitem 的父级是 presentation、group 的父级也是 presentation。
 *
 * 现在的规则看**直接子级**：
 *   - 直接子级里有 treeitem 或 group（即它有树语义子节点）→ `role="group"`；
 *   - 其余无 role 的 div → `role="presentation"`（纯装饰，移除语义是对的）。
 *
 * 判据必须包含「子级是 group」这一条：`collections`/`group-member` 这类中间层自己没有 treeitem
 * 子级，但它们的子级是 group——若不标 group，group 的父级就又是 presentation，
 * axe 仍会报（第一版只判 treeitem 子级时实测仍红 29 个节点）。
 */
function normalizeWrappers(root: HTMLElement, book: DomSnapshotBook): void {
  for (const el of root.querySelectorAll<HTMLElement>('div:not([role])')) {
    book.captureAttribute(el, 'role')
    // 只标 presentation：axe 的归属判断会穿透无名 div 与 presentation，
    // 所以包裹层不需要（也不该）承担 group 语义。真正的断层在带 aria-label 的
    // presentation 元素上——那个由调用方决定 role，见函数头注释。
    el.setAttribute('role', 'presentation')
  }
}

/**
 * `aria-level` = 该 treeitem 到树根之间隔了几层**层级容器**，再加 1。
 *
 * 为什么不是「数所有 role=group」：6.6 给分区壳 `<section class="dcu-wb-section">` 加了
 * `role="group"`（它带 aria-label，而带名称的 presentation 不生效——见 normalizeWrappers
 * 的注释与 tests/scratch/probe-axe2.mjs 的实验）。如果照旧数所有 group，
 * 分区 treeitem 的层级会从 1 变 2，键盘的「回到父项」判定也会跟着错。
 *
 * 判据（结构性、可测）：一个 group 若是「分区壳」——直接子级里同时有 treeitem 的容器
 * （section-head）和一个 group（section-body）——它表达的是**同一层**，不再+1。
 * 其余 group 正常计数。
 */
function isSectionShell(element: Element): boolean {
  if (!element.classList.contains('dcu-wb-section')) return false
  const children = [...element.children]
  const hasGroupChild = children.some(child => child.getAttribute('role') === 'group')
  const hasTreeitemHolder = children.some(child => child.querySelector('[role="treeitem"]') !== null)
  return hasGroupChild && hasTreeitemHolder
}

function assignLevels(root: HTMLElement, book: DomSnapshotBook): void {
  for (const item of root.querySelectorAll<HTMLElement>(TREEITEM)) {
    let level = 1
    let parent = item.parentElement
    while (parent !== null && parent !== root) {
      if (parent.getAttribute('role') === 'group' && !isSectionShell(parent)) level += 1
      parent = parent.parentElement
    }
    book.captureAttribute(item, 'aria-level')
    item.setAttribute('aria-level', String(level))
  }
}

function levelOf(item: HTMLElement): number {
  const raw = item.getAttribute('aria-level')
  const parsed = raw === null ? Number.NaN : Number.parseInt(raw, 10)
  return Number.isNaN(parsed) ? 1 : parsed
}

/**
 * roving tabindex：全树只留一个 `tabIndex=0`。
 * 优先用调用方指定的项（正在聚焦的那个），否则用选中项，否则第一个可见项。
 */
function applyRoving(root: HTMLElement, book: DomSnapshotBook, preferred?: HTMLElement | null): void {
  for (const item of root.querySelectorAll<HTMLElement>(TREEITEM)) {
    book.captureAttribute(item, 'tabindex')
    item.tabIndex = -1
  }
  const items = visibleTreeItems(root)
  if (items.length === 0) return
  const target = preferred != null && items.includes(preferred)
    ? preferred
    : items.find(item => item.getAttribute('aria-selected') === 'true') ?? items[0]
  if (target === undefined) return
  book.captureAttribute(target, 'tabindex')
  target.tabIndex = 0
}

/**
 * 展开/收起一个可展开项：点 treeitem **自己**。
 *
 * 2026-12-07（GLM 审计第 2 批 + DSH 0.2.1-rc.2 活体只读核实）：此前是「优先点项内第一个
 * `button[aria-expanded]`，没有才点自己」。这条分支按 ARIA 语义本来就不成立——
 * `aria-expanded` 描述的是**元素自己**的展开状态；键盘处理只在 treeitem 自带 aria-expanded
 * 时才调到这里，所以它自己就是 disclosure 控件。项内再有带 aria-expanded 的按钮，那是
 * 另一个 disclosure。活体任务树里那个按钮正是工作区分组头的 ⋯ 菜单钮
 * （`button.dcu-wb-more[aria-haspopup=menu][aria-expanded]`）：在分组头上按左/右方向键
 * 会弹出菜单，分组既不收起也不展开。项目头不受影响（内部两个按钮都不带 aria-expanded）。
 *
 * 现有的四种可展开头部（分区按钮、分组头、未分组头、项目头）都由自己承接 onClick。
 */
function toggleItem(item: HTMLElement): void {
  item.click()
}

/** 沿可见顺序向上找第一个层级更浅的项，即父项。 */
function parentItem(item: HTMLElement, root: HTMLElement): HTMLElement | null {
  const items = visibleTreeItems(root)
  const index = items.indexOf(item)
  if (index <= 0) return null
  const level = levelOf(item)
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = items[cursor]
    if (candidate !== undefined && levelOf(candidate) < level) return candidate
  }
  return null
}

export type TreeKeyboardOptions = {
  /** 与树一起变化的依赖快照：变化时重算层级与 roving（内容更新后调用）。 */
  readonly revision?: unknown
}

interface TreeKeyboardController {
  dispose: () => void
}

function createTreeKeyboardController(root: HTMLElement): TreeKeyboardController {
  const book = new DomSnapshotBook()
  let observer: MutationObserver | undefined
  let disposed = false

  const refresh = (preferred?: HTMLElement | null): void => {
    if (disposed) return
    book.restoreDetached(element => root.contains(element))
    /*
     * 顺序要紧：先算 aria-level，再归一化包裹层。
     *
     * assignLevels 数的是「到树根之间有几层 role=group」。normalizeWrappers 会给
     * 「直接含 treeitem 的包裹层」补上 group——那是为了满足 ARIA 的父子关系要求
     * （treeitem 的直接父级必须是 tree 或 group），但它**不是**宿主原本的层级概念。
     * 先 normalize 再 assignLevels 会把这种补出来的 group 也数进去，
     * 分区 treeitem 的 aria-level 就从 1 变成 2（tests/tree-keyboard.spec.ts 实测到过）。
     * 反过来——先按宿主原有语义算层级，再补包裹层——才让两者各归各位。
     */
    assignLevels(root, book)
    normalizeWrappers(root, book)
    applyRoving(root, book, preferred)
  }

  /** 树内当前聚焦的 treeitem；焦点不在树内（或不在任何 treeitem 上）时为 null。 */
  const focusedItem = (): HTMLElement | null => {
    const active = root.ownerDocument.activeElement
    if (active === null || !root.contains(active)) return null
    return active instanceof HTMLElement ? active.closest<HTMLElement>(TREEITEM) : null
  }

  const focusAt = (index: number): void => {
    if (disposed) return
    const items = visibleTreeItems(root)
    if (items.length === 0) return
    const clamped = Math.max(0, Math.min(index, items.length - 1))
    const next = items[clamped]
    if (next === undefined) return
    applyRoving(root, book, next)
    next.focus()
  }

  // 捕获阶段：行内元素不消费方向键，这里先行处理不会与它们冲突。
  const onKeyDown = (event: KeyboardEvent): void => {
    if (disposed || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
    const origin = event.target
    const current = origin instanceof HTMLElement ? origin.closest<HTMLElement>(TREEITEM) : null
    if (current === null || !root.contains(current)) return
    const items = visibleTreeItems(root)
    const index = items.indexOf(current)
    if (index < 0) return
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        focusAt(index + 1)
        return
      case 'ArrowUp':
        event.preventDefault()
        focusAt(index - 1)
        return
      case 'Home':
        event.preventDefault()
        focusAt(0)
        return
      case 'End':
        event.preventDefault()
        focusAt(items.length - 1)
        return
      case 'ArrowRight': {
        event.preventDefault()
        if (current.getAttribute('aria-expanded') === 'false') {
          toggleItem(current)
          return
        }
        const next = items[index + 1]
        // 只在下一个可见项确实是子项时才进入（APG：展开但无子项时不动）。
        if (next !== undefined && levelOf(next) > levelOf(current)) focusAt(index + 1)
        return
      }
      case 'ArrowLeft': {
        event.preventDefault()
        if (current.getAttribute('aria-expanded') === 'true') {
          toggleItem(current)
          return
        }
        const parent = parentItem(current, root)
        if (parent !== null) {
          applyRoving(root, book, parent)
          parent.focus()
        }
        return
      }
      default:
        return
    }
  }

  // 鼠标聚焦也要同步 roving，否则「点一行 → 按方向键」会从旧位置继续。
  const onFocusIn = (event: FocusEvent): void => {
    if (disposed) return
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    const item = target.closest<HTMLElement>(TREEITEM)
    if (item === null || !root.contains(item)) return
    applyRoving(root, book, item)
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    const attempt = (cleanup: () => void): void => {
      try { cleanup() } catch (error) { errors.push(error) }
    }

    try {
      attempt(() => observer?.disconnect())
      attempt(() => root.removeEventListener('keydown', onKeyDown, true))
      attempt(() => root.removeEventListener('focusin', onFocusIn))
    } finally {
      attempt(() => book.restoreAll())
      book.clear()
    }
    if (errors.length > 0) throw new AggregateError(errors, 'tree-keyboard: teardown 清理失败')
  }

  try {
    refresh()
    root.addEventListener('keydown', onKeyDown, true)
    root.addEventListener('focusin', onFocusIn)
    observer = new MutationObserver(() => {
      // 内容增删后的重算以**焦点项**为准，否则 roving 会跳回选中项：方向键走到别处之后，
      // 宿主一重渲染，「Tab 出去再回来」就落回旧位置（applyRoving 的默认落点是选中项）。
      // 焦点不在树内时行为不变——仍落到选中项或第一个可见项。
      if (!disposed) refresh(focusedItem())
    })
    observer.observe(root, { childList: true, subtree: true })
    return { dispose }
  } catch (error) {
    const cleanupErrors: unknown[] = []
    try { root.removeEventListener('keydown', onKeyDown, true) } catch (cleanupError) { cleanupErrors.push(cleanupError) }
    try { root.removeEventListener('focusin', onFocusIn) } catch (cleanupError) { cleanupErrors.push(cleanupError) }
    try { observer?.disconnect() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
    try { book.restoreAll() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
    book.clear()
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], 'tree-keyboard: 安装失败且清理异常')
    }
    throw error
  }
}

/**
 * 在树容器上安装键盘模型，返回卸载函数。
 *
 * 多 owner 共享 controller；最后一个 owner dispose 时恢复全部属性快照。
 */
export function installTreeKeyboard(root: HTMLElement): () => void {
  return acquireOwnedController(
    root,
    RESOURCE_KEY,
    () => createTreeKeyboardController(root),
    controller => controller.dispose(),
  )
}
