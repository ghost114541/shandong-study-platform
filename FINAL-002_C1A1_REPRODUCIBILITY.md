# FINAL-002-C.1-A.1 隔离复现

在 Windows x64 交互桌面使用独立工作树，进入 poc-001b。使用 Node 24.13、PowerShell 7、WebView2、Rust MSVC 和已准备的 npm 与 Cargo.lock 依赖。干净副本先 npm ci 并准备 Cargo 离线缓存。本机沿用 MSVC 14.51.36231 与工作区 SDK 10.0.26100.0，按会话配置 PATH、LIB、INCLUDE。未验证空白机器安装。

运行前已读 build.rs、context.rs 的纯时间测试，以及 lesson_tests.rs 中 context_seed、fresh、samples、act、commit 和夹具写入路径。Windows 构建走 tauri_build，种子仅在 tempdir 创建 Schema 11 合成数据，校验后在 target 下新建 c1- 前缀目录写备份。仅运行下列两个精确过滤项，未运行 workflow、preservation 或完整 Rust 集合。

```powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:KNOWPAPER_TEST_PWSH='1'
$tag=[guid]::NewGuid().ToString('N').Substring(0,8)
$id="org.shandong-study.score-b-test-$tag"
$env:C1_SEED="c1-$tag"
$cfg=Join-Path (Resolve-Path ../..) "$id.json"
$out=Join-Path (Resolve-Path ../..) "a1-$tag"
New-Item -ItemType Directory $out
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Set-Content -Encoding utf8 $cfg
node tests/c1-model.mjs
cargo test --manifest-path src-tauri/Cargo.toml --offline --lib db::context::expiry_boundary -- --exact
cargo test --manifest-path src-tauri/Cargo.toml --offline --lib db::lesson_tests::context_seed -- --exact
npm run build
npm run tauri build -- --debug --no-bundle --config $cfg
$exe='src-tauri/target/debug/knowpaper-preview.exe'
$seed="src-tauri/target/$env:C1_SEED/seed.knowbackup"
Get-FileHash $exe,$seed
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id "$out/run" $seed --c1
node tests/c1a1-audit.mjs "$out/run"
```

仅用本次合成备份。驱动检查 exe 嵌入标识、独立 Roaming/Local 和恢复根目录，使用独立 WebView 数据及回环调试端口。通过指定客户端原生文件对话框恢复。Tiptap setContent、按钮、文件输入与 IPC 配合，不是逐字键入。原卷替换、附件改字节与更名仅对验证路径及 SHA-256 后的合成副本操作，finally 复原。外部 SQLite 连接只读。不要传入正式程序或个人备份。

可单独运行 `node tests/c1a1-audit.mjs ../final002c1a1-evidence` 复查公开摘要。跨次运行中时间、随机 ID、签发凭据、行摘要和生成物字节可变。比对测试结果与增量，勿复用旧配置。
