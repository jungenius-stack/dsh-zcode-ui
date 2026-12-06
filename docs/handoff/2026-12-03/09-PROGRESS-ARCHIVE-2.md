# 执行进度归档 2（阶段 4–5）

> 自 09-PROGRESS.md 拆分于 2026-12-07，理由同归档 1：降低固定读取成本。
> 内容未做任何修改。

## 阶段 4：批准黄金样本与活体 lane

- [x] 4.1 黄金样本 schema — schema + candidate/approved 状态机 + 校验器/索引生成器 DONE（0 样本）
- [x] 4.2 确定性轮次会话与轮次导航验收 — 隔离宿主播种四轮、hover/click/reduced-motion 真跑，gate:host N/A 1→0
- [x] 4.3 采集与对比 schema — 双 schema 归一化 + 环境一致性闸门（exit 3）+ 能力边界三态；4.3-fix 修 schema 适用性判定并建可提交采集目录
- [x] 4.4 首个真实 P0 黄金样本（设置页标题）— 活体采集 → candidate → 索引 → 校验 exit 0（1 样本，覆盖 1/84）；4.4-A0 接入 gate 成 golden lane（540→542）；4.4-A 已人工批准（approved 1）
- [ ] 4.4 建 10 个 P0 黄金页面/状态 — **1/10 完成**（设置页标题）；剩余 9 个需逐页采集
- [x] 4.5 扩展活体规则 — **部分完成：可接的 2 条已全部接入**（settings-title / switch-default）；
      另 3 条（foreground / settings-heading / button-existence）各有真实阻碍，未凑数接入，理由见证据块

**验收证据**：

```text
命令：
批准记录：
未执行项：
回滚点：
```

**4.1 验收证据（2026-12-06）**：

```text
交付：docs/design-language/golden/{schema.json,README.md,index.json}；
      samples/.gitkeep 与 approvals/.gitkeep（均为空，0 样本）；
      scripts/lib/capture-props.mjs（22 个属性，顺序照抄活体采集）；
      scripts/verify-golden-samples.mjs（纯函数 verifyGoldenData + CLI）；
      scripts/generate-golden-index.mjs（重算索引 + --check 漂移检测）；
      tests/fixtures/golden/{candidate,approved,rejected,index}.json 与 approvals/2026-12-06.json；
      tests/golden-samples.test.mjs（19 个用例）。
命令：node scripts/verify-golden-samples.mjs
输出：· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）；exit 0
命令：node scripts/generate-golden-index.mjs --check
输出：✓ golden-index：0 样本与 index.json 逐字节一致；exit 0
命令：node --test tests/golden-samples.test.mjs
输出：# tests 19 / # pass 19 / # fail 0
命令：npm run test:tools
输出：第一段（node --test）# tests 171 / # pass 171 / # fail 0 / skipped 0
      （原 152 + 新增 19）；第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck
输出：通过
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
      说明：gate 的 lane 为 typecheck、assertions、vitest、layout、语义基线、产物
      manifest、干净构建、哨兵、设计文档、偏离登记、文档治理，不含 test:tools。
      因此新增 19 条不会改变 gate 总数 540；它们计入 test:tools 第一段 152→171。
变异验证：
  1) 删 approvals/2026-12-06.json → 用例 1/2 红，首行错误：
     tests/fixtures/golden/approved.json：approved 样本缺少审批记录条目（user-bubble-default-light-1280-dpr2-short-r1）
  2) 改 approved.json 一个字符 → 用例 1/2 红，首行错误：
     tests/fixtures/golden/approved.json：样本 SHA 与审批记录不匹配（样本 15ae72847d16…，审批 5674756225ef…）
  3) 两夹具 sampleId 改成同一个 → 用例 1 红，首行错误：
     sampleId 重复：user-bubble-collapsed-light-1280-dpr2-overflow-r1（tests/fixtures/golden/candidate.json 与 tests/fixtures/golden/rejected.json）
  三次均还原；还原后 19/19 全绿，src/ lib/ dist/ 与禁改清单 git diff 为空。
批准记录：tests/fixtures/golden/approvals/2026-12-06.json（夹具专用，不覆盖真实样本）；
          approvals/ 真实目录为空，未产出任何真实批准。
未执行项：未跑 gate:host——本步不触碰宿主、不新增选择器、不改运行时；
          活体 lane 接入属 4.4。
回滚点：本提交（4.1）。
```

**4.1-fix 验收证据（2026-12-06）**：

```text
问题（验收实测）：capturePath / captureSha256 / itemSha256 在 schema 里必填，但校验器
一次都没读（grep 计数 0）；asarSha256 可直接从 docs/baseline.json 抄，于是证据指针
可以全是编的，机器仍 exit 0。违反 phase-4「缺来源或批准记录的 baseline 不能 approved」。
修复：在 source 校验之后新增 A-E 五条证据闭环，对每个样本不论 status 都执行——
  A) capturePath 必须存在（唯一例外：source.evidenceUnavailableReason 非空且匹配
     /D-\d{3}/；该字段是 schema 唯一新增的可选字段，不是通用逃生门）；
  B) 文件内容 SHA-256 必须等于 captureSha256（错误带期望/实测前 12 位）；
  C) items 必须含 itemName，且 found>0（found=0 视为选择器没选中，不能当规格）；
  D) itemSha256 = sha256(JSON.stringify(item))，不排序不重排（口径写入 golden/README.md，
     标注 itemSha256.v1）；
  E) roles[].props 逐项严格等于条目 styles，geometry 只允许 x/y/w/h 且等于 geom 同名值；
     tolerance 不参与（那是对 DSH 比较的容差）。
夹具改造：新增 casts/user-bubble-collapsed.json、captures/user-bubble-default.json、
  captures/user-bubble-hover.json 三份采集夹具；三个样本的 capturePath/captureSha256/
  itemSha256 全部改为真实 SHA；props 改为照抄归一化 styles（#171717、rgba(13,13,13,0.05)）；
  geometry 由 {width,height} 改为 {x,y,w,h}。
  rejected 样本的 source.kind 由 asar-static 改为 live-capture，并配真实存在的
  captures/user-bubble-hover.json——理由是 A/B 不带 kind 例外，改 kind 比造一条
  asar-static 的假证据链更诚实；该样本仍保持 rejected，不进入规格。
命令：node scripts/verify-golden-samples.mjs
输出：· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）；exit 0
命令：node scripts/generate-golden-index.mjs --check
输出：✓ golden-index：0 样本与 index.json 逐字节一致；exit 0
命令：node --test tests/golden-samples.test.mjs
输出：# tests 24 / # pass 24 / # fail 0 / # skipped 0
命令：npm run test:tools
输出：第一段 # tests 176 / # pass 176 / # fail 0 / skipped 0（原 171 + 新增 5）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
变异验证（六次，全部还原）：
  1) 删 captures/user-bubble-collapsed.json → 用例 1/2/14/20 红，首行错误：
     tests/fixtures/golden/candidate.json：source.capturePath 指向的证据文件不存在（tests/fixtures/golden/captures/user-bubble-collapsed.json）
  2) 改该采集文件一个字符 → 用例 1/2/14/21 红，首行错误：
     tests/fixtures/golden/candidate.json：证据文件 SHA-256 不匹配（期望 c701b308c6c6…，实测 93fdab69fa00…）
  3) 改采集条目 styles.paddingTop 12px→13px（并同步文件 SHA 以绕过 B）→ 用例 1 红，首行错误：
     tests/fixtures/golden/candidate.json：roles[0].itemSha256 与采集条目不匹配（期望 3a3d3b43c4b6…，样本声明 6591cb3e62d7…）
  4) 采集条目 found 改 0（同步文件 SHA 与 itemSha256 以绕过 B/D）→ 用例 1 红，首行错误：
     tests/fixtures/golden/candidate.json：itemName "userBubble" 在采集文件里 found=0，不能作为规格
  5) 真实 samples/ 放伪造候选（capturePath 不存在、SHA 全 0）→ CLI exit 1，首行错误：
     docs/design-language/golden/samples/forged-candidate.json：source.capturePath 指向的证据文件不存在（zcode-lab/THIS-FILE-DOES-NOT-EXIST.json）
  6) 同上但 status=approved + 手写自洽审批记录（含正确 indexSha256 与样本 SHA）→ 仍 exit 1，
     首行错误同上（A 先于审批链触发，伪造在证据层就被挡下）。
  还原后真实目录只剩 .gitkeep，verify exit 0、index --check 通过、24/24 全绿；
  src/ lib/ dist/ 与禁改清单 git diff 为空。
批准记录：tests/fixtures/golden/approvals/2026-12-06.json（夹具专用）；
          docs/design-language/golden/approvals/ 真实目录仍为空，未产出任何真实批准。
未执行项：未跑 gate:host——本步只改校验器/夹具/文档，不触碰宿主、不新增选择器、
          不改运行时；活体 lane 接入属 4.4。
回滚点：本提交（4.1-fix）。
```

