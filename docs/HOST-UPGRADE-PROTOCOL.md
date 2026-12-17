# 宿主升级协议：DSH 桌面版升级时怎么把漂移查清楚

> 建立于 2026-12-14，起因是本机 DSH 从 `0.2.1-rc.2` 升到 `0.3.0-rc.2`（跨 minor）。
> 本文不是一次性记录，是**下次宿主升级时照做的手册**。历史事件细节见
> [`KNOWN-ISSUES.md`](KNOWN-ISSUES.md) §53（0.2.0→0.2.1）与本文件 §6（0.2.1→0.3.0）。
>
> 最高执行规则仍是 [`CHARTER.md`](CHARTER.md)；本文只补充「宿主升级」这一类变更的具体做法。

## 一、为什么要有这份协议

宿主升级和 ZCode 升级（CHARTER §6.6）是**两件不同的事**，疼的地方不一样：

| | ZCode 升级 | 宿主升级 |
|---|---|---|
| 变的是 | 设计语言（我们要抄的目标） | 承载我们的地基（选择器、槽位、包结构） |
| 断的表现 | 视觉值对不上 | 插件静默失效，**页面看起来正常但皮肤没了** |
| 判据在哪 | asar / 9224 活体 | 宿主包的 `client.js` / app.asar |
| 最大风险 | 抄错值 | 把「宿主动了」误诊成「插件坏了」 |

宿主升级最坏的情况不是报错，是**没报错**。所以协议的核心不是「怎么修」，是
**「怎么在没报错的情况下证明还在工作」**。

## 二、铁律（违反就会误诊）

### 2.1 哈希是构建路径的函数，不是内容的函数

`night16/asar-022-prep.md` §4 有两条独立实证：

- 同内容、不同构建路径 → **不同哈希**（npm `/home/runner/work/...` vs 桌面 asar
  `/Users/hrsonion/Developer/harness/...`，同一份 CSS 正文，哈希前缀一个 `eGxaPq` 一个 `JXrxFq`）；
- 同路径、内容大改 → **同哈希**（ChatView.module.css 从 34821 字节改到 8087 字节，哈希仍是 `EvIC1a`）。

**推论**：npm 包和桌面 App 是**两套平行的哈希**。在 npm 包里 grep 不到某个桌面哈希，
**不等于**它失效了。2026-12-14 本次升级中，用这条规则排除了 10 个假警报
（`ST7X_W_*`、`themeCube`、`_6Qf49G_*` 等在 npm 包 0 命中、在 app.asar 分别命中 30/3/9 次）。

### 2.2 判「断没断」只能按块名，不能按哈希前缀

| 写法 | 依赖什么 | 宿主重建后 |
|---|---|---|
| `[class*="bubble"]` | 块名 | 稳 |
| `JXrxFq_preview` | 哈希前缀 + 块名 | **脆**，重建就换 |
| `[data-message-bubble]` | 宿主公开属性 | **最稳** |

所以升级预研时的对位表要按**块名**建，不按哈希建。

### 2.3 任何「A 有、B 没有」的结论，必须带已知为真的对照组

本次扫描子代理差点报「哈希锚点在 0.3 全部消失」，救回来的是「0.2 的对照组也是 0」——
那是探针坏了（四个包解到同一目录互相覆盖），不是锚点没了。

**判定表**：A 有 B 没有 → 断了；A、B 都有 → 没断；**A、B 都没有 → 探针坏了**。

### 2.4 顺序反了会把「样式没生效」误诊成「颜色配错了」

必须自下而上：加载 → 结构 → 哈希 → 交互 → 像素 → 值。见 §4。

### 2.5 先放宽声明上限 = 把响警报换成哑警报

`engines.dsh` / peerDeps 的上限（如 `<0.3.0-0`）会把新宿主挡在外面。直觉是「先改了让插件能装」，
**顺序反了**：显式拒绝加载是五分钟能定位的响警报，改完之后变成「装了但样式半失效」的哑警报。
**先隔离宿主验证，再放宽声明**（依据写进 commit）。

