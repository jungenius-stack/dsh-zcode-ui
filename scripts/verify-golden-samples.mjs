/**
 * 黄金样本校验器（2026-12-06，阶段 4.1）。
 *
 * 这是"没证据不许 approve"的机器闸门：
 *   - AJV 2020 校验 golden/schema.json；
 *   - sampleId 从字段重算，必须逐字相等（r<N> 是样本自身身份，不参与重算但必须是正整数）；
 *   - 每个 approved 样本必须在 approvals/*.json 里有 sampleId + sha256 完全匹配的条目；
 *   - source.asarSha256 / zcodeVersion 必须等于批准基线；
 *   - 同一逻辑组合最多一个 approved；
 *   - tolerance 非 0 必须带可追溯的 deviation 理由（D-xxx）。
 *
 * 校验器自己算 SHA：调用方只给 { path, text }，不传 sha，避免"调用方算错就静默通过"。
 *
 * 用法: node scripts/verify-golden-samples.mjs [--repo <path>]
 * 退出码: 0 全绿 / 1 校验失败 / 2 输入不可读
 */
import Ajv from 'ajv/dist/2020.js'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CAPTURE_PROPS } from './lib/capture-props.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const GOLDEN_DIR = 'docs/design-language/golden'
export const GOLDEN_SCHEMA_PATH = `${GOLDEN_DIR}/schema.json`
export const GOLDEN_SAMPLES_DIR = `${GOLDEN_DIR}/samples`
export const GOLDEN_APPROVALS_DIR = `${GOLDEN_DIR}/approvals`
export const GOLDEN_INDEX_PATH = `${GOLDEN_DIR}/index.json`
export const MODEL_PATH = 'docs/design-language/model.json'
export const COMPONENTS_PATH = 'docs/design-language/components.json'
export const BASELINE_PATH = 'docs/baseline.json'
export const DEVIATIONS_PATH = 'docs/design-language/deviations.json'

export const P0_COMPONENT_IDS = ['settings-page', 'sidebar', 'composer', 'user-bubble', 'tool-menu', 'turn-navigator']
export const STATE_IDS = ['default', 'hover', 'focus', 'disabled', 'loading', 'empty', 'error', 'selected', 'expanded', 'collapsed']
export const SAMPLE_STATUSES = ['candidate', 'approved', 'rejected', 'superseded', 'revoked']

const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex')

export function compileGoldenSchema(schema) {
  const ajv = new Ajv({ strict: false, allErrors: true, formats: { 'date-time': true } })
  return ajv.compile(schema)
}

/**
 * 从字段重算 sampleId 的"主体段"。`r<N>` 是样本自身身份，不参与重算。
 *
 * 变体值按**键名字母序**取 `variant[key]`；`theme` 有独立段，故从变体值段排除，
 * 但要求与 `environment.theme` 一致（见校验项）。
 */
export function goldenIdPrefix(sample) {
  const variant = sample?.variant ?? {}
  const values = Object.keys(variant)
    .filter(key => key !== 'theme')
    .sort()
    .map(key => variant[key])
  return [
    sample?.component,
    sample?.state,
    sample?.environment?.theme,
    sample?.environment?.viewport?.[0],
    `dpr${sample?.environment?.dpr}`,
    ...values,
  ].join('-')
}

/** 从 sampleId 拆出主体段与修订号；格式不合法返回 null。 */
export function parseGoldenId(sampleId) {
  const match = /^(.*)-r(\d+)$/.exec(typeof sampleId === 'string' ? sampleId : '')
  if (match === null) return null
  const revision = Number(match[2])
  if (!Number.isInteger(revision) || revision < 1) return null
  return { prefix: match[1], revision }
}

function sameSet(a, b) {
  if (a.length !== b.length) return false
  const sortedB = [...b].sort()
  return [...a].sort().every((value, index) => value === sortedB[index])
}

/**
 * 纯函数校验核心。
 *
 * @param {object} input
 * @param {Array<{path: string, text: string}>} input.sampleFiles 样本文件（校验器自己算 sha）
 * @param {Array<{path: string, text: string}>} input.approvalFiles 审批记录
 * @param {string} input.indexText index.json 原文
 * @param {object} input.model model.json
 * @param {object} input.components components.json
 * @param {{version: string, asarSha: string}} input.baselineFacts 批准基线事实
 * @param {string} [input.repo] 仓库根，用于截图/引用文件存在性
 * @param {(path: string) => boolean} [input.linkExists] 覆盖文件存在性判定（测试注入）
 * @param {(path: string) => string} [input.readText] 覆盖文件读取（测试注入内存证据）
 */