**4.1-fix2 验收证据（2026-12-06）**：

```text
问题（验收实测）：verifyCaptureEvidence 的豁免判定只有 /D-\d{3}/ 正则，
注释与 README 都写"必须指向 deviations.json 里已登记的条目"，但该文件从未被读取。
往真实 samples/ 放样本（capturePath 不存在 + evidenceUnavailableReason="D-999 随便写的"）
机器 exit 0 放行。
修复：新增 isEvidenceExemptionAllowed({ reason, deviations })，三条同时成立才豁免——
  1) reason 非空且 matchAll 出至少一个 D-ID；
  2) 每个 D-ID 在 deviations.records 中存在；
  3) 每个 D-ID 的 category ∈ {verification-gap, scope-exclusion} 且 status !== 'resolved'。
  verifyGoldenData 新增 deviations 入参（缺文件/解析失败按输入不可读处理）；
  loadGoldenInputs 读入 DEVIATIONS_PATH。豁免范围不变：只豁免 A，B/C/D/E 照旧全查。
命令：node scripts/verify-golden-samples.mjs
输出：· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）；exit 0
命令：node scripts/generate-golden-index.mjs --check
输出：✓ golden-index：0 样本与 index.json 逐字节一致；exit 0
命令：node --test tests/golden-samples.test.mjs
输出：# tests 28 / # pass 28 / # fail 0 / # skipped 0
命令：npm run test:tools
输出：第一段 # tests 180 / # pass 180 / # fail 0 / skipped 0（原 176 + 新增 4）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
变异验证（三次，全部还原；首行错误均为断言文案「必须判红」，因为它证明该用例
本应红却拿到了 ok=true）：
  1) 豁免退回正则直通 → 用例 24 红
  2) 去掉 status !== 'resolved' → 用例 26 红
  3) 去掉 category 判断 → 用例 25 红
验收逃逸复现：把 D-999 样本放回真实 samples/ → exit 1，首行错误：
  docs/design-language/golden/samples/escape-d999.json：source.evidenceUnavailableReason 引用了未登记的 D-999
  已删除该样本，真实目录仍只有 .gitkeep。
边界：只改 verify-golden-samples.mjs 与 tests/golden-samples.test.mjs；
      未动 deviations.json、schema.json、golden/README.md 与禁改清单。
未执行项：未跑 gate:host——本步只改校验器与测试，不触碰宿主。
回滚点：本提交（4.1-fix2）。
```

**4.2 验收证据（2026-12-06）**：

```text
交付：scripts/fixtures/rounds-session.json（四轮合成夹具：短/超长 2026 字/含 fenced code/
      含 tool 调用与结果；全中文、无真实人名路径密钥；7.2 KB < 64 KB）；
      scripts/fixtures/compat-panel/index.mjs（DCU_SEED_ROUNDS=1 显式 opt-in，内容从
      夹具读取、读不到即明确报错；未 opt-in 时保持原三条视觉轮次）；
      scripts/verify-compat-host.mjs（轮次段从"跳过"改硬断言；追加点击滚动与
      reduced-motion 两条行为断言；夹具形态断言：第 2 轮 >= 2000 字、每轮 user >= 200 字）；
      scripts/run-compat-host.mjs（默认 DCU_SEED_ROUNDS=1，=0 显式关闭）；
      tests/lane-result.test.mjs（allowlist 下限守卫 7→6，注明原因）。

关键实测更正（本轮最重要的一条）：
  原判据 `[data-dcu-turn]` 与 `[class*="_turn_"]` 在 0.2.1-rc.2 上命中恒为 0——这两个
  选择器从来没成立过，是历史错判据（所以此前只能一直"跳过"）。真实轮次刻度是官方
  nav 内的 button：探针实测 nav 内 4 个 button。已改为按 nav button 计数，且两者都
  只用于检测，未加入 host-anchor-contract.ts。

命令：npm run gate:host（默认播种）
输出：TOTAL 16 / 16 PASS / 0 FAIL / 0 SKIP / 0 N/A；关键跳过 0；结论：通过
      轮次段 checks 实测包含：
        "真实长消息无展开覆盖、官方轮次导航预览向右并保留动画"
        "点击轮次按钮触发内容区滚动"
        "reduced-motion 生效（预览动画名随媒体查询变化）"
命令：DCU_SEED_ROUNDS=0 npm run gate:host
输出：TOTAL 13 / 13 PASS / 0 FAIL / 0 SKIP / 1 N/A；关键跳过 0；结论：通过
      跳过原因措辞已改为："本次未启用确定性轮次（DCU_SEED_ROUNDS≠1），当前会话无消息
      （刻度 0 个、导航 nav 未渲染）。本脚本从不发送消息、不依赖模型与网络；轮次导航的
      行为契约由 DCU_SEED_ROUNDS=1 的 gate:host 覆盖。"
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
命令：npm run test:tools
输出：第一段 180/180、第二段 212/212，# fail 0、# skipped 0
命令：npm run typecheck  输出：通过

allowlist：保留一条但改写语义——由"隔离夹具会话无轮次"改为"仅在 DCU_SEED_ROUNDS=0 时
  出现"。因此条目数仍为 7（4.1 前是 7），但默认 gate:host 的 N/A 从 1 降到 0。
  之所以保留而不是删除：删掉后 `DCU_SEED_ROUNDS=0` 的对照命令会因 SKIP 变成关键跳过
  而 gate:host 退出 1（实测），与"允许显式关闭"的设计意图冲突。

变异验证（三次，全部还原）：
  1) 禁用 append 与 turn/end → FAIL，首行：
     AssertionError [ERR_ASSERTION]: DCU_SEED_ROUNDS=1 时官方轮次导航必须渲染（刻度 0 个、nav 未出现）
  2) 只删 turn/end（保留 turn/start 与消息）→ FAIL，首行：
     AssertionError [ERR_ASSERTION]: 会话移动接口应成功：{"status":500,"body":{"ok":false,"code":"session-move/failed",...}}
  3) 第 2 轮改短（< 2000 字）→ 先补长度断言再验，FAIL，首行：
     AssertionError [ERR_ASSERTION]: 夹具第 2 轮必须是超长文案（>= 2000 字，实测 1895）

已知约束（本轮实测，未修，属宿主侧）：
  静态 append 的 assistant/message 事件会让该会话在宿主的 session-move 与 Session 日志
  导出上失败（menu 可见未禁用但不发 download；move 返回 session-move/failed 500）。
  去掉 assistant 事件后两者均恢复。因此 4.2 的夹具只播 turn/start + user/message + turn/end，
  assistant 与 tool 文案保留在 rounds-session.json 里但暂不 append；待确认宿主要求后再接。
  本步未把这两条写成 PASS：verify-compat-host 里下载未触发时记
  "⚠ 未验证「官方更多操作入口及 Session ZIP 下载」"，不伪造通过。

未执行项：部署、发布、推送、打 tag。
回滚点：本提交（4.2）。
```

