# 活体对照裁决：ZCode 4.1.2 × dsh-zcode-ui（2026-12-02）

## 一、采集条件（两边都是真的活页面，不是夹具）

| 项 | ZCode | DSH |
|---|---|---|
| 端口 | 9224（第二实例，`/tmp/zcode-cdp`） | 9223（`restart-with-debug.sh`） |
| 页面 | 设置 → 插件 | 设置 → 插件配置 |
| 发现方式 | `http`（`/json/*` 本次可用 200） | `http` |
| 视口 | 1202×800 / dpr 2 | 1280×820 / dpr 2 |
| 主题 | `theme-zai-light platform-mac-desktop font-smoothing-enabled` | `theme-zai-light` |
| 采集文件 | `zcode-lab/live-2026-12-02/zcode-settings.json` + `.png` | `zcode-lab/live-2026-12-02/dsh-settings.json` + `.png` |

两者宽度都超过 `lg` 断点，所以 ZCode 标题走的是 `lg:text-ui-settings-title-lg` 档（30px），不是窄屏的 24px 档。

---

## 二、逐项裁决

| 项 | ZCode 4.1.2 活体 | DSH 皮肤活体 | 裁决 |
|---|---|---|---|
| **正文主色** | `oklch(.205)` → 浏览器归一 `#171717` | **`#171717`** | ✅ **已对齐**。昨晚的改动在真实页面生效，不是只改了源码 |
| **次级文字** | `rgba(23,23,23,0.702)` | `rgba(23,23,23,0.6)` | **登记偏离**：ZCode 把 α 从 .6 提到 .7；本仓保持 .6（暗色跟进去会把 subtlest 压到 2.21:1）。两端对比度 6.49 / 4.7，都过 AA |
| **插件页标题文字** | `插件` | `插件配置` | 🟡 文案差一个字。改不改取决于是否要与 ZCode 逐字一致 |
| **插件页标题排版** | `30px / 36px / 600 / -0.75px` | `18px / 26px / 600 / -0.2px` | 🟡 **本轮最大新发现**，差 12px；且是**全设置页通用**规格，不是插件页专属（见下） |
| **插件页头部行** | 标题 `插件` 在 y=53；分组「已安装 4」在 y=181 | 头部行 `800×32` 在 y=36，无 76px 死空 | ✅ 昨晚的版式修复生效：说明靠左、工具靠右、标题下不再空一大截 |
| **开关尺寸** | `32×18` | `36×20`（宿主组件） | 登记不改：HANDOFF §3.2 已判"宿主 primitives 差异不改"，插件自有开关是 32×18 |
| **页内搜索框** | 插件页内有「搜索插件…」 | 无（只有侧栏「搜索设置…」） | 不改：宿主结构差异，皮肤层无法补 |
| **导航栏宽度** | 由窗口决定（1202） | 264px | 不改：两边窗口宽度不同，不是规格差 |

---

## 三、新发现：设置页标题字号是 4.1.2 的全局漂移

ZCode 标题元素的 class 是：

```
text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg
```

从 4.1.2 编译 CSS 读到令牌定义：

```
--text-ui-settings-title:    calc(var(--ui-font-size) + 10px)   /* 14+10 = 24px，lh 4/3 */
--text-ui-settings-title-lg: calc(var(--ui-font-size) + 16px)   /* 14+16 = 30px，lh 1.2 */
```

**这是通用工具类，不是插件页专属**——所有 ZCode 设置页标题都用它。

本仓对应规则在 `settings-page-styles.ts:106`：

```
.dcu-settings-heading h1 { font-size: var(--dsw-font-size-xl); line-height:26px; letter-spacing:-.2px }
--dsw-font-size-xl = calc(14px + 4px) = 18px
```

因此这是 **6–12px 的系统性差距**，此前所有设置页都按 18px 对齐。它很可能属于 ZCode 3.17 → 4.1.2 的漂移，而不是当初就错。

### 为什么这次不直接改

1. 改 18px → 30px 会影响**每一个**设置分区，不是插件页单点；属于"一轮一面"之外的大批改动。
2. 断言里锁着 `--dsw-font-size-xl` 的取值与 `settings-heading` 的几何，改了要连带重定基线与文档。
3. 本轮的目标是复核昨晚两处改动——两处都已确认生效。标题字号是新问题，应单独裁决。

**建议**：若要做，另起一轮"设置页标题全量对齐"，先采 ZCode 另两个设置页确认 30px 是否全局一致，再一次性改样式 + 断言 + 基线。

---

## 四、本轮结论

- 昨晚两处改动（插件区版式、主文字色）**均已通过真实 ZCode / DSH 活体复核**，无需回滚。
- 发现一个新的、范围更大的差异（设置页标题字号 + 标题文案），已登记，未擅改。
- 采集脚本本身在实机暴露并修掉了颜色归一化缺口，双发现路径均已在真端口上跑通（两端都走 `http`；`--force-active-port` 路径此前在本地 Chromium 上验证过）。
- 未改皮肤代码，未提交，未发布。
