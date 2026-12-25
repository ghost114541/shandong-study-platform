# FINAL-002-B.2.1 源码与复现

|范围|定位|核验入口|
|---|---|---|
|R07|[Lessons](poc-001b/src/lessons.tsx#L237) 的 run、open、refresh、布局清理、start、recover 和 loadBin。后端 [Start](poc-001b/src-tauri/src/db/lessons.rs#L651) 核节点和基线|[回调暂扣与 T01–05](poc-001b/tests/b21.mjs#L47)|
|R08|[Question / QuestionRead](poc-001b/src/lesson-content.tsx#L96) 的身份键、清理、非法固定号及错误分支|[组件探针](poc-001b/tests/b21.mjs#L159)|
|R09|[session](poc-001b/src-tauri/src/db/lessons.rs#L302)、[dependencies 与 repair_preview](poc-001b/src-tauri/src/db/lessons.rs#L452)、[同事务复算](poc-001b/src-tauri/src/db/lessons.rs#L658)、[原提交路径](poc-001b/src-tauri/src/db/lessons.rs#L745)、[预览与取消](poc-001b/src/lessons.tsx#L410)|[故障、修复与保全](poc-001b/tests/b21.mjs#L283)|
|R10|[固定题与原题](poc-001b/src/lesson-content.tsx#L125)|[创建与 DOM 断言](poc-001b/tests/b21.mjs#L225)|
|复用|[隔离身份与快照](poc-001b/tests/b2.mjs)、[Rust 白名单](poc-001b/src-tauri/src/db/lesson_tests.rs)|原 40 项保留在 originalRegression，专项由 --b21 选择|

## Windows 复现

按 [B.2 复现](FINAL-002_B2_REPRODUCIBILITY.md) 配置已审核的编译环境、独立标识、合成生成器和交互桌面。仅使用测试标识的 debug no-bundle 构建。以下从 poc-001b 开始，变量沿用原文。先用已验证的 Schema 11 合成种子运行专项，随后以已生成的 Schema 10 目录设置 B2_GENERATED，设置尚不存在的 B2_OUTPUT。每次用新的输出目录。请勿省略合成输入环境变量。

```powershell
node tests/b2.mjs $exe $reader "src-tauri/target/b21-first-$tag" $existingSyntheticSeed --b21
Push-Location src-tauri
cargo test --lib --offline db::lesson_tests::workflow -- --exact --nocapture
cargo test --lib --offline db::lesson_tests::preservation -- --exact --nocapture
Pop-Location
$seed = "src-tauri/target/$env:B2_OUTPUT/seed.knowbackup"
node tests/b2.mjs $exe $reader "src-tauri/target/b21-special-$tag" $seed --b21
node tests/b2.mjs $exe $reader "src-tauri/target/b21-core-$tag" $seed
```

专项使用锁定依赖中的 esbuild 对 Question 源码单独打包，在测试 WebView2 第二个 React 根中同步换参，读取实际 IPC。普通页面的延迟测试只暂扣匹配结果的 Tauri 回调，释放原值，不修改生产脚本。此方法依赖当前 Tauri 调试回调表。只公开合成截图、行摘要和日志摘录。
