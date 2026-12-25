# 数据保全与例外

[执行日志](final002c1c-evidence/client.txt)逐次记录文件摘要及阶段。[允许变化清单](final002c1c-evidence/allowed.json)列出每次新增表名和行数。比较范围是从空 Schema 11 目标库开始的完整生命周期，作者端 UI 造数与坏包文件制作不属于目标库。

|清单|表数|总行数（含技术行）|试题修订|实际资源|
|---|---:|---:|---:|---:|
|[空库](final002c1c-evidence/empty.json)|57|24|0|0|
|[安装](final002c1c-evidence/installed.json)|57|251|32|5|
|[个人数据](final002c1c-evidence/personal.json)|57|292|35|5|
|[升级](final002c1c-evidence/upgraded.json)|57|361|40|6|
|[最后拒绝](final002c1c-evidence/after-source.json)|57|361|40|6|
|[创建备份](final002c1c-evidence/backed.json)|57|362|40|6|
|[独立恢复](final002c1c-evidence/restored.json)|57|362|40|6|
|[重导出后](final002c1c-evidence/final.json)|57|362|40|6|

每次 inventory 先断言 integrity_check 为 ok、foreign_key_check 零行，再枚举 sqlite_schema 所有表。记录按主键列序计算的 SHA-256 和整行 SHA-256，无主键时用整行。保留整数与 BLOB 类型，文本列包括未经重排的原始 JSON。资源按 attachments、paper-pdfs 实际分片枚举字节数和 SHA-256，核对文件名。pack-staging 可留空分片目录，递归断言无暂存文件。成品另列在 pdf.json。没有把 SQLite 日志、WebView 缓存或备份本体当作题库资源。

安装新增三图两卷。个人准备新增 v1/v2 和 C01 个人版、模拟争议审核、三套组卷 13 个条目、收藏及文件夹、重点、知识点、讲解和草稿附件。升级只允许清单所列新增业务记录及一份新 PDF。旧行逐对保留，sqlite_sequence 单独校验三类序号等于对应表最大 ID。对重复和拒绝分别保存 before/after 同名清单，含序列在内严格相等。成功操作按阶段比较，拒绝逐次比较。

[升级回读](final002c1c-evidence/after-update.json)与[恢复回读](final002c1c-evidence/after-restore.json)全等。每轮对两版各 32 个公共引用逐一读取，27 个复用，共 37 个不同公共修订。余下 3 个是个人 C01 和本地旧格式两题。固定预览按整对象比较。草稿对象和附件不动，C10 当前版前移后 conflict 从 false 变 true，重启恢复仍为 true。

## 备份记录为何不同

源库创建成功后本条 verified=1、归档 SHA-256 为 0a27a829dae32c5481578f47b2e34ae6725525c292b9c126d6ad58a7bb3e9252。恢复目录不同，副本中同一 ID 的 verified=0，摘要为空，显示“备份中断，未完成验证。”。backup.rs 先插入未发布记录，再制作快照，最后只在源库写回成功状态。恢复启动把快照内待发布状态记为中断。这是可见的技术记录差异，提示可能引起误解，留待独立复核。未改写记录。两边相对升级库均只多这一行，原有备份记录逐行保留，恢复后重导出全清单不变。
