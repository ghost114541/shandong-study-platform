# 复核与复跑

## 公开证据

从交付树根目录执行。Python 3.12.0，PyMuPDF 绑定报告 2.2，Pillow 12.1.1。检查器在临时副本重渲染 PDF，比较交付清单，生成差异时先查字体、渲染器版本和平台。无需启动客户端。须保留仓库 poc-001b/output/final002c0 下 C10、C11、C14 三张原创 PNG 作为像素基准。首次单独打包检查脚本和新证据时漏带这组已跟踪图片，补齐暂存树导出范围后复核。

~~~powershell
git log -1 --diff-filter=A --format=%H -- FINAL-002_D_REPORT.md
git diff c6ee7b4bff971a10e8e0aa398c023ff781c60c90 HEAD -- poc-001b/src poc-001b/src-tauri
python -X utf8 poc-001b/tests/daily-check.py
~~~

[检查器](poc-001b/tests/daily-check.py)重算辅助增量、行摘要与检索简表，复用 c1c-check.py preserve、c1b-check.py --c2、c2-check.py --daily。最后一个参数仅选择本次 life 的 16 份，不读取 C.2 另组 18 份。旧调用保持双组。以退出码和末行 D offline PASS 为准。只读数据库结果由运行时日志支撑，公开摘要不能独立重跑 PRAGMA。

## 原生实测方式

Windows x64 交互桌面，PowerShell 7.6.9、Node 24.13.0、Cargo 1.100.0、VS 18 Community 14.51.36231、现有 Microsoft Windows SDK CPP/x64 解包目录（含 bin、Include、um/x64、ucrt/x64），10.0.26100.0，WebView2。沿用已有依赖和 Cargo 离线缓存，未做新机安装。以下命令使用本次工作树旁的 SDK 布局，输出目录须全新。测试会操作应用自己的系统文件对话框，须串行。

~~~powershell
$dest=Join-Path (Resolve-Path ..) ('daily-'+[guid]::NewGuid().ToString('N'))
pwsh -NoProfile -File poc-001b/tests/daily.ps1 -OutDir $dest -Sdk (Resolve-Path ../b1sdk/c)
~~~

[脚本](poc-001b/tests/daily.ps1)开头核三份本地原创输入 SHA，路径相对 poc-001b。b2-seed-b21b9ec26 来源 [B.2.1](FINAL-002_B21_REPORT.md)，c1-b-c1c72f04 和 c1-c-c1c72f04 来源 [C.1-C](FINAL-002_C1C_REPRODUCIBILITY.md)。无这些原始合成备份时只做公开复核，不能拿个人备份替代。没有重新生成 Rust 种子。驱动使用仓库 tests/C04.pdf、C05.pdf 与 output/final002c0/samples.mjs。脚本启动时生成新标识，不复用交付配置。

[配置](final002d-evidence/config.json)只覆盖标识和已单跑的构建钩子。WebView 回环调试，独立 Roaming/Local 检查、嵌入标识、专用标记、每组独立 WebView 目录。实际依次运行 b2.mjs 的 lesson、c1.mjs 制包准备、c1c.mjs 生命周期、c1c1.mjs 检索和 daily.mjs 入口实测。仅在 lesson 的草稿测试强停该隔离子进程。每段结束核 EXE。构建检查 build.rs 的 Windows 分支。唯一 Rust 测试命令如下，源码 db/context.rs 仅比较 1800 秒边界前后纳秒，无数据库及权限操作。

~~~powershell
cargo test --manifest-path poc-001b/src-tauri/Cargo.toml --offline --lib db::context::expiry_boundary -- --exact
~~~

## 运行偏差与交付选择

[试跑摘录](final002d-evidence/pilot.txt)保留 SDK 包路径初配错误、首启误期望 11、旧 B.2 驱动未处理新增固定例题核对导致等待和退出超时。修正 SDK 变量，首启按实际设计另测 9，11 只经隔离恢复。测试驱动逐项点击核对并给并发夹具取得本次凭据，未改生产。最终新标识全套重跑，不拼接试跑结果。保留构建警告，包括大块和依赖指令。

只交付最终各段顶层 JSON、选定截图、实际双卷、去工作路径的日志及配置。不提交运行目录、EXE、数据库、备份、WebView、归档包或用户内容。复核脚本读取交付布局，原生输出用 .log，归档日志改为 .txt。时间、标识、会话和构建散列可随复跑变化。
