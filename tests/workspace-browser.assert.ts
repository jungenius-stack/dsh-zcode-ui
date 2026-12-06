import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { collapseProjectSessionWindow, expandedForCurrentSession, expandedForSessionMove, isTaskSession, moveBefore, nextProjectSessionWindow, orderByIds, pinnedHeaderDropIndicator, projectFolderPresentation, projectSessionWindow, readSessionDrag, readWorkspaceDrag, readWorkspaceGroupDrag, reorderDropBeforeId, resolvePinnedSectionDrop, sessionDropAction, sessionDropAfterRowId, ungroupedSessionIds, visibleSessionIds, writeSessionDrag, writeWorkspaceDrag, writeWorkspaceGroupDrag } from '../src/client/workspace-browser.ts'

// 2026-12-07（GLM 审计第 3 批）：夹具里「频道会话 / 定时会话」的 id 此前与实现共用同一组未经验证的
// 前缀，实现和测试会一起错、一起绿。查第三方插件已发布源码后补上第二代频道前缀：
// IM Connect 1.0.19（2026-10-27）起新建会话为 dsh-im-session-<uuid>，im: 只用于存量会话。
const sessions = {
  a: { id: 'a', origin: 'user', blank: false },
  b: { id: 'b', origin: 'subagent', blank: false },
  c: { id: 'c', origin: 'user', blank: true },
  d: { id: 'd', origin: 'user', blank: false },
  e: { id: 'dsh-automation-session-1', origin: 'user', blank: false, displayTitle: '2026-08-18 20:05 - 天气预报' },
  f: { id: 'f', origin: 'user', blank: false, displayTitle: '2026-08-18 20:00 - 天气预报' },
  g: { id: 'im:telegram:dm:1:x', origin: 'user', blank: false, displayTitle: '你好' },
  h: { id: 'h', origin: 'user', blank: false, displayTitle: '未归组会话' },
  i: { id: 'dsh-im-session-3f2a9c1e-8b7d-4e6f-9a0b-1c2d3e4f5a6b', origin: 'user', blank: false, displayTitle: '你好' },
}
const allIds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']

