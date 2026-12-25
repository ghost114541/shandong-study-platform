# C.1-B 合成数据保全

独立 debug 标识、Roaming 与 Local 配置、WebView 目录、恢复根和附件分片。tests/b2.mjs 在启动前核对可执行文件嵌入配置及标记，恢复后限制根路径。外部 SQLite 全程只读。未访问正式活动库。未调整 Schema 11、迁移或审核规则。

| 时点 | 表数 | 业务行 | 资源 | integrity_check | foreign_key_check |
|---|---:|---:|---:|---|---:|
| [seed](final002c1b-evidence/seed.json) | 57 | 117 | 3 | ok | 0 |
| [before](final002c1b-evidence/before.json) | 57 | 121 | 3 | ok | 0 |
| [print-before](final002c1b-evidence/print-before.json) | 57 | 368 | 8 | ok | 0 |
| [print-after](final002c1b-evidence/print-after.json) | 57 | 368 | 8 | ok | 0 |
| [restart-after](final002c1b-evidence/restart-after.json) | 57 | 368 | 8 | ok | 0 |

按表枚举主键与完整行，整数及二进制显式编码，排序后比较 SHA-256。业务计数排除 sqlite_sequence，打印阶段全量相等检查包含它。附件与原卷逐一校验文件名对应 SHA-256 和长度。种子 117/117、加入收藏及草稿后 121/121 旧行均在打印前原样存在，原资源 3/3。新增样本、版本、固定组卷及来源属于测试准备。两次打印后各自与打印前 368/368 行及 8/8 资源完全相等，覆盖历史修订、审核、收藏、草稿、讲解、固定项等，空表也比较。备份、数据库及配置不提交。

T19 仅对隔离合成副本进行临时故障注入，finally 恢复并复核。公共更新由 Rust 夹具预置，个人更新由客户端执行。PDF 输出单列，不计入内容资源。
