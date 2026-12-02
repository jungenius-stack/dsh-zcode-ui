# 插件设置区版式修复 + ZCode 4.1.2 基准重对齐（2026-12-01）

## 一、结论先说

1. **插件设置区确有版式缺陷**，是代码 bug 不是审美问题：官方页的说明文字被推到右边 320px、
   标题下方压着 76px 死空、标题到第一个分组实测 162px。已修，四项几何归零/收敛。
2. **主文字色跟到了 ZCode 4.1.2**：浅色 `#262626 → #171717`、暗色 `#d4d4d4 → #f5f5f5`。
   依据是一次同内容同字号的比色（ΔL\* 7.4 / 11.6，超过本仓自己用的"≥6 可分辨"阈值）。
3. **基线已重定，门禁全绿**：23 项布局全过、断言 0 失败、vitest 全过、上游哨兵通过。
   仓库从继承时的"1 红"回到"0 红"。

---

## 二、插件区改了什么

### 2.1 缺陷成因（从应用包里读出来的，不是猜的）

官方插件页头部结构：

```
section[data-plugin-panel]
└─ header.pageHead
   ├─ div.pageHeading
   │  ├─ h1.pageTitle         "插件"
   │  └─ div.pageIntro
   │     ├─ span              "查看和安装插件包…"   ← 是 span，不是 p
   │     └─ button            信息图标
   └─ div.toolbar             刷新 / 添加插件
```

旧规则有两条是错的：

| 旧规则 | 实际后果 |
|---|---|
| `>header :is(h1,p){display:none}` | 只隐藏 `h1`；说明是 `span`，`p` 从未命中过任何元素 |
| `>header{justify-content:flex-end}` | 把"说明 + 工具"一起推到右边，实测说明左缘偏 **320px** |
| （没处理 `padding-top`） | 宿主给的 `28px + macOS 顶部安全区` 还在，实测 **76px** 死空 |

取证路径：
`/Applications/DeepSeek Harness.app/Contents/Resources/app.asar`
→ `/dsh/node_modules/@deepseek-ai/dsh-client-ui-plugin-manager/lib/client.js`
→ 内联 css 字符串（`.ZVcBiW_*` 前缀）。抄录日期 2026-12-01。

### 2.2 改前 / 改后（Playwright 夹具，1600×900，macOS 安全区 48px）

| 指标 | 改前 | 改后 | 判据 |
|---|---|---|---|
| 可见标题数 | 1（但说明被推到右边） | 1 | 只能有一处标题 |
| 说明左缘与内容左缘差 | **+320px** | **0** | ≤2px |
| 工具栏右缘与内容右缘差 | 0 | 0 | ≤2px |
| 头部上内边距 | **76px** | **0** | =0 |
| 标题到第一个分组间距 | **162px** | **54px** | ≤60px |

改动位置：`src/client/settings-page-styles.ts`（4 条规则改写 + 1 条新增），
新增 `scripts/verify-plugin-config-layout.mjs`（五项几何断言，已接进 `gate.mjs` 与 `test:layout`）。

---

## 三、主文字色：比色过程与结论

### 3.1 为什么要比色，而不是直接看数值

4.1.2 把 `--color-foreground` 推远了一档：

| 选择器 | 4.1.2 | 3.17（旧账本） |
|---|---|---|
| `.theme-zai-light` | `neutral-900` oklch(20.5%) | `neutral-800` oklch(26.9%) |
| `.theme-zai-dark` | `neutral-100` oklch(97%) | `neutral-300` oklch(87%) |

数值变了不等于"看起来该变"——本仓的判据是**能不能看出来**（既有注释里用的是 ΔL\* ≥6）。

### 3.2 怎么比的

把两套**真实样式表**放进同一个 Chromium 页面，同内容、同字号、同背景，左右并排：

- 左：从装机 asar 抽出的 ZCode 编译 CSS（`.theme-zai-light` / `.theme-zai-dark`）
- 右：本仓 `zcode-tokens.ts` 的令牌，按 `.dcu-root` 的取法注入

读的是浏览器算出来的 `color`，不是手算的十六进制：

| 主题 | ZCode 计算色 | 皮肤（改前） | 皮肤（改后） |
|---|---|---|---|
| 浅 | `oklch(0.205 0 0)` | `rgb(38,38,38)` | `rgb(23,23,23)` |
| 暗 | `oklch(0.97 0 0)` | `rgb(212,212,212)` | `rgb(245,245,245)` |

### 3.3 判定

| 主题 | 背景 | 旧对比度 | 新对比度 | ΔL\* |
|---|---|---|---|---|
| 浅 | `#f8f8f8` | 14.25:1 | **16.88:1** | **7.4** |
| 暗 | `#161616` | 12.21:1 | **16.60:1** | **11.6** |

两个主题的 ΔL\* 都超过"≥6 可分辨"，且对比度双双提升 → **跟**。

### 3.4 只跟主色，不跟 α 阶梯（这是一个登记在册的偏离）

