# 生产调用链 · 16f71ce

路径相对 poc-001b。定位按函数名，预检行号只用于旧版。

|位置|本次行为|
|---|---|
|src-tauri/src/main.rs setup、src/main.tsx Startup|状态确认、维护完成后注册根与 DB，随后挂载编辑器。失败页保留原因，未注册业务连接。|
|src-tauri/src/library_root/startup.rs lock、names、exists|系统父路径规范化，创建前记录 profile、控制目录、两锁、受管同级、根记录与 DB。只将 NotFound 判缺失。排他建新目录和锁，目录句柄固定，锁后复查身份和枚举。|
|同模块 Record、Init、Snapshot、Disk、check_record|用嵌套 library 保存普通 Journal。init 决定首次初始化阶段，普通 phase 不授予未完成初始化的访问权。按强类型解析再比对规范序列化，核操作号、代次、状态组合、活动和候选身份。|
|同模块 commit、publish、write_record、persist|先核旧文件身份和全部字节，同目录落盘，独占写入代次凭据，核前态及临时文件，发布后重新打开比对。任何提交途中失败锁死本会话。|
|同模块 initialize、snapshot|由 128 位随机操作号派生受限暂存目录，固定 study.sqlite3。封存、同步后按状态复验文件身份和 SHA-256。保留空目录及凭据。|
|src-tauri/src/db/mod.rs、db/startup.rs|create_lesson_library 排他建文件，无 CREATE 重开，current_migrations 单 Immediate 事务。open_active 只读和读写两次验证，configured 恢复 WAL、FULL、外键、触发器和搜索。seal_initial 和 verify_initial 校验默认行与快照。|
|src-tauri/src/library_root.rs|open_existing 固定文件，普通打开与 Pending 候选均走无创建入口。切换、失败和完成写入都传播错误，旧精确升级版本取 max(2)。|
|src-tauri/src/editor_ipc.rs、protection_ipc.rs|业务在 DB 互斥锁内核当前控制状态，保护任务同序。discard_restore 同样串行化。状态查询改在后台等锁，避免启动一次性查询丢失。|
|src-tauri/src/upgrade_binding.rs|复用既有目录与文件句柄身份函数。Windows 使用卷号及文件索引。|

测试注入仅在 cfg(test) 下有效。未新增普通 IPC 命令。getrandom 0.3 为已有锁定依赖，现直接用于随机标识和临时名。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# 首启调用链与证据类型

以 ebcb77b 基线 poc-001b/src-tauri/src 为准，行号不含探针插桩。

|位置|行为|
|---|---|
|main.rs 57–108|生成上下文，正式标识才走 preview guard。setup 解出 app_data_dir，锁根、开库、包恢复、处理中断备份、登记业务状态。|
|library_root.rs 62–123|建 profile、控制目录与 profile.lock，独占后只读 root.json。NotFound 合成 active=profile、v1 Complete。解析成功也只接受 1/2。|
|同文件 124–133、252–266、616–637|取 .knowpaper-library.lock。非 Pending 再查 root.json 是否存在。缺失走普通 open，旁置的意图不参与选择。|
|db/mod.rs 83–110，db/migrations.rs apply|连接可创建，低于 10 走原 MIGRATIONS，10 以上走快照验证。随后 WAL、FULL、搜索注册。|
|library_root.rs 235–277、490–542、597–605|切换后 finalize 写失败仅留内存提示。旧升级登记显式写 version 2。persist 直接替换日志后更新内存。|
|storage.rs 51–60|同目录临时文件 sync_all 后 persist。锁定的 tempfile 3.27.0 在 Windows 的 file/imp/windows.rs 允许覆盖时设置 MOVEFILE_REPLACE_EXISTING，未提供目标身份比较和回读。|

同卷 DB 发布可评估 [MoveFileExW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw)，禁用替换、跨卷复制，评估 WRITE_THROUGH。控制日志后续替换另走允许替换的路径。文件同步与目录项持久化须分别举证，[FlushFileBuffers](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-flushfilebuffers) 的卷级调用涉及管理员权限，不在授权内。发现 P1 后未运行发布竞争、目录屏障或原子替换实验，不作平台保证。