export function verifyGoldenData({
  sampleFiles = [],
  approvalFiles = [],
  indexText = '',
  model,
  components,
  baselineFacts,
  deviations,
  repo = ROOT,
  linkExists,
  readText,
}) {
  const errors = []
  const fail = message => errors.push(message)
  const rel = path => {
    const absolute = resolve(repo, path)
    const value = relative(resolve(repo), absolute)
    return value === '' ? path : value
  }

  if (model === undefined || model === null) fail('输入缺失：model.json 不可读')
  if (components === undefined || components === null) fail('输入缺失：components.json 不可读')
  if (baselineFacts === undefined || baselineFacts === null) fail('输入缺失：批准基线事实不可读')
  if (deviations === undefined || deviations === null) fail(`输入缺失：${DEVIATIONS_PATH} 不可读`)
  if (errors.length > 0) {
    return { ok: false, errors, stats: emptyStats() }
  }

  const schemaPath = join(repo, GOLDEN_SCHEMA_PATH)
  let schema
  try {
    schema = JSON.parse(readFileSync(schemaPath, 'utf8'))
  } catch (error) {
    return { ok: false, errors: [`输入不可读：${GOLDEN_SCHEMA_PATH}（${error.message}）`], stats: emptyStats() }
  }
  const validate = compileGoldenSchema(schema)

  const rolesById = new Map((model.roles ?? []).map(role => [role.id, role]))
  const consumableRoles = (model.roles ?? []).filter(role => role.consumption?.referenceOnly !== true).map(role => role.id)
  const componentById = new Map((components.components ?? []).map(component => [component.id, component]))
  const exists = typeof linkExists === 'function' ? linkExists : path => existsSync(join(repo, path))
  const readEvidence = typeof readText === 'function' ? readText : path => readFileSync(join(repo, path), 'utf8')

  const parsed = []
  const seenIds = new Map()
  const byStatus = { candidate: 0, approved: 0, rejected: 0, superseded: 0, revoked: 0 }
  const screenshots = { committed: 0, localOnly: 0, none: 0, unverified: 0 }
  const coveredRoles = new Set()

  for (const file of sampleFiles) {
    const where = rel(file.path)
    let sample
    try {
      sample = JSON.parse(file.text)
    } catch (error) {
      fail(`${where}：不是合法 JSON（${error.message}）`)
      continue
    }
    if (sample === null || typeof sample !== 'object' || Array.isArray(sample)) {
      fail(`${where}：样本必须是对象`)
      continue
    }

    if (sample.schemaVersion !== 1) {
      fail(`${where}：schemaVersion 必须是 1（实测 ${JSON.stringify(sample.schemaVersion)}）`)
    }
    if (!validate(sample)) {
      for (const item of validate.errors ?? []) {
        fail(`${where}：schema ${item.instancePath || '/'} ${item.message}`)
      }
    }

    if (typeof sample.sampleId !== 'string') {
      fail(`${where}：缺少 sampleId`)
      continue
    }
    if (seenIds.has(sample.sampleId)) {
      fail(`sampleId 重复：${sample.sampleId}（${seenIds.get(sample.sampleId)} 与 ${where}）`)
    } else {
      seenIds.set(sample.sampleId, where)
    }

    const parsedId = parseGoldenId(sample.sampleId)
    if (parsedId === null) {
      fail(`${where}：sampleId 格式不合法，应匹配 ^[a-z0-9-]+-r\\d+$（实测 ${sample.sampleId}）`)
    } else {
      const expected = goldenIdPrefix(sample)
      if (parsedId.prefix !== expected) {
        fail(`${where}：sampleId 与字段重算不一致——期望 ${expected}-r${parsedId.revision}，实测 ${sample.sampleId}`)
      }
    }

    if (!SAMPLE_STATUSES.includes(sample.status)) {
      fail(`${where}：status 必须是 ${SAMPLE_STATUSES.join(' / ')} 之一（实测 ${JSON.stringify(sample.status)}）`)
    } else {
      byStatus[sample.status] += 1
    }

    if (!P0_COMPONENT_IDS.includes(sample.component)) {
      fail(`${where}：component 必须是六个 P0 之一（实测 ${JSON.stringify(sample.component)}）`)
    }
    if (!STATE_IDS.includes(sample.state)) {
      fail(`${where}：state 必须是十个状态 ID 之一（实测 ${JSON.stringify(sample.state)}）`)
    }

    const component = componentById.get(sample.component)
    if (component === undefined) {
      fail(`${where}：component ${JSON.stringify(sample.component)} 不在 components.json 中`)
    } else {
      const variants = new Map((component.variants ?? []).map(variant => [variant.id, variant.values ?? []]))
      for (const [key, value] of Object.entries(sample.variant ?? {})) {
        const allowed = variants.get(key)
        if (allowed === undefined) {
          fail(`${where}：variant 键 ${JSON.stringify(key)} 不在 ${sample.component} 的 variants 定义中（可选：${[...variants.keys()].join(' / ')}）`)
          continue
        }
        if (!allowed.includes(value)) {
          fail(`${where}：variant.${key} = ${JSON.stringify(value)} 不在允许值中（${allowed.join(' / ')}）`)
        }
      }
      if (sample.variant?.theme !== undefined && sample.variant.theme !== sample.environment?.theme) {
        fail(`${where}：variant.theme=${JSON.stringify(sample.variant.theme)} 与 environment.theme=${JSON.stringify(sample.environment?.theme)} 不一致`)
      }
      if (variants.has('theme') && sample.variant?.theme === undefined) {
        fail(`${where}：${sample.component} 定义了 theme 变体，variant.theme 必填`)
      }
    }

    const environment = sample.environment ?? {}
    if (environment.theme !== 'light' && environment.theme !== 'dark') {
      fail(`${where}：environment.theme 必须是 light 或 dark`)
    }
    const viewport = environment.viewport
    if (!Array.isArray(viewport) || viewport.length !== 2
      || !viewport.every(value => Number.isInteger(value) && value > 0)) {
      fail(`${where}：environment.viewport 必须是两个正整数`)
    }
    if (environment.dpr !== 1 && environment.dpr !== 2) {
      fail(`${where}：environment.dpr 只允许 1 或 2（实测 ${JSON.stringify(environment.dpr)}）`)
    }
    if (typeof environment.rootFontSize !== 'string' || !/^[0-9]+(\.[0-9]+)?px$/.test(environment.rootFontSize)) {
      fail(`${where}：environment.rootFontSize 必须是形如 "16px" 的字符串`)
    }
    for (const key of ['id', 'urlPattern', 'titlePattern']) {
      const value = environment.page?.[key]
      if (typeof value !== 'string' || value.trim() === '') {
        fail(`${where}：environment.page.${key} 必须是非空字符串`)
      }
    }

    const source = sample.source ?? {}
    // 版本/asar 必须等于当前批准基线：这是「没证据不许 approve」。
    // 历史样本（superseded / rejected / revoked）保留其当时的 source 版本与 asar 指纹，
    // 基线升级后不强制等于新基线——否则「任何状态都不允许删历史样本」与重定基互斥
    // （2026-12-28 4.2.1 重定：r1 转 superseded 后仍带 4.1.2 来源）。
    if (sample.status === 'candidate' || sample.status === 'approved') {
      if (source.zcodeVersion !== baselineFacts.version) {
        fail(`${where}：source.zcodeVersion=${JSON.stringify(source.zcodeVersion)} 与批准基线 ${JSON.stringify(baselineFacts.version)} 不一致（没证据不许 approve）`)
      }
      if (source.asarSha256 !== baselineFacts.asarSha) {
        fail(`${where}：source.asarSha256 与批准基线 asarSha 不一致（没证据不许 approve）`)
      }
    }

    // ── A-E：证据闭环。对每个样本都执行，不论 status ─────────────────────
    const captureEvidence = verifyCaptureEvidence({ sample, where, exists, readEvidence, fail, repo, deviations })

    if (Array.isArray(sample.roles)) {
      for (const [index, role] of sample.roles.entries()) {
        const roleId = role?.roleId
        const found = rolesById.get(roleId)
        if (found === undefined) {
          fail(`${where}：roles[${index}].roleId=${JSON.stringify(roleId)} 不存在于 model.json`)
        } else {
          if (found.consumption?.referenceOnly === true) {
            fail(`${where}：roles[${index}].roleId=${roleId} 是 referenceOnly，不能作为规格角色`)
          } else {
            coveredRoles.add(roleId)
          }
        }
        for (const key of Object.keys(role?.props ?? {})) {
          if (!CAPTURE_PROPS.includes(key)) {
            fail(`${where}：roles[${index}].props 出现白名单外的键 ${JSON.stringify(key)}`)
          }
          if (typeof role.props[key] !== 'string' || role.props[key] === '') {
            fail(`${where}：roles[${index}].props.${key} 必须是非空字符串`)
          }
        }
        // E：值必须与采集条目逐项相等——防"checksum 对得上但样本在撒谎"。
        if (captureEvidence !== null) {
          if (typeof role?.itemSha256 === 'string' && role.itemSha256 !== captureEvidence.itemSha) {
            fail(`${where}：roles[${index}].itemSha256 与采集条目不匹配（期望 ${captureEvidence.itemSha.slice(0, 12)}…，样本声明 ${role.itemSha256.slice(0, 12)}…）`)
          }
          compareEvidenceValues({ role, index, where, captureEvidence: captureEvidence.item, fail })
        }
        const tolerance = role?.tolerance ?? {}
        const nonZero = Object.entries(tolerance).filter(([, value]) => typeof value === 'number' && value !== 0)
        if (nonZero.length > 0) {
          const reason = role?.toleranceReason
          if (typeof reason !== 'string' || reason.trim() === '') {
            fail(`${where}：roles[${index}] 的 tolerance 含非 0 值（${nonZero.map(([key]) => key).join('、')}）但缺少 toleranceReason`)
          } else if (!/D-\d{3}/.test(reason)) {
            fail(`${where}：roles[${index}].toleranceReason 必须引用 deviation ID（形如 D-001）：实测 ${JSON.stringify(reason)}`)
          }
        }
      }
    }

    const screenshot = sample.screenshot ?? {}
    if (screenshot.policy === 'none') {
      screenshots.none += 1
      if (typeof sample.notes !== 'string' || sample.notes.trim() === '') {
        fail(`${where}：screenshot.policy=none 必须在 notes 说明原因`)
      }
    } else if (screenshot.policy === 'committed') {
      screenshots.committed += 1
      if (typeof screenshot.path !== 'string' || !exists(screenshot.path)) {
        fail(`${where}：screenshot.policy=committed 但文件不存在（${JSON.stringify(screenshot.path)}）`)
      } else {
        let actual = ''
        try {
          actual = createHash('sha256').update(readFileSync(join(repo, screenshot.path))).digest('hex')
        } catch (error) {
          fail(`${where}：screenshot 读取失败（${error.message}）`)
        }
        if (actual !== '' && actual !== screenshot.sha256) {
          fail(`${where}：screenshot sha256 不匹配——期望 ${screenshot.sha256}，实测 ${actual}`)
        }
      }
    } else if (screenshot.policy === 'local-only') {
      screenshots.localOnly += 1
      if (typeof screenshot.path !== 'string' || !exists(screenshot.path)) screenshots.unverified += 1
    }

    parsed.push({ path: file.path, where, sample, sha: sha256(file.text) })
  }

  if (parsed.length === 0 && sampleFiles.length > 0) {
    fail('未解析出任何样本：请检查文件格式')
  }

  // ── 审批记录 ─────────────────────────────────────────────────────────────
  const approvalEntries = new Map()
  const currentIndexSha = indexText === '' ? null : sha256(indexText)
  for (const file of approvalFiles) {
    const where = rel(file.path)
    let record
    try {
      record = JSON.parse(file.text)
    } catch (error) {
      fail(`${where}：不是合法 JSON（${error.message}）`)
      continue
    }
    if (record?.schemaVersion !== 1) {
      fail(`${where}：schemaVersion 必须是 1`)
    }
    if (typeof record?.approvedBy !== 'string' || record.approvedBy.trim() === '') {
      fail(`${where}：approvedBy 必填`)
    }
    if (typeof record?.approvedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(record.approvedAt)) {
      fail(`${where}：approvedAt 必须是 YYYY-MM-DD`)
    }
    if (record?.zcode?.version !== baselineFacts.version) {
      fail(`${where}：zcode.version=${JSON.stringify(record?.zcode?.version)} 与批准基线 ${JSON.stringify(baselineFacts.version)} 不一致`)
    }
    if (record?.zcode?.asarSha256 !== baselineFacts.asarSha) {
      fail(`${where}：zcode.asarSha256 与批准基线 asarSha 不一致`)
    }
    if (currentIndexSha !== null && record?.indexSha256 !== currentIndexSha) {
      fail(`${where}：indexSha256 与当前 index.json 的 SHA 不一致——审批后又改过索引或样本集合`)
    }
    const entries = Array.isArray(record?.entries) ? record.entries : []
    if (entries.length === 0) fail(`${where}：entries 不能为空`)
    for (const entry of entries) {
      if (typeof entry?.sampleId !== 'string' || typeof entry?.sha256 !== 'string') {
        fail(`${where}：entry 必须带 sampleId 与 sha256`)
        continue
      }
      const bucket = approvalEntries.get(entry.sampleId) ?? []
      bucket.push({ sha: entry.sha256, where, approvalId: entry.approvalId })
      approvalEntries.set(entry.sampleId, bucket)
    }
  }

  for (const [sampleId, bucket] of approvalEntries) {
    const distinct = new Set(bucket.map(item => item.sha))
    if (distinct.size > 1) {
      fail(`审批歧义：${sampleId} 在 ${bucket.map(item => item.where).join('、')} 中的 sha256 不一致`)
    }
  }

  // ── approved 必须能对上审批记录 ───────────────────────────────────────────
  const approvedCombos = new Map()
  for (const item of parsed) {
    const { sample, where, sha } = item
    if (sample.status === 'candidate' && sample.approvalId !== undefined) {
      fail(`${where}：candidate 不得带 approvalId（审批只能人工写 approvals/ 并改 status）`)
    }
    if (sample.status !== 'approved') continue
    const bucket = approvalEntries.get(sample.sampleId) ?? []
    if (bucket.length === 0) {
      fail(`${where}：approved 样本缺少审批记录条目（${sample.sampleId}）`)
    } else if (!bucket.some(entry => entry.sha === sha)) {
      fail(`${where}：样本 SHA 与审批记录不匹配（样本 ${sha.slice(0, 12)}…，审批 ${bucket.map(entry => entry.sha.slice(0, 12) + '…').join('、')}）`)
    }
    if (typeof sample.approvalId !== 'string' || sample.approvalId.trim() === '') {
      fail(`${where}：approved 样本必须带 approvalId`)
    }
    const combo = [
      sample.component,
      sample.state,
      JSON.stringify(Object.entries(sample.variant ?? {}).sort()),
      sample.environment?.theme,
      JSON.stringify(sample.environment?.viewport),
      sample.environment?.dpr,
      sample.environment?.rootFontSize,
    ].join('|')
    const previous = approvedCombos.get(combo)
    if (previous !== undefined) {
      fail(`同一组合出现多个 approved：${previous} 与 ${sample.sampleId}（component/state/variant/theme/viewport/dpr/rootFontSize 全同）`)
    } else {
      approvedCombos.set(combo, sample.sampleId)
    }
  }

  // ── superseded 指向必须在场且 approved ────────────────────────────────────
  const byId = new Map(parsed.map(item => [item.sample.sampleId, item]))
  for (const item of parsed) {
    const { sample, where } = item
    if (sample.status !== 'superseded') continue
    const target = byId.get(sample.supersededBy)
    if (target === undefined) {
      fail(`${where}：supersededBy=${JSON.stringify(sample.supersededBy)} 指向的样本不存在`)
    } else if (target.sample.status !== 'approved') {
      fail(`${where}：supersededBy=${sample.supersededBy} 的 status 是 ${target.sample.status}，必须是 approved`)
    }
  }

  const stats = {
    total: parsed.length,
    byStatus,
    rolesCovered: coveredRoles.size,
    consumableRoles: consumableRoles.length,
    screenshots,
  }
  return { ok: errors.length === 0, errors, stats }
}

