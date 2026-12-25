# C.1-B 隔离复现

在 Windows x64 交互桌面、PowerShell 7 中使用最终交付工作树，进入 poc-001b。生产文件与 8a329d8 一致，交付提交另含驱动。使用 Node 24.13、WebView2、Rust MSVC、Python 3.12、PyMuPDF 2.2 和 Pillow。需 npm ci 依赖、Cargo.lock 离线缓存及可用的 MSVC 与 Windows SDK 环境。本次用 MSVC 14.51.36231 和工作区 SDK 10.0.26100.0，按会话配置 PATH、LIB、INCLUDE。未验证空白机器安装。

运行前检查 src-tauri/build.rs、db/mod.rs、paper_tests.rs、attachments.rs 的 fixture、context.rs、lesson_tests.rs 的 context_seed、fresh、samples、act、commit 及输出限定。下列白名单只在临时库新建数据，或运行时间边界断言。附件测试只移除其临时目录内自建图片，种子备份仅新建在 target/c1-b-*。不运行其他 Rust 测试。

```powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:KNOWPAPER_TEST_PWSH='1'
$tag=[guid]::NewGuid().ToString('N').Substring(0,8)
$id="org.shandong-study.score-b-test-$tag"
$env:C1_SEED="c1-b-$tag"
$cfg=Join-Path (Resolve-Path ../..) "$id.json"
$out=Join-Path (Resolve-Path ../..) "c1b-run-$tag"
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Out-File -Encoding utf8 -NoClobber $cfg
node tests/c1-model.mjs
foreach($t in 'paper_tests::dev006_projection_shares_context_and_identity_stays_pinned','context::expiry_boundary','lesson_tests::context_seed','paper_tests::dev006_invalid_answer_analysis_image_blocks_pair_only_at_export'){
  cargo test --manifest-path src-tauri/Cargo.toml --offline --lib "db::$t" -- --exact
}
npm run build
npm run tauri build -- --debug --no-bundle --config $cfg
$exe='src-tauri/target/debug/knowpaper-preview.exe'
$seed="src-tauri/target/$env:C1_SEED/seed.knowbackup"
Get-FileHash $exe,$seed
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $out $seed --c1 --c1b
python -X utf8 tests/c1b-check.py $out
```

仅传本轮隔离二进制和合成备份。驱动用回环调试、Tiptap、原生选择对话框、按钮和实际 IPC。先按 C.1-A.1 准备 17+12 样本，再分支执行 tests/c1b.mjs。取消用真实界面，批量导出由主窗口 IPC 发起，隐藏窗口按生产流程排版。断言成功需进程退出码 0 和最终输出 Verified。测试未调用正式库。运行摘要见 [build](final002c1b-evidence/build.txt)、[模型](final002c1b-evidence/model.txt)、[客户端](final002c1b-evidence/client.txt)。

独立复核可复制 final002c1b-evidence 到空目录，传入该副本给 tests/c1b-check.py，脚本会重新生成 pages 和 pdf.json。比较原记录及渲染图，留意不同提取器的公式顺序差异。跨次运行 ID、时间、数据库与文件摘要可变。本次额外附件白名单在导出后运行。电子成品与视觉检查不等同实体打印或人工学科审核。