## 三、升级前必须完成的检查

按此顺序，前四项**缺一不可**。全部只读或写副本，不碰生产。

### 3.1 确认有退路

```bash
# 1) 服务器上旧版还在吗（本次实测：全部 404）
curl -sI -o /dev/null -w '%{http_code}\n' \
  "https://download.deepseek.com/dsh-desk/bin/mac-arm64/stable/deepseek-harness-0.2.1-rc.2-mac-arm64.zip"

# 2) 本地更新器缓存（本次实测：不存在）
ls ~/Library/Caches/@deepseek-aidsh-desktop-updater/

# 3) 自己备份（服务器 404 时这是唯一退路）
mkdir -p ~/dsh-app-backups
ditto -c -k --sequesterRsrc --keepParent "/Applications/DeepSeek Harness.app" \
  "~/dsh-app-backups/DeepSeek-Harness-<版本>-backup.zip"
unzip -t ~/dsh-app-backups/*.zip | tail -1   # 必须 "No errors detected"
```

**服务器 404 且没有本地备份 → 不许升级。** 本次即属此类：服务器上 0.2.x 全部 404，
所以先做了 349MB 的 `ditto` 备份，`unzip -t` 校验通过才继续。

### 3.2 备份 profile

`~/.dsh/profiles/desktop/` 下四个文件，**原件不动，只备份**：

```bash
BK=~/dsh-app-backups/profile-$(date +%F); mkdir -p "$BK"
cd ~/.dsh/profiles/desktop
for f in package.json pnpm-lock.yaml cordis.patch.yml cordis.yml; do cp -p "$f" "$BK/"; done
```

为什么要备份这个：profile 里挂着全部插件（本次 23 个 bundle、约 30 个第三方包），
还有 `link:` 指向本仓库。宿主升级后 profile 若被重解析，这是唯一对照物。

### 3.3 存锚点基线

**没有基线就分不清「本来没有」和「现在没了」。**

```bash
./node_modules/.bin/tsx -e "
import { HOST_ANCHOR_GROUPS, UNCHECKED_HOST_ANCHORS } from './src/client/host-anchor-contract.ts'
import { writeFileSync } from 'node:fs'
writeFileSync('/tmp/anchor-snapshot.json', JSON.stringify({
  hostVersion: '<当前宿主版本>', selfCheckGroups: HOST_ANCHOR_GROUPS, unchecked: UNCHECKED_HOST_ANCHORS,
}, null, 2))"
```

本次基线：自检 3 组 10 条 + 备查 63 条 = **73 条**（与 CHARTER §11 登记一致）。

### 3.4 用合规的 Node

本机默认 `22.12.0` **缺 `zlib.zstdCompress`**（Node 22.15+ 才有），会让
`tests/session-migration.spec.ts` 的 2 个用例必红——**这是假红，会干扰判断**。

```bash
N22=~/.workbuddy/binaries/node/versions/22.23.4-6/bin/node   # 本次实测可用
PATH="$(dirname $N22):$PATH" $N22 scripts/gate.mjs
```

### 3.5 检查白名单（不是阻断项）

`scripts/run-compat-host.mjs` 的版本白名单会把新宿主挡在外面，直接抛错。
但 **`gate:host` 不读白名单**（它直接问 `<cli> --version`），所以重型门禁不用等白名单就能跑。
白名单更新照 §53.2 先例，带注释说明「宿主升级后必须显式登记」。

## 四、升级后按这个顺序查

**每一层都以上一层成立为前提。倒过来做就会把「样式没生效」误诊成「颜色配错了」。**

```
第 0 层  版本与加载     dsh --version / 插件是否真被加载 / 皮肤是否生效
          ↓ 不成立则后面全部白跑
第 1 层  结构性锚点     verify-host-anchor-contract（10 条自检）
          ↓
第 2 层  哈希锚点       只盯带哈希前缀/伪类的那几条
          ↓
第 3 层  交互层         gate:host 四个活宿主脚本（pageErrors 必须为空）
          ↓
第 4 层  像素层         23 项真机布局
          ↓
第 5 层  最后才动样式值
```

