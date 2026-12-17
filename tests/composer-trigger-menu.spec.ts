// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { observeComposerToolMenus } from '../src/client/composer-tool-menus.ts'

/** 等宿主的 MutationObserver 把一轮变更送到 sync()。 */
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0))

function mount<T extends HTMLElement>(html: string): T {
  const node = document.createElement('div')
  node.innerHTML = html
  const element = node.firstElementChild as T | null
  if (element === null) throw new Error('夹具未渲染')
  document.querySelector('[data-composer-card]')!.append(element)
  return element
}

/**
 * 触发器按活体形状搭（2026-12-07 只读采集）：输入卡片里带 aria-haspopup 的真实工具按钮
 * 有三个——加号（listbox）、模型芯片（menu）、第三方（dialog），都不是卡片的直接子级。
 * 旧夹具凭空造了一个叫「指令」的按钮，线上并不存在。
 */
function installToolButton(): HTMLButtonElement {
  document.body.innerHTML = '<section data-conversation-scroll><div data-composer-card><div><button type="button" aria-haspopup="listbox" aria-expanded="false">加号</button></div></div></section>'
  return document.querySelector('button')!
}

function stubLayout(): void {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
}

/**
 * 记下插件每次「打标」落在了哪个元素上。只看最终有没有属性是不够的：
 * 一次先打标、随后因出错被回滚的尝试，事后看起来和「从没碰过」一模一样。
 */
function trackMarks(): Element[] {
  const marks: Element[] = []
  const original = Element.prototype.setAttribute
  vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (this: Element, name: string, value: string) {
    if (name === 'data-dcu-tool-menu') marks.push(this)
    original.call(this, name, value)
  })
  return marks
}

function restore(): void {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
}

test('工具点击后弹出的 @ 建议菜单（外框 data-trigger-menu）不当作工具弹窗；同结构的裸 listbox 仍会被接管', async () => {
  const trigger = installToolButton()
  stubLayout()
  const marks = trackMarks()
  const stop = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  try {
    trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    const shell = mount<HTMLElement>('<div data-trigger-menu><nav>文件路径</nav><div role="listbox"><div><button role="option">文件.ts</button></div></div></div>')
    await settle()
    expect(document.querySelector('[data-dcu-tool-menu]')).toBeNull()
    expect(shell.querySelector('[role=listbox]')?.hasAttribute('data-dcu-tool-menu')).toBe(false)
    expect(marks).toEqual([])

    // 对照：同样结构、去掉外框，必须被接管。没有这一步，上面的 null 只能说明挂载链路根本没跑
    // （锚点没记到、观察器没触发都会得到同样的绿）。
    const bare = mount<HTMLElement>('<div role="listbox"><div><button role="option">文件.ts</button></div></div>')
    await settle()
    expect(bare.getAttribute('data-dcu-tool-menu')).toBe('inline')
    expect(marks).toEqual([bare])
  } finally {
    stop()
    restore()
  }
})

test('没有近期工具点击时出现的 listbox 不被接管', async () => {
  const trigger = installToolButton()
  stubLayout()
  const marks = trackMarks()
  const stop = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  try {
    const bare = mount<HTMLElement>('<div role="listbox"><div><button role="option">文件.ts</button></div></div>')
    await settle()
    expect(bare.hasAttribute('data-dcu-tool-menu')).toBe(false)
    expect(marks, '没点过工具按钮时，插件连尝试打标都不应有').toEqual([])

    // 对照：点过工具按钮之后，同一个 listbox 才被接管。
    trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    const afterClick = mount<HTMLElement>('<div role="listbox"><div><button role="option">文件.ts</button></div></div>')
    await settle()
    expect(afterClick.getAttribute('data-dcu-tool-menu')).toBe('inline')
    expect(marks).toEqual([afterClick])
  } finally {
    stop()
    restore()
  }
})

/*
 * 2026-12-16（0.3 适配，V-1）：宿主 0.3 的模型/权限菜单是 MenuSurface（data-model-menu + *_surface），
 * 用 CSS Anchor Positioning 自己定位，elevation 由 zcode-theme.ts 的语义规则负责。
 * 插件若继续接管（position:fixed / z-index / box-shadow!important），会把 1px 描边环盖掉。
 */
test('宿主 0.3 MenuSurface（data-model-menu / *_surface）只打 surface 标记，不接管定位', async () => {
  const trigger = installToolButton()
  stubLayout()
  const stop = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  try {
    trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    const menu = mount<HTMLElement>('<div role="menu" data-model-menu class="Osz1Ea_surface htuFrW_menu"><button role="menuitem">模型 A</button></div>')
    await settle()
    expect(menu.getAttribute('data-dcu-tool-menu')).toBe('surface')
    // 不接管定位：不得写入坐标/高度/位移变量，也不得设内联 max-width
    expect(menu.style.getPropertyValue('--dcu-tool-menu-x')).toBe('')
    expect(menu.style.getPropertyValue('--dcu-tool-menu-y')).toBe('')
    expect(menu.style.getPropertyValue('--dcu-tool-menu-height')).toBe('')
    expect(menu.style.getPropertyValue('max-width')).toBe('')
    // 卸载后属性被还原
    menu.remove()
    await settle()
    expect(menu.hasAttribute('data-dcu-tool-menu')).toBe(false)
  } finally {
    stop()
    restore()
  }
})
