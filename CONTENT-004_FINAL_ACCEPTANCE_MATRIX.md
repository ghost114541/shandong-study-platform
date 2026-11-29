# CONTENT-004 全阶段验收准备

**PARTIAL，待网页端独立验收。** 最终自测依据为实际恢复后的 D 部分活动库。原始阶段编号沿用任务书。D 批另有专项验收矩阵。

| 编号 | 原验收要求 | 实际情况与证据 | 历史情况与剩余限制 | 状态 |
| --- | --- | --- | --- | --- |
| SCALE-T01 | Git 基线 | 原阶段从 87081cb711a4bec7abd1c8305b4c0ccdc567747e 延续。D 使用指定 C 最终 41fa4da。 [版本](poc-001b/output/content004-d/source-binding.json) | 候选、正式应用和交付源码独立绑定。 | PASS |
| SCALE-T02 | ≥750 道独立题 | 657。 [统计](CONTENT-004_COUNTS.json) | A、B、C 逐步递增。仍差 93 道。 | FAIL |
| SCALE-T03 | ≥544 道新增逻辑题 | 451。 [批次](CONTENT-004_BATCH_SUMMARY.json) | D 新增 55，仍差 93。 | FAIL |
| SCALE-T04 | 九科覆盖 | 九科均有来源可追溯的合格记录。 [学科统计](CONTENT-004_SUBJECT_COVERAGE.csv) | D 新增覆盖六科。 | PASS |
| SCALE-T05 | 学科配额 | 九科逐项列出实际数与差额。 [学科统计](CONTENT-004_SUBJECT_COVERAGE.csv) | 仅历史达成最终配额，其余八科差额已量化。 | PARTIAL |
| SCALE-T06 | ≥45 套完整卷 | 软件内 39 套。 [库存](CONTENT-004_PAPER_INVENTORY.csv) | A 原报 25，B 复核更正为 23。两套山东卷缺同版完整答案。仍差 6 套。 [历史复核](CONTENT-004_HISTORICAL_PAPER_REVIEW.md) | FAIL |
| SCALE-T07 | 真实来源 | 657/657。 [全库审计](CONTENT-004_FULL_AUDIT_SUMMARY.json) | 新卷两个 PDF 登记下载及文件身份。 | PASS |
| SCALE-T08 | 长度、哈希及页数完整 | 140 个 PDF 版本及外部音频全库来源审计。 [来源](CONTENT-004_SOURCE_INDEX.csv) · [转换](CONTENT-004_CONVERSION_INDEX.csv) | 既有十条转换登记保留。待核候选另列。 | PASS |
| SCALE-T09 | 参考答案字段 100% | 657/657。 [审计](CONTENT-004_FULL_AUDIT_SUMMARY.json) | 历史尚有 104 道答案来源未逐题确认。 | PASS |
| SCALE-T10 | 阶段新增答案来源核对 | 451/451 按当前修订核对。 [逐修订汇总](CONTENT-004_D_ANALYSIS_CHECK_SUMMARY.json) | 历史核对按实际绑定状态统计。 | PASS |
| SCALE-T11 | 阶段新增完整解析 ≥95% | 451/451。 [解析审核](CONTENT-004_D_ANALYSIS_CHECK_SUMMARY.json) | 实质解析核对 332/451，另作统计。 | PASS |
| SCALE-T12 | 全库完整解析 ≥85% | 582/657，88.58%。 [质量](CONTENT-004_QUALITY_SUMMARY.json) | B 最终 375/450，C 升至 527/602。其余 75 题待补。 | PASS |
| SCALE-T13 | 重复题处理 | 逻辑题 657，原卷出现关系 659。 [审计](CONTENT-004_FULL_AUDIT_SUMMARY.json) | D 以原卷、选区、题面文本及图片哈希筛查。历史截图语义去重仍不完整。 | PASS |
| SCALE-T14 | 小问计数 | 共享材料下的小题合并入顶层记录。 [D 清单摘要](poc-001b/output/content004-d/sub-batches-summary.json) | 保留原小问及题组规则。 | PASS |
| SCALE-T15 | 区分原卷出现和修订来源 | 672 条修订来源映射，独立出现关系保全。 [审计](CONTENT-004_FULL_AUDIT_SUMMARY.json) | 既有争议和修订待核持续开放。 | PASS |
| SCALE-T16 | 新增知识关联 | D 55/55 有对应具体主题。 [学科与审计](CONTENT-004_D_TEST_RESULTS.md) | 历史已建关联保全。300 篇知识讲解仍开放。 | PASS |
| SCALE-T17 | 正式审核真实性 | 人工 0，AI 辅助按当前修订统计。 [质量](CONTENT-004_QUALITY_SUMMARY.json) | B 的资料不足与待修不自动关闭。 | PASS |
| SCALE-T18 | 批次安全续跑 | 六份 D 清单完成重放，现有续跑与恢复合成回归通过。 [子批次](poc-001b/output/content004-d/sub-batches-summary.json) · [回归](poc-001b/output/content004-d/regression-summary.json) | 沿用 A 至 C 的既有应用接口。 | PASS |
| SCALE-T19 | 重放无重复新增 | 重放 55，道数无增量。 [子批次](poc-001b/output/content004-d/sub-batches-summary.json) | PDF 身份、内容和现行修订均通过。 | PASS |
| SCALE-T20 | 原 211 条历史修订保留 | 原始及五个中间检查点逐行保全。 [保全汇总](CONTENT-004_BASELINE_COMPARISON.json) | 更正沿保留旧修订的机制。 | PASS |
| SCALE-T21 | 原 15 条固定引用保留 | 原 15 条包含在 C 既有 29 条内，Windows 实际读出。 [原生](poc-001b/output/content004-d/windows-native-summary.json) | 历史错误计分组卷依旧可追溯。 | PASS |
| SCALE-T22 | 英语材料统计 | 软件内听力 BLOCKED，外部音频哈希匹配，未计入合格完整卷。 [库存](CONTENT-004_PAPER_INVENTORY.csv) | 音频未纳入应用资源协议，另行私存。 | PASS |
| SCALE-T23 | 全库来源审计 | Schema 9 全库审计恢复前后相同，未解释异常 0。 [审计](CONTENT-004_FULL_AUDIT_SUMMARY.json) | 首次工具使用了错误资源根，修正路径后通过。 | PASS |
| SCALE-T24 | 九科原生检索 | C 主体九科实测。D 新增六科 18 道核查。 [C 矩阵](CONTENT-004_C_TEST_RESULTS.md) · [D 原生](poc-001b/output/content004-d/windows-native-summary.json) | C 首次数学后页漏查已复验。D 数学、英语、地理无新增抽检。多知识点组合筛选仍待办。 | PARTIAL |
| SCALE-T25 | 原卷双向定位 | D 六科 18 道双向定位、PDF.js 画布。 [原生](poc-001b/output/content004-d/windows-native-summary.json) | C 主体九科有既有证据。 | PASS |
| SCALE-T26 | 富文本和复杂内容 | D 检查图、表及共享材料，六科双 PDF 逐页核对。 [双 PDF](poc-001b/output/content004-d/dual-pdf-summary.json) | B 修复合法 Windows 路径误判，A 早期 PDF 缺内容现象未复现。半分制与 Apple Silicon 实机仍开放。 [B 修复](CONTENT-004_PDF_EXPORT_FIX_REPORT.md) | PASS |
| SCALE-T27 | 应用内备份 | 实际导出，1243 个归档成员核验。 [恢复](poc-001b/output/content004-d/backup-restore-summary.json) | B 首次草稿时序失败有留档，D 稳定快照两次相同。 | PASS |
| SCALE-T28 | 实际恢复 | 应用确认、退出重启、活动库切换。 [恢复](poc-001b/output/content004-d/backup-restore-summary.json) | 草稿与收藏实际重打开。 | PASS |
| SCALE-T29 | 恢复一致性 | 43 张业务表、1242 个资源一致。 [恢复](poc-001b/output/content004-d/backup-restore-summary.json) | 外部音频及私人逐题登记另存。 | PASS |
| SCALE-T30 | 私人资料隔离 | 提交为公开文档、元数据、脱敏快照。 [私人归档摘要](poc-001b/output/content004-d/private-archive-summary.json) | OID-004 仍开放。 | PASS |
| SCALE-T31 | 测试版本绑定 | Git 源码、程序字节、执行工具和私人整理工具哈希核对。 [绑定](poc-001b/output/content004-d/source-binding.json) | 内容文档提交 SHA 在交接复核。 | PASS |
| SCALE-T32 | 历史安全回归 | Node 16 个、Python 35 个通过。 [回归](poc-001b/output/content004-d/regression-summary.json) | 历史完整附件和收藏套件环境阻断仍开放。 | PASS |

[历史 A 矩阵](https://github.com/ghost114541/shandong-study-platform/blob/83ad75133a258a79c361f3386b81827d3def81ec/CONTENT-004_TEST_RESULTS.md) · [B 最终矩阵](CONTENT-004_B_FINAL_TEST_RESULTS.md) · [C 最终矩阵](CONTENT-004_C_FINAL_TEST_RESULTS.md) · [D 矩阵](CONTENT-004_D_TEST_RESULTS.md)
