import { createRequire } from 'node:module'
import { act, createElement, useLayoutEffect, type ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { CodexSettingsPage, type CodexSettingsPageProps } from '../src/client/CodexSettingsPage.tsx'
import { filterSettingsRows, generalItemGroup, settingsGroup } from '../src/client/settings-page-model.ts'
import { openSettingsRoot, openSettingsSection } from '../src/client/settings-navigation.ts'
import { zh } from '../src/client/locales.ts'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({ ConnectionIndicator: () => null }))
const { createRoot } = createRequire(import.meta.url)('react-dom/client') as { createRoot: (element: HTMLElement) => { render: (node: ReactNode) => void; unmount: () => void } }
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const rows = [{ id: 'general', label: '常规', order: 0 }, { id: 'models', label: '模型', order: 1 }, { id: 'third-party', label: '第三方插件', order: 2 }]
const source = <T,>(items: readonly T[]) => ({ getSnapshot: () => items, subscribe: () => () => {} })
const cleanups: Array<() => void> = []
afterEach(async () => { await act(async () => { cleanups.splice(0).forEach(cleanup => cleanup()) }); document.body.innerHTML = ''; vi.restoreAllMocks() })

const settingsPage = () => document.querySelector<HTMLElement>('[data-dcu-settings-page]')
const inSettings = <T extends Element>(selector: string) => document.querySelector<T>(selector)
/**
 * 「没有被设置页隔离」要在 jsdom 里判得出来：jsdom 29 不把 inert 反射成属性，`closest('[inert]')` 永远是
 * null，旧写法因此恒真（祖先被 inert 了也照样绿）。插件让元素 inert 的同时会打 data-dcu-settings-isolated，
 * 沿祖先查这个标记才查得到。
 */
const isolatedAncestor = (element: Element | null): Element | null => element?.closest('[data-dcu-settings-isolated]') ?? null

async function mount(extra: Partial<CodexSettingsPageProps> = {}, parent: HTMLElement = document.body) {
  const container = document.createElement('div')
  parent.append(container)
  const root = createRoot(container)
  const props = {
    wide: true, sections: source(rows), onboarding: source([]), connectionState: { getSnapshot: () => 'connected', subscribe: () => () => {} }, reconnect: () => {},
    useSessions: (selector: (value: object) => unknown) => selector({ phase: 'ready', byId: {} }),
    t: (key: keyof typeof zh) => zh[key],
    renderSlot: (name: string, owner: { close?: () => void }, options?: { only?: string }) => name === 'settings.trigger' ? '设置' : name === 'settings.section' ? createElement('button', { onClick: owner.close, 'data-section': options?.only }, '完成并返回') : null,
    ...extra,
  } as CodexSettingsPageProps
  await act(async () => { root.render(createElement(CodexSettingsPage, props)) })
  cleanups.push(() => root.unmount())
  const trigger = container.querySelector<HTMLButtonElement>('[data-dcu-settings-trigger]')!
  await act(async () => { trigger.click() })
  return { container, trigger }
}

