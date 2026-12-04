# 设计偏离分类草案（阶段 2.5，待裁决）

> 本文件只是分类草案，不修改正式 `docs/DEVIATIONS.md`，不创建 `deviations.json`、schema 或生成器。
> 分类只允许：`deviation` / `scope-exclusion` / `verification-gap` / `aligned-reference`。
> 一条记录只属于一个类别；同类相关项已合并，但保留全部来源线索。

## 扫描范围与方法

只读扫描以下五类来源，并逐条回查当前 `src/client`：

1. `docs/DEVIATIONS.md`：12 行正式记录 + 5 条“不在偏离范围”参考；
2. `docs/COVERAGE-MATRIX.md`：全部 🔀 行（C10、C11、F6、G1），以及同一行内的 TC3/TC4/TC6 子项；
3. `docs/baselines/zcode-4.1.2.json`：`consumedBy` 含“偏离/差异/不落/待/近似/未复现”的 10 个角色；
4. `docs/design-language/generated/tokens.md`：含“差异/已裁决/无消费/待活体/近似”的 6 个角色；
5. `src/client`：明确写着“已知偏离/有意不同/不机械跟随/刻意不落/暂不做/近似”的注释。

分类原则：

- 没测试/没证据不自动算 deviation；证据不足优先 `verification-gap`；
- 56 个 consumable 角色未被 P0 状态引用只是矩阵覆盖边界，不逐个算 deviation；
- 旧 `consumedBy` 与当前源码冲突时，以当前源码为准，并把旧元数据标为“待修正”。

## 重点复查结果

| 复查项 | 当前源码事实 | 结论 |
|---|---|---|
| TurnNavigator 是否已是 24×10 / 8×2 | `TurnNavigator.tsx:19-24` 命中区 24×10；`:52-55` tick 8×2；model `components.turnNavigatorItem.computed` 也是 24/10/8/2 | **已对齐**；旧 consumedBy 的“36×10/12×2”是化石 |
| uiFontSizeBase 是否已消费 `--ui-font-size` | `zcode-tokens.ts:587`：`--dsw-font-size-base:var(--ui-font-size,14px)` | **已对齐**；旧 consumedBy 的“固定 14px”已失效 |
| userBubble 是否已是 5%/8% + data-v4 | `zcode-tokens.ts:280/515` 为 5%/8%；`conversation-layout.ts:198-210` 使用 `[data-v4-user-input-bubble]` | **已对齐**；折叠钮位置是另一条独立 deviation |
| settingsTitle 是否已是 30px | `zcode-tokens.ts:589` 为 base+16；`settings-page-styles.ts:210` 在 ≥1024px 消费 lg 档 | **宽屏已对齐**；窄屏仍缺活体证据 |

---

## deviation：有意与 ZCode 不同

