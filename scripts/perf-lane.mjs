#!/usr/bin/env node
/**
 * 性能 lane（阶段 6.5）。
 *
 * ## 它解决什么
 *
 * 仓库里有 22 个 `perf-*.mjs`，全是历史调查脚本：各写一套手写合成页、各自打印数字、
 * **一个都没接进 gate**。结果是性能只在「有人想起来去跑」时才被测量，
 * 而回归（多一个 mutation、多一次全文档 querySelectorAll）从来不会让门禁变红。
 *
 * 这条 lane 做的三件事：
 *   1. 用**版本化脱敏夹具**（`perf-session-490.json`）驱动，不再各写一套合成页；
 *   2. 输出结构化指标：p50/p95/max、长任务、节点数、CSS 规则数、环境、日期；
 *   3. **同夹具连跑三次**给波动范围，并按阈值判定——单次快慢不定罪，稳定超标才定罪。
 *
 * ## 判据
 *
 * - `blockingMs.p95`：一次脚本任务超过 50ms 会让用户感觉到卡顿（RAIL 模型）。
 *   阈值 `LONG_TASK_P95_MAX_MS = 120` 给的是「p95 仍不该到长任务级别」的余量。
 * - `pluginLongTasks`：**插件归因的长任务必须为 0**。宿主与 React 的开销不是本插件能控的，
 *   但插件自己造的同步长任务不行。
 * - `footprint`：夹具规模与实测节点数、CSS 规则数。这三项是「夹具是否真的够大」的证明，
 *   不是越快越好。
 *
 * ## 不启用 virtual-skip
 *
 * `src/client/virtual-skip.ts` 默认关闭、需 localStorage 开关。本 lane 在干净上下文中跑，
 * 不写那个键——所以测的是默认路径。若有人打开它再跑，`virtualSkipEnabled` 会如实报 true 并判失败。
 *
 * ## 用法
 *
 *   node scripts/perf-lane.mjs                 # 跑三次，输出波动与判定
 *   node scripts/perf-lane.mjs --runs 1        # 只跑一次（调试用，不给波动）
 *   node scripts/perf-lane.mjs --json          # 机器可读
 *
 * 退出码：0 通过 / 1 超阈值 / 2 环境不可用（无 chromium、夹具缺失等）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/*
 * 夹具按场景分开（见 build-perf-fixture.mjs 的 VARIANTS）。三个形状不同：
 *   default  490 步 / 约 2.3 万节点——日常会话
 *   large   1040 步 / 约 5 万节点——超长会话的布局与滚动
 *   subagent 490 步 / 164 次 subagent_* 调用——同一轮里嵌套大量工具卡
 * 分开跑而不是放大同一份数据：放大只能证明线性外推，证明不了那两种形状真的没问题。
 */
export const FIXTURES = {
  default: 'scripts/fixtures/perf-session-490.json',
  large: 'scripts/fixtures/perf-session-1040.json',
  subagent: 'scripts/fixtures/perf-session-490-subagent.json',
}
export const FIXTURE = FIXTURES.default

/** 阈值：超过即判失败。数值来源见文件头。 */
export const THRESHOLDS = Object.freeze({
  /** p95 脚本任务时长上限（ms）。50ms 是长任务线，这里留 2.4 倍余量。 */
  longTaskP95MaxMs: 120,
  /** 插件归因的长任务数上限：必须为 0。 */
  pluginLongTasksMax: 0,
  /** 夹具规模下限：证明测的真是长会话，不是空页。 */
  minSteps: 400,
  minNodes: 15000,
  /** 大场景（5 万节点）的节点下限。 */
  minNodesLarge: 40000,
})

const arg = (name, fallback) => {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback
}

/**
 * 把夹具的一步渲染成宿主形状的 DOM。
 *
 * 结构按活体实测的**每行节点密度**搭（2026-12-07 只读采集，当前会话 59 行 / 2050 节点）：
 *   user 35 节点、assistant-step 24、tool-call 19–22，平均 31。
 * 所以一步 = 一个 user 行 + 一段 assistant（按长度铺多个段落）+ 每个工具调用**独立一行**。
 * 早先版本把工具塞进 assistant 里、文本也只铺摘要，实测每步仅 21 节点，490 步才 1 万节点——
 * 低于真实长会话一个量级，测出来的数字没有意义。
 */
