# CONTENT-004-SCORE-01B 验收矩阵

P1-04、P1-05 的代码和现有合成回归通过。物理磁盘耗尽和真实私人库保全仍待验。P2-01、P2-02 已关闭。

专项风险 **SCORE-B-P1-02、SCORE-B-P1-03 PARTIAL**。真实题库核验待授权。网页端已接受上一轮的历史占位核心机制、精确资源包 v2、精确组卷草稿核心及相关证据。本轮 SCORE-B-P1-09 和 P1-08 的区域更正回归通过 Windows 实际应用，待独立复验。

状态 **PARTIAL**。50 项保留原编号，现为 29 PASS、16 PARTIAL、5 NOT TESTED。通过范围和被阻塞的子项见各行。

- **PARTIAL**。T09、T13、T15–T16、T18–T19、T21、T32–T35、T43–T44、T46–T48。
- **NOT TESTED**。T38–T42。

| 编号 | 项目 | 状态 | 证据或差额 |
| --- | --- | --- | --- |
| SCORE-B-T01 | Git 基线 | PASS | 本地及远程三分支与授权 SHA 一致，01A 三个提交均在历史中。 |
| SCORE-B-T02 | 定点整数 | PASS | Rust 与 TypeScript 使用每分 100 单位，合成四项求和 22.75。 |
| SCORE-B-T03 | 数值输入 | PASS | 解析器覆盖 7.500、12.5、0.25、0 与 1,000。 |
| SCORE-B-T04 | 非法及超精度输入 | PASS | 模型拒绝空白、负数、指数、非法字符、越界和实质超精度。 |
| SCORE-B-T05 | 数值上限 | PASS | 新建模型按单项与整卷上限，历史投影保留 u32 全范围。 |
| SCORE-B-T06 | 溢出保护 | PASS | Rust 受检整数累加，TS 安全整数输入检查及边界测试。 |
| SCORE-B-T07 | 未知状态 | PASS | 模型区分未知和历史零，均没有已知计分单位。 |
| SCORE-B-T08 | 真实零分 | PASS | Windows 实际原卷 0 分双 PDF，未知版本仍无总分且被拒绝。 |
| SCORE-B-T09 | 历史整数状态 | PARTIAL | 历史正整数按旧修订及小问 ID 绑定，直接 IPC 拒绝伪造正整数和零，真实库全量待验。 |
| SCORE-B-T10 | 小数小问 | PASS | Windows 原卷双 PDF 显示 1.25＋1.25 小问与 2.5 派生整题。 |
| SCORE-B-T11 | 整题与小问 | PASS | 独立复审后的双端共享用例重测通过。10 分与 5＋5 分一致，10 分与 5＋4.5 分拒绝，完整已知小问派生 4.5 分。 |
| SCORE-B-T12 | 部分未知小问 | PASS | Windows 真实零整题含未知小问，双 PDF 未将该小问显示为 0 分。 |
| SCORE-B-T13 | 计分权威来源 | PARTIAL | P1-09 Windows 已实证省略或沿用旧核验均不能重绑，显式保留原快照、新来源重新核验、原人工审核隔离及未核验 PDF 均通过。真实分值核对 0/15。 |
| SCORE-B-T14 | 内容 v3 | PASS | Schema 10 的 v3 创建、追加、当前和历史读取、表格与图片、单题 PDF 和正式 v2 公共包交换通过。 |
| SCORE-B-T15 | Schema 10 | PARTIAL | 显式隔离升级 9 → 10 通过。已按旧库、候选库和备份登记跨重启状态。真实库仍禁止升级。 |
| SCORE-B-T16 | 迁移失败 | PARTIAL | 既有 Windows 12 点升级终止、NTFS 写入拒绝和资源包终止保留。当前主机无获准的小容量卷、受控配额或管理员挂载能力，真实空间耗尽 BLOCKED。 |
| SCORE-B-T17 | 并发及指针切换 | PASS | Windows 合成 12 点终止矩阵完成，指针提交前后可恢复，原 Schema 9 可读。原并发改写和写入保护回归保留。 |
| SCORE-B-T18 | 不可变旧修订 | PARTIAL | 合成旧版本与 v3 历史读回，真实 765 条仍待专项验证。 |
| SCORE-B-T19 | 旧固定组卷 | PARTIAL | 合成旧固定引用未变，新精确固定组卷已验证保全。真实 38 条待验。 |
| SCORE-B-T20 | 精确草稿 | PASS | Windows 界面和正式 IPC 重跑精确试题及组卷草稿。更正当前原卷区域后可恢复、自动保存、提交，题序、分组、精确赋分、固定修订及原定位保持。旧入口与损坏资源保护继续通过。 |
| SCORE-B-T21 | 旧草稿 | PARTIAL | 合成旧试题草稿迁移后可读，旧组卷草稿可读、补齐并正式提交。真实草稿待验。 |
| SCORE-B-T22 | 自定义赋分 | PASS | Windows 混合版本自定义卷 8.25 分，题卷和答案卷均明示自定义计分并保留原卷 7.5 评分。 |
| SCORE-B-T23 | 未知计分输出 | PASS | 混合旧 v1/v2 和真实零 v3 的总分仍未知，正式导出 IPC 拒绝。 |
| SCORE-B-T24 | 确认绑定 | PASS | 确认绑定固定组卷版本、快照身份、模式和总分。旧确认对后续新版本无效。 |
| SCORE-B-T25 | IPC 防绕过 | PASS | 本轮增加 P1-09 区域与 PDF 版本更正后省略、重用旧或伪造证据，以及精确草稿载荷不一致的正式 IPC 负例。原组卷及旧入口保护重跑通过。 |
| SCORE-B-T26 | 精确双 PDF | PASS | Windows 复跑原卷 22.75 分成对 PDF，已检查提取文本和渲染页。macOS 见 T47。 |
| SCORE-B-T27 | 无计分双 PDF | PASS | Windows 复跑无计分练习双 PDF，已检查两臂内容隔离和无分值。 |
| SCORE-B-T28 | 原 PDF 安全机制 | PASS | Windows 重跑 01A 路径和分值专项。无有效预览、缺失资源、篡改原卷、渲染失败及 NTFS junction 导出绕行均拒绝。 |
| SCORE-B-T29 | 原卷打印准备状态 | PASS | Windows 实际原卷页准备、未准备 IPC 拒绝及范围改变后失效。物理打印未重复。 |
| SCORE-B-T30 | 旧资源包 v1 | PASS | 现有 Windows Rust v1 包安装、升级、事务和回滚套件通过。 |
| SCORE-B-T31 | 精确资源包 v2 | PASS | 正式 v2 合成包跨两座 Windows 库无损往返、更新、重新导出、负例、真实终止回滚及备份恢复。 |
| SCORE-B-T32 | 旧版拒绝新资源包 | PARTIAL | 两款替代 EXE 既有通过。准确核对两款指定留存 EXE 的登记哈希。本机缺少安全隔离客机，指定 EXE 有效 v2 包拒绝 BLOCKED。 |
| SCORE-B-T33 | 旧版拒绝 Schema 10 | PARTIAL | 两款替代 EXE 既有通过。本机缺少安全隔离客机，指定 EXE 的 Schema 9 正常打开、Schema 10 物理库、新版待切换日志及拒绝对象字节保全 BLOCKED。 |
| SCORE-B-T34 | 旧版拒绝新备份 | PARTIAL | 两款替代 EXE 既有通过。本机缺少安全隔离客机，指定 EXE 的实际 Schema 10 备份拒绝和字节保全 BLOCKED。 |
| SCORE-B-T35 | 新版恢复旧备份 | PARTIAL | Windows 显式升级入口实际创建并恢复 Schema 9 备份并重启切换。真实旧备份待测。 |
| SCORE-B-T36 | 新版恢复新备份 | PASS | Windows 原生恢复复验 20 条 v3 修订、9 份精确组卷、3 份草稿及 4 个资源。上一轮已验证单独的协议 v2 安装库恢复。 |
| SCORE-B-T37 | 回退及再升级 | PASS | 写入精确对象后完成合成 Windows 10 → 9 → 10，独立库和旧固定引用保留。 |
| SCORE-B-T38 | 15 道已知问题题 | NOT TESTED | 0/15 生成 v3 勘误。 |
| SCORE-B-T39 | 历史错误 18 分组卷 | NOT TESTED | 旧组卷快照和失败 PDF 留存于历史证据。真实库尚未获授权恢复，当前仅制定保全和新输出验证方案。 |
| SCORE-B-T40 | 750 道逻辑题 | NOT TESTED | 750 是历史基线，新版隔离恢复后待验。 |
| SCORE-B-T41 | 原 1,378 个资源 | NOT TESTED | 归档哈希匹配，待逐资源迁移校验。 |
| SCORE-B-T42 | 新旧质量核对 | NOT TESTED | 暂无新真实修订及覆盖率重算。 |
| SCORE-B-T43 | Schema 10 全库审计 | PARTIAL | 本轮 Windows 合成恢复比较 43 张业务表和 4 个资源。已准备 765 条修订、38 条固定引用及 1,378 个资源的真实迁移预检与审计方案。 |
| SCORE-B-T44 | Windows 实际验收 | PARTIAL | 本轮 Windows 实际应用通过 P1-09、P1-08、精确单题和双 PDF、历史原生 01A PDF 及 Schema 10 备份恢复。真实题库待授权。 |
| SCORE-B-T45 | 稳定备份 | PASS | 合成精确组卷草稿、历史核验修订及另一套安装 v2 包的合成库分别通过应用备份、独立恢复及全库对比。 |
| SCORE-B-T46 | 自动化及历史回归 | PARTIAL | 本轮复跑 90 个 Rust、52 个 TypeScript，Windows 实际 01A PDF 和原卷打印准备状态通过。DEV-013 原生表格和 PDF 通过。其余历史原生专项逐项列于本轮记录，物理打印 BLOCKED。 |
| SCORE-B-T47 | macOS 兼容 | PARTIAL | 托管 Apple Silicon CI 四个作业均通过。Schema 10 受控升级、v3、两类精确草稿、P1-09、六份原生 PDF、v2 包和双平台回程均有实际证据。实体 Mac、签名/公证和物理打印 BLOCKED。 [最终 CI](https://github.com/ghost114541/shandong-study-platform/actions/runs/46714045485) |
| SCORE-B-T48 | 源码及二进制绑定 | PARTIAL | 网页端已独立复算上轮 53 文件和 4 追加脚本。本轮登记 Windows 生产构建与业务脚本 SHA、工作区字节、EXE、PDF 和备份哈希，新增证据待独立复验。 |
| SCORE-B-T49 | 私人资料保护 | PASS | 公开提交仅含通用代码、合成测试、脱敏哈希和报告。真实备份仅本地只读核对，无真实迁移、勘误或指针切换。 |
| SCORE-B-T50 | main 及 Release 保护 | PASS | 本轮只操作专项分支，未执行合并或发布。 |

[本轮测试结果](CONTENT-004_SCORE_01B_TEST_RESULTS.md) · [真实历史备份隔离实施方案](CONTENT-004_SCORE_01B_PRIVATE_MIGRATION_PLAN.md) · [本轮源码及文件哈希](poc-001b/output/score-01b-remaining/p1-09-closeout-binding.json)
