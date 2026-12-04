/**
 * 生成设计文档（2026-12-04，阶段 2.4）。
 *
 * 输入：docs/design-language/model.json + docs/design-language/components.json
 * 输出：docs/design-language/generated/{coverage.md,gaps.md,tokens.md,metrics.json}
 * 四个文件全部由脚本生成，禁止手改。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { generateDesignDocs } from './lib/design-docs.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const repo = resolve(argValue('--repo') ?? ROOT)
  const outDir = resolve(repo, argValue('--out') ?? 'docs/design-language/generated')
  const model = JSON.parse(readFileSync(join(repo, 'docs/design-language/model.json'), 'utf8'))
  const components = JSON.parse(readFileSync(join(repo, 'docs/design-language/components.json'), 'utf8'))
  const { metrics, files } = generateDesignDocs({ model, components })

  mkdirSync(outDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) writeFileSync(join(outDir, name), content)

  console.log(
    `✓ design-docs：${metrics.roles.totalRoles} 角色 / ${metrics.roles.consumableRoles} consumable / `
    + `${metrics.states.applicableStates} applicable / ${metrics.states.fullStates} full / ${metrics.states.partialStates} partial / `
    + `${metrics.states.gapCount} gaps`,
  )
  console.log(`  输出：${outDir}`)
}
