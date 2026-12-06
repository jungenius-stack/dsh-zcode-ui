/**
 * 活体采集的 22 个计算属性白名单（阶段 4.1）。
 *
 * 为什么单列一份而不是从脚本里 re-export：`scripts/zcode-live-capture.mjs`
 * 把 props 数组写在一段注入浏览器的模板字符串里，没法直接 import。
 * 两处口径必须一致，由 `tests/golden-samples.test.mjs` 用 AST/精确解析锁住：
 * 任何一边加减属性，都会让那条用例变红。
 *
 * 顺序即输出顺序，不要重排——黄金样本的 props 顺序与采集文件对齐才可逐项比对。
 */
export const CAPTURE_PROPS = [
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'color',
  'backgroundColor',
  'borderTopWidth',
  'borderTopColor',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'marginTop',
  'marginBottom',
  'gap',
  'opacity',
  'boxShadow',
  'outlineWidth',
]
