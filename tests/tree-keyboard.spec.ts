/**
 * ARIA 树键盘模型（`tree-keyboard.ts`）的行为测试。
 *
 * ## 夹具必须是活体的真实结构（2026-12-07 重写）
 *
 * 旧夹具把所有可展开项写成「没有任何内部按钮的裸元素」。而 DSH 0.2.1-rc.2 的任务树
 * （2026-12-07 经 9223 只读 CDP 采集，66 个 treeitem）实际是四种形状：
 *
 *   分区头  button.dcu-wb-section-label[role=treeitem][aria-expanded]  —— 自己就是按钮
 *   分组头  div.dcu-wb-collection-head[role=treeitem][aria-expanded]   —— 内含 ⋯ 菜单钮
 *           button.dcu-wb-more[aria-haspopup=menu][aria-expanded]
 *   项目头  div.dcu-wb-project-head[role=treeitem][aria-expanded]      —— 内含 2 个不带
 *           aria-expanded 的按钮
 *   会话行  div.dcu-wb-session[role=treeitem]                          —— 无 aria-expanded
 *
 * 层级：分区 1 / 分组 2 / 项目 3 / 会话 4；「最近」分区直下的会话行是 2。
 *
 * 旧夹具下 21 条用例没有一条走到「treeitem 内有带 aria-expanded 的按钮」这个形状，
 * 于是「分组头上按左右方向键弹出 ⋯ 菜单、分组不展开也不收起」这个缺陷从 1.10.0
 * 一直活到 2026-12-07。下面的结构、类名、嵌套均按活体采集复刻；`data-name` 只是
 * 测试定位钩子，活体没有，也不被任何被测选择器读取。
 *
 * 中间夹着的**没有 role 的纯结构 div**（`.dcu-wb-section-head` / `.dcu-wb-collections` /
 * `.dcu-wb-group-member` / `.dcu-wb-project`）同样来自活体：它们会打断 treeitem 的归属，
 * 所以夹具必须保留。
 *
 * ## 已知盲区（不修，登记在此）
 *
 * 「不经焦点就折叠子树」（例如点击不给头部焦点的浏览器，或程序化改 data-open）
 * 不会触发重算：若 roving 落点恰在被折叠的子树里，全树暂时没有可 Tab 项，要等下一次
 * childList 变更才自愈。现宿主里走不到——4 个展开态写入点中，2 个程序化的只会展开，
 * 收起只经由头部的点击/按键，Chromium 下点击必先给头部焦点（focusin → roving 跟过去）。
 * 观察器「只观察 childList」是 design-system.assert.ts 锁定的设计，不为这条盲区放开。
 */
import { expect, test, beforeEach, afterEach } from 'vitest'
import { installTreeKeyboard, visibleTreeItems } from '../src/client/tree-keyboard.ts'

const MENU_BUTTON = '<span class="dcu-wb-collection-actions"><button type="button" class="dcu-wb-more" aria-haspopup="menu" aria-expanded="false" aria-label="分组操作"><svg aria-hidden="true"></svg></button></span>'
const PROJECT_BUTTONS = '<span class="dcu-wb-actions"><button type="button" class="dcu-wb-more" aria-label="项目操作"></button></span><span class="dcu-wb-actions"><button type="button" class="dcu-wb-more" aria-label="新会话"></button></span>'

