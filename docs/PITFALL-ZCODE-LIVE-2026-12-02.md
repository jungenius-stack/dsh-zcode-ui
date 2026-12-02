# 踩坑报告 + 设计方案：9224/9223 只读活体采样

**这次做了多少：给检查清单（T1）**｜领域：代码｜日期：2026-12-02｜触发：用户点名技能，要求"给代码、我来开、你负责方案"
｜坑卡扫描：引擎实扫 128 张（代码域 53/53），命中 34 张候选；重点核对 CODE-007 / CI-002 / CODE-019 / CODE-035 / CODE-042

---

## 0. 这个任务到底要什么、有什么前提

**一句话**：用户自己把 ZCode 开在 9224、DSH 开在 9223；我只提供**方案 + 只读脚本**，不启动、不连接、不重启任何应用，不改生产配置。

**前提（读错了请一句话纠正）**：

1. "我来开" = 用户执行启动命令；我不执行。依据：原话明确。
2. 采样的目的 = 用真机 ZCode 4.1.2 复核刚做的两处改动（插件区版式、主文字色），并为后续对齐建立可复跑的取证流程。依据：上一轮遗留的"需要一次活体比色"。
3. 沿用硬规则：不重启正在运行的 ZCode，`Page.reload` 禁用，CDP 侧不做交互。依据：`docs/HANDOFF.md` 第五节、`zcode-lab/16-交接-ZCode采样.md` 第四节。

**前提有错时的代价**：如果"我来开"其实指让我代跑，整份方案会停在"等端口"这一步——可逆，损失一轮。

---

## 1. 数字与口径

| 口径 | 值 | 来源 |
|---|---|---|
| 当前 9223 / 9224 / 9229 监听状态 | **三个都空** | `lsof -iTCP:$p -sTCP:LISTEN -P -n` 实跑（2026-12-01 23:55） |
| `/tmp/zcode-cdp` | **不存在** | `ls -l /tmp/zcode-cdp/DevToolsActivePort` → 无 |
| 本机 Node 全局 WebSocket | 可用（`typeof WebSocket === 'function'`） | `node -e` 实跑 |
| 历史采样脚本的连接方式 | 全部用 `fetch(/json/list)` | `zcode-lab/tools/zcode-probe.mjs:7`、`design-language/night2/live-readonly.mjs:10` |
| 当前 ZCode 构建 | 禁用 HTTP `/json/*`，且内置强制 9229 | `docs/HANDOFF.md:79`（项目一手记录，非本轮实测） |
| 新连接方案 | DevToolsActivePort → browser ws → attach → Runtime.evaluate | 本轮用本地 Chromium 9335 实测：两种发现模式均跑通 |

**这些数字的边界**：端口状态是单次实跑、只代表这一刻；"禁用了 /json/*"来自项目记录，是否仍适用于 4.1.2 需要用户开端口后复核一次。

---

## 2. 坑位清单

### 阻断级

- **坑** 1：端口开了，但老脚本仍会报"无响应"——因为当前 ZCode 禁用 `/json/*`
  - **查了没有**：✅ 已查证到——`zcode-lab/tools/zcode-probe.mjs:7` 与 `night2/live-readonly.mjs:10` 都先 fetch `/json/list`；`docs/HANDOFF.md:79` 记录该构建禁用此端点。本轮用本地 Chromium 验证了替代路径可行。
  - **怎么验**：开端口后跑 `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:9224/json/version`，同时 `lsof -iTCP:9224 -sTCP:LISTEN`
    **判定表**：lsof 有监听 + curl 000/404 ⇒ 端点被禁（不是端口没开）；lsof 无监听 ⇒ 真没开
    **执行结果**：**未执行**——端口当前全空，按分工由用户开；替代路径已在本地 Chromium 上跑通（probe/capture 两个脚本、`--force-active-port` 模式均通过）
  - **输了会多惨**：误判"端口没开"→ 反复重启 ZCode，或干脆放弃取证。重启会打断用户会话；**半不可逆**。

- **坑** 2：ZCode 内置强制占用 9229；直接 `open -n` 会被单实例锁踢掉（表现为"5 秒死"）
  - **查了没有**：✅ 已查证到——`docs/HANDOFF.md:79` 与 `zcode-lab/16-交接-ZCode采样.md` 第二节均记录；9229 当前无监听。
  - **怎么验**：用户启动后 `lsof -iTCP:9224 -sTCP:LISTEN -P -n` 与 `lsof -iTCP:9229 -sTCP:LISTEN -P -n`
    **判定表**：仅 9229 监听 ⇒ 环境变量没生效；9224 监听 ⇒ 成功
    **执行结果**：**未执行**（用户侧动作）
  - **输了会多惨**：以为开的是 9224、实际连到 9229 或被踢掉，采样脚本报一堆看似无关的错。可逆，但会耗掉一轮排查。

