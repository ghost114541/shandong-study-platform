# 迁移与客户端备份保全

## 迁移

重新核对历史 B.1 和本轮重新生成的 Schema 10 输入。两次各自比较，未要求两次随机 ID 和时间相同。旧 42 张业务表 296 行逐键逐行一致，9 件资源相同。另有 sqlite_sequence 不变，schema_migration 从 10 到 11，backup_record 从 3 到 4，均保留全部旧行。12 张 lesson 系列表初始为空。原目录仍为 10，独立候选为 11。对合法 10 解包后注入失败 SQL，回滚清单一致。新建 11 安装一个 v1 和三个 v2 版本。

[本次迁移前](final002b2-evidence/migration-before.json) · [迁移后](final002b2-evidence/migration-after.json)。Rust inventory 对 SQLite 值按类型编码，实数使用位模式，文本和 BLOB 分别哈希。按 PK 列序算键摘要，无主键用整行，按摘要对排序，数组长度为行数。文件按相对路径记录大小及 SHA-256。

## 真实客户端

tests/b2.mjs 调用 create_backup，原生文件对话框选择新文件，preview_restore、confirm_restore 后关闭再启动，断言目录不同、Schema 11。只在已确认属于独立应用的目录用 node:sqlite 只读取证。两端 integrity_check 为 ok、foreign_key_check 为空。每表 count 与 rows 列出按主键序的 SHA-256、逐行 SHA-256，整数用带标记的十进制字符串，BLOB 用带标记的十六进制，其他值按 JSON，列按表定义顺序，无主键回退整行。文件以相对路径为键，核大小、SHA-256 及内容寻址文件名。

|对象|结果|
|---|---|
|57 张表（含内部序列）|449 → 450 行。56 表逐键逐行相同，backup_record 5 → 6，原五行逐行相同|
|讲解|9 个主体含一次放弃创建，14 修订、14 封印、10 个头、8 个选择，均相同。主体数不作可读篇数|
|历史与依赖|1 条审核、16 个含关闭状态的会话、3 条回收操作、15 条例题、5 条链接、8 条修订图片关系、9 条草稿图片关系一致|
|原有数据|题目、修订、原卷、页区、收藏及重点、固定组卷与条目、题目草稿、包登记均在全表对照中|
|资源|6 个图片文件和 7 个 PDF 全部相同|

唯一差异在拍快照前插入的 round.knowbackup 记录。快照内该行尚未发布，重启按既有 reject_interrupted_backups 处理。断言恢复库有且仅有一条该文件名、Schema 11、verified=0 的记录。未将此字段当作备份验证成功标志，实际验证依据为预检、第二目录重启和逐行核对。T40 再次编辑发生在比较结束之后。

[备份前](final002b2-evidence/before.json) · [恢复后](final002b2-evidence/after.json) · [文件与构建摘要](final002b2-evidence/hashes.txt)