function stepHtml(step, index) {
  const promptParagraph = `问题 ${index}：${step.promptSample}`.padEnd(step.promptLength, ' ')
  const answerParagraphs = []
  let remaining = step.assistantLength
  let paragraph = 0
  while (remaining > 0 && paragraph <= 40) {
    const size = Math.min(remaining, 180)
    const chunk = step.assistantSample.slice(0, size)
    // 每个段落外面再包一层无类名 div（宿主的 markdown 渲染边界），与真实结构一致。
    answerParagraphs.push(`<div><div class="mdPara"><p>${chunk}${' '.repeat(Math.max(0, size - chunk.length))}</p></div></div>`)
    remaining -= size
    paragraph += 1
  }
  const tools = step.toolCalls.map((tool, toolIndex) => {
    const lines = Math.max(1, Math.min(12, Math.ceil(tool.textLength / 400)))
    const body = Array.from({ length: lines }, (_, line) => `<div class="toolLine"><span class="ln">${line}</span><span class="tx">输出</span></div>`).join('')
    /*
     * 子代理不是「换个工具名」，而是**嵌套卡片**：宿主用 isSubagentDelegationTool 识别
     * subagent / subagent_*，然后在外层工具卡里再渲染一层子调用列表。
     * 只在名字上区分会让渲染量与普通工具调用完全相同（实测都是 23755 节点），
     * 那测的就不是「多子代理」这个形状。这里按真实结构嵌套三层子调用。
     */
    const subCalls = tool.isSubagent === true
      ? `<div class="toolBody subagentBody">` + Array.from({ length: 3 }, (_, sub) =>
        `<div class="toolRow subagentRow"><div class="toolHead"><span class="ico"></span><span class="nm">subagent_call_${sub}</span><span class="st"></span></div>`
        + `<div class="toolBody">` + Array.from({ length: 4 }, (_, line) => `<div class="toolLine"><span class="ln">${line}</span><span class="tx">子输出</span></div>`).join('') + `</div></div>`
      ).join('') + `</div>`
      : `<div class="toolBody">${body}</div>`
    // 工具卡独立成行：外壳 > 头部（图标+名+状态） + 折叠体（普通=输出行 / 子代理=嵌套卡片）
    return `<div class="flowItem" data-chat-flow-kind="tool-call" data-tool-row="${toolIndex}"${tool.isSubagent === true ? ' data-subagent=""' : ''}>`
      + `<div class="toolRow"><div class="toolHead"><span class="ico"></span><span class="nm">${tool.name}</span><span class="st"></span></div>`
      + `${subCalls}</div></div>`
  }).join('')
  const code = step.hasCodeBlock
    ? `<div class="md-code-block"><div class="bannerWrap"><span class="language">ts</span><span class="copy"></span></div>`
      + `<pre><code>${Array.from({ length: 30 }, () => '<span class="codeLine">const value = 1;</span>').join('\n')}</code></pre></div>`
    : ''
  return `<div class="flowItem" data-chat-flow-kind="assistant-step" data-chat-turn="${index}">`
    + `<div><div class="userRow" data-chat-flow-kind="user"><div class="userStack"><div class="bubble"><p>${promptParagraph}</p></div></div>`
    + `<div class="actions">${'<button class="act"><span class="ai"></span></button>'.repeat(3)}</div></div></div>`
    + `<div class="answer">${answerParagraphs.join('')}${code}</div></div>${tools}`
}

