/**
 * 语义基线校验（2026-12-03，阶段 1.5）。
 *
 * 把 `docs/baselines/zcode-4.2.1.json` 的校验从「脚本里一堆字面量」抽成
 * 可单测的纯函数：结构、规范化、证据引用、实现消费点四类检查。
 *
 * 证据口径（B2）：
 *   - `design-language/` 原始采集不提交；被 refs 引用的证据文件复制到
 *     `docs/baselines/evidence/2026-12-28/`，并登记 SHA-256；
 *   - refs 仍写源路径（`analysis/...`、`zcode-*.json`），解析时映射到已提交证据；
 *   - 支持 `path:line`（行号）与 `§章节` locator，拆分后再校验；
 *   - 原始目录不存在时只告警，不失败；已提交证据缺失/被改必须失败。
 *
 * 2026-12-28（4.2.1 重定）：证据目录随批准记录换到 2026-12-28；旧 2026-12-03 目录
 * 保留用于历史追溯，不再被默认校验路径引用。
 *
 * 实现口径：基线是唯一真值，实现必须消费它。校验器优先读
 * `src/client/zcode-tokens.generated.ts`，迁移前兼容读 `zcode-tokens.ts` 与 `settings-page-styles.ts`。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const EVIDENCE_DIR = 'docs/baselines/evidence/2026-12-28'
export const MANIFEST_SCHEMA_VERSION = 1
export const CATEGORIES = ['colors', 'typography', 'spacing', 'radii', 'motion', 'components']
export const REQUIRED_FIELDS = ['version', 'asarSha', 'source', 'scope', 'raw', 'computed', 'evidence', 'consumedBy']

const LIVE_TITLE_FILES = [
  'zcode-plugins-live.json',
  'zcode-settings-常规-live.json',
  'zcode-settings-外观-live.json',
]

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

/**
 * 拆分证据引用：`analysis/colors-r2.md:151 §2.1, D2`
 *   → { path: 'analysis/colors-r2.md', line: 151, locator: '§2.1, D2' }
 * `zcode-settings-常规-live.json:670 起`
 *   → { path: 'zcode-settings-常规-live.json', line: 670, locator: '起' }
 */
export function parseEvidenceRef(ref) {
  const raw = String(ref).trim()
  const first = raw.split(/\s+/)[0] ?? ''
  const match = /^(.*?):(\d+)(?:[-–](\d+))?$/.exec(first)
  const path = match ? match[1] : first
  const line = match ? Number(match[2]) : undefined
  const lineEnd = match?.[3] ? Number(match[3]) : undefined
  const locator = raw.slice(first.length).trim()
  return { raw, path, line, lineEnd, locator }
}

/** 颜色规范化：#06d → #0066dd；#rrggbbaa / rgb() / rgba() → { hex, alpha }。 */
export function normalizeColor(value) {
  if (typeof value !== 'string') return null
  const text = value.trim()

  const hexMatch = /^#([0-9a-fA-F]{3,8})$/.exec(text)
  if (hexMatch) {
    let hex = hexMatch[1].toLowerCase()
    if (hex.length === 3 || hex.length === 4) {
      hex = [...hex].map(char => char + char).join('')
    }
    if (hex.length !== 6 && hex.length !== 8) return null
    return {
      hex: `#${hex.slice(0, 6)}`,
      alpha: hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1,
    }
  }

  const rgbMatch = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/.exec(text)
  if (rgbMatch) {
    const channel = valuePart => Math.round(Number(valuePart)).toString(16).padStart(2, '0')
    const alphaPart = rgbMatch[4]
    const alpha = alphaPart === undefined
      ? 1
      : alphaPart.endsWith('%')
        ? Number(alphaPart.slice(0, -1)) / 100
        : Number(alphaPart)
    return {
      hex: `#${channel(rgbMatch[1])}${channel(rgbMatch[2])}${channel(rgbMatch[3])}`,
      alpha,
    }
  }
  return null
}

/** 长度规范化：`.25rem` → 4（默认根字号 16px）；`12px` → 12。 */
export function normalizeLengthPx(value, { rootPx = 16 } = {}) {
  if (typeof value !== 'string') return null
  const match = /(-?[\d.]+)(px|rem)/.exec(value)
  if (!match) return null
  const number = Number(match[1])
  if (!Number.isFinite(number)) return null
  return number * (match[2] === 'rem' ? rootPx : 1)
}