test('桌面账号入口占用底部时不渲染自己的设置按钮', async () => {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  // 旧夹具在自己的 onClick 里顺手调了 openSettings 这个 spy，于是「openSettings 被调用过」由夹具自己兑现。
  // 现在夹具只调宿主契约交给它的 owner.openSettings，并单独数入口被点了几次。
  let launcherClicks = 0
  await act(async () => {
    root.render(createElement(CodexSettingsPage, {
      wide: true,
      sections: source(rows),
      onboarding: source([]),
      connectionState: { getSnapshot: () => 'connected', subscribe: () => () => {} },
      reconnect: () => {},
      accountLauncher: { getSnapshot: () => true, subscribe: () => () => {} },
      useSessions: (selector: (value: object) => unknown) => selector({ phase: 'ready', byId: {} }),
      t: (key: keyof typeof zh) => zh[key],
      renderSlot: (name: string, owner: { openSettings?: () => void }) => name === 'settings.launcher'
        ? createElement('button', { type: 'button', 'data-account-launcher': true, onClick: () => { launcherClicks += 1; owner.openSettings?.() } }, '登录')
        : null,
    } as CodexSettingsPageProps))
  })
  cleanups.push(() => root.unmount())
  expect(container.querySelector('[data-dcu-settings-trigger]')).toBeNull()
  const launcher = container.querySelector<HTMLButtonElement>('[data-account-launcher]')
  expect(launcher?.textContent).toBe('登录')
  launcher?.focus()
  await act(async () => { launcher?.click() })
  expect(launcherClicks).toBe(1)
  // 设置页是 owner.openSettings 打开的：夹具没有别的路径能把它叫出来。
  expect(settingsPage()).not.toBeNull()
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  expect(document.activeElement).toBe(launcher)
  const onMissing = vi.fn()
  const onSelected = vi.fn()
  const warn = vi.spyOn(console, 'warn')
  await act(async () => { openSettingsSection(container, '不存在的分区', onMissing, onSelected) })
  expect(onMissing).toHaveBeenCalledTimes(1)
  expect(onSelected).not.toHaveBeenCalled()
  expect(warn).not.toHaveBeenCalled()
  expect(settingsPage()).toBeNull()

  // 账号入口可以打开菜单，没有 dialog 属性；导航应直接调用设置壳。
  const rendered: string[] = []
  const observer = new MutationObserver(() => { rendered.push(inSettings('[aria-current="page"]')?.textContent ?? '') })
  observer.observe(document.body, { childList: true, subtree: true })
  await act(async () => { openSettingsSection(container, '模型') })
  observer.disconnect()
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('模型')
  expect(rendered).not.toContain('常规')
  expect(launcherClicks, '直达分区不得绕道去点账号入口').toBe(1)
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  await act(async () => { openSettingsRoot(container) })
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('常规')
  await act(async () => { openSettingsSection(container, '第三方插件') })
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('第三方插件')
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(settingsPage()).toBeNull()
  expect(document.activeElement).toBe(launcher)
})

test.each([
  [{ id: 'settings.open', keys: ['Ctrl', ','], aria: 'Control+Comma' }],
  [{ id: 'settings.open', keys: [] }],
  [],
])('提交布局阶段可打开账号设置，并传递有效快捷键 %#', async (...shortcutRows: { id: string; keys: readonly string[]; aria?: string }[]) => {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const launcherProps = vi.fn()
  function Parent() {
    useLayoutEffect(() => { openSettingsRoot(container) }, [])
    return createElement(CodexSettingsPage, {
      wide: true, sections: source(rows), onboarding: source([]),
      connectionState: { getSnapshot: () => 'connected', subscribe: () => () => {} }, reconnect: () => {},
      accountLauncher: { getSnapshot: () => true, subscribe: () => () => {} },
      shortcuts: source(shortcutRows),
      useSessions: (selector: (value: object) => unknown) => selector({ phase: 'ready', byId: {} }),
      t: (key: keyof typeof zh) => zh[key],
      renderSlot: (name: string, owner: object) => {
        if (name !== 'settings.launcher') return null
        launcherProps(owner)
        return createElement('button', { 'aria-haspopup': 'menu' }, 'Account')
      },
    } as CodexSettingsPageProps)
  }
  cleanups.push(() => root.unmount())
  await act(async () => { root.render(createElement(Parent)) })
  expect(settingsPage()).not.toBeNull()
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('常规')
  const owner = launcherProps.mock.calls.at(-1)![0]
  // 宿主契约（dsh-client-ui-settings 的 slots.d.ts：SettingsLauncherOwnerProps）——账号入口靠这几个属性工作。
  expect(owner.wide).toBe(true)
  // settingsOpen 跟着设置页状态走：首次渲染（还关着）是 false，布局阶段打开后是 true。
  expect(launcherProps.mock.calls[0][0].settingsOpen).toBe(false)
  expect(owner.settingsOpen).toBe(true)
  expect(typeof owner.openSettings).toBe('function')
  expect(typeof owner.openOnboarding).toBe('function')
  const shortcut = shortcutRows[0]
  if (shortcut?.keys.length) expect(owner.settingsShortcut).toEqual({ keys: shortcut.keys, aria: shortcut.aria })
  else expect(owner).not.toHaveProperty('settingsShortcut')
})