| 临时编号 | 标题 | 类别 | model 角色 ID | 组件 ID | ZCode 期望 | 插件实际 | 理由 | 影响 | 证据引用 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|---|
| T-DEV-001 | 焦点环使用 terminal-blue 高对比方案 | deviation | `colors.terminalBlue`、`colors.borderHover` | settings-page / sidebar / composer / user-bubble / tool-menu / turn-navigator | 最大宗焦点类为 15% 中性 `input-border-focused`，基档映射 brand | 亮 `#0b7fff` / 暗 `#4099ff`，消费 terminal-blue | 键盘焦点必须保持清晰；不把 terminal-blue 冒充 icon-blue | 所有键盘焦点环颜色 | `docs/DEVIATIONS.md:7`；`src/client/zcode-skin.ts:80-86`；`src/client/zcode-tokens.ts:507` | 正式登记 |
| T-DEV-002 | AA 色彩阶梯：次级/最弱文字、侧栏灰阶、状态文字 | deviation | `colors.foregroundSubtle`、`colors.foregroundSubtlest`、`colors.sidebar`、`colors.success`、`colors.warning`、`colors.destructive` | settings-page / sidebar / composer / user-bubble / tool-menu / turn-navigator | 次级文字亮色 70% neutral-900；侧栏活体主色 `#171717`、70%/40%；状态色随上游 | 次级亮色 60%；最弱 40%/30%；侧栏保留 AA secondary/tertiary；状态文字使用 AA 档 | 直接照搬会牺牲 DSH 真实底色上的可读性 | 弱化文字、侧栏、loading/error/warning 的对比度 | `docs/DEVIATIONS.md:9,11`；`src/client/zcode-theme.ts:51,77,191`；基线 consumedBy | 次级/侧栏已正式登记；状态文字待补正式行 |
| T-DEV-003 | 插件页标题文案保留“插件配置” | deviation | `components.settingsTitle`、`typography.settingsTitle` | settings-page | `插件` | `插件配置` | DSH 设置分区明确是“配置”，避免与插件市场混淆 | 设置导航与标题文案 | `docs/DEVIATIONS.md:13`；`src/client/locales.ts:56`；`src/client/CodexSettingsPage.tsx:217` | 正式登记 |
| T-DEV-004 | 侧栏固定 264px | deviation | — | sidebar | 由窗口布局决定 | 固定展开宽度 264px | DSH 宿主结构约束 | 侧栏与内容列宽度 | `docs/DEVIATIONS.md:14`；`src/client/CodexSidebar.tsx:249` | 正式登记 |
| T-DEV-005 | 单行省略：标题 ellipsis、工具摘要保持单行 | deviation | — | sidebar / —（工具调用卡不在六 P0） | 标题 mask 渐隐；工具摘要 line-clamp-3 | 标题 ellipsis；工具摘要沿用宿主单行省略 | 保持 DSH 行密度；2026-11-01 用户对 TC6 拍板 | 长标题/工具摘要信息密度 | `docs/COVERAGE-MATRIX.md:111,207`；`src/client/CodexWorkspaceBrowser.tsx:220`；`src/client/conversation-layout.ts:500-507` | 矩阵已登记，待正式偏离 ID |
| T-DEV-006 | 工具卡限高与字号优先宿主/用户设置 | deviation | — | —（工具卡不在六 P0） | `max-h-60=240` / bash `5lh=100`；14/20 | ioSection 150px；代码字号跟随 `--dsh-code-font-size`（11/16，比率 1.45） | 改截断会改变整页密度；覆盖会破坏用户代码字号设置 | 工具输出滚动与可读性 | `docs/COVERAGE-MATRIX.md:207`；`src/client/conversation-layout.ts:515-521` | 源码显式不落，矩阵已登记 |
| T-DEV-007 | zcodeEnter 不机械跟随 260ms 曲线 | deviation | `motion.zcodeEnter` | —（全局动效） | 260ms / `cubic-bezier(.16,1,.3,1)` | 150ms / `cubic-bezier(.2,0,0,1)` | 已裁决不机械跟随，使用仓内 canonical enter 档 | 入场动效节奏 | `docs/design-language/generated/tokens.md::motion.zcodeEnter`；`src/client/zcode-theme.ts:142` | 源码已裁决，待正式登记 |
| T-DEV-008 | 用户气泡折叠钮位置适配 DSH 动作行 | deviation | `components.userBubble` | user-bubble | ZCode 无宿主动作行，折叠钮不占正文右侧空位 | 折叠态放宿主动作行右侧；展开态独占一行居中 | 避免压住渐隐正文；DSH 自带常驻动作行 | 折叠钮位置与气泡内容占位 | `src/client/conversation-layout.ts:222-250`；`src/client/user-bubble-collapse.ts:82-105` | 源码有意不同，待正式登记 |
| T-DEV-009 | 设置页不声明 scrollbar-gutter | deviation | — | settings-page | `scrollbar-gutter:stable` | `scrollbar-width:thin` + `scrollbar-color`，不保留 gutter | DSH 下 stable 会永久预留 15px，使内容恒比主栏窄 | 设置页内容宽度 | `src/client/settings-page-styles.ts:92-98`；HANDOFF 3.2 | 源码已登记为权衡偏离 |
| T-DEV-010 | 设置页内容列 864px | deviation | — | settings-page | `max-w-4xl=896px` | 864px；model-pro 分区 100% | 约 65–70 字符/行的易读宽度 | 设置页行宽与留白 | `src/client/settings-page-styles.ts:99-103`；`scripts/verify-settings-geometry.mjs` | 源码有意偏离，待正式登记 |
| T-DEV-011 | 侧栏运行/待处理状态定位与颜色 | deviation | `colors.foregroundSubtle`、`colors.selected` | sidebar | 运行中在右侧元信息泳道、foreground-subtle；官方注意徽章形态 | 运行中在行首 16×20 槽、sidebar-tertiary；待处理胶囊 absolute right:10px | 行首槽是既有架构；颜色按侧栏 AA 重取 | 状态图标/胶囊位置与颜色 | `src/client/session-tree.tsx:174-179`；`src/client/CodexWorkspaceBrowser.tsx:292`；KNOWN-ISSUES §29 | 运行中已登记；待处理定位待补正式行 |
| T-DEV-012 | 空置顶容器不可聚焦且 hover 边框 16% | deviation | `colors.borderHover`、`radii.lg` | sidebar | 可聚焦虚线落区；hover `border-hover` 15% | 无焦点 div；hover 使用宿主 `border-l4` 16% | role=tree 内放可聚焦非 treeitem 会违反键盘契约；宿主无 15% 档 | 键盘可达性与边框色 | `src/client/zcode-theme.ts:473-482`；`src/client/CodexWorkspaceBrowser.tsx:1094` | 源码显式保留，待正式登记 |
| T-DEV-013 | 官方轮次导航不设内部滚动 | deviation | `components.turnNavigatorItem` | turn-navigator | 内部滚动，预览浮层挂在 body 级 | `overflow:visible`，避免裁掉 nav 后代预览 | 宿主预览是 nav 后代；移出 nav 是独立改动 | 长轮次列表的溢出行为 | `src/client/CodexSidebar.tsx:573-582` | 2026-11-11 实测裁决，待正式登记 |
| T-DEV-014 | 工具卡背景不落 ZCode 死类 | deviation | — | —（工具卡不在六 P0） | 源码字符串 `bg-muted/15`，但主题无 `--color-muted`、编译 0 命中 | 保留 DSH 实底（码块令牌） | 照抄死类会制造缺陷观感；等上游补色后重裁 | 工具卡背景密度 | `docs/COVERAGE-MATRIX.md:207`；`src/client/conversation-layout.ts:515-518` | 源码显式不落；需确认是否正式偏离 |