- **坑** 3：复制出来的 ZCode profile 含登录态，留在 `/tmp` 是暴露面
  - **查了没有**：✅ 已查证到——历史方案 `rsync` 的是 `~/Library/Application Support/ZCode/`，`16-交接-ZCode采样.md` 明写"含登录态"。
  - **怎么验**：`ls -ld /tmp/zcode-cdp`；用完 `rm -rf /tmp/zcode-cdp`
    **判定表**：目录仍在 ⇒ 凭据仍在盘上；已删除 ⇒ 收口
    **执行结果**：**未执行**——当前目录不存在，尚未创建
  - **输了会多惨**：登录态长期留在共享临时目录；备份/清理脚本顺手把它带走。**可逆但容易忘**，属于"今天没事、条件触发即出事"。

- **坑** 4：CDP 侧点不开 ZCode 设置页；`Page.reload` 会让宿主崩
  - **查了没有**：✅ 已查证到——`16-交接-ZCode采样.md` 的 B12 格写"需人手点开设置页，历史上 CDP 点击打不开"；同文第四节写"禁止 Page.reload 验证（本宿主会崩）"。
  - **怎么验**：读我自己写的脚本——`zcode-live-capture.mjs` 只发 `Runtime.evaluate` / `Page.captureScreenshot`，没有 `Input.*`、`Page.navigate`、`Page.reload`
    **判定表**：脚本里出现 `Input.dispatchMouseEvent` 或 `Page.reload` ⇒ 坑成立；没有 ⇒ 不成立
    **执行结果**：`grep -n "Input\.\|Page\.reload\|Page\.navigate" scripts/zcode-live-*.mjs scripts/zcode-cdp.mjs` 只命中 1 行——`zcode-live-capture.mjs:10` 的注释"不发 Input.* 命令"；可执行代码零命中 ⇒ 不成立（已规避）
  - **输了会多惨**：正在运行的 ZCode/DSH 会话崩掉，未保存的会话状态丢失。**不可逆**。

### 🟡 中风险（对策绑检查）

| 风险 | 对策（可执行检查） |
|---|---|
| oklch / color-mix 字符串直接比会误判 | 脚本内已用 canvas 回读；检查输出 JSON 的 color 字段是否为 `#rrggbb`，不是则本次结果作废重采 |
| `node x \| tee log` 吞掉退出码 | 用 `node x > log 2>&1; echo $?`；脚本自身也写 `process.exitCode` |
| 切主题后忘记切回 | 采样前后各跑一次 probe，比对 `bodyDark` / `htmlClass` 两项；不同就人工切回 |
| 选错页面目标（ZCode 可能有多个 page） | probe 会列出全部 page 目标；用 `--target <url 片段>` 锁定，不靠"第一个" |

### 🐘 观察项

- **ZCode 继续升级，今天采到的规格明天过期**。谁看：我每次接手活体任务时；何时看：动手前；看什么：`lsof` 端口 + probe 的 `htmlClass` + `docs/baseline.json` 里的 asar 哈希哨兵。信号出现就停手重采，不拿旧账本继续改。

### 🐺 已排除（不设防）

- **"9223 也能连 ZCode"**：反证——`16-交接-ZCode采样.md` 与 `night9/SIDEBAR-PERF-T2.md` 都把 9223 标给 DSH、9224 标给 ZCode；两个探针脚本的端口注释一致。推不动，按两个独立端口处理。

---

## 3. 还没查的部分

| 未查 | 原因 | 5 分钟内补验 |
|---|---|---|
| 4.1.2 是否仍禁用 `/json/*` | 用户还没开端口 | 开端口后 `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:9224/json/version` |
| ZCode 4.1.2 的设置页能否被 CDP 读到 | 同上，且需人手工打开该页 | 打开后 `node scripts/zcode-live-probe.mjs --json 'document.querySelectorAll("[data-plugin-panel]").length'` |
| DSH 9223 当前能否开启 | 需要用户执行 `restart-with-debug.sh` | 跑完 `lsof -iTCP:9223 -sTCP:LISTEN -P -n` |

---

## 4. 这次看不到什么

