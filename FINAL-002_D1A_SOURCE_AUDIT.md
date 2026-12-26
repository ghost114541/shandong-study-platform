# D.1-A · 源码审计

定位基于 020c2cb，路径相对 poc-001b。Rust 文件在 src-tauri/src，SQL 在 src-tauri/migrations，界面在 src。以下是现状，改造方案另列。

## 从进程到讲解

1. lib.rs 只导出 db 与 system_path。生产入口 main.rs:80–114 的 setup 取 app_data_dir，LibraryRoot::lock → open_database（传 verify_library 与 checkpoint）→ recover_resource_packs（出错警告）→ reject_interrupted_backups → schema_version → 管理 Mutex<Database> 和 DatabaseStartup(Result)。失败时即使有 root 状态也不代表有可用 DB。关窗只拦截 PackSession 或 ProtectionSession 忙，重启是退出再打开。
2. library_root.rs:62–133 先建 profile、data-protection 和 profile.lock，独占后读 root.json。缺日志合成 v1 Complete，active 指向 profile。接受 v1/v2，检查绝对路径。再取物理库锁，可能创建 .knowpaper-library.lock。已有日志走 open_existing（647–677，检查主文件和三个边车路径，只读探测版本正数后再按路径普通打开）。无日志分支用 exists 再判断，直接 Database::open。普通 active 不走 Pending 的 verify 回调。缺日志不能证明首次安装，检查与重开之间也未保证文件不变。
3. db/mod.rs:73–120 的 open 可建目录、建文件，启外键和递归触发器，apply 后用 WAL、FULL 和搜索注册。db/migrations.rs:13–132 的 MIGRATIONS 仅 1–9。apply 对小于 10 调 migrate 到 9，故空文件也可能初始化，1–8 可能原地变化。10 以上用 verify_snapshot_schema 比应用号、范围、内存参考 sqlite_schema（忽略 sqlite_stat*，统一换行）及版本、名称、校验和，不比较 applied_at 或业务行。9 的普通 migrate 校历史但不等同完整对象比对。
4. create_lesson_library 用 create_new、打开、外键、current_migrations（1–9 + exact_scores + lessons）、关闭再 open。migrate 以 Immediate 事务查 0 版空对象与应用号、历史连续性和 SQL SHA-256，执行缺项及更新版本，全量完整性和外键检查后提交。文件创建、重开、WAL 和发布在事务之外。0010 仅建历史分值视图，0011 的对象及限制见[保全](FINAL-002_D1A_DATA_PRESERVATION.md)。0002 已提供学科及示例节点，0007 建默认收藏夹。
5. editor_ipc.rs:10–36 的 database_status 返回启动快照，database 在阻塞线程先查启动结果、锁 DB 后再查 frozen，lesson 经此进入 db/lessons.rs:594 起。要求当前 11、校验请求大小和结构、事务分派，普通 Start 只能写个人版。main.rs:147 注册该命令。scan（325 起）还查公共版来源与基线、审核先后和日期、回收时间、修订序号和头指针。main.tsx:79–84、246 依版本开精确能力和 lessons，knowledge-workspace.tsx:178 传启用节点，lessons.tsx:380 起有节点才显示新建。能渲染空面板不足以证明能保存。
6. 全仓 Rust 调用检索中 create_lesson_library 和 prepare_lesson_upgrade 的直接使用均在 db/lesson_tests.rs，生产 setup、命令表和界面没有相应创建或升级调用。

## 已有 9→10 及恢复

