/**
 * 3.2 防回退：生成 TS、兼容入口与 3.1 characterization 快照。
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { ZCODE_DARK, ZCODE_LIGHT, ZCODE_STRUCTURAL, renderTokenBlock } from '../src/client/zcode-tokens.ts'
import { verifyGeneratedTypeScript } from '../scripts/lib/token-layers.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const snapshot = JSON.parse(readFileSync(join(REPO, 'tests/fixtures/zcode-token-maps-3.1.json'), 'utf8'))
const maps = { ZCODE_LIGHT, ZCODE_DARK, ZCODE_STRUCTURAL }

function stableMaps(value) {
  return Object.fromEntries(Object.entries(value).map(([name, map]) => [name, Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)))]))
}

function renderHash(value) {
  const rendered = [
    renderTokenBlock(':root:root body', value.ZCODE_LIGHT),
    renderTokenBlock(':root:root body[data-ds-dark-theme]', value.ZCODE_DARK),
    renderTokenBlock(':root:root', value.ZCODE_STRUCTURAL),
    renderTokenBlock(':root:root body', value.ZCODE_STRUCTURAL),
  ].join('\n')
  return createHash('sha256').update(rendered).digest('hex')
}

function fixtureRepo(t, { generated = true, entrypoint } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'dcu-token-cutover-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const file of ['docs/design-language/token-layers.json', 'docs/design-language/model.json', 'src/client/zcode-tokens.ts']) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    copyFileSync(join(REPO, file), join(root, file))
  }
  if (entrypoint !== undefined) writeFileSync(join(root, 'src/client/zcode-tokens.ts'), entrypoint)
  if (generated) {
    mkdirSync(dirname(join(root, 'src/client/zcode-tokens.generated.ts')), { recursive: true })
    copyFileSync(join(REPO, 'src/client/zcode-tokens.generated.ts'), join(root, 'src/client/zcode-tokens.generated.ts'))
  }
  return root
}

test('三个映射与 3.1 snapshot 的 key/value 集合一致', () => {
  assert.deepEqual(stableMaps(maps), snapshot.maps)
  assert.equal(createHash('sha256').update(JSON.stringify(stableMaps(maps))).digest('hex'), snapshot.mapsSha256)
})

test('renderTokenBlock 输出 hash 与迁移前一致', () => {
  assert.equal(renderHash(maps), snapshot.renderTokenBlockSha256)
})

test('生成 TS 与提交文件逐字节一致，CLI --check 通过', () => {
  const layers = JSON.parse(readFileSync(join(REPO, 'docs/design-language/token-layers.json'), 'utf8'))
  const model = JSON.parse(readFileSync(join(REPO, 'docs/design-language/model.json'), 'utf8'))
  const result = verifyGeneratedTypeScript({ repo: REPO, layers, model })
  assert.equal(result.ok, true, result.errors.join('\n'))
  const cli = spawnSync(process.execPath, ['scripts/generate-token-maps.mjs', '--check'], { cwd: REPO, encoding: 'utf8' })
  assert.equal(cli.status, 0, cli.stdout + cli.stderr)
})

test('手改 zcode-tokens.generated.ts 任一值 → 红', (t) => {
  const root = fixtureRepo(t)
  const path = join(root, 'src/client/zcode-tokens.generated.ts')
  const source = readFileSync(path, 'utf8')
  const changed = source.replace(/#[0-9a-f]{6}/i, '#000000')
  assert.notEqual(changed, source)
  writeFileSync(path, changed)
  const layers = JSON.parse(readFileSync(join(root, 'docs/design-language/token-layers.json'), 'utf8'))
  const model = JSON.parse(readFileSync(join(root, 'docs/design-language/model.json'), 'utf8'))
  const result = verifyGeneratedTypeScript({ repo: root, layers, model })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('zcode-tokens.generated.ts 与生成结果不一致')), result.errors.join('\n'))
})

test('删除 zcode-tokens.generated.ts → 红', (t) => {
  const root = fixtureRepo(t, { generated: false })
  const layers = JSON.parse(readFileSync(join(root, 'docs/design-language/token-layers.json'), 'utf8'))
  const model = JSON.parse(readFileSync(join(root, 'docs/design-language/model.json'), 'utf8'))
  const result = verifyGeneratedTypeScript({ repo: root, layers, model })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('缺少生成文件')), result.errors.join('\n'))
})

test('zcode-tokens.ts 重新手写映射 → 红', (t) => {
  const source = readFileSync(join(REPO, 'src/client/zcode-tokens.ts'), 'utf8')
  const root = fixtureRepo(t, { entrypoint: `${source}\nexport const ZCODE_LIGHT: TokenMap = { '--regression': '#000000' }\n` })
  const layers = JSON.parse(readFileSync(join(root, 'docs/design-language/token-layers.json'), 'utf8'))
  const model = JSON.parse(readFileSync(join(root, 'docs/design-language/model.json'), 'utf8'))
  const result = verifyGeneratedTypeScript({ repo: root, layers, model })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('不得手写映射 ZCODE_LIGHT')), result.errors.join('\n'))
})
