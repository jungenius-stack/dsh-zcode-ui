/**
 * 黄金样本索引生成器（2026-12-06，阶段 4.1）。
 *
 * 读 docs/design-language/golden/samples/*.json，按 sampleId 升序重算 index.json。
 * 索引只存"样本集合的指纹"，不存时间戳——否则每次生成都漂移，--check 就失去意义。
 *
 * 用法:
 *   node scripts/generate-golden-index.mjs [--repo <path>]           # 写盘
 *   node scripts/generate-golden-index.mjs --check [--repo <path>]   # 只比对，漂移 exit 1
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const GOLDEN_DIR = 'docs/design-language/golden'
export const SAMPLES_DIR = `${GOLDEN_DIR}/samples`
export const INDEX_PATH = `${GOLDEN_DIR}/index.json`

const STATUSES = ['candidate', 'approved', 'rejected', 'superseded', 'revoked']
const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex')

/**
 * 从样本文件内容生成索引对象。纯函数，测试可直接调用。
 *
 * @param {Array<{path: string, text: string}>} sampleFiles
 * @returns {{index: object, errors: string[]}}
 */
export function buildGoldenIndex(sampleFiles = []) {
  const errors = []
  const samples = []
  const counts = { total: 0, candidate: 0, approved: 0, rejected: 0, superseded: 0, revoked: 0 }

  for (const file of sampleFiles) {
    let sample
    try {
      sample = JSON.parse(file.text)
    } catch (error) {
      errors.push(`${file.path}：不是合法 JSON（${error.message}）`)
      continue
    }
    if (typeof sample?.sampleId !== 'string' || sample.sampleId === '') {
      errors.push(`${file.path}：缺少 sampleId`)
      continue
    }
    if (!STATUSES.includes(sample.status)) {
      errors.push(`${file.path}：status 不合法（${JSON.stringify(sample.status)}）`)
      continue
    }
    samples.push({
      sampleId: sample.sampleId,
      status: sample.status,
      component: sample.component,
      state: sample.state,
      theme: sample.environment?.theme,
      viewport: sample.environment?.viewport,
      dpr: sample.environment?.dpr,
      sha256: sha256(file.text),
    })
    counts.total += 1
    counts[sample.status] += 1
  }

  samples.sort((a, b) => (a.sampleId < b.sampleId ? -1 : a.sampleId > b.sampleId ? 1 : 0))
  return {
    index: {
      schemaVersion: 1,
      source: SAMPLES_DIR,
      samples,
      counts,
    },
    errors,
  }
}

export function renderGoldenIndex(index) {
  return `${JSON.stringify(index, null, 2)}\n`
}

export function readGoldenInputs(repo = ROOT) {
  const directory = join(repo, SAMPLES_DIR)
  if (!existsSync(directory)) return []
  return readdirSync(directory)
    .filter(name => name.endsWith('.json'))
    .sort()
    .map(name => ({ path: join(directory, name), text: readFileSync(join(directory, name), 'utf8') }))
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const check = args.includes('--check')
  const index = args.indexOf('--repo')
  const repo = resolve(index >= 0 ? args[index + 1] : ROOT)
  try {
    const { index: built, errors } = buildGoldenIndex(readGoldenInputs(repo))
    if (errors.length > 0) {
      console.error(`✗ golden-index：${errors.length} 项无法索引`)
      for (const error of errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    const text = renderGoldenIndex(built)
    if (check) {
      const current = existsSync(join(repo, INDEX_PATH)) ? readFileSync(join(repo, INDEX_PATH), 'utf8') : ''
      if (current !== text) {
        console.error('✗ golden-index：index.json 与样本集合漂移（重跑 node scripts/generate-golden-index.mjs）')
        process.exit(1)
      }
      console.log(`✓ golden-index：${built.counts.total} 样本与 index.json 逐字节一致`)
      process.exit(0)
    }
    writeFileSync(join(repo, INDEX_PATH), text)
    console.log(`✓ golden-index：已写入 ${built.counts.total} 样本`)
  } catch (error) {
    console.error(`✗ golden-index：输入不可读（${error.message}）`)
    process.exit(2)
  }
}