- **没建卡的领域**：决策/战略、元任务本次引擎零覆盖（不是没坑，是没卡）。
- **看不到的**：ZCode 开起来之后页面里实际有什么元素、设置页能否渲染、DSH 会话状态——这些都必须等用户开端口后由 probe 输出。
- **本次未覆盖**：不验证 ZCode 4.1.2 的 `/json/*` 状态；不代替用户点开设置页；不改任何皮肤代码。

---

## 5. 决策建议与设计方案

**动手前必须完成的检查**：无阻断项要我处理——本轮只交付代码与方案，不执行启动、不连接、不改配置。
但**用户开端口前必须先做这一步**：确认不是要重启正在用的 ZCode 主实例；若不确定，用下面的"第二实例"方案。

**先小范围试，再放量**：第一轮只采 3 个选择器、不开截图；确认 JSON 里 `found>0` 且颜色是 `#rrggbb`，再放量到全套预设。

### 5.1 用户执行：开端口（两条路，优先 A）

**A. 第二实例（不碰正在跑的 ZCode，推荐）**

```bash
# 1. 复制 profile（含登录态，用完删）
rsync -a --exclude 'Cache' --exclude 'Code Cache' --exclude 'GPUCache' --exclude 'DawnCache' \
  "$HOME/Library/Application Support/ZCode/" /tmp/zcode-cdp/

# 2. 直接跑二进制；不要 open -n（会被单实例锁踢掉）
ZCODE_DISABLE_FIXED_REMOTE_DEBUGGING_PORT=1 \
  /Applications/ZCode.app/Contents/MacOS/ZCode \
  --remote-debugging-port=9224 \
  --user-data-dir=/tmp/zcode-cdp
```

开完后用新探针自检（它不依赖 `/json/*`）：

```bash
node scripts/zcode-live-probe.mjs --profile /tmp/zcode-cdp
```

**B. DSH 9223（需要重启 DSH，按老规矩先备份）**

```bash
cp ~/.dsh/profiles/desktop/package.json ~/.dsh/profiles/desktop/package.json.bak-before-live
cp ~/.dsh/profiles/desktop/cordis.patch.yml ~/.dsh/profiles/desktop/cordis.patch.yml.bak-before-live
bash "/Users/m1/WorkBuddy AI/2026-10-12-11-04-56/dsh-zcode-ui/zcode-lab/restart-with-debug.sh"
```

### 5.2 我交付的代码（已在本机 Chromium 上实测）

| 文件 | 作用 | 副作用 |
|---|---|---|
| `scripts/zcode-cdp.mjs` | 只读连接器。两条发现路径：HTTP `/json/version` → ws；或 `DevToolsActivePort` → browser ws → `Target.attachToTarget` | 只读 |
| `scripts/zcode-live-probe.mjs` | 端口自检：发现方式、目标列表、主题、视口；`--json` 跑一条只读表达式 | 只读、不写文件 |
| `scripts/zcode-live-capture.mjs` | 按预设采计算样式+几何+截图；canvas 回读颜色；只发 `Runtime.evaluate` / `Page.captureScreenshot` | 只写 `--out` 目录 |

两者的关键参数：`--port`（默认 9224）、`--profile`（默认 `/tmp/zcode-cdp`）、`--target <url 片段>`、`--force-active-port`（跳过 HTTP 发现，直接走 DevToolsActivePort）。

**本地实测记录**（Playwright Chromium 9335，2026-12-01）：
- HTTP 模式：probe exit 0、capture 采到 18 项、PNG 12,003 字节
- `--force-active-port` 模式：同上，`discovery: "devtools-active-port"`
- 没有发现路径时：脚本打印 `lsof` 与 `DevToolsActivePort` 的自查命令后 exit 2

### 5.3 分阶段采样流程（每阶段都有停手条件）

| 阶段 | 动作 | 通过条件 | 不通过就 |
|---|---|---|---|
| **0 小样** | 用户开 9224；跑 probe；只采 3 个选择器：`body`、`.text-foreground`、`[data-plugin-panel]` | `reachable:true`，至少 1 项 `found>0`，颜色是 `#rrggbb` | 停。按 probe 输出的 lsof 命令查，别重启 |
| **1 双端基线** | 用户手工把 ZCode 和 DSH 都停在同一界面/同一主题；各跑一次 capture | 两端 `htmlClass` / `bodyDark` 一致，截图肉眼对得上 | 先对界面，不采 |
| **2 插件区专项** | 用户**手工**点开两边设置→插件页；采 `--preset zcode` / `dsh` | `[data-plugin-panel]` 两端 `found>0` | 记 ❓，不推断"没有" |
| **3 裁决** | 把两份 JSON 并排做差异表；只把"两端都有、值不同、且有 asar 或 CDP 原文支撑"的项列为可改 | 差异项逐条有证据 | 无参照不改代码（HANDOFF 硬规则） |
| **4 收口** | 用户删 `/tmp/zcode-cdp`；确认 ZCode 主题切回原状 | `ls /tmp/zcode-cdp` 不存在，probe 主题与开工前一致 | 不收工 |

