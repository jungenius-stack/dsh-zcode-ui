/**
 * 校验 docs/ZCODE-DESIGN.md 与生成结果逐字节一致。
 *
 * 用法: node scripts/verify-zcode-design.mjs [--repo <path>]
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  BASELINE_FACTS_PATH,
  BASELINE_PATH,
  COMPONENTS_PATH,
  DEVIATIONS_PATH,
  MODEL_PATH,
  ZCODE_DESIGN_MD,
  renderZCodeDesign,
} from './generate-zcode-design.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

export function verifyZCodeDesignData({ rendered, committed }) {
  const errors = []
  if (committed === undefined) errors.push(`缺少生成物：${ZCODE_DESIGN_MD}`)
  else if (committed !== rendered) errors.push(`生成物漂移：${ZCODE_DESIGN_MD}（需重跑 scripts/generate-zcode-design.mjs）`)
  return { ok: errors.length === 0, errors }
}

export function verifyZCodeDesign({ repo = ROOT, path = ZCODE_DESIGN_MD } = {}) {
  const read = relative => readJson(join(repo, relative))
  const model = read(MODEL_PATH)
  const components = read(COMPONENTS_PATH)
  const deviations = read(DEVIATIONS_PATH)
  const baseline = read(BASELINE_PATH)
  const baselineFacts = read(BASELINE_FACTS_PATH)
  const sha = {
    model: sha256File(join(repo, MODEL_PATH)),
    components: sha256File(join(repo, COMPONENTS_PATH)),
    deviations: sha256File(join(repo, DEVIATIONS_PATH)),
    baseline: sha256File(join(repo, BASELINE_PATH)),
  }
  const rendered = renderZCodeDesign({ model, components, deviations, baseline, baselineFacts, sha })
  const absolute = join(repo, path)
  const committed = existsSync(absolute) ? readFileSync(absolute, 'utf8') : undefined
  return { ...verifyZCodeDesignData({ rendered, committed }), rendered, sha }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = verifyZCodeDesign({ repo: resolve(value('--repo') ?? ROOT), path: value('--path') })
    if (!result.ok) {
      console.error(`✗ zcode-design：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    console.log('✓ zcode-design：docs/ZCODE-DESIGN.md 与生成结果逐字节一致')
  } catch (error) {
    console.error(`✗ zcode-design：${error.message}`)
    process.exit(1)
  }
}
