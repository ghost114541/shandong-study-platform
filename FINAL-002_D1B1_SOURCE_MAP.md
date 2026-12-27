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
