# FINAL-002-C.1-B 双卷上下文与答案对应

**开发侧完成，等待网页端独立验收。** C0-03 在本轮合成样本范围内通过。复杂试题整体 PARTIAL，A4 / F001-R05 开放。网页端对 C.1-A 和 C.1-A.1 的 CONDITIONAL PASS 已关闭，R01、R02 关闭，R03 的重复确认成本转 FINAL-003。未进入后续阶段。

从 [答案解析卷](final002c1b-evidence/full-answers.pdf) 可直接读取全部 17 题及 16 问。对照 [试题卷](final002c1b-evidence/full-paper.pdf) 和 [跨页卷](final002c1b-evidence/long-answers.pdf)。答案卷按固定顺序输出完整题面、整题参考答案与解析，再逐问输出题面和解答，重复题号与问号便于跨页识别。空字段标明暂无。现有模型没有独立评分量规，C15 的评分要点保留在解析中。未推断结论、补写答案或更改审核。

| 项目 | 实际记录 |
|---|---|
| 分支 | final/final-002-core-functions |
| 基线 | 561e29d30f4e60635f98ca83bc596fba7eab14b5 |
| 构建源码 | 8a329d84810c99faef869325d395b9932d281dc6 |
| Windows debug SHA-256 | 03f3837f975260e8f340714b073885092754c4d6853818e4c5d7071f4f66bc04 |
| 最终交付 | 本报告首次加入该分支的提交，使用下文命令定位 |
| 证据 | [源码与调用路径](FINAL-002_C1B_SOURCE_MAP.md) · [25 项矩阵](FINAL-002_C1B_REGRESSION_MATRIX.md) · [PDF](FINAL-002_C1B_PDF_VERIFICATION.md) · [数据](FINAL-002_C1B_DATA_PRESERVATION.md) · [复现](FINAL-002_C1B_REPRODUCIBILITY.md) |

用 `git log -1 --diff-filter=A --format=%H -- FINAL-002_C1B_REPORT.md` 取得交付提交。构建之后只加入测试、文档及证据。启动时开发工作树干净。另一 SCORE 工作树原有未跟踪缓存未处理。冻结引用 main ccda8e1、SCORE-01B 2f568a4、PREP-A f460727、G05 e7bb422。

## 历史及局限

[早期记录](final002c1b-evidence/history.txt)保留第一次构建的客户端摘要。配置写入首次使用不支持的参数，改用 Out-File。一次脚本编辑遇到 GBK 解码错误，后续显式启用 UTF-8。run1 提前导入未写完的测试模块，run2 选择未知总分原卷后等待禁用的导出按钮超时。改用练习模式测试取消，未知总分单独验证拒绝。run3 成功输出 48 页，发现图片选项标签跨页分离，追加分页修复和长水箱样本。新版检查器跑旧样本缺长水箱而拒绝，run4 重启输出完成前提前检查亦因不足 18 份拒绝。完整 run4 通过。此前交付及原始运行目录未删除。构建保留 Rollup 注释与大包告警。

自动化凭据仅证明流程。T20 超时使用真实后端测试中老化的票据，客户端未实等 30 分钟。T22 实测第二份失败，未人为碰撞随机目录。实体打印、物理 Mac、其他 WebView 版本及全部 Rust 集合 NOT TESTED。
