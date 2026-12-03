# 部署与回滚

> 生效：2026-12-03（阶段 1.2）
> 适用：`dsh-zcode-ui` 注入 DSH 宿主的部署位
> 状态：迁移方案已就绪，**尚未切换活动 profile**

## 1. 现状（2026-12-03 16:23 迁移后）

活动部署位已是**实体目录**（24 文件，部署指纹 `d596f7f8…`）：

```text
~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui/                 # 实体目录
~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.symlink-2026-12-03T08-23-05-675Z       # 原软链备份
~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.symlink-2026-12-03T08-23-05-675Z.txt   # 原指向记录
```

迁移前它是指向仓库的软链。后果：写仓库 `lib/` **不再**直达部署位；部署必须显式 `deploy`。

## 2. 目标形态（用户裁决 A2）

- 活动部署位改为**实体副本**，与仓库 `lib/` 彻底分离；
- 只有显式 `npm run deploy --apply --approval <记录>` 可以写部署位；
- `build` 只写 `dist/`；`sync:repo` 只写仓库 `lib/`；
- 切换前必须先 dry-run，输出目标路径、旧指纹、新指纹、回滚方式，经用户批准。

## 3. 命令

| 命令 | 写什么 | 说明 |
|---|---|---|
| `npm run build` | `dist/` | `tsc --noEmit && tsdown` |
| `npm run sync:repo` | 仓库 `lib/` | 原子替换 + `client.js.sha` |
| `npm run deploy` | 不写盘 | dry-run：目标、旧/新指纹、差异、回滚 |
| `npm run deploy --apply --approval <记录>` | 部署位 | 实体目录；软链需再加 `--migrate-symlink` |
| `npm run release:prepare` | `dist-artifacts/` | 构建 + 测试 + 打包；不部署、不推送、不打 tag |

`npm run build:sync` 保留为 `build` + `sync:repo` 的兼容别名，不再写部署位。

## 4. dry-run 输出（示例字段）

```text
部署 dry-run
  目标路径：~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui
  当前形态：symlink -> <仓库路径>
  旧指纹：sha256:xxxxxxxx…（N 文件）
  新指纹：sha256:yyyyyyyy…（M 文件）
  文件差异：+a ~b -c
  变更文件：lib/client.js.sha
  回滚方式：回滚两步：1) mv <目标> <目标>.failed-<时间戳>；2) mv <目标>.symlink-<时间戳> <目标>
```

dry-run 不创建、不修改目标路径；`--json` 输出同一组字段（含 `diff.changedFiles` / `addedFiles` / `removedFiles`），便于脚本校验。

## 5. 迁移步骤（已于 2026-12-03 执行一次；再次迁移仍需批准）

> 注意：用 npm 传参必须写 `npm run deploy -- --apply ...`。直接写
> `npm run deploy --apply ...` 时 npm 会吞掉 `--apply`，脚本只跑 dry-run 并以 0 退出。

1. `npm run build`，确认 `dist/` 为当前源码构建。
2. `npm run deploy --migrate-symlink`（dry-run），核对目标路径、旧/新指纹与差异。
3. 把 dry-run 输出与回滚命令提交给用户，获得明确批准。
4. `npm run deploy --apply --approval <记录> --migrate-symlink`。
   - 脚本先把原软链 rename 为 `<目标>.symlink-<时间戳>`，并写同名 `.txt` 记录原指向；
   - 再原子换入实体目录；若换入失败，自动把软链 rename 回来；
   - 写 `<目标>.deploy-manifest-<时间戳>.json`；**清单写入失败时自动把备份恢复为目标**，并报告“已回滚切换”。
5. 校验：部署位 `lib/client.js` SHA 与 `dist/client.js` 一致；`npm run gate` 通过；重启宿主后界面正常。
6. 若异常，按第 6 节回滚。

## 6. 回滚

迁移后回滚到软链：

```bash
mv ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui \
   ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.failed-<时间戳>
mv ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.symlink-<时间戳> \
   ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui
```

实体目录覆盖部署的回滚（同样两步，**不能直接 `mv 备份 目标`**，否则目标存在时备份会被塞进目标目录）：

```bash
mv ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui \
   ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.failed-<时间戳>
mv ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.bak-<时间戳> \
   ~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui
```

回滚后必须校验：`lib/client.js` SHA、`package.json` 版本号、宿主能否启动。

## 7. 门禁影响（待 1.4 收口）

- 迁移后，仓库 `lib/` 与部署位不再自动一致；`verify-deploy-parity.mjs` 在未部署时会报告差异。
- 1.4 将把“部署位校验”改为显式 lane：默认报告，`--require` 时才作为发布前硬门禁，避免日常提交被迫部署。
- 在 1.4 完成前，不把部署位差异当作代码失败。
