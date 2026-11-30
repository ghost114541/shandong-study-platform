# SCORE-01B 本机测试结果

## Schema 10 正式 v3 业务检查点

测试源码 `7c7f95ac97ad270f8549dc036e321c6934bbc280`。Windows x64、WebView2、Node 24.13.0、隔离应用标识。

| 项目 | 实际结果 |
| --- | --- |
| Rust | 79 个库测试及 11 个应用测试通过。真实业务 API 验证来源绑定、纠错后保留旧快照、SHA 篡改拒绝、旧组卷引用保留和失败后无新增试题。 |
| TypeScript | 52 个用例、前端类型检查和生产构建通过，含 P1-01 的 11 个共享场景。 |
| 原生 Windows | 实际 UI 备份升级、重启 10、文件选择器导入合成 PDF、实际 7.5 与 12.5 输入保存、旧修订快照保全、强制退出恢复及提交 0.25 草稿，随后正常界面回退到 9。 |
| 直接 IPC | v1 历史读回，v2 表格、v3 表格、真实零分、未知和部分未知保存。非法精度、假来源、伪造快照、陈旧基线与旧入口降级均拒绝。 |

单独的正常退出后未提交精确草稿恢复、历史占位核验写入、精确固定组卷及正式输出未执行。Windows 已保存的旧库和新版库分别保留。本轮 Windows EXE 用 Release 模式及内嵌前端协议编译，隔离方案未启动默认标识应用。

## 跨重启一致性检查点

测试源码 `ab3b41954058af4b2119c3645151496a8ac64d8f`。Windows x64、WebView2、Node 24.13.0。

| 项目 | 实际结果 |
| --- | --- |
| Rust | 79 个库测试、11 个应用测试通过。跨重启按原库写入、候选删改、资源缺失、合法文件替换、目录替换和备份变化分别注入。 |
| 最后校验后的并发 | SQLite 独立连接尝试写入旧库和候选库均被拒绝。Windows 已登记旧 JSON 的并发覆写也被拒绝。不同配置占用同一物理目录被拒绝。 |
| Windows 真实进程 | 应用正常退出后，由独立 SQLite 连接写入旧库或修改候选草稿，两种场景重启均拒绝切换。原库、候选库和备份保留。 |
| Windows 正常升级回退 | 9 → 10 → 9，重读旧修订、草稿、固定组卷及记录关联。通过旧编辑 IPC 复验 v3 写入仍受闸门保护。 |
| TypeScript | 52 个测试全部通过。另行执行 `latest-read.test.ts` 单项通过。 |
| 正常路径只读保全 | 两个合成库匹配 42 张业务表与 1 个注册附件，历史分值投影 1 行。 |

实际 Windows 冲突场景采用正常退出后外部写入。既有通用指针切换回归使用真实子进程终止。升级工作流的解包和候选迁移中断用例仍采用错误注入。新升级各阶段真实进程终止、物理磁盘耗尽、两款保留旧客户端和 macOS 均未测试。

## 受控升级检查点

实际执行源码 `5931fe00f4055553db194d76ccbde4c9ed4ccc9d`。Windows x64。

| 项目 | 结果 |
| --- | --- |
| Rust 全量回归 | 79 个库测试、10 个应用测试通过。包括解包与迁移中断、候选版本不匹配、同配置锁、既有指针终止和备份往返测试。 |
| TypeScript 与前端 | 52 个测试、类型检查、生产前端构建通过。 |
| Windows WebView2 | 实际点选升级并在重启后进入 Schema 10，直接 IPC 复验旧修订、附件关联、草稿、固定组卷及冻结和重复升级拒绝。v3 写入仍由原入口拒绝。通过界面回退后重启进入 Schema 9。 |
| 只读保全脚本 | 比较两个合成资源库，42 张业务表及 1 个注册附件匹配。迁移表单独核对，仅新增一条迁移记录。历史分值投影 1 行。 |
| 默认标识 Windows Release 模式 | 编译通过。实际 GUI 证据来自隔离标识构建。 |

首次 Windows 启动编译缺少内嵌前端协议特性，WebView 测试未连接。第二次启动后 IPC 注入尚未就绪。启用该特性并等待 IPC 就绪后，最终夹具全程通过。两款真实旧客户端、历史知识库桌面脚本、macOS 与精确双 PDF 未执行。

## 独立复审后续做

测试源码 `38766ac8e3f9fb00c8083064332ab0b14ec49cc8`，Windows x64。

| 项目 | 本轮实际结果 |
| --- | --- |
| `cargo test --locked` | 78 个库测试与 9 个应用模块测试通过。 |
| `npm run build` 和 `npm test` | TypeScript 检查及生产前端构建通过，52 个测试通过。 |
| `node --test tests/*.test.mjs` | 16 个测试通过。 |
| `python -m unittest discover -s tests -p 'test_content*.py'` | 36 个测试通过。 |
| `cargo build --locked --release` | Windows Release 模式编译通过。桌面应用本轮未启动。 |

Rust 与 TypeScript 实际执行同一组 11 个场景，覆盖 T11 与 T12。拒绝 5 分整题与 7.5 分已知小问的两种顺序、真实零整题与 0.25 分已知小问、超限和完整合计不足。保留部分未知，验证完整派生 4.5 分，验证非累加明细的隔离。最初 Rust 编译发现共享夹具相对路径错误，首次全量执行发现旧夹具的真实零整题仍带正分小问。两处均已修正并通过全量复测。

新增 Rust 来源测试拒绝错误原卷、缺失版本、归属正确但未绑定的不同版本、答案文件、无登记区域、越界页、他题引用、无独立记录的历史占位和被篡改的 PDF。新增 Rust 备份用例使用合成库及当前数据库层接口验证 Schema 9 备份、独立候选迁移至 10 及保全。实际二进制哈希另行登记。两款旧版、Windows GUI、历史原生脚本、macOS 与双 PDF 本轮未执行。

[50 项矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md) · [实际执行文件哈希](CONTENT-004_SCORE_01B_SOURCE_MAP.md)

## 原部分检查点

测试源码 `91d47dc36068cb956e6d05f7c1f95e8f33e9d9d4`，Windows x64。通过才计入下表。

| 执行方式 | 结果 |
| --- | --- |
| `cargo test --locked` | 75 个库测试、9 个应用模块测试通过。包含 Schema 10 合成事务测试和现有备份、资源包、根切换回归。 |
| `npm run build` | TypeScript 检查及 Vite 生产编译通过。 |
| `npm test` | 41 个 TypeScript 测试通过。 |
| `node --test tests/*.test.mjs` | 16 个辅助工具测试通过。 |
| `python -m unittest discover -s tests -p 'test_content*.py'` | 36 个审计测试通过。 |
| `cargo build --locked --release` | Windows x64 Release 模式本机 EXE 编译通过。 |

第一次 Rust 尝试因 MSVC 和 Windows SDK 路径缺失失败。使用本机 Visual Studio 环境和留存的 Windows SDK 10.0.26100.0 头文件、库及资源工具后通过。Vite 编译有既有的依赖注释和大包体警告。

GitHub Actions 现有推送触发器不包含专项分支。基线提交的 PR 工作流查询为空，分支全部运行及 Release API 查询返回 403。macOS Apple Silicon CI、实机启动、PDF 和打印无本轮通过证据。

[50 项正式矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md) · [文件及 EXE 哈希](CONTENT-004_SCORE_01B_SOURCE_MAP.md)
