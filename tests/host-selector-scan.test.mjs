import test from 'node:test'
import assert from 'node:assert/strict'
import { extractHostSelectorAnchors, findUnregisteredHostSelectorAnchors, normalizeHostSelectorAnchor } from '../src/client/host-selector-scan.ts'

test('抽取块名、完整哈希前缀和带尾下划线模块名', () => {
  const source = `
    [class*="_composerHero"] [class$="_stack"] [class*=wXeviG_trigger]
    header.ST7X_W_header [class*=ST7X_W_crumbSeg] [class*="_surface_ri079"]
  `
  assert.deepEqual(extractHostSelectorAnchors(source), [
    '_composerHero', '_stack', 'wXeviG_trigger', 'ST7X_W_header', 'ST7X_W_crumbSeg', '_surface_ri079',
  ])
})

test('规范化只去尾下划线，不截断完整前缀', () => {
  assert.equal(normalizeHostSelectorAnchor('_header_'), '_header')
  assert.equal(normalizeHostSelectorAnchor('ST7X_W_'), 'ST7X_W')
  assert.equal(normalizeHostSelectorAnchor('wXeviG_trigger'), 'wXeviG_trigger')
})

test('未登记锚点被排序报告', () => {
  const sources = [{ name: 'a.ts', text: '[class*=zZz] [class*=wXeviG_trigger] [class*=_known]' }]
  assert.deepEqual(findUnregisteredHostSelectorAnchors(sources, new Set(['_known', 'wXeviG_trigger'])), ['zZz'])
})