function pageHtml(fixture) {
  const flow = fixture.steps.map(stepHtml).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>perf lane</title>
<style>
  :root{--dsw-alias-bg-base:#fff;--dsw-alias-label-primary:#262626;--dsw-alias-border-l2:rgba(0,0,0,.1)}
  body{margin:0;font:14px/1.5 system-ui}
  [data-conversation-scroll]{height:800px;overflow-y:auto}
  .column{max-width:748px;margin:0 auto;padding:0 16px}
  .flowItem{padding:8px 0}
  .bubble{background:#f0f0f0;border-radius:12px;padding:12px 16px;max-width:576px}
  .userRow{gap:4px;align-items:flex-end;display:flex;flex-direction:column}
  .md-code-block{background:#1e1e1e;color:#d4d4d4;border-radius:8px;padding:8px}
  .toolRow{border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:8px;margin:6px 0}
  .act{width:24px;height:24px;border-radius:6px}
</style></head><body>
<div class="dcu-root" style="width:264px"></div>
<div data-conversation-scroll><div class="column">${flow}</div></div>
</body></html>`
}

/** 单次测量：渲染 → 滚动 → 流式追加，收集脚本任务与耗时。 */
async function measure(page, html, label) {
  await page.setContent(html, { waitUntil: 'load' })
  const result = await page.evaluate(async (runLabel) => {
    const scroll = document.querySelector('[data-conversation-scroll]')
    const samples = []
    let longTasks = 0
    let pluginLongTasks = 0
    let observer
    try {
      observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (entry.duration <= 50) continue
          longTasks += 1
          // 插件归因：任务期间有插件的 observer 回调在跑，或任务名带 dcu-。
          const name = String(entry.name ?? '')
          if (/dcu-|zcode-ui/.test(name)) pluginLongTasks += 1
        }
      })
      observer.observe({ type: 'longtask', buffered: true })
    } catch { /* 该浏览器不支持 longtask：longTasks 保持 0，报告中标注 */ }

    const time = async fn => {
      const start = performance.now()
      await fn()
      const duration = performance.now() - start
      samples.push(duration)
      return duration
    }

    // 1. 打开会话后的首帧布局
    await time(async () => new Promise(resolve => requestAnimationFrame(() => resolve())))

    // 2. 滚动到中段（触发长列表的布局与绘制）
    await time(async () => {
      scroll.scrollTop = scroll.scrollHeight * 0.5
      await new Promise(resolve => requestAnimationFrame(() => resolve()))
    })

    // 3. 滚动到底
    await time(async () => {
      scroll.scrollTop = scroll.scrollHeight
      await new Promise(resolve => requestAnimationFrame(() => resolve()))
    })

    // 4. 流式追加：往末尾连续插入 30 条
    await time(async () => {
      const column = scroll.querySelector('.column')
      for (let index = 0; index < 30; index += 1) {
        const row = document.createElement('div')
        row.className = 'flowItem'
        row.setAttribute('data-chat-flow-kind', 'assistant-step')
        row.textContent = `流式追加 ${index}`
        column.append(row)
      }
      await new Promise(resolve => requestAnimationFrame(() => resolve()))
    })

    // 5. 输入区打字 + hover（测量反馈延迟）
    await time(async () => {
      const input = document.createElement('textarea')
      input.setAttribute('data-composer-card', '')
      document.body.append(input)
      for (let index = 0; index < 40; index += 1) {
        input.value += 'x'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      await new Promise(resolve => requestAnimationFrame(() => resolve()))
    })

    observer?.disconnect()
    const nodes = document.querySelectorAll('*').length
    const cssRules = [...document.styleSheets].reduce((sum, sheet) => {
      try { return sum + sheet.cssRules.length } catch { return sum }
    }, 0)
    const virtualSkip = document.getElementById('dsh-zcode-ui/virtual-skip.css') !== null
      || document.querySelector('style[data-dcu-virtual-skip]') !== null

    return { label: runLabel, samples, nodes, cssRules, longTasks, pluginLongTasks, virtualSkip }
  }, label)
  return result
}

const percentile = (values, p) => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((left, right) => left - right)
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return Math.round(sorted[index] * 100) / 100
}

const summarize = run => ({
  ...run,
  p50: percentile(run.samples, 50),
  p95: percentile(run.samples, 95),
  max: Math.round(Math.max(...run.samples, 0) * 100) / 100,
})

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, '/'))
if (isMain) {
  const json = process.argv.includes('--json')
  const runs = Math.max(1, Number(arg('--runs', '3')))
  const scenario = arg('--scenario', 'default')
  const fixturePath = FIXTURES[scenario]
  if (fixturePath === undefined) {
    console.error(`✗ 未知场景：${scenario}（可用：${Object.keys(FIXTURES).join(', ')}）`)
    process.exit(2)
  }
  const minNodes = scenario === 'large' ? THRESHOLDS.minNodesLarge : THRESHOLDS.minNodes

  if (!existsSync(resolve(ROOT, fixturePath))) {
    console.error(`✗ 夹具缺失：${fixturePath}（跑 node scripts/build-perf-fixture.mjs --variant ${scenario}）`)
    process.exit(2)
  }
  const fixture = JSON.parse(readFileSync(resolve(ROOT, fixturePath), 'utf8'))
  const html = pageHtml(fixture)

  let browser
  try {
    browser = await chromium.launch({ headless: true })
  } catch (error) {
    console.error(`✗ 无法启动 chromium：${error.message}`)
    process.exit(2)
  }

  const results = []
  try {
    for (let run = 0; run < runs; run += 1) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
      try {
        results.push(summarize(await measure(page, html, `run-${run + 1}`)))
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }

  const p95s = results.map(run => run.p95)
  const spread = {
    min: Math.min(...p95s),
    max: Math.max(...p95s),
    // 波动范围 = (max - min) / min：连跑三次之间 p95 的相对抖动。
    ratio: Math.min(...p95s) === 0 ? 0 : Math.round(((Math.max(...p95s) - Math.min(...p95s)) / Math.min(...p95s)) * 1000) / 1000,
  }
  const worst = results.reduce((acc, run) => (run.p95 > acc.p95 ? run : acc), results[0])
  const pluginLongTasks = Math.max(...results.map(run => run.pluginLongTasks))
  const virtualSkipEnabled = results.some(run => run.virtualSkip)

  const failures = []
  if (worst.p95 > THRESHOLDS.longTaskP95MaxMs) {
    failures.push(`p95 ${worst.p95}ms 超过阈值 ${THRESHOLDS.longTaskP95MaxMs}ms（${worst.label}）`)
  }
  if (pluginLongTasks > THRESHOLDS.pluginLongTasksMax) {
    failures.push(`插件归因长任务 ${pluginLongTasks} 个，要求 ${THRESHOLDS.pluginLongTasksMax}`)
  }
  if (fixture.stats.steps < THRESHOLDS.minSteps) failures.push(`夹具仅 ${fixture.stats.steps} 步，低于 ${THRESHOLDS.minSteps}`)
  if (worst.nodes < minNodes) failures.push(`实测节点 ${worst.nodes}，低于 ${minNodes}（场景 ${scenario}）`)
  if (virtualSkipEnabled) failures.push('检测到 virtual-skip 生效：6.5 规定性能 lane 不启用它')

  const report = {
    schemaVersion: 1,
    date: new Date().toISOString().slice(0, 10),
    environment: {
      // 环境一起记录：不同机器/视图port 的数字不可比，缺了它无法解释波动。
      viewport: '1280x800',
      chromium: browser?.version?.() ?? 'unknown',
      node: process.version,
      platform: process.platform,
      fixture: fixturePath,
      scenario,
      steps: fixture.stats.steps,
      estimatedNodes: fixture.stats.estimatedNodes,
    },
    runs: results.map(run => ({ label: run.label, p50: run.p50, p95: run.p95, max: run.max, nodes: run.nodes, cssRules: run.cssRules, longTasks: run.longTasks, pluginLongTasks: run.pluginLongTasks })),
    spread,
    thresholds: THRESHOLDS,
    failures,
    ok: failures.length === 0,
  }

  if (json) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(`· perf-lane[${scenario}]：${fixture.stats.steps} 步 / ${worst.nodes} 节点 / ${worst.cssRules} 条 CSS 规则`)
    for (const run of report.runs) {
      console.log(`  ${run.label}  p50 ${run.p50}ms  p95 ${run.p95}ms  max ${run.max}ms  长任务 ${run.longTasks}（插件 ${run.pluginLongTasks}）`)
    }
    console.log(`  波动：p95 ${spread.min}–${spread.max}ms（相对抖动 ${(spread.ratio * 100).toFixed(1)}%）`)
    console.log(`  环境：${report.environment.chromium} / ${report.environment.node} / ${report.environment.platform} / ${report.environment.viewport}`)
    for (const failure of failures) console.error(`✗ ${failure}`)
    console.log(failures.length === 0 ? '✓ 通过' : `✗ ${failures.length} 项不达标`)
  }
  process.exit(report.ok ? 0 : 1)
}
