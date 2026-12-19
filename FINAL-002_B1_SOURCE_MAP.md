# B.1 源码导航

以下相对 poc-001b/src-tauri，前端相对 poc-001b。可按符号名定位。

|路径|入口与职责|
|---|---|
|migrations/0011_lessons.sql|12 张新表、主外键、查询索引、不可变及状态转换触发器。1–10 文件未修改。|
|src/db/migrations.rs|current_migrations 在 exact_migrations 后追加 11。apply 对 10 及以上走 verify_snapshot_schema，比较 application_id、按版本重建的内存参照结构及历史校验和。migrate 负责 Immediate、历史、user_version、完整性及外键检查。|
|src/db/mod.rs|create_lesson_library 仅接受新路径。Database::open 保留原默认初始化策略，不把现有普通入口改成直接升级。|
|src/db/backup.rs|prepare_lesson_upgrade → prepare_candidate → create_backup → stage_library → unpack_backup → validate_staged_library → migrate → verify_library → hold_upgrade_state。前后核对源和候选 data_version。verify_registrations 接入 scan，inventory 全附件，capture_upgrade_resources 复用清单。|
|src/db/lessons.rs|inspect 校验格式和依赖集合，available 检查实时可见性和题目解码，verify_files 查仓库，check_rows 反查关系，revision 校验摘要，session 读稿及冲突，scan 扫历史与草稿。lesson_action 使用 Immediate 事务。|
|src/db/content.rs、attachments.rs、score_sources.rs|共享 validate_documents、registered/verified 和精确修订解码，未引入 HTML 渲染器。|
|src/editor_ipc.rs、src/main.rs|注册 lesson，通过既有 database 启动状态、互斥量、冻结门禁执行。请求不提供 trusted 参数。|
|src/db/drafts.rs、favorites.rs、paper_files.rs、score_sources.rs 和前端 src/main.tsx|精确能力比较改用最低版本，前端兼容空版本。pack_format、exact_pack、library_root 的协议或专属 9→10 判断保留。|
|src/db/lesson_tests.rs|inventory 生成键与行摘要，preservation 和 workflow 是唯一运行的两个测试入口。|

## IPC 调用约定

invoke('lesson', {request})，request 为带 op 的严格枚举。返回 JSON，失败走现有 DbError。下例创建未完成个人稿，节点须已存在。

```json
{"op":"start","id":"local-01","node":"topic","scope":"user","token":"session-01","base":null,"expected":null,"body":{"format":1,"title":"","images":[],"blocks":[]}}
```

- 已有篇省略 node，base 为派生修订，expected 为目标 scope 当前头。save 传 token、递增 seq、完整 body。commit 传 token 和最后成功的 seq，返回新修订号。drafts 列活动 token，recover 取会话，close 放弃已有头的个人稿。
- list 传 node，返回按 position 排序的可见篇 ID。history 传 id。read 传 id，可另给 revision 或 scope，省略两者按偏好读取。choose 传 id、scope，position 传 id、position。remove 传 id、operation，restore 传 operation。
- review 传 revision、kind、reviewer、date、evidence、verdict，可给 expires、previous。读结果区分 effective 与 reviews。公共写入仅限受信 Rust 路径。未开放 IPC 升级、库切换或外部讲解导入。
