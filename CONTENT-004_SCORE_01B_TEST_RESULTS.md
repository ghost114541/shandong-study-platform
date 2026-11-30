# SCORE-01B 本机测试结果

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