---

## scope-exclusion：插件范围外，不实现

| 临时编号 | 标题 | 类别 | model 角色 ID | 组件 ID | ZCode 期望 | 插件实际 | 理由 | 影响 | 证据引用 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|---|
| T-SCOPE-001 | 宿主 Switch primitive 不由皮肤接管 | scope-exclusion | `components.switchDefault` | settings-page | 32×18 | 宿主 Switch 仍 36×20；插件自有 Switch 32×18 | 宿主 primitives 不由皮肤接管 | 宿主原生开关外观 | `docs/DEVIATIONS.md:12`；`src/client/settings-page-styles.ts:148-155` | 正式登记；自有开关另见 T-REF-007 |
| T-SCOPE-002 | 插件页内搜索不新增 | scope-exclusion | — | settings-page | ZCode 是否存在仍待活体补证 | 不新增搜索 | 皮肤层不复制宿主缺失的结构功能 | 插件页无搜索 | `docs/DEVIATIONS.md:15` | 正式登记；ZCode 存在性本身仍待补证 |
| T-SCOPE-003 | 思考滑块与数据可视化六色板不实现 | scope-exclusion | `components.composerThoughtSlider`（数据可视化无 model 角色） | composer | 完整思考滑块契约 + 六色图表板 | 不实现 | 插件当前无对应渲染面 | 当前界面无该组件 | `docs/DEVIATIONS.md:16-17`；`src/client/zcode-tokens.ts:573-574` | 正式登记 |
| T-SCOPE-004 | 原生窗口圆角不属于插件渲染面 | scope-exclusion | `radii.workspacePanel` | —（原生窗口） | Windows 6px / macOS≥26 12px / 其它 macOS 6px / 非桌面 12px | 插件不渲染窗口外框；16px `--dsw-radius-panel` 是弹层表面，不是该角色 | 原生窗口层不由插件控制；不能把 6/12 误套到内容面板 | 无当前界面影响；避免角色映射错误 | `docs/baselines/zcode-4.1.2.json#roles.radii.workspacePanel`；`src/client/zcode-tokens.ts:532-542` | 草案分类；model consumedBy 映射待修正 |
| T-SCOPE-005 | 工具调用 progress 状态不做 | scope-exclusion | — | —（工具卡不在六 P0） | TC3 progress | 宿主无 progress，插件不做 | 宿主缺对应状态面 | 无进度 UI | `docs/COVERAGE-MATRIX.md:207` | 矩阵已登记 |
| T-SCOPE-006 | 代码块语言 lowercase 不落 | scope-exclusion | — | —（代码卡不在六 P0） | 语言标签 lowercase | 中文“代码块”无大小写语义，不落 transform | 当前标签文本无对应语义 | 中文无影响；其他 locale 未验证 | `src/client/conversation-layout.ts:284-288` | 源码显式不落；跨 locale 待补证 |
| T-SCOPE-007 | 消息虚拟化优化暂不做 | scope-exclusion | — | — | —（非 ZCode 设计角色） | 保留探测函数，不继续加重/改判据 | 1.13× 收益换不确定性，暂不做 | 无虚拟化性能收益 | `src/client/virtual-skip.ts:169-179` | 源码范围/性能决策 |

