# SCORE-01B 一次性虚拟机清理报告

2026-12-12。状态：**清理未执行**。按用户 2026-12-11 23:5x 指示，虚拟机与环境保留，用于继续跑剩余用例。本文件登记保留期间的完整清单、待删除项与恢复宿主机的动作，避免后续无人管理。

## 一、保留中的占用（合计约 30 GB）

| 项 | 路径 | 占用 |
| --- | --- | --- |
| 系统盘 VDI | `C:\KnowPaper-VM-Test\system.vdi` | 21,248 MB |
| 独立故障盘 VDI | `C:\KnowPaper-VM-Test\disk-full-test.vdi` | 2 MB（RAW，未初始化） |
| Windows 11 企业评估版 ISO | `C:\KnowPaper-VM-Test\Windows11-Enterprise-Eval-26H2-zh-cn-x64.iso` | 8,153 MB |
| VirtualBox 7.2.22 安装包 | `C:\KnowPaper-VM-Test\VirtualBox-7.2.22-175245-Win.exe` | 170 MB |
| 只读测试输入光盘 / 增强组件光盘镜像 | `readonly-input.viso`、`guest-setup.viso` | 各约 1 MB |
| 虚拟机配置与日志 | `C:\KnowPaper-VM-Test\machines\KnowPaper-Test-VM\` | 约 60 MB |
| 辅助脚本与截图 | `C:\KnowPaper-VM-Test\*.sh`、`*.cmd`、`*.png` | 约 20 MB |

虚拟机当前状态：**poweroff**（非挂起、非运行）。运行中的 `VBoxHeadless` 进程为 0，宿主机可用虚拟内存已回到约 19.5 GB。

## 二、当前登记的宿主机改动

| 改动 | 当前状态 | 恢复方式 |
| --- | --- | --- |
| Oracle VirtualBox 7.2.22 安装 | 已安装（`VBoxApplication` 组件） | 控制面板卸载，或 `VirtualBox-7.2.22-175245-Win.exe` 自带卸载；需 UAC |
| Windows Hypervisor Platform | **已启用**（原为禁用，前轮经用户确认通过 DISM 启用，返回 3010） | 需管理员 + 重启才能恢复为禁用；恢复后 VirtualBox 将无法运行本来宾 |
| VBS / 内存完整性 / 防火墙 | 未改动，全程保持启用 | 无需恢复 |
| 宿主机磁盘 / 网络 / 账户 | 未改动 | 无需恢复 |

**未改动宿主机安全配置是本轮的硬约束**：全程未关闭 VBS、内存完整性或防火墙，未创建宿主机测试账户，未修改任何正式 ACL。

## 三、待删除清单（清理执行时按此顺序）

1. 确认 `VBoxManage list runningvms` 为空、无 `VBoxHeadless.exe` 进程。
2. `VBoxManage unregistervm {6b7b803e-3425-4677-89d6-b29f1f2aee3e} --delete`（删除虚拟机与磁盘）。
3. 删除目录 `C:\KnowPaper-VM-Test`（含 ISO、安装包、脚本、日志）。
4. 卸载 Oracle VirtualBox 7.2.22。
5. 如用户确认，将 Windows Hypervisor Platform 恢复为禁用（需管理员 + 重启）。
6. 复核：磁盘可用空间、`Get-WindowsOptionalFeature -FeatureName HypervisorPlatform` 状态、无残留 VDI/ISO。

删除量级约 30 GB。第 4、5 步需用户 UAC 确认，第 5 步需重启宿主机。

## 四、保留期间的看管要求

- 虚拟机只在断网、无共享、无盘符直通的配置下使用；不得为其添加共享文件夹、USB 或宿主机目录映射。
- 来宾内只允许出现合成材料与经批准的历史副本；不得连接正式知卷配置、活动指针或真实库根。
- 续跑完成后立即执行第三节清理，不长期保留。
- 本轮已归档的证据不依赖虚拟机的存在：结果 JSON、库指纹与隔离证据均已复制到 `poc-001b/output/score-01b-vm-test/evidence/`，并登记 SHA-256。

## 五、已删除的历史记录

前一轮（2026-12-10）在微软许可确认阶段执行过一次清理：VirtualBox 正常卸载，两个任务盘及安装 ISO 删除，随后按用户要求以同版本软件重装、原厂 ISO 重新下载并通过相同 SHA-256 校验。该轮未重启宿主机。详见 [一次性 VM 专项](CONTENT-004_SCORE_01B_VM_TEST_REPORT.md)。
