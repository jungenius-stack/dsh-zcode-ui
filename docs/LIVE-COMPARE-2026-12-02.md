# 活体对照裁决：ZCode 4.1.2 × dsh-zcode-ui（2026-12-02）

## 一、证据更正（先看这一节）

**本次 ZCode 的 `zcode-settings.json` 实际采到的是命令面板，不是设置 → 插件页。**
文件 URL 为 `index.html?restoreSession=true&supportsSettings=true…`，标题为 `ZCode`，
正文为「命令面板 / 搜索并执行当前工作区可用的命令」。选择器结果：
`[data-plugin-panel]` **found=0**、`[data-plugin-panel] > header` **found=0**。
所以本文旧版把该文件称为「插件页活体」是**证据标签错误**，旧文件中的插件页活体结论全部撤回。
随后已补采真正的插件页：`zcode-plugins-live.json` + `.png`（2026-12-02T10:34:27.539Z，视口 1728×1084）。
该文件同时含隐藏的会话/命令面板 DOM，**不能只凭 bodyText 或 URL 判页**；必须用可见标题的文本、class 与几何联合定位。

**正确的 ZCode 插件页标记**：可见 `H2` 文本 `插件`，class 为
`text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg`，
几何 `x=574.5 y=53 w=59.164 h=36`；同页 `H3` 文本 `已安装\n4`，y=181。
`[data-plugin-panel]` 是 DSH 官方插件页结构，**ZCode 插件页没有该属性，不能用于 ZCode 活体断言**。

| 项 | ZCode | DSH |
|---|---|---|
| 端口 | 9224（第二实例，`/tmp/zcode-cdp`） | 9223（`restart-with-debug.sh`） |
| 本次实际页面 | 初采 `zcode-settings.json` 为**命令面板**；补采 `zcode-plugins-live.json` 为**设置 → 插件** | 设置 → 插件配置（`dsh-settings.json`） |
| 发现方式 | `http`；本次 `/json/*` 可用并返回 200 | `http` |
| 视口 | 初采 1202×800；插件页补采 1728×1084 / dpr 2 | 1280×820 / dpr 2 |
| 主题 | `theme-zai-light platform-mac-desktop font-smoothing-enabled` | `theme-zai-light` |
| 采集文件 | `zcode-settings.json` + `.png`（**命令面板**）；`zcode-plugins-live.json` + `.png`（**插件页补采**） | `zcode-lab/live-2026-12-02/dsh-settings.json` + `.png` |

**能保留的活体证据**：初采文件用于命令面板与 DSH 页面共有的前景令牌读数；补采文件用于真正的插件页标题、头部行与开关。
**不能保留的活体证据**：初采文件中的所有插件页几何与文案结论；补采文件的按钮清单也不能证明输入框不存在。
插件页页内搜索仍标 **活体待补**，不再用命令面板或 DSH 的 `[data-plugin-panel]` 结构代替。

---

## 二、逐项裁决（已更正证据等级）

| 项 | ZCode 4.1.2 证据 | DSH 皮肤证据 | 裁决 |
|---|---|---|---|
| **正文主色** | 命令面板 `.text-foreground` **活体** `#171717`；静态 `.theme-zai-light` 为 `var(--color-neutral-900)`（`colors-r2` §2.1，约 `#171717`） | `dsh-settings.json` **活体** `#171717` | ✅ **已对齐**。两端真实页面均生效，不是只改源码 |
| **次级文字** | 命令面板 `.text-foreground-subtle` **活体** `rgba(23,23,23,0.702)`；静态 Zai 覆盖层为 neutral-900 70% | **活体** `rgba(23,23,23,0.6)` | **登记偏离**：ZCode 把 α 从 .6 提到 .7；本仓保持 .6（暗色跟进去会把 subtlest 压到 2.21:1）。两端对比度 6.49 / 4.7，都过 AA |
| **最弱文字** | 命令面板 `.text-foreground-subtlest` **活体** `rgba(22,22,22,0.400)`；静态 Zai 覆盖层为 neutral-900 **40%**（`colors-r2` §2.1） | 亮色 40% / 暗色 30%（本仓现行令牌） | ✅ **静态口径一致**：HANDOFF 旧写「40% → 70%」是基底/覆盖层混读，已更正为**亮 40% / 暗 30%**。本仓为 AA 保留该值 |
| **插件页标题文字** | **活体 + 静态**：补采可见 H2 文本「插件」；静态 JSX 使用同一设置标题组件 | **活体** `插件配置` | 🟡 文案差两字。改不改取决于是否要与 ZCode 逐字一致 |
| **插件页标题排版** | **活体 + 静态双证**：补采 H2 `30px / 36px / 600 / -0.75px`，`color=oklch(0.205 0 0)`，class 与静态 `typography-r2` §2.2–2.3 完全对应 | **活体**：18px / 26px / 600 / -0.2px | 🟡 **差异成立**：差 12px；且是设置页通用工具类，不是插件页专属 |
| **插件页头部行** | **活体补采**：标题 H2 在 y=53；分组 H3「已安装 4」在 y=181 | **活体**：头部行 `800×32` 在 y=36，无 76px 死空 | ✅ DSH 版式修复生效；两端窗口宽度不同，y 坐标只作同页结构证据，不直接当像素规格 |
| **开关尺寸** | **活体补采**：插件页 BUTTON（switch class）`32×18`；静态 `components-r2` 记录一致 | **活体**：`36×20`（宿主组件） | 登记不改：HANDOFF §3.2 已判宿主 primitives 差异不改 |
| **页内搜索框** | 补采按钮清单只有「搜索设置」，未见「搜索插件…」；但该清单不是 input 全量，**活体待补** | 无（只有侧栏「搜索设置…」） | 不改：宿主结构差异，皮肤层无法补；ZCode 是否有页内搜索仍待补采 |
| **导航栏宽度** | 由窗口决定（1202） | 264px | 不改：两边窗口宽度不同，不是规格差 |