---

## verification-gap：应该对齐，但证据不足

| 临时编号 | 标题 | 类别 | model 角色 ID | 组件 ID | ZCode 期望 | 插件实际 | 理由 | 影响 | 证据引用 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|---|
| T-GAP-001 | 设置标题窄屏活体证据缺失 | verification-gap | `typography.settingsTitle`、`components.settingsTitle` | settings-page | 24/32/600/-0.6 | 静态规格已落地，未做窄屏活体 | 只有静态证据 | 窄屏标题视觉未验证 | `docs/DEVIATIONS.md:18`；`src/client/settings-page-styles.ts:108,210` | 正式登记为待补活体 |
| T-GAP-002 | AlertDialog 背景 98% 待活体 | verification-gap | `components.alertDialog` | —（对话框不在六 P0） | `bg-popover/98` | 100% 背景 | 底色差异未做活体裁决 | 对话框背景 alpha | 基线 consumedBy；`docs/design-language/generated/tokens.md::components.alertDialog`；`src/client/archive-confirm.ts` | 待活体 |
| T-GAP-003 | 待处理胶囊 data-state 语义不一致 | verification-gap | — | sidebar | 视觉为 success 绿系药丸 | `data-state="warning"`，测试按字面锁定 | warning→success 语义重估待测试轮同步 | CSS/辅助技术语义可能误读 | `src/client/session-tree.tsx:164-168`；`tests/session-tree.assert.ts:41` | 待测试轮同步 |
| T-GAP-004 | 权限菜单 R4 缺独有锚点 | verification-gap | — | tool-menu | —（插件布局回归，非 ZCode 角色） | 原 `:has(._item_4ub78_90)` 回退，暂不重做 | 通用类名会误伤会话/任务/项目菜单；需先确认独有锚点 | 权限菜单宽度可能再次溢出 | `src/client/composer-tool-menus.ts:54-61` | 暂不重做，待锚点证据 |
| T-GAP-005 | 轮次导航 aria-busy 是近似信号 | verification-gap | `components.turnNavigatorItem` | turn-navigator | 真实水合完成状态 | 用未加载刻度占比近似 `aria-busy` | 宿主未暴露真实水合状态 | 加载提示可能误报/漏报 | `src/client/turn-rail-zcode.ts:125-128` | 已知近似，待宿主能力 |
| T-GAP-006 | 链接 hover 态未活体采样 | verification-gap | `colors.iconBlue` | —（Markdown 不在六 P0） | icon-blue + hover dotted | 静态无下划线两边一致；hover 未采 | 证据不足 | hover 可供性未验证 | `src/client/conversation-layout.ts:482-484` | 待采 |
| T-GAP-007 | 官方导航互斥边界会出现“两条都没有” | verification-gap | `components.turnNavigatorItem` | turn-navigator | 官方/自绘导航互斥，始终有一条 | `supported=true` 但官方 nav 未挂载时两条都不显示 | UX3 未改 | 边界状态下无轮次索引 | `docs/COVERAGE-MATRIX.md:112`（C12） | 未改，待裁决 |

---

## aligned-reference：已对齐，保留作参考

