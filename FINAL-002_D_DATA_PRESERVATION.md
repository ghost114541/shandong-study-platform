# 允许变化与数据保全

[离线复算日志](final002d-evidence/check.txt)对应 46 个快照。首次空库只有 45 张表，其余 45 次均为 57 表。驱动核对应用根、以 readOnly 打开 study.sqlite3，逐次要求 integrity_check=ok、foreign_key_check 零行。整数、二进制显式编码，主键和值分别 SHA-256，排序后比较。实际遍历 attachments 与 paper-pdfs，按分片相对路径、长度、文件名及实物 SHA 核验。空库允许资源目录未建立。导出文件另查，不当库内资源。

## 主链

[预期增量](final002d-evidence/life/allowed.json)来自 c1c-check.py 的既有常量。未列增量为零，每条原行必须保留。唯一可变计数表 sqlite_sequence 逐快照限定四种自增表并核最大 id。以下阶段名对应 life 下 JSON。

|比较|允许的变化和实测|
|---|---|
|empty → installed|32 修订、题和搜索投影、试卷与区域、包归属与记录，3 图 2 PDF|
|installed → read-only|零，含预览和返回|
|installed → personal|+3 修订含两旧格式、1 审核、收藏及夹、草稿、知识点及关联、讲解与固定例题、4 卷 30 项，文件不变|
|personal → printed|零，导出与冲突不写业务库|
|personal → upgraded|+5 公共修订、投影、附件依赖、包历史、出现与区域及 1 份新 PDF。旧审核、固定引用、收藏、草稿和讲解均保留|
|upgraded → checked|零。same、badbase、clash 分别等于 personal，next、first、other、digest、missing、source 分别等于 upgraded，逐对比较操作前后|
|upgraded → backed 或 restored|仅 backup_record 各增同一 ID 行，其余 56 表及 6 文件一致|
|restored → final|40 个修订、6 文件、57 表全部相同。两次 inspect 业务对象一致|

[主链日志](final002d-evidence/life.txt)归档 SHA-256 为 47f0a05106719abef68bb89860a13d6495f7b22625a5a1341c6b1f1f468b5ff1。源记录 verified=1，恢复记录因快照时序 verified=0、摘要为空、显示中断。该条保留 C1C-R01，未豁免历史备份行。

## 辅助副本

[补充白名单](poc-001b/tests/daily-check.py)据试跑建立，核对最终独立复跑。每次恢复按新根建基线，不把替换整个夹具当作行增量。下列增量含计数器新增行。

- lesson/seeded → end 允许讲解稿、审核、封存、例题、关系、回收、关联题新版及新图等增 57 行，12 个资源变 13 个。
- author/seeded=seed，至 before 增 4 行收藏与草稿，至 end 再增 156 行，含 32 个试题修订和制包输入，新增 3 图 2 PDF。其后制包使用临时恢复副本，主链从 empty 起算。
- search 的 initial、upgrade、before、restored 各自只读窗口为零变化。首次至升级另含 1 个人修订。恢复 life 归档后创建检索夹具增 22 行，随后独立备份恢复只多 1 条备份记录。由 raw 行摘要复算简表。
- daily/initial 与 life/restored 相同，版本切换、双向定位与收藏阅读后仍相同，末尾仅新增 1 个知识点和 1 个关联。

[PDF 核验](final002d-evidence/life/pdf.json)与 [日志](final002d-evidence/pdf.txt)覆盖 16 份 54 页次，复算 A4、页号、边界、文字及图像和绘制信息。仅归一化创建与修改时间后比较 8 对文件，另比 27 对渲染摘要与有序文字。抽看综合题卷第 3 页和答案卷第 5 页，电路图、表格与小问对应。整题暂无答案与小问实际有答案并列，建议优化提示。未逐页人工验收。实测只覆盖检查点，不证明瞬时状态、掉电或正式库存安全。