/** 时长规范化：`.15s` → 150；`300ms` → 300。 */
export function normalizeDurationMs(value) {
  if (typeof value !== 'string') return null
  const match = /^(-?[\d.]+)(ms|s)$/.exec(value.trim())
  if (!match) return null
  const number = Number(match[1])
  if (!Number.isFinite(number)) return null
  return number * (match[2] === 's' ? 1000 : 1)
}

/** 计算 calc(var(--dsw-font-size-base) + 10px) 这类字号令牌。 */
export function evaluateCalcPx(value, { basePx = 14 } = {}) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  const plain = /^(-?[\d.]+)px$/.exec(text)
  if (plain) return Number(plain[1])
  const calc = /^calc\(\s*var\(--dsw-font-size-base\)\s*\+\s*([\d.]+)px\s*\)$/.exec(text)
  if (calc) return basePx + Number(calc[1])
  return null
}

function themeBlock(source, name) {
  const start = source.indexOf(`export const ${name}`)
  if (start < 0) return null
  const open = source.indexOf('{', start)
  if (open < 0) return null
  let depth = 0
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    else if (source[index] === '}') {
      depth -= 1
      if (depth === 0) return source.slice(open, index + 1)
    }
  }
  return null
}

function tokenValue(block, token) {
  if (!block) return undefined
  const match = new RegExp(`'${escapeRegExp(token)}':\\s*'([^']*)'`).exec(block)
  return match?.[1]
}

