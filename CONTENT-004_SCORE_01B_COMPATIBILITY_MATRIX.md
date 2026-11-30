# CONTENT-004-SCORE-01B 验收矩阵

P1-04、P1-05 的代码和合成回归通过，真实私人库与完整故障矩阵仍待验。P2-01 已复算并重新登记。本表保留 50 项。

专项风险 **SCORE-B-P1-02、SCORE-B-P1-03 PARTIAL**。v3 写入来源绑定及旧修订区域快照通过合成业务测试。Windows 合成正式计分输出已验。独立历史占位核验及资源包往返待验。

状态 **PARTIAL**。50 项保留原编号，现为 27 PASS、16 PARTIAL、6 NOT TESTED、1 BLOCKED。模型及 Windows 验收通过范围限于下表所列环境与对象。

- **PARTIAL**。T09、T13–T16、T18–T19、T21、T25、T28、T32、T35、T43–T44、T46、T48。
- **NOT TESTED**。T31、T38–T42。
- **BLOCKED**。T47，当前环境为 Windows，只有 Windows MSVC 工具链，无 macOS 构建和实机场地。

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
| SCORE-B-T13 | 计分权威来源 | PARTIAL | 正式组卷固定原卷权威分值、不可变证据和 PDF 哈希。独立历史占位核验待完成。 |
| SCORE-B-T14 | 内容 v3 | PARTIAL | Schema 10 的 v3 新建、追加、当前和历史读取通过原生 IPC。旧 v1/v2 及 v3 表格读回，资源包交换待测。 |
| SCORE-B-T15 | Schema 10 | PARTIAL | 显式隔离升级 9 → 10 通过。已按旧库、候选库和备份登记跨重启状态。真实库仍禁止升级。 |
| SCORE-B-T16 | 迁移失败 | PARTIAL | Windows 12 个真实进程终止点及 Rust NTFS 写入拒绝回归通过。物理磁盘耗尽待验。 |
| SCORE-B-T17 | 并发及指针切换 | PASS | Windows 合成 12 点终止矩阵完成，指针提交前后可恢复，原 Schema 9 可读。原并发改写和写入保护回归保留。 |
| SCORE-B-T18 | 不可变旧修订 | PARTIAL | 合成旧版本与 v3 历史读回，真实 765 条仍待专项验证。 |
| SCORE-B-T19 | 旧固定组卷 | PARTIAL | 合成旧固定引用未变，新精确固定组卷已验证保全。真实 38 条待验。 |
| SCORE-B-T20 | 精确草稿 | PASS | Windows 正常保留退出与强制退出均恢复 0.25 分未提交精确草稿，随后正式提交。 |
| SCORE-B-T21 | 旧草稿 | PARTIAL | Windows 合成旧未提交草稿迁移后由实际 IPC 读取。真实草稿待验。 |
| SCORE-B-T22 | 自定义赋分 | PASS | Windows 混合版本自定义卷 8.25 分，题卷和答案卷均明示自定义计分并保留原卷 7.5 评分。 |
| SCORE-B-T23 | 未知计分输出 | PASS | 混合旧 v1/v2 和真实零 v3 的总分仍未知，正式导出 IPC 拒绝。 |
| SCORE-B-T24 | 确认绑定 | PASS | 确认绑定固定组卷版本、快照身份、模式和总分。旧确认对后续新版本无效。 |
| SCORE-B-T25 | IPC 防绕过 | PARTIAL | 直接 IPC 拒绝错误模式、重复题、顺序错、缺失修订、伪总分、非法精度、精确草稿降级与旧确认。资源包 v2 入口待验。 |
| SCORE-B-T26 | 精确双 PDF | PASS | Windows WebView2 实际输出原卷 22.75 分成对 PDF，已检查文本和渲染页。 |
| SCORE-B-T27 | 无计分双 PDF | PASS | Windows 实际练习双 PDF 不显示该模式的计分，题卷和答案卷内容分离。 |
| SCORE-B-T28 | 原 PDF 安全机制 | PARTIAL | Windows 实际拒绝缺失或篡改的原卷，答案卷渲染失败后无新增成品或暂存目录。01A 完整路径专项未重复。 |
| SCORE-B-T29 | 原卷打印准备状态 | PASS | Windows 实际原卷页准备、未准备 IPC 拒绝及范围改变后失效。物理打印未重复。 |
| SCORE-B-T30 | 旧资源包 v1 | PASS | 现有 Windows Rust v1 包安装、升级、事务和回滚套件通过。 |
| SCORE-B-T31 | 精确资源包 v2 | NOT TESTED | 协议 2 实现及无损交换待完成。 |
| SCORE-B-T32 | 旧版拒绝新资源包 | PARTIAL | 两款旧版均拒绝协议 2 负例。待使用正式有效精确资源包重新验证。 |
| SCORE-B-T33 | 旧版拒绝 Schema 10 | PASS | SCORE-01A 授权基线隔离复建与 DEV-012 留存旧版均拒绝根记录 v2 和 Schema 10 物理库，字节未修改。 |
| SCORE-B-T34 | 旧版拒绝新备份 | PASS | 两款旧客户端在实际选择器预检拒绝含 v3 修订、精确组卷和草稿的 Schema 10 备份。 |
| SCORE-B-T35 | 新版恢复旧备份 | PARTIAL | Windows 显式升级入口实际创建并恢复 Schema 9 备份并重启切换。真实旧备份待测。 |
| SCORE-B-T36 | 新版恢复新备份 | PASS | Windows 实际读取、确认及重启恢复，14 条 v3 修订、7 份固定组卷、2 份草稿完整。 |
| SCORE-B-T37 | 回退及再升级 | PASS | 写入精确对象后完成合成 Windows 10 → 9 → 10，独立库和旧固定引用保留。 |
| SCORE-B-T38 | 15 道已知问题题 | NOT TESTED | 0/15 生成 v3 勘误。 |
| SCORE-B-T39 | 历史错误 18 分组卷 | NOT TESTED | 历史快照和成品在旧证据中留存，本轮待复验原卷状态、练习输出与新版组卷。 |
| SCORE-B-T40 | 750 道逻辑题 | NOT TESTED | 750 是历史基线，新版隔离恢复后待验。 |
| SCORE-B-T41 | 原 1,378 个资源 | NOT TESTED | 归档哈希匹配，待逐资源迁移校验。 |
| SCORE-B-T42 | 新旧质量核对 | NOT TESTED | 暂无新真实修订及覆盖率重算。 |
| SCORE-B-T43 | Schema 10 全库审计 | PARTIAL | 恢复前后读取合成库全部 14 条 v3 修订，并检验 SQLite 完整性和外键。真实 Schema 10 数据审计待执行。 |
| SCORE-B-T44 | Windows 实际验收 | PARTIAL | Windows 合成精确保存、草稿、正式组卷和双 PDF 完成。真实题库待验。 |
| SCORE-B-T45 | 稳定备份 | PASS | Windows 合成稳定备份实际生成、校验、独立恢复及再输出 22.75 分原卷双 PDF。 |
| SCORE-B-T46 | 自动化及历史回归 | PARTIAL | 90 个 Rust、52 个 TypeScript、16 个 Node 辅助和 36 个 Python 审计用例通过。部分历史原生专项未复跑。 |
| SCORE-B-T47 | macOS 兼容 | BLOCKED | 当前仅 Windows，本轮 Apple Silicon 构建及实机业务验收待验证。 |
| SCORE-B-T48 | 源码及二进制绑定 | PARTIAL | 新旧 Git 与 Windows 字节已登记，两份历史差异解释完成。原生二进制和对应源码已绑定，独立复核待完成。 |
| SCORE-B-T49 | 私人资料保护 | PASS | 公开差异限通用源码、合成测试及汇总。 |
| SCORE-B-T50 | main 及 Release 保护 | PASS | 本轮只操作专项分支，未执行合并或发布。 |
