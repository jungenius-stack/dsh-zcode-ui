#!/usr/bin/env node
/**
 * 角色级升级 diff（阶段 5.3 / 5.4）。
 *
 * 目的：ZCode 升级后回答「**哪些消费角色变了**」，而不是甩一堆 CSS 变量噪声。
 *
 * 与 `verify-asar-freshness.mjs` 的分工：
 *   - 那个脚本只做一件极端保守的事：asar SHA / styles 指纹变了就 FAIL，等人工裁决；
 *   - 本脚本做**诊断**：把变化归到角色级，并给出 added / changed / deprecated / unresolved
 *     四类，供人工决定「要不要接受新上游、哪些角色需要重采」。
 *
 * 硬边界（CHARTER §6.6 + 阶段 5 验收标准）：
 *   - **不写任何基线、不写任何批准记录**。只读批准基线 + 读 asar，输出报告。
 *   - 未消费变量的变化不得进入角色 diff（只进 unresolved 计数）。
 *   - 噪声比可复算：rawVariablesChanged / rolesChanged。
 *
 * 用法：
 *   node scripts/role-diff.mjs                    # 用默认 asar（/Applications/ZCode.app/...）
 *   node scripts/role-diff.mjs --asar <path>      # 指定 asar
 *   node scripts/role-diff.mjs --plist <path>     # 指定 Info.plist 读版本（可选）
 *   node scripts/role-diff.mjs --json             # 只输出 JSON
 * 退出码：
 *   0 = 无角色级变化（未消费变量变化不影响）
 *   1 = 有角色级变化，需人工裁决
 *   2 = 输入不可读（asar 缺失 / 基线不可用）
 *   3 = NOT_APPLICABLE（本机未装 ZCode 且未指定 --asar）
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildRoleResolution, diffJsSignals, effectiveVariables, extractJsSignals, extractThemedCssVariables, normalizeColor, resolveVariable } from './lib/role-resolution.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const DEFAULT_ASAR = '/Applications/ZCode.app/Contents/Resources/app.asar'
const STYLES_DIR = '/out/renderer/assets'

/** 最小 asar 读取：只取 styles CSS 与文件清单，不解包全部 387MB。 */
export function readAsarCss(asarPath) {
  let buf
  try {
    buf = readFileSync(asarPath)
  } catch {
    return null
  }
  let header
  let jsonLen
  let headerSize
  try {
    jsonLen = buf.readUInt32LE(12)
    headerSize = buf.readUInt32LE(4)
    header = JSON.parse(buf.slice(16, 16 + jsonLen).toString('utf8'))
  } catch {
    return null
  }
  // 与 verify-asar-freshness.mjs 保持同一口径：dataBase = 8 + headerSize。
  const dataBase = 8 + headerSize
  const files = []
  const styles = []
  const scripts = []
  const walk = (node, prefix) => {
    if (node.files) {
      for (const [name, child] of Object.entries(node.files)) walk(child, `${prefix}/${name}`)
      return
    }
    files.push({ path: prefix, size: node.size })
    if (prefix.includes(`${STYLES_DIR}/styles-`) && prefix.endsWith('.css')) {
      const off = dataBase + Number(node.offset)
      styles.push({ path: prefix, size: node.size, css: buf.slice(off, off + node.size).toString('utf8') })
    }
    // JS 驱动角色（如 uiFontSizeBase 的 clamp）在主 bundle 里，文件名同为 styles-*.js。
    // 只取这一个文件：实测 7.1MB，是 ZCode 自己的渲染逻辑；不扫 node_modules 那 2777 个。
    if (prefix.includes(`${STYLES_DIR}/styles-`) && prefix.endsWith('.js')) {
      const off = dataBase + Number(node.offset)
      scripts.push({ path: prefix, size: node.size, js: buf.slice(off, off + node.size).toString('utf8') })
    }
  }
  walk(header, '')
  return { files, styles, scripts }
}