assert.deepEqual(visibleSessionIds(allIds, sessions, ['d']), ['a', 'f', 'h'])
assert.deepEqual(ungroupedSessionIds(allIds, sessions, ['a'], ['d']), ['f', 'h'])
assert.equal(isTaskSession(sessions.e), false)
assert.equal(isTaskSession(sessions.g), false, '早期 im: 前缀的频道会话不得进入任务树')
assert.equal(isTaskSession(sessions.i), false, 'IM Connect 1.0.19 起的新建频道会话不得进入任务树')
assert.equal(isTaskSession(sessions.a), true)
assert.deepEqual(moveBefore(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b'])
assert.deepEqual(moveBefore(['a', 'b', 'c'], 'a', undefined), ['b', 'c', 'a'])
assert.deepEqual(moveBefore(['a', 'b'], 'a', 'a'), ['a', 'b'])
assert.equal(reorderDropBeforeId(['a', 'b', 'c'], 'a', 'a', false), null, '悬停被拖项自身时不得显示落点')
assert.equal(reorderDropBeforeId(['a', 'b', 'c'], 'a', 'b', false), null, '最终顺序不变时不得显示落点')
assert.equal(reorderDropBeforeId(['a', 'b', 'c'], 'a', 'b', true), 'c', '向下换位时应使用移除被拖项后的下一锚点')
assert.equal(reorderDropBeforeId(['a', 'b', 'c'], 'c', 'b', true), null, '末项落回原末位时不得显示落点')
assert.equal(reorderDropBeforeId(['a', 'b', 'c'], 'external', 'b', true), 'c', '跨分区项目应按目标列表计算插入锚点')
assert.deepEqual(pinnedHeaderDropIndicator(['w1', 'w2']), { kind: 'workspace', workspaceId: 'w1' }, '置顶标题区应复用首项目顶部的插入线')
assert.deepEqual(pinnedHeaderDropIndicator([]), { kind: 'empty' }, '空置顶区才应渲染独立的起始插入线')
assert.deepEqual(resolvePinnedSectionDrop('w1', { zone: 'pinned', beforeId: 'w2' }, false), { id: 'w1', beforeId: 'w2' }, '非空置顶必须沿用蓝线锚点')
assert.deepEqual(resolvePinnedSectionDrop('w1', undefined, true), { id: 'w1' }, '空置顶松手时即使 dragleave 清掉蓝线也必须置顶')
assert.equal(resolvePinnedSectionDrop('w1', undefined, false), undefined, '非空置顶没有落点时不得误置顶')
assert.equal(resolvePinnedSectionDrop(undefined, { zone: 'pinned' }, true), undefined, '没有项目载荷时不得置顶')
assert.deepEqual(
  orderByIds([{ id: 'a' }, { id: 'b' }, { id: 'c' }], ['c', 'a'], item => item.id),
  [{ id: 'c' }, { id: 'a' }],
  '置顶展示必须按置顶 id 顺序，而不是宿主列表顺序',
)
assert.deepEqual(
  expandedForSessionMove({ existing: false }, { workspaceId: 'target', pinned: true, groupId: 'ignored', hasGroups: true }),
  { existing: false, 'section:pinned': true, 'pin:target': true },
  '移动到置顶项目时必须展开置顶区和目标项目，且不得误展开项目分组',
)
assert.deepEqual(
  expandedForSessionMove({}, { workspaceId: 'target', pinned: false, groupId: 'research', hasGroups: true }),
  { 'section:projects': true, 'workspace-group:research': true, target: true },
  '移动到自定义分组中的项目时必须展开项目区、分组和目标项目',
)
assert.deepEqual(
  expandedForSessionMove({}, { workspaceId: 'target', pinned: false, hasGroups: true }),
  { 'section:projects': true, 'workspace-group:ungrouped': true, target: true },
  '存在自定义分组时，移动到未分组项目必须展开未分组分类',
)
assert.deepEqual(
  expandedForSessionMove({}, { workspaceId: 'target', pinned: false, hasGroups: false }),
  { 'section:projects': true, target: true },
  '没有自定义分组时只需展开项目区和目标项目',
)
assert.deepEqual(
  expandedForCurrentSession({ existing: false }, 's1', {
    workspaces: [{ workspaceId: 'target', sessionIds: ['s1'] }],
    pinnedWorkspaceIds: ['target'],
    groups: [{ id: 'ignored', workspaceIds: ['target'] }],
    recentIds: [],
  }),
  { existing: false, 'section:pinned': true, 'pin:target': true },
  '当前会话在置顶项目中时必须展开置顶区和该项目',
)
assert.deepEqual(
  expandedForCurrentSession({}, 's1', {
    workspaces: [{ workspaceId: 'target', sessionIds: ['s1'] }],
    pinnedWorkspaceIds: [],
    groups: [{ id: 'research', workspaceIds: ['target'] }],
    recentIds: [],
  }),
  { 'section:projects': true, 'workspace-group:research': true, target: true },
  '当前会话在自定义分组项目中时必须展开项目区、分组和该项目',
)
assert.deepEqual(
  expandedForCurrentSession({}, 's1', {
    workspaces: [{ workspaceId: 'target', sessionIds: ['s1'] }],
    pinnedWorkspaceIds: [],
    groups: [{ id: 'research', workspaceIds: ['other'] }],
    recentIds: [],
  }),
  { 'section:projects': true, 'workspace-group:ungrouped': true, target: true },
  '存在自定义分组时，未分组项目中的当前会话必须展开未分组分类',
)
assert.deepEqual(
  expandedForCurrentSession({}, 's1', {
    workspaces: [{ workspaceId: 'target', sessionIds: ['s1'] }],
    pinnedWorkspaceIds: [],
    groups: [],
    recentIds: [],
  }),
  { 'section:projects': true, target: true },
  '没有自定义分组时，当前会话只需展开项目区和所属项目',
)
assert.deepEqual(
  expandedForCurrentSession({ existing: false }, 's1', {
    workspaces: [],
    pinnedWorkspaceIds: [],
    groups: [],
    recentIds: ['s1'],
  }),
  { existing: false, 'section:recent': true },
  '当前会话只在最近列表时必须只展开最近分区',
)
assert.deepEqual(
  expandedForCurrentSession({ existing: false, 'section:projects': false }, 'missing', {
    workspaces: [{ workspaceId: 'target', sessionIds: ['s1'] }],
    pinnedWorkspaceIds: [],
    groups: [{ id: 'research', workspaceIds: ['target'] }],
    recentIds: ['other'],
  }),
  { existing: false, 'section:projects': false },
  '会话尚未出现在树中时必须保持当前展开状态',
)
assert.deepEqual(
  projectFolderPresentation(false, true),
  { open: false, current: true },
  '当前会话所在项目收起时必须使用关闭的当前文件夹',
)
assert.deepEqual(
  projectFolderPresentation(true, true),
  { open: true, current: true },
  '当前会话所在项目展开时必须使用打开的当前文件夹',
)
assert.deepEqual(
  projectFolderPresentation(true, false),
  { open: true, current: false },
  '其他展开项目必须使用打开文件夹，但不是当前色',
)
assert.deepEqual(
  projectFolderPresentation(false, false),
  { open: false, current: false },
  '其他收起项目必须使用关闭文件夹',
)
{
  const store = new Map<string, string>()
  const data = { effectAllowed: '', setData: (type: string, value: string) => { store.set(type, value) }, getData: (type: string) => store.get(type) ?? '' } as unknown as DataTransfer
  writeSessionDrag(data, 's1', '会话')
  writeWorkspaceDrag(data, 'w1', '项目')
  assert.equal(readSessionDrag(data), 's1', '会话拖拽必须能从 dataTransfer 读回')
  assert.equal(readWorkspaceDrag(data), undefined, '同时带会话载荷时不得把父项目当成置顶目标')
}
{
  const store = new Map<string, string>()
  const data = { effectAllowed: '', setData: (type: string, value: string) => { store.set(type, value) }, getData: (type: string) => store.get(type) ?? '' } as unknown as DataTransfer
  writeWorkspaceDrag(data, 'w1', '项目')
  assert.equal(readWorkspaceDrag(data), 'w1')
  assert.equal(readSessionDrag(data, 'fallback-session'), 'fallback-session')
}
{
  const store = new Map<string, string>()
  const types: string[] = []
  const data = { effectAllowed: '', types, setData: (type: string, value: string) => { store.set(type, value); if (!types.includes(type)) types.push(type) }, getData: (type: string) => store.get(type) ?? '' } as unknown as DataTransfer
  writeSessionDrag(data, 's1', '会话')
  assert.equal(readWorkspaceDrag(data), undefined, '会话拖拽不得被识别为可置顶项目')
  assert.equal(readSessionDrag({ getData: (type: string) => type === 'text/plain' ? 'dcu-session:s1' : '' } as unknown as DataTransfer), 's1', '自定义类型被剥掉时必须还能从 text/plain 读出会话')
}
{
  const store = new Map<string, string>()
  const data = { effectAllowed: '', setData: (type: string, value: string) => { store.set(type, value) }, getData: (type: string) => store.get(type) ?? '' } as unknown as DataTransfer
  writeWorkspaceGroupDrag(data, 'g1', '项目分组')
  assert.equal(readWorkspaceGroupDrag(data), 'g1', '项目分组拖拽必须能从 dataTransfer 读回')
  assert.equal(readWorkspaceDrag(data, 'stale-workspace'), undefined, '分组载荷不得被旧项目状态误判为项目拖拽')
  assert.equal(readSessionDrag(data), undefined, '分组载荷不得被识别为会话拖拽')

  assert.equal(sessionDropAction('source', 'source'), 'reorder', '同项目拖放必须继续执行会话排序')
  assert.equal(sessionDropAction('source', 'target'), 'move', '跨项目拖放必须执行会话迁移')
  assert.equal(sessionDropAction(undefined, 'target'), 'move', '未归属项目的最近会话拖入项目时必须执行会话迁移')
}
{
  // dragover 阶段（Chromium 的 drag data store 处于 protected 模式）：getData 不抛错，但一律返回空串，
  // 载荷要到 drop 才读得到。上面四组的假 DataTransfer 永远可读，走的其实只是 drop 那一刻的路径；
  // 线上每一次拖拽都必经的「读不到载荷 → 回落本地状态」此前零用例（2026-12-07 GLM 审计第 3 批）。
  const protectedMode = { effectAllowed: 'move', setData: () => {}, getData: () => '' } as unknown as DataTransfer
  assert.equal(readSessionDrag(protectedMode, 'state-session'), 'state-session', 'dragover 读不到载荷时必须回落到本地状态里的会话')
  assert.equal(readSessionDrag(protectedMode), undefined, '读不到载荷且没有本地状态时不得凭空认出会话')
  assert.equal(readWorkspaceDrag(protectedMode, 'state-workspace'), 'state-workspace', 'dragover 读不到载荷时必须回落到本地状态里的项目')
  assert.equal(readWorkspaceDrag(protectedMode), undefined, '读不到载荷且没有本地状态时不得凭空认出项目')
  assert.equal(readWorkspaceGroupDrag(protectedMode, 'state-group'), 'state-group', 'dragover 读不到载荷时必须回落到本地状态里的分组')
  assert.equal(readWorkspaceGroupDrag(protectedMode), undefined, '读不到载荷且没有本地状态时不得凭空认出分组')
  // getData 直接抛错的内核：catch 分支同样回落。
  const throwing = {
    effectAllowed: 'move',
    setData: () => {},
    getData: () => { throw new Error('protected') },
  } as unknown as DataTransfer
  assert.equal(readSessionDrag(throwing, 'state-session'), 'state-session', 'getData 抛错时必须回落到本地状态里的会话')
  assert.equal(readWorkspaceDrag(throwing, 'state-workspace'), 'state-workspace', 'getData 抛错时必须回落到本地状态里的项目')
  assert.equal(readWorkspaceGroupDrag(throwing, 'state-group'), 'state-group', 'getData 抛错时必须回落到本地状态里的分组')
}
// dragover 阶段读不到载荷，识别全靠本地状态；本地状态的互斥靠的是「每种拖拽开始时先清掉另外两种」。
// 这段逻辑在组件的事件处理器里，纯函数测试够不着，按源码锁住（2026-12-07 GLM 审计第 3 批：
// 上面几条「不得误判为另一种拖拽」的断言只在载荷可读时成立，此前没有任何用例走到这里）。
{
  const browserSource = readFileSync(new URL('../src/client/CodexWorkspaceBrowser.tsx', import.meta.url), 'utf8')
  const mustClear = {
    session: ['setWorkspaceDragId(undefined)', 'setWorkspaceGroupDragId(undefined)'],
    workspace: ['setSessionDrag(undefined)', 'setWorkspaceGroupDragId(undefined)'],
    'workspace-group': ['setSessionDrag(undefined)', 'setWorkspaceDragId(undefined)'],
  }
  const seen: Record<string, number> = {}
  for (const [, body] of browserSource.matchAll(/onDragStart=\{\(event\) => \{([^}]*)\}/g)) {
    if (body === undefined) continue
    const kind = body.includes('writeSessionDrag(') ? 'session'
      : body.includes('writeWorkspaceDrag(') ? 'workspace'
        : body.includes('writeWorkspaceGroupDrag(') ? 'workspace-group'
          : undefined
    // 只拦不拖的处理器（event.preventDefault）不持有拖拽状态，不在锁的范围内。
    if (kind === undefined) continue
    seen[kind] = (seen[kind] ?? 0) + 1
    for (const clear of mustClear[kind]) {
      assert.ok(body.includes(clear), `拖拽 ${kind} 开始时必须先清掉另外两种拖拽状态：处理器里缺少 ${clear}`)
    }
  }
  assert.deepEqual(seen, { session: 2, workspace: 1, 'workspace-group': 1 }, '源码锁必须真的扫到全部 4 个写入载荷的 dragstart 处理器')
}

const twenty = Array.from({ length: 20 }, (_, index) => `s${index + 1}`)
assert.deepEqual(
  projectSessionWindow(twenty.slice(0, 4), { expanded: false, page: 1 }),
  { ids: ['s1', 's2', 's3', 's4'], showMore: false },
  '不超过 5 条时必须全部显示，且不出现展开按钮',
)
assert.deepEqual(
  projectSessionWindow(twenty.slice(0, 6), { expanded: false, page: 1 }),
  { ids: ['s1', 's2', 's3', 's4', 's5'], showMore: true },
  '未展开时只显示前 5 条，并提供展开显示',
)
assert.deepEqual(
  projectSessionWindow(twenty.slice(0, 6), { expanded: false, page: 1 }, 's6'),
  { ids: ['s1', 's2', 's3', 's4', 's5', 's6'], showMore: false },
  '当前会话落在前 5 条之外时必须追加到末尾；全部可见后不再显示按钮',
)
assert.deepEqual(nextProjectSessionWindow(undefined), { expanded: true, page: 1 }, '第一次展开显示把页码设为 1')
assert.deepEqual(
  projectSessionWindow(twenty, nextProjectSessionWindow(undefined)),
  { ids: twenty.slice(0, 15), showMore: true },
  '第一次展开显示 15 条，后面还有会话时按钮仍是展开显示',
)
const secondPage = nextProjectSessionWindow(nextProjectSessionWindow(undefined))
assert.deepEqual(secondPage, { expanded: true, page: 2 }, '再次展开显示必须再加一页')
assert.deepEqual(
  projectSessionWindow(twenty, secondPage),
  { ids: twenty, showMore: false },
  '窗口盖住全部会话后，展开显示按钮必须消失',
)
assert.deepEqual(
  projectSessionWindow(twenty, collapseProjectSessionWindow()),
  { ids: twenty.slice(0, 5), showMore: true },
  '折叠项目文件夹后必须回到前 5 条和展开显示',
)
const visibleWindow = twenty.slice(0, 5)
assert.equal(sessionDropAfterRowId({ hoveredId: 's5', beforeId: 's6' }, visibleWindow), 's5', '下一行被折起时，蓝线必须画在当前悬停行下方')
assert.equal(sessionDropAfterRowId({ hoveredId: 's4', beforeId: 's5' }, visibleWindow), undefined, '下一行仍可见时不得改画到悬停行下方')
assert.equal(sessionDropAfterRowId({ hoveredId: 's5', beforeId: undefined }, visibleWindow), 's5', '落到完整列表末尾时，蓝线画在最后一条可见会话下方')
// 2026-12-07（GLM 审计第 3 批）：此处原有一条用测试自己写的 filter「模拟渲染」的断言，断言的是函数
// 返回的常量等于它自己——同组入参上面第一条已经断言过，纯冗余；而消息声称的「不得画满整列」
// 是组件渲染层的性质，纯函数这里碰不到。已删除，不拿恒真的断言冒充界面性质的验证。
const renderedWithCurrentSession = ['a', 'b', 'c', 'd', 'e', 'g']
assert.deepEqual(
  renderedWithCurrentSession.filter(id => sessionDropAfterRowId({ hoveredId: 'e', beforeId: 'f' }, renderedWithCurrentSession) === id),
  ['e'],
  '当前会话被追加到末尾且下一行被折起时，蓝线只能出现在悬停行',
)
assert.equal(sessionDropAfterRowId({ hoveredId: 'f', beforeId: 'g' }, renderedWithCurrentSession), undefined, '悬停行不在可见窗口时不得画会话行蓝线')
assert.equal(sessionDropAfterRowId({ beforeId: 's6' }, visibleWindow), undefined, '项目级拖放由容器高亮承担，不画会话行蓝线')
