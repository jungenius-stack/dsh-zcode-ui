#!/usr/bin/env node
/**
 * ZCode 上游哈希哨兵（CODE-030 防线；2026-12-03 阶段 1.6 改为「批准 vs 观测」）。
 *
 * 为什么存在：本仓库所有「ZCode 真值」都取自装机 asar 的编译产物
 * （styles-BBAJDbtu.css 是其中唯一 styles 文件）。ZCode 自动更新后这份产物
 * 会被整个替换，而仓库里引用它的注释、断言、矩阵不会知道——上游静默回归
 * （CODE-030）就是这么积累的。
 *
 * 1.6 起只做一件事：把**批准记录**里的 asar SHA / styles 指纹与当前装机比对。
 *   - 一致 → PASS；
 *   - 不一致 → FAIL，明确输出「观测到上游变化，需人工裁决」，**不提示自动重刷**；
 *   - 本机没有装 ZCode（CI / 其他机器）→ NOT_APPLICABLE（exit 0）。
 *
 * 批准事实来自 docs/baselines/approvals/<日期>.json，不读 docs/baseline.json
 * 的实时字段（那里已不再保存本机观测）。
 */
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadApprovedFacts } from './lib/approved-baseline.mjs'

/** 允许测试用环境变量指向别的 asar（无 ZCode 模拟 / 不同上游模拟）。 */
export const ZCODE_ASAR = process.env.DCU_ZCODE_ASAR ?? '/Applications/ZCode.app/Contents/Resources/app.asar'
const STYLES_DIR = 'out/renderer/assets'

/**
 * 读取装机 asar 的观测快照：asar 全量 SHA、mtime、styles 文件指纹。
 * 最小 asar 读取（结构依据 design-language/audit-scripts/asar.mjs，已在多轮提取中验证）：
 * header JSON 长度在 offset 12，JSON 从 16 开始，data base = 8 + headerSize。
 * 文件不存在或不可读时返回 null（调用方按 NOT_APPLICABLE 处理）。
 */
export function readAsarSnapshot(asarPath = ZCODE_ASAR) {
  let buf
  try {
    buf = readFileSync(asarPath)
  } catch {
    return null
  }
  const jsonLen = buf.readUInt32LE(12)
  const headerSize = buf.readUInt32LE(4)
  const header = JSON.parse(buf.slice(16, 16 + jsonLen).toString('utf8'))
  const dataBase = 8 + headerSize
  const styles = []
  const walk = (node, prefix) => {
    if (node.files) for (const [name, child] of Object.entries(node.files)) walk(child, `${prefix}/${name}`)
    else if (prefix.includes(`${STYLES_DIR}/styles-`) && prefix.endsWith('.css')) {
      // 文件节点自身就是 node（size/offset 挂在叶子上），与 audit-scripts/asar.mjs 同构
      const off = dataBase + Number(node.offset)
      styles.push({
        path: prefix,
        size: node.size,
        sha256: createHash('sha256').update(buf.slice(off, off + node.size)).digest('hex'),
      })
    }
  }
  walk(header, '')
  let asarMtime = null
  try { asarMtime = statSync(asarPath).mtime.toISOString() } catch { /* asar 刚被替换的竞态：mtime 拿不到就记 null */ }
  return {
    asarSha256: createHash('sha256').update(buf).digest('hex'),
    asarMtime,
    styles,
  }
}

/** 兼容旧调用：只要 styles 列表。 */
export function readAsarStyles(asarPath = ZCODE_ASAR) {
  return readAsarSnapshot(asarPath)?.styles ?? null
}

/** 兼容旧调用：本机无 ZCode 时返回 null。 */
export function collectZcodeAsarStyles() {
  const snapshot = readAsarSnapshot()
  if (snapshot === null) return null
  return { files: snapshot.styles, asarMtime: snapshot.asarMtime }
}

/**
 * 纯比较：批准事实 vs 当前观测。返回 { ok, changes }。
 * 不读文件、不写文件，便于回归测试。
 */
export function compareApprovedSnapshot(approved, current) {
  const changes = []
  if (approved.asarSha !== current.asarSha256) {
    changes.push(`asar SHA：批准 ${approved.asarSha} / 当前 ${current.asarSha256}`)
  }
  const key = files => files.map(file => `${file.path}:${file.sha256}`).sort().join('|')
  if (key(approved.asarStyles) !== key(current.styles)) {
    const names = files => files.map(file => file.path.split('/').pop()).join(', ')
    changes.push(`styles 指纹：批准 ${names(approved.asarStyles)} / 当前 ${names(current.styles)}`)
  }
  return { ok: changes.length === 0, changes }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const current = readAsarSnapshot()

  if (current === null) {
    console.log(`NOT_APPLICABLE verify-asar-freshness：本机未装 ZCode（无 ${ZCODE_ASAR}），上游哨兵不适用`)
    process.exit(0)
  }

  let approved
  try {
    approved = loadApprovedFacts(root)
  } catch (error) {
    console.error(`FAIL verify-asar-freshness：批准基线不可用——${error.message}`)
    console.error('  处置：人工复核批准记录与批准基线；本脚本不会自动重刷。')
    process.exit(1)
  }

  const result = compareApprovedSnapshot(approved, current)
  if (!result.ok) {
    console.error('FAIL verify-asar-freshness：观测到上游变化，需人工裁决')
    for (const change of result.changes) console.error(`  · ${change}`)
    console.error('  处置：① 由人确认是否接受新上游；接受则另立批准记录，并重采受影响真值；')
    console.error('        ② 不接受则回退/固定 ZCode 版本。')
    console.error('  本脚本不会自动更新批准基线（禁止自动重刷）。')
    process.exit(1)
  }

  console.log(
    `PASS verify-asar-freshness：上游与批准基线一致（${current.styles.map(file => file.path.split('/').pop()).join(', ')}，`
    + `asar SHA ${current.asarSha256.slice(0, 12)}…，批准记录 ${approved.approval.id}）`,
  )
}