/** 从 Info.plist 读 CFBundleShortVersionString（可选，找不到返回 null）。 */
export function readPlistVersion(plistPath) {
  try {
    const text = readFileSync(plistPath, 'utf8')
    const match = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/.exec(text)
    return match === null ? null : match[1].trim()
  } catch {
    return null
  }
}

/**
 * 从颜色表达式里取 alpha 分量。
 *
 * 覆盖实测形态：`color-mix(in oklab, <c> 70%, transparent)`、`rgba(r,g,b,a)`、
 * `#rrggbbaa`。取不到返回 null（上层记 unresolved，不猜成 1）。
 */
export function extractAlpha(expression) {
  const text = String(expression).trim()
  const mix = /color-mix\(\s*in\s+oklab\s*,[^,]+?([\d.]+)%\s*,\s*transparent\s*\)/i.exec(text)
  if (mix !== null) return Number(mix[1]) / 100
  const rgba = /rgba\(\s*[\d.]+[,\s]+[\d.]+[,\s]+[\d.]+[,\s/]+([\d.]+)\s*\)/i.exec(text)
  if (rgba !== null) return Number(rgba[1])
  const hex8 = /#[0-9a-f]{6}([0-9a-f]{2})\b/i.exec(text)
  if (hex8 !== null) return Math.round((parseInt(hex8[1], 16) / 255) * 1000) / 1000
  return null
}

/**
 * 纯函数核心：给定基线 + 当前 asar CSS，产出四类 diff。
 *
 * @returns {{ added, changed, deprecated, unresolved, stats, ok }}
 */
