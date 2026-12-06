#!/usr/bin/env node
/**
 * 活体规则门禁（2026-12-06，阶段 4.5-A）。
 *
 * 把已批准黄金样本对应的「ZCode 采集 ↔ DSH 采集」对比接进 gate，防止规格漂移。
 *
 * 为什么需要它：`compare-live-captures.mjs` 本身只做对比，没有门禁会跑它。
 * 4.5 之前它只能手动执行——真实差异（例如开关圆角被更高特异性规则压成 8px）
 * 可以长期存在而无人发现。
 *
 * 覆盖范围（4.5-A）：只接 `settings-title` 一条。
 *   - 该角色两侧采集都在库，且值六项全等，可以作为门禁的稳定基线；
 *   - `switch-default` 已知存在真实差异（圆角 8px vs 全圆），修复已于 5dc8ff8
 *     部署但 DSH 未重启、采集未复采，因此**暂不接入**，避免门禁长期假红。
 *     待重启 DSH 复采后再纳入。
 *
 * 判定：
 *   PASS  所有已接入角色全部 PASS
 *   FAIL  任一角色 DIFF/MISSING/UNSUPPORTED，或环境不一致
 *   N/A   采集文件缺失（干净检出或该批次未采）——按允许清单走
 *
 * 用法: node scripts/verify-live-rules.mjs [--repo <path>]
 * 退出码: 0 通过 / 1 不通过 / 2 输入不可读
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compareCaptures, readCapture } from './compare-live-captures.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 已接入门禁的活体规则。每条必须两侧采集都在库且当前为 PASS。 */
export const LIVE_RULES = [
  {
    role: 'settings-title',
    zcode: 'docs/design-language/golden/captures/4.1.2/settings-title-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/settings-title-light-1280.json',
    // 两侧采集预设的条目名不同：ZCode 叫 settings-title，DSH 叫 settings-heading。
    pageAnchor: 'zcode=settings-title dsh=settings-heading',
    note: '设置页标题；六项（fontSize/lineHeight/fontWeight/letterSpacing/color/geom.h）全等',
  },
  {
    role: 'switch-default',
    zcode: 'docs/design-language/golden/captures/4.1.2/settings-title-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/settings-title-light-1280.json',
    pageAnchor: 'zcode=settings-title dsh=settings-heading',
    // 圆角"全圆"两侧写法不同（ZCode 1.67772e+07px / DSH 999px），由
    // styleValuesEquivalent 按"半径 >= 高度一半"判等；不接受其它数值容差。
    note: '设置页开关；尺寸 32×18 / padding 1px / 背景一致，圆角按全圆语义等价',
  },
  {
    role: 'composer-input',
    zcode: 'docs/design-language/golden/captures/4.1.2/composer-default-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/composer-default-light-1280.json',
    // 两侧都在主界面（有输入框），页面身份用 body 锚点即可——两边都有 body。
    // 不用 composer-input 本身当锚点：那等于用待比对象证明自己在比对象，循环论证。
    pageAnchor: 'body',
    note: '输入框版式；fontSize/lineHeight/color/backgroundColor/padding/radius/高度 七项全等（不比宽度：容器布局不同）',
  },
  {
    role: 'user-bubble',
    zcode: 'docs/design-language/golden/captures/4.1.2/user-bubble-default-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/user-bubble-default-light-1280.json',
    // 两侧都停在有用户消息的会话视图；用 body 作页面锚点（不用气泡本身，避免循环论证）。
    pageAnchor: 'body',
    // 不比高度/宽度：都随消息内容长度变化，不属于样式规格。
    note: '用户气泡；字号/行高/颜色/背景/四向内边距/四角圆角 共 12 项全等（不比尺寸：随内容变化）',
  },
  {
    role: 'turn-navigator-item',
    zcode: 'docs/design-language/golden/captures/4.1.2/turn-navigator-default-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/turn-navigator-default-light-1280.json',
    pageAnchor: 'body',
    // 不比字号行高（刻度是空文本按钮，继承值）与刻度数量（随会话轮数变化）。
    note: '轮次刻度；颜色/背景/圆角/透明度/阴影 + 24×10 尺寸全等（不比字号行高与数量）',
  },
  {
    role: 'tool-menu-add',
    zcode: 'docs/design-language/golden/captures/4.1.2/tool-menu-default-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/tool-menu-default-light-1280.json',
    pageAnchor: 'body',
    note: '输入区图标钮；颜色/背景/圆角/透明度/阴影 + 28×28 尺寸全等',
  },
  {
    role: 'tool-menu-model',
    zcode: 'docs/design-language/golden/captures/4.1.2/tool-menu-default-light-1280.json',
    dsh: 'docs/design-language/golden/captures/dsh-0.2.1-rc.2/tool-menu-default-light-1280.json',
    pageAnchor: 'body',
    // 不比宽度（模型名长短）与字号（继承链不同）。
    note: '模型 chip；颜色/背景/圆角/透明度/阴影 + 高度 6 项全等（不比宽度与字号）',
  },
]