/** geometry 只允许采集器的四个键；width/height 之类的别名一律视为错。 */
const GEOMETRY_KEYS = ['x', 'y', 'w', 'h']

/** 可用于"证据缺失豁免"的偏离类别：证据缺口与否决范围，不是视觉偏离。 */
const EXEMPTION_CATEGORIES = ['verification-gap', 'scope-exclusion']

/**
 * 判断 evidenceUnavailableReason 能否豁免 A（证据文件缺失）。
 *
 * 三条必须同时成立，缺一不可：
 *   1. reason 非空且含至少一个 D-ID；
 *   2. 每个 D-ID 都在 deviations.records 里真实存在；
 *   3. 每个 D-ID 的 category 是 verification-gap / scope-exclusion，且 status 不是 resolved。
 *
 * 这条判定只豁免 A；B/C/D/E 在文件存在时照旧全查。
 *
 * @returns {{ok: boolean, code: string|null, detail: string}}
 */
export function isEvidenceExemptionAllowed({ reason, deviations }) {
  if (typeof reason !== 'string' || reason.trim() === '') {
    return { ok: false, code: 'missing-reason', detail: '未提供 evidenceUnavailableReason' }
  }
  const ids = [...new Set([...reason.matchAll(/D-\d{3}/g)].map(match => match[0]))]
  if (ids.length === 0) {
    return { ok: false, code: 'missing-id', detail: '未引用任何 D-xxx' }
  }
  const records = Array.isArray(deviations?.records) ? deviations.records : []
  const byId = new Map(records.map(record => [record.id, record]))
  for (const id of ids) {
    const record = byId.get(id)
    if (record === undefined) {
      return { ok: false, code: 'missing-id', detail: `引用了未登记的 ${id}` }
    }
    if (!EXEMPTION_CATEGORIES.includes(record.category)) {
      return {
        ok: false,
        code: 'wrong-category',
        detail: `引用的 ${id} 类别是 ${String(record.category)}，只有 verification-gap / scope-exclusion 可用于证据缺失豁免`,
      }
    }
    if (record.status === 'resolved') {
      return { ok: false, code: 'resolved', detail: `引用的 ${id} 已是 resolved，不得再用于豁免` }
    }
  }
  return { ok: true, code: null, detail: ids.join('、') }
}