export function buildRoleDiff({ baseline, cssVariables, jsSignals = null }) {
  const resolution = buildRoleResolution({ baseline, cssVariables })
  const changed = []
  const deprecated = []
  const unmappedRoles = []

  for (const role of resolution.resolved) {
    if (role.mode === 'unmapped') {
      unmappedRoles.push({ roleId: role.roleId, reason: role.reason })
      continue
    }
    // 解析变量的真实值（追 var 链），再按类型归一化后比对。
    const { value: literal, missing } = resolveVariable(role.actual, cssVariables)
    const expected = role.expected

    // 形态 A：基线只记 alpha（如 { lightAlpha: 0.7 }）——该角色是"前景色 × 固定透明度"，
    // CSS 里对应 color-mix(...<pct>%, transparent)。此时比 alpha 分量，不比颜色本身。
    if (typeof expected === 'object' && expected !== null && expected.lightAlpha !== undefined) {
      const alphaInCss = extractAlpha(literal)
      const expectedAlpha = Number(expected.lightAlpha)
      if (alphaInCss === null) {
        unmappedRoles.push({ roleId: role.roleId, reason: '基线以 alpha 记，但 CSS 表达式里取不到 alpha' })
      } else if (Math.abs(alphaInCss - expectedAlpha) > 0.01) {
        changed.push({
          roleId: role.roleId,
          signal: role.signal,
          expected: `alpha=${expectedAlpha}`,
          actual: `alpha=${alphaInCss}`,
          rawExpression: role.actual,
        })
      }
      continue
    }

    if (typeof expected === 'object' && expected !== null) {
      // 形态 B：双主题颜色。优先比 light；没有 light 时退到 lightApprox / lightLive，
      // 并在 note 里标明"基线该分量是近似/活体值"，避免把口径差异当成回归。
      const expectedLight = expected.light ?? expected.lightApprox ?? expected.lightLive
      if (typeof expectedLight === 'string') {
        const expectedNorm = normalizeColor(expectedLight)
        const actualNorm = normalizeColor(literal)
        if (expectedNorm !== actualNorm) {
          changed.push({
            roleId: role.roleId,
            signal: role.signal,
            expected: expectedNorm,
            actual: actualNorm,
            rawExpression: role.actual,
            note: expected.light === undefined ? '基线该分量是近似/活体值，非精确 CSS 值' : undefined,
            missingVar: missing,
          })
        }
      } else {
        unmappedRoles.push({ roleId: role.roleId, reason: '基线 computed 无可比颜色分量（仅 alpha 以外字段）' })
      }
      continue
    }
    const expectedText = String(expected ?? '')
    const actualText = String(literal)
    if (expectedText !== actualText && normalizeColor(expectedText) !== normalizeColor(actualText)) {
      changed.push({
        roleId: role.roleId,
        signal: role.signal,
        expected: expectedText,
        actual: actualText,
        rawExpression: role.actual,
      })
    }
  }

  // added：asar CSS 里存在、但基线没有对应角色的变量。
  //
  // 关键：绝大多数 asar 自定义属性是框架原始层（--color-red-500 / --container-lg /
  // --text-xs / --blur-md / --ease-out / --spacing 等），不是语义角色。把它们算进
  // added 会把噪声比灌成几百倍（实测 441 个变量里 400+ 属此类）。
  // 因此用白名单判定：只有 --color-<语义词> 且语义词不在色板名单里，才可能是新增语义角色。
  const TAILWIND_PALETTE = new Set([
    'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky',
    'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'slate', 'gray',
    'zinc', 'neutral', 'stone', 'black', 'white',
  ])
  const isSemanticCandidate = signal => {
    const m = /^--color-([a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/.exec(signal)
    if (m === null) return false
    return !TAILWIND_PALETTE.has(m[1].split('-')[0])
  }
  const baselineSignals = new Set(
    resolution.resolved.filter(role => role.signal !== null).map(role => role.signal),
  )
  const added = resolution.unresolved
    .filter(entry => !baselineSignals.has(entry.signal) && isSemanticCandidate(entry.signal))
    .map(entry => ({ signal: entry.signal, actual: entry.actual }))
  const scaleOnlyCount = resolution.unresolved.length - added.length

  // JS 驱动的角色变化（阶段 5.1 要求"JS-only 升级也要发现"）。与 CSS 变化合并进 changed，
  // 但信号名以 js: 开头，读报告时能区分来源。
  if (jsSignals !== null) {
    for (const entry of diffJsSignals({ baseline, jsSignals })) changed.push(entry)
  }

  const rawVariablesChanged = changed.length + added.length
  const rolesChanged = changed.length
  return {
    added,
    changed,
    deprecated,
    unresolved: unmappedRoles,
    stats: {
      // 分母与口径都写明，便于复算噪声比。
      baselineRoles: resolution.stats.roles,
      rolesMappedToCss: resolution.stats.cssMapped,
      rolesUnmapped: resolution.stats.unmapped,
      cssVariablesInAsar: resolution.stats.cssVariables,
      scaleOnlyVariables: scaleOnlyCount,
      rawVariablesChanged,
      rolesChanged,
      // 噪声比 = 原始变量变化数 / 消费角色变化数。角色 0 变化时不计算（避免除零），
      // 此时若 rawVariablesChanged > 0 说明变化全部落在未消费变量上 —— 这正是我们要的"降噪"。
      noiseRatio: rolesChanged === 0 ? null : Math.round((rawVariablesChanged / rolesChanged) * 100) / 100,
    },
    ok: changed.length === 0,
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (isMain) await main()

async function main() {
  const args = process.argv.slice(2)
  const arg = (name, fallback) => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] ?? fallback : fallback
  }
  const asarPath = resolve(arg('--asar', process.env.DCU_ZCODE_ASAR ?? DEFAULT_ASAR))
  const plistPath = arg('--plist', undefined)
  const jsonOnly = args.includes('--json')

  if (!existsSync(asarPath)) {
    console.error(`NOT_APPLICABLE role-diff：未找到 asar（${asarPath}）。`)
    console.error('  本机未装 ZCode 或路径不同时，用 --asar <path> 指定；不猜、不伪装通过。')
    process.exit(3)
  }
  const asar = readAsarCss(asarPath)
  if (asar === null) {
    console.error(`FAIL role-diff：asar 不可读或 header 损坏（${asarPath}）`)
    process.exit(2)
  }
  let baseline
  try {
    // 基线路径来自批准记录（唯一真值入口），不硬编码文件名。
    const { loadApprovedFacts } = await import('./lib/approved-baseline.mjs')
    const facts = loadApprovedFacts(ROOT)
    baseline = JSON.parse(readFileSync(join(ROOT, facts.baseline), 'utf8'))
  } catch (error) {
    console.error(`FAIL role-diff：批准基线不可读（${error.message}）`)
    process.exit(2)
  }
  const mod = await import('./verify-asar-freshness.mjs')
    const approved = mod.readAsarSnapshot(asarPath)
    // 按主题层分桶收集，取 .theme-zai-light 生效值（缺失回落 :root 基底）。
    // 不能「第一个声明为准」：实测 --color-background 在 :root 是 var(--color-neutral-50)=#fafafa，
    // 在 .theme-zai-light 才是基线记录的 #f8f8f8。
    const buckets = { light: new Map(), dark: new Map(), base: new Map() }
    for (const style of asar.styles) {
      const themed = extractThemedCssVariables(style.css)
      for (const key of ['light', 'dark', 'base']) {
        for (const [name, value] of themed[key]) buckets[key].set(name, value)
      }
    }
    const vars = effectiveVariables(buckets, 'light')
    // JS 信号：合并所有 styles-*.js 的提取结果（实测只有一个文件命中）。
    let jsSignals = null
    for (const script of asar.scripts ?? []) {
      const one = extractJsSignals(script.js)
      if (Object.keys(one).length > 0) jsSignals = { ...(jsSignals ?? {}), ...one }
    }
    const diff = buildRoleDiff({ baseline, cssVariables: vars, jsSignals })
    const version = plistPath === undefined ? null : readPlistVersion(plistPath)
    const report = {
      comparedAt: new Date().toISOString(),
      asar: {
        path: asarPath,
        sha256: approved?.asarSha256 ?? null,
        approvedSha256: baseline.asarSha ?? null,
        sameAsApproved: approved?.asarSha256 === baseline.asarSha,
        plistVersion: version,
        approvedVersion: baseline.version,
      },
      stats: diff.stats,
      added: diff.added,
      changed: diff.changed,
      deprecated: diff.deprecated,
      unresolved: diff.unresolved,
    }
    if (jsonOnly) {
      console.log(JSON.stringify(report, null, 2))
    } else {
      const same = report.asar.sameAsApproved
      console.log(same
        ? '· role-diff：asar 与批准基线一致，跳过角色级比对'
        : `· role-diff：asar 与批准基线不同（批准 ${report.asar.approvedSha256?.slice(0, 12)}… / 当前 ${report.asar.sha256?.slice(0, 12)}…）`)
      console.log(`  角色 ${diff.stats.baselineRoles} / 映射到 CSS ${diff.stats.rolesMappedToCss} / 未映射 ${diff.stats.rolesUnmapped}`)
      console.log(`  asar 变量 ${diff.stats.cssVariablesInAsar} / 原始变化 ${diff.stats.rawVariablesChanged} / 角色变化 ${diff.stats.rolesChanged}`)
      console.log(`  噪声比 ${diff.stats.noiseRatio === null ? 'n/a（角色 0 变化）' : diff.stats.noiseRatio}`)
      if (diff.changed.length > 0) {
        console.log('  changed：')
        for (const c of diff.changed) console.log(`    · ${c.roleId}（${c.signal}）期望 ${c.expected} 实际 ${c.actual}`)
      }
      if (diff.added.length > 0) console.log(`  added：${diff.added.length} 个未认领变量（见 --json）`)
      if (diff.unresolved.length > 0) console.log(`  unresolved 角色：${diff.unresolved.length} 个（无 CSS 信号，见 --json）`)
    }
  process.exitCode = diff.ok ? 0 : 1
}
