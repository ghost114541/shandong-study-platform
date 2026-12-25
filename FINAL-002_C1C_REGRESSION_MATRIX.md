# C.1-C 逐项回归

开发侧按本轮 T01–T30 口径记录。自动化经真实客户端 IPC 执行。证据相对 [final002c1c-evidence](final002c1c-evidence/) 目录。client.txt 含实测冲突消息、阶段摘要和重导出摘要。每次拒绝都另调用 install_resource_pack，确认无有效选择且返回 conflict。before/after 文件后缀对应下表。

|项|结果|断言与证据|
|---|---|---|
|T01|PASS|九科、32 记录，首版协议 2、内容 3，清单与独立解包一致，10 个成员。author.txt、first-ipc.json|
|T02|PASS|空库版本 11，question=0，安装返回非重复、32 新题。empty.json、first.png、installed.json|
|T03|PASS|C01–C16 含两个 C07，17 题 16 问。作者回读与 expected.json 对照 1.0.0.json，内容与来源逐字段一致。|
|T04|PASS|C01/02/03/08/09 的标签、填空、选项、候选句及 L1–12 全对象一致。author.txt、1.0.0.json|
|T05|PASS|C07a/b 各自材料完整，C06 修订后 long 不变。1.0.0.json、1.1.0.json|
|T06|PASS|C16/tank 两端条件保留。C04 两版、C05 的页、矩形和题号反查一致。after-restore.json locations、fixed-paper.pdf|
|T07|PASS|C04 公式、C10 表格与三图声明一致，读取字节长度与资源 SHA 匹配。installed.json、pdf.json|
|T08|PASS|所有小问 ID、顺序、题面、答案解析深比较，C13 r2 顺序反转且旧版不动。两版 JSON|
|T09|PASS|C04 125+175→150+175，C05 25+未知，Z known_zero 及证据保留。after-update.json、scored-answers.pdf|
|T10|PASS|本地 v1/v2 与包内 v3 同组，四题固定，混合卷总分 18.2。book.json mixed、mixed-paper.pdf|
|T11|PASS|重复选择 1.1.0 得 already_installed=true，不能二次提交，before/after-next 清单全等。|
|T12|PASS|同 1.0.0 改显示名，不同清单被拒。before/after-same|
|T13|PASS|合法前驱安装，新增 5 修订、27 复用，1 份新 PDF。next-ipc.json、next.png|
|T14|PASS|错误前驱 0.9.0、升级后再选 1.0.0 分别拒绝。badbase、first|
|T15|PASS|独立 unrelated 包仅占用 C01，触发跨包冲突。other|
|T16|PASS|等长改写 questions.jsonl 不改摘要，SHA-256 不匹配。digest|
|T17|PASS|删除一项图片，清单与 ZIP 数量不符。missing|
|T18|PASS|重算成员摘要后伪造 C04 来源页仍被拒，另测 r1 绑定不同内容被拒。source、clash|
|T19|PASS|current_exact_revision 始终为个人 C01 全对象。after-update/after-restore.json user|
|T20|PASS|list_revisions 选择公共 r2 独立读出 A，原版 B 仍可读，五条新基线均指向各自旧版。old、latest|
|T21|PASS|三套 preview_composition 在升级、恢复后与 book.json 全等，含 identity。|
|T22|PASS|本地讲解固定 C01 首版，恢复展开仍为 B 和原解析。knowledge.png、restored-lesson.png|
|T23|PASS|收藏重点为真、集合 ID 存在、知识点关联保留，成员行摘要不变。after-restore.json、personal.json|
|T24|PASS|C10 草稿载荷、附件、基线保留，冲突按当前版本变化，恢复后仍冲突。beforeDraft、drafts、draft_attachment|
|T25|PASS（限定）|题面搜索蓝漆、个人标记、水箱、表头命中，阅读与答案解析、原卷定位实读。hits、locations、restored-lesson.png。仅答案或解析关键词两次均无命中，C0-04 仍开放。|
|T26|PASS|两版重新导出与原始包 SHA-256 分别相同，独立检查成员集合与私有标记。client.txt|
|T27|PASS|源库备份已验证、预检 11、确认恢复、重启后目录不同。client.txt、backed/restored.json，技术例外见保全报告。|
|T28|PASS|恢复后双版本逐字段回读、个人版及固定对象相等，历史业务行摘要全保留。after-update/after-restore.json|
|T29|PASS|三组双卷 15 页，按预览核对顺序、答案隔离、图像像素、公式、计分和跨页。pdf-check.txt、pdf.json、pages/|
|T30|PASS|全部阶段 57 表，9 对重复或拒绝清单全等，成功差异符合 allowed.json。client.txt、final.json|

T25 中题面检索与答案解析回读已执行。独立答案解析关键词检索能力为 PARTIAL，不把默认题面搜索计作该能力通过。
