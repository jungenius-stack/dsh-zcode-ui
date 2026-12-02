import test from 'node:test'
import assert from 'node:assert/strict'
import { compare } from '../scripts/compare-live-captures.mjs'

const capture = items => ({ items })
const item = (name, styles = {}, geom = {}) => ({ name, found: 1, styles, geom })

test('语义角色一致时全部通过', () => {
  const zcode = capture([
    item('settings-title', { fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717' }, { h: 36 }),
    item('body', { color: '#171717' }),
    item('foreground', { color: '#171717' }),
    item('switch', { backgroundColor: '#000000', borderTopLeftRadius: '1.67772e+07px' }, { w: 32, h: 18 }),
  ])
  const dsh = capture([
    item('settings-heading', { fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717' }, { h: 36 }),
    item('body', { color: '#171717' }),
    item('foreground', { color: '#171717' }),
    item('switch', { backgroundColor: '#000000', borderTopLeftRadius: '1.67772e+07px' }, { w: 32, h: 18 }),
  ])
  const results = compare(zcode, dsh)
  assert.deepEqual(results.filter(r => r.status !== 'PASS'), [])
})

test('标题字号差异被报告', () => {
  const zcode = capture([item('settings-title', { fontSize: '30px' }, { h: 36 })])
  const dsh = capture([item('settings-heading', { fontSize: '18px' }, { h: 26 })])
  const result = compare(zcode, dsh).find(r => r.role === 'settings-title')
  assert.equal(result.status, 'DIFF')
  assert.ok(result.diffs.some(d => d.prop === 'fontSize'))
  assert.ok(result.diffs.some(d => d.prop === 'h'))
})

test('缺少活体证据时标记 MISSING，不假装通过', () => {
  const result = compare(capture([]), capture([])).find(r => r.role === 'settings-title')
  assert.equal(result.status, 'MISSING')
  assert.equal(result.zcode, false)
  assert.equal(result.dsh, false)
})
