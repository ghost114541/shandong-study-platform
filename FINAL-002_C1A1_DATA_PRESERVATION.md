# FINAL-002-C.1-A.1 数据保全

最终成功轮使用独立应用标识 org.shandong-study.score-b-test-d71c06fa、临时 Tauri 配置、独立 Roaming/Local 与 WebView2 数据。客户端恢复新建的合成 Schema 11 备份。所有外部数据库取证连接均只读。未读取正式库。

[种子](final002c1a1-evidence/seed.json) → [准备](final002c1a1-evidence/before.json) → [最终](final002c1a1-evidence/after.json)。三个时间点各检查 57 张表，SQLite integrity_check 均为 ok，foreign_key_check 均返回空集。按主键列顺序及全行分别散列，整数与 BLOB 保留类型，无主键时以全行作键。[复算脚本](poc-001b/tests/c1a1-audit.mjs)逐对消耗相同键和行摘要，[结果](final002c1a1-evidence/audit.txt)列出每张变化表的净增量。

|区间|旧业务行匹配|变化表|旧资源匹配|最终资源|
|---|---:|---:|---:|---:|
|种子到准备|110/110|4|3/3|3|
|准备到最终|114/114|24|3/3|8|
|种子到最终|110/110|27|3/3|8|

准备阶段新增收藏集合、目标、成员和草稿各一行。业务阶段包括 30 道新题、37 个修订、7 份组卷、18 个组卷项及 2 个讲解修订。edit_draft 在两阶段都有变化。sqlite_sequence 单独校验，不当作不可变业务行。question_revision 从 3 到 40，lesson_revision 从 9 到 11，verification_record 保持 1，各阶段与实际最大 ID 相符。原审核记录未变。

原有 3 个资源逐项核对路径、长度和 SHA-256。新增 C10、C11、C14 合成 PNG 和 C04、C05 合成 PDF 与仓内文件字节数和摘要匹配。测试临时替换 C04 原卷、改变 C10 图片末字节、移走该图，分别观察摘要不符或缺失后复原。最终复读旧修订、固定组卷、讲解与收藏。公开摘要能复核行及资源变化，SQLite 实际检查由[客户端驱动](poc-001b/tests/b2.mjs)运行，摘要本身不能重跑 SQLite 检查。