test('账号入口的 openOnboarding 按宿主契约打开指定引导步骤，引导区不被设置页隔离', async () => {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const launcherOwners: Array<{ openOnboarding?: (id: string) => void }> = []
  await act(async () => { root.render(createElement(CodexSettingsPage, {
    wide: true, sections: source(rows), onboarding: source([{ id: 'first-run' }]),
    connectionState: { getSnapshot: () => 'connected', subscribe: () => () => {} }, reconnect: () => {},
    accountLauncher: { getSnapshot: () => true, subscribe: () => () => {} },
    useSessions: (selector: (value: object) => unknown) => selector({ phase: 'ready', byId: {} }),
    t: (key: keyof typeof zh) => zh[key],
    renderSlot: (name: string, owner: { openOnboarding?: (id: string) => void; stepId?: string }) => {
      if (name === 'settings.launcher') { launcherOwners.push(owner); return createElement('button', { type: 'button' }, 'Account') }
      if (name !== 'settings.onboarding') return null
      return createElement('button', { 'data-onboarding-test': owner.stepId }, '继续')
    },
  } as CodexSettingsPageProps)) })
  cleanups.push(() => root.unmount())
  expect(settingsPage()).toBeNull()
  await act(async () => { launcherOwners.at(-1)?.openOnboarding?.('first-run') })
  expect(settingsPage()).not.toBeNull()
  const guide = inSettings('[data-onboarding-test="first-run"]')
  expect(guide).not.toBeNull()
  // 对照：承载插件的容器是设置页的兄弟分支，它被隔离了——说明这一轮隔离确实跑过。
  expect(container.hasAttribute('data-dcu-settings-isolated')).toBe(true)
  expect(isolatedAncestor(guide)).toBeNull()
})

test('设置 portal 使用主侧栏宽度，重新打开与折叠时保持展开宽度', async () => {
  const frame = document.createElement('div')
  frame.style.gridTemplateColumns = '316px minmax(0px, 1fr) 0px'
  frame.style.setProperty('--dcu-sidebar-expanded-width', '316px')
  document.body.append(frame)
  const { trigger } = await mount({}, frame)
  expect(settingsPage()?.parentElement).toBe(document.body)
  expect(settingsPage()?.style.getPropertyValue('--dcu-sidebar-expanded-width')).toBe('316px')
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  frame.style.setProperty('--dcu-sidebar-expanded-width', '360px')
  frame.style.gridTemplateColumns = '0px minmax(0px, 1fr) 0px'
  frame.setAttribute('data-sidebar-collapsed', '')
  await act(async () => { trigger.click() })
  expect(settingsPage()?.style.getPropertyValue('--dcu-sidebar-expanded-width')).toBe('360px')
})

test('关闭后普通入口回到常规，快捷入口仍能指定分区', async () => {
  const { container, trigger } = await mount()
  await act(async () => { openSettingsSection(container, '模型'); await new Promise(resolve => setTimeout(resolve, 50)) })
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  await act(async () => { trigger.click() })
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('常规')
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  await act(async () => { openSettingsSection(container, '模型') })
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)) })
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('模型')
})

/**
 * 自有设置入口（宿主没有账号入口时插件自绘的按钮）。账号入口分支对「分区不存在」是事件里当场回复；
 * 自有入口以前不拦截，会落进保留宿主壳的 DOM 导航：先打开常规页，等 4 秒超时才回调 onMissing。
 * 两条分支现在必须一致（2026-12-07，GLM 审计第 5 批）。
 */
test('自有设置入口遇到不存在的分区：不打开常规页，立即回调 onMissing', async () => {
  const { container } = await mount()
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  const onMissing = vi.fn()
  const onSelected = vi.fn()
  const warn = vi.spyOn(console, 'warn')
  await act(async () => { openSettingsSection(container, '不存在的分区', onMissing, onSelected) })
  expect(settingsPage()).toBeNull()
  expect(onMissing).toHaveBeenCalledTimes(1)
  expect(onSelected).not.toHaveBeenCalled()
  expect(warn).not.toHaveBeenCalled()
})

