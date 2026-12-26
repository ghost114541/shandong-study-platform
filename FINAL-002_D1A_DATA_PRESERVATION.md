# D.1-A · 逐阶段允许变化清单

两段各建一套账。9→10 成功并重启后重新采 10 的起点，不拿旧 9 的备份替代。只允许下列变化，任一缺证、漏表、漏文件或额外差异均拒绝。禁止通配忽略 backup_record、lesson* 或 sqlite_sequence。

## 快照与登记

|快照|比较基准及唯一允许差异|
|---|---|
|S0 确认后、创建备份前|已保存草稿，源库业务静止。先拒绝 pending_cleanup、包异常、遗留“备份尚未发布。”，取全表、结构和文件基线。|
|B 归档解出的只读原始快照|相对 S0 仅多本次 id 的 backup_record。format_version 对应现协议，full、源版本、受控文件名、实际创建时间，verified=0、archive_sha256=NULL、file_count=0、error=“备份尚未发布。”。先核 manifest 内 DB 和成员原始 SHA，再允许打开副本。|
|S1 发布后源库|相对 B 仅该行 verified=1、archive_sha256=归档实算值、file_count=清单计数、error=NULL。版本、历史、序列、资源全同 S0。失败可无新行或仅新增本次未验证失败行；已成功发布后后续步骤失败仍保留验证记录。|
|C0 解包后迁移前|对 B 零逻辑差异，含本次未发布行。独立恢复另用空目录，不能与候选同根。|
|C1 迁移后、登记及重启前|对 C0 仅允许下表 DDL、版本和一条历史。与 S1 另核本次登记字段差异。登记后到指针提交前双方各自全指纹必须等于登记值。|
|A0 已切换、维护前|对 C1 零逻辑差异，旧根对 S1 零差异。指针和锁不属于业务表。|
|A1 启动维护后|对 A0 只允许本次行 error 变为“备份中断，未完成验证。”，其余字段仍是快照值。独立恢复 B 后同理。不得把候选登记当作源备份失败或回填伪验证。C1C-R01 提示问题另跟踪。|
|后续业务及再备份|每次编辑前后另取基线，先封存 A1。新备份使用新 id 重复 B/S1 规则，旧登记含上一段中断提示不可再改。|

## 分段白名单

|对象|9→10|10→11|
|---|---|---|
|应用号与版本|0x53484431 不变，仅 user_version 9 到 10|同号，仅 10 到 11|
|schema_migration|旧 1–9 全字段不变，追加 10 exact_scores|旧 1–10 全字段不变，追加 11 lessons|
|DDL|仅新增 historical_score_v10 视图，v1/v2 整题和小问整数分投影 ×100，零分和正分分列状态，不回写 JSON|完整保留该视图，仅新增下列 12 张空表及 0011 定义的约束、自动索引、显式索引和触发器|
|旧业务表、资源和序列|全部零差异|全部零差异，禁止预填讲解、审核、草稿或新序列行|

迁移记录追加项核名称、版本、内置 SQL 统一换行后的 SHA-256、实际 applied_at，旧时间戳逐值比较。参考对象按对应历史 SQL 在内存重建，逐对象比较 type/name/tbl_name/sql，另登记统计对象差异，禁额外 DDL。11 精确集合为 lesson、lesson_revision、lesson_seal、lesson_head、lesson_choice、lesson_image、lesson_example、lesson_link、lesson_review、lesson_draft、lesson_draft_image、lesson_trash。核不可变修订、封存后引用、固定例题、审核链、草稿和回收约束。新建空库另对全量迁移参考默认行核验，不套升级增量。

## 比较实施要求

- 由 sqlite_schema 枚举所有表，校列序、类型和主键。逐表按主键和值比，另以类型标签、长度、整数、浮点位、原始文本和 BLOB 字节编码做行 SHA-256，多重集排序保留重复次数，报告缺失、增加、同键变更。无主键按多重集。摘要用于定位，不得只比行数、抽样或反序列化后 JSON。保留完整单库指纹；跨版本另算按源参考表集合投影的摘要，本次登记与历史单独逐字段验证。不能用两库交集掩盖丢表。
- 覆盖 subject、question、question_part、question_duplicate、question_revision.content_json 原字节和内容版本、公共/个人/历史指针、verification_record、注释标签、检索文本、paper、question_occurrence、paper_region、paper_file、用户元数据、favorite_collection/target/member 与重点、composition/item 固定修订、原分和组卷分、edit_draft、draft_attachment、trash_item、knowledge_point、knowledge_alias、question_knowledge、attachment、revision_attachment。全量 pack 表含身份、操作、版本、文件、归属、隐藏与关联历史。未列名表仍按全量规则。
- sqlite_sequence 比 name、seq 和重数，连已删记录留下的高水位也不改，不按 max(id) 重置。所有旧 backup_record 包括失败历史逐字段保留。资源包启动维护引起变化也要阻断并解释，不按整列豁免。
- 合并 attachment、paper_file、pack_file 图片/PDF 登记，按相对路径、类型、字节数、SHA-256 核实物及引用，再独立遍历 attachments、paper-pdfs 双向对账。questions.json 有无和字节一致。未登记孤儿、缺失、额外文件、冲突或不可读均停止，原地保留。锁、控制记录、归档及 SQLite 边车另列，不能拿 WAL 或主文件物理哈希代替逻辑一致。
- 每个可读阶段在一致快照执行 integrity_check 唯一 ok、foreign_key_check 零行、版本与历史、verify_library 对应登记及资源检查，11 加 scan。损坏负例记录首个拒绝点，无法执行的检查标 BLOCKED。验收材料仅脱敏合成摘要、差异和证据路径。
