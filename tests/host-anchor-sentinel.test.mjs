/**
 * 阶段 6.3：宿主锚点哨兵的运行时行为。
 *
 * 为什么单开一个文件：此前只有两类断言守着这套逻辑——
 *   1. `design-system.assert.ts` 的一条接线正则（`observeHostAnchors()` 出现在 index.ts）；
 *   2. `client-late-callbacks.test.mjs` 的三条「停用后残余回调不再告警」。
 * 也就是说：**缺锚点时会不会真的告警、告警文案指不指得对、锚点恢复后状态会不会复位**，
 * 全都只靠读源码保证。6.3 的验收要求「缺锚点行为测试，不只检查接线字符串」，就是补这个。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { findMissingHostAnchors, HOST_ANCHOR_GROUPS, HOST_ANCHOR_STABILITY_MS, observeHostAnchors } from '../src/client/host-anchor-contract.ts'

const GLOBAL_KEYS = [
  'window', 'document', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame',
]

/** 最小 DOM 夹具：只带指定的作用域容器与锚点类名。 */
function makeDom(bodyHtml) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${bodyHtml}</body></html>`, { pretendToBeVisual: true })
  const saved = Object.fromEntries(GLOBAL_KEYS.map(key => [key, globalThis[key]]))
  const frames = new Map()
  let sequence = 0
  const requestFrame = callback => {
    const id = ++sequence
    frames.set(id, callback)
    return id
  }
  const cancelFrame = id => frames.delete(id)
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    MutationObserver: dom.window.MutationObserver,
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
  })
  dom.window.requestAnimationFrame = requestFrame
  dom.window.cancelAnimationFrame = cancelFrame
  const flushFrames = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }
  const settle = async () => {
    // MutationObserver 回调在微任务里跑；等一轮再冲帧。
    await new Promise(resolve => setTimeout(resolve, 0))
    flushFrames()
  }
  return {
    dom,
    document: dom.window.document,
    frames,
    flushFrames,
    settle,
    restore: () => {
      dom.window.close()
      for (const key of GLOBAL_KEYS) {
        if (saved[key] === undefined) delete globalThis[key]
        else globalThis[key] = saved[key]
      }
    },
  }
}

/** 一个完整的 hero 作用域（5 个锚点齐全）。 */
/*
 * 类名形态照真实宿主：CSS Module 生成的是 `<哈希>_<块名>`（实测 `bocITq_stack`，
 * 见解出的 dsh-client-ui-conversation 包），所以契约里 `[class$="_stack"]`／`[class$="_headline"]`
 * 这类「以块名结尾」的选择器是对的。
 * 而 `[class*="_composerHero"]`／`[class*="_heroWorkspaceRow"]` 用包含匹配，两种排布都能命中。
 * 夹具按这个真实形态造，别写成 `_stack_abc`——那会让 `[class$=…]` 一条都命中不了，
 * 测试就会误以为实现有 bug（本文件第一版正是这么写错的）。
 */
const HERO_FULL = `
<div data-phase="hero">
  <div class="_composerHero_abc"></div>
  <div class="hash_stack"></div>
  <div class="hash_headline"></div>
  <div class="_heroWorkspaceRow_abc"></div>
  <div class="hash_fishHitbox"></div>
</div>`

/** 缺 `_fishHitbox` 的 hero 作用域。 */
const HERO_MISSING_ONE = `
<div data-phase="hero">
  <div class="_composerHero_abc"></div>
  <div class="hash_stack"></div>
  <div class="hash_headline"></div>
  <div class="_heroWorkspaceRow_abc"></div>