test('未安装的可选插件入口直接落到关于页，不先闪常规、不等导航超时', async () => {
  const { container } = await mount({ sections: source([...rows, { id: 'about', label: '关于', order: 3 }]) })
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  const rendered: string[] = []
  const observer = new MutationObserver(() => { rendered.push(inSettings('[aria-current="page"]')?.textContent ?? '') })
  observer.observe(document.body, { childList: true, subtree: true })
  // 与侧栏 selectExternalSection 同一写法：缺失就跳关于页（依赖管理在那里）。
  await act(async () => { openSettingsSection(container, '专家', () => { openSettingsSection(container, '关于') }) })
  observer.disconnect()
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('关于')
  expect(rendered).not.toContain('常规')
})

test('关闭状态的快捷入口首次渲染就是目标分区，不闪过常规', async () => {
  const rendered: string[] = []
  const { container } = await mount({ renderSlot: ((name: string, _owner: unknown, options?: { only?: string }) => {
    if (name === 'settings.section' && options?.only) rendered.push(options.only)
    return null
  }) as CodexSettingsPageProps['renderSlot'] })
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  rendered.length = 0
  await act(async () => { openSettingsSection(container, '模型') })
  expect(rendered).toEqual(['models'])
})

test('退出设置恢复焦点和被覆盖分支，保留底层会话 DOM', async () => {
  const conversation = document.createElement('textarea')
  conversation.value = '尚未发送的内容'
  document.body.append(conversation)
  const { container, trigger } = await mount()
  expect(conversation.inert).toBe(true)
  expect(document.activeElement).toBe(inSettings('.dcu-settings-back'))
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  expect(settingsPage()).toBeNull()
  // 「保留底层会话 DOM」要查的是节点没被卸载或清掉：isConnected 会对「退出时顺手移除分支」变红。
  // 只比 value 不够——组件从不动 textarea 的值，那条恒成立。
  expect(conversation.isConnected).toBe(true)
  expect(conversation.inert).not.toBe(true)
  expect(conversation.value).toBe('尚未发送的内容')
  expect(document.activeElement).toBe(trigger)
})

test('内层确认框独占 Escape，关闭确认框后 Escape 才返回应用', async () => {
  await mount()
  const dialog = document.createElement('div')
  dialog.setAttribute('role', 'dialog')
  document.body.append(dialog)
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(settingsPage()).not.toBeNull()
  dialog.remove()
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(settingsPage()).toBeNull()
})

test('既有侧栏快捷入口可以在独立设置页选择对应插件', async () => {
  const { container } = await mount()
  await act(async () => { openSettingsSection(container, '模型'); await new Promise(resolve => setTimeout(resolve, 50)) })
  expect(inSettings('.dcu-settings-heading h1')).toBeNull()
  expect(inSettings('[aria-current="page"]')?.textContent).toBe('模型')
  expect(inSettings('[data-section=models]')).not.toBeNull()
  await act(async () => { inSettings<HTMLButtonElement>('[data-section=models]')!.click() })
  expect(settingsPage()).toBeNull()
})

test('搜索保留未知插件，空结果不会误选页面，条目分组覆盖新增项', () => {
  expect(filterSettingsRows(rows, '第三方').map(row => row.id)).toEqual(['third-party'])
  expect(filterSettingsRows(rows, 'MODELS').map(row => row.id)).toEqual(['models'])
  expect(filterSettingsRows(rows, '不存在')).toEqual([])
  expect(generalItemGroup('default-permission')).toBe('permissions')
  expect(generalItemGroup('composer-enter')).toBe('editor')
  expect(generalItemGroup('new-preference')).toBe('general')
  expect(generalItemGroup('permission')).toBe('permissions')
  expect(generalItemGroup('developer-tools')).toBe('general')
  expect(settingsGroup('plugins')).toBe('integrations')
  expect(settingsGroup('plugin-config')).toBe('integrations')
})


test('隐藏或已隔离的无关对话框不阻止 Escape 返回', async () => {
  const dialog = document.createElement('div')
  dialog.setAttribute('role', 'dialog')
  document.body.append(dialog)
  const { container, trigger } = await mount()
  expect(container.inert).toBe(true)
  expect(container.contains(trigger)).toBe(true)
  expect(dialog.inert).toBe(true)
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(settingsPage()).toBeNull()
})