/**
 * A-E：证据闭环。
 *
 * 只要 source 里没有合法的 evidenceUnavailableReason（必须引 D-xxx，且该 D 必须
 * 已在 deviations.json 登记），证据文件就必须存在、SHA 必须对上、itemName 必须命中
 * 且 found>0、itemSha256 必须等于 sha256(JSON.stringify(item))。
 *
 * 返回采集条目（供 E 的值比对使用）；任一环节失败返回 null，并已写入 errors。
 */
function verifyCaptureEvidence({ sample, where, exists, readEvidence, fail, repo, deviations }) {
  const source = sample.source ?? {}
  const reason = source.evidenceUnavailableReason
  const exemption = reason === undefined
    ? { ok: false, code: null, detail: '' }
    : isEvidenceExemptionAllowed({ reason, deviations })
  const excused = exemption.ok === true

  if (typeof reason === 'string' && reason.trim() !== '' && !excused) {
    if (exemption.code === 'missing-id' && exemption.detail === '未引用任何 D-xxx') {
      fail(`${where}：source.evidenceUnavailableReason 必须引用 deviations.json 中已登记的 D-xxx，实测 ${JSON.stringify(reason)}`)
    } else {
      fail(`${where}：source.evidenceUnavailableReason ${exemption.detail}`)
    }
  }

  const capturePath = source.capturePath
  if (typeof capturePath !== 'string' || capturePath === '') {
    fail(`${where}：source.capturePath 必须是非空字符串`)
    return null
  }
  if (!exists(capturePath)) {
    if (excused) return null
    fail(`${where}：source.capturePath 指向的证据文件不存在（${capturePath}）`)
    return null
  }

  let text
  try {
    text = readEvidence(capturePath)
  } catch (error) {
    fail(`${where}：source.capturePath 读取失败（${capturePath}：${error.message}）`)
    return null
  }

  const actualSha = sha256(text)
  if (actualSha !== source.captureSha256) {
    fail(`${where}：证据文件 SHA-256 不匹配（期望 ${String(source.captureSha256).slice(0, 12)}…，实测 ${actualSha.slice(0, 12)}…）`)
    return null
  }

  let capture
  try {
    capture = JSON.parse(text)
  } catch (error) {
    fail(`${where}：证据文件不是合法 JSON（${capturePath}：${error.message}）`)
    return null
  }
  if (!Array.isArray(capture?.items)) {
    fail(`${where}：证据文件缺少 items 数组（${capturePath}）`)
    return null
  }

  const item = capture.items.find(candidate => candidate?.name === source.itemName)
  if (item === undefined) {
    fail(`${where}：itemName ${JSON.stringify(source.itemName)} 不在采集文件中（${capturePath}）`)
    return null
  }
  if (item.found === 0) {
    fail(`${where}：itemName ${JSON.stringify(source.itemName)} 在采集文件里 found=0，不能作为规格`)
    return null
  }

  const itemSha = sha256(JSON.stringify(item))
  return { item, itemSha }
}

