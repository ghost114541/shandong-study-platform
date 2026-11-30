# CONTENT-004-SCORE-01B 验收矩阵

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
| SCORE-B-T08 | 真实零分 | PARTIAL | 两端模型实测识别真实零。实际 v3 写入、显示与打印待测。 |
| SCORE-B-T09 | 历史整数状态 | PARTIAL | 合成历史兼容视图通过。真实库及应用读取待验。 |
| SCORE-B-T10 | 小数小问 | PARTIAL | 模型验证精确小问值。编辑器持久化与显示待接入。 |
| SCORE-B-T11 | 整题与小问 | PASS | 独立复审后的双端共享用例重测通过。10 分与 5＋5 分一致，10 分与 5＋4.5 分拒绝，完整已知小问派生 4.5 分。 |
| SCORE-B-T12 | 部分未知小问 | PARTIAL | 原检查点 PASS 撤回。SCORE-B-P1-01 已通过新双端回归，涵盖未知的两种顺序、已知零、工程上限及非累加明细。正式编辑、存取和输出待实测。 |
| SCORE-B-T13 | 计分权威来源 | PARTIAL | 模型和只读历史投影已定义。实际精确固定快照与输出一致性待实现。 |
| SCORE-B-T14 | 内容 v3 | PARTIAL | 两端独立 v3 验证通过，保留表格。正式存取、IPC 和交换待接入。 |
| SCORE-B-T15 | Schema 10 | PARTIAL | Schema 9 备份恢复至独立合成候选后迁移至 10 并核对草稿、固定引用与资源。应用启动仍登记 Schema 9。 |
| SCORE-B-T16 | 迁移失败 | PARTIAL | 合成事务 DDL 后回滚，合成候选资源篡改在迁移前被拒绝。复制、磁盘与生产切换故障待测。 |
| SCORE-B-T17 | 并发及指针切换 | NOT TESTED | 旧路径基线回归通过，Schema 10 隔离切换待接入和注入。 |
| SCORE-B-T18 | 不可变旧修订 | NOT TESTED | 合成 JSON 字节保全验证通过。真实 765 条待验。 |
| SCORE-B-T19 | 旧固定组卷 | NOT TESTED | 真实 38 条引用和历史快照待验。 |
| SCORE-B-T20 | 精确草稿 | PARTIAL | 独立载荷校验具备。自动保存、版本化数据库记录及恢复待接入。 |
| SCORE-B-T21 | 旧草稿 | NOT TESTED | 基线自动化通过，真实未提交草稿迁移及恢复待验。 |
| SCORE-B-T22 | 自定义赋分 | PARTIAL | Rust 类型定义独立来源。产品快照与实际组卷待接入。 |
| SCORE-B-T23 | 未知计分输出 | NOT TESTED | 模型区分未知。精确正式输出未接入。 |
| SCORE-B-T24 | 确认绑定 | NOT TESTED | 旧整数确认回归通过。精确身份与双卷模式待实现。 |
| SCORE-B-T25 | IPC 防绕过 | NOT TESTED | 旧模型拒绝 v3 的纯解析测试通过。精确 IPC 尚待实现。 |
| SCORE-B-T26 | 精确双 PDF | NOT TESTED | 模型总和 22.75，尚无正式 PDF。 |
| SCORE-B-T27 | 无计分双 PDF | NOT TESTED | 未执行本轮 Windows 无计分 PDF 实测。 |
| SCORE-B-T28 | 原 PDF 安全机制 | NOT TESTED | 未执行本轮原生路径及成对发布复验。 |
| SCORE-B-T29 | 原卷打印准备状态 | NOT TESTED | SCORE-A-P2-02 待修与验证。 |
| SCORE-B-T30 | 旧资源包 v1 | PASS | 现有 Windows Rust v1 包安装、升级、事务和回滚套件通过。 |
| SCORE-B-T31 | 精确资源包 v2 | NOT TESTED | 协议 2 实现及无损交换待完成。 |
| SCORE-B-T32 | 旧版拒绝新资源包 | NOT TESTED | 待使用两款真实旧 EXE 和 v2 合成包。 |
| SCORE-B-T33 | 旧版拒绝 Schema 10 | PARTIAL | 候选测试中旧迁移注册表拒绝。两款真实 EXE 尚待执行。 |
| SCORE-B-T34 | 旧版拒绝新备份 | NOT TESTED | 待生成 Schema 10 v1 容器并实测旧客户端预检。 |
| SCORE-B-T35 | 新版恢复旧备份 | PARTIAL | 现有 Schema 9 原生备份容器经 Rust 备份与恢复 API 在合成目录验证，独立候选升级至 10。应用入口与重启切换待测。 |
| SCORE-B-T36 | 新版恢复新备份 | NOT TESTED | Schema 10 应用备份与重启切换未执行。 |
| SCORE-B-T37 | 回退及再升级 | NOT TESTED | 迁移后完整新增数据往返待验证。 |
| SCORE-B-T38 | 15 道已知问题题 | NOT TESTED | 0/15 生成 v3 勘误。 |
| SCORE-B-T39 | 历史错误 18 分组卷 | NOT TESTED | 历史快照和成品在旧证据中留存，本轮待复验原卷状态、练习输出与新版组卷。 |
| SCORE-B-T40 | 750 道逻辑题 | NOT TESTED | 750 是历史基线，新版隔离恢复后待验。 |
| SCORE-B-T41 | 原 1,378 个资源 | NOT TESTED | 归档哈希匹配，待逐资源迁移校验。 |
| SCORE-B-T42 | 新旧质量核对 | NOT TESTED | 暂无新真实修订及覆盖率重算。 |
| SCORE-B-T43 | Schema 10 全库审计 | PARTIAL | 合成候选只读审核启用，真实及 v3 全库未执行。 |
| SCORE-B-T44 | Windows 实际验收 | NOT TESTED | 本轮自动化和本机编译证据与 Windows 应用业务验收分开登记。 |
| SCORE-B-T45 | 稳定备份 | NOT TESTED | 新版实际采样、生成、恢复与重新输出待执行。 |
| SCORE-B-T46 | 自动化及历史回归 | PARTIAL | 本轮重新执行本机 Rust、TypeScript、Node 和 Python，另有双端 11 个小问场景。桌面业务回归仍待完成。 |
| SCORE-B-T47 | macOS 兼容 | BLOCKED | 当前仅 Windows，本轮 Apple Silicon 构建及实机业务验收待验证。 |
| SCORE-B-T48 | 源码及二进制绑定 | PARTIAL | 续做提交已登记本机实际 Rust 测试 EXE 与 Release 模式构建哈希。业务验收二进制待验证。 |
| SCORE-B-T49 | 私人资料保护 | PASS | 公开差异限通用源码、合成测试及汇总。 |
| SCORE-B-T50 | main 及 Release 保护 | PASS | 本轮只操作专项分支，未执行合并或发布。 |