const FIXTURE = `
<div id="tree" class="dcu-wb-tree" role="tree">
  <section class="dcu-wb-section" role="presentation" aria-label="置顶">
    <div class="dcu-wb-section-head">
      <button type="button" role="treeitem" class="dcu-wb-section-label" data-name="置顶" aria-expanded="false">置顶<span class="dcu-wb-section-caret" aria-hidden="true"></span></button>
    </div>
    <div class="dcu-wb-section-body" role="group" data-open="false"><div class="dcu-wb-pinned-list"></div></div>
  </section>
  <section class="dcu-wb-section" role="presentation" aria-label="项目">
    <div class="dcu-wb-section-head">
      <button type="button" role="treeitem" class="dcu-wb-section-label" data-name="项目" aria-expanded="true">项目<span class="dcu-wb-section-caret" aria-hidden="true"></span></button>
    </div>
    <div class="dcu-wb-section-body" role="group" data-open="true">
      <div class="dcu-wb-collections">
        <div class="dcu-wb-collection">
          <div class="dcu-wb-collection-head" role="treeitem" data-name="分组 A" aria-expanded="true">
            <span class="dcu-wb-collection-label"><span class="dcu-wb-section-caret" aria-hidden="true"></span><span class="dcu-wb-collection-title">分组 A</span><span class="dcu-wb-collection-count">2</span></span>
            ${MENU_BUTTON}
          </div>
          <div class="dcu-wb-collection-body" role="group" data-open="true" aria-hidden="false">
            <div class="dcu-wb-group-member">
              <div class="dcu-wb-project">
                <div class="dcu-wb-project-head" role="treeitem" data-name="项目 A" aria-expanded="true">
                  <span class="dcu-wb-folder"></span><span class="dcu-wb-project-title">项目 A</span>${PROJECT_BUTTONS}
                </div>
                <div class="dcu-wb-project-body" role="group" data-open="true" aria-hidden="false">
                  <div class="dcu-wb-session" role="treeitem" data-name="会话 1" aria-selected="true">会话 1</div>
                  <div class="dcu-wb-session" role="treeitem" data-name="会话 2">会话 2</div>
                </div>
              </div>
            </div>
            <div class="dcu-wb-group-member">
              <div class="dcu-wb-project">
                <div class="dcu-wb-project-head" role="treeitem" data-name="项目 C" aria-expanded="false">
                  <span class="dcu-wb-folder"></span><span class="dcu-wb-project-title">项目 C</span>${PROJECT_BUTTONS}
                </div>
                <div class="dcu-wb-project-body" role="group" data-open="false" aria-hidden="true">
                  <div class="dcu-wb-session" role="treeitem" data-name="会话 4">会话 4</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="dcu-wb-collection">
          <div class="dcu-wb-collection-head" role="treeitem" data-name="分组 B" aria-expanded="false">
            <span class="dcu-wb-collection-label"><span class="dcu-wb-section-caret" aria-hidden="true"></span><span class="dcu-wb-collection-title">分组 B</span><span class="dcu-wb-collection-count">1</span></span>
            ${MENU_BUTTON}
          </div>
          <div class="dcu-wb-collection-body" role="group" data-open="false" aria-hidden="true">
            <div class="dcu-wb-group-member">
              <div class="dcu-wb-project">
                <div class="dcu-wb-project-head" role="treeitem" data-name="项目 B" aria-expanded="false">
                  <span class="dcu-wb-folder"></span><span class="dcu-wb-project-title">项目 B</span>${PROJECT_BUTTONS}
                </div>
                <div class="dcu-wb-project-body" role="group" data-open="false" aria-hidden="true">
                  <div class="dcu-wb-session" role="treeitem" data-name="会话 3">会话 3</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="dcu-wb-ungrouped">
          <div class="dcu-wb-collection-head" role="treeitem" data-name="未分组" aria-expanded="true">
            <span class="dcu-wb-collection-label"><span class="dcu-wb-section-caret" aria-hidden="true"></span><span>未分组</span><span class="dcu-wb-collection-count">1</span></span>
            <span class="dcu-wb-collection-actions" aria-hidden="true"></span>
          </div>
          <div class="dcu-wb-collection-body" role="group" data-open="true" aria-hidden="false">
            <div class="dcu-wb-group-member" data-dcu-ungrouped-member>
              <div class="dcu-wb-project">
                <div class="dcu-wb-project-head" role="treeitem" data-name="项目 D" aria-expanded="true">
                  <span class="dcu-wb-folder"></span><span class="dcu-wb-project-title">项目 D</span>${PROJECT_BUTTONS}
                </div>
                <div class="dcu-wb-project-body" role="group" data-open="true" aria-hidden="false">
                  <div class="dcu-wb-session" role="treeitem" data-name="会话 5">会话 5</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  <section class="dcu-wb-section" role="presentation" aria-label="最近">
    <div class="dcu-wb-section-head">
      <button type="button" role="treeitem" class="dcu-wb-section-label" data-name="最近" aria-expanded="true">最近<span class="dcu-wb-section-caret" aria-hidden="true"></span></button>
    </div>
    <div class="dcu-wb-section-body" role="group" data-open="true"><div><div class="dcu-wb-session dcu-wb-session-flat" role="treeitem" data-name="最近 1">最近 1</div></div></div>
  </section>
</div>`

