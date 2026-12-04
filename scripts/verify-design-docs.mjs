/**
 * 设计文档漂移校验（2026-12-04，阶段 2.4）。
 *
 * 重新生成四个文件到内存，与 docs/design-language/generated/ 下提交产物逐字节比较。
 * 任一文件缺失或手改即非零退出。
 *
 * 用法: node scripts/verify-design-docs.mjs [--repo <path>] [--generated-dir <path>]
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { GENERATED_FILES, generateDesignDocs, verifyDesignDocsData } from './lib/design-docs.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

export function verifyDesignDocs({ repo = ROOT, generatedDir } = {}) {
  const model = JSON.parse(readFileSync(join(repo, 'docs/design-language/model.json'), 'utf8'))
  const components = JSON.parse(readFileSync(join(repo, 'docs/design-language/components.json'), 'utf8'))
  const expected = generateDesignDocs({ model, components })
  const dir = generatedDir === undefined ? join(repo, 'docs/design-language/generated') : resolve(generatedDir)
  const generated = {}
  for (const name of GENERATED_FILES) {
    const path = join(dir, name)
    generated[name] = existsSync(path) ? readFileSync(path, 'utf8') : undefined
  }
  const result = verifyDesignDocsData({ generated, expected })
  return { ...result, metrics: expected.metrics, generatedDir: dir }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = verifyDesignDocs({
      repo: resolve(value('--repo') ?? ROOT),
      generatedDir: value('--generated-dir'),
    })
    if (!result.ok) {
      console.error(`✗ design-docs：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    const metrics = result.metrics
    console.log(
      `✓ design-docs：4 个文件与生成结果逐字节一致；角色 ${metrics.roles.totalRoles} / consumable ${metrics.roles.consumableRoles} / `
      + `applicable ${metrics.states.applicableStates} / full ${metrics.states.fullStates} / partial ${metrics.states.partialStates} / gaps ${metrics.states.gapCount}`,
    )
  } catch (error) {
    console.error(`✗ design-docs：${error.message}`)
    process.exit(1)
  }
}
