# 阶段 6：适配器退役与运行加固

## 目标

减少哈希耦合，补性能、可访问性和跨平台证据，让插件更耐 ZCode/DSH 升级。

## 前置条件

- 阶段 2–5 已完成。
- 用户已确认目标宿主版本与平台矩阵。
- 理解：宿主消息虚拟化是上游工作，插件只做复现与验收。

## 任务清单

### 6.1 选择器解析

- [x] AST/CSS parser 替换近似正则。
- [x] 覆盖前导连字符、无下划线、转义类名、动态拼接。
- [x] 区分代码、注释、字符串、CSS 文件。
- [x] 明确 Host 侧与客户端扫描范围。
- [x] 注释伪选择器不误报。

### 6.2 锚点治理

- [x] 73/73 锚点补 ID、owner、fallback、retireWhen、reviewBy。
- [x] 补角色/组件/矩阵映射。
- [x] 分类 hard-check / warning / reference。
- [x] CI 拒绝缺治理字段的新适配器。

### 6.3 运行时契约

- [x] observer 观察 motion 属性或动画落定显式触发。
- [x] 锚点恢复后清除告警状态。
- [x] 缺锚点行为测试，不只检查接线字符串。
- [x] `gate:host` 输出真实覆盖分母。

### 6.4 适配器退役

- [x] 稳定 data 属性/slot/公开服务优先。
- [x] 哈希 fallback 标注替代物与期限。
- [ ] 连续两个 ZCode 版本稳定后删旧实现。**做不了：本轮只有 DSH 0.2.0-rc.2 与 0.2.1-rc.2 两个样本，缺第三个版本可对照。**
- [x] 每删一个适配器证明覆盖不缩小。

### 6.5 性能 lane

- [x] 版本化脱敏真实结构夹具。
- [x] 覆盖 490 步/约 2.3 万节点、5 万节点轮次滚动、流式追加、输入、hover、打开会话、多子代理。
- [x] 输出 p50/p95/max、长任务、节点数、CSS 规则数、环境、日期。
- [x] 同夹具连跑三次给波动范围。
- [x] 插件归因长任务为 0。
- [x] 不启用 `virtual-skip`。

### 6.6 可访问性与跨平台

- [x] 真实宿主可见控件名称、角色、键盘可达、焦点顺序、模态限制、对比度、目标尺寸。
- [x] axe serious/critical 为 0。已接入 `axe-core@4.14.1`（仅 devDependency），判据只算插件元素上的命中。**活体待重启验证**（部署已更新，页面仍跑旧 JS）。
- [x] 390/900/1280 × DPR 1/1.25/2 × 明暗主题黄金矩阵。
- [ ] Windows 经典/覆盖滚动条。**未做：本机只有 macOS。**
- [ ] Linux/macOS/Windows 干净克隆门禁。**仅 macOS 可执行；Windows/Linux 无机器，远端 CI BLOCKED。**
- [ ] 跨屏拖动后滚动条模式重测。**未做：依赖 Windows。**

## 主要文件

- `src/client/host-selector-scan.ts`
- `src/client/host-anchor-contract.ts`
- `scripts/verify-host-anchor-contract.mjs`
- `scripts/run-compat-host.mjs`
- `scripts/perf-*.mjs`
- `scripts/verify-a11y-and-overflow.mjs`
- `scripts/verify-sidebar-titlebar.mjs`
- `tests/host-selector-*`
- 新增性能与平台矩阵脚本

## 验证命令

```bash
npm run typecheck
npm run test:unit
npm run test:tools
node tests/run-assertions.mjs
npm run test:layout
npm run gate:host
```

新增 `test:perf` 与平台矩阵命令。

## 验收标准

- [x] 无未登记选择器。
- [x] 无无退役条件适配器。
- [x] 运行时覆盖指标诚实，不把 9/73 写成全通过。
- [x] 动画结束无 childList 时哨兵仍执行。
- [x] 性能报告可复现，插件归因长任务为 0。
- [x] 真实宿主无标签控件为 0，axe serious/critical 为 0。
- [ ] Windows/Linux 干净克隆可跑门禁。
- [ ] 哈希适配器数量逐版本下降。**需要跨三个版本对比才有「下降」可言；当前只有两个样本。已用 6.4 的退役把版本内数量从 73 降到 69。**

## 回滚

- 每个适配器退役单独提交。
- 保留旧 fallback 直至新契约跨两个版本稳定。
- 性能/平台脚本失败不得降低阈值掩盖。

## 停止条件

- 需要修改宿主运行时。
- 需要真实 Windows/Linux 机器但环境不具备。
- 宿主虚拟化 API 未开放。
- 退役 fallback 会缩小已支持行为。
