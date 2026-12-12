# SCORE-01B 一次性虚拟机实测结果

## 2026-12-12 最终离线取证

下文保留此前运行记录。本轮开机前多次测得宿主可用内存约 2.2–2.6 GiB，低于来宾 4 GiB 配置。未恢复异常内存状态，冷启动尝试 0 次。15 分钟稳定性、来宾 PowerShell、WebView2 和原生窗口联测均未执行。保留原始两款 EXE 的哈希复核结果，见[脱敏取证](poc-001b/output/score-01b-vm-test/evidence/dec12-final.json)。

- T32 保留 CONTENT-004 通过结果。SCORE-01A 只有上轮窗口等待超时。历史源码 d37202a 的 resource_pack_ipc.rs 中 select_resource_pack 使用 pick_file，标题为“选择本地知卷资源包”。protection_ipc.rs 的 preview_restore 使用“选择知卷备份”。与脚本标题一致，无法确认窗口所属进程、桌面或等待时序。
- T34 的 CONTENT-004 脚本通过，网页端 CONDITIONAL PASS。SCORE-01A 目录只找到 before.json 和 webview，日志为零字节，缺少拒绝、后置指纹和重启证据。
- T33 的 CONTENT-004 旧记录仅证明等待无响应及控制连接丢失。无法区分客户端、来宾和工具故障。SCORE-01A 未执行。两者均无安全拒绝及数据保全结论。

### 黑屏诊断

只读解析系统 VDI 与差分链，读到了 NTFS、注册表、两份 EVTX 及测试目录。未做全盘完整性检查。注册表 CurrentBuild 和 CurrentBuildNumber 均为 26300，UBR 9457，DisplayVersion 26H2，BuildLabEx 为 26100.1.amd64fre.ge_release.240331-1435。水印与基础构建字段一致，实际版本按 26300.9457 记录。未验证水印绘制逻辑。

上轮为 3 vCPU、4096 MiB、VMSVGA、3D 关闭、Guest Additions 7.2.22，日志显示 WHP/NEM Snail execution mode，出现心跳延迟。系统日志 6008 发生在启动阶段，应用日志 1000 指向 widgetservice.exe。离线可读的系统和应用记录分别止于 00:27:21 和 00:37:02 UTC。缺少故障全程的来宾分页与进程采样，不能确定根因。WebView2 版本 152.0.4191.66，不能据安装状态推断故障时可用。

### T16 冻结源码 c32f407

src/data-protection-api.ts 对 create_backup、upgrade_exact_schema 和 migrate_storage 均无前端参数。src-tauri/src/protection_ipc.rs 中独立备份由保存框选路径。升级要求 Schema 9、无恢复预览，在配置目录同级的托管目录预检两倍估算库大小加 32 MiB。单独把活动库移至 K 盘不能保证升级写入 K 盘。db/backup.rs 的 prepare_exact_schema_upgrade 创建并核验备份、准备候选库、调用 upgrade_exact_candidate；library_root.rs 的 queue_exact_schema_upgrade 登记 Pending，重启复核身份、指纹和备份哈希后切换。升级准备失败记录 Failed，不能假设自动清除全部候选文件。

| 场景 | 本轮结论 | 证据缺口 |
| --- | --- | --- |
| A 预检不足 | BLOCKED | 盘仍为 RAW，未绑定隔离配置到故障卷 |
| B 备份写满 | BLOCKED | 没有实际写入及失败归档 |
| C 候选库写满 | BLOCKED | 未触发复制或迁移 |
| D 释放及重试 | BLOCKED | 无可重试的实测故障状态 |

没有实际卷剩余容量、空间错误、指针差异或恢复结果。未格式化或填盘。仅新增只读准入脚本 windows-vm-t16-preflight.ps1，宿主拒绝路径已验证。它要求独立记录的磁盘序列号、匹配的虚拟机和镜像标识、专用卷、隔离配置及原始合成库哈希。没有可验证的磁盘序列号，不提供写盘或 IPC 驱动。未在来宾验证。G05 仍需正式侧单独授权与审查。

2026-12-12。在断网、无共享、无盘符直通的 Windows 11 企业评估版来宾内，由测试脚本启动两款指定历史 EXE。环境与偏差见 [一次性 VM 专项](CONTENT-004_SCORE_01B_VM_TEST_REPORT.md)。

本文件只登记**实际跑出结果**的用例。未跑完的用例单列，不计入通过。

## 材料前置校验

| 项 | 结果 |
| --- | --- |
| 新版客户端正例（SCORE-01B，new-positive） | **PASS**，373 秒 |
| 合成 v1/v2 资源包、Schema 9/10 备份可用性 | 由正例确认：安装 v1、恢复 Schema 10 备份、安装 v2 并生成指纹全部完成 |
| 输入清单 17 个文件 SHA-256 | 全部匹配，不匹配 0 |

正例通过是后续判定的前提：它证明"旧版拒绝"不是样本损坏造成的假阳性。

## 历史客户端实测