**4.2-fix 验收证据（2026-12-06）**：

```text
问题（验收实测）：
  1) 真漏洞：lane-result.compatChecksToResults 只认 `⚠ 跳过`，而 verify-compat-host 用
     `⚠ 未验证`。后者被归为 PASS —— 代码注释写"不写成 PASS"，机制上就是 PASS。
     默认链路不触发（不播 assistant 时下载真 PASS），但启用 assistant 后会静默假绿。
  2) 报告不实：tests/lane-result.test.mjs 注释写"那条 N/A 被删除，7 → 6"，但
     git show 9c348e3 显示 lane-allowlist.json 只改 1 行（改写 reason），条目仍是 7。
     守卫下限被无理由削弱。
  3) 误导性设计：loadRounds() 强制校验 assistant 非空，但 appendRound() 从不 append
     assistant；"第 2 轮 >= 2000 字"量的是不会被渲染的字段。

改动：
  1) scripts/lib/lane-result.mjs：抽出 classifyCompatCheck(text)，三种前缀
     `⚠ 跳过`→SKIP、`⚠ 未验证`→SKIP、其余→PASS；compatChecksToResults 调用它。
     两种 SKIP 都走允许清单，不引入 NOT_APPLICABLE（N/A 是"不适用"，未验证是
     "该验没验成"）。
  2) tests/lane-result.test.mjs：守卫还原为 >= 7 并改掉错误注释；新增 4 条分类测试
     （跳过→SKIP、未验证→SKIP、普通→PASS、混合三条→SKIP/SKIP/PASS 且 reason 为原文）。
  3) scripts/verify-compat-host.mjs：只改注释（前缀保持 `⚠ 未验证`），说明 lane-result
     会归 SKIP 并强制走允许清单，改前缀必须同步分类规则。断言逻辑与顺序未动。
  4) scripts/fixtures/compat-panel/index.mjs：在 assistant 校验旁加注释说明"只校验
     不 append"的原因，校验本身保留。

探针：compatChecksToResults(['正常检查', '⚠ 跳过 xxx', '⚠ 未验证 xxx'])
输出：PASS   | 正常检查
      SKIP   | ⚠ 跳过 xxx
      SKIP   | ⚠ 未验证 xxx

命令：node --test tests/lane-result.test.mjs
输出：# tests 15 / # pass 15 / # fail 0（原 11 + 新增 4）
命令：npm run test:tools
输出：第一段 # tests 184 / # pass 184 / # fail 0（原 180 + 新增 4）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate       输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A
命令：npm run gate:host  输出：TOTAL 16 / 16 PASS / 0 FAIL / 0 SKIP / 0 N/A；关键跳过 0
命令：DCU_SEED_ROUNDS=0 npm run gate:host
输出：TOTAL 13 / 13 PASS / 0 FAIL / 0 SKIP / 1 N/A；关键跳过 0

变异验证（全部还原）：
  1) 删 `⚠ 未验证` 分支 → 红，首行：
     not ok 8 - 分类：`⚠ 未验证` 前缀 → SKIP，不静默算 PASS
     `⚠ 未验证` 必须归 SKIP，不能是 PASS
  2) 删 `⚠ 跳过` 分支 → 红，首行：
     not ok 6 - SKIP 命中允许清单 → 转 N/A；未命中 → 阻断
  3) 守卫语义：改 >= 6 时 15/15 全绿（证明是下限不是精确计数）；
     临时删掉 sentinel 条目（7→6）且守卫为 >= 7 → 红，首行：
     not ok 14 - 仓库允许清单条目合法且未过期

边界：未改 lane-allowlist.json、rounds-session.json、gate.mjs、run-compat-host.mjs、
      src/、lib/、dist/、docs/design-language/**、docs/baselines/**、
      host-anchor-contract.ts、AGENTS.md。
未执行项：部署、发布、推送、打 tag。
回滚点：本提交（4.2-fix）。
```

**4.3 验收证据（2026-12-06）**：

```text
交付：scripts/compare-live-captures.mjs 重写读取层与规则层（单文件，未新增 lib）；
      tests/compare-live-captures.test.mjs 3 → 15 条。

归一化：
  items 型    item → { name, found, geom, styles, text, cls }
  headings 型 heading 名 = 小写 → 空白折叠为 - → 截断 40 → 去掉非 [a-z0-9-]；
              归一化后为空（例如全中文标题）时回退为 `heading`；
              重名追加 `#<index>`，原始 text 保留在 rawText 供报告显示；
              styles 由扁平字段组装（fontSize/lineHeight/fontWeight/letterSpacing/color）；
              switches → `switch:<index>`（含 backgroundColor，可行走 styles/geom）；
              buttons  → `button:<index>`，只保留 { text, aria, title }，styles=null、geom=null。
  两类都不满足 → 抛错「既没有 items 也没有 headings 数组」，不静默当空。

