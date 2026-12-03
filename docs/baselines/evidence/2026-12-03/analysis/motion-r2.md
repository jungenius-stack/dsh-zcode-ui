# motion-r2：ZCode 4.1.2 动效面深度开采（全量重扫 + 插件对齐裁决）

> 持续开采第 2 轮第 4 面（surface = `motion`，`state.cursor=3`）。生成口径：`catalog.json`
> 的 durations/easings 全量索引 + 采集批次内全部原始 CSS/JS（主样式表、`styles-CcuRr74i.js`、
> `visualize.css`、宿主各 chunk）+ 本仓 `src/client` 当前实现（排除 `.bak*`）。
> 硬约束遵守：只写 `analysis/` 下报告与 `state.json`；不改插件 src/tests/docs；不 git/npm publish；
> 不连 9224/9223；不删除任何报告或采集批次。
>
> 证据状态标记：✅已验证（本批文件可复跑）／⚠️部分验证（有局部证据，不能上升为通用规格）／
> ❓未查证（本批无证据，只写插件注释声称）／🛑被推翻（与 r1 结论冲突且新证据更可靠）。

---

## 0. 执行摘要（结论先行）

| # | 裁决 | 状态 | 关键证据（可复跑） |
|---:|---|---|---|
| 1 | **`catalog.json` 的 durations 不能直接当规格**：采集器正则 `\d+(?:\.\d+)?(?:ms|s)\b` 要求前导数字，`.15s` 被截成 `15s`、`.26s` 被截成 `26s`；同时 SVG path 数字串产生 `1.706s`/`706.802s` 伪值。原始 98 值/460 次；十进制安全重扫为 83 值/333 次，其中 `out/` 仅 72 值/232 次。 | ✅已验证 | `scripts/zcode-design-mine.mjs:79-91`；本报告 §1.2、附录 A.3、D.3 |
| 2 | **宿主通用过渡基线**：`:root` 的 `--default-transition-duration:.15s` + `--default-transition-timing-function:cubic-bezier(.4, 0, .2, 1)`；`.transition*` 与该组合绑定 34 次；`--ease-out` 另为 `cubic-bezier(0, 0, .2, 1)`，两者并存且不同。时长工具类只有 `.1s/.15s/.2s/.3s/.5s/.16s` 六档。 | ✅已验证 | 主样式表字符列 13664/13699、187064 起 34 处、194899–195240；附录 B.1/B.2 |
| 3 | **宿主确有专用动效族**：`--zcode-enter-*`（.26s / cubic-bezier(.16,1,.3,1)，2 处引用）、`--zcode-reveal-*`（.3s / ease-out，2 处引用）、`--wf-*`（`--wf-t-fast:.12s`、`-base:.16s`、`-enter:.2s`、`-ink:.32s`、`--wf-ease:cubic-bezier(.22,.61,.36,1)`、`--wf-beat:1.6s`，`--wf-ease` 被引用 **53** 次）；主样式表共 56 个 `@keyframes`。 | ✅已验证 | 主样式表字符列 464061–464835、471898；附录 B.1/B.4 |
| 4 | **r1 的「ZCode 侧没有等价 reduced-motion 机制」被推翻**：主样式表有 22 段 `prefers-reduced-motion`（16 段 reduce / 6 段 no-preference，逐段覆盖 zcode/wf/highspeed 族）；宿主 JS 有 4 个文件共 28 处 `prefers-reduced-motion`，含 reduce 时取消 `Element.animate()`。插件侧是「全局 0ms + 隐藏页通配」的不同实现，不是「宿主没有」。 | 🛑被推翻 | 附录 B.5、D.1、D.2；插件 `zcode-theme.ts:217-226` |
| 5 | **可核对一致的三档**：feedback 150ms / `cubic-bezier(.4,0,.2,1)` = 宿主默认过渡；move 200ms / `cubic-bezier(0,0,.2,1)` = 宿主 `duration-200 ease-out`（工作区侧栏 JS 原文）；collapse 300ms / CSS 关键字 `ease-in-out` = 宿主 `[data-zcode-collapsible-animate-close=true]` 的 `.3s ease-in-out forwards`。 | ✅已验证 | `zcode-theme.ts:131-138`；主样式表字符列 464981/465112；JS `@6342659`；附录 D.2 |
| 6 | **enter/exit/press 不是宿主通用档，但并非全无对应**：宿主任务分组布局 JS 确有 `{duration:150,easing:'cubic-bezier(0.2, 0, 0, 1)'}`（与插件 enter 曲线字面相同），宿主 CSS 的 `animate-in` 默认却是 `.15s ease`；插件 exit 的 `( .4,0,1,1 )` 与 press 90ms 在本批宿主中未找到通用定义（90ms 仅 1 次，用于 `wf-face-shake`）。结论：保留插件三档为自主设计，不要宣称"已对齐"。 | ⚠️部分验证 / ❓未查证（通用档） | 附录 D.1/D.2；主样式表字符列 84478/483665；复跑 `grep -n "90ms\|duration:150" out/renderer/assets/styles-BBAJDbtu.css out/renderer/assets/styles-CcuRr74i.js` |
| 7 | r1 的令牌引用复核：`--zcode-enter-duration` 2 次引用、`--zcode-reveal-duration` 2 次、`--default-transition-duration` 34 次均正确；**`--wf-ease` 是 53 次引用（54 次字符串命中），不是 r1 写的 50 次**。 | ✅已验证（r1 一处错误） | `grep -o` + postcss 双算，见 §2.3 |
| 8 | **插件自有、宿主无通用对应**：`--dcu-tw-anim-duration:100ms`（宿主 `.duration-100`=.1s 存在，但 `animate-in` 默认 .15s）；启动画面 0.72s/cubic-bezier(.22,1,.36,1)（宿主 CSS 有同曲线 4 次，但用途不同）；滚动动画 320–2200ms/3.2px·ms⁻¹/Chrome 采样曲线；`data-document-hidden` 通配（宿主本批 CSS/JS 中 0 命中，来源仅为插件注释引用）。 | ❓未查证（宿主对应实现） | `startup-splash.ts:20-34`、`scroll-anim.ts:29-53`、`zcode-theme.ts:217`；附录 D.1 的 0 命中行 |
| 9 | **可执行的最小对齐项只有 1 个**：把 `--dcu-wb-disclosure-duration/ease` 从借 move 档改为显式 200ms + `cubic-bezier(0,0,.2,1)` 语义更清楚（当前等价，非 defect）；其余不建议改。真要改代码属下一轮任务，本轮只写报告。 | ⚠️建议（非缺陷） | `CodexWorkspaceBrowser.tsx:322`；宿主侧栏 JS `@6342659`；沙箱 `visualize.css:1082/1098` |

---

## 1. 取证方法与口径

### 1.1 本轮实际读取的输入

- `analysis/catalog.json`：`processedAt=2026-12-01T17:05:23.318Z`、`filesScanned=3311`；
  `durations` 98 值/460 次、`easings` 29 值/855 次。
- `scripts/zcode-design-mine.mjs`（只读）：第 34–43 行给出扫描范围（全部 `.css` + `out/renderer/` 下全部 `.js`），
  第 45–54 行说明每个值只保留 3 个来源路径，第 79–91 行是时长/曲线正则。**没有修改该脚本。**
- 主样式表：`out/renderer/assets/styles-BBAJDbtu.css`（493,689 字节，单行压缩，7,833 条声明）。
- 宿主主 JS：`out/renderer/assets/styles-CcuRr74i.js`（7,294,778 字节，单行压缩）。
- 沙箱样式：`out/plugin-sandbox/visualize.css`（1,330 行）。
- 插件实现：`src/client` 当前 99 个 `.ts/.tsx/.css`（排除 14 个 `.bak` 文件）。

### 1.2 catalog 的时长口径缺陷（必须先讲，否则后面的计数全错）

采集器原文（`scripts/zcode-design-mine.mjs:79-80`）：

```js
const durationPattern = /\d+(?:\.\d+)?(?:ms|s)\b/g
const easingPattern = /cubic-bezier\([^)]*\)|\b(?:ease-in-out|ease-in|ease-out|linear|ease)\b/g
```

两个后果：

1. **前导点数值被截断**：`.15s` → `15s`、`.26s` → `26s`、`.3s` → `3s`、`.16s` → `16s`、
   `.12s` → `12s`、`.42s` → `42s`。因此 `catalog.signals.durations` 中 `15s × 47`、`26s × 3`、
   `42s × 7` 等**不是**"ZCode 有 15 秒/26 秒/42 秒的动效档"，而是 `.15s`/`.26s`/`.42s` 的残片
   （真正带前导 0 的 `0.15s` 才能被完整捕获，两者在表里并存）。
2. **SVG path 噪声**：`styles-CcuRr74i.js` 的 `<path d="…c.196-.88.478-1.381.802-1.706s.826-.606…">`
   中，`1.706` 后面紧跟曲线指令字母 `s`，正则把它读成 `1.706s`。同类还有 `706.802s`、
   `802s`、`3.704s`、`704.288s`。这些是坐标，不是时长；原文见附录 D.3。

修正口径（与采集器**同一文件集** 3,311 个文件，仅换正则）：

```
(?<![\w.-])(?:\d+(?:\.\d+)?|\.\d+)(?:ms|s)\b
```

结果：**83 个不同值 / 333 次命中**，其中 `out/` 下 **72 值 / 232 次**（其余来自 node_modules）。
`out/` 下出现 ≥3 次的真实值按次数排序：

| 值 | out/ 次数 | 主要来源（path:次数） |
|---|---:|---|
| `0s` | 29 | `out/renderer/assets/styles-BBAJDbtu.css:25` |
| `.15s` | 12 | 主样式表:12 |
| `120ms` | 12 | `previewPaneOfficeXlsxContent-DVV7f3jt.js:9`、`previewPaneOfficeLegacyDocContent-DWyLVp4D.js:3` |
| `.2s` / `.16s` | 9 / 9 | 主样式表:9 / 主样式表:9 |
| `1s` | 9 | 主样式表:4、主 JS:3 |
| `1.2s` | 7 | 主样式表:7 |
| `2s` | 7 | `katex` 3、主样式表 1（其余属内容渲染） |
| `.12s` / `.3s` / `.42s` | 6 / 6 / 6 | 主样式表:6 / :6 / :6 |
| `16s` / `1.706s`（噪声） | 6 / 6 | 主 JS 内 SVG path 数字 |
| `.18s` / `.52s` / `.5s` | 4 / 4 / 4 | 主样式表为主 |
| `150ms` / `200ms` | 3 / 3 | `out/plugin-sandbox/visualize.css` |

**结论**：规格级取值应取主样式表与沙箱 CSS 中的值；`catalog.json` 只作为"原始命中索引"使用，
其 `durations` 98 值不可直接引用为设计档位。easings 正则没有同类前导点问题，29 值/855 次可直接使用
（但来源同样混有 node_modules 与第三方图表库，见附录 A.2）。

硬约束相关复跑命令（在采集批次根目录执行）：

```
grep -n "durationPattern\|easingPattern" ../../../scripts/zcode-design-mine.mjs
grep -c "prefers-reduced-motion" out/renderer/assets/styles-BBAJDbtu.css          # 22
grep -c "data-document-hidden" out/renderer/assets/styles-BBAJDbtu.css            # 0
grep -n -o "1.706s" out/renderer/assets/styles-CcuRr74i.js | head -3              # SVG path
```

### 1.3 判定层级

- "宿主取值/次数"：以 postcss 对主样式表的声明遍历 + 十进制安全正则对全部文件复扫为准（附录 A/B）。
- "插件取值/次数"：以 `src/client` 当前文件逐行正则统计为准（附录 C）。
- "运行时是否真的生效"：本轮**没有**连接调试端口、没有启动/重启 ZCode，因此一律标 ❓未查证；
  插件注释声称的 ZCode 源文件若不在本批采集目录，也不升级为已验证。

---

## 2. ZCode 4.1.2 动效取值全量梳理

### 2.1 原始信号（catalog.json）

- `durations`：98 个值 / 460 次，全表（值 / 次数 / 最多 3 条来源路径）见 **附录 A.1**。
- `easings`：29 个值 / 855 次，全表见 **附录 A.2**。曲线的主要分布为
  `linear ×399`、`ease ×228`、`ease-out ×97`、`ease-in-out ×59`、`ease-in ×27`，
  其余 24 值为各种 `cubic-bezier(...)`（含宿主专用的 `.16,1,.3,1`、`.22,.61,.36,1`、`.45,0,.55,1` 等）。
- 十进制安全复扫全表（值 / 全部次数 / out 次数 / 来源）见 **附录 A.3**。

> 溯源纪律：`sources` 字段由采集器限制为每值最多 3 条（`scripts/zcode-design-mine.mjs:53`），
> 因此"表里没列出某路径"**不等于**"该路径没有此值"；本报告的零命中结论一律另附独立扫描命令。

### 2.2 主样式表：通用档与工具类（全部取自 postcss 声明，列 = 字符列）

`:root,:host`（字符列 13664–13700）：

```
--ease-out:                       cubic-bezier(0, 0, .2, 1)
--ease-in-out:                    cubic-bezier(.4, 0, .2, 1)
--animate-spin:                   spin 1s linear infinite
--animate-ping:                   ping 1s cubic-bezier(0, 0, .2, 1) infinite
--animate-pulse:                  pulse 2s cubic-bezier(.4, 0, .6, 1) infinite
--default-transition-duration:    .15s
--default-transition-timing-function: cubic-bezier(.4, 0, .2, 1)
```

通用过渡组合（`.transition` 起，字符列 187064；同类选择器共 34 条，逐条见附录 B.2）：

```
transition-timing-function: var(--tw-ease, var(--default-transition-timing-function))
transition-duration:        var(--tw-duration, var(--default-transition-duration))
```

时长/曲线工具类（字符列 194899–195678）：

| 类 | 值 | 类 | 值 |
|---|---|---|---|
| `.duration-100` | `.1s` | `.duration-150` | `.15s` |
| `.duration-200` | `.2s` | `.duration-300` | `.3s` |
| `.duration-500` | `.5s` | `.duration-\[160ms\]` | `.16s` |
| `.ease-\[cubic-bezier(0.34,1.56,0.64,1)\]` | `.34,1.56,.64,1` | `.ease-\[cubic-bezier(0.77,0,0.175,1)\]` | `.77,0,.175,1` |
| `.ease-in-out` | `var(--ease-in-out)` = `.4,0,.2,1` | `.ease-out` | `var(--ease-out)` = `0,0,.2,1` |
| `.ease-linear` | `linear` | `.animate-in` | `enter var(--tw-animation-duration,var(--tw-duration,.15s)) …`（默认 `.15s ease`） |

**注意两种"ease-in-out"并存**：`var(--ease-in-out)` = `cubic-bezier(.4,0,.2,1)`（Tailwind 变量），
CSS 关键字 `ease-in-out` = `cubic-bezier(.42,0,.58,1)`（浏览器默认）。插件 collapse 采用后者，
与 r1/night9 的勘误一致；两者数值不同，不能互换。

### 2.3 ZCode 专用族（r1 结论的逐项复核）

`:root`（字符列 464061 起）：

```
--zcode-reveal-duration:  .3s
--zcode-reveal-ease:      ease-out
--zcode-enter-duration:   .26s
--zcode-enter-ease:       cubic-bezier(.16, 1, .3, 1)
```

| 令牌 | 字符串总命中 | 声明 | `var()` 引用 | r1 所称 | 本轮裁决 |
|---|---:|---:|---:|---:|---|
| `--zcode-enter-duration` | 3 | 1 | 2 | 2 | ✅一致（`[data-zcode-stream-animate=true]`、`[data-zcode-chat-loading-animate=true]`） |
| `--zcode-enter-ease` | 3 | 1 | 2 | 2 | ✅一致 |
| `--zcode-reveal-duration` | 3 | 1 | 2 | 2 | ✅一致（`[data-zcode-reveal]` opacity、 `[data-zcode-reveal-marker]::marker` color） |
| `--zcode-reveal-ease` | 3 | 1 | 2 | 2 | ✅一致 |
| `--wf-ease` | 54 | 1 | **53** | 50 | 🛑r1 少算 3 次（`.wf-*` 组件族） |
| `--wf-beat` | 2 | 1 | 1 | — | `.wf-lamp-running` 的 `1.6s` 呼吸 |
| `--default-transition-duration` | 35 | 1 | 34 | 34 | ✅一致 |

复跑口径：`python3 -c "import re;s=open('out/renderer/assets/styles-BBAJDbtu.css').read();t='--wf-ease';print(len(re.findall(re.escape(t),s)),len(re.findall('var\\('+re.escape(t),s)))"` → `54 53`。

`.wf-motion`（字符列 471898）定义了工作流组件私有五档：

```
--wf-t-fast:.12s; --wf-t-base:.16s; --wf-t-enter:.2s; --wf-t-ink:.32s;
--wf-ease:cubic-bezier(.22, .61, .36, 1); --wf-beat:1.6s
```

`.zcode-draft-prompt-waterfall` 另用 `.26s cubic-bezier(.22, 1, .36, 1)`（字符列 463361）；
`.wf-fill-frame[data-fill-on=true]` 用 `.42s var(--wf-ease)`（字符列 477399）。
这些是组件私有值，不构成全局动效标度——r1 的这一核心判断依然成立。

### 2.4 关键帧与减少动效

- 主样式表 56 个 `@keyframes`：workflow 族 22 个（`wf-*`）、Tailwind/radix 基底 9 个
  （`spin/ping/pulse/enter/exit/accordion-down/up/collapsible-down/up`）、其余 25 个为 ZCode/highspeed/业务专用。
  全表（名称 + 关键帧数）见附录 B.4。
- 22 段 `prefers-reduced-motion`：逐段选择器与声明见附录 B.5。要点：
  - `[data-zcode-reveal]` / `[data-zcode-stream-animate=true]` / `[data-zcode-chat-loading-animate=true]`
    / `[data-zcode-collapsible-animate-close=true]` 在 reduce 下 `transition:none` / `animation:none`；
  - `.wf-*` 族整组在 reduce 下 `animation:none` + `transition:none`（附录 B.5 第 22 段）；
  - `.highspeed-*` 分享对话框在 reduce 下把入场动画改成静态终态（`clip-path:none;animation:none`）；
  - 宿主没有"把所有时长统一置 0"的全局令牌——这一点是插件 `--dcu-motion-*:0ms` 的**实现差异**，
    不是"宿主无 reduce 支持"。

### 2.5 宿主 JS 中的动效常量（与 CSS 不同层，不能混为一套档位）

`out/renderer/assets/styles-CcuRr74i.js` 中可核对的自有界面片段：

