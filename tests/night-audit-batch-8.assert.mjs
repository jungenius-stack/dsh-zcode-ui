/**
 * 夜审第 8 批回归断言：zcode-theme.ts 的 ZCode 视觉规范落点。
 *
 * 2026-12-02：移除绝对行号依赖。先用 TypeScript AST 取出
 * ZCODE_THEME_STYLE 模板串，再按 CSS 选择器与声明名定位取值。
 * 注释增删、空行移动不再导致假失败；真实声明漂移仍然会红。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const file = resolve(root, 'src/client/zcode-theme.ts')
const source = readFileSync(file, 'utf8')
const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)

let css = ''
const visit = node => {
  if (ts.isVariableDeclaration(node) && node.name.getText(sourceFile) === 'ZCODE_THEME_STYLE') {
    const init = node.initializer
    if (ts.isNoSubstitutionTemplateLiteral(init)) css = init.text
    else if (ts.isTemplateExpression(init)) {
      css = init.head.text + init.templateSpans.map(span => span.expression.getText(sourceFile) + span.literal.text).join('')
    }
  }
  ts.forEachChild(node, visit)
}
visit(sourceFile)
assert.ok(css.length > 0, '必须能用 AST 取出 ZCODE_THEME_STYLE')

const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => ({
  selector: match[1].trim(),
  body: match[2],
}))
const hasSelector = (rule, selector) => rule.selector.split(',').map(item => item.trim()).includes(selector)
const declaration = (selector, property) => {
  for (const rule of rules) {
    if (!hasSelector(rule, selector)) continue
    for (const entry of rule.body.split(';')) {
      const index = entry.indexOf(':')
      if (index < 0) continue
      if (entry.slice(0, index).trim() === property) return entry.slice(index + 1).trim()
    }
  }
  return undefined
}
const expect = (selector, property, value, message) => assert.equal(declaration(selector, property), value, message)

const light = '.dcu-root'
const dark = '.theme-zai-dark .dcu-root'

// 1. 主色双主题。
expect(':root', '--dcu-primary', '#000000', '主色浅色档漂移：ZCode zai-light primary=#000')
expect(':root', '--dcu-primary-foreground', '#ffffff', '主色浅色前景必须为 #fff')
expect('.theme-zai-dark', '--dcu-primary', '#ffffff', '主色暗色档必须反转为 #fff')
expect('.theme-zai-dark', '--dcu-primary-foreground', '#000000', '主色暗色前景必须为 #000')

// 2. 动效时长五档。
expect(':root', '--dcu-motion-feedback-duration', '150ms', '反馈档时长必须 150ms')
expect(':root', '--dcu-motion-move-duration', '200ms', '移动档时长必须 200ms')
expect(':root', '--dcu-motion-collapse-duration', '300ms', '折叠档时长必须 300ms')
expect(':root', '--dcu-motion-enter-duration', '150ms', '进入档时长必须 150ms')
expect(':root', '--dcu-motion-exit-duration', '150ms', '退出档时长必须 150ms')

// 3. spinner 基元。
assert.ok(css.includes('.dcu-spin{animation:dcu-spin 1s linear infinite}'), 'spinner 参数漂移：必须 1s linear infinite')
assert.ok(css.includes('@keyframes dcu-spin{to{transform:rotate(360deg)}}'), 'spinner keyframes 漂移')

// 4. 行 hover / 选中底。
expect(light, '--dcu-sidebar-hover', 'rgba(13,13,13,.05)', '浅色 hover 漂移')
expect(light, '--dcu-sidebar-selected', 'rgba(13,13,13,.05)', '浅色 selected 漂移')
expect(dark, '--dcu-sidebar-hover', 'rgba(255,255,255,.05)', '暗色 hover 漂移')
expect(dark, '--dcu-sidebar-selected', 'rgba(255,255,255,.1)', '暗色 selected 漂移')

// 5. 侧栏边线。
expect(light, '--dcu-sidebar-border', 'rgba(13,13,13,.1)', '浅色侧栏边线漂移')
expect(dark, '--dcu-sidebar-border', 'rgba(255,255,255,.1)', '暗色侧栏边线漂移')

// 6. surface 叠加。
expect(light, '--dcu-surface', 'rgba(13,13,13,.03)', '浅色 surface 漂移')
expect(dark, '--dcu-surface', 'rgba(255,255,255,.05)', '暗色 surface 漂移')

// 7. 状态填充档。
expect(':root', '--dcu-state-error-fill', '#e03131', '浅色错误填充漂移')
assert.ok(css.includes('#e03131 / #1e8a3e / #e07b00'), 'Zai 三浅值记录丢失')
expect('.theme-zai-dark', '--dcu-state-success-text', '#46bf72', '暗色 success 文字漂移')
expect('.theme-zai-dark', '--dcu-state-error-text', '#ff5c5c', '暗色 error 文字漂移')
expect('.theme-zai-dark', '--dcu-state-warn-text', '#ff8a30', '暗色 warning 文字漂移')
expect('.theme-zai-dark', '--dcu-state-error-fill', '#ff5c5c', '暗色错误填充漂移')
assert.doesNotMatch(css, /--dcu-state-(success|warn)-fill/, '新增 success/warn-fill 需先过夜审')

// 8. 浮层底色。
expect(':root', '--dcu-tip-bg', '#f0f0f0', '浅色浮层底漂移')
expect('.theme-zai-dark', '--dcu-tip-bg', '#2b2b2b', '暗色浮层底漂移')

// 9. 设置页导航项。
expect(light, '--dcu-settings-nav-size', '16px', '设置页导航字号漂移')
// 6.6：--dcu-settings-nav-radius 已删除。它自始至终没有 var() 消费者，
// 设置页导航项的圆角实走 --dsw-radius-lg；锁一个死令牌只会让「令牌都有消费者」失真。

// 10. 文档隐藏全停。
assert.ok(
  css.includes('html[data-document-hidden] *,html[data-document-hidden] *::before,html[data-document-hidden] *::after{transition:none!important;animation:none!important}'),
  '文档隐藏全停规则漂移',
)
assert.ok(css.includes('移植自 ZCode styles.css:84-92 的 html[data-document-hidden]'), '移植出处注释丢失')

console.log('night-audit-batch-8: 26 条断言全部通过（AST + 语义选择器，不依赖行号）')
