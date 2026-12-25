# Windows 隔离复现

运行目录为 poc-001b。使用 Node 24.13、PowerShell 7、WebView2、Rust MSVC、VS 18 Community 14.51.36231、SDK 10.0.26100.0 x64 工具环境，沿用既有 node_modules、Cargo.lock 和离线依赖。交付树生产源码与构建提交一致。只检查公开证据可运行以下命令，无需客户端。

~~~powershell
node tests/c1c1-check.mjs
~~~

完整复跑需要 C.1-C 的合成空库 empty.knowbackup 及同次输出目录内 first.studyzip、next.studyzip、round.knowbackup。原始容器不入 Git。缺失时参看 [C.1-C 合成准备](FINAL-002_C1C_REPRODUCIBILITY.md)，在该阶段基线和独立测试标识下准备，遵循对应白名单。本轮复用已有输入，没有执行上一阶段 Rust 测试。空库 SHA-256 为 bcce4f2f32943c0cb9a73a99dac3675f2ebf98d6c3362ecf29994cbf3e3a9024，两个包和 round 的摘要见 [client.txt](final002c1c1-evidence/client.txt)。重建会改变随机键、时间及哈希。

在已设置 MSVC 和 SDK 的 PowerShell 会话中使用新的标识及输出目录。下面的输入位置对应本次工作区，可替换为同来源的合成输入。每个过滤器必须恰好运行一项。两次客户端顺序运行，各自先恢复空库并重启，不能并行共用标识。

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:KNOWPAPER_TEST_PWSH='1'
$tag=[guid]::NewGuid().ToString('N').Substring(0,8)
$id="org.shandong-study.score-b-test-$tag"
$base=Resolve-Path ../..
$cfg=Join-Path $base "$id.json"
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Out-File -Encoding utf8 -NoClobber $cfg
$empty='src-tauri/target/c1-c-c1c72f04/empty.knowbackup'
$packs=Join-Path $base 'c1c-result'
$exe='src-tauri/target/debug/knowpaper-preview.exe'
npm run build
npm run tauri build -- --debug --no-bundle --config $cfg
Get-FileHash $exe,$empty
foreach($t in 'c1c1_scope_and_plans','dev003_t06_t07_t08_link_and_search_current_without_duplicates'){
  cargo test --manifest-path src-tauri/Cargo.toml --offline --lib "db::tests::knowledge_tests::$t" -- --exact --nocapture
}
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id "$base/perf-$tag" $empty --c1 --c1c1-perf
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id "$base/reg-$tag" $empty --c1 --c1c1 $packs
Get-FileHash $exe
~~~

实测另执行 cargo check --offline --manifest-path src-tauri/Cargo.toml --lib。Rust 白名单源码位于 src-tauri/src/db/knowledge_tests.rs，辅助函数 database、content、text 见同目录 tests.rs，仅使用临时目录。第一项检查省略范围、公式、组合元数据和查询计划，第二项检查当前修订、别名、固定组卷及知识点。没有运行完整集合。

tests/c1c1-perf.mjs 仅对已验证隔离目录下的空库和 2,000 题库追加合成行。tests/c1c1.mjs 通过正式 IPC 创建夹具与执行搜索，T23 在测试 WebView 回调 Map 中推迟一次真实成功响应，未伪造结果。新输出以脚本内断言、退出码、表与文件相等、客户端截图为准，离线脚本只检查仓库随附证据。
