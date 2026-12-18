# FINAL-002-B 前置核查

## 基线与证据

git worktree list、status -sb、rev-parse HEAD 和 ls-remote --heads / --symref origin HEAD 核对。独立 C:/download/KnowPaper/final002 起始干净，final/final-002-core-functions 与远端同为 11b416b075efdf603c8e1f3aae850a42dbd8ff37。默认 HEAD 指向 main ccda8e1，FINAL-001 a5a0aea，原树 score-safety 2f568a4，PREP-A f460727，G05 e7bb422。原树及冻结树只核引用。FINAL-002-A 网页端 PARTIAL，保留其[报告](FINAL-002_A_REPORT.md)、[矩阵](FINAL-002_A_REGRESSION_MATRIX.md)和原始失败。

读取 C:/download/KnowPaper/f2run/rust-all.log，SHA-256 833698BBA496B38D68CCE2F00500AC1E39E3C1427A41BAFBAFBA2FE15F5BA213。**FAILED，78 passed，1 failed，0 ignored，57.04s**。下列源码相对 poc-001b/src-tauri/src。

- db/protection_tests.rs:370 dev010_t28 先后生成两个 tempfile::tempdir()，root 打开测试库，output.path() 为权限目标。对运行用户执行 icacls /deny (OI)(CI)(W)，尝试创建 denied.knowbackup，再 /remove:d，最后断言 FileAccess、目标不存在、输出目录为空。原日志 ok 说明两次退出成功且断言通过。移除拒绝项不等价于还原原始 ACL，且异常提前退出可能跳过移除。正常退出按作用域释放 output 和 root，TempDir 尝试清理，无显式 close 结果。命令输出被捕获，日志无可识别的随机输出路径，无法定向核查现存状态，不能声称已销毁或已复原。Junction 日志的截断路径属于另一测试。不猜测、不遍历无关临时目录、不重建，历史 ACL 快照无法补充。上轮越界记录保留。
- db/attachments.rs:513 dev005_t05 在格式、容量、ID、未注册和独占文件测试后，将分片移到另一临时目录并放置外部哨兵。PowerShell New-Item Junction 返回 Access is denied / NewItemCreateIOError，574 行 exit.success() 失败。未到读写拒绝、外部字节不变及显式移除链接断言。生产 registered 先查 valid_id 和注册表，data_dir、resource_shard 逐层 open_dir_nofollow，read_blob 使用 FollowSymlinks::No，verified 校验大小和 SHA-256，install 用受限目录内临时文件与重命名。此处确认环境阻断，未证实生产逃逸，也不能认定该 Windows 场景已通过。

## 混合读取静态复核

src/main.tsx 初始 editor/startup → src/sqlite-workspace.tsx 在没有恢复或新稿时选 initialQuestion 或 allQuestions[0]，load 传入列表修订。db/questions.rs 列表按修订 ID 降序；历史按 ID 降序，original 逆序找首个公共版。main.openQuestion 通过请求序号丢弃过时导航，把返回修订号传给对应工作区。

src/sqlite-api.ts 的 resolveQuestion 只对 null 走 mixedCurrent，否则 mixedRevision，检查指定号和 question_id。mixedRead 先调 editor_ipc.rs 的 current_revision/read_revision → db/questions.rs。只有 unsupported_content 才按同参数走 current_exact_revision/read_exact_revision → db/score_sources.rs，精确当前从 current_question_revision 查 ID，固定读取按原 ID；精确分支解析 v3 并按返回 ID 取审核。未知版本和其他错误不改读最新。当前模式两次 IPC 间可能发生更新，不应当作固定快照使用。

SQLiteWorkspace 遇 v3 携号转 ExactWorkspace。两者额外读取当前头用于判断历史模式，exact-workspace.tsx:232、ExactHistory:467 再按指定号和归属加载。当前头异常可能阻断展示，未见自动替换。未来例题必须在调用前拒绝 null、非正或不安全整数，避免落入当前模式。本次未发现明确数据错绑，未改生产源码，未重跑客户端。

## 逐项测试白名单

仅准本次已审阅的 FINAL-002_B_CHECK.ps1，对同目录固定 HTML 副本附加本地断言，使用独立随机临时 Chrome 配置、无头 DOM 输出。首次尝试 Edge 同样隔离，无有效输出，已停用。允许 Git 引用与差异、源码和指定原日志只读检查、文件哈希、交付文件写入及指定分支提交推送。无其他测试入口。

排除 cargo test（含 --lib）、npm 全套、所有未审脚本、dev010_t28、library_root.rs 的 icacls 用例、dev005_t05、链接与权限模拟、账户/UAC/安全策略/安装器/系统配置、正式配置或活动库、私人资料、历史 EXE、备份切换、打包导入与所有迁移运行（含内存 SQL）。不提升权限、不改断言、不重启 G05/PREP-A。
