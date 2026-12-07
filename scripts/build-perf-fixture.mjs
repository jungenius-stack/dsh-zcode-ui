#!/usr/bin/env node
/**
 * 从真实会话快照生成**版本化、脱敏**的性能夹具（阶段 6.5 第一条）。
 *
 * ## 为什么需要生成器而不是直接提交原始快照
 *
 * `scripts/fixtures/real-session-messages.json` 是 2113 条真实消息，含真实代码、
 * 真实路径、真实思考文本。直接拿它当性能夹具有两个问题：
 *   1. 体积（1.7MB）与隐私——里面的路径与内容属于真实工作区；
 *   2. 形状不对——它是扁平的 `{r,t,n}` 列表，而性能测试要的是「轮/步/工具调用」结构。
 *
 * 所以这里做**结构保真、内容脱敏**：保留每条消息的**长度分布**、代码块占比、工具调用密度、
 * assistant/tool 交替节奏——这些才影响渲染成本；把实际文本替换成同长度的合成串。
 *
 * 产物是确定性的（同一输入 → 同一输出，有内容哈希），可提交入库、可复跑比对。
 *
 * ## 规模
 *
 * 默认生成 490 步 / 约 2.3 万节点（对齐 phase-6.md 的 6.5 验收）。
 *
 * 用法：
 *   node scripts/build-perf-fixture.mjs                 # 生成默认规模
 *   node scripts/build-perf-fixture.mjs --steps 490     # 指定步数
 *   node scripts/build-perf-fixture.mjs --check         # 只校验已提交夹具与生成器一致
 *
 * 退出码：0 成功 / 1 --check 不一致 / 2 输入不可读。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = 'scripts/fixtures/real-session-messages.json'
export const FIXTURE_PATH = 'scripts/fixtures/perf-session-490.json'
export const FIXTURE_SCHEMA_VERSION = 1

const arg = (name, fallback) => {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback
}

/** 确定性伪随机：同一 seed 永远同一序列，夹具因此可复现。 */
function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 用同长度的合成文本替换真实内容。
 *
 * 为什么按长度而不是按词：影响渲染成本的是节点数与文本量（换行、标点、行数），
 * 不是具体词义。按长度替换能保住折行数，又彻底去掉真实内容。
 */
function synthesize(length, seedText) {
  const words = ['渲染', '布局', '节点', '会话', '文本', '结构', '滚动', '视口', '标记', '测量']
  const out = []
  let remaining = length
  let index = 0
  while (remaining > 0) {
    // 用输入哈希决定这段的形态，保证同一位置每次生成一致。
    const pick = (seedText.charCodeAt(index % seedText.length) + index) % words.length
    const word = words[pick]
    const chunk = index % 17 === 0 ? `\n${word}` : word
    out.push(chunk)
    remaining -= chunk.length
    index += 1
  }
  return out.join('').slice(0, Math.max(0, length))
}

