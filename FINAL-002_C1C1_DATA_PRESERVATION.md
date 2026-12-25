# 检索数据保全

独立测试标识 org.shandong-study.score-b-test-c1c1fa83。tests/b2.mjs 在启动前核对 EXE 内嵌配置、独立目录和测试标记，使用单独的 WebView 数据目录。root 校验 IPC 返回目录属于此标识，inventory 只读打开该目录下的 SQLite。合成安装、升级、造数、回收、备份和恢复均在检索比较区间之外。未访问正式活动库。

每个端点执行 integrity_check = ok、foreign_key_check 零行。枚举 sqlite_schema 所有表，整数以带类型的十进制字符串存储，BLOB 按十六进制，逐行计算主键和整行 SHA-256，无主键时用行内容。排序后对 JSON 行摘要数组再做 SHA-256。提交表名、行数、摘要及 attachments、paper-pdfs 下实际文件大小与 SHA-256，核对文件名。原始逐行摘要和可恢复库不入库。下表每组在检索前后分别比较 57 张表及全部资源。

|区间|前后快照|修订数|实际文件|差异|
|---|---|---:|---:|---|
|安装 1.0.0|[前](final002c1c1-evidence/initial.json) / [后](final002c1c1-evidence/initial-end.json)|32|5|0|
|个人版及 1.1.0 升级|[前](final002c1c1-evidence/upgrade.json) / [后](final002c1c1-evidence/upgrade-end.json)|38|6|0|
|混合库 IPC 与 GUI|[前](final002c1c1-evidence/before.json) / [后](final002c1c1-evidence/after.json)|44|6|0|
|备份恢复重启后|[前](final002c1c1-evidence/restored.json) / [后](final002c1c1-evidence/restored-end.json)|44|6|0|
|性能 2,000|[前](final002c1c1-evidence/start2000.json) / [后](final002c1c1-evidence/end2000.json)|2,000|0|0|
|性能 10,000|[前](final002c1c1-evidence/start10000.json) / [后](final002c1c1-evidence/end10000.json)|10,000|0|0|

混合库共 37 题，其中 1 题在回收站。审核、草稿、3 份组卷及 13 项固定引用、讲解例题、44 行检索投影、3 个附件和 3 个 PDF 均纳入比较。跨备份操作比较 before 与 restored，仅 backup_record 从 2 行增至 3 行，其他 56 表及 6 文件一致。此差异不属于检索写入。C1C-R01 状态提示留 FINAL-005。

[离线核验结果](final002c1c1-evidence/offline.txt)可复算发布摘要的一致性。SQLite 完整性及文件原始字节需按复现说明重新跑隔离库。