| 位置（字符偏移） | 常量 | 所属用途 | 与插件关系 |
|---:|---|---|---|
| 6342659 | `duration-200 ease-out transition-[width,opacity] motion-reduce:transition-none` | 工作区侧栏面板 | 与插件 move 档一致；宿主另有 `motion-reduce:transition-none` |
| 2607720 | `{duration:150,easing:'cubic-bezier(0.2, 0, 0, 1)'}` | 任务分组布局 FLIP | 与插件 enter 曲线字面相同，但只是局部 JS |
| 2019880 | `{duration:200,easing:'ease'}` | 拖拽排序 | 插件无对应交互 |
| 1737160 | `{duration:150,easing:'ease-out'}` | Web Animations 缩放入场 | 与插件 feedback 档曲线一致 |
| 4783357 | `{duration:280,easing:'ease-out'}` | Web Animations 位移动画 | 插件无 280ms 档 |
| 3575018 | `{duration:420+e%3*35,easing:'cubic-bezier(0.2, 0.8, 0.2, 1)'}` | 粒子退场 | 插件无对应 |
| 1143806 / 2566291 | `matchMedia('(prefers-reduced-motion: reduce)')` / `animations.cancel()` | 运行期 reduce 判定 | 插件也有 JS 分支（`scroll-anim.ts:94` 等），语义一致 |
| 全 `out/` | `data-document-hidden` **0 命中** | — | 插件的隐藏页暂停目前仅依据注释所引上游文件，本批未采到（❓未查证） |

其他 JS 计数：`.animate()` 16 次/5 文件、`duration:<数字>` 34 次/7 文件、`easing:<字面量>`
16 次/6 文件；逐文件分布与原文切片见附录 D.1/D.2。图表库（`chart-*`、`pptxRendererPreviewEngine-*`）
的 `duration:1e3/ease`、`300/cubicOut` 属第三方渲染配置，不应拿来做插件动效基线。

`out/plugin-sandbox/visualize.css` 另有两条与插件直接相关的宿主值：
`:1001-1004` 表单控件 `150ms` 三属性过渡；`:1082/:1098` switch 背景与拇指 `200ms cubic-bezier(0,0,.2,1)`。
这与插件 feedback/move 两档同构，可作为第二条独立旁证。

---

## 3. 插件 `src/client` 当前实现（逐项可核对）

### 3.1 令牌定义（`zcode-theme.ts:123-145`）

| 档 | duration | easing | 宿主可核对对应 |
|---|---|---|---|
| feedback | `150ms` | `cubic-bezier(.4,0,.2,1)` | `--default-transition-*` ✅ |
| move | `200ms` | `cubic-bezier(0,0,.2,1)` | `duration-200 ease-out` / 侧栏 JS ✅ |
| collapse | `300ms` | `cubic-bezier(.42,0,.58,1)`（CSS 关键字 ease-in-out） | `[data-zcode-collapsible-animate-close=true]` `.3s ease-in-out` ✅ |
| enter | `150ms` | `cubic-bezier(.2,0,0,1)` | 宿主局部 JS 同曲线 ⚠️；CSS `animate-in` 默认 `.15s ease` 不同 |
| exit | `150ms` | `cubic-bezier(.4,0,1,1)` | 本批无通用对应 ❓ |
| press | `90ms` | `cubic-bezier(.2,0,0,1)` | 本批 `90ms` 仅 1 次、用于 `wf-face-shake` ❓ |

另有 `--dcu-tw-anim-duration:100ms`（`zcode-theme.ts:378`，reduce 归零在 `:379`），
供菜单/归档确认等"Tailwind 100ms 档"动画使用；`.dcu-spin{animation:dcu-spin 1s linear infinite}`
与 `@keyframes dcu-spin`（`:185/:203`）字面复刻宿主 `--animate-spin`。

### 3.2 消费点统计（当前文件，按 token）

| token | 总命中（ duration+ease 同行计 2） | `zcode-theme.ts` 内 | 真实消费点 |
|---|---:|---:|---:|
| `--dcu-motion-feedback` | 87 | 9 | 78 |
| `--dcu-motion-move` | 40 | 3 | 37 |
| `--dcu-motion-enter` | 28 | 3 | 25 |
| `--dcu-motion-exit` | 11 | 3 | 8 |
| `--dcu-motion-collapse` | 9 | 3 | 6 |
| `--dcu-motion-press` | 5 | 3 | 2 |

逐条 `file:line` 见附录 C.1。插件共有 22 个不同 `@keyframes` 名（附录 C.2）、
60 种 animation/transition 声明值 / 104 次（附录 C.3）、35 行 reduce/document-hidden 相关命中（附录 C.4）。

### 3.3 与宿主的实现差异（只列可核对的）

| 维度 | 宿主 4.1.2 | 插件 src/client | 差异性质 |
|---|---|---|---|
| 默认过渡曲线 | `--default-transition-timing-function:.4,0,.2,1`（Tailwind `--ease-in-out`） | feedback `.4,0,.2,1` | ✅一致 |
| 位移曲线 | `--ease-out:0,0,.2,1`、侧栏 `duration-200 ease-out` | move `200ms/0,0,.2,1` | ✅一致 |
| 折叠 | 组件上写死 `.3s ease-in-out forwards` | 令牌 collapse `300ms/.42,0,.58,1` | ✅数值一致（实现层级不同：宿主字面量、插件令牌） |
| 流式文字入场 | `.26s var(--zcode-enter-ease)` 双选择器 | 插件未对齐，enter 为 `150ms/.2,0,0,1` | ℹ️有意不对齐：r1 已裁决该值属流式文字私有 |
| reduce | CSS 22 段逐组件停动画 + JS `matchMedia` 取消动画 | root 六档时长归 0 + 逐元素 `animation:none` +  infinites 停帧 | ⚠️实现不同但目标一致；插件更全局，宿主更局部精确 |
| 隐藏页 | 本批 CSS/JS 0 命中 | `html[data-document-hidden] *{transition:none!important;animation:none!important}`（`zcode-theme.ts:217`） | ❓插件注释所引上游文件未入本批 |
| 滚动动画 | 本批未见等价插件式 JS 滚动缓动 | 320–2200ms、3.2px/ms、21 点 Chrome 采样曲线（`scroll-anim.ts:29-53`） | ℹ️插件自有交互补偿，不属 ZCode 设计档 |
| 启动层 | 本批主 CSS 未见 `#loading`/`.dcu-splash` 等价规则 | 0.72s `cubic-bezier(.22,1,.36,1)`、160ms ease 淡出、500ms remove、3s 硬上限 | ❓仅插件注释声称复刻；宿主 CSS 中同曲线 4 次但用途不同 |

### 3.4 可执行的对齐建议（按优先级；本轮不改代码）

1. **P2 · 澄清而非改值**：`CodexWorkspaceBrowser.tsx:322` 的
   `--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration); --dcu-wb-disclosure-ease:var(--dcu-motion-move-ease)`
   当前等价于宿主 switch 的 `200ms cubic-bezier(0,0,.2,1)`（沙箱 CSS:1082/1098）。
   建议加注释注明该等价证据（`out/plugin-sandbox/visualize.css:1082`），不要新增 200ms 令牌。
2. **P2 · 文档纠正**：把 r1 中 `--wf-ease` "50 次引用"更正为 53 次；把 r1 的"ZCode 侧没有等价
   reduced-motion 机制"更正为"宿主有 22 段 CSS + JS matchMedia，但无全局 0ms 令牌"。
3. **P3 · 不建议对齐的项**：不要拿 `--zcode-enter-duration:.26s` 去改插件 enter（流式文字私有）；
   不要把宿主 `.16s`/`duration-[160ms]` 当插件 press 档（宿主该值仅为 `.duration-[160ms]` 工具类）；
   不要按 catalog 的 `15s × 47` 去设任何长时长。
4. **P3 · 待查证后再动**：启动层、滚动条自动隐藏（`IDLE_MS=1000`/`FADE_MS=200`）、
   隐藏页暂停的宿主原文件都不在本批 out/ 中；若需 1:1 复核，须先补采这些上游文件，
   本轮按 ❓未查证处理，不提出改值建议。

---

## 4. 未查证清单（诚实边界）

| 问题 | 为什么不能判定 | 最低补证方式 |
|---|---|---|
| 插件启动层 0.72s / 160ms / 500ms / 3s 是否与宿主 `#loading` 逐字一致 | 本批主 CSS/JS 中无 `#loading` 规则，`startup-splash.ts` 只有插件侧注释 | 补采宿主启动页 HTML/CSS 或活体页面快照 |
| 宿主是否有 `data-document-hidden` 机制 | 本批 CSS 与 2818 个 JS 中 `data-document-hidden` 0 命中（附录 D.1） | 补采 `styles.css:84-92` 所在包或活体 DOM |
| 宿主滚动条自动隐藏是否确为 1000ms idle + 200ms ease | 本批 JS 中 `duration:200,easing:'ease'` 只命中拖拽排序，非滚动条 | 补采对应宿主模块或活体性能录制 |
| `--dcu-motion-exit` / `press` 是否有宿主通用档 | 本批没有通用定义；`90ms` 只出现 1 次且属 `wf-face-shake` | 补采其他 ZCode 包/版本做交叉比对 |
| 运行时是否真的使用上述档位（主题切换、reduce、长会话） | 本轮明令禁止连 9224/9223、禁止启动 ZCode | 由用户在允许调试端口的轮次单独取证 |

---

## 5. 本轮结论

动效面上，插件的三条主档（feedback / move / collapse）与 ZCode 4.1.2 可逐项核对一致，
r1 的"动效无需修改"总判断仍然成立；但 r1 的两处取证细节被本轮推翻：`--wf-ease` 实为 53 次引用，
且宿主并非没有 reduced-motion（22 段 CSS + JS 运行期判定）。更根本的问题是 catalog 的时长正则
会截断前导小数点并被 SVG path 污染，后续任何跨面引用 durations 都必须用本报告的修正表。

下一轮：`surface = geometry`（cursor 4，round 2），核对间距、圆角、边框与阴影令牌，
并复查 r1 的几何结论是否同样受采集器口径影响。

---

# 附录


## 附录 A：catalog.json 原始动效信号（全量，不删值）

- 采集时间：`2026-12-01T17:05:23.318Z`；扫描文件数：`3311`。
- `sources` 是采集器每个值最多保留 3 个来源路径（脚本第 53 行），不是全量来源。
- `count` 是正则在全部扫描文本上的命中数，含 JS 字符串与 SVG 路径噪声；见 §1.2。

### A.1 durations（98 值 / 460 次）