/** 把扁平消息流折成「轮 / 步」结构：一条 user 开一轮，后续 assistant/tool 归入该轮。 */
function buildSteps(messages, steps, random, { subagentHeavy = false } = {}) {
  const assistants = messages.filter(item => item.r === 'assistant')
  const tools = messages.filter(item => item.r === 'tool')
  if (assistants.length === 0) throw new Error('快照里没有 assistant 消息，无法生成夹具')

  const result = []
  for (let step = 0; step < steps; step += 1) {
    // 用真实消息的长度分布，按步序取模轮转，避免全部取到同一批长消息。
    const assistant = assistants[(step * 7) % assistants.length]
    const assistantText = assistant.t ?? ''
    const hasCode = /```/.test(assistantText)
    // 工具调用密度：真实分布是 assistant:tool ≈ 946:1167，约每步 1–2 个。
    const toolCount = 1 + Math.floor(random() * 2)
    const stepTools = []
    for (let i = 0; i < toolCount; i += 1) {
      const tool = tools[(step * 13 + i * 3) % tools.length]
      /*
       * 子代理场景：宿主用工具名识别子代理（`isSubagentDelegationTool`：
       * name === 'subagent' 或 name.startsWith('subagent_')），不是独立的 DOM 类型。
       * 所以「多子代理」= 大量 subagent_* 工具调用，这里按场景注入。
       */
      const isSubagent = subagentHeavy && step % 3 === 0 && i === 0
      stepTools.push({
        // `n` 在快照里是数值 id，不是工具名；这里统一成合成名，避免误以为是真实工具。
        name: isSubagent ? `subagent_${(step / 3) % 8}` : `tool-${(step + i) % 12}`,
        textLength: (tool.t ?? '').length,
        ...(isSubagent ? { isSubagent: true } : {}),
      })
    }
    result.push({
      index: step,
      promptLength: 40 + Math.floor(random() * 160),
      assistantLength: Math.min(assistantText.length, 4000),
      hasCodeBlock: hasCode,
      toolCalls: stepTools,
    })
  }
  return result
}

/**
 * 估算节点数：按每类内容给经验系数，**只作规划提示**。
 *
 * 真实节点数由 `scripts/perf-lane.mjs` 渲染后实测（`document.querySelectorAll('*').length`）。
 * 这里不试图精确——把估算当结论是把「我以为」写成「实测」，正是 6.5 要避免的。
 */
function estimateNodes(steps) {
  let nodes = 0
  for (const step of steps) {
    nodes += 12 // 轮容器、标题、时间戳等固定开销
    nodes += Math.ceil(step.promptLength / 60) * 3 // 用户气泡按折行估算
    nodes += Math.ceil(step.assistantLength / 60) * 3
    if (step.hasCodeBlock) nodes += 40 // 代码卡：头部 + 行号 + 每行 <span>
    nodes += step.toolCalls.length * 18 // 工具卡折叠体
  }
  return nodes
}

export function buildFixture({ steps = 490, seed = 20261207, subagentHeavy = false } = {}) {
  const messages = JSON.parse(readFileSync(resolve(ROOT, SOURCE), 'utf8'))
  if (!Array.isArray(messages)) throw new Error(`${SOURCE} 不是数组`)
  const random = mulberry32(seed)
  const built = buildSteps(messages, steps, random, { subagentHeavy })
  const nodes = estimateNodes(built)

  // 脱敏：把长度换成合成文本，只留结构骨架用于断言。
  const sanitized = built.map(step => ({
    ...step,
    promptSample: synthesize(Math.min(step.promptLength, 200), `p${step.index}`),
    assistantSample: synthesize(Math.min(step.assistantLength, 400), `a${step.index}`),
  }))

  const body = {
    schemaVersion: FIXTURE_SCHEMA_VERSION,
    generatedBy: 'scripts/build-perf-fixture.mjs',
    note: '从 real-session-messages.json 的结构统计生成；长度分布保真、文本内容合成脱敏。'
      + ' 同一 seed 生成同一结果，可直接提交入库并复跑比对。',
    source: {
      path: SOURCE,
      messageCount: messages.length,
      // 只记哈希，不记内容：证明夹具来自哪份快照，又不把快照内容带进来。
      sha256: createHash('sha256').update(readFileSync(resolve(ROOT, SOURCE))).digest('hex'),
    },
    seed,
    scenario: subagentHeavy ? 'subagent-heavy' : 'default',
    stats: {
      steps: sanitized.length,
      estimatedNodes: nodes,
      codeBlockSteps: sanitized.filter(step => step.hasCodeBlock).length,
      toolCalls: sanitized.reduce((sum, step) => sum + step.toolCalls.length, 0),
      subagentCalls: sanitized.reduce((sum, step) => sum + step.toolCalls.filter(tool => tool.isSubagent === true).length, 0),
    },
    steps: sanitized,
  }
  return body
}

/**
 * 场景表（阶段 6.5 要求覆盖的六种运行形态里，需要独立夹具的那些）。
 *
 * 为什么分开而不是一份夹具放大：`5 万节点滚动`测的是「列表极长时的布局与滚动成本」，
 * `多子代理`测的是「同一轮里嵌套大量工具卡」。两者的 DOM 形状不同，
 * 用同一份数据放大只能证明线性外推，不能证明那两种形状真的没问题。
 */
export const VARIANTS = {
  default: { path: 'scripts/fixtures/perf-session-490.json', steps: 490, subagentHeavy: false },
  large: { path: 'scripts/fixtures/perf-session-1040.json', steps: 1040, subagentHeavy: false },
  subagent: { path: 'scripts/fixtures/perf-session-490-subagent.json', steps: 490, subagentHeavy: true },
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, '/'))
if (isMain) {
  const check = process.argv.includes('--check')
  const variantName = arg('--variant', 'default')
  const variant = VARIANTS[variantName]
  if (variant === undefined) {
    console.error(`✗ 未知 variant：${variantName}（可用：${Object.keys(VARIANTS).join(', ')}）`)
    process.exit(2)
  }
  const steps = Number(arg('--steps', String(variant.steps)))
  let fixture
  try {
    fixture = buildFixture({ steps, subagentHeavy: variant.subagentHeavy })
  } catch (error) {
    console.error(`✗ 生成失败：${error.message}`)
    process.exit(2)
  }
  const target = resolve(ROOT, variant.path)

  if (check) {
    if (!existsSync(target)) {
      console.error(`✗ 夹具不存在：${variant.path}（跑 node scripts/build-perf-fixture.mjs --variant ${variantName}）`)
      process.exit(1)
    }
    const committed = JSON.parse(readFileSync(target, 'utf8'))
    const same = JSON.stringify(committed) === JSON.stringify(fixture)
    if (!same) {
      console.error('✗ 已提交夹具与生成器输出不一致：跑 node scripts/build-perf-fixture.mjs 重建')
      console.error(`  已提交 steps=${committed.stats?.steps} / 生成 steps=${fixture.stats.steps}`)
      process.exit(1)
    }
    console.log(`✓ perf-fixture[${variantName}]：${fixture.stats.steps} 步 / ${fixture.stats.estimatedNodes} 节点估算，与生成器一致`)
    process.exit(0)
  }

  writeFileSync(target, `${JSON.stringify(fixture, null, 2)}\n`)
  const sizeKb = Math.round(Buffer.byteLength(JSON.stringify(fixture)) / 1024)
  console.log(`✓ 已生成 ${variant.path}（${sizeKb} KB，场景 ${fixture.scenario}）`)
  console.log(`  步数 ${fixture.stats.steps} / 节点估算 ${fixture.stats.estimatedNodes} / 含代码块 ${fixture.stats.codeBlockSteps} 步 / 工具调用 ${fixture.stats.toolCalls} 次 / 子代理 ${fixture.stats.subagentCalls ?? 0} 次`)
  console.log(`  源快照 sha256 ${fixture.source.sha256.slice(0, 16)}…`)
}
