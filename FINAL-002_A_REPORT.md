# FINAL-002-A 核心读题修复与学习设计

2026-12-18 · 开发自测，待网页端独立验收。**整体 PARTIAL**。A0 的 Windows 合成入口回归与全新制包流程结果见[矩阵](FINAL-002_A_REGRESSION_MATRIX.md)。追加 Rust 测试存在失败和执行偏差，不能宣称本轮完全符合约束。

## 执行偏差

我在未逐项排除权限用例时启动了额外的 cargo test --lib。db/protection_tests.rs 的 dev010_t28 在 tempfile 新建的临时备份输出目录上执行 icacls /deny 写权限，再 /remove:d。两条命令成功断言及用例通过，违反本轮禁止修改 ACL 的要求。作用目标是该临时目录，未对正式库、既有用户目录或系统设置执行权限修改。没有独立的前后 ACL 快照。后续未再运行该用例。另一个附件用例 dev005_t05 在 attachments.rs:574 因 Windows 拒绝创建 Junction 失败，未更改权限绕过。原始日志保留在 C:/download/KnowPaper/f2run/rust-all.log。此轮不改变任何旧验收或正式门禁。

## 交付边界

远端 HEAD 为 main @ ccda8e1fba1120f78959f030fdad490fd31ffff3。远端 final/final-001-product-audit @ a5a0aea7d36644aa30b28885d713b8180e9216f2 为实际父基线。新工作树 C:/download/KnowPaper/final002，分支 final/final-002-core-functions。原工作树 content/content-004-score-safety @ 2f568a4 和未跟踪 scripts/__pycache__/ 保留。冻结 PREP-A @ f460727、G05 @ e7bb422 只核对引用。未运行历史客户端、读取正式配置或活动库、扩库、合并 main、发版或变更 Schema 和包协议。测试空库仅调用已有 9 → 10 升级命令。

生产及首版驱动 bdf0d3942f2f22bde7321a1625f55d018d9b77f9，扩展驱动 de655afd731c9200da5b0fceddbe0001667c19ca，最终被测代码 84c8aa29c29ac889a74e04791b6f4d032d2a5c95。最终交付提交为本报告首次入库的提交，可用 git log -1 --diff-filter=A --format=%H -- FINAL-002_A_REPORT.md 定位。Git 提交不能在自身正文中嵌入自身哈希，推送后实际 HEAD 另列于交付回执。

## 根因与修复

1. main.tsx 初始 editor → sqlite-workspace.tsx 列表首题和侧栏 → sqlite.current → editor_ipc.rs current_revision → db/questions.rs Revision::decode → db/content.rs check_version 仅支持 1、2。基线搜索预览有 mixedRevision，完整题、收藏、原卷经 main 另探测当前版，误将 unsupported_content 一律视作 v3。exact-workspace.tsx 再读当前，可能丢掉原先指定的修订。历史对照见 FINAL-001_GAP_REGISTER.md A0。本轮在同一新库上以旧 IPC 复现拒读，未启动旧二进制。
2. src/sqlite-api.ts 将当前和固定目标收敛到 mixedRead。旧解码器仅在版本不支持时转精确 IPC，db/score_sources.rs 校验版本、来源及历史证据。两者拒绝则提示原始未知版本；其他错误保留。resolveQuestion 检查题目与指定修订归属。保留审核、未知分值与原内容，未加静默转换或写入。精确编辑中显式读取旧题沿用已有内存投影。
3. src/main.tsx 与 src/sqlite-workspace.tsx 区分冷启动和手动返回题库。启动取首题，手动返回可选其他题，避免首条 v3 强制跳回；单题报错仍保留列表。db/questions.rs 仅读题干首个非空文本节点前 36 字，结合学科、修订号，缺文字回退 ID 尾段。db/paper_files.rs 补齐摘要类型，db/tests.rs 校验预览。未改库表。
4. src/exact-workspace.tsx 对已非当前的指定修订进入历史阅读，当前个人优先、公共首版可选。src/search-workspace.tsx、favorites-workspace.tsx、paper-reader.tsx 传递修订，组卷继续走固定 ID。db/exact_composition.rs 的 load_question 按版本读指定修订并校验哈希、计分和来源，未重定向到最新题。
5. 开发机 Windows 11 10.0.26300，WebView2 安装目录 159.0.4402.55，Node 24.13.0、Cargo 1.100、MSVC 14.51、已有 SDK 10.0.26100。npm ci 对 floating-ui 锁依赖报错，含离线与 legacy-peer-deps 重试。npm install --no-save --no-audit --no-fund 构建，未改锁文件。初缺 link.exe、kernel32.lib，加载已有 native-env.ps1 指向 SDK。npm run build 生成前端，Tauri debug --no-bundle 嵌入独立 identifier 和已构建 dist。非安装包验收。锁文件可复现性仍需单独处理。

## 后续建议

[知识讲解设计](FINAL-002_KNOWLEDGE_DESIGN.md)建议先审只读学习闭环与讲解修订、附件、审核、包和旧库兼容边界。[结构审计](FINAL-002_QUESTION_STRUCTURE_AUDIT.md)建议先复用整题和小问，补上下文核对，再决定选项键和跨题材料是否需要新版本。大库摘要性能、重复读取开销、损坏附件和并发变更未完整验证。保留 SCORE-01B 原结论和暂停项。等待独立审查，不启动下一阶段。
