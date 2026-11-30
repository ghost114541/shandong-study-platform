# CONTENT-004-SCORE-01B 部分交付

**PARTIAL**。2026-11-30，专项分支 `content/content-004-score-safety`，授权基线 `d37202aff786fd6fb4d5d8229697894a92956dd9`。

| 检查点 | 进度 | 差额 |
| --- | --- | --- |
| 01B-1 | PARTIAL | Rust 和 TypeScript 模型、独立 v3 校验、Schema 10 合成候选和历史只读投影通过自动化。应用启动注册、受控隔离切换及完整故障矩阵待完成。 |
| 01B-2 | NOT TESTED | 编辑器、版本化草稿持久化、精确组卷确认、精确双 PDF、资源包 v2 和备份整合待完成。 |
| 01B-3 | NOT TESTED | 新版真实隔离库迁移、逐题勘误、原生 PDF 和重新核对均待执行。15 道已知题已处理 0 道。 |
| 01B-4 | NOT TESTED | 两款实体旧客户端拒绝测试、回退及新增数据恢复、最终应用备份、原生平台验收待执行。 |

模型以 0.01 分为单位。v3 原卷分值对象与自定义组卷值使用独立类型。证据随 v3 修订载荷保留，历史待核投影动态读取旧 JSON。未知整题只能从完整、已知且覆盖整题的结构化小问派生。部分小问未知时仍可表达整题已知分。非结构化计分明细可带证据保存为原卷标签。

当前正式应用入口仍使用 Schema 9 及 01A 的计分防护。Schema 10 候选仅在测试中注册，因为当前普通启动会在活动路径上直接运行注册的迁移。受控切换需在生产注册前完成。

C-P1-SCORE-01、CONTENT-004 继续开放。SCORE-A-P2-01 已补充两份遗漏脚本的哈希，脚本本轮待执行。SCORE-A-P2-02 和 SCORE-A-P2-03 待处理。实机 Mac、物理打印、历史附件及收藏的原生专项继续按各自测试状态登记。

[逐项矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md) · [测试结果](CONTENT-004_SCORE_01B_TEST_RESULTS.md) · [迁移记录](CONTENT-004_SCORE_01B_MIGRATION_REPORT.md) · [回退记录](CONTENT-004_SCORE_01B_ROLLBACK_REPORT.md)