ZCode 4.1.2 同时改了降档文字的 α：浅色 subtle `0.6 → 0.7`、暗色 subtlest `0.4 → 0.3`。
本仓**不跟**，理由是对比度：

| 档位 | 跟 ZCode 后会变成 | 本仓保持 |
|---|---|---|
| 浅 secondary | 6.49:1（变深） | 4.7:1（基色已平移到 #171717） |
| 暗 secondary | **5.10:1**（从 6.20 掉下来） | 6.20:1 |
| 暗 subtlest | **2.21:1**（从 2.97 掉下来） | 2.97:1 |

暗色跟进去是**净损失**。本仓此前就为 AA 抬过 α（`zcode-theme.ts` 有记录），这次维持，
并在断言里写清"α 沿用本仓取值"。这是可解释的偏离，不是漏改。

### 3.5 连带改了什么

`--dsw-alias-menu-icon` 与 `label-secondary/tertiary/caption/dimmed/quaternary` 都是
"前景色 × α"的派生，基色必须跟着平移，否则图标色会比文字浅一档。浅色统一 `38,38,38 → 23,23,23`；
暗色的降档基色仍是 `#d4d4d4`（与 ZCode 一致：暗色只有主文字提到 neutral-100）。

---

## 四、基线重定：记了什么、为什么现在可以记

`docs/baseline.json` 里有一个上游哨兵：它记着装机 ZCode 样式表的文件名与 sha256。
ZCode 一升级，它就红——**这条红是设计如此**。继承当天它是红的，因为本机 ZCode 已到 4.1.2：

| 项 | 旧基线（3.17.2） | 新基线（4.1.2） |
|---|---|---|
| 样式表 | `styles-DoQBb7i7.css` 491,148 B | `styles-BBAJDbtu.css` 493,689 B |
| sha256 | `124fa3de…` | `3cd9d32f…` |
| asar mtime | 2026-11-22 | 2026-11-30 |

**重定的前提是做完了复核**：11 处变量变化逐个查过消费点（全部是注释，零运行时影响），
主文字色按第三节的比色结论跟到 4.1.2。复核没做完就刷绿，等于把未读的漂移盖章成真值。

同批还改了：

- `layoutScripts` 22 → **23**（新几何脚本接进 `gate.mjs` 的 LAYOUT 与 `test:layout`；
  `baseline.mjs` 会校验两处清单一致，只改一边会直接报错）
- README / README.zh-CN / CONTRIBUTING 共 5 处"22 个布局脚本"同步为 23

---

## 五、验证（2026-12-01 实跑，全绿）

| 项 | 命令 | 结果 |
|---|---|---|
| 完整门禁 | `pnpm run gate` | **通过**：类型检查通过 / 断言 0 失败 / vitest 全过 / 布局 23 项全过 / 上游哨兵通过 |
| 单元测试 | `node node_modules/vitest/vitest.mjs run` | 58 文件 / 426 通过 / 1 跳过 |
| 新几何断言 | `node scripts/verify-plugin-config-layout.mjs` | 五项全过 |
| 产物新鲜度 | `node scripts/verify-bundle-freshness.mjs` | 通过（sha256 `21c908a1…`） |

---

## 六、过程中踩到并已修的四个坑

1. **CSS 注释里写了反引号**：`settings-page-styles.ts` 的样式是模板字符串，注释里一对反引号
   直接把样式串截断，抽出的 CSS 少了 2.5KB，四条插件规则全丢，页面反而更糟。
   HANDOFF 第五节白纸黑字写过，我第一次写就踩了。
2. **断言按绝对行号取内容**：`night-audit-batch-8.assert.mjs` 用 `line(288)`，我在
   `zcode-theme.ts` 加了两处注释，六个行号全部错位，26 条断言挂了 6 条。已按 +2/+4 更正。
3. **`pnpm run` 会顺手改写 `pnpm-lock.yaml`**：`build:sync` 与 `gate` 各触发一次，
   每次少 1700 行（pnpm 11.28.5 把 workspace 里指向已不存在包的 importer 清掉）。
   两次都已 `git checkout` 还原。**这个文件不在任何断言保护范围内，跑完 pnpm 必须看一眼。**
4. **改一处颜色，牵出四组断言**：`night-audit-batch-5`（主色与 α 值）、`batch-15`（menu-icon 派生）、
   `batch-8`（行号）、`settings-integration`（插件区选择器）。都是"锁意图"的断言，
   改值时必须连证据一起更正，不能只改数字。

---

## 七、还剩什么（按你的要求：不发布）

- **没有提交、没有打 tag、没有发 npm**。所有改动在工作树里，`git status` 可见。
- 要看到界面效果，需要重载 DSH（宿主加载的是 `lib/`，已重建并同步到部署位）。
- 若对主文字色不满意，回滚只需两步：`git checkout -- src/client/zcode-tokens.ts` 然后
  `pnpm run build:sync`（注意最后再 `git checkout -- pnpm-lock.yaml`）。
