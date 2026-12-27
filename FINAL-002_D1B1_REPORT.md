# FINAL-002-D.1-B.1 首次初始化预检

**P1 BLOCKED，按停止条件提交证据，等待网页端审批。** D.1-A 已由网页端验收 PASS 并关闭，DEC-D1-01 至 05 已批准。FINAL-002 整体 PARTIAL，D-R01 P1 OPEN。本提交仅含预检、证据和状态更新。没有交付 Schema 11 首启实现，没有进入 B.2。

[实测](FINAL-002_D1B1_INITIALIZATION_EVIDENCE.md)确认 Windows 进入 setup 时 Roaming profile 尚不存在。阻断点在后续中断恢复。按[批准设计第 4 步](FINAL-002_D1A_INITIALIZATION_DESIGN.md)，root.json 第一次出现时必须已经是 Complete。旧程序只认识此文件，缺失时可以创建 9 或打开已经发布、尚未登记的 11。独立意图文件无法让旧程序拒绝。进程退出后两把锁均不能继续保护这段时间。

请裁定是否允许 **首次无覆盖发布 root.json 的内容改为 v3 Building**，此后仅原子替换同一操作的已核验记录至 Ready、Published、Complete。数据库仍必须无覆盖移动。详见[兼容边界](FINAL-002_D1B1_COMPATIBILITY.md)及[断点](FINAL-002_D1B1_FAILURE_RECOVERY.md)。未批准前不改变原协议。

## 交付索引

- [源码](FINAL-002_D1B1_SOURCE_MAP.md) · [保全边界](FINAL-002_D1B1_DATA_PRESERVATION.md) · [矩阵](FINAL-002_D1B1_TEST_MATRIX.md) · [构建与复现](FINAL-002_D1B1_REPRODUCIBILITY.md)
- ghost114541/shandong-study-platform 的 final/final-002-core-functions，起始工作树干净，HEAD、上游和远端均为 ebcb77b6cdccac188d8b15d2935f133367414eef。四冻结分支本地与远端等于 [D.1-A 表](FINAL-002_D1A_REPORT.md)。SCORE 另一个工作树原有未跟踪 __pycache__ 未动。
- 本次证据提交可由 git log -1 --format=%H -- FINAL-002_D1B1_REPORT.md 定位。最终提交及推送后复核随交付回执给出。