/**
 * E：roles[].props / geometry 必须严格等于采集条目，防"checksum 对但值在撒谎"。
 *
 * tolerance 不参与：它是对 DSH 比较时的容差，不是对 ZCode 证据的容差。
 */
function compareEvidenceValues({ role, index, where, captureEvidence, fail }) {
  const styles = captureEvidence.styles ?? {}
  for (const [key, value] of Object.entries(role?.props ?? {})) {
    if (!(key in styles)) {
      fail(`${where}：roles[${index}].props.${key} 在采集条目 styles 中不存在`)
      continue
    }
    if (styles[key] !== value) {
      fail(`${where}：roles[${index}].props.${key} 与采集证据不一致（样本 ${JSON.stringify(value)}，采集 ${JSON.stringify(styles[key])}）`)
    }
  }

  const geometry = role?.geometry
  if (geometry === undefined || geometry === null) return
  const geom = captureEvidence.geom ?? {}
  for (const key of Object.keys(geometry)) {
    if (!GEOMETRY_KEYS.includes(key)) {
      fail(`${where}：roles[${index}].geometry 出现非法键 ${JSON.stringify(key)}（只允许 ${GEOMETRY_KEYS.join('/')}，width/height 不算）`)
      continue
    }
    if (!(key in geom)) {
      fail(`${where}：roles[${index}].geometry.${key} 在采集条目 geom 中不存在`)
      continue
    }
    if (Number(geometry[key]) !== Number(geom[key])) {
      fail(`${where}：roles[${index}].geometry.${key} 与采集证据不一致（样本 ${JSON.stringify(geometry[key])}，采集 ${JSON.stringify(geom[key])}）`)
    }
  }
}

