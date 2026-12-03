# dsh-zcode-ui 全量接手交接包

> 生成日期：2026-12-03  
> 适用仓库：`dsh-zcode-ui`  
> 当前版本：2.3.11  
> 当前分支：`align/zcode-4.1.2`  
> 目标：让另一个 AI 会话在不依赖原对话上下文的情况下，安全、可验证地完成后续六阶段优化。

## 1. 这个仓库是什么

`dsh-zcode-ui` 是**注入官方 DSH 宿主的换肤插件**，不是独立桌面 App。

- 构建产物：`lib/*.mjs` + `lib/client.js`
- 注入方式：`cordis.patch.yml` 的 `insert`
- 宿主：`@deepseek-ai/dsh-*`，CLI 为 `dsh`，profile 在 `~/.dsh`
- Agent 循环：归宿主 `dsh-subagent`，本仓库不重写
- 启动：`dsh web --no-open --port <n>`
- 没有：`ui/`、`src-tauri/`、`vite.config`、`ChatView.tsx`、`dev`/`start` 脚本

**不要套用隔壁 `../ZCode/AGENTS.md` 的规则。** 那是 ZCode 主仓库，不是本插件仓库。

## 2. 最高规则

本交接包只是快照。仓库里的 `docs/CHARTER.md` 是最高执行规则；根目录 `AGENTS.md` 是 Agent 入口。

优先级：

**用户当前明确指令 > `docs/CHARTER.md` > `docs/HANDOFF.md` > `CONTRIBUTING.md` > `README.md` > 其他文档。**

本目录中的 `01-CHARTER.md` 是交接时的副本；开始工作前必须与仓库最新版核对。若冲突，以仓库最新版为准。

## 3. 怎么读

按顺序读：

1. `00-README.md`：本文件。
2. `01-CHARTER.md`：最高总纲。
3. `02-AGENTS.md`：真实架构、命令、禁止事项。
4. `03-AUDIT.md`：2026-12-03 全量审计结论。
5. `04-ROADMAP.md`：六阶段总路线。
6. `05-CURRENT-STATE.md`：交接时的仓库、测试、部署状态。
7. `06-COMMANDS.md`：可执行命令与环境坑。
8. `07-OPEN-DECISIONS.md`：需要用户裁决的开放问题。
9. `08-RISKS.md`：禁止事项、停止条件、回滚原则。
10. `phases/phase-1.md` 至 `phase-6.md`：六张阶段任务卡。
11. `09-PROGRESS.md`：执行进度与证据模板。
12. `10-BOOTSTRAP-PROMPT.md`：粘贴到 WorkBuddy AI 的启动提示词。

## 4. 执行方式

- 一次只做一个阶段。
- 每阶段开始前先复述：目标、输入、禁止项、验收、回滚。
- 每完成一个任务：跑对应验证、更新 `09-PROGRESS.md`、提交到当前分支。
- 不推送、不打 tag、不发布、不部署，除非用户明确批准。
- 遇到产品决策、范围冲突、不可逆风险，停止并报告，不要自行猜。
- 同一类修法连续失败两次，先写前提并验证前提，再写第三种修法。

## 5. 当前最紧急的事

不是继续调像素，而是先修测量与发布假绿：

1. `gate:host` 构建 `dist/` 却打包 `lib/`，可能测旧包。
2. `build:sync` / `release` 会隐式写活动 DSH 部署目录。
3. 语义基线有真实数据错误，且校验没进门禁。
4. 批准基线与本机 ZCode 观测混用，干净环境不可复现。
5. 90 角色基线、69 格矩阵、73 锚点、2 个活体规则尚未统一。

## 6. 不要携带的材料

不要把以下内容作为交接输入：

- 原对话全文。
- `design-language/`、`cdp-capture/`、`zcode-lab/` 的原始采集目录（太大且已 gitignore）。
- 未经整理的截图目录。
- 互相矛盾的旧计划。

需要证据时，从仓库内版本化基线、测试和脚本读取。
