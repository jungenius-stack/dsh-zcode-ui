/**
 * 文档治理校验器（2026-12-04，阶段 2.6b-2b）。
 *
 * 检查生成物新鲜、旧矩阵退役、版本/peer 一致、过期规格、CI 状态、
 * 本地 Markdown 链接与阶段状态。纯数据函数便于回归注入篡改。
 *
 * 用法: node scripts/verify-doc-governance.mjs [--repo <path>]
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { verifyZCodeDesign } from './verify-zcode-design.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const GOVERNED_FILES = [
  'README.md',
  'README.zh-CN.md',
  'docs/HANDOFF.md',
  'docs/KNOWN-ISSUES.md',
  'CONTRIBUTING.md',
  'docs/COVERAGE-MATRIX.md',
  'docs/ZCODE-DESIGN.md',
  'docs/DEVIATIONS.md',
]
export const LINK_FILES = GOVERNED_FILES
const STALE_STRINGS = ['784px', '当前 2.2.1', '三个活宿主脚本', '17 个布局脚本']
const RETIREMENT_POINTERS = [
  'docs/design-language/generated/coverage.md',
  'docs/design-language/generated/gaps.md',
  'docs/design-language/generated/metrics.json',
  'docs/history/COVERAGE-MATRIX-v2.2.0.md',
]

function currentText(file, text) {
  if (file === 'docs/HANDOFF.md') return text.split('## 七、')[0]
  if (file === 'docs/KNOWN-ISSUES.md') return text.split('## 1. 断言套件现状')[0]
  return text
}

export function extractLocalLinks(text) {
  const links = []
  for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    let target = match[1].trim()
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue
    target = target.split('#')[0]
    if (target !== '') links.push(target)
  }
  return links
}

export function extractCiStatus(text) {
  for (const line of text.split('\n')) {
    if (!/\bCI\b/i.test(line)) continue
    const match = line.match(/\b(BLOCKED|PASS|NOT_APPLICABLE)\b/)
    if (match) return match[1]
  }
  return null
}

function resolveLink(repo, file, target) {
  return target.startsWith('/') ? join(repo, target) : resolve(dirname(join(repo, file)), target)
}

/** 纯数据校验；linkExists(file, target) 由调用方注入。 */
export function verifyDocGovernanceData({ texts, packageJson, zcodeDesignCheck, linkExists }) {
  const errors = []
  const stats = { files: Object.keys(texts).length, links: 0, linksPerFile: {}, ciStatuses: {}, version: packageJson.version, peer: packageJson.peerDependencies?.['@deepseek-ai/dsh-client-connection'] }

  if (!zcodeDesignCheck?.ok) {
    for (const error of zcodeDesignCheck?.errors ?? ['ZCODE-DESIGN 新鲜度校验失败']) errors.push(`ZCODE-DESIGN：${error}`)
  }

  const matrix = texts['docs/COVERAGE-MATRIX.md'] ?? ''
  if (!matrix.includes('已退役')) errors.push('COVERAGE-MATRIX 缺少“已退役”声明')
  if (!matrix.includes('不是真源')) errors.push('COVERAGE-MATRIX 缺少“不是真源”声明')
  for (const pointer of RETIREMENT_POINTERS) {
    if (!matrix.includes(pointer)) errors.push(`COVERAGE-MATRIX 缺少指针：${pointer}`)
  }

  for (const file of ['README.md', 'README.zh-CN.md', 'docs/HANDOFF.md']) {
    if (!(texts[file] ?? '').includes(packageJson.version)) errors.push(`${file} 未包含当前版本 ${packageJson.version}`)
  }

  const peer = packageJson.peerDependencies?.['@deepseek-ai/dsh-client-connection']
  if (!peer) errors.push('package.json 缺少 @deepseek-ai/dsh-client-connection peer 范围')
  for (const file of ['README.md', 'README.zh-CN.md']) {
    if (peer && !(texts[file] ?? '').includes(peer)) errors.push(`${file} 未包含当前 peer 范围 ${peer}`)
  }
  for (const file of GOVERNED_FILES) {
    if ((texts[file] ?? '').includes('>=0.1.6-alpha.2')) errors.push(`${file} 仍出现旧 peer 范围 >=0.1.6-alpha.2`)
  }

  for (const file of ['README.md', 'README.zh-CN.md', 'docs/HANDOFF.md', 'docs/KNOWN-ISSUES.md', 'CONTRIBUTING.md']) {
    const text = currentText(file, texts[file] ?? '')
    for (const stale of STALE_STRINGS) {
      if (text.includes(stale)) errors.push(`${file} 当前状态仍出现过期规格：${stale}`)
    }
  }

  for (const file of ['README.md', 'README.zh-CN.md', 'docs/HANDOFF.md', 'docs/KNOWN-ISSUES.md']) {
    const status = extractCiStatus(texts[file] ?? '')
    stats.ciStatuses[file] = status
    if (status === null) errors.push(`${file} 未提取到 CI 状态`)
  }
  const ciValues = [...new Set(Object.values(stats.ciStatuses))]
  if (ciValues.length !== 1) errors.push(`三处 CI 状态不一致：${JSON.stringify(stats.ciStatuses)}`)
  if (ciValues[0] !== 'BLOCKED') errors.push(`CI 当前应为 BLOCKED，实际 ${ciValues[0] ?? '（无）'}`)
  for (const file of ['README.md', 'README.zh-CN.md', 'docs/HANDOFF.md', 'docs/KNOWN-ISSUES.md']) {
    const text = texts[file] ?? ''
    if (!/workflow/i.test(text) || !/未推送|not been pushed|not pushed/i.test(text)) {
      errors.push(`${file} BLOCKED 理由缺少“未推送 / workflow scope”说明`)
    }
  }

  for (const file of LINK_FILES) {
    for (const target of extractLocalLinks(texts[file] ?? '')) {
      stats.links += 1
      stats.linksPerFile[file] = (stats.linksPerFile[file] ?? 0) + 1
      if (!linkExists(file, target)) errors.push(`${file} 本地链接失效：${target}`)
    }
  }

  const handoff = texts['docs/HANDOFF.md'] ?? ''
  if (!handoff.includes('阶段 2 完成')) errors.push('HANDOFF 缺少“阶段 2 完成”')
  if (!handoff.includes('阶段 3')) errors.push('HANDOFF 下一步未指向“阶段 3”')

  return { ok: errors.length === 0, errors, stats }
}

export function verifyDocGovernance({ repo = ROOT } = {}) {
  const texts = Object.fromEntries(GOVERNED_FILES.map(file => [file, readFileSync(join(repo, file), 'utf8')]))
  const packageJson = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'))
  const zcodeDesignCheck = verifyZCodeDesign({ repo })
  return verifyDocGovernanceData({
    texts,
    packageJson,
    zcodeDesignCheck,
    linkExists: (file, target) => existsSync(resolveLink(repo, file, target)),
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = verifyDocGovernance({ repo: resolve(value('--repo') ?? ROOT) })
    if (!result.ok) {
      console.error(`✗ doc-governance：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    console.log(`✓ doc-governance：${result.stats.files} 文件 / ${result.stats.links} 本地链接 / CI ${result.stats.ciStatuses['README.md']} / 版本 ${result.stats.version}`)
  } catch (error) {
    console.error(`✗ doc-governance：${error.message}`)
    process.exit(1)
  }
}
