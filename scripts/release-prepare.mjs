/**
 * 发布准备：构建 → 测试 → 打包。不部署、不推送、不打 tag。
 *
 * 这是 1.2 拆出的显式发布准备入口：
 *   - 产物来自 dist/，在隔离 staging 组装后 npm pack；
 *   - 不写仓库 lib/，不写活动部署位；
 *   - 任何一步失败即中止，不继续打包。
 *
 * 用法: node scripts/release-prepare.mjs [--out <dir>]
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packStaging } from './pack-staging.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')

function arg(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

function run(label, command, args) {
  console.log(`\n== ${label} ==`)
  const result = spawnSync(command, args, { cwd: REPO, stdio: 'inherit' })
  if (result.status !== 0) {
    console.error(`✗ ${label} 失败（exit ${result.status ?? 'unknown'}），中止发布准备。`)
    process.exit(result.status ?? 1)
  }
}

run('构建（npm run build）', 'npm', ['run', 'build'])
run('工具自测（npm run test:tools）', 'npm', ['run', 'test:tools'])
run('单元测试（npm run test:unit）', 'npm', ['run', 'test:unit'])
run('契约断言（tests/run-assertions.mjs）', process.execPath, ['tests/run-assertions.mjs'])
run('产物新鲜度（部署必须同步）', process.execPath, ['scripts/verify-bundle-freshness.mjs', '--require'])

const outDir = resolve(arg('--out') ?? join(REPO, 'dist-artifacts'))
const packed = packStaging({ repo: REPO, outDir })

const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const distClient = join(REPO, 'dist', 'client.js')
const libClient = join(REPO, 'lib', 'client.js')
if (existsSync(distClient) && existsSync(libClient) && sha(distClient) !== sha(libClient)) {
  console.warn('\n⚠ 仓库 lib/ 与 dist/ 不一致：本次发布包取自 dist/；如需更新仓库 lib/，运行 npm run sync:repo。')
}

console.log('\n✓ 发布准备完成（未部署、未推送、未打 tag）')
console.log(`  tarball: ${packed.tarball}`)
console.log(`  sha256: ${packed.sha256}`)
console.log(`  bytes: ${packed.bytes}`)
