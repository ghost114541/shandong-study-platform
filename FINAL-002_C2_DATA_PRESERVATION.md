# FINAL-002-C.2 数据保全

[增量白名单](final002c2-evidence/life/allowed.json)由 tests/c1c-check.py 的预期常量生成。四份卷对应 4 个 composition、30 个 composition_item。未列出的表不允许新增。原行须保持，唯一计数器例外 sqlite_sequence 在客户端另核每项等于相应最大 ID。快照位于 [life](final002c2-evidence/life)。

|阶段|修订数 / 文件数|允许变化及结果|
|---|---|---|
|empty → installed|0/0 → 32/5|包归属、题、原卷、区域、搜索、图片登记和包审计，新增三 PNG 两原卷|
|installed → read-only|32/5|检索、预览、打开、返回无变化|
|installed → personal|35/5|个人版一条、旧格式两题、审核一条、收藏、草稿、知识点、讲解固定例题及四份组卷|
|personal → printed|35/5|冲突拒绝和导出均无库内变化，发布 PDF 不属于附件|
|personal → upgraded|40/6|五个公共修订及投影、包记录、附件引用、原卷文件和区域等，新增一份修订原卷。原审核、组合项与草稿不变|
|upgraded → checked|40/6|读取无变化。九组 before/after 分别等于 personal 或 upgraded|
|upgraded → backed / restored|40/6|各仅多一条同 ID 的 backup_record。其余 56 表及六文件完全保留|
|restored → final|40/6|回读、检索、再导出包和四对双卷没有写业务内容|

b2.mjs 的 inventory 打开只读 SQLite，校验 integrity_check 为 ok、foreign_key_check 零行。逐表按主键和值分别散列，整数和 BLOB 保留类型，排序消除读取顺序差异，资源按相对路径、实物字节数和 SHA-256 对照。每次主链检查 57 表并核包暂存无残余文件。after-update.json 与 after-restore.json 完整相等。验收使用数据摘要，不交付还原容器。

[主链日志](final002c2-evidence/life4.txt)中原库备份已验证，SHA-256 为 81174918f63faa9801be709a2267e284a48352e6601ed43d6946ca66913c06c7。归档捕获写入完成标志之前的状态，恢复时该记录 verified=0、摘要为空、提示中断，原库 verified=1。该例外只接受特定记录与状态，未忽略整张表。C1C-R01 仍开放。

[检索](final002c2-evidence/search)分别核 initial、upgrade、before、restored 的只读窗口。检索夹具 37 题、44 修订，恢复仅备份表不同。raw 文件含逐行摘要。[打印](final002c2-evidence/print)按 seed、before、print-before 核原行保留，print-before、print-after 和 restart-after 完全相同，8 个实物资源未变。打印和检索夹具准备不套用主链的新增数。各窗口为实际检查点快照，不声称观察每条 SQL 或全部中间瞬态。
