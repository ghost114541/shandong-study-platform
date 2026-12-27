# FINAL-002-D.1-B.1 · Schema 11 安全首次初始化

**开发侧实施完成，待网页端独立验收。** FINAL-002 PARTIAL，D-R01 P1 OPEN。仅覆盖 Windows 隔离合成配置。B.2、B.3、FINAL-003 均未开始。

网页端认可 846613a 的设计阻断证据并批准 [DEC-D1-06](FINAL-002_D1A_INITIALIZATION_DESIGN.md)。起点为 ghost114541/shandong-study-platform 的 final/final-002-core-functions，HEAD、上游和远端均为 846613a3102d13357855219b90b6b76ec8c6aa2c，目标工作树干净。四冻结分支本地与远端等于 [D.1-A 基线表](FINAL-002_D1A_REPORT.md)。未清理其他工作树。

## 交付结论

- 新配置在双锁下先无覆盖发布 Building，回读成功后才在同卷独立目录建 11。[最终客户端](FINAL-002_D1B1_INITIALIZATION_EVIDENCE.md)实读 57 表、11 次迁移、12 张讲解表空。业务写入、重启、恢复、回退和缺日志停写通过。
- [已有库](FINAL-002_D1B1_DATA_PRESERVATION.md) 9、10、11 均以实际版本重启，全表逐行比较通过。1–8 活动文件拒绝，8 的独立恢复副本仍可兼容。未改迁移 SQL、资源包协议或通用 open 的迁移选择。
- [兼容性](FINAL-002_D1B1_COMPATIBILITY.md)覆盖 v3 登记、复制、恢复、回退和既有 9→10。旧读者为历史源码重建。原始历史二进制项 BLOCKED，未用身份不明 EXE。未执行真实断电或管理员卷刷新，不作跨平台持久性结论。
- [源码地图](FINAL-002_D1B1_SOURCE_MAP.md) · [中断处理](FINAL-002_D1B1_FAILURE_RECOVERY.md) · [三组矩阵](FINAL-002_D1B1_TEST_MATRIX.md) · [失败记录与复现](FINAL-002_D1B1_REPRODUCIBILITY.md)。

生产构建 16f71cebfc73b7c89534e4f73805666675c42a6c，交付提交另含验证工具、日志与文档。[构建与脚本清单](final002d1b1-evidence/continued/provenance.json)。最终提交以 git log -1 --format=%H -- FINAL-002_D1B1_REPORT.md 和推送后回执为准。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# FINAL-002-D.1-B.1 首次初始化预检

**P1 BLOCKED，按停止条件提交证据，等待网页端审批。** D.1-A 已由网页端验收 PASS 并关闭，DEC-D1-01 至 05 已批准。FINAL-002 整体 PARTIAL，D-R01 P1 OPEN。本提交仅含预检、证据和状态更新。没有交付 Schema 11 首启实现，没有进入 B.2。

[实测](FINAL-002_D1B1_INITIALIZATION_EVIDENCE.md)确认 Windows 进入 setup 时 Roaming profile 尚不存在。阻断点在后续中断恢复。按[批准设计第 4 步](FINAL-002_D1A_INITIALIZATION_DESIGN.md)，root.json 第一次出现时必须已经是 Complete。旧程序只认识此文件，缺失时可以创建 9 或打开已经发布、尚未登记的 11。独立意图文件无法让旧程序拒绝。进程退出后两把锁均不能继续保护这段时间。

请裁定是否允许 **首次无覆盖发布 root.json 的内容改为 v3 Building**，此后仅原子替换同一操作的已核验记录至 Ready、Published、Complete。数据库仍必须无覆盖移动。详见[兼容边界](FINAL-002_D1B1_COMPATIBILITY.md)及[断点](FINAL-002_D1B1_FAILURE_RECOVERY.md)。未批准前不改变原协议。

## 交付索引

- [源码](FINAL-002_D1B1_SOURCE_MAP.md) · [保全边界](FINAL-002_D1B1_DATA_PRESERVATION.md) · [矩阵](FINAL-002_D1B1_TEST_MATRIX.md) · [构建与复现](FINAL-002_D1B1_REPRODUCIBILITY.md)
- ghost114541/shandong-study-platform 的 final/final-002-core-functions，起始工作树干净，HEAD、上游和远端均为 ebcb77b6cdccac188d8b15d2935f133367414eef。四冻结分支本地与远端等于 [D.1-A 表](FINAL-002_D1A_REPORT.md)。SCORE 另一个工作树原有未跟踪 __pycache__ 未动。
- 本次证据提交可由 git log -1 --format=%H -- FINAL-002_D1B1_REPORT.md 定位。最终提交及推送后复核随交付回执给出。
