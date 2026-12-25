# FINAL-002-C.1-C 开发侧验证报告

**等待网页端独立验收。** 30 项均执行。29 项 PASS，T25 按题面搜索与答案解析回读限定通过，解答专属词检索仍有缺口。复杂试题整体 PARTIAL，A4 / F001-R05 开放。C.1-B 独立结论 CONDITIONAL PASS，C1B-R01（P2）留至 C.2，C1B-R02（P2）留至 FINAL-005。未进入 C.1-B.1、C.2 或 D。

## 交付身份

- ghost114541/shandong-study-platform，final/final-002-core-functions，指定工作树 final002。开始时干净，本地及 origin 同为 092bd1270b885dc7216d1fca6d9dc77e6fa0e9e3。此提交为实际 Tauri 构建源码。没有生产文件、Schema 或协议改动。
- 测试驱动提交 cc065629dd67cf8fbf70232b60f530f0a7f5325c。最终交付提交为本报告首次入库提交，执行 `git log -1 --diff-filter=A --format=%H -- FINAL-002_C1C_REPORT.md` 取得完整值，推送后在交付消息列出远程核验结果。
- Windows debug、no-bundle 客户端 SHA-256 为 33eb97c8b35f5d6e4a6d682f8e4c3c943550479709278ad8f369356f06e86558。冻结基准 main ccda8e1、SCORE-01B 2f568a4、PREP-A f460727、G05 e7bb422。
- [前端类型检查和构建](final002c1c-evidence/build.txt)、[Tauri](final002c1c-evidence/tauri.txt)、[精确白名单 4/4](final002c1c-evidence/rust.txt)通过。保留 Vite 大块警告。历史 Rust 78/79 FAIL 不变。未做全量 Rust、独立模型套件、物理打印、跨平台或人工审核。

## 实测结论

[作者日志](final002c1c-evidence/author.txt)记录 WebView2 编辑器录入与 IPC 回读。[客户端日志](final002c1c-evidence/client.txt)记录原生对话框、正式 IPC、预检、安装、拒绝、重启恢复及导出。包安装由主窗口 IPC 发起，截图记录[首版](final002c1c-evidence/first.png)、[升级](final002c1c-evidence/next.png)与[恢复后固定例题](final002c1c-evidence/restored-lesson.png)。自动确认只验证控制流程。讲解走本地生命周期。

1. 32 条首版，升级 5 条，复用 27 条。两版恢复后重导出分别与原包相同。个人修订仍默认，固定卷和例题不漂移。9 对重复与拒绝操作清单相等。
2. 备份已恢复到独立目录。源库已验证，副本内自身记录显示中断，详见[技术例外](FINAL-002_C1C_DATA_PRESERVATION.md)。未见业务行丢失。解答专属词两次检索均无命中，保留 C0-04，未改变默认检索范围或补建索引。
3. [成品核验](final002c1c-evidence/pdf.json)覆盖固定练习 4+6 页、混合 1+2 页、原卷计分 1+1 页。按题目顺序核对所有正文、答案和解析，单独处理公式提取顺序。渲染 15 页并查看缩略总览。固定练习题卷实验表最后一行在次页，内容完整，分页可读性留待综合复核。混合总分 18.2，原卷取旧分 3 与确证零分。详见[题卷](final002c1c-evidence/fixed-paper.pdf)和[答案卷](final002c1c-evidence/fixed-answers.pdf)。

## 失败与边界

初次准备把启动库当 11，实际返回 9。改用测试建库接口生成合法空库备份。调试时空库尚未生成附件目录、成功安装保留空分片目录，早期脚本对此误报。最终逐文件清点并断言暂存无文件。固定例题初次展开点到材料核对项，改用直属答案区后重跑成功。以上均为测试准备或断言问题，未发现要求改动生产路径的新数据损坏。未使用正式配置、活动库、第三方试卷或直接写库安装。未开展受限系统专项、合并或发布。

[源码地图](FINAL-002_C1C_SOURCE_MAP.md) · [逐项矩阵](FINAL-002_C1C_REGRESSION_MATRIX.md) · [协议边界](FINAL-002_C1C_PACK_COMPATIBILITY.md) · [数据保全](FINAL-002_C1C_DATA_PRESERVATION.md) · [复现](FINAL-002_C1C_REPRODUCIBILITY.md)
