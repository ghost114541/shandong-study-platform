# CONTENT-004-SCORE-01B 验收矩阵

P1-04、P1-05 的代码和合成回归通过，真实私人库与完整故障矩阵仍待验。P2-01 已复算并重新登记。本表保留 50 项。

专项风险 **SCORE-B-P1-02、SCORE-B-P1-03 PARTIAL**。v3 写入来源绑定及旧修订区域快照通过合成业务测试。独立历史占位核验、正式计分输出和资源包往返待验。

状态 **PARTIAL**。模型项的通过范围限于下表所述合成验证。

| 编号 | 项目 | 状态 | 证据或差额 |
| --- | --- | --- | --- |
| SCORE-B-T01 | Git 基线 | PASS | 本地及远程三分支与授权 SHA 一致，01A 三个提交均在历史中。 |
| SCORE-B-T02 | 定点整数 | PASS | Rust 与 TypeScript 使用每分 100 单位，合成四项求和 22.75。 |
| SCORE-B-T03 | 数值输入 | PASS | 解析器覆盖 7.500、12.5、0.25、0 与 1,000。 |
| SCORE-B-T04 | 非法及超精度输入 | PASS | 模型拒绝空白、负数、指数、非法字符、越界和实质超精度。 |
| SCORE-B-T05 | 数值上限 | PASS | 新建模型按单项与整卷上限，历史投影保留 u32 全范围。 |
| SCORE-B-T06 | 溢出保护 | PASS | Rust 受检整数累加，TS 安全整数输入检查及边界测试。 |
| SCORE-B-T07 | 未知状态 | PASS | 模型区分未知和历史零，均没有已知计分单位。 |
| SCORE-B-T08 | 真实零分 | PARTIAL | Windows 真实 IPC 保存并读回真实零分。精确输出待测。 |
| SCORE-B-T09 | 历史整数状态 | PARTIAL | 合成历史兼容视图通过。真实库及应用读取待验。 |
| SCORE-B-T10 | 小数小问 | PARTIAL | 精确编辑及业务验证接入小问。实际组合输入及正式输出回归待测。 |
| SCORE-B-T11 | 整题与小问 | PASS | 独立复审后的双端共享用例重测通过。10 分与 5＋5 分一致，10 分与 5＋4.5 分拒绝，完整已知小问派生 4.5 分。 |
| SCORE-B-T12 | 部分未知小问 | PARTIAL | 保留原检查点撤回记录。Windows 实际 IPC 保存并读回部分未知小问，正式计分输出待验。 |
| SCORE-B-T13 | 计分权威来源 | PARTIAL | v3 分值及由后端生成的来源快照共存于同一不可变修订。精确组卷尚待接入。 |
| SCORE-B-T14 | 内容 v3 | PARTIAL | Schema 10 的 v3 新建、追加、当前和历史读取通过原生 IPC。旧 v1/v2 及 v3 表格读回，资源包交换待测。 |
| SCORE-B-T15 | Schema 10 | PARTIAL | 显式隔离升级 9 → 10 通过。已按旧库、候选库和备份登记跨重启状态。真实库仍禁止升级。 |
| SCORE-B-T16 | 迁移失败 | PARTIAL | 原库合法新增、候选合法删改、资源缺失和有效数据库替换均拒绝。完整进程终止矩阵和真实磁盘耗尽待验。 |
| SCORE-B-T17 | 并发及指针切换 | PARTIAL | 同物理库锁与双侧 SQLite 写保留通过。两项 Windows 真实重启冲突通过，完整进程终止矩阵待验。 |
| SCORE-B-T18 | 不可变旧修订 | PARTIAL | 合成旧版本与 v3 历史读回，真实 765 条仍待专项验证。 |
| SCORE-B-T19 | 旧固定组卷 | PARTIAL | 合成旧固定引用在后续 v3 新修订后仍保留。真实 38 条及固定精确组卷待验。 |
| SCORE-B-T20 | 精确草稿 | PARTIAL | Windows 原生自动保存 0.25 分草稿，强制退出后恢复并提交。正常退出后未提交精确草稿独立场景待测。 |
| SCORE-B-T21 | 旧草稿 | PARTIAL | Windows 合成旧未提交草稿迁移后由实际 IPC 读取。真实草稿待验。 |
| SCORE-B-T22 | 自定义赋分 | PARTIAL | Rust 类型定义独立来源。产品快照与实际组卷待接入。 |
| SCORE-B-T23 | 未知计分输出 | NOT TESTED | 模型区分未知。精确正式输出未接入。 |
| SCORE-B-T24 | 确认绑定 | NOT TESTED | 旧整数确认回归通过。精确身份与双卷模式待实现。 |
| SCORE-B-T25 | IPC 防绕过 | PARTIAL | Windows 直接 IPC 拒绝非法精度、错误来源、伪造快照、陈旧基线和旧入口降级。精确组卷和资源包入口待测。 |
| SCORE-B-T26 | 精确双 PDF | NOT TESTED | 模型总和 22.75，尚无正式 PDF。 |
| SCORE-B-T27 | 无计分双 PDF | NOT TESTED | 未执行本轮 Windows 无计分 PDF 实测。 |
| SCORE-B-T28 | 原 PDF 安全机制 | NOT TESTED | 未执行本轮原生路径及成对发布复验。 |
| SCORE-B-T29 | 原卷打印准备状态 | NOT TESTED | SCORE-A-P2-02 待修与验证。 |
| SCORE-B-T30 | 旧资源包 v1 | PASS | 现有 Windows Rust v1 包安装、升级、事务和回滚套件通过。 |
| SCORE-B-T31 | 精确资源包 v2 | NOT TESTED | 协议 2 实现及无损交换待完成。 |
| SCORE-B-T32 | 旧版拒绝新资源包 | NOT TESTED | 待使用两款真实旧 EXE 和 v2 合成包。 |
| SCORE-B-T33 | 旧版拒绝 Schema 10 | PARTIAL | 候选测试中旧迁移注册表拒绝。两款真实 EXE 尚待执行。 |
| SCORE-B-T34 | 旧版拒绝新备份 | NOT TESTED | 待生成 Schema 10 v1 容器并实测旧客户端预检。 |
| SCORE-B-T35 | 新版恢复旧备份 | PARTIAL | Windows 显式升级入口实际创建并恢复 Schema 9 备份并重启切换。真实旧备份待测。 |
| SCORE-B-T36 | 新版恢复新备份 | PARTIAL | 数据库层合成 Schema 10 备份 v1 往返通过。精确数据和桌面备份重启待测。 |
| SCORE-B-T37 | 回退及再升级 | PARTIAL | Windows 合成库由 10 回退至 9，保留独立 Schema 10 目录。重新启用和新增精确数据往返待验。 |
| SCORE-B-T38 | 15 道已知问题题 | NOT TESTED | 0/15 生成 v3 勘误。 |
| SCORE-B-T39 | 历史错误 18 分组卷 | NOT TESTED | 历史快照和成品在旧证据中留存，本轮待复验原卷状态、练习输出与新版组卷。 |
| SCORE-B-T40 | 750 道逻辑题 | NOT TESTED | 750 是历史基线，新版隔离恢复后待验。 |
| SCORE-B-T41 | 原 1,378 个资源 | NOT TESTED | 归档哈希匹配，待逐资源迁移校验。 |
| SCORE-B-T42 | 新旧质量核对 | NOT TESTED | 暂无新真实修订及覆盖率重算。 |
| SCORE-B-T43 | Schema 10 全库审计 | PARTIAL | 合成候选只读审核启用，真实及 v3 全库未执行。 |
| SCORE-B-T44 | Windows 实际验收 | PARTIAL | Windows 隔离库实际升级和回退。7.5、12.5 原生界面保存与 0.25 异常退出草稿恢复通过，真实题库未测试。 |
| SCORE-B-T45 | 稳定备份 | NOT TESTED | 新版实际采样、生成、恢复与重新输出待执行。 |
| SCORE-B-T46 | 自动化及历史回归 | PARTIAL | 本轮 90 个 Rust、52 个 TypeScript 用例及 Windows 原生 v3 业务通过。未重跑的历史脚本不计入。 |
| SCORE-B-T47 | macOS 兼容 | BLOCKED | 当前仅 Windows，本轮 Apple Silicon 构建及实机业务验收待验证。 |
| SCORE-B-T48 | 源码及二进制绑定 | PARTIAL | 本轮 Git 原始与 Windows 实际脚本和源码 SHA-256、两款 Rust 测试 EXE 及隔离 Windows EXE 分别登记。 |
| SCORE-B-T49 | 私人资料保护 | PASS | 公开差异限通用源码、合成测试及汇总。 |
| SCORE-B-T50 | main 及 Release 保护 | PASS | 本轮只操作专项分支，未执行合并或发布。 |