| # | value | count | sources（最多 3） |
|---:|---|---:|---|
| 1 | `0s` | 54 | `node_modules/rrweb/dist/style.css`<br>`node_modules/rrweb/dist/style.min.css`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css` |
| 2 | `2s` | 47 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`node_modules/playwright-core/lib/vite/htmlReport/report.css`<br>`node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| 3 | `15s` | 21 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css` |
| 4 | `1s` | 19 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`<br>`node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css` |
| 5 | `5s` | 19 | `node_modules/tw-animate-css/dist/tw-animate-prefix.css`<br>`node_modules/tw-animate-css/dist/tw-animate.css`<br>`out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| 6 | `12s` | 18 | `out/renderer/assets/drama-3rsgF0OT.js`<br>`out/renderer/assets/katex-Ba_XwKQ9.js`<br>`out/renderer/assets/message-circle-CUlF8yaX.js` |
| 7 | `3s` | 16 | `node_modules/tw-animate-css/dist/tw-animate-prefix.css`<br>`node_modules/tw-animate-css/dist/tw-animate.css`<br>`out/renderer/assets/banknote-arrow-down-CJ0GiMDs.js` |
| 8 | `16s` | 15 | `out/renderer/assets/angry-DvS_FFft.js`<br>`out/renderer/assets/cake-WeBfuHTh.js`<br>`out/renderer/assets/frown-DClUxYMq.js` |
| 9 | `8s` | 13 | `out/renderer/assets/balloon-BO0ExrhV.js`<br>`out/renderer/assets/bath-DG3OIVwC.js`<br>`out/renderer/assets/boom-box-BKlXO1Av.js` |
| 10 | `1.706s` | 13 | `out/renderer/assets/styles-CcuRr74i.js` |
| 11 | `120ms` | 12 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js`<br>`out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| 12 | `9s` | 8 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`out/renderer/assets/align-vertical-distribute-end-BxSw4ftl.js`<br>`out/renderer/assets/align-vertical-distribute-start-Bnso6905.js` |
| 13 | `1ms` | 8 | `node_modules/tw-animate-css/dist/tw-animate-prefix.css`<br>`node_modules/tw-animate-css/dist/tw-animate.css` |
| 14 | `42s` | 7 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`out/renderer/assets/styles-BBAJDbtu.css` |
| 15 | `18s` | 7 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`out/renderer/assets/styles-BBAJDbtu.css` |
| 16 | `7s` | 7 | `node_modules/tw-animate-css/dist/tw-animate-prefix.css`<br>`node_modules/tw-animate-css/dist/tw-animate.css`<br>`out/renderer/assets/git-merge-conflict-Bch20GbH.js` |
| 17 | `1.2s` | 7 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 18 | `3.704s` | 7 | `out/renderer/assets/styles-CcuRr74i.js` |
| 19 | `802s` | 7 | `out/renderer/assets/styles-CcuRr74i.js` |
| 20 | `0.5s` | 6 | `node_modules/@xyflow/react/dist/base.css`<br>`node_modules/@xyflow/react/dist/style.css`<br>`node_modules/pdfjs-dist/legacy/web/pdf_viewer.css` |
| 21 | `4s` | 6 | `out/renderer/assets/dollar-sign-BPVc6S6v.js`<br>`out/renderer/assets/hotel-Dvzq4gon.js`<br>`out/renderer/assets/image-minus-DDEt_-44.js` |
| 22 | `706.802s` | 6 | `out/renderer/assets/styles-CcuRr74i.js` |
| 23 | `0.2s` | 5 | `node_modules/rrweb/dist/style.css`<br>`out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| 24 | `10s` | 5 | `out/renderer/assets/c4Diagram-AHTNJAMY-CJ_2HmeM.js`<br>`out/renderer/assets/car-7dF0PXFf.js`<br>`out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js` |
| 25 | `150ms` | 4 | `node_modules/streamdown/styles.css`<br>`out/plugin-sandbox/visualize.css` |
| 26 | `6s` | 4 | `out/renderer/assets/fish-CpubffqD.js`<br>`out/renderer/assets/styles-BBAJDbtu.css`<br>`out/renderer/assets/train-front-CpucNn7a.js` |
| 27 | `1806ms` | 4 | `out/renderer/assets/image-upscale-BRKfN3BA.js`<br>`out/renderer/assets/mars-CPeSMiCA.js`<br>`out/renderer/assets/scaling-DUGbrcPn.js` |
| 28 | `52s` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 29 | `704.288s` | 4 | `out/renderer/assets/styles-CcuRr74i.js` |
| 30 | `100ms` | 3 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`<br>`node_modules/pdfjs-dist/web/pdf_viewer.css`<br>`out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| 31 | `200ms` | 3 | `out/plugin-sandbox/visualize.css`<br>`out/renderer/assets/styles-CcuRr74i.js` |
| 32 | `2.5s` | 3 | `out/renderer/assets/baby-BmoEuJyf.js`<br>`out/renderer/assets/egg-fried-epz1iFSt.js`<br>`out/renderer/assets/katex-Ba_XwKQ9.js` |
| 33 | `773s` | 3 | `out/renderer/assets/badge-question-mark-VJDoexCl.js`<br>`out/renderer/assets/circle-question-mark-BRK0QaHX.js`<br>`out/renderer/assets/message-circle-question-mark-C7_728Y1.js` |
| 34 | `21s` | 3 | `out/renderer/assets/cat-DQG0CXll.js`<br>`out/renderer/assets/parentheses-B0dC6TSW.js`<br>`out/renderer/assets/variable-D21dyMyq.js` |
| 35 | `26s` | 3 | `out/renderer/assets/katex-Ba_XwKQ9.js`<br>`out/renderer/assets/styles-BBAJDbtu.css` |
| 36 | `46s` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 37 | `23s` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 38 | `1.8s` | 3 | `out/renderer/assets/styles-BBAJDbtu.css`<br>`out/renderer/assets/styles-CcuRr74i.js` |
| 39 | `1.6s` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 40 | `32s` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 41 | `400ms` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`<br>`node_modules/pdfjs-dist/web/pdf_viewer.css` |
| 42 | `0.05s` | 2 | `node_modules/rrweb/dist/style.css` |
| 43 | `0.25s` | 2 | `node_modules/rrweb/dist/style.css` |
| 44 | `05s` | 2 | `node_modules/rrweb/dist/style.min.css` |
| 45 | `25s` | 2 | `node_modules/rrweb/dist/style.min.css` |
| 46 | `0ms` | 2 | `node_modules/streamdown/styles.css`<br>`out/renderer/assets/option-ChqJVBAm.js` |
| 47 | `75ms` | 2 | `node_modules/tw-animate-css/dist/tw-animate-prefix.css`<br>`node_modules/tw-animate-css/dist/tw-animate.css` |
| 48 | `1.25s` | 2 | `node_modules/tw-animate-css/dist/tw-animate-prefix.css`<br>`node_modules/tw-animate-css/dist/tw-animate.css` |
| 49 | `11s` | 2 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 50 | `75.5s` | 2 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 51 | `10.5s` | 2 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 52 | `160ms` | 2 | `out/renderer/assets/styles-BBAJDbtu.css`<br>`out/renderer/assets/styles-CcuRr74i.js` |
| 53 | `1.04s` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 54 | `72s` | 2 | `out/renderer/assets/styles-CcuRr74i.js` |
| 55 | `1.5s` | 2 | `out/renderer/assets/styles-CcuRr74i.js` |
| 56 | `22.625s` | 2 | `out/renderer/assets/styles-CcuRr74i.js` |
| 57 | `14s` | 1 | `out/renderer/assets/calendars-BZrE8lCn.js` |
| 58 | `3.2s` | 1 | `out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js` |
| 59 | `50s` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| 60 | `20s` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| 61 | `60s` | 1 | `out/renderer/assets/cookie-YpKKWgNl.js` |
| 62 | `51s` | 1 | `out/renderer/assets/delete-B6lheAqT.js` |
| 63 | `5.5s` | 1 | `out/renderer/assets/droplet-DZjV4_oW.js` |
| 64 | `41s` | 1 | `out/renderer/assets/flower-2-Isc1Oe2F.js` |
| 65 | `467s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 66 | `422s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 67 | `1013.1s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 68 | `39s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 69 | `13s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 70 | `64s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 71 | `33s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 72 | `7.5s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 73 | `103s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 74 | `141s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 75 | `277.2s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 76 | `66.8s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 77 | `6.5s` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| 78 | `1.45s` | 1 | `out/renderer/assets/plane-landing-tNuLxzqe.js` |
| 79 | `96s` | 1 | `out/renderer/assets/siren-CS4QWK4Z.js` |
| 80 | `444s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 81 | `24ms` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 82 | `45s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 83 | `56s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 84 | `60ms` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 85 | `240s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 86 | `1.15s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 87 | `1.4s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 88 | `2.4s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 89 | `36s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 90 | `24s` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 91 | `90ms` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 92 | `27s` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| 93 | `250ms` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| 94 | `29s` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| 95 | `58s` | 1 | `out/renderer/assets/swords-BBePCAaR.js` |
| 96 | `22s` | 1 | `out/renderer/assets/tangent-BO2-6WzO.js` |
| 97 | `74s` | 1 | `out/renderer/assets/vector-square-CgA7ImnV.js` |
| 98 | `57s` | 1 | `out/renderer/assets/watch-BcAUSM47.js` |

### A.2 easings（29 值 / 855 次）

| # | value | count | sources（最多 3） |
|---:|---|---:|---|
| 1 | `linear` | 399 | `node_modules/@xyflow/react/dist/base.css`<br>`node_modules/@xyflow/react/dist/style.css`<br>`node_modules/highlight.js/styles/gradient-dark.css` |
| 2 | `ease` | 228 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`node_modules/streamdown/styles.css`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css` |
| 3 | `ease-out` | 97 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`<br>`node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css` |
| 4 | `ease-in-out` | 59 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`<br>`node_modules/pdfjs-dist/web/pdf_viewer.css`<br>`node_modules/rrweb/dist/style.css` |
| 5 | `ease-in` | 27 | `out/renderer/assets/chart-LsLLVFPz.js`<br>`out/renderer/assets/css-BnjeMrZN.js`<br>`out/renderer/assets/css-DYLIO3B8.js` |
| 6 | `cubic-bezier(0.22, 1, 0.36, 1)` | 6 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| 7 | `cubic-bezier(.45,0,.55,1)` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 8 | `cubic-bezier(.22,1,.36,1)` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 9 | `cubic-bezier(.34,1.56,.64,1)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 10 | `cubic-bezier(.33,0,.16,1)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 11 | `cubic-bezier(0, 0, 0.2, 1)` | 2 | `out/plugin-sandbox/visualize.css` |
| 12 | `cubic-bezier(0, 0, .2, 1)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 13 | `cubic-bezier(.4, 0, .2, 1)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 14 | `cubic-bezier(.77,0,.175,1)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 15 | `cubic-bezier(.23,1,.32,1)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 16 | `cubic-bezier(0.2, 0, 0, 1)` | 2 | `out/renderer/assets/styles-CcuRr74i.js` |
| 17 | `cubic-bezier(.12,.72,.22,1)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| 18 | `cubic-bezier(.2,.8,.2,1)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| 19 | `cubic-bezier(0.77,0,0.175,1)` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| 20 | `cubic-bezier(0.23,1,0.32,1)` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| 21 | `cubic-bezier(.4, 0, .6, 1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 22 | `cubic-bezier(.22, 1, .36, 1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 23 | `cubic-bezier(.16, 1, .3, 1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 24 | `cubic-bezier(.16,1,.3,1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 25 | `cubic-bezier(.65,0,.35,1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 26 | `cubic-bezier(.22, .61, .36, 1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| 27 | `cubic-bezier(${e}, ${t}, ${n}, ${r})` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| 28 | `cubic-bezier(0.2, 0.8, 0.2, 1)` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| 29 | `cubic-bezier(0.34,1.56,0.64,1)` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |

### A.3 修正正则复扫（十进制安全）

复跑口径：`(?<![\w.-])(?:\d+(?:\.\d+)?|\.\d+)(?:ms|s)\b`，与采集器同一文件集（3311 个）。
`,?15s` 之类被前导点截断的伪值不再产生；全部 83 值 / 333 次，其中 out/ 下 72 值 / 232 次。

| # | value | 全部命中 | out/ 命中 | 来源路径（每值最多 3，格式 `path:次数`） |
|---:|---|---:|---:|---|
| 1 | `0s` | 49 | 29 | `out/renderer/assets/styles-BBAJDbtu.css:25`<br>`node_modules/tw-animate-css/dist/tw-animate.css:8`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:8` |
| 2 | `.2s` | 25 | 9 | `out/renderer/assets/styles-BBAJDbtu.css:9`<br>`node_modules/tw-animate-css/dist/tw-animate.css:5`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:5` |
| 3 | `.15s` | 21 | 12 | `out/renderer/assets/styles-BBAJDbtu.css:12`<br>`node_modules/tw-animate-css/dist/tw-animate.css:3`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:3` |
| 4 | `1s` | 13 | 9 | `out/renderer/assets/styles-BBAJDbtu.css:4`<br>`out/renderer/assets/styles-CcuRr74i.js:3`<br>`out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js:1` |
| 5 | `120ms` | 12 | 12 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js:9`<br>`out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js:3` |
| 6 | `2s` | 10 | 7 | `out/renderer/assets/katex-Ba_XwKQ9.js:3`<br>`node_modules/playwright-core/lib/vite/htmlReport/report.css:2`<br>`out/renderer/assets/mdx-2SwlPaZ1.js:1` |
| 7 | `.16s` | 9 | 9 | `out/renderer/assets/styles-BBAJDbtu.css:9` |
| 8 | `.3s` | 8 | 6 | `out/renderer/assets/styles-BBAJDbtu.css:6`<br>`node_modules/tw-animate-css/dist/tw-animate.css:1`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:1` |
| 9 | `1ms` | 8 | 0 | `node_modules/tw-animate-css/dist/tw-animate.css:4`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:4` |
| 10 | `.18s` | 7 | 4 | `out/renderer/assets/styles-BBAJDbtu.css:4`<br>`node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css:3` |
| 11 | `.42s` | 7 | 6 | `out/renderer/assets/styles-BBAJDbtu.css:6`<br>`node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css:1` |
| 12 | `1.2s` | 7 | 7 | `out/renderer/assets/styles-BBAJDbtu.css:7` |
| 13 | `.12s` | 6 | 6 | `out/renderer/assets/styles-BBAJDbtu.css:6` |
| 14 | `.5s` | 6 | 4 | `out/renderer/assets/styles-BBAJDbtu.css:3`<br>`out/renderer/assets/beer-B2jOA0kz.js:1`<br>`node_modules/tw-animate-css/dist/tw-animate.css:1` |
| 15 | `0.5s` | 6 | 0 | `node_modules/@xyflow/react/dist/style.css:2`<br>`node_modules/@xyflow/react/dist/base.css:2`<br>`node_modules/pdfjs-dist/web/pdf_viewer.css:1` |
| 16 | `1.706s` | 6 | 6 | `out/renderer/assets/styles-CcuRr74i.js:6` |
| 17 | `16s` | 6 | 6 | `out/renderer/assets/styles-CcuRr74i.js:2`<br>`out/renderer/assets/cake-WeBfuHTh.js:1`<br>`out/renderer/assets/sticker-D8kWgrud.js:1` |
| 18 | `0.2s` | 5 | 1 | `node_modules/rrweb/dist/style.css:4`<br>`out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js:1` |
| 19 | `10s` | 5 | 5 | `out/renderer/assets/theater-DHJvLmde.js:2`<br>`out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js:1`<br>`out/renderer/assets/c4Diagram-AHTNJAMY-CJ_2HmeM.js:1` |
| 20 | `8s` | 5 | 5 | `out/renderer/assets/styles-CcuRr74i.js:4`<br>`out/renderer/assets/balloon-BO0ExrhV.js:1` |
| 21 | `.1s` | 4 | 2 | `out/renderer/assets/styles-BBAJDbtu.css:2`<br>`node_modules/tw-animate-css/dist/tw-animate.css:1`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:1` |
| 22 | `.52s` | 4 | 4 | `out/renderer/assets/styles-BBAJDbtu.css:4` |
| 23 | `150ms` | 4 | 3 | `out/plugin-sandbox/visualize.css:3`<br>`node_modules/streamdown/styles.css:1` |
| 24 | `1806ms` | 4 | 4 | `out/renderer/assets/image-upscale-BRKfN3BA.js:1`<br>`out/renderer/assets/scaling-DUGbrcPn.js:1`<br>`out/renderer/assets/split-C_aPqmmo.js:1` |
| 25 | `3.704s` | 4 | 4 | `out/renderer/assets/styles-CcuRr74i.js:4` |
| 26 | `.23s` | 3 | 3 | `out/renderer/assets/styles-BBAJDbtu.css:3` |
| 27 | `.32s` | 3 | 3 | `out/renderer/assets/styles-BBAJDbtu.css:3` |
| 28 | `.46s` | 3 | 3 | `out/renderer/assets/styles-BBAJDbtu.css:3` |
| 29 | `1.6s` | 3 | 3 | `out/renderer/assets/styles-BBAJDbtu.css:3` |
| 30 | `1.8s` | 3 | 3 | `out/renderer/assets/styles-BBAJDbtu.css:2`<br>`out/renderer/assets/styles-CcuRr74i.js:1` |
| 31 | `100ms` | 3 | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js:1`<br>`node_modules/pdfjs-dist/web/pdf_viewer.css:1`<br>`node_modules/pdfjs-dist/legacy/web/pdf_viewer.css:1` |
| 32 | `2.5s` | 3 | 3 | `out/renderer/assets/baby-BmoEuJyf.js:1`<br>`out/renderer/assets/egg-fried-epz1iFSt.js:1`<br>`out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 33 | `200ms` | 3 | 3 | `out/plugin-sandbox/visualize.css:2`<br>`out/renderer/assets/styles-CcuRr74i.js:1` |
| 34 | `21s` | 3 | 3 | `out/renderer/assets/cat-DQG0CXll.js:1`<br>`out/renderer/assets/variable-D21dyMyq.js:1`<br>`out/renderer/assets/parentheses-B0dC6TSW.js:1` |
| 35 | `.05s` | 2 | 0 | `node_modules/rrweb/dist/style.min.css:2` |
| 36 | `.25s` | 2 | 0 | `node_modules/rrweb/dist/style.min.css:2` |
| 37 | `.26s` | 2 | 2 | `out/renderer/assets/styles-BBAJDbtu.css:2` |
| 38 | `.6s` | 2 | 2 | `out/renderer/assets/styles-BBAJDbtu.css:2` |
| 39 | `.7s` | 2 | 0 | `node_modules/tw-animate-css/dist/tw-animate.css:1`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:1` |
| 40 | `.9s` | 2 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1`<br>`node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css:1` |
| 41 | `0.05s` | 2 | 0 | `node_modules/rrweb/dist/style.css:2` |
| 42 | `0.25s` | 2 | 0 | `node_modules/rrweb/dist/style.css:2` |
| 43 | `1.04s` | 2 | 2 | `out/renderer/assets/styles-BBAJDbtu.css:2` |
| 44 | `1.25s` | 2 | 0 | `node_modules/tw-animate-css/dist/tw-animate.css:1`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:1` |
| 45 | `1.5s` | 2 | 2 | `out/renderer/assets/styles-CcuRr74i.js:2` |
| 46 | `12s` | 2 | 2 | `out/renderer/assets/drama-3rsgF0OT.js:1`<br>`out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 47 | `160ms` | 2 | 2 | `out/renderer/assets/styles-BBAJDbtu.css:1`<br>`out/renderer/assets/styles-CcuRr74i.js:1` |
| 48 | `400ms` | 2 | 0 | `node_modules/pdfjs-dist/web/pdf_viewer.css:1`<br>`node_modules/pdfjs-dist/legacy/web/pdf_viewer.css:1` |
| 49 | `75ms` | 2 | 0 | `node_modules/tw-animate-css/dist/tw-animate.css:1`<br>`node_modules/tw-animate-css/dist/tw-animate-prefix.css:1` |
| 50 | `9s` | 2 | 2 | `out/renderer/assets/squircle-CjlZguYG.js:1`<br>`out/renderer/assets/carrot-b0jJDTO-.js:1` |
| 51 | `.24s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 52 | `.36s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 53 | `.444s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 54 | `.45s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 55 | `.4s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 56 | `.56s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 57 | `.8s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 58 | `0ms` | 1 | 0 | `node_modules/streamdown/styles.css:1` |
| 59 | `1.15s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 60 | `1.45s` | 1 | 1 | `out/renderer/assets/plane-landing-tNuLxzqe.js:1` |
| 61 | `1.4s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 62 | `2.4s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 63 | `20s` | 1 | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js:1` |
| 64 | `22s` | 1 | 1 | `out/renderer/assets/tangent-BO2-6WzO.js:1` |
| 65 | `240s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 66 | `24ms` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 67 | `250ms` | 1 | 1 | `out/renderer/assets/styles-CcuRr74i.js:1` |
| 68 | `26s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 69 | `3.2s` | 1 | 1 | `out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js:1` |
| 70 | `33s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 71 | `39s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 72 | `3s` | 1 | 1 | `out/renderer/assets/styles-CcuRr74i.js:1` |
| 73 | `467s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 74 | `4s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 75 | `50s` | 1 | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js:1` |
| 76 | `5s` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 77 | `6.5s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 78 | `60ms` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |
| 79 | `64s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 80 | `66.8s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 81 | `6s` | 1 | 1 | `out/renderer/assets/fish-CpubffqD.js:1` |
| 82 | `7s` | 1 | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js:1` |
| 83 | `90ms` | 1 | 1 | `out/renderer/assets/styles-BBAJDbtu.css:1` |

## 附录 B：主样式表 styles-BBAJDbtu.css 动效取证（全量）

- 文件大小：493,681 字节；postcss 解析：7833 条声明；本附录只列动效相关。
- 文件为单行压缩产物，行号恒为 1；下表 `列` 为字符列（`source.start.column`），可直接切片复现。

### B.1 动效令牌声明（含选择器与字符列）

| prop | value | 列 | 所在规则 |
|---|---|---:|---|
| `--tw-duration` | `initial` | 5600 | `*,:before,:after,::backdrop` |
| `--tw-ease` | `initial` | 5622 | `*,:before,:after,::backdrop` |
| `--tw-animation-delay` | `0s` | 5656 | `*,:before,:after,::backdrop` |
| `--tw-animation-direction` | `normal` | 5680 | `*,:before,:after,::backdrop` |
| `--tw-animation-duration` | `initial` | 5712 | `*,:before,:after,::backdrop` |
| `--tw-animation-fill-mode` | `none` | 5744 | `*,:before,:after,::backdrop` |
| `--tw-animation-iteration-count` | `1` | 5774 | `*,:before,:after,::backdrop` |
| `--ease-out` | `cubic-bezier(0, 0, .2, 1)` | 13317 | `:root,:host` |
| `--ease-in-out` | `cubic-bezier(.4, 0, .2, 1)` | 13354 | `:root,:host` |
| `--animate-spin` | `spin 1s linear infinite` | 13395 | `:root,:host` |
| `--animate-ping` | `ping 1s cubic-bezier(0, 0, .2, 1) infinite` | 13434 | `:root,:host` |
| `--animate-pulse` | `pulse 2s cubic-bezier(.4, 0, .6, 1) infinite` | 13492 | `:root,:host` |
| `--default-transition-duration` | `.15s` | 13665 | `:root,:host` |
| `--default-transition-timing-function` | `cubic-bezier(.4, 0, .2, 1)` | 13700 | `:root,:host` |
| `--tw-duration` | `.1s` | 194913 | `.duration-100` |
| `--tw-duration` | `.15s` | 194969 | `.duration-150` |
| `--tw-duration` | `.2s` | 195027 | `.duration-200` |
| `--tw-duration` | `.3s` | 195083 | `.duration-300` |
| `--tw-duration` | `.5s` | 195139 | `.duration-500` |
| `--tw-duration` | `.16s` | 195201 | `.duration-\[160ms\]` |
| `--tw-ease` | `cubic-bezier(.34,1.56,.64,1)` | 195294 | `.ease-\[cubic-bezier\(0\.34\,1\.56\,0\.64\,1\)\]` |
| `--tw-ease` | `cubic-bezier(.77,0,.175,1)` | 195435 | `.ease-\[cubic-bezier\(0\.77\,0\,0\.175\,1\)\]` |
| `--tw-ease` | `var(--ease-in-out)` | 195539 | `.ease-in-out` |
| `--tw-ease` | `linear` | 195627 | `.ease-linear` |
| `--tw-ease` | `var(--ease-out)` | 195688 | `.ease-out` |
| `--zcode-reveal-duration` | `.3s` | 464067 | `:root` |
| `--zcode-reveal-ease` | `ease-out` | 464095 | `:root` |
| `--zcode-enter-duration` | `.26s` | 464124 | `:root` |
| `--zcode-enter-ease` | `cubic-bezier(.16, 1, .3, 1)` | 464152 | `:root` |
| `--wf-t-fast` | `.12s` | 471909 | `.wf-motion` |
| `--wf-t-base` | `.16s` | 471926 | `.wf-motion` |
| `--wf-t-enter` | `.2s` | 471943 | `.wf-motion` |
| `--wf-t-ink` | `.32s` | 471960 | `.wf-motion` |
| `--wf-ease` | `cubic-bezier(.22, .61, .36, 1)` | 471976 | `.wf-motion` |
| `--wf-beat` | `1.6s` | 472017 | `.wf-motion` |
| `--wf-face-body` | `#54b9a6` | 481797 | `.wf-face` |
| `--wf-face-eye` | `#fff` | 481820 | `.wf-face` |
| `--wf-face-x` | `0px` | 481839 | `.wf-face` |
| `--wf-face-y` | `0px` | 481855 | `.wf-face` |

令牌声明计数：**39**（`--tw-duration` / `--tw-ease` 为 Tailwind 原子初始值）。

### B.2 全部动画/过渡/合成提示声明（276 条）

| # | prop | value（截断 300 字符） | 列 | 选择器 |
|---:|---|---|---:|---|
| 1 | `transition` | `left .12s ease-out` | 499 | `.composer-thought-slider-thumb` |
| 2 | `transition` | `width .12s ease-out` | 591 | `.composer-thought-slider-fill` |
| 3 | `transition` | `opacity .2s ease-out` | 959 | `.composer-thought-slider-fill:before` |
| 4 | `animation` | `linear infinite composer-thought-bubble-flow` | 1271 | `.composer-thought-bubble` |
| 5 | `transition` | `scale .12s ease-out,opacity .12s ease-out` | 1537 | `.composer-thought-slider-stop` |
| 6 | `animation` | `none` | 1860 | `.composer-thought-bubble` |
| 7 | `transition` | `none` | 2003 | `.composer-thought-slider-stop,.composer-thought-slider-thumb,.composer-thought-slider-fill,.composer-thought-slider-fill:before` |
| 8 | `animation` | `5s linear infinite onboarding-logo-border-sweep` | 3285 | `.onboarding-logo-sweep>div` |
| 9 | `animation` | `none` | 3543 | `.onboarding-logo-sweep>div` |
| 10 | `animation` | `enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 84490 | `.animate-in` |
| 11 | `animation` | `none` | 84727 | `.animate-none` |
| 12 | `animation` | `var(--animate-ping)` | 84756 | `.animate-ping` |
| 13 | `animation` | `var(--animate-pulse)` | 84801 | `.animate-pulse` |
| 14 | `animation` | `var(--animate-spin)` | 84846 | `.animate-spin` |
| 15 | `transition-property` | `color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,--tw-gradient-from,--tw-gradient-via,--tw-gradient-to,opacity,box-shadow,transform,translate,scale,rotate,filter,-webkit-backdrop-filter,backdrop-filter,display,content-visibility,overlay,pointer-events` | 187076 | `.transition` |
| 16 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 187383 | `.transition` |
| 17 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 187467 | `.transition` |
| 18 | `transition-property` | `background-color,-webkit-backdrop-filter,backdrop-filter` | 187591 | `.transition-\[background-color\,backdrop-filter\]` |
| 19 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 187668 | `.transition-\[background-color\,backdrop-filter\]` |
| 20 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 187752 | `.transition-\[background-color\,backdrop-filter\]` |
| 21 | `transition-property` | `background-color,border-color,box-shadow` | 187885 | `.transition-\[background-color\,border-color\,box-shadow\]` |
| 22 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 187946 | `.transition-\[background-color\,border-color\,box-shadow\]` |
| 23 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 188030 | `.transition-\[background-color\,border-color\,box-shadow\]` |
| 24 | `transition-property` | `background-color,border-color,color,opacity` | 188167 | `.transition-\[background-color\,border-color\,color\,opacity\]` |
| 25 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 188231 | `.transition-\[background-color\,border-color\,color\,opacity\]` |
| 26 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 188315 | `.transition-\[background-color\,border-color\,color\,opacity\]` |
| 27 | `transition-property` | `background-color,border-color,color` | 188443 | `.transition-\[background-color\,border-color\,color\]` |
| 28 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 188499 | `.transition-\[background-color\,border-color\,color\]` |
| 29 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 188583 | `.transition-\[background-color\,border-color\,color\]` |
| 30 | `transition-property` | `background-color,box-shadow` | 188702 | `.transition-\[background-color\,box-shadow\]` |
| 31 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 188750 | `.transition-\[background-color\,box-shadow\]` |
| 32 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 188834 | `.transition-\[background-color\,box-shadow\]` |
| 33 | `transition-property` | `border-color,box-shadow` | 188949 | `.transition-\[border-color\,box-shadow\]` |
| 34 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 188993 | `.transition-\[border-color\,box-shadow\]` |
| 35 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 189077 | `.transition-\[border-color\,box-shadow\]` |
| 36 | `transition-property` | `color,box-shadow` | 189185 | `.transition-\[color\,box-shadow\]` |
| 37 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 189222 | `.transition-\[color\,box-shadow\]` |
| 38 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 189306 | `.transition-\[color\,box-shadow\]` |
| 39 | `transition-property` | `color,opacity` | 189411 | `.transition-\[color\,opacity\]` |
| 40 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 189445 | `.transition-\[color\,opacity\]` |
| 41 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 189529 | `.transition-\[color\,opacity\]` |
| 42 | `transition-property` | `flex-grow` | 189629 | `.transition-\[flex-grow\]` |
| 43 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 189659 | `.transition-\[flex-grow\]` |
| 44 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 189743 | `.transition-\[flex-grow\]` |
| 45 | `transition-property` | `grid-template-columns,opacity` | 189864 | `.transition-\[grid-template-columns\,opacity\]` |
| 46 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 189914 | `.transition-\[grid-template-columns\,opacity\]` |
| 47 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 189998 | `.transition-\[grid-template-columns\,opacity\]` |
| 48 | `transition-property` | `grid-template-rows,opacity,visibility` | 190128 | `.transition-\[grid-template-rows\,opacity\,visibility\]` |
| 49 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 190186 | `.transition-\[grid-template-rows\,opacity\,visibility\]` |
| 50 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 190270 | `.transition-\[grid-template-rows\,opacity\,visibility\]` |
| 51 | `transition-property` | `grid-template-rows,opacity` | 190388 | `.transition-\[grid-template-rows\,opacity\]` |
| 52 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 190435 | `.transition-\[grid-template-rows\,opacity\]` |
| 53 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 190519 | `.transition-\[grid-template-rows\,opacity\]` |
| 54 | `transition-property` | `height,opacity,transform,background-color` | 190654 | `.transition-\[height\,opacity\,transform\,background-color\]` |
| 55 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 190716 | `.transition-\[height\,opacity\,transform\,background-color\]` |
| 56 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 190800 | `.transition-\[height\,opacity\,transform\,background-color\]` |
| 57 | `transition-property` | `height,opacity` | 190906 | `.transition-\[height\,opacity\]` |
| 58 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 190941 | `.transition-\[height\,opacity\]` |
| 59 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 191025 | `.transition-\[height\,opacity\]` |
| 60 | `transition-property` | `height` | 191122 | `.transition-\[height\]` |
| 61 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 191149 | `.transition-\[height\]` |
| 62 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 191233 | `.transition-\[height\]` |
| 63 | `transition-property` | `left,top,width,height` | 191348 | `.transition-\[left\,top\,width\,height\]` |
| 64 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 191390 | `.transition-\[left\,top\,width\,height\]` |
| 65 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 191474 | `.transition-\[left\,top\,width\,height\]` |
| 66 | `transition-property` | `left` | 191569 | `.transition-\[left\]` |
| 67 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 191594 | `.transition-\[left\]` |
| 68 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 191678 | `.transition-\[left\]` |
| 69 | `transition-property` | `max-height` | 191779 | `.transition-\[max-height\]` |
| 70 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 191810 | `.transition-\[max-height\]` |
| 71 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 191894 | `.transition-\[max-height\]` |
| 72 | `transition-property` | `max-width,opacity,padding,background-color` | 192030 | `.transition-\[max-width\,opacity\,padding\,background-color\]` |
| 73 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 192093 | `.transition-\[max-width\,opacity\,padding\,background-color\]` |
| 74 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 192177 | `.transition-\[max-width\,opacity\,padding\,background-color\]` |
| 75 | `transition-property` | `opacity,transform,visibility` | 192298 | `.transition-\[opacity\,transform\,visibility\]` |
| 76 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 192347 | `.transition-\[opacity\,transform\,visibility\]` |
| 77 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 192431 | `.transition-\[opacity\,transform\,visibility\]` |
| 78 | `transition-property` | `opacity,transform` | 192540 | `.transition-\[opacity\,transform\]` |
| 79 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 192578 | `.transition-\[opacity\,transform\]` |
| 80 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 192662 | `.transition-\[opacity\,transform\]` |
| 81 | `transition-property` | `transform,opacity` | 192771 | `.transition-\[transform\,opacity\]` |
| 82 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 192809 | `.transition-\[transform\,opacity\]` |
| 83 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 192893 | `.transition-\[transform\,opacity\]` |
| 84 | `transition-property` | `width,max-width` | 193000 | `.transition-\[width\,max-width\]` |
| 85 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 193036 | `.transition-\[width\,max-width\]` |
| 86 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 193120 | `.transition-\[width\,max-width\]` |
| 87 | `transition-property` | `width,opacity` | 193225 | `.transition-\[width\,opacity\]` |
| 88 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 193259 | `.transition-\[width\,opacity\]` |
| 89 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 193343 | `.transition-\[width\,opacity\]` |
| 90 | `transition-property` | `width` | 193439 | `.transition-\[width\]` |
| 91 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 193465 | `.transition-\[width\]` |
| 92 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 193549 | `.transition-\[width\]` |
| 93 | `transition-property` | `all` | 193639 | `.transition-all` |
| 94 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 193663 | `.transition-all` |
| 95 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 193747 | `.transition-all` |
| 96 | `transition-property` | `color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,--tw-gradient-from,--tw-gradient-via,--tw-gradient-to` | 193840 | `.transition-colors` |
| 97 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 193998 | `.transition-colors` |
| 98 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 194082 | `.transition-colors` |
| 99 | `transition-property` | `opacity` | 194176 | `.transition-opacity` |
| 100 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 194204 | `.transition-opacity` |
| 101 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 194288 | `.transition-opacity` |
| 102 | `transition-property` | `box-shadow` | 194381 | `.transition-shadow` |
| 103 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 194412 | `.transition-shadow` |
| 104 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 194496 | `.transition-shadow` |
| 105 | `transition-property` | `transform,translate,scale,rotate` | 194592 | `.transition-transform` |
| 106 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 194645 | `.transition-transform` |
| 107 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 194729 | `.transition-transform` |
| 108 | `transition-property` | `none` | 194822 | `.\!transition-none` |
| 109 | `transition-property` | `none` | 194874 | `.transition-none` |
| 110 | `transition-duration` | `.1s` | 194931 | `.duration-100` |
| 111 | `transition-duration` | `.15s` | 194988 | `.duration-150` |
| 112 | `transition-duration` | `.2s` | 195045 | `.duration-200` |
| 113 | `transition-duration` | `.3s` | 195101 | `.duration-300` |
| 114 | `transition-duration` | `.5s` | 195157 | `.duration-500` |
| 115 | `transition-duration` | `.16s` | 195220 | `.duration-\[160ms\]` |
| 116 | `transition-timing-function` | `cubic-bezier(.34,1.56,.64,1)` | 195333 | `.ease-\[cubic-bezier\(0\.34\,1\.56\,0\.64\,1\)\]` |
| 117 | `transition-timing-function` | `cubic-bezier(.77,0,.175,1)` | 195472 | `.ease-\[cubic-bezier\(0\.77\,0\,0\.175\,1\)\]` |
| 118 | `transition-timing-function` | `var(--ease-in-out)` | 195568 | `.ease-in-out` |
| 119 | `transition-timing-function` | `linear` | 195644 | `.ease-linear` |
| 120 | `transition-timing-function` | `var(--ease-out)` | 195714 | `.ease-out` |
| 121 | `will-change` | `transform` | 195780 | `.will-change-transform` |
| 122 | `animation-play-state` | `running` | 199511 | `.\!running` |
| 123 | `animation-play-state` | `paused` | 203883 | `.paused` |
| 124 | `animation-play-state` | `running` | 203954 | `.running` |
| 125 | `transition-property` | `opacity` | 234743 | `.after\:transition-opacity:after` |
| 126 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 234771 | `.after\:transition-opacity:after` |
| 127 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 234855 | `.after\:transition-opacity:after` |
| 128 | `animation` | `none` | 272951 | `.data-\[align-trigger\=true\]\:animate-none[data-align-trigger=true]` |
| 129 | `transition-property` | `none` | 274142 | `.data-\[dragging\=true\]\:transition-none[data-dragging=true]` |
| 130 | `animation` | `collapsible-up var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 281858 | `.data-\[state\=closed\]\:animate-collapsible-up[data-state=closed]` |
| 131 | `animation` | `exit var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 282149 | `.data-\[state\=closed\]\:animate-out[data-state=closed]` |
| 132 | `animation-fill-mode` | `forwards` | 282676 | `.data-\[state\=closed\]\:\[animation-fill-mode\:forwards\][data-state=closed]` |
| 133 | `animation` | `enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 282883 | `.data-\[state\=delayed-open\]\:animate-in[data-state=delayed-open]` |
| 134 | `animation` | `collapsible-down var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 283628 | `.data-\[state\=open\]\:animate-collapsible-down[data-state=open]` |
| 135 | `animation` | `enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 283916 | `.data-\[state\=open\]\:animate-in[data-state=open]` |
| 136 | `transition-property` | `opacity` | 286791 | `.data-\[workspace-sidebar-resizing\=true\]\:transition-opacity[data-workspace-sidebar-resizing=true]` |
| 137 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 286819 | `.data-\[workspace-sidebar-resizing\=true\]\:transition-opacity[data-workspace-sidebar-resizing=true]` |
| 138 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 286903 | `.data-\[workspace-sidebar-resizing\=true\]\:transition-opacity[data-workspace-sidebar-resizing=true]` |
| 139 | `animation` | `var(--animate-pulse)` | 291516 | `.motion-safe\:animate-pulse` |
| 140 | `animation` | `1s linear infinite spin` | 291636 | `.motion-safe\:after\:animate-\[spin_1s_linear_infinite\]:after` |
| 141 | `animation` | `none` | 291911 | `.motion-reduce\:animate-none` |
| 142 | `animation` | `none` | 291957 | `.motion-reduce\:animate-none\!` |
| 143 | `transition-property` | `opacity` | 292017 | `.motion-reduce\:transition-opacity` |
| 144 | `transition-timing-function` | `var(--tw-ease,var(--default-transition-timing-function))` | 292045 | `.motion-reduce\:transition-opacity` |
| 145 | `transition-duration` | `var(--tw-duration,var(--default-transition-duration))` | 292129 | `.motion-reduce\:transition-opacity` |
| 146 | `transition-property` | `none` | 292235 | `.motion-reduce\:transition-none` |
| 147 | `animation` | `accordion-down var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 328184 | `.data-open\:animate-accordion-down:where([data-state=open]),.data-open\:animate-accordion-down:where([data-open]:not([data-open=false]))` |
| 148 | `animation` | `enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 328532 | `.data-open\:animate-in:where([data-state=open]),.data-open\:animate-in:where([data-open]:not([data-open=false]))` |
| 149 | `animation` | `none` | 328872 | `.data-open\:animate-none:where([data-state=open]),.data-open\:animate-none:where([data-open]:not([data-open=false]))` |
| 150 | `animation` | `accordion-up var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 329585 | `.data-closed\:animate-accordion-up:where([data-state=closed]),.data-closed\:animate-accordion-up:where([data-closed]:not([data-closed=false]))` |
| 151 | `animation` | `none` | 329945 | `.data-closed\:animate-none:where([data-state=closed]),.data-closed\:animate-none:where([data-closed]:not([data-closed=false]))` |
| 152 | `animation` | `none` | 330091 | `.data-closed\:animate-none\!:where([data-state=closed]),.data-closed\:animate-none\!:where([data-closed]:not([data-closed=false]))` |
| 153 | `animation` | `exit var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 330241 | `.data-closed\:animate-out:where([data-state=closed]),.data-closed\:animate-out:where([data-closed]:not([data-closed=false]))` |
| 154 | `animation` | `exit var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 368533 | `.data-\[state\=closed\]\:\[\&\>div\]\:animate-out[data-state=closed]>div` |
| 155 | `animation-fill-mode` | `forwards` | 368942 | `.data-\[state\=closed\]\:\[\&\>div\]\:\[animation-fill-mode\:forwards\][data-state=closed]>div` |
| 156 | `animation` | `enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` | 369039 | `.data-\[state\=open\]\:\[\&\>div\]\:animate-in[data-state=open]>div` |
| 157 | `will-change` | `background-position` | 375735 | `.animated-gradient-text` |
| 158 | `animation` | `4s linear infinite gradient-flow` | 375870 | `.animated-gradient-text` |
| 159 | `transition` | `border-color 1.04s cubic-bezier(.45,0,.55,1),box-shadow 1.04s cubic-bezier(.45,0,.55,1)` | 410742 | `.highspeed-composer-surface` |
| 160 | `transition` | `opacity .444s cubic-bezier(.45,0,.55,1)` | 412187 | `.highspeed-particle-layer` |
| 161 | `transition` | `opacity .52s cubic-bezier(.45,0,.55,1) 24ms` | 412545 | `.highspeed-diffusion-canvas` |
| 162 | `animation` | `.42s cubic-bezier(.23,1,.32,1) both highspeed-inline-countdown-enter` | 412717 | `.highspeed-inline-countdown` |
| 163 | `animation` | `.8s cubic-bezier(.23,1,.32,1) both highspeed-model-trigger-sweep` | 414186 | `.highspeed-model-trigger-label-sweep.is-sweep-active` |
| 164 | `transition` | `none` | 414508 | `.highspeed-composer-surface[data-highspeed-entrance=restore]` |
| 165 | `animation` | `none` | 414613 | `.highspeed-composer-surface[data-highspeed-entrance=restore] .highspeed-inline-countdown` |
| 166 | `transition` | `none` | 414721 | `.highspeed-particle-layer,.highspeed-diffusion-canvas` |
| 167 | `animation` | `none` | 414765 | `.highspeed-inline-countdown` |
| 168 | `animation` | `none` | 414912 | `.highspeed-model-trigger-label-sweep` |
| 169 | `animation` | `none` | 421429 | `.highspeed-share-dialog__overlay[data-state=closed],.highspeed-share-dialog__content[data-state=closed]` |
| 170 | `animation` | `.42s cubic-bezier(.22,1,.36,1) .12s both highspeed-share-dialog-fade-up` | 422515 | `.highspeed-share-dialog__brand` |
| 171 | `animation` | `.46s cubic-bezier(.22,1,.36,1) .23s both highspeed-share-dialog-fade-up` | 423903 | `.highspeed-share-dialog__metric` |
| 172 | `animation` | `.46s cubic-bezier(.22,1,.36,1) .3s both highspeed-share-dialog-fade-up` | 424584 | `.highspeed-share-dialog__stats` |
| 173 | `animation` | `1.2s cubic-bezier(.33,0,.16,1) .52s both highspeed-share-dialog-fill-grow` | 425777 | `.highspeed-share-dialog__chart-bars--fast` |
| 174 | `animation` | `1.2s cubic-bezier(.33,0,.16,1) .52s both highspeed-share-dialog-marker-sweep,1.2s cubic-bezier(.33,0,.16,1) .52s both highspeed-share-dialog-marker-rise` | 426091 | `.highspeed-share-dialog__chart-marker` |
| 175 | `animation` | `.46s cubic-bezier(.22,1,.36,1) .42s both highspeed-share-dialog-fade-up` | 426349 | `.highspeed-share-dialog__actions` |
| 176 | `transition` | `color .16s` | 427074 | `.highspeed-share-dialog__url svg` |
| 177 | `animation` | `none` | 428604 | `.highspeed-share-dialog__brand,.highspeed-share-dialog__metric,.highspeed-share-dialog__stats,.highspeed-share-dialog__chart-bars,.highspeed-share-dialog__chart-marker,.h` |
| 178 | `transition` | `--conversation-inset .15s ease-out` | 462214 | `:is(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) .v4-conversation-inset` |
| 179 | `animation` | `1.2s ease-in-out infinite tool-call-progress-indeterminate` | 462651 | `.tool-call-progress-indeterminate` |
| 180 | `animation` | `none` | 462875 | `.tool-call-progress-indeterminate` |
| 181 | `animation` | `.18s ease-out zcode-turn-navigator-enter` | 463086 | `.zcode-turn-navigator-enter` |
| 182 | `animation` | `zcode-draft-prompt-waterfall .26s cubic-bezier(.22, 1, .36, 1) var(--zcode-draft-prompt-waterfall-delay,0s) both` | 463391 | `.zcode-draft-prompt-waterfall` |
| 183 | `animation` | `none` | 463583 | `.zcode-draft-prompt-waterfall` |
| 184 | `animation` | `1.8s linear infinite markdown-image-loading-shimmer` | 463912 | `.markdown-image-loading-shimmer` |
| 185 | `animation` | `none` | 464045 | `.markdown-image-loading-shimmer` |
| 186 | `transition` | `opacity var(--zcode-reveal-duration) var(--zcode-reveal-ease) var(--zcode-reveal-delay,0s)` | 464219 | `[data-zcode-reveal]` |
| 187 | `transition` | `color var(--zcode-reveal-duration) var(--zcode-reveal-ease) var(--zcode-reveal-marker-delay,0s)` | 464407 | `[data-zcode-reveal-marker]::marker` |
| 188 | `animation` | `zcode-stream-text-in var(--zcode-enter-duration) var(--zcode-enter-ease) var(--zcode-stream-animation-delay,0s) both` | 464615 | `[data-zcode-stream-animate=true]` |
| 189 | `will-change` | `opacity` | 464742 | `[data-zcode-stream-animate=true]` |
| 190 | `animation` | `zcode-stream-text-in var(--zcode-enter-duration) var(--zcode-enter-ease) both` | 464801 | `[data-zcode-chat-loading-animate=true]` |
| 191 | `will-change` | `opacity` | 464889 | `[data-zcode-chat-loading-animate=true]` |
| 192 | `animation` | `.3s ease-in-out forwards zcode-collapsible-up` | 464972 | `[data-zcode-collapsible-animate-close=true][data-state=closed]` |
| 193 | `animation` | `.3s ease-in-out forwards zcode-collapsible-fade-out` | 465103 | `[data-zcode-collapsible-animate-close=true][data-state=closed]>*` |
| 194 | `transition` | `none` | 465394 | `[data-zcode-reveal]` |
| 195 | `transition` | `none` | 465445 | `[data-zcode-reveal-marker]::marker` |
| 196 | `animation` | `none` | 465661 | `[data-zcode-stream-animate=true],[data-zcode-chat-loading-animate=true],[data-zcode-collapsible-animate-close=true][data-state=closed],[data-zcode-collapsible-animate-clo` |
| 197 | `animation` | `.45s cubic-bezier(.34,1.56,.64,1) zcode-reaction-pop` | 465763 | `.zcode-reaction-burst>svg` |
| 198 | `animation` | `.56s cubic-bezier(.16,1,.3,1) 60ms forwards zcode-reaction-particles` | 465974 | `.zcode-reaction-burst:after` |
| 199 | `animation` | `.6s ease-in-out infinite zcode-alarm-ring` | 466114 | `.animate-zcode-alarm-ring` |
| 200 | `animation` | `none` | 466778 | `.zcode-reaction-burst>svg,.zcode-reaction-burst:after` |
| 201 | `animation` | `zcode-task-interaction-countdown var(--zcode-interaction-remaining-ms,240s) linear forwards` | 467332 | `.zcode-task-interaction-countdown-fill` |
| 202 | `animation` | `none` | 467566 | `.zcode-task-interaction-countdown-fill` |
| 203 | `animation` | `1.8s ease-in-out infinite workspace-remote-connecting-breathe` | 467619 | `.workspace-remote-connecting-breathe` |
| 204 | `animation` | `1.15s cubic-bezier(.65,0,.35,1) infinite zcode-update-charge-sweep` | 468294 | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` |
| 205 | `animation` | `none` | 468651 | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` |
| 206 | `will-change` | `opacity, transform` | 468849 | `.browser-use-operation-breathe` |
| 207 | `animation` | `.9s ease-in-out infinite browser-use-operation-breathe` | 468880 | `.browser-use-operation-breathe` |
| 208 | `transition` | `filter .16s ease-out` | 468967 | `.browser-use-viewport` |
| 209 | `will-change` | `filter` | 469077 | `.browser-use-viewport[data-browser-resize-dimmed=true]` |
| 210 | `will-change` | `auto` | 469176 | `.browser-use-operation-breathe` |
| 211 | `animation` | `none` | 469193 | `.browser-use-operation-breathe` |
| 212 | `transition` | `none` | 469245 | `.browser-use-viewport` |
| 213 | `animation` | `1.2s ease-out both task-search-result-highlight` | 469715 | `.task-search-result-highlight` |
| 214 | `animation` | `1.6s ease-out fork-highlight-pulse` | 470133 | `[data-fork-highlight=true]` |
| 215 | `will-change` | `transform` | 470294 | `.task-title-marquee:hover .task-title-marquee-track` |
| 216 | `animation` | `wf-stream-flow 1.2s var(--wf-ease,ease-in-out) infinite` | 471012 | `.wf-stream-flow` |
| 217 | `transition` | `background-color var(--wf-t-base) var(--wf-ease), box-shadow var(--wf-t-base) var(--wf-ease), transform var(--wf-t-fast) var(--wf-ease)` | 472041 | `.wf-pill` |
| 218 | `transition` | `transform var(--wf-t-base) var(--wf-ease), background-color var(--wf-t-base) var(--wf-ease)` | 472237 | `.wf-pill-avatar` |
| 219 | `transition` | `color var(--wf-t-base) var(--wf-ease)` | 472354 | `.wf-pill-name` |
| 220 | `transition` | `opacity var(--wf-t-base) var(--wf-ease), transform var(--wf-t-base) var(--wf-ease), color var(--wf-t-base) var(--wf-ease)` | 472425 | `.wf-pill-go` |
| 221 | `transition` | `background-color var(--wf-t-base) var(--wf-ease), color var(--wf-t-base) var(--wf-ease)` | 473695 | `.wf-pill-tile` |
| 222 | `transition` | `margin-left var(--wf-t-base) var(--wf-ease)` | 474136 | `.wf-more-face` |
| 223 | `transition` | `flex-grow var(--wf-t-ink) var(--wf-ease)` | 474399 | `.wf-meter-seg` |
| 224 | `transition` | `border-color var(--wf-t-base) var(--wf-ease), transform var(--wf-t-fast) var(--wf-ease)` | 474861 | `.wf-tile-frame` |
| 225 | `transition` | `background-color var(--wf-t-base) var(--wf-ease)` | 475562 | `.wf-line` |
| 226 | `transition` | `color var(--wf-t-base) var(--wf-ease)` | 475636 | `.wf-line-icon` |
| 227 | `animation` | `wf-arrive var(--wf-t-ink,.32s) var(--wf-ease,ease)` | 476173 | `.wf-preview-doc` |
| 228 | `transition` | `color var(--wf-t-base) var(--wf-ease)` | 476331 | `.wf-station` |
| 229 | `transition` | `background-color var(--wf-t-ink) var(--wf-ease), border-color var(--wf-t-ink) var(--wf-ease), box-shadow var(--wf-t-base) var(--wf-ease)` | 476389 | `.wf-lamp` |
| 230 | `transition` | `opacity .16s var(--wf-ease), stroke-dashoffset 0s linear .16s, stroke 0s linear .16s, stroke-width 0s linear .16s` | 477274 | `.wf-fill-frame` |
| 231 | `transition` | `stroke-dashoffset .42s var(--wf-ease), opacity 0s` | 477463 | `.wf-fill-frame[data-fill-on=true]` |
| 232 | `animation` | `wf-fill-stroke .42s var(--wf-ease)` | 477592 | `.wf-fill-frame-fresh` |
| 233 | `transition` | `color var(--wf-t-base) var(--wf-ease)` | 477726 | `.wf-fill-head` |
| 234 | `transition` | `stroke var(--wf-t-ink) var(--wf-ease), fill var(--wf-t-ink) var(--wf-ease), border-color var(--wf-t-ink) var(--wf-ease)` | 478562 | `.wf-ink` |
| 235 | `animation` | `wf-arrive var(--wf-t-enter) var(--wf-ease)` | 478704 | `.wf-arrive` |
| 236 | `animation` | `wf-mark .18s var(--wf-ease)` | 478787 | `.wf-mark` |
| 237 | `transition` | `opacity var(--wf-t-base) var(--wf-ease), transform var(--wf-t-base) var(--wf-ease)` | 478825 | `.wf-mark` |
| 238 | `animation` | `wf-unfold var(--wf-t-enter) var(--wf-ease)` | 478930 | `.wf-unfold` |
| 239 | `animation` | `wf-swap var(--wf-t-enter) var(--wf-ease)` | 478992 | `.wf-swap` |
| 240 | `animation` | `wf-draw .42s var(--wf-ease) forwards` | 479114 | `.wf-draw` |
| 241 | `animation` | `1s step-end infinite wf-caret` | 479171 | `.wf-caret` |
| 242 | `animation` | `wf-rail-grow var(--wf-t-base) var(--wf-ease)` | 479244 | `.wf-rail-grow` |
| 243 | `animation` | `wf-land var(--wf-t-enter) var(--wf-ease)` | 479308 | `.wf-land` |
| 244 | `animation` | `wf-slide .32s var(--wf-ease)` | 479369 | `.wf-slide` |
| 245 | `transition` | `height var(--wf-t-ink) var(--wf-ease)` | 479424 | `.wf-digest-plot` |
| 246 | `transition` | `opacity var(--wf-t-base) var(--wf-ease), visibility 0s linear 0s` | 479565 | `.wf-foldable` |
| 247 | `transition` | `opacity var(--wf-t-base) var(--wf-ease), visibility 0s linear var(--wf-t-base)` | 479680 | `.wf-folded` |
| 248 | `transition` | `transform var(--wf-t-base) var(--wf-ease)` | 479785 | `.wf-ledge-lamp` |
| 249 | `transition` | `opacity var(--wf-t-base) var(--wf-ease), height var(--wf-t-fast) var(--wf-ease)` | 479927 | `.wf-sb` |
| 250 | `animation` | `wf-beat var(--wf-beat,1.6s) var(--wf-ease,ease-in-out) infinite` | 480223 | `.wf-lamp-running` |
| 251 | `transition` | `background-color var(--wf-t-base) var(--wf-ease)` | 480311 | `.wf-ws-entry` |
| 252 | `animation` | `wf-ws-land 1.4s var(--wf-ease) 1` | 480385 | `.wf-ws-landed` |
| 253 | `animation` | `wf-land 1.2s var(--wf-ease) 1` | 480439 | `.wf-landed` |
| 254 | `animation` | `none` | 480582 | `.wf-landed` |
| 255 | `animation` | `wf-unfold var(--wf-t-enter) var(--wf-ease)` | 480610 | `.wf-ws-body` |
| 256 | `animation` | `wf-unfold var(--wf-t-enter) var(--wf-ease)` | 480675 | `.wf-ws-peek` |
| 257 | `animation` | `wf-rail-grow var(--wf-t-ink) var(--wf-ease)` | 481094 | `.wf-ws-rule` |
| 258 | `animation` | `2.4s linear infinite wf-ws-shine` | 481383 | `.wf-ws-shine` |
| 259 | `animation` | `none` | 481692 | `.wf-ws-landed,.wf-ws-body,.wf-ws-peek,.wf-ws-rule` |
| 260 | `animation` | `none` | 481772 | `.wf-ws-shine` |
| 261 | `transition` | `transform .36s ease-in-out` | 481986 | `.wf-face-eyes` |
| 262 | `animation` | `wf-face-blink var(--wf-face-blink-time,.23s) ease-in-out var(--wf-face-blinks,2)` | 482607 | `.wf-face[data-motion=blink] .wf-face-lids` |
| 263 | `animation` | `.18s ease-in-out wf-face-morph` | 482740 | `.wf-face[data-motion=morph] .wf-face-lids` |
| 264 | `animation` | `wf-face-hop .24s ease-in-out var(--wf-face-hops,2)` | 482823 | `.wf-face[data-motion=hop] .wf-face-bounce` |
| 265 | `animation` | `wf-face-closed-blink var(--wf-face-blink-time,.23s) ease-in-out var(--wf-face-blinks,2)` | 482954 | `.wf-face[data-motion=blink] .wf-face-closed` |
| 266 | `animation` | `.18s ease-in-out wf-face-closed-morph` | 483096 | `.wf-face[data-motion=morph] .wf-face-closed` |
| 267 | `animation` | `wf-face-float .6s ease-in-out var(--wf-face-floats,1)` | 483534 | `.wf-face[data-motion=float] .wf-face-bounce` |
| 268 | `animation` | `wf-face-shake 90ms linear var(--wf-face-shakes,3)` | 483642 | `.wf-face[data-motion=shake] .wf-face-bounce` |
| 269 | `animation` | `.5s ease-in-out both wf-face-dot-float` | 484016 | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle` |
| 270 | `animation-delay` | `.2s` | 484144 | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(2)` |
| 271 | `animation-delay` | `.4s` | 484243 | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(3)` |
| 272 | `animation` | `none` | 485448 | `.wf-arrive,.wf-mark,.wf-unfold,.wf-swap,.wf-draw,.wf-caret,.wf-rail-grow,.wf-land,.wf-slide,.wf-fill-frame-fresh` |
| 273 | `transition` | `none` | 485772 | `.wf-pill,.wf-pill-avatar,.wf-pill-tile,.wf-pill-name,.wf-pill-go,.wf-mark,.wf-station,.wf-lamp,.wf-ink,.wf-tile-frame,.wf-line,.wf-line-icon,.wf-meter-seg,.wf-digest-plot` |
| 274 | `animation` | `none` | 485804 | `.wf-preview-doc` |
| 275 | `transition` | `none` | 485936 | `.wf-face [data-eye-expression=dots] circle,.wf-face-body,.wf-face-lids,.wf-face-closed,.wf-face-eyes,.wf-face-bounce` |
| 276 | `animation` | `none` | 485952 | `.wf-face [data-eye-expression=dots] circle,.wf-face-body,.wf-face-lids,.wf-face-closed,.wf-face-eyes,.wf-face-bounce` |

### B.3 动效声明内的时长/曲线字面量（按值汇总）

| value | 时长次 | 曲线次 | 出现样例（选择器@字符列，最多 8） |
|---|---:|---:|---|
| `ease` | 0 | 112 | `.animate-in@84490`<br>`.transition@187383`<br>`.transition-\[background-color\,backdrop-filter\]@187668`<br>`.transition-\[background-color\,border-color\,box-shadow\]@187946`<br>`.transition-\[background-color\,border-color\,color\,opacity\]@188231`<br>`.transition-\[background-color\,border-color\,color\]@188499`<br>`.transition-\[background-color\,box-shadow\]@188750`<br>`.transition-\[border-color\,box-shadow\]@188993` |
| `0s` | 23 | 0 | `.animate-in@84490`<br>`.data-\[state\=closed\]\:animate-collapsible-up[data-state=closed]@281858`<br>`.data-\[state\=closed\]\:animate-out[data-state=closed]@282149`<br>`.data-\[state\=delayed-open\]\:animate-in[data-state=delayed-open]@282883`<br>`.data-\[state\=open\]\:animate-collapsible-down[data-state=open]@283628`<br>`.data-\[state\=open\]\:animate-in[data-state=open]@283916`<br>`.data-open\:animate-accordion-down:where([data-state=open]),.data-open\:animate-accordion-down:where([data-ope@328184`<br>`.data-open\:animate-in:where([data-state=open]),.data-open\:animate-in:where([data-open]:not([data-open=false]@328532` |
| `ease-in-out` | 0 | 17 | `.ease-in-out@195568`<br>`.tool-call-progress-indeterminate@462651`<br>`[data-zcode-collapsible-animate-close=true][data-state=closed]@464972`<br>`[data-zcode-collapsible-animate-close=true][data-state=closed]>*@465103`<br>`.animate-zcode-alarm-ring@466114`<br>`.workspace-remote-connecting-breathe@467619`<br>`.browser-use-operation-breathe@468880`<br>`.wf-stream-flow@471012` |
| `ease-out` | 0 | 15 | `.composer-thought-slider-thumb@499`<br>`.composer-thought-slider-fill@591`<br>`.composer-thought-slider-fill:before@959`<br>`.composer-thought-slider-stop@1537`<br>`.ease-out@195714`<br>`.data-\[state\=closed\]\:animate-collapsible-up[data-state=closed]@281858`<br>`.data-\[state\=open\]\:animate-collapsible-down[data-state=open]@283628`<br>`.data-open\:animate-accordion-down:where([data-state=open]),.data-open\:animate-accordion-down:where([data-ope@328184` |
| `linear` | 0 | 14 | `.composer-thought-bubble@1271`<br>`.onboarding-logo-sweep>div@3285`<br>`.ease-linear@195644`<br>`.motion-safe\:after\:animate-\[spin_1s_linear_infinite\]:after@291636`<br>`.animated-gradient-text@375870`<br>`.markdown-image-loading-shimmer@463912`<br>`.zcode-task-interaction-countdown-fill@467332`<br>`.wf-fill-frame@477274` |
| `.15s` | 10 | 0 | `.animate-in@84490`<br>`.duration-150@194988`<br>`.data-\[state\=closed\]\:animate-out[data-state=closed]@282149`<br>`.data-\[state\=delayed-open\]\:animate-in[data-state=delayed-open]@282883`<br>`.data-\[state\=open\]\:animate-in[data-state=open]@283916`<br>`.data-open\:animate-in:where([data-state=open]),.data-open\:animate-in:where([data-open]:not([data-open=false]@328532`<br>`.data-closed\:animate-out:where([data-state=closed]),.data-closed\:animate-out:where([data-closed]:not([data-c@330241`<br>`.data-\[state\=closed\]\:\[\&\>div\]\:animate-out[data-state=closed]>div@368533` |
| `.2s` | 7 | 0 | `.composer-thought-slider-fill:before@959`<br>`.duration-200@195045`<br>`.data-\[state\=closed\]\:animate-collapsible-up[data-state=closed]@281858`<br>`.data-\[state\=open\]\:animate-collapsible-down[data-state=open]@283628`<br>`.data-open\:animate-accordion-down:where([data-state=open]),.data-open\:animate-accordion-down:where([data-ope@328184`<br>`.data-closed\:animate-accordion-up:where([data-state=closed]),.data-closed\:animate-accordion-up:where([data-c@329585`<br>`.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(2)@484144` |
| `.16s` | 7 | 0 | `.duration-\[160ms\]@195220`<br>`.highspeed-share-dialog__url svg@427074`<br>`.browser-use-viewport@468967`<br>`.wf-fill-frame@477274` |
| `1.2s` | 7 | 0 | `.highspeed-share-dialog__chart-bars--fast@425777`<br>`.highspeed-share-dialog__chart-marker@426091`<br>`.tool-call-progress-indeterminate@462651`<br>`.task-search-result-highlight@469715`<br>`.wf-stream-flow@471012`<br>`.wf-landed@480439` |
| `.42s` | 6 | 0 | `.highspeed-inline-countdown@412717`<br>`.highspeed-share-dialog__brand@422515`<br>`.highspeed-share-dialog__actions@426349`<br>`.wf-fill-frame[data-fill-on=true]@477463`<br>`.wf-fill-frame-fresh@477592`<br>`.wf-draw@479114` |
| `.12s` | 5 | 0 | `.composer-thought-slider-thumb@499`<br>`.composer-thought-slider-fill@591`<br>`.composer-thought-slider-stop@1537`<br>`.highspeed-share-dialog__brand@422515` |
| `.3s` | 4 | 0 | `.duration-300@195101`<br>`.highspeed-share-dialog__stats@424584`<br>`[data-zcode-collapsible-animate-close=true][data-state=closed]@464972`<br>`[data-zcode-collapsible-animate-close=true][data-state=closed]>*@465103` |
| `cubic-bezier(.45,0,.55,1)` | 0 | 4 | `.highspeed-composer-surface@410742`<br>`.highspeed-particle-layer@412187`<br>`.highspeed-diffusion-canvas@412545` |
| `.52s` | 4 | 0 | `.highspeed-diffusion-canvas@412545`<br>`.highspeed-share-dialog__chart-bars--fast@425777`<br>`.highspeed-share-dialog__chart-marker@426091` |
| `cubic-bezier(.22,1,.36,1)` | 0 | 4 | `.highspeed-share-dialog__brand@422515`<br>`.highspeed-share-dialog__metric@423903`<br>`.highspeed-share-dialog__stats@424584`<br>`.highspeed-share-dialog__actions@426349` |
| `.18s` | 4 | 0 | `.zcode-turn-navigator-enter@463086`<br>`.wf-mark@478787`<br>`.wf-face[data-motion=morph] .wf-face-lids@482740`<br>`.wf-face[data-motion=morph] .wf-face-closed@483096` |
| `.46s` | 3 | 0 | `.highspeed-share-dialog__metric@423903`<br>`.highspeed-share-dialog__stats@424584`<br>`.highspeed-share-dialog__actions@426349` |
| `.23s` | 3 | 0 | `.highspeed-share-dialog__metric@423903`<br>`.wf-face[data-motion=blink] .wf-face-lids@482607`<br>`.wf-face[data-motion=blink] .wf-face-closed@482954` |
| `cubic-bezier(.33,0,.16,1)` | 0 | 3 | `.highspeed-share-dialog__chart-bars--fast@425777`<br>`.highspeed-share-dialog__chart-marker@426091` |
| `.5s` | 2 | 0 | `.duration-500@195157`<br>`.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle@484016` |
| `cubic-bezier(.34,1.56,.64,1)` | 0 | 2 | `.ease-\[cubic-bezier\(0\.34\,1\.56\,0\.64\,1\)\]@195333`<br>`.zcode-reaction-burst>svg@465763` |
| `1s` | 2 | 0 | `.motion-safe\:after\:animate-\[spin_1s_linear_infinite\]:after@291636`<br>`.wf-caret@479171` |
| `1.04s` | 2 | 0 | `.highspeed-composer-surface@410742` |
| `cubic-bezier(.23,1,.32,1)` | 0 | 2 | `.highspeed-inline-countdown@412717`<br>`.highspeed-model-trigger-label-sweep.is-sweep-active@414186` |
| `1.8s` | 2 | 0 | `.markdown-image-loading-shimmer@463912`<br>`.workspace-remote-connecting-breathe@467619` |
| `.6s` | 2 | 0 | `.animate-zcode-alarm-ring@466114`<br>`.wf-face[data-motion=float] .wf-face-bounce@483534` |
| `1.6s` | 2 | 0 | `[data-fork-highlight=true]@470133`<br>`.wf-lamp-running@480223` |
| `.32s` | 2 | 0 | `.wf-preview-doc@476173`<br>`.wf-slide@479369` |
| `5s` | 1 | 0 | `.onboarding-logo-sweep>div@3285` |
| `.1s` | 1 | 0 | `.duration-100@194931` |
| `cubic-bezier(.77,0,.175,1)` | 0 | 1 | `.ease-\[cubic-bezier\(0\.77\,0\,0\.175\,1\)\]@195472` |
| `4s` | 1 | 0 | `.animated-gradient-text@375870` |
| `.444s` | 1 | 0 | `.highspeed-particle-layer@412187` |
| `24ms` | 1 | 0 | `.highspeed-diffusion-canvas@412545` |
| `.8s` | 1 | 0 | `.highspeed-model-trigger-label-sweep.is-sweep-active@414186` |
| `.26s` | 1 | 0 | `.zcode-draft-prompt-waterfall@463391` |
| `cubic-bezier(.22, 1, .36, 1)` | 0 | 1 | `.zcode-draft-prompt-waterfall@463391` |
| `.45s` | 1 | 0 | `.zcode-reaction-burst>svg@465763` |
| `.56s` | 1 | 0 | `.zcode-reaction-burst:after@465974` |
| `60ms` | 1 | 0 | `.zcode-reaction-burst:after@465974` |
| `cubic-bezier(.16,1,.3,1)` | 0 | 1 | `.zcode-reaction-burst:after@465974` |
| `240s` | 1 | 0 | `.zcode-task-interaction-countdown-fill@467332` |
| `1.15s` | 1 | 0 | `.zcode-update-charge-progress [data-slot=progress-indicator]:after@468294` |
| `cubic-bezier(.65,0,.35,1)` | 0 | 1 | `.zcode-update-charge-progress [data-slot=progress-indicator]:after@468294` |
| `.9s` | 1 | 0 | `.browser-use-operation-breathe@468880` |
| `1.4s` | 1 | 0 | `.wf-ws-landed@480385` |
| `2.4s` | 1 | 0 | `.wf-ws-shine@481383` |
| `.36s` | 1 | 0 | `.wf-face-eyes@481986` |
| `.24s` | 1 | 0 | `.wf-face[data-motion=hop] .wf-face-bounce@482823` |
| `90ms` | 1 | 0 | `.wf-face[data-motion=shake] .wf-face-bounce@483642` |
| `.4s` | 1 | 0 | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(3)@484243` |

### B.4 全部 @keyframes（56 个）

| # | name | 关键帧数 |
|---:|---|---:|
| 1 | `composer-thought-bubble-flow` | 3 |
| 2 | `onboarding-logo-border-sweep` | 1 |
| 3 | `gradient-flow` | 3 |
| 4 | `highspeed-inline-countdown-enter` | 2 |
| 5 | `highspeed-model-trigger-sweep` | 2 |
| 6 | `highspeed-share-dialog-fade-up` | 2 |
| 7 | `highspeed-share-dialog-fill-grow` | 2 |
| 8 | `highspeed-share-dialog-marker-rise` | 3 |
| 9 | `highspeed-share-dialog-marker-sweep` | 2 |
| 10 | `tool-call-progress-indeterminate` | 2 |
| 11 | `zcode-turn-navigator-enter` | 2 |
| 12 | `zcode-stream-text-in` | 2 |
| 13 | `zcode-draft-prompt-waterfall` | 2 |
| 14 | `markdown-image-loading-shimmer` | 2 |
| 15 | `zcode-collapsible-up` | 2 |
| 16 | `zcode-collapsible-fade-out` | 2 |
| 17 | `zcode-alarm-ring` | 2 |
| 18 | `zcode-reaction-pop` | 4 |
| 19 | `zcode-reaction-particles` | 3 |
| 20 | `workspace-remote-connecting-breathe` | 2 |
| 21 | `zcode-task-interaction-countdown` | 2 |
| 22 | `zcode-update-charge-sweep` | 3 |
| 23 | `browser-use-operation-breathe` | 2 |
| 24 | `task-search-result-highlight` | 3 |
| 25 | `fork-highlight-pulse` | 3 |
| 26 | `wf-stream-flow` | 2 |
| 27 | `wf-fill-stroke` | 2 |
| 28 | `wf-land` | 1 |
| 29 | `wf-ws-land` | 3 |
| 30 | `wf-ws-shine` | 1 |
| 31 | `wf-face-blink` | 2 |
| 32 | `wf-face-closed-blink` | 2 |
| 33 | `wf-face-morph` | 2 |
| 34 | `wf-face-closed-morph` | 2 |
| 35 | `wf-face-float` | 3 |
| 36 | `wf-face-shake` | 3 |
| 37 | `wf-face-dot-float` | 2 |
| 38 | `wf-face-hop` | 3 |
| 39 | `wf-arrive` | 1 |
| 40 | `wf-mark` | 1 |
| 41 | `wf-unfold` | 1 |
| 42 | `wf-swap` | 1 |
| 43 | `wf-draw` | 1 |
| 44 | `wf-caret` | 1 |
| 45 | `wf-rail-grow` | 1 |
| 46 | `wf-slide` | 1 |
| 47 | `wf-beat` | 4 |
| 48 | `spin` | 1 |
| 49 | `ping` | 1 |
| 50 | `pulse` | 1 |
| 51 | `enter` | 1 |
| 52 | `exit` | 1 |
| 53 | `accordion-down` | 2 |
| 54 | `accordion-up` | 2 |
| 55 | `collapsible-down` | 2 |
| 56 | `collapsible-up` | 2 |

### B.5 prefers-reduced-motion 媒体查询（22 段，全文）

主样式表中 `@media` 含 `prefers-reduced-motion` 共 22 段（16 段 `reduce`、6 段 `no-preference`；其中 1 段为 hover+no-preference）。逐段选择器见下。

```text
[1] @1757 (prefers-reduced-motion:reduce)
.composer-thought-bubbles { display:none }
.composer-thought-bubble { animation:none }
.composer-thought-slider-stop,.composer-thought-slider-thumb,.composer-thought-slider-fill,.composer-thought-slider-fill:before { transition:none }

[2] @3441 (prefers-reduced-motion:reduce)
.onboarding-logo-sweep { display:none }
.onboarding-logo-sweep>div { animation:none }

[3] @291442 (prefers-reduced-motion:no-preference)
.motion-safe\:animate-pulse { animation:var(--animate-pulse) }
.motion-safe\:after\:animate-\[spin_1s_linear_infinite\]:after { content:var(--tw-content); animation:1s linear infinite spin }

[4] @291671 (prefers-reduced-motion:reduce)
.motion-reduce\:translate-y-0 { --tw-translate-y:calc(var(--spacing) * 0); translate:var(--tw-translate-x) var(--tw-translate-y) }
.motion-reduce\:transform-none { transform:none }
.motion-reduce\:animate-none { animation:none }
.motion-reduce\:animate-none\! { animation:none }
.motion-reduce\:transition-opacity { transition-property:opacity; transition-timing-function:var(--tw-ease,var(--default-transition-timing-function)); transition-duration:var(--tw-duration,var(--default-transition-duration)) }
.motion-reduce\:transition-none { transition-property:none }
.motion-reduce\:after\:bg-resize-handle:after { content:var(--tw-content); background-color:var(--color-resize-handle) }
.motion-reduce\:after\:bg-none:after { content:var(--tw-content); background-image:none }

[5] @414628 (prefers-reduced-motion:reduce)
.highspeed-particle-layer,.highspeed-diffusion-canvas { transition:none }
.highspeed-inline-countdown { animation:none }
.highspeed-model-trigger-label-sweep { color:var(--color-highspeed-accent); -webkit-text-fill-color:currentcolor; background-image:none; animation:none }

[6] @428349 (prefers-reduced-motion:reduce)
.highspeed-share-dialog__brand,.highspeed-share-dialog__metric,.highspeed-share-dialog__stats,.highspeed-share-dialog__chart-bars,.highspeed-share-dialog__chart-marker,.highspeed-share-dialog__actions { clip-path:none; animation:none }
.highspeed-share-dialog__chart-marker { left:var(--highspeed-share-marker-left,calc(72% + 1px)); opacity:1; transform:none }

[7] @462068 (prefers-reduced-motion:no-preference)
:is(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) .v4-conversation-inset { transition:--conversation-inset .15s ease-out }

[8] @462791 (prefers-reduced-motion:reduce)
.tool-call-progress-indeterminate { width:100%; animation:none; left:0 }

[9] @463012 (prefers-reduced-motion:no-preference)
.zcode-turn-navigator-enter { animation:.18s ease-out zcode-turn-navigator-enter }

[10] @463514 (prefers-reduced-motion:reduce)
.zcode-draft-prompt-waterfall { animation:none }

[11] @463974 (prefers-reduced-motion:reduce)
.markdown-image-loading-shimmer { animation:none }

[12] @465335 (prefers-reduced-motion:reduce)
[data-zcode-reveal] { transition:none }
[data-zcode-reveal-marker]::marker { transition:none }
[data-zcode-stream-animate=true],[data-zcode-chat-loading-animate=true],[data-zcode-collapsible-animate-close=true][data-state=closed],[data-zcode-collapsible-animate-close=true][data-state=closed]>* { animation:none }

[13] @466685 (prefers-reduced-motion:reduce)
.zcode-reaction-burst>svg,.zcode-reaction-burst:after { animation:none }

[14] @467434 (prefers-reduced-motion:reduce)
.zcode-task-interaction-countdown-fill { transform:scaleX(var(--zcode-interaction-progress,1)); animation:none }

[15] @468534 (prefers-reduced-motion:reduce)
.zcode-update-charge-progress [data-slot=progress-indicator]:after { opacity:.2; animation:none; transform:none }

[16] @469096 (prefers-reduced-motion:reduce)
.browser-use-operation-breathe { opacity:1; will-change:auto; animation:none; transform:none }
.browser-use-viewport { transition:none }

[17] @470178 (hover:hover) and (prefers-reduced-motion:no-preference)
.task-title-marquee:hover .task-title-marquee-track { will-change:transform }

[18] @470950 (prefers-reduced-motion:no-preference)
.wf-stream-flow { animation:wf-stream-flow 1.2s var(--wf-ease,ease-in-out) infinite }

[19] @480160 (prefers-reduced-motion:no-preference)
.wf-lamp-running { animation:wf-beat var(--wf-beat,1.6s) var(--wf-ease,ease-in-out) infinite }

[20] @480532 (prefers-reduced-motion:reduce)
.wf-landed { animation:none }

[21] @481603 (prefers-reduced-motion:reduce)
.wf-ws-landed,.wf-ws-body,.wf-ws-peek,.wf-ws-rule { animation:none }
.wf-ws-shine { color:var(--color-foreground-subtle); background:0 0; animation:none }

[22] @485296 (prefers-reduced-motion:reduce)
.wf-arrive,.wf-mark,.wf-unfold,.wf-swap,.wf-draw,.wf-caret,.wf-rail-grow,.wf-land,.wf-slide,.wf-fill-frame-fresh { animation:none }
.wf-draw { stroke-dashoffset:0 }
.wf-pill,.wf-pill-avatar,.wf-pill-tile,.wf-pill-name,.wf-pill-go,.wf-mark,.wf-station,.wf-lamp,.wf-ink,.wf-tile-frame,.wf-line,.wf-line-icon,.wf-meter-seg,.wf-digest-plot,.wf-foldable,.wf-folded,.wf-ledge-lamp,.wf-fill-frame,.wf-fill-head,.wf-sb,.wf-fill-frame[data-fill-on=true] { transition:none }
.wf-preview-doc { animation:none }
.wf-face [data-eye-expression=dots] circle,.wf-face-body,.wf-face-lids,.wf-face-closed,.wf-face-eyes,.wf-face-bounce { transition:none; animation:none }


```

## 附录 C：插件 src/client 当前动效实现（逐项可核对）

口径：仅统计 `src/client` 下当前 `.ts/.tsx/.css`（99 个文件），排除全部 `*.bak*` 备份文件。行号为本仓当前工作树行号。

### C.1 `--dcu-motion-*` 全部命中（token / 次数 / 文件:行）

| token | 总次数 | 消费点（file:line，逐条） |
|---|---:|---|
| `--dcu-motion-collapse` | 9 | `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:165`, `src/client/zcode-theme.ts:138`, `src/client/zcode-theme.ts:138`, `src/client/zcode-theme.ts:221`, `src/client/conversation-layout.ts:225`, `src/client/conversation-layout.ts:225` |
| `--dcu-motion-enter` | 28 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:176`, `src/client/CodexSidebar.tsx:176`, `src/client/CodexSidebar.tsx:177`, `src/client/CodexSidebar.tsx:177`, `src/client/CodexSidebar.tsx:252`, `src/client/CodexSidebar.tsx:252`, `src/client/CodexSidebar.tsx:257`, `src/client/CodexSidebar.tsx:257`, `src/client/CodexSidebar.tsx:345`, `src/client/CodexSidebar.tsx:345`, `src/client/CodexSidebar.tsx:348`, `src/client/CodexSidebar.tsx:348`, `src/client/zcode-theme.ts:142`, `src/client/zcode-theme.ts:142`, `src/client/zcode-theme.ts:221`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:290`, `src/client/settings-page-styles.ts:169`, `src/client/settings-page-styles.ts:169`, `src/client/settings-page-styles.ts:170`, `src/client/settings-page-styles.ts:170`, `src/client/settings-page-styles.ts:171`, `src/client/settings-page-styles.ts:171` |
| `--dcu-motion-exit` | 11 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:252`, `src/client/zcode-theme.ts:143`, `src/client/zcode-theme.ts:143`, `src/client/zcode-theme.ts:221`, `src/client/CodexWorkspaceBrowser.tsx:290` |
| `--dcu-motion-feedback` | 87 | `src/client/CodexSidebar.tsx:158`, `src/client/CodexSidebar.tsx:158`, `src/client/CodexSidebar.tsx:158`, `src/client/CodexSidebar.tsx:158`, `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:166`, `src/client/CodexSidebar.tsx:166`, `src/client/CodexSidebar.tsx:166`, `src/client/CodexSidebar.tsx:166`, `src/client/CodexSidebar.tsx:348`, `src/client/CodexSidebar.tsx:348`, `src/client/CodexSidebar.tsx:472`, `src/client/CodexSidebar.tsx:472`, `src/client/CodexSidebar.tsx:609`, `src/client/CodexSidebar.tsx:609`, `src/client/new-conversation-style.ts:24`, `src/client/new-conversation-style.ts:24`, `src/client/new-conversation-style.ts:24`, `src/client/new-conversation-style.ts:24`, `src/client/new-conversation-style.ts:34`, `src/client/new-conversation-style.ts:34`, `src/client/composer-visuals.ts:24`, `src/client/composer-visuals.ts:24`, `src/client/zcode-theme.ts:131`, `src/client/zcode-theme.ts:131`, `src/client/zcode-theme.ts:221`, `src/client/zcode-theme.ts:480`, `src/client/zcode-theme.ts:480`, `src/client/zcode-theme.ts:480`, `src/client/zcode-theme.ts:480`, `src/client/zcode-theme.ts:480`, `src/client/zcode-theme.ts:480`, `src/client/TurnNavigator.tsx:33`, `src/client/TurnNavigator.tsx:33`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/TurnNavigator.tsx:34`, `src/client/conversation-layout.ts:139`, `src/client/conversation-layout.ts:139`, `src/client/conversation-layout.ts:242`, `src/client/conversation-layout.ts:242`, `src/client/conversation-layout.ts:242`, `src/client/conversation-layout.ts:242`, `src/client/conversation-layout.ts:245`, `src/client/conversation-layout.ts:245`, `src/client/conversation-layout.ts:454`, `src/client/conversation-layout.ts:454`, `src/client/CodexWorkspaceBrowser.tsx:210`, `src/client/CodexWorkspaceBrowser.tsx:210`, `src/client/CodexWorkspaceBrowser.tsx:212`, `src/client/CodexWorkspaceBrowser.tsx:212`, `src/client/CodexWorkspaceBrowser.tsx:303`, `src/client/CodexWorkspaceBrowser.tsx:303`, `src/client/CodexWorkspaceBrowser.tsx:303`, `src/client/CodexWorkspaceBrowser.tsx:303`, `src/client/DesktopNavigationControls.tsx:7`, `src/client/DesktopNavigationControls.tsx:7`, `src/client/DesktopNavigationControls.tsx:7`, `src/client/DesktopNavigationControls.tsx:7`, `src/client/archive-confirm.ts:42`, `src/client/archive-confirm.ts:42`, `src/client/settings-page-styles.ts:70`, `src/client/settings-page-styles.ts:70`, `src/client/settings-page-styles.ts:80`, `src/client/settings-page-styles.ts:80`, `src/client/settings-page-styles.ts:145`, `src/client/settings-page-styles.ts:145`, `src/client/settings-page-styles.ts:152`, `src/client/settings-page-styles.ts:152`, `src/client/settings-page-styles.ts:156`, `src/client/settings-page-styles.ts:156`, `src/client/settings-page-styles.ts:160`, `src/client/settings-page-styles.ts:160`, `src/client/settings-page-styles.ts:160`, `src/client/settings-page-styles.ts:160`, `src/client/settings-page-styles.ts:172`, `src/client/settings-page-styles.ts:172`, `src/client/settings-page-styles.ts:172`, `src/client/settings-page-styles.ts:172` |
| `--dcu-motion-move` | 40 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:165`, `src/client/CodexSidebar.tsx:273`, `src/client/CodexSidebar.tsx:273`, `src/client/CodexSidebar.tsx:322`, `src/client/CodexSidebar.tsx:322`, `src/client/CodexSidebar.tsx:328`, `src/client/CodexSidebar.tsx:328`, `src/client/CodexSidebar.tsx:336`, `src/client/CodexSidebar.tsx:336`, `src/client/CodexSidebar.tsx:658`, `src/client/CodexSidebar.tsx:658`, `src/client/AboutSection.tsx:37`, `src/client/AboutSection.tsx:37`, `src/client/conversation-header.ts:46`, `src/client/conversation-header.ts:46`, `src/client/conversation-header.ts:46`, `src/client/conversation-header.ts:46`, `src/client/conversation-header.ts:46`, `src/client/conversation-header.ts:46`, `src/client/zcode-theme.ts:137`, `src/client/zcode-theme.ts:137`, `src/client/zcode-theme.ts:221`, `src/client/TurnNavigator.tsx:28`, `src/client/TurnNavigator.tsx:28`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:322`, `src/client/CodexWorkspaceBrowser.tsx:322`, `src/client/sidebar-width.ts:456`, `src/client/settings-page-styles.ts:160`, `src/client/settings-page-styles.ts:160`, `src/client/settings-page-styles.ts:162`, `src/client/settings-page-styles.ts:162` |
| `--dcu-motion-press` | 5 | `src/client/CodexSidebar.tsx:472`, `src/client/CodexSidebar.tsx:472`, `src/client/zcode-theme.ts:144`, `src/client/zcode-theme.ts:144`, `src/client/zcode-theme.ts:221` |

定义块：`src/client/zcode-theme.ts:123-145`；reduce 归零：`zcode-theme.ts:220-226`。
r1 的「五档 + press 共六档」由上表证实；本表同时包含同一行多次消费（如一行写 duration+ease 会记 2 次）。

### C.2 插件 @keyframes 全部定义（22 个名字）

| name | file:line |
|---|---|
| `dcu-about-progress-wave` | `src/client/AboutSection.tsx:37` |
| `dcu-about-pulse` | `src/client/ConnectorsSection.tsx:37`, `src/client/AboutSection.tsx:50` |
| `dcu-archive-fade` | `src/client/archive-confirm.ts:36` |
| `dcu-archive-fade-out` | `src/client/archive-confirm.ts:51` |
| `dcu-archive-in` | `src/client/archive-confirm.ts:38` |
| `dcu-archive-out` | `src/client/archive-confirm.ts:53` |
| `dcu-ctx-menu-in` | `src/client/zcode-theme.ts:435` |
| `dcu-search-dialog-in` | `src/client/CodexSidebar.tsx:348` |
| `dcu-search-scrim-in` | `src/client/CodexSidebar.tsx:348` |
| `dcu-settings-content-enter` | `src/client/settings-page-styles.ts:175` |
| `dcu-settings-enter` | `src/client/settings-page-styles.ts:173` |
| `dcu-settings-nav-enter` | `src/client/settings-page-styles.ts:174` |
| `dcu-sidebar-compact-in` | `src/client/CodexSidebar.tsx:155` |
| `dcu-sidebar-expanded-in` | `src/client/CodexSidebar.tsx:149` |
| `dcu-spin` | `src/client/zcode-theme.ts:203` |
| `dcu-startup-logo-pop` | `src/client/startup-splash.ts:40` |
| `dcu-tip-in` | `src/client/CodexWorkspaceBrowser.tsx:290` |
| `dcu-tip-out` | `src/client/CodexWorkspaceBrowser.tsx:290` |
| `dcu-wb-section-in` | `src/client/CodexWorkspaceBrowser.tsx:203` |
| `spin` | `src/client/zcode-theme.ts:179` |
| `startup-logo-pop` | `src/client/startup-splash.ts:3` |
| `里含` | `src/client/CodexSidebar.tsx:320`, `src/client/sidebar-width.ts:715` |

### C.3 插件 animation/transition 声明逐值（60 种 / 104 次）

| # | 声明值（截断 220 字符） | 次数 | file:line（最多 8） |
|---:|---|---:|---|
| 1 | `transition: none` | 14 | `src/client/CodexSidebar.tsx:175`, `src/client/CodexSidebar.tsx:274`, `src/client/CodexSidebar.tsx:340`, `src/client/CodexSidebar.tsx:341`, `src/client/CodexSidebar.tsx:360`, `src/client/CodexSidebar.tsx:606`, `src/client/CodexSidebar.tsx:623`, `src/client/new-conversation-style.ts:41` |
| 2 | `animation: none` | 12 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:341`, `src/client/CodexSidebar.tsx:360`, `src/client/zcode-theme.ts:223`, `src/client/zcode-theme.ts:224`, `src/client/zcode-theme.ts:225`, `src/client/CodexWorkspaceBrowser.tsx:203`, `src/client/CodexWorkspaceBrowser.tsx:290` |
| 3 | `transition: background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 9 | `src/client/CodexSidebar.tsx:348`, `src/client/new-conversation-style.ts:34`, `src/client/conversation-layout.ts:454`, `src/client/CodexWorkspaceBrowser.tsx:212`, `src/client/archive-confirm.ts:42`, `src/client/settings-page-styles.ts:70`, `src/client/settings-page-styles.ts:80`, `src/client/settings-page-styles.ts:145` |
| 4 | `transition: background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 4 | `src/client/CodexSidebar.tsx:158`, `src/client/CodexSidebar.tsx:166`, `src/client/DesktopNavigationControls.tsx:7`, `src/client/settings-page-styles.ts:172` |
| 5 | `animation: dcu-sidebar-compact-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 3 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:176`, `src/client/CodexSidebar.tsx:257` |
| 6 | `transition: transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 3 | `src/client/CodexSidebar.tsx:322`, `src/client/TurnNavigator.tsx:28`, `src/client/settings-page-styles.ts:162` |
| 7 | `animation: dcu-about-pulse 2s cubic-bezier(.4,0,.6,1) infinite` | 2 | `src/client/ConnectorsSection.tsx:36`, `src/client/AboutSection.tsx:49` |
| 8 | `animation: dcu-sidebar-expanded-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 2 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexSidebar.tsx:177` |
| 9 | `transition: opacity var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 2 | `src/client/CodexSidebar.tsx:609`, `src/client/conversation-layout.ts:139` |
| 10 | `transition: opacity var(--dcu-motion-move-duration) var(--dcu-motion-move-ease),transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 2 | `src/client/CodexSidebar.tsx:149`, `src/client/CodexWorkspaceBrowser.tsx:203` |
| 11 | `transition: transform var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 2 | `src/client/conversation-layout.ts:245`, `src/client/settings-page-styles.ts:152` |
| 12 | `animation: Animation | undefined` | 1 | `src/client/scrollbar-autohide.ts:41` |
| 13 | `animation: dcu-about-progress-wave 1.2s ease-in-out infinite` | 1 | `src/client/AboutSection.tsx:37` |
| 14 | `animation: dcu-archive-fade var(--dcu-tw-anim-duration) ease` | 1 | `src/client/archive-confirm.ts:34` |
| 15 | `animation: dcu-archive-fade-out var(--dcu-tw-anim-duration) ease forwards` | 1 | `src/client/archive-confirm.ts:50` |
| 16 | `animation: dcu-archive-in var(--dcu-tw-anim-duration) ease` | 1 | `src/client/archive-confirm.ts:37` |
| 17 | `animation: dcu-archive-out var(--dcu-tw-anim-duration) ease forwards` | 1 | `src/client/archive-confirm.ts:52` |
| 18 | `animation: dcu-ctx-menu-in var(--dcu-tw-anim-duration,100ms) ease` | 1 | `src/client/zcode-theme.ts:436` |
| 19 | `animation: dcu-search-dialog-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 1 | `src/client/CodexSidebar.tsx:348` |
| 20 | `animation: dcu-search-scrim-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 1 | `src/client/CodexSidebar.tsx:345` |
| 21 | `animation: dcu-settings-content-enter var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 1 | `src/client/settings-page-styles.ts:171` |
| 22 | `animation: dcu-settings-enter var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 1 | `src/client/settings-page-styles.ts:169` |
| 23 | `animation: dcu-settings-nav-enter var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 1 | `src/client/settings-page-styles.ts:170` |
| 24 | `animation: dcu-sidebar-compact-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease) var(--dcu-motion-exit-duration) both` | 1 | `src/client/CodexSidebar.tsx:252` |
| 25 | `animation: dcu-spin 1s linear infinite` | 1 | `src/client/zcode-theme.ts:185` |
| 26 | `animation: dcu-startup-logo-pop 0.72s cubic-bezier(0.22,1,0.36,1) forwards` | 1 | `src/client/startup-splash.ts:34` |
| 27 | `animation: dcu-tip-in var(--dcu-motion-enter-duration,150ms) ease` | 1 | `src/client/CodexWorkspaceBrowser.tsx:290` |
| 28 | `animation: dcu-tip-out var(--dcu-motion-exit-duration,150ms) ease forwards` | 1 | `src/client/CodexWorkspaceBrowser.tsx:290` |
| 29 | `animation: dcu-wb-section-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)` | 1 | `src/client/CodexWorkspaceBrowser.tsx:203` |
| 30 | `animation: none!important` | 1 | `src/client/zcode-theme.ts:217` |
| 31 | `animation: undefined` | 1 | `src/client/scrollbar-autohide.ts:100` |
| 32 | `transition: background var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 1 | `src/client/CodexWorkspaceBrowser.tsx:210` |
| 33 | `transition: background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),border-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 1 | `src/client/new-conversation-style.ts:24` |
| 34 | `transition: background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),border-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),color var(--dcu-motion-feedback-duration) ` | 1 | `src/client/zcode-theme.ts:480` |
| 35 | `transition: background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),transform var(--dcu-motion-move-duration) var(--d` | 1 | `src/client/settings-page-styles.ts:160` |
| 36 | `transition: background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),transform var(--dcu-motion-press-duration) var(--dcu-motion-press-ease)` | 1 | `src/client/CodexSidebar.tsx:472` |
| 37 | `transition: background-color var(--dcu-motion-feedback-duration,150ms) var(--dcu-motion-feedback-ease,cubic-bezier(.4,0,.2,1))` | 1 | `src/client/composer-visuals.ts:24` |
| 38 | `transition: border-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),box-shadow var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 1 | `src/client/CodexWorkspaceBrowser.tsx:303` |
| 39 | `transition: clip-path var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/CodexSidebar.tsx:336` |
| 40 | `transition: color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 1 | `src/client/TurnNavigator.tsx:33` |
| 41 | `transition: color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)` | 1 | `src/client/conversation-layout.ts:242` |
| 42 | `transition: grid-template-rows var(--dcu-motion-collapse-duration) var(--dcu-motion-collapse-ease),opacity var(--dcu-motion-collapse-duration) var(--dcu-motion-collapse-ease)` | 1 | `src/client/CodexSidebar.tsx:165` |
| 43 | `transition: left var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/CodexSidebar.tsx:328` |
| 44 | `transition: max-height var(--dcu-motion-collapse-duration) var(--dcu-motion-collapse-ease)` | 1 | `src/client/conversation-layout.ts:225` |
| 45 | `transition: none —— CSS 管不到 JS 驱动的滚动动画。` | 1 | `src/client/scroll-anim.ts:94` |
| 46 | `transition: none —— 把五档时长一起归零，` | 1 | `src/client/zcode-theme.ts:218` |
| 47 | `transition: none 块保留（它们同时覆盖未令牌化的宿主元素）。 */` | 1 | `src/client/zcode-theme.ts:219` |
| 48 | `transition: none 用于写起点，挂上 motion 标记后移除，` | 1 | `src/client/CodexSidebar.tsx:334` |
| 49 | `transition: none!important` | 1 | `src/client/zcode-theme.ts:217` |
| 50 | `transition: none。` | 1 | `src/client/conversation-layout.ts:215` |
| 51 | `transition: opacity 0.16s ease` | 1 | `src/client/startup-splash.ts:29` |
| 52 | `transition: opacity var(--dcu-motion-exit-duration) var(--dcu-motion-exit-ease),transform var(--dcu-motion-exit-duration) var(--dcu-motion-exit-ease),visibility var(--dcu-motion-exit-duration) var(--dcu-motion-exit-ease)` | 1 | `src/client/CodexSidebar.tsx:149` |
| 53 | `transition: opacity var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/CodexSidebar.tsx:165` |
| 54 | `transition: opacity var(--dcu-wb-disclosure-duration) var(--dcu-wb-disclosure-ease),transform var(--dcu-wb-disclosure-duration) var(--dcu-wb-disclosure-ease)` | 1 | `src/client/CodexWorkspaceBrowser.tsx:322` |
| 55 | `transition: padding-right var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/CodexSidebar.tsx:273` |
| 56 | `transition: transform .15s cubic-bezier(0,0,.2,1),opacity .15s cubic-bezier(0,0,.2,1),background-color .15s cubic-bezier(0,0,.2,1)` | 1 | `src/client/CodexSidebar.tsx:651` |
| 57 | `transition: transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease),width var(--dcu-motion-move-duration) var(--dcu-motion-move-ease),opacity var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/conversation-header.ts:46` |
| 58 | `transition: translate var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/CodexSidebar.tsx:658` |
| 59 | `transition: width var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),height var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),flex-basis var(--dcu-motion-feedback-duration) var(--dcu-mo` | 1 | `src/client/TurnNavigator.tsx:34` |
| 60 | `transition: width var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)` | 1 | `src/client/AboutSection.tsx:37` |

### C.4 插件 prefers-reduced-motion 全部命中

| file:line | 内容（截断 260 字符） |
|---|---|
| `src/client/ConnectorsSection.tsx:36` | `@media (prefers-reduced-motion:no-preference){.dcu-connector-skeleton-row{animation:dcu-about-pulse 2s cubic-bezier(.4,0,.6,1) infinite}}` |
| `src/client/CodexSidebar.tsx:341` | `@media (prefers-reduced-motion:reduce){[data-dcu-codex-sidebar-initialized],#root [data-dcu-codex-sidebar-initialized]:not([data-dragging]),[data-dcu-codex-sidebar-initialized][data-dcu-sidebar-motion]:not([data-dragging]) [data-dcu-center-column],[data-dcu-co` |
| `src/client/CodexSidebar.tsx:360` | `.dcu-search-empty{padding:20px 16px;text-align:center;color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base);line-height:1.625}@media (prefers-reduced-motion:reduce){.dcu-expanded-shell,.dcu-root.dcu-compact .dcu-compact-shell,.dcu-foot,.dcu-sea` |
| `src/client/CodexSidebar.tsx:603` | `@media (prefers-reduced-motion:reduce){` |
| `src/client/CodexSidebar.tsx:622` | `@media (prefers-reduced-motion:reduce){` |
| `src/client/CodexSidebar.tsx:1041` | `if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true) {` |
| `src/client/AboutSection.tsx:49` | `@media (prefers-reduced-motion:no-preference){.dcu-about-skeleton-row{animation:dcu-about-pulse 2s cubic-bezier(.4,0,.6,1) infinite}}` |
| `src/client/new-conversation-style.ts:41` | `@media(prefers-reduced-motion:reduce){.dcu-home-card{transition:none}}` |
| `src/client/zcode-theme.ts:204` | `/* 文档隐藏时暂停动效（移植自 ZCode styles.css:84-92 的 html[data-document-hidden]）。` |
| `src/client/zcode-theme.ts:210` | `* 与下面 prefers-reduced-motion 的分工：本块解决**内存**（页面不可见期间不创建动画对象），` |
| `src/client/zcode-theme.ts:216` | `* html[data-document-hidden] 下，且该属性只在页面不可见时存在，所以日常零开销。 */` |
| `src/client/zcode-theme.ts:217` | `html[data-document-hidden] *,html[data-document-hidden] *::before,html[data-document-hidden] *::after{transition:none!important;animation:none!important}` |
| `src/client/zcode-theme.ts:220` | `@media (prefers-reduced-motion:reduce){` |
| `src/client/zcode-theme.ts:379` | `@media (prefers-reduced-motion:reduce){:root{--dcu-tw-anim-duration:0ms}}` |
| `src/client/zcode-theme.ts:485` | `@media (prefers-reduced-motion:reduce){.dcu-wb-pinned-list>.dcu-wb-empty{transition:none}}` |
| `src/client/TurnNavigator.tsx:29` | `@media (prefers-reduced-motion:reduce){.dcu-turn-navigator[data-dcu-rail-sync]{transition:none}}` |
| `src/client/TurnNavigator.tsx:42` | `@media (prefers-reduced-motion:reduce){.dcu-turn-link,.dcu-turn-link::before{transition:none}}` |
| `src/client/CodexSettingsPage.tsx:81` | `if (element?.animate === undefined || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { finish(); return }` |
| `src/client/CodexWorkspaceBrowser.tsx:132` | `if (wasOpen === open || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined` |
| `src/client/CodexWorkspaceBrowser.tsx:203` | `.dcu-wb-section-head{position:relative;display:flex;align-items:center;min-height:28px;padding:0;border-radius:var(--dsw-radius-lg)}.dcu-wb-section-head:hover .dcu-wb-actions{display:flex}.dcu-wb-section-label{position:relative;display:flex;align-items:center;` |
| `src/client/CodexWorkspaceBrowser.tsx:290` | `.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-tip-bg);box-shadow:var(--dcu-tip-shadow);c` |
| `src/client/CodexWorkspaceBrowser.tsx:322` | `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--dcu-sidebar-tertiary);font-size:var(--ds` |
| `src/client/document-hidden-motion-pause.ts:18` | `* | `prefers-reduced-motion` | 用户偏好 | 可访问性：不要动效 |` |
| `src/client/document-hidden-motion-pause.ts:19` | `* | `data-document-hidden` | 页面不可见 | 内存：隐藏期间不创建动画对象 |` |
| `src/client/document-hidden-motion-pause.ts:27` | `* `html[data-document-hidden]`，排查「后台是否真的停了」不需要读 JS 状态。` |
| `src/client/document-hidden-motion-pause.ts:32` | `export const DOCUMENT_HIDDEN_ATTRIBUTE = 'data-document-hidden'` |
| `src/client/scrollbar-autohide.ts:46` | `&& window.matchMedia('(prefers-reduced-motion: reduce)').matches` |
| `src/client/archive-confirm.ts:54` | `@media (prefers-reduced-motion:reduce){.dcu-archive-scrim,.dcu-archive-dialog{animation:none}}` |
| `src/client/archive-confirm.ts:92` | `&& window.matchMedia('(prefers-reduced-motion: reduce)').matches` |
| `src/client/sidebar-width.ts:451` | `return win.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true` |
| `src/client/settings-page-styles.ts:201` | `@media(prefers-reduced-motion:reduce){.dcu-settings-trigger,.dcu-settings-trigger-content svg,.dcu-settings-back,.dcu-settings-link{transition:none}.dcu-settings-trigger:hover svg,.dcu-settings-trigger:active{transform:none}.dcu-settings-page,.dcu-settings-nav` |
| `src/client/scroll-anim.ts:97` | `if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {` |
| `src/client/startup-splash.ts:41` | `@media (prefers-reduced-motion: reduce){.dcu-splash-badge{opacity:1;transform:scale(1);animation:none}}` |
| `src/client/startup-splash.ts:74` | `const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true` |
| `src/client/user-bubble-collapse.ts:7` | `*   溢出且未展开时内容底部渐隐（mask 70% → 100%）；prefers-reduced-motion 关闭过渡；` |

### C.5 插件 JS 动效 API 与常量（逐行证据）

| file:line | 原文 |
|---|---|
| `src/client/document-hidden-motion-pause.ts:18` | `* | `prefers-reduced-motion` | 用户偏好 | 可访问性：不要动效 |` |
| `src/client/scrollbar-autohide.ts:29` | `/** 空闲熄灭延时（ZCode setTimeout(…,1e3)）。 */` |
| `src/client/scrollbar-autohide.ts:30` | `const IDLE_MS = 1000` |
| `src/client/scrollbar-autohide.ts:31` | `/** 显/灭渐变时长与曲线（ZCode el.animate(duration:200,easing:'ease')）。 */` |
| `src/client/scrollbar-autohide.ts:32` | `const FADE_MS = 200` |
| `src/client/scrollbar-autohide.ts:46` | `&& window.matchMedia('(prefers-reduced-motion: reduce)').matches` |
| `src/client/scrollbar-autohide.ts:85` | `state.animation = el.animate(keyframes, { duration: FADE_MS, easing: 'ease' })` |
| `src/client/scrollbar-autohide.ts:102` | `state.timer = window.setTimeout(() => {` |
| `src/client/scrollbar-autohide.ts:105` | `}, IDLE_MS)` |
| `src/client/scrollbar-autohide.ts:179` | `moveFrame = window.requestAnimationFrame(() => {` |
| `src/client/scroll-anim.ts:97` | `if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {` |
| `src/client/scroll-anim.ts:129` | `anim.frame = requestAnimationFrame(() => {` |
| `src/client/scroll-anim.ts:130` | `anim.frame = requestAnimationFrame(() => { slideTail(scroller, to, anim, jumpBase) })` |
| `src/client/scroll-anim.ts:151` | `const duration = scrollDurationFor(to - from)` |
| `src/client/scroll-anim.ts:167` | `const progress = Math.min(1, (performance.now() - start) / duration)` |
| `src/client/scroll-anim.ts:171` | `anim.frame = requestAnimationFrame(step)` |
| `src/client/scroll-anim.ts:177` | `anim.frame = requestAnimationFrame(step)` |
| `src/client/startup-splash.ts:22` | `const HARD_CAP_MS = 3000` |
| `src/client/startup-splash.ts:24` | `const FADE_OUT_MS = 160` |
| `src/client/startup-splash.ts:26` | `const REMOVE_DELAY_MS = 500` |
| `src/client/startup-splash.ts:41` | `@media (prefers-reduced-motion: reduce){.dcu-splash-badge{opacity:1;transform:scale(1);animation:none}}` |
| `src/client/startup-splash.ts:56` | `window.setTimeout(() => splash.remove(), REMOVE_DELAY_MS)` |
| `src/client/startup-splash.ts:58` | `if (style !== null) window.setTimeout(() => style.remove(), REMOVE_DELAY_MS)` |
| `src/client/startup-splash.ts:74` | `const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true` |
| `src/client/startup-splash.ts:86` | `window.requestAnimationFrame(poll)` |
| `src/client/startup-splash.ts:88` | `window.requestAnimationFrame(poll)` |
| `src/client/startup-splash.ts:91` | `window.setTimeout(ready, HARD_CAP_MS)` |
| `src/client/startup-splash.ts:94` | `if (reduced) window.setTimeout(ready, FADE_OUT_MS)` |

## 附录 D：宿主 JS / 沙箱 CSS 动效取证

扫描 `out/` 下全部 2818 个 JS 文件（含 renderer/main/host/plugin-sandbox；不含 node_modules）。计数为正则命中数，含第三方库；下表给出逐文件分布，正文只裁决与 ZCode 自有界面直接相关的片段。

### D.1 模式计数（文件:命中数）

| 模式 | 总命中 | 文件数 | 文件:次数（全部） |
|---|---:|---:|---|
| prefers-reduced-motion | 28 | 4 | `out/renderer/assets/styles-CcuRr74i.js:24`, `out/renderer/assets/chart-LsLLVFPz.js:2`, `out/renderer/assets/index-C_aBzxsu.js:1`, `out/main/index.js:1` |
| Element.animate() | 16 | 5 | `out/renderer/assets/styles-CcuRr74i.js:8`, `out/renderer/assets/cytoscape.esm-BkOOBMON.js:3`, `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js:3`, `out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js:1`, `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js:1` |
| duration:<数字> | 34 | 7 | `out/renderer/assets/styles-CcuRr74i.js:25`, `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js:4`, `out/renderer/assets/chart-LsLLVFPz.js:1`, `out/renderer/assets/cytoscape.esm-BkOOBMON.js:1`, `out/renderer/assets/src-wEjiIQi3.js:1`, `out/plugin-sandbox/vendor/d3-7.9.0.min.js:1`, `out/main/index.js:1` |
| easing:<字面量> | 16 | 6 | `out/renderer/assets/styles-CcuRr74i.js:11`, `out/renderer/assets/chart-LsLLVFPz.js:1`, `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js:1`, `out/host/index.js:1`, `out/scheduler/index.js:1`, `out/main/chunk-TQ7RO2B7.js:1` |
| data-document-hidden | 0 | 0 |  |

### D.2 关键上下文（字符偏移，单行压缩 JS）

下表 offset 为该 JS 文件内的 0 基字符偏移；`...` 前后为原文切片。

| file:offset | 原文片段 |
|---|---|
| `out/renderer/assets/styles-CcuRr74i.js@6342637` — 工作区侧栏：duration-200 ease-out | `…$.jsx)(`div`,{ref:Vn,"data-panel":``,"data-workspace-sidebar-panel":`true`,id:`sidebar`,className:Z(`w-[var(--workspace-sidebar-panel-width)] max-w-[50%] flex-none overflow-hidden duration-200 ease-out transition-[width,opacity] data-[workspace-sidebar-resizing=true]:transition-opacity motion-reduce:transition-none`,cn&&Z(Ir?`max-md:!h-[var(--web-remote-navigation-height)] max-md:!min-h-0 max-md:!w-full max-md:!max…` |
| `out/renderer/assets/styles-CcuRr74i.js@2607720` — 任务分组布局：150ms cubic-bezier(0.2,0,0,1) | `…:r,over:{type:`task`,taskKey:i},position:n})}function pIt(e){return e.nodes.map(e=>e.type===`task`?`t:${vI(e.task)}`:`g:${e.group.id}[${e.tasks.map(vI).join(`,`)}]`).join(`\|`)}var mIt={duration:150,easing:`cubic-bezier(0.2, 0, 0, 1)`},hIt={x:.1,y:.1};function gIt(e){let t=new Map;return e?(e.querySelectorAll(`[data-grouped-layout-key]`).forEach(e=>{let n=e.getAttribute(`data-grouped-l…` |
| `out/renderer/assets/styles-CcuRr74i.js@2019880` — 拖拽排序：200ms ease | `…t=e=>{let{containerId:t,isSorting:n,wasDragging:r,index:i,items:a,newIndex:o,previousItems:s,previousContainerId:c,transition:l}=e;return!l\|\|!r\|\|s!==a&&i===o?!1:n?!0:o!==i&&t===c},ESt={duration:200,easing:`ease`},DSt=`transform`,OSt=gF.Transition.toString({property:DSt,duration:0,easing:`linear`}),kSt={roleDescription:`sortable`};function ASt(e){let{disabled:t,index:n,node:r,rect:i}=e…` |
| `out/renderer/assets/styles-CcuRr74i.js@1737160` — 宿主 Web Animations：150ms ease-out | `…(o\|\|s)&&(t.offsetWidth,t.style.removeProperty(`transition`)),s&&(t.style.transformOrigin=but(n),t.animate?.([{opacity:0,transform:`scale(0.92)`},{opacity:1,transform:`scale(1)`}],{duration:150,easing:`ease-out`}))};O.current=i,i();let a=typeof ResizeObserver>`u`?null:new ResizeObserver(i);return a?.observe(r),window.addEventListener(`resize`,i),()=>{a?.disconnect(),window.removeEventListener(`resi…` |
| `out/renderer/assets/styles-CcuRr74i.js@4783357` — 宿主 Web Animations：280ms ease-out | `…{transform:`translateX(0)`},{transform:`translateX(-4px)`},{transform:`translateX(4px)`},{transform:`translateX(-2px)`},{transform:`translateX(2px)`},{transform:`translateX(0)`}],{duration:280,easing:`ease-out`})??null);return}g()},z=S\|\|C!==null,B=S&&!C,ee=d===`collecting`?20:d===`uploading`?58:82,te=d===`collecting`?`conversationShare.progress.collectingFailed`:d===`uploading`?`conversationShare.…` |
| `out/renderer/assets/styles-CcuRr74i.js@3575018` — 粒子退场：420/455/490ms cubic-bezier(0.2,0.8,0.2,1) | `…*.8}px), calc(-50% + ${c}px)) rotate(${180+e*23}deg)`,opacity:1,offset:.65},{transform:`translate(calc(-50% + ${s}px), calc(-50% + ${c+32}px)) rotate(${360+e*31}deg)`,opacity:0}],{duration:420+e%3*35,easing:`cubic-bezier(0.2, 0.8, 0.2, 1)`}).finished.then(()=>n.remove(),()=>n.remove())}}var lan=600;function LQ({completedAt:e,processing:t,onOpenDialog:n,onReset:r,autoCelebrateCompletedAt…` |
| `out/renderer/assets/styles-CcuRr74i.js@1060789` — 宿主 matchMedia 减少动效开关 | `…void 0&&e.removeValue(r);return t}var Bw={current:null},cZe={current:!1},lZe=typeof window<`u`;function uZe(){if(cZe.current=!0,lZe)if(window.matchMedia){let e=window.matchMedia(`(prefers-reduced-motion)`),t=()=>Bw.current=e.matches;e.addEventListener(`change`,t),t()}else Bw.current=!1}var dZe=[`AnimationStart`,`AnimationComplete`,`Update`,`BeforeLayoutMeasure`,`LayoutMeasure`,`LayoutAnimat…` |
| `out/renderer/assets/styles-CcuRr74i.js@1143806` — 宿主 matchMedia 减少动效开关（React hook） | `…=!0&&!n}function r2e(){let[e,t]=(0,Q.useState)(!1);return(0,Q.useEffect)(()=>{if(typeof window>`u`\|\|typeof window.matchMedia!=`function`)return;let e=window.matchMedia(`(prefers-reduced-motion: reduce)`),n=()=>{t(e.matches)};return n(),typeof e.addEventListener==`function`?(e.addEventListener(`change`,n),()=>{e.removeEventListener(`change`,n)}):(e.addListener(n),()=>{e.removeListe…` |
| `out/renderer/assets/styles-CcuRr74i.js@2566291` — 宿主运行期 reduce 时取消 Web Animations | `…i.forEach(e=>e.cancel()),i=[]},l=()=>{if(n?.matches)return;s();let r=f+uFt,a=f/r,o=fFt/r,c=f*((d-cFt)/d)/r,l={duration:r*1e3,easing:`linear`,iterations:1/0};…` |
| `out/renderer/assets/chart-LsLLVFPz.js@123124` — 图表库默认 1000ms ease | `…tionFrame(r)}}};function kf(){return Df(new Of)}var Af=(0,j.createContext)(kf);function jf(e,t){var n=(0,j.useContext)(Af);return(0,j.useMemo)(()=>t??n(e),[e,t,n])}var Mf={begin:0,duration:1e3,easing:`ease`,isActive:!0,canBegin:!0,onAnimationEnd:()=>{},onAnimationStart:()=>{}},Nf={t:0},Pf={t:1};function Ff(e){var t=cr(e,Mf),{isActive:n,canBegin:r,duration:i,easing:a,begin:o,onAnimationEnd:s,on…` |
| `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js@569041` — PPTX 预览 300ms cubicOut | `…,9,0]],dashArrayY:[7,2],symbolSize:.75}]}},textStyle:{fontFamily:Hw.match(/^Win/)?`Microsoft YaHei`:`sans-serif`,fontSize:12,fontStyle:`normal`,fontWeight:`normal`},blendMode:null,stateAnimation:{duration:300,easing:`cubicOut`},animation:`auto`,animationDuration:1e3,animationDurationUpdate:500,animationEasing:`cubicInOut`,animationEasingUpdate:`cubicInOut`,animationThreshold:2e3,progressiveThreshold:3e3,progressiv…` |

### D.3 catalog 时长噪声样本（SVG path 数字被当成秒）

`styles-CcuRr74i.js` 中的 Lucide 等 SVG `d="..."` 路径数字串含 `-1.706s` 之类片段；采集器正则只要看到 `数字+s` 就计为时长，产生 `1.706s` / `706.802s` / `802s` 等伪值。原样证据：

```text
…<path d="M1.788 4.296c.196-.88.478-1.381.802-1.706s.826-.606 1.706-.802C5.194 1.588 6.387 1.5 8 1.5s2.806.088 3.704.288c.88.196 1.381.478 1.706.802s.607.826.802 1.706c.2.898.288 2.091.288 3.704s…
```

复跑命令：`grep -n -o "1.706s" out/renderer/assets/styles-CcuRr74i.js | head`（该文件单行，命中在 SVG path 字符串内）。

因此：`catalog.json` 的 durations 98 值 / 460 次**不能**直接当作 ZCode 动效时长规格使用；正文 §1.2 给出修正后的口径。

### D.4 插件沙箱样式 `out/plugin-sandbox/visualize.css` 动效清单

| file:line | 原文 |
|---|---|
| `out/plugin-sandbox/visualize.css:1001` | `transition:` |
| `out/plugin-sandbox/visualize.css:1002` | `background-color 150ms,` |
| `out/plugin-sandbox/visualize.css:1003` | `border-color 150ms,` |
| `out/plugin-sandbox/visualize.css:1004` | `box-shadow 150ms;` |
| `out/plugin-sandbox/visualize.css:1082` | `transition: background-color 200ms cubic-bezier(0, 0, 0.2, 1);` |
| `out/plugin-sandbox/visualize.css:1098` | `transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);` |