function sectionNumbers(locator) {
  const out = []
  for (const match of locator.matchAll(/§\s*(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?/g)) {
    out.push(match[1])
    if (match[2]) out.push(match[2])
  }
  return [...new Set(out)]
}

function readIfExists(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : null
}

/**
 * 校验基线。返回 { ok, errors, warnings, stats }；不抛异常，便于测试注入篡改。
 *
 * @param {object} input
 * @param {string} input.root 仓库根
 * @param {object} input.baseline 基线 JSON
 * @param {object} input.manifest harvest 摘要 { version, asarSha, counts }
 * @param {object} [input.sources] 覆盖实现源码 { tokens, settingsCss }（测试用）
 * @param {string} [input.evidenceDir] 证据目录（相对 root）
 */
export function validateBaseline({ root, baseline, manifest, sources = {}, evidenceDir = EVIDENCE_DIR }) {
  const errors = []
  const warnings = []
  const stats = { roles: 0, refs: 0, evidenceFiles: 0, implementationChecks: 0 }
  const fail = message => errors.push(message)
  const warn = message => warnings.push(message)

  if (!baseline || typeof baseline !== 'object') {
    return { ok: false, errors: ['基线不是对象'], warnings, stats }
  }

  if (baseline.schemaVersion !== MANIFEST_SCHEMA_VERSION) {
    fail(`schemaVersion 必须是 ${MANIFEST_SCHEMA_VERSION}，实际 ${baseline.schemaVersion}`)
  }

  if (!manifest || typeof manifest !== 'object') {
    fail('缺少 harvest manifest（版本/asar/counts）')
  } else {
    if (baseline.version !== manifest.version) {
      fail(`基线版本 ${baseline.version} 与 manifest 版本 ${manifest.version} 不一致`)
    }
    if (baseline.asarSha !== manifest.asarSha) {
      fail('基线 asarSha 与 manifest.asar.sha256 不一致')
    }
    const expectedHarvest = `design-language/harvest/${manifest.version}-${String(manifest.asarSha).slice(0, 8)}-full`
    if (baseline.harvest !== expectedHarvest) {
      fail(`baseline.harvest 必须是 ${expectedHarvest}，实际 ${baseline.harvest}`)
    }
    if (!Number.isInteger(manifest.counts?.files) || manifest.counts.files <= 0) {
      fail('manifest.counts.files 必须是正整数')
    }
    if (!Number.isInteger(manifest.counts?.bytes) || manifest.counts.bytes <= 0) {
      fail('manifest.counts.bytes 必须是正整数')
    }
  }

  for (const category of CATEGORIES) {
    const roles = baseline.roles?.[category]
    if (!roles || typeof roles !== 'object' || Object.keys(roles).length === 0) {
      fail(`缺少角色类别 ${category}`)
      continue
    }
    for (const [name, role] of Object.entries(roles)) {
      const id = `${category}.${name}`
      stats.roles += 1
      if (!role || typeof role !== 'object') {
        fail(`${id} 不是对象`)
        continue
      }
      for (const field of REQUIRED_FIELDS) {
        if (role[field] === undefined) fail(`${id} 缺少 ${field}`)
      }
      if (role.version !== baseline.version) fail(`${id} 版本与基线不一致`)
      if (role.asarSha !== baseline.asarSha) fail(`${id} asarSha 与基线不一致`)
      if (!Array.isArray(role.source) || role.source.length === 0) fail(`${id} source 为空`)
      if (!Array.isArray(role.consumedBy) || role.consumedBy.length === 0) fail(`${id} consumedBy 为空`)
      if (!role.evidence?.status) fail(`${id} evidence.status 为空`)
      if (!Array.isArray(role.evidence?.refs) || role.evidence.refs.length === 0) fail(`${id} evidence.refs 为空`)
    }
  }

  // ── 规范化：颜色 / rem→px / alpha / duration ───────────────────────────────
  const colors = baseline.roles?.colors ?? {}
  for (const [name, role] of Object.entries(colors)) {
    for (const mode of ['light', 'dark']) {
      const raw = role.raw?.[mode]
      if (typeof raw !== 'string') continue
      const token = raw.split(' / ')[0].trim()
      const rawColor = normalizeColor(token)
      if (!rawColor) continue
      const computed = role.computed ?? {}
      const value = computed[mode]
      if (typeof value === 'string') {
        const normalized = normalizeColor(value)
        if (!normalized) {
          fail(`colors.${name}.computed.${mode} 不是可解析颜色：${value}`)
          continue
        }
        if (value.startsWith('#') && !/^#[0-9a-f]{6}$/.test(value)) {
          fail(`colors.${name}.computed.${mode} 必须是规范 6 位小写 hex：${value}`)
        }
        if (normalized.hex !== rawColor.hex) {
          fail(`colors.${name}.computed.${mode}=${value} 与 raw=${token} 规范化结果 ${rawColor.hex} 不一致`)
        }
        if (Math.abs(normalized.alpha - rawColor.alpha) > 0.005) {
          fail(`colors.${name}.computed.${mode} alpha=${normalized.alpha.toFixed(3)} 与 raw=${rawColor.alpha.toFixed(3)} 不一致`)
        }
      } else {
        const alphaKey = mode === 'light' ? 'lightAlpha' : 'darkAlpha'
        if (typeof computed[alphaKey] === 'number' && Math.abs(computed[alphaKey] - rawColor.alpha) > 0.005) {
          fail(`colors.${name}.${alphaKey}=${computed[alphaKey]} 与 raw alpha=${rawColor.alpha.toFixed(3)} 不一致`)
        }
      }
    }
  }

  const lengthTargets = [
    ['spacing', 'base'],
    ...Object.keys(baseline.roles?.radii ?? {}).map(name => ['radii', name]),
  ]
  for (const [category, name] of lengthTargets) {
    const role = baseline.roles?.[category]?.[name]
    if (!role || typeof role.raw !== 'string') continue
    const px = normalizeLengthPx(role.raw)
    const computed = role.computed?.px
    if (px === null || typeof computed !== 'number') continue
    if (Math.abs(px - computed) > 0.01) {
      fail(`${category}.${name} raw=${role.raw} 规范化 ${px}px 与 computed.px=${computed} 不一致`)
    }
  }

  const durationMap = { fast: 'fastMs', base: 'baseMs', enter: 'enterMs', ink: 'inkMs', beat: 'beatMs' }
  for (const [name, role] of Object.entries(baseline.roles?.motion ?? {})) {
    const raw = role.raw
    const computed = role.computed ?? {}
    const pairs = []
    if (typeof raw === 'string' && typeof computed.durationMs === 'number') {
      pairs.push([raw, computed.durationMs])
    } else if (raw && typeof raw === 'object') {
      if (typeof raw.duration === 'string' && typeof computed.durationMs === 'number') {
        pairs.push([raw.duration, computed.durationMs])
      }
      for (const [rawKey, computedKey] of Object.entries(durationMap)) {
        if (typeof raw[rawKey] === 'string' && typeof computed[computedKey] === 'number') {
          pairs.push([raw[rawKey], computed[computedKey]])
        }
      }
    }
    for (const [rawValue, expected] of pairs) {
      const ms = normalizeDurationMs(rawValue)
      if (ms === null) continue
      if (Math.abs(ms - expected) > 0.001) {
        fail(`motion.${name} 时长 ${rawValue} 规范化 ${ms}ms 与 computed=${expected}ms 不一致`)
      }
    }
  }

  // ── 实现消费点：基线是唯一真值 ─────────────────────────────────────────────
  const tokensSource = sources.tokens
    ?? readIfExists(join(root, 'src/client/zcode-tokens.generated.ts'))
    ?? readIfExists(join(root, 'src/client/zcode-tokens.ts'))
  const settingsSource = sources.settingsCss ?? readIfExists(join(root, 'src/client/settings-page-styles.ts'))

  if (tokensSource === null) {
    fail('缺少实现文件 src/client/zcode-tokens.ts')
  } else {
    const themeBlocks = {}
    for (const [mode, blockName] of [['light', 'ZCODE_LIGHT'], ['dark', 'ZCODE_DARK']]) {
      const block = themeBlock(tokensSource, blockName)
      themeBlocks[mode] = block
      if (!block) {
        fail(`zcode-tokens.ts 缺少 ${blockName} 块`)
        continue
      }
      const iconExpected = colors.iconBlue?.computed?.[mode]
      const iconActual = tokenValue(block, '--dsw-alias-icon-blue')
      if (iconExpected !== undefined && iconActual !== iconExpected) {
        fail(`实现 ${blockName} --dsw-alias-icon-blue=${iconActual} 与基线 ${iconExpected} 不一致`)
      }
      const terminalExpected = colors.terminalBlue?.computed?.[mode]
      const terminalActual = tokenValue(block, '--dsw-alias-terminal-blue')
      if (terminalExpected !== undefined && terminalActual !== terminalExpected) {
        fail(`实现 ${blockName} --dsw-alias-terminal-blue=${terminalActual} 与基线 ${terminalExpected} 不一致`)
      }
      const focus = tokenValue(block, '--dsw-focus-ring-color')
      if (focus !== 'var(--dsw-alias-terminal-blue)') {
        fail(`实现 ${blockName} 焦点环必须引用 terminal-blue，实际 ${focus}`)
      }
      const bubbleExpected = colors.userMessageBubble?.computed?.[mode === 'light' ? 'lightAlpha' : 'darkAlpha']
      const bubble = normalizeColor(tokenValue(block, '--dsw-specific-bubble') ?? '')
      if (typeof bubbleExpected === 'number' && bubble && Math.abs(bubble.alpha - bubbleExpected) > 0.005) {
        fail(`实现 ${blockName} --dsw-specific-bubble alpha=${bubble.alpha.toFixed(3)} 与基线 ${bubbleExpected} 不一致`)
      }
      stats.implementationChecks += 4
    }

    const basePx = baseline.roles?.typography?.fontSizeBase?.computed?.base14Px
    const structural = themeBlock(tokensSource, 'ZCODE_STRUCTURAL')
    if (!structural) fail('zcode-tokens.ts 缺少 ZCODE_STRUCTURAL 块')
    const titleToken = tokenValue(structural, '--dsw-font-size-settings-title')
    const titleLgToken = tokenValue(structural, '--dsw-font-size-settings-title-lg')
    const titleExpected = baseline.roles?.typography?.settingsTitle?.computed?.base14Px
    const titleLgExpected = baseline.roles?.typography?.settingsTitleLg?.computed?.base14Px
    if (typeof basePx === 'number') {
      const titlePx = evaluateCalcPx(titleToken, { basePx })
      if (titlePx !== titleExpected) {
        fail(`实现 --dsw-font-size-settings-title=${titleToken}（${titlePx}px）与基线 ${titleExpected}px 不一致`)
      }
      const titleLgPx = evaluateCalcPx(titleLgToken, { basePx })
      if (titleLgPx !== titleLgExpected) {
        fail(`实现 --dsw-font-size-settings-title-lg=${titleLgToken}（${titleLgPx}px）与基线 ${titleLgExpected}px 不一致`)
      }
      stats.implementationChecks += 2
    }
  }

  if (settingsSource === null) {
    fail('缺少实现文件 src/client/settings-page-styles.ts')
  } else {
    if (!settingsSource.includes('font-size:var(--dsw-font-size-settings-title)')) {
      fail('设置页标题必须消费 --dsw-font-size-settings-title')
    }
    if (!settingsSource.includes('font-size:var(--dsw-font-size-settings-title-lg)')) {
      fail('设置页标题大档必须消费 --dsw-font-size-settings-title-lg')
    }
    if (/font-size:18px/.test(settingsSource)) {
      fail('设置页标题不得写死 18px（基线 settingsTitle 为 24/30px）')
    }
    stats.implementationChecks += 3
  }

  // ── 标题值从角色模型读，不写死 ────────────────────────────────────────────
  const titleRole = baseline.roles?.components?.settingsTitle
  if (titleRole?.computed) {
    const expected = titleRole.computed
    for (const file of LIVE_TITLE_FILES) {
      const path = join(root, evidenceDir, 'live', file)
      if (!existsSync(path)) {
        fail(`缺少活体证据 ${evidenceDir}/live/${file}`)
        continue
      }
      const live = JSON.parse(readFileSync(path, 'utf8'))
      const headings = live.headings ?? live.items ?? []
      const heading = headings.find(item => item.tag === 'H2' && item.fontSize === `${expected.fontSizePx}px`)
      if (!heading) {
        fail(`${file} 缺少 ${expected.fontSizePx}px H2（期望值来自 components.settingsTitle）`)
        continue
      }
      if (heading.lineHeight !== `${expected.lineHeightPx}px`) fail(`${file} H2 lineHeight=${heading.lineHeight}，基线 ${expected.lineHeightPx}px`)
      if (heading.fontWeight !== String(expected.fontWeight)) fail(`${file} H2 fontWeight=${heading.fontWeight}，基线 ${expected.fontWeight}`)
      if (heading.letterSpacing !== `${expected.letterSpacingPx}px`) fail(`${file} H2 letterSpacing=${heading.letterSpacing}，基线 ${expected.letterSpacingPx}px`)
      if (expected.color && heading.color !== expected.color) fail(`${file} H2 color=${heading.color}，基线 ${expected.color}`)
      if (Array.isArray(expected.liveViewport) && Array.isArray(live.viewport)) {
        if (expected.liveViewport.join('x') !== live.viewport.join('x')) {
          fail(`${file} viewport=${live.viewport.join('x')}，基线 ${expected.liveViewport.join('x')}`)
        }
      }
    }
  }

  // ── 证据：只对已提交证据失败 ───────────────────────────────────────────────
  const evidenceRoot = join(root, evidenceDir)
  const manifestPath = join(evidenceRoot, 'evidence-manifest.json')
  let evidenceManifest = null
  if (!existsSync(manifestPath)) {
    fail(`缺少证据清单 ${evidenceDir}/evidence-manifest.json`)
  } else {
    try {
      evidenceManifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch (error) {
      fail(`证据清单不是合法 JSON：${error.message}`)
    }
  }

  const entries = new Map()
  if (evidenceManifest) {
    if (evidenceManifest.schemaVersion !== MANIFEST_SCHEMA_VERSION) {
      fail(`证据清单 schemaVersion 必须是 ${MANIFEST_SCHEMA_VERSION}`)
    }
    if (!Array.isArray(evidenceManifest.files) || evidenceManifest.files.length === 0) {
      fail('证据清单 files 为空')
    }
    for (const entry of evidenceManifest.files ?? []) {
      const rel = entry.committedPath
      if (!rel) {
        fail('证据清单条目缺少 committedPath')
        continue
      }
      const abs = join(evidenceRoot, rel)
      if (!existsSync(abs)) {
        fail(`已提交证据不存在：${rel}`)
        continue
      }
      const buffer = readFileSync(abs)
      const digest = sha256(buffer)
      if (entry.sha256 !== digest) fail(`已提交证据 SHA 不一致：${rel}`)
      if (entry.bytes !== buffer.length) fail(`已提交证据字节数不一致：${rel}`)
      entries.set(rel.split('\\').join('/'), entry)
    }
    stats.evidenceFiles = entries.size
  }

  // 证据清单同时是「角色清单」：删掉任一已登记角色都会留下孤儿条目。
  const baselineRoleIds = new Set()
  for (const [category, roles] of Object.entries(baseline.roles ?? {})) {
    for (const name of Object.keys(roles ?? {})) baselineRoleIds.add(`${category}.${name}`)
  }
  if (evidenceManifest) {
    if (!Array.isArray(evidenceManifest.roles) || evidenceManifest.roles.length === 0) {
      fail('证据清单缺少 roles 角色清单')
    } else {
      const documented = new Set(evidenceManifest.roles)
      for (const id of documented) {
        if (!baselineRoleIds.has(id)) fail(`基线缺少证据清单登记的角色：${id}`)
      }
      for (const id of baselineRoleIds) {
        if (!documented.has(id)) fail(`基线新增角色未登记证据清单：${id}`)
      }
    }
  }

  const textCache = new Map()
  const readText = abs => {
    if (!textCache.has(abs)) textCache.set(abs, readFileSync(abs, 'utf8'))
    return textCache.get(abs)
  }

  for (const [category, roles] of Object.entries(baseline.roles ?? {})) {
    for (const [name, role] of Object.entries(roles ?? {})) {
      const id = `${category}.${name}`
      for (const ref of role.evidence?.refs ?? []) {
        stats.refs += 1
        const parsed = parseEvidenceRef(ref)
        let abs = null
        let committedKey = null
        if (parsed.path.startsWith('analysis/')) {
          committedKey = parsed.path
          abs = join(evidenceRoot, parsed.path)
        } else if (/^zcode-.*\.json$/.test(parsed.path)) {
          committedKey = `live/${parsed.path}`
          abs = join(evidenceRoot, committedKey)
        } else if (parsed.path.startsWith('docs/') || parsed.path.startsWith('tests/')) {
          abs = join(root, parsed.path)
        }
        if (abs === null) {
          fail(`${id} 证据路径无法解析：${ref}`)
          continue
        }
        if (!existsSync(abs)) {
          fail(`${id} 证据文件不存在：${ref}`)
          continue
        }
        if (committedKey !== null) {
          const entry = entries.get(committedKey)
          if (!entry) {
            fail(`${id} 引用的证据未登记在 evidence-manifest：${committedKey}`)
          } else if (!Array.isArray(entry.roles) || !entry.roles.includes(id)) {
            fail(`${id} 未登记在 ${committedKey} 的 roles 中`)
          }
        }

        const text = readText(abs)
        if (parsed.line !== undefined) {
          const lines = text.split('\n')
          if (parsed.line < 1 || parsed.line > lines.length) {
            fail(`${id} 证据行号越界：${ref}（文件共 ${lines.length} 行）`)
          } else if (lines[parsed.line - 1].trim() === '') {
            fail(`${id} 证据行 ${parsed.line} 为空：${ref}`)
          }
        }
        for (const section of sectionNumbers(parsed.locator)) {
          const heading = new RegExp(`^#{2,4}\\s+${escapeRegExp(section)}(?:[.\\s]|$)`, 'm')
          if (!heading.test(text)) fail(`${id} 证据章节不存在：${ref}（§${section}）`)
        }
        if (!parsed.locator && parsed.line === undefined) {
          fail(`${id} 证据引用缺少 locator：${ref}`)
        }
      }
    }
  }

  // 原始采集目录缺失只告警；存在时做源文件 SHA 交叉核对（1.6 再决定是否硬失败）。
  if (!baseline.harvest || !existsSync(join(root, baseline.harvest))) {
    warn(`原始采集目录不存在：${baseline.harvest ?? '(未声明)'}；仅校验已提交证据，不判失败`)
  } else {
    for (const [rel, entry] of entries) {
      if (!entry.sourcePath) {
        warn(`证据清单条目缺少 sourcePath：${rel}`)
        continue
      }
      const sourceAbs = join(root, entry.sourcePath)
      if (!existsSync(sourceAbs)) {
        warn(`原始证据不存在：${entry.sourcePath}`)
        continue
      }
      if (sha256(readFileSync(sourceAbs)) !== entry.sha256) {
        warn(`原始证据与已提交副本不一致：${entry.sourcePath}`)
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, stats }
}