test('不渲染内测声明引导，因此不会读取已停用的确认项', async () => {
  const rendered: string[] = []
  await mount({
    onboarding: source([{ id: 'welcome-notice' }, { id: 'first-run' }]),
    renderSlot: ((name: string, owner: { complete?: () => void }, options?: { only?: string }) => {
      if (name !== 'settings.onboarding' || options?.only === undefined) return null
      rendered.push(options.only)
      return createElement('button', { 'data-onboarding-test': options.only, onClick: owner.complete }, '完成引导')
    }) as CodexSettingsPageProps['renderSlot'],
  })
  expect(rendered).not.toContain('welcome-notice')
  expect(inSettings('[data-onboarding-test="first-run"]')).not.toBeNull()
})

test('设置打开时内联引导仍可完成，迟挂载背景不能抢走焦点', async () => {
  const guideOwners: Array<{ stepId?: string; complete?: () => void; openSection?: unknown }> = []
  const { container } = await mount({
    onboarding: source([{ id: 'first-run' }]),
    renderSlot: ((name: string, owner: { stepId?: string; complete?: () => void; openSection?: unknown }) => {
      if (name !== 'settings.onboarding') return null
      guideOwners.push(owner)
      return createElement('button', { 'data-onboarding-test': true, onClick: owner.complete }, '完成引导')
    }) as CodexSettingsPageProps['renderSlot'],
  })
  // 宿主契约（dsh-client-ui-settings 的 slots.d.ts：SettingsOnboardingOwnerProps）：步骤 id、完成回调、
  // 打开分区的函数都交给引导页。
  const guide = guideOwners.at(-1)!
  expect(guide.stepId).toBe('first-run')
  expect(typeof guide.complete).toBe('function')
  expect(typeof guide.openSection).toBe('function')
  const onboarding = inSettings<HTMLButtonElement>('[data-onboarding-test]')!
  // 对照：插件容器被隔离了，说明这一轮隔离确实跑过。
  expect(container.hasAttribute('data-dcu-settings-isolated')).toBe(true)
  expect(isolatedAncestor(onboarding)).toBeNull()
  expect(onboarding.inert).not.toBe(true)
  const late = document.createElement('button')
  document.body.append(late)
  late.focus()
  expect(document.activeElement).toBe(inSettings('.dcu-settings-back'))
  await act(async () => { onboarding.click() })
  expect(inSettings('[data-onboarding-test]')).toBeNull()
})

test('插件配置使用常规页同款自有标题', async () => {
  const { container } = await mount({ sections: source([
    ...rows, {id:'plugin-config',label:'插件配置',order:16},
  ]) })
  await act(async () => { openSettingsSection(container, '插件配置'); await new Promise(resolve => setTimeout(resolve, 50)) })
  expect(inSettings('.dcu-settings-inner')?.getAttribute('data-settings-section')).toBe('plugin-config')
  expect(inSettings('.dcu-settings-heading')?.getAttribute('data-own-title')).toBe('true')
  expect(inSettings('.dcu-settings-heading h1')?.textContent).toBe('插件配置')
})

test('新设置页直接提供互不重复的社区插件图标', async () => {
  await mount({ sections: source([
    ...rows, {id:'market',label:'插件市场',order:3}, {id:'better-sidebar',label:'侧边卡片',order:4},
    {id:'plugins',label:'内置插件',order:15}, {id:'plugin-config',label:'插件配置',order:16},
  ]) })
  expect(inSettings('.dcu-settings-nav .lucide-store')).not.toBeNull()
  expect(inSettings('.dcu-settings-nav .lucide-panel-right')).not.toBeNull()
  expect(inSettings('.dcu-settings-nav .lucide-sliders-horizontal')).not.toBeNull()
})