- main.tsx:88–145、190、250–252 管离开、关闭、草稿保留或放弃，传给数据页的 prepare 只刷新脏组卷自动保存。data-management.tsx:44–130 的 refresh 先读状态再并发历史等，run 防重复，request 确认，9 才见升级。data-protection-api.ts:95 → main.rs:200 → protection_ipc.rs:217–252。finishSwitch 只置组件 pending 和父 storagePending，刷新丢本地状态有风险。protection_status:66 读启动版本、根、phase、警告，没给升级类型或目标。
- ProtectionSession::begin 限 main、busy、frozen，拒绝恢复预览，database 内复查 9，锁根，估算两倍加 32 MiB。library_root.rs:315–438 创建 profile 同级受管父、独立随机目录、所有权标记，登记 Precheck，转 Staging。生成 id-schema9.knowbackup，prepare_exact_schema_upgrade → Verified → queue_exact_schema_upgrade → frozen。进度回调检查取消，未覆盖最后回调之后的全部窗口。PackSession 是另一把忙锁。
- db/backup.rs:165–219 两个 prepare 共用 prepare_candidate，限定源版本、目录互不包含。读源 data_version，verify_library，create_backup，unpack_backup，核文件清单与快照 SHA，再开候选取 data_version。核库后只迁候选，分别用 upgrade_exact_candidate 或验证 10、current_migrations、验证 11。再核库、取候选状态、复查两连接各自计数，从源 verified 行取归档 SHA。PreparedExactUpgrade 只带源计数、候选全指纹、归档 SHA，没有跨连接候选计数。
- 同文件 240–420、524–672、772 起，先插登记再在线快照。db/protection.rs:15–69 用 create_new、源读事务和 SQLite Backup 每步 128 页，忙锁限时，强制 DELETE，双检、显式关闭并同步。随后临时 ZIP 写完同步、重读成员并算整包摘要、persist_noclobber，最后回填源登记。解包限空间、清单及成员，validate_staged_library 只读要求 DELETE 快照、结构历史、完整性外键及登记集合一致，随后普通 open 隔离副本（旧版可能迁至 9）。verify_library 检查完整性、包版本关系、回收站、11 的 scan 和登记资源。inventory 不枚举全部磁盘孤儿。db/mod.rs:124 要求唯一 ok 和外键零行。
- protection_ipc.rs:123–195、260–318 的恢复预检/确认、复制和回退经普通 queue_switch。preview_restore 经系统选择器、空间预检、create_stage 和 unpack_backup 后在会话保存 stage，confirm_restore 要 Verified 和预览，protection_task 可在缺 DB 时运行，不能拿它替代升级的源连接检查。main.rs:31–51 的旧 JSON 读写也经 database。普通恢复、回退没有升级的双库证据。

## 阻断直接复用的证据

|位置|实际约束与影响|
|---|---|
|library_root.rs:498–544、608；protection_ipc.rs:217|两端固定 schema9 文件名，登记要求 9 与 10，写 v2、Some(10)。改一个按钮或只替换 prepare 必败。|
|db/backup.rs:94–163|Immediate 下全指纹含版本、全部表、资源；业务摘要只去 schema_migration、backup_record。每表连名称、零行计数也哈希。11 多 12 空表，旧等值判断必然不适用，且旧登记行被整体排除。|
|library_root.rs:134–269、439–457|重启按可选 expected 比候选，并非写死 10，但取归档仍固定 schema9。只在 candidate_schema 存在时要求 v2 和 binding，未独立复核源目标对。两字段同时缺失可能进入普通路径。|
|upgrade_binding.rs:25–89、library_root.rs:160–239|已有目录/主文件身份、候选物理锁、双库写预留、归档句柄、资源重检、非 Windows 再算归档。指针持久化前再核身份，旧 active 进 previous，更早版本进 retained。storage.rs:51 同目录临时同步替换，未见父目录同步保证。|
|library_root.rs:244–278、577–605|失败尝试记 Failed 再开原库，finalize 写失败仅留内存错误，磁盘可能仍 Pending。Switched 后再 Complete 会清字段，不能依赖该字段事后证明成功。|
|main.rs:92–100、db/pack_install.rs、db/backup.rs:240|启动清 pending_cleanup、重算 pack_version.integrity_error，未发布备份改中断。须在这些动作前后分开取证。|

## 现有测试能证明什么

静态复核 db/migrations.rs 的 score_b_schema_ten_preserves_legacy_bytes_and_rolls_back_on_failure，db/protection_tests.rs 的 dev010_t06（8 副本到 9）、score_b_restores_schema9、score_b_explicit_upgrade_interruptions（解包、迁移前后中断及归档可恢复），library_root.rs:725–929 的指针中断、替换与拒绝。db/lesson_tests.rs 的 fresh、preservation（195–235 直接准备、逐表核旧行和新增空表）、workflow、c1c_empty_library 属库层或夹具。均不能证明普通 10→11 登记、重启或无备份首启。[D 的快照记录](FINAL-002_D_DATA_PRESERVATION.md)也区分首次 45 表和后续 57 表。本轮未执行这些测试。