| 临时编号 | 标题 | 类别 | model 角色 ID | 组件 ID | ZCode 期望 | 插件实际 | 理由 | 影响 | 证据引用 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|---|
| T-REF-001 | 图标蓝、最弱文字、主文字/toast 已对齐 | aligned-reference | `colors.iconBlue`、`colors.foregroundSubtlest`、`colors.foreground` | settings-page / sidebar / composer / user-bubble / tool-menu / turn-navigator | icon-blue `#0066dd/#80beff`；最弱 40%/30%；主文字/toast `#171717/#f5f5f5` | 同值 | 已对齐 | 参考基线 | `docs/DEVIATIONS.md:8,10,23,26`；model 角色 | 已对齐 |
| T-REF-002 | v4 用户气泡 5%/8% 与 data-v4 结构 | aligned-reference | `colors.userMessageBubble`、`components.userBubble` | user-bubble | 5%/8%；12/2 圆角；16/12 padding；max 576 | 同值，使用 `[data-v4-user-input-bubble]` | 已对齐 | 参考基线；折叠钮位置另见 T-DEV-008 | `docs/DEVIATIONS.md:24`；`src/client/zcode-tokens.ts:280,515`；`src/client/conversation-layout.ts:198-210` | 已对齐 |
| T-REF-003 | 轮次导航 24×10 / 8×2 | aligned-reference | `components.turnNavigatorItem` | turn-navigator | 命中区 24×10；tick 8×2 | 当前自绘轨道一致 | 已对齐；旧 consumedBy 36×10/12×2 已失效 | 参考基线 | `src/client/TurnNavigator.tsx:19-24,52-55`；model computed | 已对齐；元数据待修正 |
| T-REF-004 | 设置标题宽屏 30/36/-0.75 | aligned-reference | `typography.settingsTitleLg`、`components.settingsTitle` | settings-page | 30/36/600/-0.75 | base+16，≥1024px 消费 lg 档 | 已对齐 | 参考基线 | `docs/DEVIATIONS.md:22`；`src/client/zcode-tokens.ts:589`；`src/client/settings-page-styles.ts:210` | 已对齐 |
| T-REF-005 | uiFontSizeBase 已消费 `--ui-font-size` | aligned-reference | `typography.uiFontSizeBase` | settings-page / sidebar / composer / user-bubble / tool-menu / turn-navigator | `--ui-font-size:14px`，JS 夹到 12–20 | `--dsw-font-size-base:var(--ui-font-size,14px)` | 已对齐；旧 consumedBy“固定 14px”已失效 | 参考基线 | `src/client/zcode-tokens.ts:587`；model 角色 | 已对齐；元数据待修正 |
| T-REF-006 | AlertDialog 几何、shadow2xl、duration100 对齐/近似 | aligned-reference | `components.alertDialog`、`radii.shadow2xl`、`motion.duration100` | — | 448/20/16/100ms；shadow alpha≈0.251 | 几何一致；shadow rgba .25；duration 100ms | 数值一致或 8-bit 近似等价 | 参考基线；AlertDialog 底色另见 T-GAP-002 | 基线 consumedBy；`docs/design-language/generated/tokens.md`；`src/client/archive-confirm.ts` | 已对齐/近似参考 |
| T-REF-007 | 插件自有 Switch 32×18 | aligned-reference | `components.switchDefault` | settings-page | 32×18 | 插件自有开关 32×18 | 已对齐；宿主 Switch 另见 T-SCOPE-001 | 参考基线 | `docs/DEVIATIONS.md:12`；`src/client/settings-page-styles.ts:148-155` | 已对齐 |
| T-REF-008 | 浮层不透明表面，旧毛玻璃偏离已推翻 | aligned-reference | `colors.menu`、`radii.shadowMd` | tool-menu | 菜单/composer 不透明，无毛玻璃 | 不透明；旧“维持毛玻璃”裁决被用户截图否证 | 已按活体重新对齐 | 参考基线 | `src/client/zcode-theme.ts:410-425`；`src/client/composer-tool-menus.ts:15` | 已对齐 |
| T-REF-009 | 权限 chip 完全访问警告色忠实复刻 | aligned-reference | `colors.warning` | composer | `#e07b00/#ff8a30` | 同值 | 用户明示保持一致；已知上游 AA 问题，不是插件偏离 | 参考基线，附可访问性 caveat | `src/client/CodexSidebar.tsx:436-451` | 已对齐；上游 AA 问题已知 |
| T-REF-010 | 工具调用摘要行已对齐 | aligned-reference | — | —（工具卡不在六 P0） | 主文本 foreground、图标/kind subtlest、14px | TC1/TC2/TC5 已落；摘要行活体过 | 已对齐 | 参考基线 | `docs/COVERAGE-MATRIX.md:207`；`src/client/conversation-layout.ts:500-507` | 已对齐 |
| T-REF-011 | 字体栈 CJK 前置与弹层 16px 圆角 | aligned-reference | `typography.fontSans`、`typography.fontMono`、`radii.2xl` | settings-page / tool-menu | 等宽栈前置 CJK；弹层 rounded-2xl=16 | 同源实现 | 已对齐 | 参考基线 | `src/client/zcode-tokens.ts:522-524,532-542` | 已对齐 |