---

## 三、设置页标题：活体 + 静态双证

ZCode 4.1.2 编译 CSS 的令牌定义（`typography-r2.md` §2.2）：

```
--text-ui-settings-title:    calc(var(--ui-font-size) + 10px)   /* 14+10 = 24px，lh 4/3 */
--text-ui-settings-title-lg: calc(var(--ui-font-size) + 16px)   /* 14+16 = 30px，lh 1.2 */
```

宿主 JSX 使用 `text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg`。
**这是通用工具类，不是插件页专属**——静态证据支持「所有使用该标题组件的设置页均受影响」，
但「4.1.2 所有设置分区都实际渲染为 30px」仍需另采两个设置页确认。

本仓对应规则在 `settings-page-styles.ts`：

```
.dcu-settings-heading h1 { font-size: var(--dsw-font-size-xl); line-height:26px; letter-spacing:-.2px }
--dsw-font-size-xl = calc(14px + 4px) = 18px
```

补采的 30px 活体读数与该静态定义一致，因此 **6–12px 的系统性差距在插件页已证实**。
常规页（`zcode-settings-常规-live.json:670` 起）与外观页（`zcode-settings-外观-live.json:670` 起）也已补采：
两者 H2 class 相同，均为 `30px / 36px / 600 / -0.75px`、`x=574.5 y=53 h=36`。
**插件页 + 常规页 + 外观页三处活体与静态双证**支持「lg 视口下设置页标题全局 30px」；
窄屏 24px 档仍只有静态证据，未做窄屏活体验证。

### 为什么这次不直接改

1. 改 18px → 30px 会影响每一个设置分区，属于「一轮一面」之外的大批改动。
2. 断言里锁着 `--dsw-font-size-xl` 的取值与 `settings-heading` 的几何，改了要连带重定基线与文档。
3. 本轮目标是复核昨晚两处改动——两处均有真实页面读数支持。标题字号是新问题，应单独裁决。

**建议**：另起一轮「设置页标题全量对齐」。三页活体已确认 lg 档全局一致，可一次性改样式 + 断言 + 基线；
若同时覆盖窄屏，仍需补采 24px 档，不能把静态算式当作活体读数。

---

## 四、本轮结论

- 昨晚两处改动（插件区版式、主文字色）**均有真实页面读数支持**，无需回滚；标题排版已由真正的 ZCode 插件页补采升级为 **活体 + 静态双证**。
- 初采命令面板与 DSH 共色的前景令牌可交叉验证；初采文件的插件页结论已撤回。补采文件的隐藏 DOM 不能当作当前可见页面。
- 已修正两处证据错误：命令面板误标为插件页；subtlest 静态值误写为亮/暗均 70%（实际 Zai 覆盖层亮 40% / 暗 30%）。
- ZCode 插件页的正确识别依赖「可见 H2 文本 + class + 几何」，不是 `[data-plugin-panel]`；页内搜索仍 **活体待补**。
- 未改皮肤代码，未提交，未发布。