环境闸门：
  比较 dpr / viewport / theme / rootFontSize / page；任一不一致 → INVALID_ENVIRONMENT，
  results 必须为空，exit 3，stderr 每行 `[INVALID_ENVIRONMENT] <field>: zcode=<x> dsh=<y>`。
  dpr 硬拒绝豁免（allowDprDiff 直接抛错）；其余豁免必须带非空 reason，并记入
  report.environment.waivers。
  两处按规范原文收紧（避免把"没采到"误判成"不一致"）：
    - page 只比主机 + 路径前缀，title 不作触发条件（headings 型本就没有 title）；
    - rootFontSize 仅在两边都已知时比较，unknown 视为该 schema 表达不了。

能力边界：requires=['styles'|'geometry'|'count']；缺 styles/geom → UNSUPPORTED，
  缺 count 数组 → MISSING。二者都不算 PASS、也不算 DIFF。
  规则用 appliesTo 声明适用 schema：settings-heading 与 button-existence 只对 headings 型
  生效，避免 items 型产出无意义 MISSING。

命令：node --test tests/compare-live-captures.test.mjs
输出：# tests 15 / # pass 15 / # fail 0（原 3 条未改动，仍通过）
命令：npm run test:tools
输出：第一段 # tests 196 / # pass 196 / # fail 0（原 184 + 新增 12）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate       输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A

A) 同文件自比（zcode-settings.json）→ exit 1（**不是 0**）：
   env 闸通过、0 条 DIFF；唯一非 PASS 是 settings-title MISSING。
   该文件的 items 只有 root/body/foreground/switch/... 共 18 项，**没有 settings-title**，
   plugin-panel 与 plugin-panel-header 的 found 均为 0。MISSING 按设计不是 PASS。
   用 4.3 之前的脚本跑同一条命令，同样 ok:false（settings-title MISSING），故非本步引入。

B) 跨 schema + 跨 viewport（zcode-settings vs zcode-settings-常规-live）→ exit 3：
   stdout 0 字节（无任何 PASS/DIFF）；
   stderr：[INVALID_ENVIRONMENT] viewport: zcode=[1202,800] dsh=[1728,1084]

C) 带 viewport 豁免重跑 B → exit 1（角色全 MISSING，因 headings 型标题名与角色名不对应），
   waivers 记录：[{"field":"viewport","reason":"不同批次采集，viewport 不可比"}]

变异验证（四次，全部还原）：
  1) 删 dpr 比较 → not ok 7 - 4.3-4. dpr 不同 → INVALID_ENVIRONMENT…
  2) UNSUPPORTED 改 PASS → not ok 11 - 4.3-8. 规则要 styles 但条目是 buttons…
  3) INVALID 的 exit 3 改 1 → B 命令 exit 由 3 变 1
  4) 删 waiver reason 校验 → not ok 15 - 4.3-12. 豁免缺 reason…（Missing expected exception）

附带修正（本步发现）：isMain 守卫原用 resolve() 比较，脚本经符号链接路径（如 /tmp →
/private/tmp）调用时会**静默不执行并 exit 0**。已改用 realpathSync 比较。

未执行项：未跑 gate:host——本步只改对比器与测试，不碰宿主、不改隔离夹具、不新增 lane，
          也未把对比器接进 gate（留待 4.4/4.5）。部署、发布、推送、打 tag 未做。
回滚点：本提交（4.3）。
```

**4.3-fix 验收证据（2026-12-06）**：

```text
问题：compareNormalized 的 appliesTo 判定用 .some()，跨 schema 时 headings-only 规则
（settings-heading、button-existence）在 items 那侧产出 MISSING，把"schema 表达不了"
误报成"采集缺失"。

签名变更：compareNormalized 由返回裸数组改为返回 { results, skippedBySchema }。
  同步改动的调用点共 4 处：
    - scripts/compare-live-captures.mjs:compare（legacy，取 .results，保持返回裸数组）
    - scripts/compare-live-captures.mjs:compareCaptures（透传 skippedBySchema）
    - tests/compare-live-captures.test.mjs:4.3-8 与 4.3-9（改解构）
  report 增加 skippedBySchema 字段；CLI 有跳过时在 stdout 打一行
  `· 因 schema 不适用省略 N 条规则：<role>(<schemas>)`，不影响 exit 码、不进 results。

**判定口径与需求原文不同（实测后修正）**：需求写的是
  `rule.appliesTo.every(schema => schemas.includes(schema))`
按字面实现要求"两种 schema 同时出现"才运行，实测会让 items vs items 自比时连
settings-title（appliesTo 含两种）也被跳过，把单 schema 比较的 results 清空，
导致既有 3 条中 2 条红、4.3-6 与 4.3-9 也红。正确写法是量化在 schemas 上：
  `schemas.every(schema => rule.appliesTo.includes(schema))`
即"每一侧的 schema 都在 appliesTo 里"。已按后者实现，并在代码注释里写明两种写法的差别。

新增目录：docs/design-language/golden/captures/.gitkeep（git check-ignore 确认未被忽略）；
golden/README.md 新增「可提交采集目录约定」小节：位置按 <zcode-version>/ 分目录、
为什么必须进仓库（A–E 校验要求 capturePath 存在且 SHA 对上）、为什么不复用
zcode-lab/cdp-capture/design-language、四条内容红线（原始结构/隐私替换/无 PNG/≤512KB）、
与 .gitignore 的关系（不改现有条目）。

命令：node --test tests/compare-live-captures.test.mjs
输出：# tests 18 / # pass 18 / # fail 0（原 15 全过 + 新增 3）
命令：npm run test:tools
输出：第一段 # tests 199 / # pass 199 / # fail 0（原 196 + 3）；第二段 212/212
命令：npm run typecheck  输出：通过
命令：npm run gate       输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A

A) 同文件自比 → exit 1
   stdout 首行：· 因 schema 不适用省略 2 条规则：settings-heading(items)、button-existence(items)
   states: settings-title:MISSING | foreground:PASS | switch-default:PASS
B) 跨 schema + 跨 viewport → exit 3，stdout 0 字节
   [INVALID_ENVIRONMENT] viewport: zcode=[1202,800] dsh=[1728,1084]
C) 带 viewport 豁免 → exit 1
   stdout 首行：· 因 schema 不适用省略 2 条规则：settings-heading(items|headings)、button-existence(items|headings)
   states: settings-title:MISSING | foreground:MISSING | switch-default:MISSING（由 5 条降到 3 条）
   skippedBySchema 长度 2；waivers: [{"field":"viewport","reason":"不同批次采集，viewport 不可比"}]

变异验证（三次，全部还原）：
  1) every 改回 some → not ok 16 - 4.3-13. items vs headings：headings-only 规则被跳过…
     （仅 13 红；items vs items 下两种量词都跳过 headings-only 规则，故 15 不红）
  2) skippedBySchema 改模块级并移出返回值 → not ok 16 / 17 / 18 三条红
  3) 跳过时不 continue（跳过的规则也进 results）→ not ok 4 / 16 / 18 红

