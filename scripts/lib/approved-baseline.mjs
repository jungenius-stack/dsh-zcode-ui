/**
 * 批准基线的唯一读取入口（2026-12-03，阶段 1.6）。
 *
 * 目的：把「人批准过的静态事实」与「本机实时观测」彻底分开。
 *   - 批准记录：`docs/baselines/approvals/<日期>.json`，人工登记；
 *   - 批准基线：`docs/baselines/<批准记录里的 baseline>`（当前为 zcode-4.2.1.json）；
 *   - 证据清单：`<批准记录里的 evidenceManifest>`。
 *
 * 批准记录同时钉住后两者的 SHA-256。任何一方被改而未另立批准记录，
 * `loadApprovedFacts()` 直接抛错——这就是「批准基线被改但无批准记录 → 必红」。
 * 本模块**不写任何文件**，也不读本机 asar；观测由 verify-asar-freshness.mjs 负责。
 *
 * 2026-12-28（4.2.1 重定）：基线/证据路径不再硬编码，一律从最新批准记录读取。
 * `APPROVED_BASELINE` / `EVIDENCE_MANIFEST` 仅作「当前批准」的只读回退常量，
 * 读路径以 `loadApprovedFacts()` 返回为准。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const APPROVALS_DIR = 'docs/baselines/approvals'
export const APPROVED_BASELINE = 'docs/baselines/zcode-4.2.1.json'
export const EVIDENCE_MANIFEST = 'docs/baselines/evidence/2026-12-28/evidence-manifest.json'

const REQUIRED_FIELDS = [
  'schemaVersion',
  'approvalId',
  'approvedAt',
  'baseline',
  'baselineSha256',
  'evidenceManifest',
  'evidenceManifestSha256',
  'asar',
]

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

/** 取最新一份批准记录（按文件名日期排序）。没有记录时返回 null。 */
export function latestApproval(root) {
  const dir = join(root, APPROVALS_DIR)
  if (!existsSync(dir)) return null
  const names = readdirSync(dir).filter(name => name.endsWith('.json')).sort()
  if (names.length === 0) return null
  const name = names[names.length - 1]
  return {
    path: `${APPROVALS_DIR}/${name}`,
    data: JSON.parse(readFileSync(join(dir, name), 'utf8')),
  }
}

/**
 * 读取并校验批准事实。任何不一致都抛错，错误信息直接说明「需人工裁决」。
 */
export function loadApprovedFacts(root) {
  const approval = latestApproval(root)
  if (approval === null) {
    throw new Error(`缺少批准记录：${APPROVALS_DIR}/<日期>.json；批准基线不得无记录生效`)
  }
  const data = approval.data
  for (const field of REQUIRED_FIELDS) {
    if (data[field] === undefined) throw new Error(`批准记录 ${approval.path} 缺少 ${field}`)
  }
  if (data.schemaVersion !== 1) throw new Error(`批准记录 schemaVersion 必须是 1，实际 ${data.schemaVersion}`)
  if (!data.approvalId) throw new Error(`批准记录 ${approval.path} 的 approvalId 为空`)

  const baselinePath = join(root, data.baseline)
  if (!existsSync(baselinePath)) throw new Error(`批准基线不存在：${data.baseline}`)
  const actualBaselineSha = sha256File(baselinePath)
  if (actualBaselineSha !== data.baselineSha256) {
    throw new Error(
      `批准基线被改但无批准记录：${data.baseline} 当前 SHA-256 ${actualBaselineSha}，`
      + `批准记录是 ${data.baselineSha256}。需人工复核后另立批准记录，不得自动重刷`,
    )
  }

  const evidencePath = join(root, data.evidenceManifest)
  if (!existsSync(evidencePath)) throw new Error(`证据清单不存在：${data.evidenceManifest}`)
  const actualEvidenceSha = sha256File(evidencePath)
  if (actualEvidenceSha !== data.evidenceManifestSha256) {
    throw new Error(
      `证据清单被改但无批准记录：${data.evidenceManifest} 当前 SHA-256 ${actualEvidenceSha}，`
      + `批准记录是 ${data.evidenceManifestSha256}。需人工复核后另立批准记录，不得自动重刷`,
    )
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'))
  const evidence = JSON.parse(readFileSync(evidencePath, 'utf8'))
  const asar = data.asar
  if (!asar || typeof asar !== 'object') throw new Error(`批准记录 ${approval.path} 的 asar 不是对象`)
  if (!asar.version || !asar.sha256) throw new Error(`批准记录 ${approval.path} 的 asar.version / asar.sha256 为空`)
  if (!Array.isArray(asar.styles) || asar.styles.length === 0) {
    throw new Error(`批准记录 ${approval.path} 缺少 asar.styles 指纹（需人工裁决，不得自动重刷）`)
  }

  if (baseline.version !== asar.version) {
    throw new Error(`批准基线版本 ${baseline.version} 与批准记录 asar.version ${asar.version} 不一致`)
  }
  if (baseline.asarSha !== asar.sha256) {
    throw new Error(`批准基线 asarSha 与批准记录 asar.sha256 不一致`)
  }
  if (evidence.harvest?.version !== asar.version || evidence.harvest?.asarSha !== asar.sha256) {
    throw new Error('证据清单的 harvest 摘要与批准记录 asar 不一致')
  }
  if (!Array.isArray(evidence.files) || evidence.files.length === 0) {
    throw new Error('证据清单 files 为空')
  }
  if (!Array.isArray(evidence.roles) || evidence.roles.length === 0) {
    throw new Error('证据清单 roles 为空')
  }

  return {
    approval: {
      path: approval.path,
      id: data.approvalId,
      approvedAt: data.approvedAt,
      approvedBy: data.approvedBy ?? null,
    },
    baseline: data.baseline,
    version: baseline.version,
    asarSha: baseline.asarSha,
    verifiedOn: baseline.verifiedOn ?? null,
    evidence: {
      dir: dirname(data.evidenceManifest).split('\\').join('/'),
      manifest: data.evidenceManifest,
      manifestSha256: data.evidenceManifestSha256,
      files: evidence.files.length,
      roles: evidence.roles.length,
      capturedAt: evidence.capturedAt ?? null,
    },
    asarStyles: asar.styles,
    asarMtime: asar.mtime ?? null,
  }
}
