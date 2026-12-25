# FINAL-002-B.2.1 合成数据保全

同一隔离标识，专项与 B.2 分别从种子恢复到独立目录。Node 只读打开客户端确认属于测试根的数据库，核验 integrity_check 与 foreign_key_check，按主键或无主键时按整行计算摘要。整数和二进制带类型标记，行对排序。附件、PDF 按实际字节数和 SHA-256 核验文件名。另以 Python 对公开 JSON 做键集合与行对差集复算，含自增行的预期哈希。未读取正式配置、活动库或上传备份。

|窗口|表数|总行数（含系统表）|文件数|核对结果|
|---|---:|---:|---:|---|
|专项[修复前](final002b21-evidence/special-before.json)与[修复后](final002b21-evidence/special-after.json)|57|407 → 415|12|6 张讲解表只追加，自增表一行变化|
|专项[备份前](final002b21-evidence/special-prebackup.json)与[恢复后](final002b21-evidence/special-restored.json)|57|415 → 416|12|仅 backup_record 5 → 6|
|B.2 [备份前](final002b21-evidence/core-before.json)与[恢复后](final002b21-evidence/core-after.json)|57|449 → 450|13|仅 backup_record 5 → 6|

## 修复窗口

先建立固定例题对照、个人原稿和公共版审核样本，再经 IPC 回收 table 和 sub。两次修复快照均在这两项被回收时采集。暂移图片、修复和还原图片在两次采集之间完成。之后经 IPC 恢复回收项，再做重启和备份。各窗口单独比较，避免把夹具变化计入修复。

- lesson_draft 12 → 14，新增已提交副本和竞争会话。旧稿原行、图片关联、令牌、序号、正文不变。个人头推进后 conflict 为动态计算值。
- lesson_revision 与 lesson_seal 各 10 → 11，lesson_head 9 → 10，lesson_choice 7 → 8，lesson_example 4 → 6。已有行全部保留。新个人修订保留两项有效固定题，旧版引用完整。sqlite_sequence 仅 lesson_revision 10 → 11。
- 其余表和文件逐项相同，包括正式历史、审核记录、题目版本、资源登记、组卷、收藏及资源包。公共版经 scope 和明确 revision 两种读取均与修复前一致。新修订 reviews 和 effective 均为空。
- 恢复后再次读取新旧修订、保全原稿、冲突副本和定版讲解。原资源缺失期间历史版继续拒读，修复副本不会修复物理缺图。备份覆盖资源复原后的状态，未宣称缺文件也能完整备份。