function emptyStats() {
  return {
    total: 0,
    byStatus: { candidate: 0, approved: 0, rejected: 0, superseded: 0, revoked: 0 },
    rolesCovered: 0,
    consumableRoles: 0,
    screenshots: { committed: 0, localOnly: 0, none: 0, unverified: 0 },
  }
}

function readJson(repo, path) {
  return JSON.parse(readFileSync(join(repo, path), 'utf8'))
}

/** 读盘拼装，供 CLI 与测试共用。 */
export function loadGoldenInputs(repo = ROOT) {
  const listJson = dir => {
    const directory = join(repo, dir)
    if (!existsSync(directory)) return []
    return readdirSync(directory)
      .filter(name => name.endsWith('.json'))
      .sort()
      .map(name => ({ path: join(directory, name), text: readFileSync(join(directory, name), 'utf8') }))
  }
  const baseline = readJson(repo, BASELINE_PATH)
  return {
    sampleFiles: listJson(GOLDEN_SAMPLES_DIR),
    approvalFiles: listJson(GOLDEN_APPROVALS_DIR),
    indexText: readFileSync(join(repo, GOLDEN_INDEX_PATH), 'utf8'),
    model: readJson(repo, MODEL_PATH),
    components: readJson(repo, COMPONENTS_PATH),
    baselineFacts: { version: baseline.approved.version, asarSha: baseline.approved.asarSha },
    deviations: readJson(repo, DEVIATIONS_PATH),
    repo,
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const index = args.indexOf('--repo')
  const repo = resolve(index >= 0 ? args[index + 1] : ROOT)
  try {
    const result = verifyGoldenData(loadGoldenInputs(repo))
    if (!result.ok) {
      console.error(`✗ golden：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    const { stats } = result
    if (stats.total === 0) {
      // 4.1 只交付机器：0 样本是刻意状态，不得输出"全部通过"。
      console.log('· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）')
      process.exit(0)
    }
    const { byStatus, screenshots } = stats
    console.log(
      `✓ golden：${stats.total} 样本（approved ${byStatus.approved} / candidate ${byStatus.candidate} / `
      + `rejected ${byStatus.rejected} / superseded ${byStatus.superseded} / revoked ${byStatus.revoked}），`
      + `角色覆盖 ${stats.rolesCovered}/${stats.consumableRoles}，`
      + `截图 committed ${screenshots.committed} / local-only ${screenshots.localOnly} / `
      + `none ${screenshots.none} / unverified ${screenshots.unverified}`,
    )
  } catch (error) {
    console.error(`✗ golden：输入不可读（${error.message}）`)
    process.exit(2)
  }
}