/** 初始状态下键盘可达的项，按文档顺序。折叠子树（会话 4、项目 B、会话 3）不在其中。 */
const VISIBLE_AT_START = ['置顶', '项目', '分组 A', '项目 A', '会话 1', '会话 2', '项目 C', '分组 B', '未分组', '项目 D', '会话 5', '最近', '最近 1']

let dispose: (() => void) | undefined
let menuClicks = 0

/**
 * 复刻 CodexWorkspaceBrowser.tsx 里头部与菜单钮的点击行为：头部点击翻转自己的
 * aria-expanded，并同步内容体的 data-open / aria-hidden（DisclosureBody 的写入）。
 * ⋯ 菜单钮只记「被点了」——真实组件里它开的是菜单，外层 span 会拦住冒泡。
 */
function wireHostHandlers(root: HTMLElement): void {
  for (const head of root.querySelectorAll<HTMLElement>('[role="treeitem"][aria-expanded]')) {
    head.addEventListener('click', () => {
      const open = head.getAttribute('aria-expanded') === 'true'
      head.setAttribute('aria-expanded', String(!open))
      // 分区头是包在 .dcu-wb-section-head 里的按钮；其余头部的内容体就是自己的下一个兄弟。
      const shell = head.parentElement?.classList.contains('dcu-wb-section-head') === true ? head.parentElement : head
      const body = shell.nextElementSibling
      if (body instanceof HTMLElement) {
        body.setAttribute('data-open', String(!open))
        body.setAttribute('aria-hidden', String(!open))
      }
    })
  }
  for (const guard of root.querySelectorAll<HTMLElement>('.dcu-wb-collection-actions')) {
    guard.addEventListener('click', event => { event.stopPropagation() })
  }
  for (const trigger of root.querySelectorAll<HTMLElement>('button[aria-haspopup="menu"]')) {
    trigger.addEventListener('click', () => { menuClicks += 1 })
  }
}

beforeEach(() => {
  document.body.innerHTML = FIXTURE
  menuClicks = 0
  const tree = document.getElementById('tree')
  if (tree === null) throw new Error('夹具未渲染')
  wireHostHandlers(tree)
  dispose = installTreeKeyboard(tree)
})

afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.innerHTML = ''
})

