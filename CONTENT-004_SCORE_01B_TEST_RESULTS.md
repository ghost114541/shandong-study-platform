# SCORE-01B 本机测试结果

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