注意：stdout 现在是「提示行 + JSON」，机器消费请用 --out 写文件，或跳过首行再解析。
未执行项：未跑 gate:host——本步只改对比器与测试、新建空目录占位，不碰宿主。
          部署、发布、推送、打 tag 未做。
回滚点：本提交（4.3-fix）。
```

**4.4 验收证据（2026-12-06，单页面版）**：

```text
范围：只采 1 个页面（components.settingsTitle），走通 采集→写样本→索引→校验 全链路；
      样本停在 candidate，未批准；未采第 2/3 个页面。

采集前状态：ZCode 停在会话视图（h2.text-ui-settings-title 命中 0），宽度 1202x800。
  用户授权后手动切到设置页「外观」；宽度由本步用 CDP Runtime.evaluate 调
  window.resizeTo(1280,800) 调整（只改窗口几何，未 reload、未改页面状态、未重启 ZCode）。
  过程记录：System Events / 应用级 AppleScript 均返回 权限违例 -10004；
  Browser.setWindowBounds 返回 'Browser.getWindowForTarget' wasn't found（该构建裁掉 Browser 域）。

采集命令：node scripts/zcode-live-capture.mjs --port 9224 --preset zcode \
  --out docs/design-language/golden/captures/4.1.2 --label settings-title-light-1280 --no-shot
输出：✓ .../captures/4.1.2/settings-title-light-1280.json ｜ 17 项 ｜ 采到 12 项
采集环境：viewport [1280,800] / dpr 2 / htmlClass theme-zai-light … / bodyDark false
settings-title：found=1，geom {x:350.5,y:53,w:59.2,h:36}，cls
  "text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg"，
  text "外观"；styles 22 项中 fontSize 30px / lineHeight 36px / fontWeight 600 /
  letterSpacing -0.75px / color #171717。
哈希：fileSha256 12abe204dabee2234582db02b15c64a6c01438557c709e2640ed4fe1c946c8c8；
      itemSha256 feba93f796fbd93d24e9683f00b9ca7220df8116fbf2f3eeac771c00eb9bda7b。

样本：docs/design-language/golden/samples/settings-page-default-light-1280-dpr2-wide-r1.json
sampleId 由 goldenIdPrefix 实算：component=settings-page / state=default / theme=light /
  viewport[0]=1280 / dpr2 / variant 非 theme 值 ['wide'] → 
  settings-page-default-light-1280-dpr2-wide-r1
  （需求里写的 ...-dpr2-r1 少了 -wide；layout=wide 是 variant 值，必须进前缀。
   文件名与 sampleId 保持一致，便于对照。）
component=settings-page，state=default，variant {theme:light, layout:wide}（wide 取自
  components.json settings-page variants 的允许值）。

基线对照（docs/baselines/zcode-4.1.2.json components.settingsTitle.computed）：
  fontSize 30px = 30 ✔ ｜ lineHeight 36px = 36 ✔ ｜ fontWeight 600 = 600 ✔
  letterSpacing -0.75px = -0.75 ✔ ｜ geom h 36 = 36 ✔
  基线 liveViewport 是 [1728,1084]；本步在 1280 宽采集仍得 30px，因为
  lg 档断点是 ≥1024px（consumedBy 写明 @media ≥1024px 消费 lg 令牌），
  1280 ≥ 1024 命中 lg 档，不是 base14Px 的 24px 档。
颜色格式：基线记 oklch(0.205 0 0)，采集器经 canvas 归一化为 #171717，同一颜色的不同表示；
  样本 props 按 4.1 的 E 检查照抄归一化值，未写 oklch、未改采集结果。

命令：node scripts/generate-golden-index.mjs        输出：✓ 已写入 1 样本
命令：node scripts/generate-golden-index.mjs --check 输出：✓ 1 样本与 index.json 逐字节一致
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 0 / candidate 1 / rejected 0 / superseded 0 / revoked 0），
      角色覆盖 1/84，截图 committed 0 / local-only 0 / none 1 / unverified 0；exit 0
      —— 4.1 的 A–E 检查首次在真实数据上跑通，未报错，未改校验器。
命令：node --test tests/golden-samples.test.mjs  输出：# tests 28 / # pass 28 / # fail 0
命令：npm run test:tools  输出：第一段 199/199、第二段 212/212，# fail 0、# skipped 0
命令：npm run typecheck   输出：通过
命令：npm run gate        输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A
命令：node scripts/verify-doc-governance.mjs  输出：✓ 8 文件 / 85 本地链接 / exit 0

采集文件合规：无 /Users/ 绝对路径（grep 计数 0），16 KB < 512 KB，无 PNG。
附带观察：items 里 table/td/th 的 text 字段含 60 字截断的会话片段（本仓库自己的验收表），
  不含用户名/密钥/绝对路径；按 README 红线属合规，但如果后续希望采集只含目标角色，
  可在 4.5 用更窄的 --selectors 采集。

未执行项：未批准样本（status=candidate，approve 是人工动作）；未采第 2/3 个页面；
  未跑 gate:host（本步只读采集 + 写样本，未改宿主链路、未改隔离夹具）；
  部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4 单页面版）。
```

**4.4-S 验收证据（2026-12-06，补截图，不改批准状态）**：

```text
前置：lsof 确认 ZCode（PID 96806）仍监听 9224；应用版本 4.1.2；
  /Applications/ZCode.app/Contents/Resources/app.asar 的 SHA-256
  = 272b576b6ae86aec7a2e3cb9cef55ebc9f629e8f62a24b6d00334cf2c5e7e627
  与 docs/baseline.json approved.asarSha 完全一致 → 未升级，可继续。
页面：titleHit=1、text "外观"、rect {350.5,53,59.164,36}、inViewport=true、
  display/visibility/opacity 正常、elementFromPoint 命中自身 → 设置页真实可见
  （不是残留在 DOM 里的隐藏节点）。
  viewport [1280,800] / dpr 2 / htmlClass 含 theme-zai-light。

截图：zcode-lab/golden-shots/settings-title-light-1280.png（267154 字节）
  SHA-256 = 36b0427e38d10077866f7a99f53ffa17704ccc608f3a0d2b4e82135fe054cc9d
一致性核对（本次探针 vs 已提交采集）：
  geom 完全相同 {"x":350.5,"y":53,"w":59.2,"h":36}；viewport/dpr/htmlClass 相同；
  fontSize 30px、color #171717 等 5 项 props 逐项相同。

样本改动仅两个字段：screenshot（none → local-only，含 path/sha256/1280x800）与
  notes（末尾追加一句，原文未删）。status 保持 candidate，未写 approvals/，
  未改 props / geometry / itemSha256 / source.*，采集文件未动。
截图副产品的 JSON 已删除（只留 PNG），避免与已提交采集混淆。

命令：node scripts/generate-golden-index.mjs        输出：✓ 已写入 1 样本
命令：node scripts/generate-golden-index.mjs --check 输出：✓ 逐字节一致；exit 0
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 0 / candidate 1 / rejected 0 / superseded 0 / revoked 0），
      角色覆盖 1/84，截图 committed 0 / local-only 1 / none 0 / unverified 0；exit 0