/**
 * 纯函数核心：便于测试注入。
 *
 * @param {object} input
 * @param {Array} input.rules 规则清单（默认 LIVE_RULES）
 * @param {(path: string) => boolean} input.exists 文件存在性判定
 * @param {(path: string) => object} input.load 采集文件读取 + 归一化
 */
export function verifyLiveRules({ rules = LIVE_RULES, exists, load, repo = ROOT }) {
  const errors = []
  const results = []
  let missing = 0

  for (const rule of rules) {
    const zcodePath = join(repo, rule.zcode)
    const dshPath = join(repo, rule.dsh)
    if (!exists(zcodePath) || !exists(dshPath)) {
      missing += 1
      results.push({
        role: rule.role,
        status: 'NOT_APPLICABLE',
        reason: `采集文件缺失（zcode=${exists(zcodePath)} dsh=${exists(dshPath)}）`,
      })
      continue
    }
    let comparison
    try {
      comparison = compareCaptures({
        zcode: load(zcodePath),
        dsh: load(dshPath),
        expectations: { pageAnchor: rule.pageAnchor, only: rule.role },
      })
    } catch (error) {
      errors.push(`${rule.role}：对比失败（${error.message}）`)
      results.push({ role: rule.role, status: 'FAIL', reason: error.message })
      continue
    }
    if (!comparison.environment.ok) {
      const detail = comparison.environment.diffs
        .map(diff => `${diff.field}: zcode=${JSON.stringify(diff.zcode)} dsh=${JSON.stringify(diff.dsh)}`)
        .join('；')
      errors.push(`${rule.role}：环境不一致（${detail}）`)
      results.push({ role: rule.role, status: 'FAIL', reason: `INVALID_ENVIRONMENT: ${detail}` })
      continue
    }
    const target = comparison.results.find(item => item.role === rule.role)
    if (target === undefined) {
      errors.push(`${rule.role}：规则未产出结果（可能因 schema 不适用被跳过）`)
      results.push({ role: rule.role, status: 'FAIL', reason: '规则未运行' })
      continue
    }
    if (target.status !== 'PASS') {
      const detail = (target.diffs ?? [])
        .map(diff => `${diff.prop}: zcode=${JSON.stringify(diff.zcode)} dsh=${JSON.stringify(diff.dsh)}`)
        .join('；')
      errors.push(`${rule.role}：${target.status}${detail === '' ? '' : `（${detail}）`}`)
      results.push({ role: rule.role, status: target.status, reason: detail || target.status })
      continue
    }
    results.push({ role: rule.role, status: 'PASS', reason: rule.note ?? 'ok' })
  }

  return {
    ok: errors.length === 0,
    errors,
    results,
    stats: { total: rules.length, passed: results.filter(r => r.status === 'PASS').length, missing },
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (isMain) {
  const args = process.argv.slice(2)
  const index = args.indexOf('--repo')
  const repo = resolve(index >= 0 ? args[index + 1] : ROOT)
  try {
    const report = verifyLiveRules({
      repo,
      exists: path => existsSync(path),
      load: path => (path.endsWith('.json') ? readCapture(path) : readCapture(path)),
    })
    const { stats } = report
    if (!report.ok) {
      console.error(`✗ live-rules：${report.errors.length} 项失败`)
      for (const error of report.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    if (stats.missing === stats.total) {
      console.log(`· live-rules：${stats.total} 条规则的采集文件均缺失（干净检出）；不适用`)
      process.exit(0)
    }
    console.log(
      `✓ live-rules：${stats.passed}/${stats.total} 条通过`
      + `（${report.results.map(r => `${r.role}:${r.status}`).join(' ')}）`,
    )
  } catch (error) {
    console.error(`✗ live-rules：输入不可读（${error.message}）`)
    process.exit(2)
  }
}
