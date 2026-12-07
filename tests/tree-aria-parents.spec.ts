/**
 * tree 的 ARIA 结构契约（阶段 6.6）。
 *
 * ## 这个文件经历过三轮错误诊断，记录如下以免重犯
 *
 * 症状：axe 在活体报 `aria-required-parent` 29 个节点 + `aria-required-children` 1 个节点。
 *
 * 错误诊断 1：以为 `role="presentation"` 会「夹断」祖先链，于是把无 role 的包裹层改成 group。
 *   错。axe 的 `getMissingContext` 用 `get_role(vNode, { noPresentational: true })` 读角色，
 *   **会穿透** presentation 与无名元素继续往上找。
 *
 * 错误诊断 2：以为判据该看「直接子级」还是「子树」。
 *   错。两者都不是原因——用 `tests/scratch/probe-axe2.mjs` 的最小实验才定位到真因：
 *
 *   **`role="presentation"` 一旦带了 `aria-label` 就不再被忽略。**
 *   按 ARIA 规范，presentation/none 只在元素「没有可访问名称」时生效；
 *   元素获得名称后重新拥有语义，归属链就断在它这里。
 *
 * 真实结构里 `<section class="dcu-wb-section" role="presentation" aria-label="置顶">`
 * 正是这种形态。修法：把它改成 `role="group"`（label 因此有了真实语义归属）。
 *
 * ## 本文件守什么
 *
 * 不手写「直接父级必须是 tree/group」这种规则——那条已被证伪。
 * 直接用 axe 的真实规则跑插件自己的 DOM：**axe 报 0 条才算过**。
 * 这样规矩跟着 axe 的定义走，而不是跟着我的推理走。
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { afterAll, expect, test } from 'vitest'
import { installTreeKeyboard } from '../src/client/tree-keyboard.ts'

const require_ = createRequire(import.meta.url)
const { JSDOM } = require_('jsdom') as { JSDOM: typeof import('jsdom').JSDOM }
const axeSource = readFileSync(require_.resolve('axe-core/axe.min.js'), 'utf8')

/**
 * 结构照活体采集复刻（2026-12-07，DSH 0.2.1-rc.2）：
 *   tree > section[group] > section-head > treeitem（分区）
 *        section > section-body[group] > collections > collection > treeitem（分组）
 *        collection-body[group] > ungrouped > project[treeitem] > project-body[group] > session[treeitem]
 * 中间那些没有 role 的 div 是纯布局层。section 是 group（带 aria-label）。
 */
const LIVE_SHAPE = `<!doctype html><html><body>
<div class="dcu-wb-tree" role="tree">
  <section class="dcu-wb-section" role="group" aria-label="置顶">
    <div class="dcu-wb-section-head">
      <button type="button" role="treeitem" class="dcu-wb-section-label" aria-expanded="false">置顶</button>
    </div>
    <div class="dcu-wb-section-body" role="group" data-open="true">
      <div class="dcu-wb-collections">
        <div class="dcu-wb-collection">
          <div class="dcu-wb-collection-head" role="treeitem" aria-expanded="true">分组</div>
          <div class="dcu-wb-collection-body" role="group" data-open="true">
            <div class="dcu-wb-ungrouped">
              <div class="dcu-wb-project" role="treeitem" aria-expanded="true">项目</div>
              <div class="dcu-wb-project-body" role="group" data-open="true">
                <div class="dcu-wb-session" role="treeitem" tabindex="-1">会话</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</div>
</body></html>`

const browser = await chromium.launch({ headless: true })
afterAll(async () => { await browser.close() })

/** 在真实浏览器里跑 axe，返回 ARIA 父子两条规则的违规。 */
async function axeAriaViolations(html: string): Promise<{ id: string, targets: string[] }[]> {
  const page = await browser.newPage()
  try {
    await page.setContent(html)
    await page.addScriptTag({ content: axeSource })
    return await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run: (context: Element, options: unknown) => Promise<{ violations: Array<{ id: string, nodes: Array<{ target: unknown }> }> }> } }).axe
      const result = await axe.run(document.body, {
        runOnly: { type: 'rule', values: ['aria-required-parent', 'aria-required-children'] },
      })
      return result.violations.map(violation => ({
        id: violation.id,
        targets: violation.nodes.map(node => String(node.target)),
      }))
    })
  } finally {
    await page.close()
  }
}

test('活体结构经 tree-keyboard 归一化后，axe 的 ARIA 父子规则 0 违规', async () => {
  const dom = new JSDOM(LIVE_SHAPE, { pretendToBeVisual: true })
  const { window } = dom
  const saved = { window: globalThis.window, document: globalThis.document, MutationObserver: globalThis.MutationObserver }
  Object.assign(globalThis, { window, document: window.document, MutationObserver: window.MutationObserver })
  let normalized = ''
  try {
    const root = window.document.querySelector<HTMLElement>('.dcu-wb-tree')!
    const dispose = installTreeKeyboard(root)
    normalized = window.document.body.innerHTML
    dispose()
  } finally {
    window.close()
    Object.assign(globalThis, saved)
  }

  const violations = await axeAriaViolations(`<!doctype html><html><body>${normalized}</body></html>`)
  expect(violations, `axe 违规：${JSON.stringify(violations)}`).toEqual([])
})

/*
 * 阳性对照：没有它，上面那条「0 违规」在 axe 根本没跑起来、或规则被跳过时也会绿——
 * 那正是 §72 记过的「假绿」形态（断言在功能完全不生效时依然通过）。
 */
test('对照：把 section 退回 presentation（带 aria-label）必然让 axe 报错', async () => {
  const broken = LIVE_SHAPE.replace('class="dcu-wb-section" role="group"', 'class="dcu-wb-section" role="presentation"')
  expect(broken).not.toBe(LIVE_SHAPE)
  const violations = await axeAriaViolations(broken)
  expect(violations.length, '把 section 改回 presentation 后 axe 应当报错').toBeGreaterThan(0)
  expect(violations.map(item => item.id)).toContain('aria-required-parent')
})

test('带名称的 presentation 会断链、无名称的会被穿透——这是 ARIA 规范，不是本插件的取舍', async () => {
  // 显式钉住这条规范，避免以后有人「优化」掉 aria-label 或把它换回 presentation 又踩回去。
  const noLabel = '<div role="tree"><section role="presentation"><div role="group"><button role="treeitem">x</button></div></section></div>'
  const withLabel = '<div role="tree"><section role="presentation" aria-label="置顶"><div role="group"><button role="treeitem">x</button></div></section></div>'
  expect(await axeAriaViolations(noLabel), '无 label 的 presentation 应当被穿透').toEqual([])
  expect((await axeAriaViolations(withLabel)).length, '带 label 的 presentation 应当断链').toBeGreaterThan(0)
})