test('Shift+Tab 在设置内部循环，隐藏的迟挂载 dialog 不拦截 Escape', async () => {
 await mount()
 const back=inSettings<HTMLButtonElement>('.dcu-settings-back')!
 const last=inSettings<HTMLButtonElement>('[data-section]')!
 back.focus()
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}))
 expect(document.activeElement).toBe(last)
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))
 expect(document.activeElement).toBe(back)
 const hidden=document.createElement('div');hidden.setAttribute('role','dialog');hidden.style.display='none';document.body.append(hidden)
 await act(async()=>{document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))})
 expect(settingsPage()).toBeNull()
})

/**
 * 宿主 toast 的真实结构（2026-12-07 只读核对，活体 DSH 0.2.1-rc.2 主包 /assets/index-CN7NIWNw.js）：
 * createPortal(div.toast[role=alert] > 图标 + span.text > [文案, button.action…], document.body)。
 * 插件的放行条件是「body 直接子级 + role=alert」。`#zcode-toast-host` 是 ZCode 参考应用的 toast 容器，
 * DSH 主包里没有（全包搜不到 toast-host，阳性对照 --dsh-toast-hold 在），所以不按 id 放行。
 */
function hostToast(): { toast: HTMLElement; action: HTMLButtonElement } {
  const toast = document.createElement('div')
  toast.setAttribute('role', 'alert')
  const text = document.createElement('span')
  const action = document.createElement('button')
  action.textContent = '重试'
  text.append(action)
  toast.append(text)
  return { toast, action }
}

test('设置打开前就在 body 上的官方 toast 不被隔离；同级的普通分支是对照', async () => {
  const covered = document.createElement('div')
  const { toast } = hostToast()
  document.body.append(covered, toast)
  await mount()
  // 对照：一样挂在 body 下、只是没有 role=alert 的分支必须被藏掉。少了它，下面几条「没被隔离」
  // 在隔离逻辑整个失效时也照样绿。
  expect(covered.hasAttribute('data-dcu-settings-isolated')).toBe(true)
  expect(getComputedStyle(covered).visibility).toBe('hidden')
  expect(toast.inert).not.toBe(true)
  expect(toast.hasAttribute('data-dcu-settings-isolated')).toBe(false)
  expect(getComputedStyle(toast).visibility).toBe('visible')
  expect(isolatedAncestor(toast)).toBeNull()
})

test('toast 放行只认 role=alert：body 下没有 role 的容器即使 id 是 zcode-toast-host 也照常隔离', async () => {
  const wrapper = document.createElement('div')
  wrapper.id = 'zcode-toast-host'
  const nested = document.createElement('div')
  nested.setAttribute('role', 'alert')
  wrapper.append(nested)
  document.body.append(wrapper)
  await mount()
  expect(wrapper.hasAttribute('data-dcu-settings-isolated')).toBe(true)
  expect(getComputedStyle(wrapper).visibility).toBe('hidden')
  // 包在容器里的 alert 跟着容器一起藏：放行只看 body 直接子级，不为嵌套的 role=alert 单独开口。
  expect(getComputedStyle(nested).visibility).toBe('hidden')
  expect(isolatedAncestor(nested)).toBe(wrapper)
})

test('设置已打开时晚挂到 body 的官方 toast 里拿得到焦点；晚挂的普通分支会被拉回返回', async () => {
  await mount()
  const plain = document.createElement('div')
  const stray = document.createElement('button')
  stray.textContent = '误入'
  plain.append(stray)
  const { toast, action } = hostToast()
  document.body.append(plain, toast)
  // 晚挂载的分支不进隔离流程（隔离只在打开时跑一遍），「没被隔离」对任何晚挂元素都成立。
  // 这里真正要守的是焦点：toast 里的按钮留得住，普通晚挂分支的按钮留不住。
  stray.focus()
  expect(document.activeElement).toBe(inSettings('.dcu-settings-back'))
  action.focus()
  expect(document.activeElement).toBe(action)
})

test('嵌套的 role=alert 不会因为官方 toast 守卫而漏出设置页后面', async () => {
  const host = document.createElement('div')
  const modal = document.createElement('div')
  modal.setAttribute('role', 'dialog')
  modal.setAttribute('aria-modal', 'true')
  const nested = document.createElement('div')
  nested.setAttribute('role', 'alert')
  host.append(modal, nested)
  document.body.append(host)
  await mount({ onboarding: source([{ id: 'portal-step' }]) })
  expect(nested.inert).toBe(true)
  expect(nested.hasAttribute('data-dcu-settings-isolated')).toBe(true)
})

