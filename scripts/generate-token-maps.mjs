/**
 * 从 docs/design-language/token-layers.json 生成令牌映射。
 *
 * 默认输出 JSON 到 stdout；--typescript 生成 src/client/zcode-tokens.generated.ts；
 * --out <path> 指定输出；--check 校验生成 TS、入口文件与 token 集合/值。
 * 本脚本不写 src/client/zcode-tokens.ts。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  CURRENT_GENERATED_TOKENS_PATH,
  CURRENT_TOKENS_PATH,
  MODEL_PATH,
  TOKEN_LAYERS_PATH,
  generateTokenMaps,
  renderTypeScript,
  tokenInventoryStats,
  validateTokenLayers,
  verifyGeneratedTypeScript,
} from './lib/token-layers.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const repo = resolve(argValue('--repo') ?? ROOT)
  const layers = JSON.parse(readFileSync(join(repo, TOKEN_LAYERS_PATH), 'utf8'))
  const model = JSON.parse(readFileSync(join(repo, MODEL_PATH), 'utf8'))
  const validation = validateTokenLayers({ layers, model })
  if (!validation.ok) {
    console.error(`✗ token-layers：${validation.errors.length} 项失败`)
    for (const error of validation.errors) console.error(`  · ${error}`)
    process.exit(1)
  }
  const generated = generateTokenMaps({ layers, model })
  const stats = tokenInventoryStats(layers)

  if (process.argv.includes('--check')) {
    const result = verifyGeneratedTypeScript({ repo, layers, model })
    if (!result.ok) {
      console.error(`✗ token-maps：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    console.log(`✓ token-maps：生成 TS 逐字节一致；${stats.total} token / primitive ${stats.byLayer.primitive} / semantic ${stats.byLayer.semantic} / component ${stats.byLayer.component} / compatibility ${stats.byLayer.compatibility} / 0 diff`)
  } else if (process.argv.includes('--typescript')) {
    const path = resolve(repo, argValue('--out') ?? CURRENT_GENERATED_TOKENS_PATH)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, renderTypeScript(generated))
    console.log(`✓ token-maps：已生成 ${path}`)
  } else {
    const out = argValue('--out')
    const json = `${JSON.stringify(generated, null, 2)}\n`
    if (out) {
      const path = resolve(repo, out)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, json)
      console.log(`✓ token-maps：已生成 ${path}`)
    } else {
      process.stdout.write(json)
    }
  }
}