### 4.1 第 0 层：版本与加载

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" --version
cat ~/.dsh/dsh-runtimes/dsh-primary-runtime/runtime.json | head -5
```

同时读新 App 自带的 Node 版本——**新宿主的 `engines.node` 可能比旧 App 自带的高**。
本次：`dsh@0.3.0-rc.2` 要求 `^24.22.3 || >=26.13.1`，而 0.2.1 App 自带的是 24.21.0。

### 4.2 第 1 层：结构性锚点

```bash
# 需要宿主开着 CDP（desktop 档从应用内 UI 装卸）
npm run test:live-anchors
```

判据：`coverage.anchorsTotal` 对得上基线、`missing` 为空。
**跳过的作用域要显式列出**，不能只从分母里悄悄消失。

### 4.3 第 2 层：哈希锚点

只盯这几条（其余是块名片段，不随重建失效）：

- `[class$=_primary]`、`[class*="_add"]`
- `[class*="wXeviG_trigger"]`、`[class*="cl2Rlq_trigger"]`
- `[class*="_bannerWrap"]`、`[class*="_composerHero"]` 等 hero 群

### 4.4 第 3 层：交互层

```bash
npm run gate:host
```

判据：四个活宿主脚本全过、`pageErrors: []`。
**这是「真断还是假警报」唯一可靠的分界线**——静态 grep 判不了「渲染出来选不选得中」。

### 4.5 第 4 层：像素层

```bash
npm run test:layout
```

### 4.6 手工必走的三条路

自动化覆盖不到观感，以下必须人眼过：

1. 新建会话页（hero 区、引导卡、工作区行）
2. 发一条消息（气泡、操作行、轮次导航）
3. 进设置再出来（导航、分区、焦点恢复）

## 五、查到漂移之后怎么改

### 5.1 优先换成宿主公开属性，别继续猜类名

宿主每次升级都是「该退役兜底」的时机（CHARTER §4.4 Strangler Fig）。判据是：
**新宿主有没有给出不依赖哈希的稳定属性/槽位？** 有就换过去，这是升级的收益。

本次实例：0.3 把用户气泡迁到 `primitives` 包的 `UserMessageBubble`，并新增
`data-message-bubble` / `data-text-interaction-source` 两个属性（0.2.1 里 0 命中）。
这正好命中插件 `user-bubble-collapse.ts` 里写了两年的退役条件。见 §6.3。

### 5.2 改完必须走完整门禁

```bash
npm run typecheck && npm run test:unit
node tests/run-assertions.mjs
npm run gate
```

**断言文件一律 `.assert.mjs`**（`.assert.ts` 过不了 tsc，612 条断言会被门禁全撤）。
改代码前先 grep 断言库——很多断言锁着旧值，改了要连证据一起更正。

### 5.3 `lib/` 不手改

只有确认宿主 API 真变了，才走 `npm run build && npm run sync:repo`。
写活动部署位必须 `npm run deploy --apply --approval <记录>`（默认 dry-run）。

## 六、2026-12-14/15 实录：0.2.1-rc.2 → 0.3.0-rc.2

### 6.0 最重要的一条坑：宿主会**静默拒绝**版本范围不匹配的插件

这是本次升级唯一一处「插件完全不工作」的原因，而且**没有任何报错**：

```bash
dsh plugin --profile desktop why <包名>
# → Plugin <包名> is incompatible with dsh 0.3.0-rc.2: requirements {...}
#   Running it may cause crashes or data loss. ... profile startup denies it
#   until you grant an exemption for those exact versions.
```

`package.json` 的 `engines.dsh` 与全部 peerDeps 原本写 `>=0.2.0-rc.2 <0.3.0-0`，
0.3.0-rc.2 落在区间外 → **插件保持"已安装"状态，但 profile 启动时拒绝加载它**。

活体表现（极具误导性）：

- 页面完全正常，**没有任何错误提示**
- 插件没有任何 JS 被请求（网络面板里只有 `@deepseek-ai/*` 的聚合包）
- 该插件的 style 节点数为 0、`window` 上没有它的全局量
- 只有用 §4 第 0 层「皮肤是否生效」才看得出来

**处置**：放宽上界到 `<0.4.0-0`，并把 `tests/client-module-contract.assert.ts` 里的
`supportedDshRange` 常量一起改（那条断言锁着这个字符串）。

**顺序**：先隔离验证全绿（断言 / 单测 / 活体锚点 / 皮肤实装），**再**放宽上界。
反过来的话，你会失去「拒绝加载」这个明确信号，换成「加载了但样式不对」，
排查成本从五分钟变成一下午。

### 6.1 事实

| 项 | 值 |
|---|---|
| 起点 | `0.2.1-rc.2`（`dsh --version` / `Info.plist` / `runtime.json` 三处一致） |
| 终点 | `0.3.0-rc.2`（npm latest = next = 桌面 stable = nightly） |
| 发布 | 2026-12-14T08:00:38Z，`stagingPercentage: 100`（非灰度） |
| 中间档 | **无**——stable 通道已无 0.2.x，服务器旧包全 404 |
| 跨 minor | 是（0.2 → 0.3），cordis `~4.0.5` → `~4.2.0` |

### 6.2 预研结论（静态，升级前）

按块名对位 73 个锚点：

| 类别 | 结果 |
|---|---|
| 轮次导航 `eGxaPq_*`（7 条） | 模块 CSS 两版**逐字节相同** |
| 推理行 `lcKema_thinkBody` | 在 |
| 上下文 `ZkiH0q` | 在，新增 `sectionNotice` |
| 审批卡 `gOeFyG_card` | 在 |
| 用户轮 `userRow`/`userStack`/`attachmentRow`/`retryRow` | 全在 |
| `MessageItem.bubble` | **被删除**，但迁到 primitives 的 `UserMessageBubble` 并新增 `data-message-bubble` |

**净结论：核心锚点全部健在，新增的 local 全是 additive，没有一处删除已有锚点。**

### 6.2b 活体推翻了这个预研结论（必须记下来）

上面那段是**按 npm 包比对**得出的，结论是「核心锚点全部健在」。装上 0.3 后活体一量，
**结论反了**：

| 哈希族 | 0.2.1 活体 | 0.3.0 活体 |
|---|---|---|
| `JXrxFq_*`（轮次导航） | 有 | **0** |
| `icaHSq_*`（内容列） | 有 | **0** |
| `Sixlwa_*`（消息项） | 有 | **0** |
| `gOeFyG_*` / `ZkiH0q_*` / `HiSsxa_*` … | 有 | **全部 0** |

14 个哈希族**全部归零**，而块名（`column` / `flowItem` / `frame` / `marks` / `preview` /
`userRow` / `bubble` …）全部存活。

原因就是 §2.1 那条铁律：npm 包和桌面 App 是**两套平行哈希**。按 npm 包比对只能证明
「块名没变」，**证不了「桌面哈希没变」**。

**教训（写进下一次的做法）**：
1. 预研阶段按 npm 包比对**只能给出块名层面的结论**，不能写成「锚点健在」；
2. 升级后**第 1 层活体锚点检查是唯一可信的判据**，静态比对该让位；
3. 真正要改的是「把锁哈希的选择器换成块名片段 / 宿主公开属性」——这件事无论预研结论
   如何都要做，因为哈希族本来就每次重建都会变。

本次因此改写了 105 处硬编码哈希（`conversation-layout.ts` 76 处最多），
并把契约表里 15 条锁哈希的条目退役成块名条目。

### 6.3 气泡：从「猜类名」到「用公开属性」

| 版本 | 实现 | 插件怎么取 |
|---|---|---|
| 0.2.1 | `MessageItem.module.css` 的 `bubble` local | `[class*="bubble"]` 猜 |
| 0.3.0 | `primitives` 的 `UserMessageBubble` | `[data-message-bubble]` |

`UserContent.tsx:47` 明确写着：

```tsx
{showBubble && <UserMessageBubble data-message-bubble="" data-text-interaction-source="">...}
```

这是宿主主动把插件一直在猜的东西变成了公开契约。**退役条件已满足**：
`user-bubble-collapse.ts` 应把 `BUBBLE_LEAF_SELECTOR` 从 `[class*="bubble"]`
换成 `[data-message-bubble]`，保留 `class*` 作为旧宿主兜底。

### 6.4 本次的假警报（记录下来避免下次重犯）

| 假警报 | 为什么是假的 |
|---|---|
| 「`bubble` 彻底消失，气泡会静默失效」 | 只查了 chat/conversation/approval 三个包，没查 primitives；气泡在本宿主里搬了家 |
| 「73 个锚点里 10 个 MISS」 | 拿桌面哈希去搜 npm 包；那批是内嵌构建独有的哈希（§2.1） |
| 「跨 minor 一定会大改、包会改名」 | 18 个 `@deepseek-ai/*` 包逐个 `npm view` 全部存在，零缺失 |

### 6.5 最终验证结果（2026-12-15）

| 层 | 项 | 结果 |
|---|---|---|
| 0 | CLI / App 版本 | `0.3.0-rc.2`（三处一致） |
| 0 | 皮肤是否生效 | `data-dsh-zcode-skin=1.6.1`、`theme-zai` 类在场 |
| 1 | 活体锚点契约 | `missing: []`，作用域 2/3（hero 因当前不在新建页跳过） |
| 1 | 轮次导航识别 | `data-dcu-official-turn-navigator=true`；自绘轨 0 条（无并存） |
| 1 | 内容列宽度 | `min(848px, 100%)`（ZCode 值；宿主动默认是 824px） |
| — | 断言套件 | **68 PASS / 0 SKIP / 3 NOT_APPLICABLE / 0 FAIL** |
| — | 单元测试 | **60 文件 / 489 通过 / 1 跳过** |
| — | 类型检查 | 零错误 |

**判定「皮肤真的生效」的三个硬信号**（缺一不可，因为它们分别覆盖不同的失败模式）：

1. `documentElement` 有 `data-dsh-zcode-skin` —— 证明插件被加载且执行了；
2. 内容列 `max-width` 是 848px 而不是宿主默认 824px —— 证明 CSS 规则**真的匹配上了**
   新宿主的 DOM（这是块名改写成败的判据）；
3. 官方轮次导航被标记且自绘轨为 0 —— 证明功能代码的检测逻辑没退化。

只查第 1 条会漏掉「插件加载了但选择器全不命中」这种最隐蔽的形态。

## 七、回滚

服务器旧包 404 时，回滚完全依赖 §3.1 的本地备份：

```bash
# 退出 App 后
rm -rf "/Applications/DeepSeek Harness.app"
ditto -x -k ~/dsh-app-backups/DeepSeek-Harness-0.2.1-rc.2-backup.zip /Applications/
# profile 若被改坏
cp -p ~/dsh-app-backups/profile-<日期>/* ~/.dsh/profiles/desktop/
```

回滚后要重跑 §4 的第 0 层与第 1 层确认插件恢复。

## 八、这份协议自己的退役条件

本文是「在只有一次跨 minor 经验时」写的。当满足以下任一条件时重写：

- 经历第二次跨 minor 升级，且 §4 的顺序需要调整；
- 宿主开始发布 changelog（现在读不到，只能靠行为差异反推）；
- 宿主提供稳定的设计令牌/槽位体系，使哈希锚点不再是主要问题。

在此之前，每次升级都按本文执行，并把新发现的坑补进 §6.4。
