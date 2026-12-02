import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HOST_ANCHOR_GROUPS, UNCHECKED_HOST_ANCHORS } from '../src/client/host-anchor-contract.ts'
import { extractHostSelectorAnchors, findUnregisteredHostSelectorAnchors, normalizeHostSelectorAnchor } from '../src/client/host-selector-scan.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const clientDir = join(root, 'src/client')
type Source = { name: string, text: string }
const collectSources = (dir: string, prefix = ''): Source[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const name = prefix + entry.name
  const full = join(dir, entry.name)
  if (entry.isDirectory()) return collectSources(full, name + '/')
  if (!/\.(?:ts|tsx)$/.test(entry.name)) return []
  if (name === 'host-anchor-contract.ts' || name === 'host-selector-scan.ts') return []
  return [{ name, text: readFileSync(full, 'utf8') }]
})
const sources = collectSources(clientDir)

const registered = new Set<string>([
  ...HOST_ANCHOR_GROUPS.flatMap(group => group.anchors.flatMap(extractHostSelectorAnchors)),
  ...UNCHECKED_HOST_ANCHORS.map(entry => normalizeHostSelectorAnchor(entry.anchor)),
])

const unregistered = findUnregisteredHostSelectorAnchors(sources, registered)
assert.deepEqual(
  unregistered,
  [],
  `源码里出现了未登记的宿主锚点：${unregistered.join(', ')}。`
  + ' 请加入 HOST_ANCHOR_GROUPS（前置条件可确定、要自检）或 UNCHECKED_HOST_ANCHORS（前置条件不确定、仅登记）。',
)

console.log(`✓ host-selector-contract: ${registered.size} 个登记锚点 / ${sources.length} 个源码文件，无未登记选择器`)
