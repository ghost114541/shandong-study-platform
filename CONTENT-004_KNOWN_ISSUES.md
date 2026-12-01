# CONTENT-004 已知问题

## 2026-12-02 当前状态

- **C-P1-SCORE-01 OPEN。** 授权的真实副本已完成 15/15 纠错及 3 项历史组卷伴随核对。新固定组卷按原卷复算为 25.5 分。旧 18 分版本及两份失败 PDF 仍可追溯。630 道题的原卷分值继续待核。正式活动库升级等待网页端独立复验及单独授权。
- **SCORE-B-P1-02、P1-03** 的 15 道真实分值材料已完成 Windows 核对和正式 IPC 写入，等待独立最终复验。P1-08、P1-09 核心修复沿用网页端 **CONDITIONAL PASS**。
- **SCORE-B-P1-04、P1-05** 的真实迁移、候选损坏与重启检查已有实测。物理耗尽和两个指定历史 EXE 的独立 Windows 环境仍 **BLOCKED**。合成 Windows 系统打印准备、打开、取消及重放拒绝通过。实体纸张打印、实体 Mac 交互及系统打印仍未完成。
- **SCORE-01B PARTIAL，43 PASS、7 PARTIAL。** 本轮未发现新增 P0。CONTENT-004 保持开放。 [逐项差额](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md) · [脱敏证据与 SHA-256](poc-001b/output/score-01b-remaining/real-isolated-closeout.json)

## 历史问题检查点


- **SCORE-B-P1-06 与 P1-07 核心修复已获独立验收接收**。原合成 Windows 证据继续保留。
- **SCORE-B-P2-02 已关闭**。网页端独立复算确认历史 Git 原始及 Windows 工作区 SHA-256。 [复算细节](CONTENT-004_SCORE_01B_SOURCE_MAP.md)

- **SCORE-B-P1-09 Windows 合成回归通过，待独立复验**。后端阻止省略历史核验或复用旧证据重绑新来源。普通编辑、显式沿用及重新核验的实际 IPC 和 WebView2 证据已登记。
- **SCORE-B-P1-08 核心机制已获独立验收接收**。新一轮 Windows 合成回归通过合法更正区域后的草稿恢复和正式提交。原固定修订、定位及赋分均可读。
- **SCORE-B-P1-02、P1-03 PARTIAL**。历史占位独立核验、区域更正及精确 v2 来源往返已通过合成 Windows 验证。真实 15 道题仍禁止操作。
- **SCORE-B-P2-01 PASS，已关闭**。独立验收已确认混合换行差异及全部 21 个文件的证据哈希。P1-04 与 P1-05 核心机制和现有合成证据结论为 CONDITIONAL PASS，其余迁移闸门保留。

- **SCORE-B-P1-04 与 SCORE-B-P1-05**。前轮 Windows 12 点升级终止已验。本轮两款替代旧客户端拒绝真实待升级日志、Schema 10 库和备份以及有效 v2 包。两款指定留存 EXE 均有现存私人配置，本机缺少独立旧版运行环境。物理磁盘耗尽、实体原卷打印和 macOS 实机仍待验证。

> SCORE-01B 为 **PARTIAL**。C-P1-SCORE-01、CONTENT-004、真实私人库闸门及新增业务的网页端独立复验继续开放。[本轮差额](CONTENT-004_SCORE_01B_REPORT.md)

- **SCORE-B-P1-01** 双端模型已修复，11 个共享场景继续执行。正式精确组卷及输出增加本轮 Windows 合成验证。[验收矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md)

- **C-P1-SCORE-01 OPEN**。半分题组的原卷分值无法由现行整数模型表达，早期真实题卷和答案卷均曾将 7.5 分题组显示为 0。原固定组卷及失败成品保留。待核分值和已证明的占位继续登记。 [分值调查及方案](CONTENT-004_SCORE_MODEL_REVIEW.md)。SCORE-01A 用快照确认与无计分输出降低新导出风险。原卷精确计分、旧数据逐修订核验及后续批准仍开放。 [专项报告](CONTENT-004_SCORE_01A_REPORT.md)
- D-2、D-3 的建设指标达到 750 道和 45 套，D 内容建设独立结论为 CONDITIONAL PASS。2025 山东化学及政治配套同版完整答案、湖南政治以及其他资格待审核卷仍保留登记。2026 全国Ⅱ卷数学版本差异、2026 全国Ⅰ卷英语阅读 D 题号重复和 2026 全国Ⅰ卷语文转录差异都有对应证据。
- 应用内英语听力 BLOCKED。外部音频经原 SHA-256 核验。历史截图全量语义去重、人工审查、300 篇知识点讲解、广西地理与全国甲卷语文待核修订、另 8 道 B 题证据不足、两道历史地理争议及两条历史生物待核仍开放。
- 多知识点组合筛选、历史附件及收藏旧脚本阻断、Apple Silicon 实机、离线 WebView2 初装、Windows/macOS 正式签名、最低平台支持及 OID-004 继续开放。

[C 待审核内容](CONTENT-004_C_PENDING_CONTENT_REVIEW.md) · [历史问题](https://github.com/ghost114541/shandong-study-platform/blob/41fa4dadfd2729ea213a508f6a161fabb545446f/CONTENT-004_KNOWN_ISSUES.md)