| 用例 | 客户端 | 结果 | 实测依据 |
| --- | --- | --- | --- |
| 旧版拒绝新资源包（T32） | CONTENT-004 | **PASS** | 安装 v1 资源包成功；提交合成 v2 包被拒，`kind=invalid_content`，原文"资源包 JSON 无效（第 1 行，第 1368 列）。" |
| 旧版拒绝新资源包（T32） | SCORE-01A | **PARTIAL** | 客户端启动成功，但"选择本地知卷资源包"原生对话框在 240 秒内未出现，未能进入提交步骤 |
| 旧版拒绝 Schema 10（T33） | CONTENT-004 | **BLOCKED** | 脚本在打开 Schema 10 测试库后的等待中挂起，连续 35 分钟无返回、无结果文件；来宾黑屏、Guest Additions 会话被拖死、虚拟磁盘停止写入 |
| 旧版拒绝非本机新备份（T34） | CONTENT-004 | **未取得结果** | 首次尝试因配置目录残留触发脚本自身的"干净初始状态"前置断言而中止；该次中止未产生任何产品判定。修正清理方式后未再完成复跑 |
| 旧版拒绝非本机新备份（T34） | SCORE-01A | **未执行** | 同客户端在 T32 已出现对话框不可用，未再消耗对照 |

## 数据保全证据

T32（CONTENT-004）在"接受 v1 安装"与"拒绝 v2 提交"前后的库指纹文件完全一致：

| 文件 | SHA-256 |
| --- | --- |
| content004-T32-before.json | `cd66213de395ba62da809f4d27b97a158f98fb7e3dded5c5d6549cdd7c84dc40` |
| content004-T32-after.json | `cd66213de395ba62da809f4d27b97a158f98fb7e3dded5c5d6549cdd7c84dc40` |

两份指纹逐字节相同（53,924 字节，哈希一致），即拒绝新资源包后受保护库未发生任何改动。

## 结果文件哈希

| 文件 | SHA-256 |
| --- | --- |
| score-01b-new-positive-result.json | `a2fd3eb39546520265435dbd768243ec604fa51d0b721a1292e8f76c47cee0a3` |
| content004-T32-result.json | `e7b0f62fa6c6347985929ac1c92719bf03580518d7082e6f0172fa2ad08ab50d` |
| score01a-T32-result.json | `ac35d115892ad9ccfbebd196d6a420700243dc589c2c0764ac72e9a8eb9d1a8c` |
| guest-isolation.json | `6ff9f22fa3930660c224da89998f9d5d9a9d8fe7423ad7068f349500f2dad2dd` |

证据目录：[poc-001b/output/score-01b-vm-test/evidence/](poc-001b/output/score-01b-vm-test/evidence/)

## T16 真实磁盘空间不足

按用户 2026-12-11 指示记为 **PARTIAL**。原因：

1. 项目内没有覆盖"正式升级、创建备份、候选库迁移"三类写入路径的自动化脚本。`vm-disk-fixture.ps1` 只能完成初始化、填充、释放，制造"卷接近写满"这一条件，无法驱动应用去执行会因空间不足而失败的那一步操作。
2. 缺少可驱动上述路径的正式 IPC 名称与参数契约，逐个试探不属于本轮授权范围，也无法保证不写入真实库。
3. 本环境下用界面点击稳定复现亦不可行：来宾内 PowerShell 冷启动 54 秒、单场景完整链路 6–8 分钟，任何依赖连续人工操作的用例都无法重复执行。

因此本轮**不声称**完成 T16 的四个场景，也不声称通过。T16 保持原 12 点通过、真实空间不足 BLOCKED 的状态。独立故障盘已挂载为 2 GiB RAW 非系统盘（见隔离证据），条件具备但未驱动应用。

## 未完成项与后续

| 项 | 状态 | 后续条件 |
| --- | --- | --- |
| T32（SCORE-01A 一侧） | PARTIAL | 需排查该客户端"选择本地知卷资源包"对话框为何不出现（可能为旧版走非 Win32 对话框或标题不同），或延长等待后复跑 |
| T33（两侧） | BLOCKED | 需定位挂起原因；本次证据只能说明"旧客户端在此环境打开 Schema 10 测试库后不再响应" |
| T34（两侧） | 未取得 | 修正清理流程后可复跑 |
| 干净快照 | 未建立 | 已在专项报告中记为偏差 |

虚拟机与全部证据保留在宿主机，未删除，供上述复跑使用。

## dec12

2026-12-12 续测。上表保留首次尝试。本轮在关机状态创建续跑快照，逐例改名保留旧配置与库目录，使用新输出目录。没有逐例回滚全新系统快照。来宾网络、共享和 17 项输入哈希复核通过。注册表版本 26300.9457 与桌面水印 26100 仍有差异。

CONTENT-004 的 T34 脚本通过。先恢复 Schema 9，重启后预览 Schema 10 备份得到 invalid_content，明确提示备份格式或 Schema 版本不支持。活动库、指针字段、完整性及外键检查通过，重启返回 9。取回的前后指纹 SHA-256 相同。未取得原生拒绝截图。

SCORE-01A 的 T34 启动后黑屏，两次新建来宾控制会话超时，未取得产品结论。后续 T32、T33 未取得新证据。T16 A–D 未执行，故障盘仍为 RAW。G05 仍 BLOCKED。矩阵维持 43 PASS、7 PARTIAL。未访问正式库。已请求来宾关机，清理和宿主恢复待完成。

[脱敏结果与原始证据哈希](poc-001b/output/score-01b-vm-test/evidence/dec12-resume.json)
