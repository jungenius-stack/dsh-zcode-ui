import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { initializeComposerWidth, COMPOSER_MIN_WIDTH, COMPOSER_EDGE_BUDGET } from '../src/client/composer-width.ts'

/**
 * 宿主读取拖拽宽度偏好的 localStorage 键（宿主包 ConversationWidthControls.js 的 WIDTH_PREF_KEY）。
 *
 * 2026-12-07 核实（GLM 审计第 4 批）：活体 DSH 0.2.1-rc.2 的 localStorage 里确有此键，
 * 值为 1106.0078125（带小数，来自宿主自己的拖拽手柄）；宿主包常量同名。
 */
const HOST_WIDTH_PREF_KEY = 'dsh.conversation.contentWidth'

/**
 * 认键的假存储。旧假存储是 setItem: (_, value) 只接值、getItem 不看键——键名写错也不会红，
 * 「初始化写到宿主读取的那个键上」这件事此前没有任何断言能失败。
 */
function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  const setCalls: [string, string][] = []
  return {
    map,
    setCalls,
    storage: {
      getItem: (key: string): string | null => map.get(key) ?? null,
      setItem: (key: string, value: string): void => { setCalls.push([key, value]); map.set(key, value) },
    },
  }
}

describe('输入区初始宽度', () => {
  for (const initial of [null, '', 'invalid', '-1']) {
    it(`为未设置或无效偏好 ${initial} 初始化最窄宽度`, () => {
      const { map, setCalls, storage } = fakeStorage(initial === null ? {} : { [HOST_WIDTH_PREF_KEY]: initial })
      initializeComposerWidth(storage)
      expect(map.get(HOST_WIDTH_PREF_KEY)).toBe('640')
      // 只写这一个键：写偏到别的键上，宿主读不到，等于静默无效。
      expect(setCalls).toEqual([[HOST_WIDTH_PREF_KEY, '640']])
    })
  }
  it('保留用户拖拽后的宽度，重复启动也不重置', () => {
    const { map, setCalls, storage } = fakeStorage({ [HOST_WIDTH_PREF_KEY]: '860' })
    initializeComposerWidth(storage)
    initializeComposerWidth(storage)
    expect(map.get(HOST_WIDTH_PREF_KEY)).toBe('860')
    expect(setCalls).toEqual([])
  })
})

it('宿主拖拽边界或存储键变更时明确失败，避免两套宽度规则漂移', () => {
  const host = readFileSync(createRequire(import.meta.url).resolve('@deepseek-ai/dsh-client-ui-conversation/client'), 'utf8')
  // 存储键也是宿主契约的一部分：此前这里只比了两个数值常量，键名漂移不会被发现。
  expect(host.match(/const WIDTH_PREF_KEY = "([^"]+)";/)?.[1]).toBe(HOST_WIDTH_PREF_KEY)
  expect(Number(host.match(/const CONTENT_MIN = (\d+);/)?.[1])).toBe(COMPOSER_MIN_WIDTH)
  expect(Number(host.match(/const CONTENT_EDGE_BUDGET = (\d+);/)?.[1])).toBe(COMPOSER_EDGE_BUDGET)
})