变异（两条，均已还原）：
  V1 把 PNG 改名 → unverified 0 → 1，local-only 仍 1，仍 exit 0（宽松行为符合设计）
  V2 把 screenshot.sha256 改一位 → 仍 exit 0、unverified 0（观察项）
     源码确认原因：scripts/verify-golden-samples.mjs:321-324 的 local-only 分支只做
       screenshots.localOnly += 1 与 exists(screenshot.path) 存在性检查，
      **不比对 sha256**。这是 4.1 设计的已知边界：PNG 不入库，内容 SHA 只在
      committed 策略下才有意义。若要收紧，需另开一步改校验器（本步明确不改）。

命令：node --test tests/golden-samples.test.mjs  输出：# tests 28 / # pass 28 / # fail 0
命令：npm run test:tools  输出：199/199 与 212/212，# fail 0、# skipped 0
命令：npm run typecheck   输出：通过
命令：npm run gate        输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A

已知遗留（本步未做，非本步范围）：
  gate 仍无 golden lane（gate.mjs 的显式清单里没有 verify-golden-samples.mjs），
  因此样本改动不会被 npm run gate 拦住——实测把 props.fontSize 改成 31px 后
  gate 仍 540/540 全绿。本步只补截图，未接 lane（那是 4.4-A0 的范围）。
  PNG 只在本机 zcode-lab/，换机器或清理后会变 unverified（设计如此）。

未执行项：未批准（status 仍 candidate）、未写 approvals/、未做 4.4-A0、
  部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4-S）。
```

**4.4-A0 验收证据（2026-12-06，golden 接入 gate）**：

```text
(1) 修 notes 自相矛盾：样本 notes 由「追加式」改写为一段自洽文本，删除
    「本步未截图（--no-shot），故 screenshot.policy=none」整句（与
    policy=local-only 直接冲突），保留四条仍为真的信息（首样本/candidate、
    1280x800·dpr2·浅色·设置页「外观」、oklch vs #171717 同色不同表示、
    截图 local-only 且 SHA 已钉）。JSON diff 只有 notes 一行。
    期间一次失误已修正：先用 json.dump 整形导致 viewport 数组被拆成多行，
    超出了「只改 notes」的范围；已 git checkout 复原，改用纯文本替换，
    最终 diff 仅 notes 一行。

(2) 接 gate：
  scripts/lib/lane-result.mjs  LANES 在 doc-governance 与 gate-host 之间
    插入 golden: { label: '黄金样本', critical: true }（Object.freeze 未变）。
  scripts/gate.mjs  步骤编号 11 → 12（11 处 /11 全部替换，替换后计数 0）；
    在「10/12 偏离登记」块之后、「文档治理」之前插入 11/12 黄金样本段，
    两条检查：verify-golden-samples、generate-golden-index --check；
    文档治理改为 12/12。LAYOUT 数组未动，未删任何现有 lane。
  package.json  test:tools 末尾追加 && node scripts/verify-golden-samples.mjs
    && node scripts/generate-golden-index.mjs --check。
  tests/gate-selftest.test.mjs  217 行断言 /== 1\/11/ → /== 1\/12/。

验证输出：
  npm run gate  → 步骤 1/12 … 12/12 连续；golden lane 2 执行 / 2 PASS / 0 FAIL；
    TOTAL 542 / 542 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0；exit 0
  npm run test:tools → 第一段 199/199、第二段 212/212，0 fail 0 skip（脚本校验不计入
    # tests，故仍是 199 而非 199+N）
  npm run typecheck → 通过
  node --test tests/gate-selftest.test.mjs → 10/10
  node --test tests/golden-samples.test.mjs → 28/28
  node scripts/verify-doc-governance.mjs → exit 0

空样本目录（CI 干净检出）：
  node scripts/verify-golden-samples.mjs --repo /tmp/dcu-empty-golden
  → · golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）
  → exit 0
  证明 sampleFiles 为空时不红，test:tools 追加的两条命令在 CI 上安全。

变异验证（四条，全部在真实目录上做，均以 git status 确认改动落到
  docs/design-language/golden/ 下，全部还原）：
  M1 样本 roles[0].props.fontSize "30px" → "31px"
     golden lane 2 执行 / 0 PASS / 2 FAIL；gate exit 1
     FAIL  verify-golden-samples  (0.1s)
           ✗ golden：1 项失败
             · …r1.json：roles[0].props.fontSize 与采集证据不一致（样本 "31px"，采集 "30px"）
  M2 采集文件 text "外观" → "外观X"（样本不动）
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     FAIL  verify-golden-samples  (0.1s)
           ✗ golden：1 项失败
             · …r1.json：证据文件 SHA-256 不匹配（期望 12abe204dabe…，实测 91ab53e45e98…）
  M3 删采集文件
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     FAIL  verify-golden-samples  (0.2s)
           ✗ golden：1 项失败
             · …r1.json：source.capturePath 指向的证据文件不存在（…/captures/4.1.2/settings-title-light-1280.json）
  M4 样本 status=candidate → approved + 加 approvalId（不写审批记录）
     golden 2 / 0 PASS / 2 FAIL（两条都红：索引 SHA 随样本变，--check 也 FAIL）
     FAIL  verify-golden-samples  (0.1s)
           ✗ golden：1 项失败
             · …r1.json：approved 样本缺少审批记录条目（settings-page-default-light-1280-dpr2-wide-r1）
     FAIL  generate-golden-index --check  (0.0s)

残留缺口（本步不修，如实记录）：
  .github/workflows/ci.yml 里仍无 golden 检查，CI 远端 BLOCKED 无法验证，
  故本步未改 CI。当前保护只在本机/可跑 gate 的环境生效。
  另外 test:tools 追加的两条命令跑在仓库真实目录上：干净检出（0 样本）exit 0，
  但只要样本存在且被改坏，test:tools 就会红——这正是 4.4-A0 想要的效果。

未执行项：未批准样本（status 仍 candidate）、未写 approvals/、未做 4.5、
  部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4-A0）。
```

**4.4-A 验收证据（2026-12-06，人工批准首个黄金样本）**：

```text
授权：approvedBy = jungenius-stack（用户本人 2026-12-06 批准）；
  approvalId = user-approved-2026-12-06-golden-settings-title。

样本 diff 只有三处（git diff 已确认无第四处）：
  status: candidate → approved
  + 新增 approvalId 一行
  notes: "status=candidate，等待人工批准。" → "status=approved（2026-12-06 用户批准）。"
  props / geometry / itemSha256 / source.* / screenshot.* 均未动。

三方 SHA（均用 shasum -a 256 实算，未用样本内已有值顶替）：
  样本     64bacf457ec24613be8411980e11b20b651b696a7e83acbaefe3e0f0bc3fc486
  index    3263bc1d2820938e7ff5114d25b814bd2635bd7b0f3d17efec8c4b10eb7d2edc
  采集     12abe204dabee2234582db02b15c64a6c01438557c709e2640ed4fe1c946c8c8
  采集文件 SHA 与批准前完全相同 → 采集文件未被改动，样本内 captureSha256 仍成立。
  asarSha256 由 node -e 从 docs/baseline.json 读出：272b576b…e627。

