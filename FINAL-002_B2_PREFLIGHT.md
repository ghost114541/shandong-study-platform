# FINAL-002-B.2 前置复核

独立工作树 final002，分支 final/final-002-core-functions，起点本地及 ls-remote 同为 7f33b27e26455bb7b8a604663475892a1f076cc9，状态干净。原工作树仍在 score-safety，未跟踪的 scripts/__pycache__/ 和历史测试目录原样保留。历史 Rust 78/79 FAIL 不变。冻结引用见报告。

## 对照源码后的结论

- db/lessons.rs 的 inspect 限制字段、类型、大小、深度和块键，通过 content::validate_documents 约束文档。图片必须使用 attachment 前缀，声明去重并双向比较，check_rows 校验依赖行数量、键和字节。attachments::registered、verify_declaration、verified 分别验证登记、声明与实际大小、SHA-256 和图像解码。备份 inventory 捕获整个登记表，含旧版、关闭稿和回收内容。
- example 同时验证学科、试题、修订，数据库有复合外键。available 通过成员关系核验可见性。旧路径仅解析 v1/v2 内容，v3 读取精确来源，补上三种版本的例题图片声明及实体验证。正文有无效引用时拒绝读取，不替换版本。
- 原 recover 只复核结构与正文文件，未复核可见性、例题和基线实物。先修为重新验证并提供 diagnose。草稿 seq 触发器拒绝回退和关闭后写。commit 在 immediate 事务内复核 expected_head 和 seq，插入修订与依赖，封存后回读再推进同范围指针。普通 IPC 由 editor_ipc::database 串行化，库切换冻结时不可写，不暴露 trusted。
- 原 close 依赖已存在 head。改成按 token、seq、个人活动状态关闭，最后一个未成篇会话才追加回收记录。scan 允许无头且已回收的主体，恢复仍需存在修订或活动稿。恢复按主键 operation 定位，触发器禁止重复或改写旧操作。已回收知识点须先恢复，未将其他讲解批量解封。
- 0011_lessons.sql 的 lesson_audit 检查同版同类前驱、日历日期、不得未来及倒退，有效期另受 CHECK 保护。补足 scan 的未来日期与到期日校验，读出 expires。按类别先取最大记录 ID 再判通过是否过期。日期基于 SQLite UTC。
- db/migrations.rs 对 10/11 校验对应迁移历史。backup.rs 的 prepare_candidate 先验证原版备份再独立升级，校验清单与快照。未改迁移、容器、正式启动或版本门禁。B.1 before/after 重新按键比较，42 张业务表 296 行及 9 文件完全相同，sqlite_sequence 不变，backup_record、schema_migration 各增一行，新增 12 表均空。

## B.1 断言定位

逐项读过 db/lesson_tests.rs。P 为 preservation，W 为 workflow，均为组合测试。没有 32 个独立测试函数。

|编号|真实断言或观察边界|
|---|---|
|1–4 P|新建验证版本，升级后核 application_id、规范化各表、附件和 PDF，旧库仍为 10|
|5–7 P|注入无效 SQL 后 inventory 完整，重复建库和重复候选失败，未来版本打不开。重复候选同时使用旧目标，未单独隔离失败原因|
|8–10 W|无头 list 为空、保存后指定 revision 回读、禁止改版及删除主体|
|11–12 W|公共首版派生，追加两版，默认个人，显式公共读取最新|
|13–15 W|来源、回退头、删封印、封存后加链接失败|
|16–17 W|错误归属、跨科、null、零、负数、超范围、缺失固定号逐个拒绝|
|18–20 W|隐藏图片、等长损坏、未登记附件、多余声明、路径和非法节点拒绝|
|21–23 W|竞争者失败类型为 Conflict，recover 保留冲突，乱序和迟到保存失败|
|24–25 W|过期、错前驱、倒退、争议、自动分列和新版本无审核。B.2 增加非法日期及到期日反例|
|26 W|先还原知识点仍为空，单独恢复后可见。重复恢复与回写历史失败|
|27–28 W|二次开库，逐表对照及八图逐件验证。部分保留关系是测试事务构造|
|29 P|独立解包原版，核版本和回滚|
|30–31 P|新 11 安装 v1 和三版 v2，校验四项登记|
|32 P|逐修订按版本走两条解码路径并核 ID|

测试前核对 build.rs、入口、夹具构造、子进程和备份链路，仅运行两条 --exact。dev009-fixtures.py 仅调用 make(small)。Windows 脚本限定新测试标识、受控进程、独立数据根及本机 WebView2 调试端口。文件对话框按 PID 和标题定位。未运行全量测试或受限的系统操作。