---

## 分类不确定，需要裁决

| 临时编号 | 条目 | 冲突点 | 暂定分类 | 需要 J管 裁决什么 |
|---|---|---|---|---|
| T-UNC-001 | C11 ARIA 树键盘模型 | 旧矩阵标 🔀“主动偏离”；当前 `tree-keyboard.ts` 实现 roving tabindex、方向键、Home/End、aria-level、presentation 归一化，看起来正是标准 ARIA tree | `aligned-reference` | 2026-10-14 的偏离是否仍有效？若有效，ZCode 的具体键盘差异是什么？ |
| T-UNC-002 | F6 品牌色 | 旧矩阵写“保留 DSH 品牌色”；当前 `zcode-theme.ts:20-21` 与 `zcode-tokens.ts:123/366` 已是 ZCode `#000/#fff` | `aligned-reference` | 以当前源码为准，还是 2026-11-01 用户决策仍约束？若仍约束，当前代码是未登记 deviation |
| T-UNC-003 | `typography.fontWeightBold` | 旧 consumedBy 写“无 700，差异已登记”，但正式 DEVIATIONS 无此行；当前 src 仍无 700 | `verification-gap` | 是有意不用 700（scope-exclusion），还是应补 700 消费/证据？ |
| T-UNC-004 | `motion.turnNavigatorEnter` | 旧 consumedBy 写“当前无 enter 动画，差异已登记”，正式 DEVIATIONS 无此行；当前 TurnNavigator 仍无 enter 动画 | `verification-gap` | 是有意取消入场动效（deviation/scope-exclusion），还是待补实现？ |
| T-UNC-005 | `radii.workspacePanel` 角色映射 | baseline 角色是原生窗口 6/12px；当前同名宿主令牌被插件覆盖为 16px，供 Modal/设置/弹层消费 | `scope-exclusion`（原生窗口角色） | 是否确认 model 角色只指原生窗口？16px 弹层应归 `radii.2xl`，并修正 consumedBy？ |
| T-UNC-006 | 工具卡背景不落 | 源码明确“不落死类、保留 DSH 实底”，但没有用户裁决记录 | `deviation` | 是否正式登记为 deviation，还是等上游补 `--color-muted` 后重裁？ |

## 旧元数据待修正（不改变本草案分类）

- `components.turnNavigatorItem.consumedBy` 仍写“36×10/12×2”，当前源码与 model computed 均为 24×10/8×2；
- `typography.uiFontSizeBase.consumedBy` 仍写“固定 14px”，当前已消费 `var(--ui-font-size,14px)`；
- `radii.workspacePanel.consumedBy` 把原生窗口角色与 16px 弹层令牌混在一起；
- `docs/COVERAGE-MATRIX.md` F6 与当前品牌色实现冲突。

以上留到 2.6 文档真值统一或模型元数据修订时处理，本阶段不改正式文件。

## 覆盖边界说明

`generated/gaps.md` 列出 56 个 consumable 但未被 P0 状态引用的角色。它们是**矩阵覆盖边界**，不因“未被引用”自动成为 deviation；只有来源明确证明“有意不同 / 范围外 / 证据缺口 / 已对齐参考”的条目才进入本草案。
