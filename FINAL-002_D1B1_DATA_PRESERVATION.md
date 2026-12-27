# 数据保全实测

## 全新 11 和业务闭环

[初始快照](final002d1b1-evidence/continued/fresh.json)含 57 表。非空仅 schema_migration 11 行、subject 9 行、knowledge_point 2 行和 favorite_collection 1 行。12 张 lesson 系列表全空，无题目或讲解正文。参考 DDL 和迁移由内存库生成。默认数据逐表检查，仅对迁移 applied_at 和默认收藏夹两列时钟值核格式及关系。实际时间和迁移摘要另存 [history](final002d1b1-evidence/continued/history.json)，重启不豁免时间。

[业务后](final002d1b1-evidence/continued/before.json)与[真实重启](final002d1b1-evidence/continued/restart.json)全表行摘要一致。[原讲解与组卷](final002d1b1-evidence/continued/saved.json)与 readback、restored、rollback-read 一致。已确认收藏、搜索以及当前修订 2 和固定修订 1。

[备份登记](final002d1b1-evidence/continued/registration.json)只有本次 backup-328YUm。源库归档后 verified=1、file_count=1、archive_sha256 为 6217074dde90c11b74c4275b831ed84492b32f3c12577c6adca62da4b66cf1cf、error 为空。归档生成时该行尚未回填，恢复副本 verified=0、file_count=0、摘要为空。reject_interrupted_backups 只把“备份尚未发布。”改成“备份中断，未完成验证。”。ID、时间、标签等其余字段一致。离线检查按完整字段重算两份行摘要，无整表豁免。回退后全表等于 backed。

## 已有 9、10、11

- [非空 Rust 夹具](final002d1b1-evidence/continued/r5-d1b1_populated_preservation.txt)按相应版本构建，包含公共及个人修订、审核、固定组卷、收藏、草稿、图片、原创 PDF、JSON 和已验证备份。两次 open_active、资源包维护、中断备份检查。hold_upgrade_state 使用完整 fingerprint，含每个 SQLite 值的类型及原始字节、历史、序列和登记。并双向比较目录所有文件名和 SHA-256，包括整个主文件、questions.json、锁、图片和 PDF。三版均零差异。
- [客户端回归](final002d1b1-evidence/continued/richui2.txt)通过原生文件选择恢复三个测试归档。Schema 9、10 分别 45 表，11 为 57 表。逐表记录主键和全行摘要，含 sqlite_sequence、旧登记、图片与 PDF 实物。existing-N 与 existing-restart-N 完全一致。每组最后整库回退同一初始 11。恢复的本次未完成登记与既有已验证源记录按上文语义区分。
- [异常原件](final002d1b1-evidence/continued/r5-negatives.txt)对预先存在的顶层及控制文件核身份和 SHA-256，保留残件。1–8 活动文件逐字节不变。空资源目录与单独 WAL 分测，未执行系统权限实验。

Node 摘要比较带类型的行内容，不解析再重排 JSON 字符串。Rust 原始指纹和文件字节比较另行覆盖。运行 [离线检查](poc-001b/tests/d1b1-check.py) 可复核已提交摘要。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# 数据保全范围

唯一运行输入是独立测试标识下的空起点。未导入题库、备份、讲解或资源。基线应用自行创建 Schema 9，退出后保留配置与残件，未修复或删除。探针记录文件名和版本，未读取正式活动库。无正式数据参与。

|要求|本次证据|
|---|---|
|11 的历史、57 表、12 空表、默认数据、完整性及外键|NOT RUN。基线 9 不能替代。|
|既有库逐行、原始 JSON 字节、迁移时间、自增序列、备份登记、固定组卷及修订、收藏草稿审核|NOT RUN。未启动既有库。|
|资源双向枚举、身份与摘要、负例及启动维护差异|NOT RUN。文件名记录不构成保全通过。|

无新增白名单或整表豁免。后续沿用 [D.1-A 保全方案](FINAL-002_D1A_DATA_PRESERVATION.md)。