### 5.4 不做什么

- 不写任何 `Input.*` / `Page.reload` / `Page.navigate` 命令
- 不通过 CDP 点设置页（历史上打不开）
- 不在我这边执行启动命令
- 采到 ❓ 不改成"已对齐"

---

## 6. 回写预告（未写卡库，等你同意）

| 类型 | 内容 | 建议 |
|---|---|---|
| 新坑候选 | "历史 CDP 脚本依赖 `/json/*`，端点被禁时报错文案与'端口没开'完全一样" | 新增一张 code 卡，附本轮两条发现路径 |
| 新坑候选 | "复制 profile 开第二实例 = 把登录态放进 /tmp，用完必须删" | 并入安全/环境类卡 |
| 未遂坑 | "用 `open -n` 开第二实例被单实例锁踢掉，表现为 5 秒死" | 并入 ZCode 环境坑卡 |
| 未遂坑（实机命中） | "rsync 复制的 profile 带着 SingletonLock 指向原实例 PID，第二实例启动后把手交给原实例再退出" | 并入同一张 ZCode 环境坑卡 |

---

## 7. 实机补记（2026-12-02 00:15，用户已开端口）

### 7.1 DSH 9223：通了，且直接验证了今天的改动

`node scripts/zcode-live-probe.mjs --port 9223` 实测：

```
discovery: http  |  url: dsh-app://app/  |  viewport 1280×820 / dpr 2
htmlClass: theme-zai-light  |  bodyDark: false
title: 🎨 设计｜<redacted:len=14> — DeepSeek Harness
```

三项小样只读采集（`--no-shot`，只写 /tmp）：

| 选择器 | found | 归一化后的 color |
|---|---|---|
| `body` | 1 | **`#171717`** |
| `[data-conversation-scroll]` | 1 | **`#171717`** |
| `[role=treeitem]` | 65 | `rgba(64,64,64,0.749)` |

**这就是昨晚主文字色改动的活体验证**：DSH 正文真的渲染成 `#171717`，不是只改了源码。
`tree-item` 的 `rgba(64,64,64,.749)` 对应 `--dcu-sidebar-tertiary`（`#404040` at 75%），也与源码一致。

### 7.2 ZCode 9224：端口开了又没了，根因是 SingletonLock

用户终端里确实出现了 `DevTools listening on ws://127.0.0.1:9224/...`，但随后 `lsof -iTCP:9224`
无监听、`/tmp/zcode-cdp/DevToolsActivePort` 不存在，只剩原实例 PID 46662 在跑。

根因（实测）：

```
/tmp/zcode-cdp/SingletonLock   -> MacBook-Pro-4.local-46662
/tmp/zcode-cdp/SingletonCookie -> 11517391395217091071
/tmp/zcode-cdp/SingletonSocket -> /var/folders/.../SingletonSocket
```

`rsync` 把原 profile 的单实例锁一起复制过来了。新实例读到锁指向 PID 46662，
把手交给原实例后自己退出——所以日志里会出现 DevTools 监听行，但端口随即消失。

**修复（用户侧执行，删的是 /tmp 副本，不碰原 profile）**：

```bash
rm -f /tmp/zcode-cdp/SingletonLock /tmp/zcode-cdp/SingletonCookie /tmp/zcode-cdp/SingletonSocket

ZCODE_DISABLE_FIXED_REMOTE_DEBUGGING_PORT=1 \
  /Applications/ZCode.app/Contents/MacOS/ZCode \
  --remote-debugging-port=9224 --user-data-dir=/tmp/zcode-cdp
```

然后 `node scripts/zcode-live-probe.mjs --profile /tmp/zcode-cdp` 自检。

### 7.3 采样脚本自身暴露并修掉的一个坑

第一版颜色归一化只做 `canvas.fillStyle = v; return canvas.fillStyle`。
Chrome 152 对带 alpha 的 `oklab()` 会**原样吐回字符串**，导致 `tree-item` 采到
`oklab(0.371493 … / 0.75)` 这种不可比的值——正好撞上本报告自己的判定表
（"颜色不是 `#rrggbb` ⇒ 判定无效"）。已改为画 1px 再 `getImageData` 回读真实 sRGB 通道，
复测同一元素得到 `rgba(64,64,64,0.749)`，判定有效。