test('已有引导 portal 保留交互，设置退出不改写原始 inert 状态', async () => {
 const overlay=document.createElement('div');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');const next=document.createElement('button');overlay.append(next);document.body.append(overlay)
 const background=document.createElement('div');background.inert=true;background.setAttribute('data-dcu-settings-isolated','previous');document.body.append(background)
 const {container}=await mount({onboarding:source([{id:'portal-step'}])})
 expect(overlay.inert).not.toBe(true)
 next.focus();expect(document.activeElement).toBe(next)
 await act(async()=>{inSettings<HTMLButtonElement>('.dcu-settings-back')!.click()})
 expect(background.inert).toBe(true)
 expect(background.getAttribute('data-dcu-settings-isolated')).toBe('previous')
})


test('搜索弹窗尚未卸载也能从快捷入口打开设置分区', async () => {
 const {container}=await mount()
 await act(async()=>{inSettings<HTMLButtonElement>('.dcu-settings-back')!.click()})
 const search=document.createElement('div');search.setAttribute('role','dialog');document.body.append(search)
 await act(async()=>{openSettingsSection(container,'模型')})
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,50))})
 expect(inSettings('[data-section=models]')).not.toBeNull()
})


test('引导只保留模态区域，同包装的背景菜单仍被隔离', async () => {
  const branch = document.createElement('div')
  const dialog = document.createElement('div')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  const next = document.createElement('button')
  dialog.append(next)
  const menu = document.createElement('div')
  menu.setAttribute('role', 'menu')
  branch.append(dialog, menu)
  document.body.append(branch)
  await mount({ onboarding: source([{ id: 'guide' }]) })
  expect(dialog.inert).not.toBe(true)
  expect(menu.inert).toBe(true)
  expect(dialog.hasAttribute('data-dcu-settings-isolated')).toBe(false)
  expect(menu.hasAttribute('data-dcu-settings-isolated')).toBe(true)
  next.focus()
  expect(document.activeElement).toBe(next)
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-back')!.click() })
  expect(menu.inert).not.toBe(true)
  expect(menu.hasAttribute('data-dcu-settings-isolated')).toBe(false)
})

test.each(['menu', 'listbox'])('Escape 只关闭 %s，下一次才退出设置', async role => {
  await mount()
  const popup = document.createElement('div')
  popup.setAttribute('role', role)
  document.body.append(popup)
  const dismiss = () => popup.remove()
  document.addEventListener('keydown', dismiss, { once: true })
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
  expect(popup.isConnected).toBe(false)
  expect(settingsPage()).not.toBeNull()
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
  expect(settingsPage()).toBeNull()
})

test('过滤提示随匹配与选择变化，过滤本身不卸载当前正文', async () => {
  await mount()
  const original = inSettings('[data-section=general]')
  const input = inSettings<HTMLInputElement>('input[type=search]')!
  const search = async (value: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  await search('第三方')
  expect(inSettings('[role=status]')?.textContent).toBe(zh['settings.filterHint'])
  expect(inSettings('[data-section=general]')).toBe(original)
  await act(async () => { inSettings<HTMLButtonElement>('.dcu-settings-link')!.click() })
  expect(inSettings('[role=status]')).toBeNull()
  expect(inSettings('[data-section=third-party]')).not.toBeNull()
  await search('不存在')
  expect(inSettings('[role=status]')?.textContent).toBe(zh['settings.noResults'])
  expect(inSettings('[data-section=third-party]')).not.toBeNull()
  await search('')
  expect(inSettings('[role=status]')).toBeNull()
})

test('设置页挂到 document.body，不被收缩侧栏的 transform 包含块困住', async () => {
  const rail = document.createElement('aside')
  rail.style.cssText = 'transform:translateX(0);width:56px;overflow:hidden'
  document.body.append(rail)
  const { container } = await mount({}, rail)
  const page = settingsPage()
  expect(page?.parentElement).toBe(document.body)
  expect(container.contains(page)).toBe(false)
  expect(rail.contains(page)).toBe(false)
})
