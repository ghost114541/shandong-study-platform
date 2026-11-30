# CONTENT-004 已知问题

- **SCORE-B-P1-04 与 SCORE-B-P1-05** 已实现跨重启状态校验。受控升级按物理库锁和 SQLite 写入保护提交指针，状态变更时保留两个库和升级备份。真实库仍禁止升级，专项进程终止矩阵、旧客户端和非 Windows 实机验收待完成。
- **SCORE-B-P2-01** 已复算。实际 Windows 文件第 27 行采用 CRLF，其余 26 行采用 LF。仅归一化该 CRLF 后即与 Git 原始 blob 逐字节相同。专项与全量 TypeScript 回归均已重跑。

> SCORE-01B 为 **PARTIAL**。C-P1-SCORE-01、原卷打印及分值输入状态问题继续开放。[本轮差额](CONTENT-004_SCORE_01B_REPORT.md)

- **SCORE-B-P1-01** 双端模型已修复，正式业务回归待测。**SCORE-B-P1-02 PARTIAL**，不可变修订的后端来源结构绑定已验证，写入、资源包及历史占位独立核验仍待完成。[验收矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md)
- **SCORE-B-P1-03 OPEN**。精确修订读取仍依赖当前可更正的 `paper_region`。正式精确计分前，须在不可变修订中绑定当时的出现关系、原卷版本及哈希、页码和区域，并在读取时校验绑定的资源。需要实测重定位后的旧修订与固定组卷保全、篡改拒绝和资源包往返。[专项报告](CONTENT-004_SCORE_01B_REPORT.md)

- **C-P1-SCORE-01 OPEN**。半分题组的原卷分值无法由现行整数模型表达，早期真实题卷和答案卷均曾将 7.5 分题组显示为 0。原固定组卷及失败成品保留。待核分值和已证明的占位继续登记。 [分值调查及方案](CONTENT-004_SCORE_MODEL_REVIEW.md)。SCORE-01A 用快照确认与无计分输出降低新导出风险。原卷精确计分、旧数据逐修订核验及后续批准仍开放。 [专项报告](CONTENT-004_SCORE_01A_REPORT.md)
- D-2、D-3 的建设指标达到 750 道和 45 套，D 内容建设独立结论为 CONDITIONAL PASS。2025 山东化学及政治配套同版完整答案、湖南政治以及其他资格待审核卷仍保留登记。2026 全国Ⅱ卷数学版本差异、2026 全国Ⅰ卷英语阅读 D 题号重复和 2026 全国Ⅰ卷语文转录差异都有对应证据。
- 应用内英语听力 BLOCKED。外部音频经原 SHA-256 核验。历史截图全量语义去重、人工审查、300 篇知识点讲解、广西地理与全国甲卷语文待核修订、另 8 道 B 题证据不足、两道历史地理争议及两条历史生物待核仍开放。
- 多知识点组合筛选、历史附件及收藏旧脚本阻断、Apple Silicon 实机、离线 WebView2 初装、Windows/macOS 正式签名、最低平台支持及 OID-004 继续开放。

[C 待审核内容](CONTENT-004_C_PENDING_CONTENT_REVIEW.md) · [历史问题](https://github.com/ghost114541/shandong-study-platform/blob/41fa4dadfd2729ea213a508f6a161fabb545446f/CONTENT-004_KNOWN_ISSUES.md)
