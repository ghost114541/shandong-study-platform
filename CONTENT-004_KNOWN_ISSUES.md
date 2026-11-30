# CONTENT-004 已知问题


- **SCORE-B-P1-06 与 P1-07 Windows 合成复测通过，待独立复核**。真实 IPC 延迟下冻结编辑与导航，保存失败保留输入。正常和异常退出均恢复精确草稿。旧入口不能使用 v3 草稿令牌关闭草稿，精确提交与明确放弃保留各自的事务规则。
- **SCORE-B-P2-02 已复算，待独立复核**。Git 原始和 Windows 工作区 SHA-256 均已复现。两处差异各为文件末尾额外一个 CR 字节。 [复算细节](CONTENT-004_SCORE_01B_SOURCE_MAP.md)

- **SCORE-B-P1-02 PARTIAL**。Schema 10 的 v3 新建与追加事务已验证登记 PDF、版本、页码、出现关系与真实字节哈希。历史占位在缺少独立核验记录时拒绝入库。占位核验管理及资源包 v2 仍待接入。
- **SCORE-B-P1-03 PARTIAL**。v3 保存由后端生成不可变来源快照。旧修订读取使用保留的区域与 PDF 哈希，更正当前区域不会改写旧证据。精确固定组卷和正式双 PDF 已通过 Windows 合成验证，资源包往返待完成。
- **SCORE-B-P2-01 PASS，已关闭**。独立验收已确认混合换行差异及全部 21 个文件的证据哈希。P1-04 与 P1-05 核心机制和现有合成证据结论为 CONDITIONAL PASS，其余迁移闸门保留。

- **SCORE-B-P1-04 与 SCORE-B-P1-05** 已实现跨重启状态校验。受控升级按物理库锁和 SQLite 写入保护提交指针，状态变更时保留两个库和升级备份。真实库仍禁止升级，专项 Windows 12 点实际终止矩阵已执行。旧配置、数据和备份已通过两款实际旧版的拒绝测试。物理磁盘耗尽和非 Windows 实机验收待完成。

> SCORE-01B 为 **PARTIAL**。C-P1-SCORE-01、独立历史占位核验、v2 资源包协议和私人库闸门继续开放。[本轮差额](CONTENT-004_SCORE_01B_REPORT.md)

- **SCORE-B-P1-01** 双端模型已修复，11 个共享场景继续执行。正式精确组卷及输出增加本轮 Windows 合成验证。[验收矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md)

- **C-P1-SCORE-01 OPEN**。半分题组的原卷分值无法由现行整数模型表达，早期真实题卷和答案卷均曾将 7.5 分题组显示为 0。原固定组卷及失败成品保留。待核分值和已证明的占位继续登记。 [分值调查及方案](CONTENT-004_SCORE_MODEL_REVIEW.md)。SCORE-01A 用快照确认与无计分输出降低新导出风险。原卷精确计分、旧数据逐修订核验及后续批准仍开放。 [专项报告](CONTENT-004_SCORE_01A_REPORT.md)
- D-2、D-3 的建设指标达到 750 道和 45 套，D 内容建设独立结论为 CONDITIONAL PASS。2025 山东化学及政治配套同版完整答案、湖南政治以及其他资格待审核卷仍保留登记。2026 全国Ⅱ卷数学版本差异、2026 全国Ⅰ卷英语阅读 D 题号重复和 2026 全国Ⅰ卷语文转录差异都有对应证据。
- 应用内英语听力 BLOCKED。外部音频经原 SHA-256 核验。历史截图全量语义去重、人工审查、300 篇知识点讲解、广西地理与全国甲卷语文待核修订、另 8 道 B 题证据不足、两道历史地理争议及两条历史生物待核仍开放。
- 多知识点组合筛选、历史附件及收藏旧脚本阻断、Apple Silicon 实机、离线 WebView2 初装、Windows/macOS 正式签名、最低平台支持及 OID-004 继续开放。

[C 待审核内容](CONTENT-004_C_PENDING_CONTENT_REVIEW.md) · [历史问题](https://github.com/ghost114541/shandong-study-platform/blob/41fa4dadfd2729ea213a508f6a161fabb545446f/CONTENT-004_KNOWN_ISSUES.md)