const tree = (): HTMLElement => document.getElementById('tree') as HTMLElement
const items = (): HTMLElement[] => [...tree().querySelectorAll<HTMLElement>('[role="treeitem"]')]
const visible = (): HTMLElement[] => visibleTreeItems(tree())
const names = (list: HTMLElement[]): (string | undefined)[] => list.map(item => item.dataset.name)
const tabStops = (): (string | undefined)[] => names(items().filter(item => item.tabIndex === 0))
const activeName = (): string | undefined => {
  const current = document.activeElement
  return current instanceof HTMLElement ? current.dataset.name : undefined
}
const item = (name: string): HTMLElement => {
  const found = tree().querySelector<HTMLElement>(`[data-name="${name}"]`)
  if (found === null) throw new Error(`夹具缺少「${name}」`)
  return found
}
const isExpanded = (name: string): boolean => item(name).getAttribute('aria-expanded') === 'true'
const press = (key: string): void => {
  const target = document.activeElement
  if (!(target instanceof HTMLElement)) throw new Error('没有聚焦元素')
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

test('roving tabindex：全树只有一个可 Tab 项，且是选中项', () => {
  expect(tabStops()).toEqual(['会话 1'])
  // 其余一律 -1，否则 100 个会话就是 100 次 Tab。
  for (const entry of items().filter(entry => entry.dataset.name !== '会话 1')) expect(entry.tabIndex).toBe(-1)
})

test('aria-level 按 role="group" 嵌套推导（与活体采集一致：分区 1 / 分组 2 / 项目 3 / 会话 4）', () => {
  expect(item('置顶').getAttribute('aria-level')).toBe('1')
  expect(item('分组 A').getAttribute('aria-level')).toBe('2')
  expect(item('项目 A').getAttribute('aria-level')).toBe('3')
  expect(item('会话 1').getAttribute('aria-level')).toBe('4')
  // 「最近」分区直下的会话行没有项目层。
  expect(item('最近 1').getAttribute('aria-level')).toBe('2')
})

/*
 * 6.6 修正（2026-12-07，axe 实测驱动）。
 *
 * 旧断言要求「所有纯结构包裹层都是 presentation」，理由是「让 treeitem 穿过它们归到 tree」。
 * 这个前提是错的：presentation 只移除**该元素自身**的语义，不会传递祖先关系。
 * ARIA 要求 treeitem 的**直接** ARIA 父级是 tree 或 group；中间夹 presentation 就是把链夹断。
 * axe 因此在活体上报 aria-required-parent 29 个节点、aria-required-children 1 个节点。
 *
 * 现在的断言锁真正的要求：每个 treeitem 的直接父级必须有 group 或 tree 语义；
 * 纯装饰层（内部没有 treeitem）才标 presentation。
 */
test('treeitem 的直接父级必须是 tree/group，纯装饰层才是 presentation', () => {
  const items = [...tree().querySelectorAll<HTMLElement>('[role="treeitem"]')]
  expect(items.length).toBeGreaterThan(0)
  for (const item of items) {
    const parentRole = item.parentElement?.getAttribute('role')
    expect(
      ['tree', 'group'].includes(parentRole ?? ''),
      `${item.className} 的父级 role 是 ${parentRole ?? '(无)'}`,
    ).toBe(true)
  }
  // 纯装饰层（不含 treeitem 直接子级）仍标 presentation。
  const section = tree().querySelector<HTMLElement>('.dcu-wb-section')
  expect(section?.getAttribute('role')).toBe('presentation')
  // 已有显式 role 的元素不得被覆盖。
  expect(tree().querySelector<HTMLElement>('.dcu-wb-collection-body')?.getAttribute('role')).toBe('group')
})

test('折叠子树不参与键盘遍历（项目层与分组层各一例）', () => {
  expect(names(visible())).toEqual(VISIBLE_AT_START)
})

test('方向键在可见项之间移动，并把 roving 一起搬过去', () => {
  item('置顶').focus()
  press('ArrowDown')
  expect(activeName()).toBe('项目')
  press('ArrowDown')
  expect(activeName()).toBe('分组 A')
  press('ArrowDown')
  expect(activeName()).toBe('项目 A')
  press('ArrowUp')
  expect(activeName()).toBe('分组 A')
  // roving 必须跟着走，否则「方向键走开、再 Tab 出去再回来」会跳回旧位置。
  expect(tabStops()).toEqual(['分组 A'])
})

test('Home / End 到首尾可见项', () => {
  item('会话 1').focus()
  press('End')
  expect(activeName()).toBe('最近 1')
  press('Home')
  expect(activeName()).toBe('置顶')
})

test('分组头：左右方向键展开/收起分组，不点内部的 ⋯ 菜单钮', () => {
  // 活体形状：分组头内唯一的 button[aria-expanded] 是 ⋯ 菜单钮，不是展开控件。
  const groupB = item('分组 B')
  groupB.focus()
  press('ArrowRight')
  expect(isExpanded('分组 B')).toBe(true)
  expect(groupB.nextElementSibling?.getAttribute('data-open')).toBe('true')

  const groupA = item('分组 A')
  groupA.focus()
  press('ArrowLeft')
  expect(isExpanded('分组 A')).toBe(false)
  expect(names(visible())).not.toContain('项目 A')

  expect(menuClicks).toBe(0)
})

test('焦点落在分组头的 ⋯ 菜单钮上时，方向键仍作用于分组', () => {
  const trigger = item('分组 A').querySelector<HTMLElement>('button[aria-haspopup="menu"]')
  if (trigger === null) throw new Error('夹具缺少菜单钮')
  trigger.focus()
  press('ArrowLeft')
  expect(isExpanded('分组 A')).toBe(false)
  expect(menuClicks).toBe(0)
})

test('项目头：收起时 ArrowRight 展开自己，再按进入第一个子项', () => {
  // 活体形状：项目头内的两个按钮都不带 aria-expanded。
  item('项目 C').focus()
  press('ArrowRight')
  expect(isExpanded('项目 C')).toBe(true)
  expect(names(visible())).toContain('会话 4')
  press('ArrowRight')
  expect(activeName()).toBe('会话 4')
})

test('分区头（自身是按钮）：ArrowRight 展开，ArrowLeft 收起', () => {
  item('置顶').focus()
  press('ArrowRight')
  expect(isExpanded('置顶')).toBe(true)
  expect(tree().querySelector('.dcu-wb-section-head')?.nextElementSibling?.getAttribute('data-open')).toBe('true')
  press('ArrowLeft')
  expect(isExpanded('置顶')).toBe(false)
})

test('ArrowLeft：展开的项收起自己；叶子回到父项', () => {
  item('未分组').focus()
  press('ArrowLeft')
  expect(isExpanded('未分组')).toBe(false)
  expect(names(visible())).not.toContain('会话 5')
  // 收起后再按：自己已不是展开态 → 回到父项「项目」。
  press('ArrowLeft')
  expect(activeName()).toBe('项目')

  item('会话 1').focus()
  press('ArrowLeft')
  expect(activeName()).toBe('项目 A')
})

test('鼠标聚焦也同步 roving（点一行后按方向键从该行继续）', () => {
  const session2 = item('会话 2')
  session2.focus()
  session2.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  expect(tabStops()).toEqual(['会话 2'])
  press('ArrowUp')
  expect(activeName()).toBe('会话 1')
})

test('Enter / Space 不在这里处理（交给行内元素，避免与 React 合成事件双触发）', () => {
  const session1 = item('会话 1')
  session1.focus()
  let clicks = 0
  session1.addEventListener('click', () => { clicks += 1 })
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  session1.dispatchEvent(event)
  expect(clicks).toBe(0)
  expect(event.defaultPrevented).toBe(false)
})

test('带修饰键的方向键不拦截（留给系统/宿主快捷键）', () => {
  item('会话 1').focus()
  const event = new KeyboardEvent('keydown', { key: 'ArrowDown', metaKey: true, bubbles: true, cancelable: true })
  item('会话 1').dispatchEvent(event)
  expect(event.defaultPrevented).toBe(false)
  expect(activeName()).toBe('会话 1')
})

test('卸载后不再响应按键（避免会话切换后残留监听器）', () => {
  item('会话 1').focus()
  dispose?.()
  dispose = undefined
  press('ArrowDown')
  expect(activeName()).toBe('会话 1')
})

test('安装后再折叠（经头部点击）：子项退出遍历、焦点留在头部、全树仍只有一个 Tab 入口', () => {
  // Chromium 的点击顺序：mousedown 先聚焦（focusin → roving 跟到头部），mouseup 后才触发 click。
  // roving 原本在选中的「会话 1」上，而它正要被折进收起的子树。
  const groupA = item('分组 A')
  groupA.focus()
  groupA.click()
  expect(isExpanded('分组 A')).toBe(false)
  expect(names(visible())).toEqual(['置顶', '项目', '分组 A', '分组 B', '未分组', '项目 D', '会话 5', '最近', '最近 1'])
  expect(tabStops()).toEqual(['分组 A'])
  expect(activeName()).toBe('分组 A')

  // 折叠后的可见序里，分组 A 的下一项是分组 B；右方向键把它展开，而不是弹菜单。
  press('ArrowDown')
  expect(activeName()).toBe('分组 B')
  press('ArrowRight')
  expect(isExpanded('分组 B')).toBe(true)
  expect(menuClicks).toBe(0)
})

test('内容增删后 roving 留在焦点项，不跳回选中项', async () => {
  item('会话 1').focus()
  press('ArrowUp')
  expect(activeName()).toBe('项目 A')
  expect(tabStops()).toEqual(['项目 A'])
  // 宿主重渲染：树里多出一个节点（childList 变更）。
  const fresh = document.createElement('div')
  tree().querySelector('.dcu-wb-collections')?.append(fresh)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(tabStops()).toEqual(['项目 A'])
})

test('空树不报错；之后出现行时键盘模型自动生效', async () => {
  dispose?.()
  document.body.innerHTML = '<div id="tree" role="tree"></div>'
  const empty = document.getElementById('tree')
  if (empty === null) throw new Error('夹具未渲染')
  const stop = installTreeKeyboard(empty)

  const row = document.createElement('div')
  row.setAttribute('role', 'treeitem')
  empty.append(row)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(row.getAttribute('aria-level')).toBe('1')
  expect(row.tabIndex).toBe(0)

  stop()
  expect(row.hasAttribute('aria-level')).toBe(false)
  expect(row.hasAttribute('tabindex')).toBe(false)
})