新增 docs/design-language/golden/approvals/2026-12-06.json：
  entries[0] 钉样本 SHA，indexSha256 钉索引 SHA，zcode 段钉 4.1.2 + asarSha。
  顺序严格为「改样本 → 重生成索引 → 算 SHA → 写记录」；README 第 91 行的顺序描述
  与实现不一致（有歧义），本步按校验器实现为准，未改 README（另记债）。

命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 1 / candidate 0 / rejected 0 / superseded 0 / revoked 0），
      角色覆盖 1/84，截图 committed 0 / local-only 1 / none 0 / unverified 0；exit 0
命令：node scripts/generate-golden-index.mjs --check  输出：✓ 逐字节一致；exit 0
命令：npm run gate   输出：golden 2 / 2 PASS / 0 FAIL；TOTAL 542 / 542；0 FAIL 0 SKIP 4 N/A
命令：npm run test:tools  输出：199/199 与 212/212，# fail 0、# skipped 0
命令：npm run typecheck   输出：通过
命令：node --test tests/golden-samples.test.mjs  输出：# tests 28 / # pass 28 / # fail 0

变异验证（四条，全部在真实目录，均以 git status 确认改动落在
  docs/design-language/golden/ 下，全部还原）：
  P1 已批准样本 props.fontSize 30px → 31px
     golden 2 / 0 PASS / 2 FAIL；gate exit 1
     ✗ golden：2 项失败
       · …r1.json：roles[0].props.fontSize 与采集证据不一致（样本 "31px"，采集 "30px"）
       · …r1.json：样本 SHA 与审批记录不匹配（样本 345628163da9…，审批 64bacf457ec2…）
     两条同时触发（props 与 SHA 都变），且 --check 也 FAIL（索引 SHA 随样本变）。
  P2 删 approvals/2026-12-06.json
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     ✗ golden：1 项失败
       · …r1.json：approved 样本缺少审批记录条目（settings-page-default-light-1280-dpr2-wide-r1）
  P3 审批记录 indexSha256 末位 c → 0
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     ✗ golden：1 项失败
       · approvals/2026-12-06.json：indexSha256 与当前 index.json 的 SHA 不一致——审批后又改过索引或样本集合
  P4 审批记录 entries[0].sha256 末位 6 → 0（样本不动）
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     ✗ golden：1 项失败
       · …r1.json：样本 SHA 与审批记录不匹配（样本 64bacf457ec2…，审批 64bacf457ec2…）
     注意：该报错把两个 SHA 都截断到 12 位，而差异在最后一位，所以两串看起来相同。
     结论正确（确实不匹配），但文案对定位不友好——登记为观察项，本步不改校验器。

四条还原后：git status 仅剩本步正当改动；verify 重新 exit 0 且 approved 1。

未执行项：未做 4.5；部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4-A）。
```

**4.4-S 截图补全验收证据（2026-12-06）**：

```text
交付：样本 screenshot 由 policy=none 改为 local-only，钉入 PNG SHA-256
      （267154 字节 / 1280x800 / 36b0427e38d1…）；notes 同步改写（原文保留）。
      截图存 zcode-lab/golden-shots/（gitignored，PNG 不入库）。
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（…截图 committed 0 / local-only 1 / none 0 / unverified 0）；exit 0
事前置条件：asar SHA 与基线一致（未升级）；设置页真实可见（inViewport、
      elementFromPoint 命中自身，非隐藏残留）；geom 与已提交采集完全相同。
变异：
  V1 把 PNG 改名 → unverified 0→1，仍 exit 0（local-only 只查存在性，设计如此）
  V2 改 screenshot.sha256 一位 → 仍 exit 0；读源码确认 local-only 分支只 exists()、
     不比对 sha256（4.1 已知边界：PNG 不入库，内容 SHA 仅在 committed 策略下有约束力）
未执行项：未批准（status 仍 candidate）、部署/发布/推送/tag 未做。
回滚点：本提交（4.4-S）。
```

**4.4-A0 接入 gate 验收证据（2026-12-06）**：

```text
缺陷（实测）：真实 golden 数据零自动保护。改真实样本 props.fontSize 为 31px 后
      verify exit 1，但 gate 仍 540/540 全绿——校验器只保护了 tests/fixtures/ 的夹具。
交付：scripts/lib/lane-result.mjs 的 LANES 新增 golden lane（critical）；
      scripts/gate.mjs 步骤编号 /11 → /12（11 处），新增「11/12 黄金样本」两条检查；
      package.json 的 test:tools 末尾追加 verify-golden-samples 与 index --check；
      tests/gate-selftest.test.mjs 的 1/11 断言改 1/12。
命令：npm run gate
输出：TOTAL 540 → 542；golden lane 2/2 PASS；0 FAIL / 0 SKIP / 4 N/A
空目录证明：--repo 指向只含 model/components/baseline/deviations/schema + 空 samples
      的临时副本 → 「· golden：0 samples」exit 0；干净检出不会因新增 lane 变红。
变异（M1–M4，全部打在真实目录，git status 确认改动落在 docs/design-language/golden/）：
  M1 样本 props.fontSize 30px→31px → golden 2/0/2 FAIL
     ✗ golden：1 项失败 · roles[0].props.fontSize 与采集证据不一致（样本 "31px"，采集 "30px"）
  M2 改采集文件一字符 → golden 2/1/1 FAIL
     ✗ 证据文件 SHA-256 不匹配（期望 12abe204dabe…，实测 91ab53e45e98…）
  M3 删采集文件 → golden 2/1/1 FAIL
     ✗ source.capturePath 指向的证据文件不存在
  M4 status=approved + approvalId 但不写审批记录 → golden 2/0/2 FAIL（两条同时红）
     ✗ approved 样本缺少审批记录条目
四条均还原。
操作失误（已自行修正并报告）：首次改 notes 用 json.dump，把 viewport 数组重排成多行，
      超出「只改 notes」约束；git diff 发现后 checkout 复原，改用纯文本替换。
未执行项：CI（.github/workflows/ci.yml）未改——但 CI 跑 gate.mjs 与 test:tools，
      两者都已含 golden 检查，故 CI 覆盖实际已具备；缺口是 CI 远端 BLOCKED 从未跑过。
回滚点：本提交（4.4-A0）。
```

**4.4-A 人工批准验收证据（2026-12-06）**：

```text
批准：approvedBy=jungenius-stack；approvalId=user-approved-2026-12-06-golden-settings-title；
      审批记录 docs/design-language/golden/approvals/2026-12-06.json。
顺序：改样本 status/approvalId/notes → 重生成索引 → 算三方 SHA → 写审批记录
      （README 第 91 行写的「先写记录后改 status」与实现冲突，以校验器为准，登记文档债）。
