#!/usr/bin/env node
/**
 * 比较两份 zcode-live-capture.mjs 的 JSON，按语义角色输出差异。
 *
 * 用法：
 *   node scripts/compare-live-captures.mjs --zcode zcode-lab/.../zcode-plugins-live.json --dsh zcode-lab/.../dsh-settings.json
 *
 * 只比较有意义的语义属性；不比较窗口坐标、文本宽度或页面私有结构。
 * exit 0=全部达标，1=存在差异，2=输入/证据无效。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const RULES = {
  'settings-title': {
    styles: ['fontSize', 'lineHeight', 'fontWeight', 'letterSpacing', 'color'],
    geometry: ['h'],
  },
  'foreground': { styles: ['color'] },
}

const findItem = (capture, names) => {
  for (const name of names) {
    const item = capture.items.find(i => i.name === name)
    if (item?.found > 0) return { ...item, matchedName: name }
  }
  return null
}

export const compare = (zcode, dsh) => {
  const results = []
  for (const [role, rule] of Object.entries(RULES)) {
    const z = findItem(zcode, role === 'settings-title' ? ['settings-title'] : [role])
    const d = findItem(dsh, role === 'settings-title' ? ['settings-heading', 'settings-title'] : [role])
    if (!z || !d) {
      results.push({ role, status: 'MISSING', zcode: !!z, dsh: !!d })
      continue
    }
    const diffs = []
    for (const prop of rule.styles ?? []) {
      const zv = z.styles?.[prop]
      const dv = d.styles?.[prop]
      if (zv !== dv) diffs.push({ kind: 'style', prop, zcode: zv, dsh: dv })
    }
    for (const prop of rule.geometry ?? []) {
      const zv = z.geom?.[prop]
      const dv = d.geom?.[prop]
      if (zv !== dv) diffs.push({ kind: 'geometry', prop, zcode: zv, dsh: dv, tolerance: 0 })
    }
    results.push({ role, status: diffs.length ? 'DIFF' : 'PASS', zcode: z.matchedName, dsh: d.matchedName, diffs })
  }
  return results
}

const readCapture = path => {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (!Array.isArray(data.items)) throw new Error(`${path} 缺少 items 数组`)
  return data
}

const main = () => {
  const argv = process.argv.slice(2)
  const arg = (name, fallback) => {
    const i = argv.indexOf(name)
    return i >= 0 ? argv[i + 1] ?? fallback : fallback
  }
  const zcodePath = resolve(arg('--zcode', ''))
  const dshPath = resolve(arg('--dsh', ''))
  const outPath = arg('--out', '')
  if (!zcodePath || !dshPath) {
    console.error('usage: compare-live-captures.mjs --zcode <json> --dsh <json> [--out <json>]')
    process.exit(2)
  }

  try {
    const zcode = readCapture(zcodePath)
    const dsh = readCapture(dshPath)
    if (zcode.dpr !== dsh.dpr) throw new Error(`DPR 不一致：ZCode ${zcode.dpr} / DSH ${dsh.dpr}`)
    const results = compare(zcode, dsh)
    const report = {
      comparedAt: new Date().toISOString(),
      inputs: { zcode: zcodePath, dsh: dshPath },
      environment: {
        zcode: { viewport: zcode.viewport, dpr: zcode.dpr, htmlClass: zcode.htmlClass },
        dsh: { viewport: dsh.viewport, dpr: dsh.dpr, htmlClass: dsh.htmlClass },
      },
      results,
      ok: results.every(r => r.status === 'PASS'),
    }
    if (outPath) {
      mkdirSync(dirname(resolve(outPath)), { recursive: true })
      writeFileSync(resolve(outPath), JSON.stringify(report, null, 2) + '\n')
    }
    console.log(JSON.stringify(report, null, 2))
    process.exitCode = report.ok ? 0 : 1
  } catch (error) {
    console.error(`[FAIL] ${error.message}`)
    process.exitCode = 2
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
