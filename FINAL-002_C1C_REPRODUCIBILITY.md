# 隔离复现

Windows x64 交互桌面，PowerShell 7、Node 24.13、WebView2、Rust MSVC、Python 3.12、PyMuPDF 2.2 和 Pillow。使用已有 node_modules、Cargo.lock 离线依赖和 MSVC 14.51.36231、SDK 10.0.26100.0 的 x64 工具环境，未重建整机。先进入交付工作树 poc-001b。下例使用全新配置 ID 和输出目录。测试只接受隔离客户端及下列合成备份。首次启动默认 Schema 9，不能直接当作 11。先恢复合成作者库，再独立恢复零题 Schema 11 库。

```powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:KNOWPAPER_TEST_PWSH='1'
$tag=[guid]::NewGuid().ToString('N').Substring(0,8)
$id="org.shandong-study.score-b-test-$tag"
$env:C1_SEED="c1-b-$tag"
$env:C1C_EMPTY="c1-c-$tag"
$base=Resolve-Path ../..
$cfg=Join-Path $base "$id.json"
$author=Join-Path $base "c1c-input-$tag"
$out=Join-Path $base "c1c-result-$tag"
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Out-File -Encoding utf8 -NoClobber $cfg
npm run build
npm run tauri build -- --debug --no-bundle --config $cfg
foreach($t in 'pack_tests::dev009_reuses_unchanged_revision_and_rejects_stale_confirmation','paper_tests::dev006_projection_shares_context_and_identity_stays_pinned','lesson_tests::context_seed','lesson_tests::c1c_empty_library'){
  cargo test --manifest-path src-tauri/Cargo.toml --offline --lib "db::$t" -- --exact
}
$exe='src-tauri/target/debug/knowpaper-preview.exe'
$seed="src-tauri/target/$env:C1_SEED/seed.knowbackup"
$empty="src-tauri/target/$env:C1C_EMPTY/empty.knowbackup"
Get-FileHash $exe,$seed,$empty
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $author $seed --c1 --c1c-prepare
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $out $author --c1 --c1c $empty
python -X utf8 tests/c1b-check.py $out --c1c
```

每个 Rust 过滤器须恰好执行 1 项。白名单只在临时库测试预检、版本复用、固定投影、合成种子或空库备份。pack_tests 的 dev009-fixtures.py --all 仅在临时目录生成容器样本。未运行完整 Rust 集合。C.1 作者准备会执行前置 UI 录入、上下文风险检查和合成原卷绑定，无需正式库。运行输出不得提交整个目录。

本次作者种子 SHA-256 为 4951d926fa2dbd10a49c20264553a5b8a6e54bda95502da83ff7c270ab44c627，空库为 bcce4f2f32943c0cb9a73a99dac3675f2ebf98d6c3362ecf29994cbf3e3a9024，作者备份为 6ad617d67946febb98844250d607d8b5c1af3dbb070241186a8310b96489f4e7。复跑时随机身份、时间、PDF 元数据和哈希会变化。以同次前后相等、退出码 0 和 Verified 为准。

独立离线检查可复制 final002c1c-evidence 到空目录，将副本路径赋给 $out 后执行以下命令。文件摘要以原始 LF 字节为准，Windows 检出可能转换文本换行。脚本按 JSON 内容比较。

```powershell
python -X utf8 tests/c1c-check.py $out preserve
python -X utf8 tests/c1b-check.py $out --c1c
```

不含可直接恢复的库或包。需要复现安装、确认门禁、IPC 时运行完整的上述隔离流程。