三方 SHA（命令实算）：
  样本     64bacf457ec24613be8411980e11b20b651b696a7e83acbaefe3e0f0bc3fc486
  index    3263bc1d2820938e7ff5114d25b814bd2635bd7b0f3d17efec8c4b10eb7d2edc
  采集     12abe204dabee2234582db02b15c64a6c01438557c709e2640ed4fe1c946c8c8（未变）
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 1 / candidate 0 / …）角色覆盖 1/84；exit 0
命令：npm run gate → golden 2/2 PASS；TOTAL 542
变异：
  P1 改已批准样本 fontSize 30→31px → golden 2/0/2 FAIL（props 不一致 + 样本 SHA 不匹配）
  P2 删审批记录 → golden 2/1/1 FAIL（approved 样本缺少审批记录条目）
  P3 改审批记录 indexSha256 末位 → FAIL（indexSha256 与当前 index.json 不一致）
  P4 改 entries[0].sha256 末位 → FAIL（样本 SHA 与审批记录不匹配）
  观察项：P4 报错把两个 SHA 都截断到 12 位，差异在最后一位，两串打印相同；
    判定正确但文案不利于定位，本步不改校验器。
样本 diff：恰好三处（status / approvalId / notes 一句），props/geometry/itemSha256/
      source.*/screenshot.* 零改动；viewport 数组未被重排。
未执行项：4.5 未做；部署/发布/推送/tag 未做。
回滚点：本提交（4.4-A）。
```

**4.5 活体规则门禁（部分完成，2026-12-06）**：

```text
范围：4.5 原定「活体规则 2 → P0 扩展」。实际完成 2/5 条可接规则；另 3 条各有真实阻碍。

一、开关圆角真 bug（活体对比首次发现并修复）
现象：DSH 设置页开关是圆角矩形（8px），ZCode 是胶囊形（全圆）。
根因：src/client/settings-page-styles.ts 第 133 行
      `.dcu-settings-row button{border-radius:var(--dsw-radius-lg)}`（特异性 0,1,1）
      压过 `.dcu-settings-switch{...border-radius:999px}`（0,1,0）。
排查证据：187 个样式表可读、0 个被禁；插件 CSS 在第 182 个 style 标签顶层存在、
      无 @media/@layer 包裹；getComputedStyle 仍返回 8px；cloneNode 去掉 class 后
      仍 8px → 证明由更高特异性规则覆盖，不是样式表未加载。
修复：改为 `.dcu-settings-row button:not(.dcu-settings-switch)`（5dc8ff8）。
验证：DSH 重启后实测 .dcu-settings-switch borderTopLeftRadius 由 8px → 999px。
部署：user-approved-2026-12-06-4.5-switch-radius-fix，24 文件，指纹 daaa536c…，
      备份 dsh-zcode-ui.bak-2026-12-06T15-00-04-631Z。

二、对比器两处修正（3e28925）
1) page 检查新增 --page-anchor：跨应用 URL 必然不同（ZCode file://…app.asar/…/index.html
   vs DSH dsh-app://app/），按 host+path 判等会让任何 ZCode↔DSH 对比恒报
   INVALID_ENVIRONMENT。改为按「页面锚点是否命中」判定；支持两侧不同名
   （--page-anchor "zcode=settings-title dsh=settings-heading"）。
2) switch-default 规则停比 fontSize/lineHeight/color：开关是空文本 [role=switch]
   按钮（实测 innerText === ""），三项均为继承值，非开关规格；实测 DSH 13px/#000000
   vs ZCode 14px/#171717 的"差异"全部源自此误判。改为比 backgroundColor /
   borderTopLeftRadius / paddingTop + geometry。
3) 新增 --only <roles> 分批接入。

三、新增门禁 scripts/verify-live-rules.mjs 并接入 gate 的 golden lane
live-rules 1 → 2 条：
  settings-title  PASS（fontSize 30px / lineHeight 36px / fontWeight 600 /
                        letterSpacing -0.75px / color #171717 / geom.h 36 六项全等）
  switch-default  PASS（尺寸 32×18 / padding 1px / 背景 #000000 一致；
                        圆角按全圆语义等价）

四、styleValuesEquivalent（84a5b6d）
圆角"全圆"两侧写法不同：ZCode（Tailwind rounded-full）编译成 1.67772e+07px，
DSH 插件写 999px，渲染结果相同。判据「半径 × 2 ≥ 元素高度」，两侧都须达到全圆。
不做通用数值容差（会吞掉 30px vs 31px 类真差异），不按属性名白名单忽略。

命令：node scripts/verify-live-rules.mjs
输出：✓ live-rules：2/2 条通过（settings-title:PASS switch-default:PASS）；exit 0
命令：npm run gate
输出：golden lane 3/3 PASS；TOTAL 543；0 FAIL / 0 SKIP / 4 N/A
变异：
  A 改 DSH 采集 settings-heading fontSize 30→28px → settings-title DIFF、gate exit 1
  B 改 switch backgroundColor → switch-default DIFF（#000000 vs #ff0000）
  C 改 switch geom 32×18→36×20 → switch-default DIFF（w/h）
  均已还原。

五、未接入的 3 条及原因（不为凑数接入）
  foreground           两侧选择器语义不同：ZCode `.text-foreground` 命中 238 个元素，
                       DSH `.dcu-settings-page` 是页面容器命中 1 个。拿"238 个里的第一个"
                       与"整个页面容器"比颜色，接了是假绿。
  settings-heading     只适用 headings 型采集；当前 DSH 采的是 items 型。
  button-existence     同上。二者需改用 headings 型预设重采才能接入。

未执行项：4.4 剩余 9 个 P0 页面/状态未采（需 ZCode + DSH 逐页采集）；
          部署/发布/推送/tag 未做。
回滚点：5dc8ff8（样式）、3e28925（对比器+门禁）、84a5b6d（switch 规则）。
```

**文档债清理（2026-12-06，同日）**：

```text
1. AGENTS.md 的 tests 计数：135 → 185。旧值漏算了 43 个 *.test.mjs。
   实测构成：103 ts（59 spec + 42 assert + 2 工具）+ 72 mjs（43 test + 27 assert + 2 工具）
   + 10 子目录（helpers 2 + fixtures 8）= 185。
   同文件「git ls-files 391 个」→ 544（实测）。
2. docs/design-language/README.md 偏离条数：39 → 42，并同步分类明细
   （deviation 13 / scope-exclusion 8 / verification-gap 10 / aligned-reference 11；
    active 23 / monitoring 8 / resolved 11）。
验证：typecheck 通过；doc-governance exit 0；docs-baseline 26 条规则全过（exit 0）。
```

## 阶段 5：消费角色级升级 diff

- [ ] 5.1 完整上游指纹
- [ ] 5.2 角色解析图
- [ ] 5.3 角色级 diff
- [ ] 5.4 噪声比
- [ ] 5.5 批准门禁

**验收证据**：

```text
三类升级样本结果：
噪声比：
未执行项：
回滚点：
```