</div>`

/** 没有任何锚点的 hero 作用域。 */
const HERO_EMPTY = '<div data-phase="hero"></div>'

const heroGroup = HOST_ANCHOR_GROUPS.find(group => group.scope === '[data-phase=hero]')

/** 等缺失确认窗口过去：缺失必须持续到窗口结束才告警（防懒挂载首帧误报）。 */
const waitForReport = () => new Promise(resolve => setTimeout(resolve, HOST_ANCHOR_STABILITY_MS + 30))

test('作用域不在场时跳过该组：结果为空，不算缺失', t => {
  const h = makeDom('<div id="elsewhere"></div>')
  t.after(() => h.restore())
  assert.deepEqual(findMissingHostAnchors(h.document), [])
})

test('作用域在场但锚点全缺时，逐个报出；文案带上作用域前缀', t => {
  const h = makeDom(HERO_EMPTY)
  t.after(() => h.restore())
  const missing = findMissingHostAnchors(h.document)
  assert.equal(missing.length, heroGroup.anchors.length)
  for (const item of missing) {
    assert.ok(item.startsWith('[data-phase=hero] > '), `缺失项必须带作用域前缀：${item}`)
  }
})

test('只缺一个时只报一个，且精确指到那个锚点', t => {
  const h = makeDom(HERO_MISSING_ONE)
  t.after(() => h.restore())
  const missing = findMissingHostAnchors(h.document)
  assert.equal(missing.length, 1)
  assert.ok(missing[0].includes('_fishHitbox'), `应指向 _fishHitbox，实际 ${missing[0]}`)
})

test('补齐后不再报缺失（恢复即清零）', t => {
  const h = makeDom(HERO_MISSING_ONE)
  t.after(() => h.restore())
  assert.equal(findMissingHostAnchors(h.document).length, 1)
  const late = h.document.createElement('div')
  late.className = 'hash_fishHitbox'
  h.document.querySelector('[data-phase=hero]').append(late)
  assert.deepEqual(findMissingHostAnchors(h.document), [])
})

test('锚点缺失时发出警告，且警告带后果描述与处理指引', async t => {
  const h = makeDom(HERO_MISSING_ONE)
  t.after(() => h.restore())
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args.join(' ')) })

  const stop = observeHostAnchors(h.document.body)
  t.after(() => stop())
  h.flushFrames()
  await waitForReport()

  assert.equal(warnings.length, 1)
  const message = warnings[0]
  assert.ok(message.includes('[dsh-zcode-ui] 宿主锚点失效'), `警告应带模块前缀：${message}`)
  assert.ok(message.includes('_fishHitbox'), `警告应指出缺失的锚点：${message}`)
  assert.ok(message.includes(heroGroup.consequence), `警告应包含该组的后果描述：${message}`)
  assert.ok(message.includes('HOST_ANCHOR_GROUPS'), `警告应给出处理指引：${message}`)
})

test('同一组在会话内只报一次，避免上游改名刷一屏', async t => {
  const h = makeDom(HERO_MISSING_ONE)
  t.after(() => h.restore())
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args.join(' ')) })
  const stop = observeHostAnchors(h.document.body)
  t.after(() => stop())

  h.flushFrames()
  await waitForReport()
  assert.equal(warnings.length, 1)

  // 再触发几轮变更，仍是同一组缺失：不再重复报。
  for (let index = 0; index < 3; index += 1) {
    h.document.body.append(h.document.createElement('p'))
    await h.settle()
  }
  assert.equal(warnings.length, 1, '同一作用域的缺失不应重复告警')
})

/*
 * 6.3 的第二条：「锚点恢复后清除告警状态」。
 *
 * 现在的实现用 `reported` 集合去重，但**只在加不删**。后果不是「重复刷屏」，而是更隐蔽的一种：
 * 锚点恢复、后来因为二次改名又缺回去时，这一组已经被 `reported` 记住，**再也不会告警**。
 * 用户的界面在那次二次改名后就静默失效了，而哨兵一声不吭——这正是哨兵存在的唯一理由。
 */
test('锚点恢复后再次失效，必须重新告警（否则二次改名会被静默吞掉）', async t => {
  const h = makeDom(HERO_FULL)
  t.after(() => h.restore())
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args.join(' ')) })
  const stop = observeHostAnchors(h.document.body)
  t.after(() => stop())

  h.flushFrames()
  assert.equal(warnings.length, 0, '锚点齐全时不应告警')

  // 第一次失效。
  h.document.querySelector('.hash_fishHitbox').remove()
  await h.settle()
  await waitForReport()
  assert.equal(warnings.length, 1, '第一次失效应告警')

  // 恢复。
  const restored = h.document.createElement('div')
  restored.className = 'hash_fishHitbox'
  h.document.querySelector('[data-phase=hero]').append(restored)
  await h.settle()

  // 第二次失效（模拟上游又改了一次名）。
  h.document.querySelector('.hash_fishHitbox').remove()
  await h.settle()
  await waitForReport()
  assert.equal(warnings.length, 2, '恢复后再次失效必须重新告警；只加不删的 reported 集合会把它吞掉')
})

/*
 * 6.3 的第一条：「observer 观察 motion 属性或动画落定显式触发」。
 *
 * 现在的观察器只订阅 `{ childList: true, subtree: true }`，动画期间靠 check() 里临时
 * querySelector 跳过。两条路径都漏：
 *   - 动画开始时若没有 childList 变更，观察器根本不触发，check() 也就不会跑；
 *   - 动画结束后移除 motion 属性是 attribute 变更，观察器订阅里没有它，落定后不会补跑。
 * 结果：一次「恰好发生在动画期间」的锚点变化，要等到下一次无关的 DOM 变更才被发现。
 */
test('侧栏动画开始时挂标记、结束移除：落定后必须补跑一次检查', async t => {
  const h = makeDom(HERO_MISSING_ONE)
  t.after(() => h.restore())
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args.join(' ')) })

  // 动画进行中挂上标记（真实顺序：sidebar-width 先 setAttribute，再写入样式）。
  h.document.documentElement.setAttribute('data-dcu-sidebar-motion', 'collapse')
  const stop = observeHostAnchors(h.document.body)
  t.after(() => stop())
  h.flushFrames()
  assert.equal(warnings.length, 0, '动画期间应跳过检查（避免每帧强制布局）')

  // 动画结束：移除标记。观察器必须因此补跑，发现缺失并告警。
  h.document.documentElement.removeAttribute('data-dcu-sidebar-motion')
  await h.settle()
  await waitForReport()
  assert.equal(warnings.length, 1, '动画落定后必须补跑；只订阅 childList 的话这次告警会丢')
})

test('停用后不再告警，也不留观察器/帧', async t => {
  const h = makeDom(HERO_MISSING_ONE)
  t.after(() => h.restore())
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args.join(' ')) })
  const stop = observeHostAnchors(h.document.body)
  // 注册时会同步跑一次检查，此时缺失还在确认窗口内；停用后窗口到点也不得告警。
  h.flushFrames()
  stop()
  h.document.body.append(h.document.createElement('p'))
  await h.settle()
  await waitForReport()
  assert.equal(warnings.length, 0)
  assert.equal(h.frames.size, 0)
})

/*
 * 2026-12-16（0.3 活体）：输入区卡片先出现、控件约 380ms 后才挂载。
 * 旧实现首帧即判缺并告警，导致每次刷新/切换会话都刷一条误报。
 * 现在缺失必须持续 HOST_ANCHOR_STABILITY_MS 才告警；窗口内补齐必须取消。
 */
test('懒挂载：作用域先出现、锚点稍后补齐时不误报', async t => {
  const h = makeDom(HERO_EMPTY)
  t.after(() => h.restore())
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args.join(' ')) })
  const stop = observeHostAnchors(h.document.body)
  t.after(() => stop())

  h.flushFrames()
  // 0.3 实测：卡片出现后 ~380ms 控件才挂载；这里在窗口内补齐全部锚点。
  await new Promise(resolve => setTimeout(resolve, 150))
  const scope = h.document.querySelector('[data-phase=hero]')
  scope.innerHTML = '<div class="_composerHero_abc"></div><div class="hash_stack"></div><div class="hash_headline"></div><div class="_heroWorkspaceRow_abc"></div><div class="hash_fishHitbox"></div>'
  await h.settle()
  await waitForReport()
  assert.equal(warnings.length, 0, '确认窗口内补齐锚点不应告警（懒挂载误报回归）')
})
