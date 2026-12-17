/**
 * 仅安装到端到端测试的隔离 profile；静态事件不调用模型。
 *
 * 本夹具只造静态会话事件，不发网络请求、不调用模型，因此可在离线 CI 跑。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/*
 * 轮次夹具路径可用 DCU_ROUNDS_FIXTURE 覆盖（文件名的 basename，如 readme-screenshots.json）。
 *
 * 为什么要这个开关：`rounds-session.json` 的文案是为了「撑出滚动、验证轮次跳转」写的，
 * 里面有大段「补充说明：这一段的长度是为了……」。拿它当 README 截图的内容，
 * 读者第一眼看到的就是测试填充。截图专用夹具因此单独放一份，文案写成自然对话，
 * 仍走同一套播种路径——不复制播种逻辑，只换数据。
 *
 * 默认值不变（不带这个变量时行为与之前完全一致），所以现有 gate:host 与断言不受影响。
 */
const ROUNDS_PATH = fileURLToPath(
  new URL(`../${process.env.DCU_ROUNDS_FIXTURE ?? 'rounds-session.json'}`, import.meta.url),
)

/** 读轮次夹具；读不到就明确失败，不静默空跑（否则验收会误判成"宿主不渲染导航"）。 */
function loadRounds() {
  let text
  try {
    text = readFileSync(ROUNDS_PATH, 'utf8')
  } catch (error) {
    throw new Error(`[compat-panel] 无法读取轮次夹具 ${ROUNDS_PATH}：${error.message}`)
  }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    throw new Error(`[compat-panel] 轮次夹具不是合法 JSON：${error.message}`)
  }
  /*
   * 两种夹具形态：
   *   · `{ rounds: [...] }`——gate:host 用的那份（rounds-session.json）；
   *   · `{ groups: { ui: [...], web: [...] }, rounds: [...] }`——README 截图用的，
   *     按工作区挑话题（readme-screenshots.json）。
   * 校验只针对确实存在的数组，两种形态都必须过同一套字段检查。
   */
  const lists = Array.isArray(parsed.rounds)
    ? [parsed.rounds]
    : Object.values(parsed.groups ?? {}).filter(Array.isArray)
  if (lists.length === 0 || lists.every(list => list.length === 0)) {
    throw new Error('[compat-panel] 轮次夹具既没有非空 rounds，也没有非空 groups')
  }
  for (const list of lists) for (const [index, round] of list.entries()) {
    if (typeof round?.user !== 'string' || round.user === '') {
      throw new Error(`[compat-panel] rounds[${index}] 缺少 user 文案`)
    }
    // assistant 文案当前只校验不 append：宿主对静态 append 的 assistant/message
    // 会让 session-move 与 Session 日志导出失败（2026-12-06 实测，见 KNOWN-ISSUES）。
    // 保留校验是为了夹具内容完整；等 4.3/4.4 确认宿主要求后再启用 append。
    if (typeof round?.assistant !== 'string' || round.assistant === '') {
      throw new Error(`[compat-panel] rounds[${index}] 缺少 assistant 文案`)
    }
  }
  /*
   * 兼容两种形态：老的 `{ rounds: [...] }` 与截图用的 `{ groups: { ui: [...] }, rounds: [...] }`。
   *
   * 判据必须只看 groups 在不在，不能要求「有 groups 就必须没有 rounds」——
   * 截图夹具两个键都有（groups 是分工作区的话题，rounds 是兜底）。
   * 2026-12-11 踩过：写成 `groups !== undefined && rounds === undefined`，
   * 于是永远走 return parsed.rounds，groups 一次都没被用过，侧栏十几条标题全一样。
   */
  if (parsed.groups !== undefined) return parsed
  return parsed.rounds
}

/** 从 cwd 里取工作区分组名（<root>/<group>/visual 的中间那段）。 */
function groupOf(cwd) {
  const parts = (cwd ?? '').replaceAll('\\', '/').split('/').filter(Boolean)
  const visualAt = parts.lastIndexOf('visual')
  return visualAt > 0 ? parts[visualAt - 1] : undefined
}

/** 按分组取轮次；取不到就用 fallback（保证不会因为夹具缺组而静默空跑）。 */
function roundsFor(cwd) {
  const loaded = loadRounds()
  if (Array.isArray(loaded)) return loaded
  const group = groupOf(cwd)
  const picked = group === undefined ? undefined : loaded.groups?.[group]
  const rounds = picked ?? loaded.rounds
  if (!Array.isArray(rounds) || rounds.length === 0) {
    throw new Error(`[compat-panel] 夹具里没有可用的轮次（group=${group}）`)
  }
  return rounds
}

/** 把一轮写成静态事件；seq 由 session.append 自己递增，不手写。 */
function appendRound(session, round, turn) {
  session.append('turn/start', { turn })
  session.append('user/message', {
    id: `round-${turn}-user`,
    role: 'user',
    content: [{ type: 'text', text: round.user }],
    source: { kind: 'user' },
  }, { surfaceOp: 'append' })
  session.append('turn/end', { turn, reason: { kind: 'completed' } })
}

/** opt-in 判定：DCU_SEED_ROUNDS=1 时用确定性四轮替换原来的三条视觉轮次。 */
function roundsOptIn() {
  return process.env.DCU_SEED_ROUNDS === '1'
}

/** 播种范围：只有 /visual 工作区的会话；未 opt-in 时与旧行为完全一致。 */
function shouldSeed(cwd) {
  return (cwd ?? '').replaceAll('\\', '/').endsWith('/visual')
}

export function apply(ctx) {
  ctx.on('session/created', session => {
    if (!shouldSeed(session.header.cwd)) return
    /*
     * 2026-12-16（DSH 0.3.0-rc.2）：SessionStore.announce() 在派发 session/created 期间
     * 把 announcement 置为 dispatching；回调里同步 append 会抛
     * "session ... cannot append before session/created completes"。
     * 推迟到微任务：announce 在当前同步栈结束时已把 announcement 置为 complete。
     */
    queueMicrotask(() => {
      try {
        seed(session)
      } catch (error) {
        ctx.logger?.warn?.(`[compat-panel] 播种失败：${String(error)}`)
      }
    })
  })
}

function seed(session) {
    if (!roundsOptIn()) {
      for (let turn = 1; turn <= 3; turn++) {
        session.append('turn/start', { turn })
        session.append('user/message', { id: `visual-${turn}`, role: 'user', content: [{ type: 'text', text: `视觉回归第 ${turn} 轮\n` + '这是一条用于检查原版消息布局的长消息。'.repeat(80) }], source: { kind: 'user' } }, { surfaceOp: 'append' })
        session.append('turn/end', { turn, reason: { kind: 'completed' } })
      }
      return
    }

    // 诊断期：把取到的分组写进首条文案，从侧栏标题就能看出 groupOf 是否生效。
    const debugCwd = process.env.DCU_SHOTS_DEBUG_CWD === '1'
    const rounds = debugCwd
      ? [{ id: 'dbg', user: `[cwd] ${session.header.cwd}`, assistant: 'dbg' }]
      : roundsFor(session.header.cwd)
    /*
     * turn 必须是**数字**：宿主的 turn/start 事件 schema 要求 number，
     * 传字符串会让会话历史投影失败，界面报「历史加载失败 … expected number,
     * received string」（2026-12-11 踩过，图里整片红字）。
     * 分组信息不进 turn，只影响选哪一组文案。
     */
    for (const [index, round] of rounds.entries()) appendRound(session, round, index + 1)
}
