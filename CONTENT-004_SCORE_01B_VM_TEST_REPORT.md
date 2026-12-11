# SCORE-01B 一次性虚拟机专项

## 宿主机与工具

2026-12-10 在 HP OMEN 实体宿主机预检。Windows 11 家庭中文版 26H2，Build 26300.10248。Intel Core i7-14650HX，16 核、24 线程，可见内存约 15.64 GiB。C 盘初始可用约 487.75 GiB，D 盘约 125.51 GiB。VBS、内存完整性和防火墙运行正常，Secure Boot 注册表状态为启用。宿主机预检、脱敏网卡和驱动状态见 [preflight.json](poc-001b/output/score-01b-vm-test/preflight.json)。

Broadcom 官方下载页的匿名请求返回 HTTP 403，下载需要账户及条款确认。经用户确认采用 Oracle VirtualBox 7.2.22r175245 基础包。安装文件 SHA-256 匹配 Oracle 发布值，Authenticode 为 Valid，签署者为 Oracle America, Inc.。安装选用 `VBoxApplication`，省略桥接、仅主机网络、USB 和扩展包。通过 UAC 启用 Windows Hypervisor Platform。DISM 返回 3010。运行日志随后确认 VirtualBox 已能调用 WHP 并启动虚拟机。厂商资料与安装记录见 [environment.json](poc-001b/output/score-01b-vm-test/environment.json)。[Broadcom 下载与授权说明](https://knowledge.broadcom.com/external/article/368667/download-and-license-vmware-desktop-hypervisor.html) · [Oracle 7.2.22 用户手册](https://download.virtualbox.org/virtualbox/7.2.22/UserManual.pdf)

Windows 来宾介质采用微软 Windows 11 Enterprise 90 天评估版，x64 简体中文，安装镜像内的版本为 26H2 Build 26300.9457。下载文件为 8,548,628,480 字节，SHA-256 匹配微软公布值。镜像经虚拟光驱挂载，来宾配置 EFI64、Secure Boot、vTPM 2.0、4 GiB RAM、80 GiB 动态系统 VDI 和独立 2 GiB 动态故障盘。故障盘在系统安装阶段保持卸载。 [微软评估版下载](https://www.microsoft.com/en-us/evalcenter/evaluate-windows-11-enterprise) · [微软 ISO 核验值](https://support.microsoft.com/en-us/servicing/os/windows/docs/2026/09/verify-the-authenticity-of-a-windows-11-enterprise-evaluation-iso-file)

2 vCPU 时出现 UEFI 黑屏，帧缓冲为 0×0，日志停止在 DXE_AP。调整为 4 vCPU 后成功引导至 Windows 安装程序，保持来宾安全配置及宿主保护。 [VirtualBox 已报告的症状](https://github.com/VirtualBox/virtualbox/issues/799)

第一次等待微软许可确认时启动了清理，VirtualBox 正常卸载，两个任务盘及安装 ISO 已删除。用户要求继续准备后，同版本软件重新安装，原厂 ISO 重新下载并通过相同 SHA-256 校验，4 vCPU 来宾重新到达微软许可页。两轮均未重启宿主机。

## 本地预检证据

两款历史 EXE 的实物大小、SHA-256 及产品版本与冻结证据匹配。在宿主机仅核验文件，启动次数为 0。已准备经封闭清单登记的测试光盘输入、公开合成 v1 与 v2 资源包、合成 Schema 9 与 10 备份，以及绑定冻结源码的新版测试 EXE。待在来宾中用应用确认正例。对合成 Schema 10 备份导出的数据库，文件 SHA-256 与原合成数据库一致，SQLite 完整性为 ok，外键违规为 0。

测试许可阶段所见宿主机可用内存约 2.1 GiB。一次采样有页面读入，紧接的四个采样为 3、0、0、0 页/秒。当前仅覆盖宿主机基线、来宾固件启动与 Windows 安装界面。应用、备份与故障测试的实际负担待来宾安装后测量。

用户审阅并明确接受微软许可。重新启动的安装程序在 4 vCPU 下写入系统盘后黑屏。改为 3 vCPU、VBoxVGA 和无来宾半虚拟化接口后，安装界面推进至 94%，随后进入 Windows 首次启动配置。再运行期间，宿主机连续三个采样的可用内存由 737 MiB 降到 384 MiB，页面读入增至 3,151 页/秒。通过 VirtualBox 保存来宾状态，来宾进程退出。用户选择等待释放内存后继续，宿主机未重启。

## 来宾系统就绪与隔离锁定

来宾已完成 Windows 11 企业评估版安装并进入桌面，许可状态显示 90 天评估期，来宾版本为 Build 26100.ge_release。宿主机内截图为本次证据，来宾未接入正式知卷资源库。

随后来宾正常关闭，虚拟机处于关机状态（非挂起），未重启宿主机。

隔离配置已在本轮锁定并逐项复核：共享剪贴板模式为 disabled 且文件传输为 off，拖放为 disabled，USB 控制器关闭，共享文件夹数量为 0，网卡为 NAT 且网线断开，无宿主机磁盘直通，无私人目录映射。存储挂载为 SATA 端口 0 系统盘、端口 1 独立 2 GiB 故障盘、端口 2 VirtualBox 来宾增强光盘、端口 3 只读测试输入光盘。

保留 3 vCPU、4 GiB 内存、EFI64、Secure Boot 与 vTPM 2.0。2 vCPU 曾在固件阶段停在 DXE_AP，故未回退至 2 vCPU。

待办：安装来宾增强组件、核实 WebView2 实际版本、建立干净快照、执行隔离标记验证。以上完成前不启动任何历史 EXE。

## 来宾增强组件、显示控制器与实测性能

来宾增强组件按 Oracle 官方光盘静默安装（`VBoxWindowsAdditions.exe /S`，驱动签署者为 Oracle America, Inc.，UAC 经键盘确认后放行）。安装完成后出现两类必须记录的故障：

- **显示驱动冻结。** GA 的 WDDM 显示驱动在 `VBoxVGA` 与 `VBoxSVGA` 两种控制器下加载后，来宾立即失去响应：虚拟磁盘停止写入、Guest Additions 会话以 VERR_TIMEOUT 结束、屏幕冻结在安装前画面、重启后必挂在 `VBoxMP::DxgkDdiStartDevice` 之后。回退到 `VMSVGA` 后退回微软基础显示驱动，来宾可稳定进入桌面，故最终固定为 VMSVGA 128 MB。代价是来宾内没有 GA 鼠标整合，本轮全部交互均由 VM 级键盘注入完成，无需鼠标。
- **优雅重启挂起。** 来宾内 `shutdown /r` 会在“正在重新启动”处挂住，来宾时钟相对宿主机落后数分钟（VirtualBox 日志持续报 catch-up lag）。运维上改为硬关机后冷启动；冷启动约 3 分钟到锁屏。

性能实测（用于解释为何必须放宽超时）：

| 指标 | 实测 |
| --- | --- |
| 冷启动到锁屏 | 约 3 分钟 |
| 来宾内 PowerShell 冷启动并执行一条命令 | **54 秒** |
| 宿主机虚拟内存提交峰值 | 22,369 MB（物理 16,013 MB） |
| 该状态下键盘注入成功率 | 约 10 键进 3 键 |

宿主机虚拟内存提交超过物理内存约 6.4 GB 时，来宾速度降到约一成，键盘注入大量丢键、系统重启必挂。释放宿主机内存（关闭 Chrome、微信等）后恢复可用。这是本轮唯一的性能瓶颈来源，与来宾配置无关。

## 超时调整（仅阈值，断言未改）

测试脚本原有的等待阈值（对话框 15 秒、PowerShell 子进程 30 秒、WebView2 IPC 45 秒、轮询 150 次）在这个环境里全部小于"来宾完成一次真实操作"所需时间，导致每个用例在尚未开始时即被判超时。本轮在来宾内使用仅放宽阈值的副本：

| 项 | 原始值 | 来宾内副本 |
| --- | --- | --- |
| 原生对话框等待 | 15 s | 240 s |
| PowerShell 子进程超时 | 30 s | 300 s |
| WebView2 IPC 超时 | 45 s | 300 s |
| 启动/退出轮询次数 | 150 | 1,800 |

断言、正负例期望值、拒绝原因判定与指纹比较逻辑均未修改。超时放宽只会让"慢"不再被误判为失败，不会把失败变成通过：任何超时仍走 fail 路径并写入 `status`。

## 干净快照未建立（偏差记录）

未建立干净快照。安装增强组件期间来宾反复冻结、重启挂起，等到能稳定进入桌面时状态已经推进（存在安装期痕迹与首轮测试残留），无法回溯到"仅系统 + 增强组件"的时间点。本轮不声称使用快照恢复。

替代控制为**逐用例配置级清理**：每组运行前用 `cleanup.mjs` 删除该客户端的 `%APPDATA%` 配置目录、其 `.knowpaper-libraries` 兄弟目录与输出目录，并逐个断言 `absent` 后才运行；测试脚本自身的"配置目录不存在"前置断言继续生效。该替代不等价于快照恢复，作为偏差如实记录。

## WebView2 版本与隔离标记验证

来宾 WebView2 运行时为 **152.0.4191.66**。隔离标记采集脚本在来宾内执行，结果见 [guest-isolation.json](poc-001b/output/score-01b-vm-test/evidence/guest-isolation.json)：

| 检查 | 结果 |
| --- | --- |
| 宿主机型号 | VirtualBox |
| 来宾 vCPU / 内存 | 3 / 4,077 MiB |
| 物理网卡处于 Up | **0** |
| 默认路由（0.0.0.0/0、::/0） | **0** |
| 已映射 SMB 共享 | **0** |
| `\\VBOXSVR` 可达 | **否** |
| 宿主专用标记文件可见 | **否** |
| 输入清单逐项哈希 | 17 个文件全部通过，不匹配 0 |
| 独立故障盘 | 2,147,483,648 字节，PartitionStyle RAW，非启动盘、非系统盘 |
| 来宾权限 | elevation=false，完整性级别 Medium（UAC 过滤令牌） |

Secure Boot 与 TPM 两项需管理员权限，本轮来宾进程为 UAC 过滤令牌，脚本如实记为 `unavailable`（`Confirm-SecureBootUEFI` 返回访问被拒绝）。这两项**不作为本轮通过证据**，Secure Boot 与 vTPM 2.0 的配置事实仍以宿主侧虚拟机配置为据。

## 历史 EXE 启动位置

两款指定历史 EXE 的启动全部发生在来宾内，宿主机启动次数保持 0。来宾内由测试脚本按场景启动对应客户端；未在宿主机运行、未在来宾访问任何正式配置、活动指针或真实库根。执行结果见 [VM 测试结果](CONTENT-004_SCORE_01B_VM_TEST_RESULTS.md)。

