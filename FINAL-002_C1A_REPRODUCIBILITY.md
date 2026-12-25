# FINAL-002-C.1-A 隔离复现

使用 Windows x64 交互桌面、WebView2、PowerShell 7、Node 24.13、Rust MSVC、Visual Studio 和 Windows SDK。工作目录 poc-001b。用独立工作树，检出交付 HEAD 获取脚本，生产源码与构建提交 0f10cc3d784eea38f5b6e93c660f9e39355f7271 一致。已有依赖可直接用，干净检出先 npm ci 并准备 Cargo.lock 缓存。此次使用本机 MSVC 14.51.36231 和工作区已备 SDK 10.0.26100.0，按会话设置 PATH、LIB、INCLUDE。未另验全新工具链。

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:KNOWPAPER_TEST_PWSH = '1'
$tag = [guid]::NewGuid().ToString('N').Substring(0,8)
$id = "org.shandong-study.score-b-test-$tag"
$env:C1_SEED = "c1-$tag"
$out = Join-Path (Resolve-Path ../..) "c1-run-$tag"
$cfg = Join-Path (Resolve-Path ../..) "$id.json"
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Set-Content -Encoding utf8 $cfg
node tests/c1-model.mjs
Push-Location src-tauri
cargo test --offline --lib db::lesson_tests::context_seed -- --exact
cargo test --offline --lib db::lesson_tests::workflow -- --exact
Pop-Location
npm run build
npm run tauri build -- --debug --no-bundle --config $cfg
$exe = 'src-tauri/target/debug/knowpaper-preview.exe'
$seed = "src-tauri/target/$env:C1_SEED/seed.knowbackup"
Get-FileHash $exe,$seed
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $out $seed --c1
```

- 仅上述两条 Rust 白名单，运行前逐项读过 build.rs 和 lesson_tests.rs 对应测试、辅助函数及文件操作。context_seed 在 tempdir 新建 11，调用业务构造方法、samples、verify_library 和 create_backup，仅向 target 下限定前缀的新目录发布种子。workflow 在自己的 tempdir 中测试草稿、并发、回收、备份、附件损坏恢复，含原有合成 SQL 约束反例及原生保留根夹具。未运行 preservation 或完整集合。其余测试被过滤。
- [客户端驱动](poc-001b/tests/b2.mjs) 检查标识、嵌入配置、独立 Roaming/Local 和恢复后目录，使用独立 WebView 数据、回环调试端口、指定子进程的原生文件对话框。只传本次生成的合成种子。新建标识、配置、目录，禁止传正式应用或正式备份。测试时保持交互桌面可用。脚本结束仅关闭自启进程。
- [专项脚本](poc-001b/tests/c1.mjs) 使用 C.0 样本及三张 PNG。客户端编辑器用真实控件、Tiptap setContent、图片输入、保存按钮，非键盘逐字录入。IPC 另测检查、来源和负例。临时缺附件夹具只在核验根目录和哈希后更名一个合成文件，在 finally 复原。数据库外部连接只读。
- [分值来源生成器](poc-001b/tests/c1-source.py) 使用 PyMuPDF。直接使用提交的 C04.pdf、C05.pdf 即可。可在单独副本运行 python tests/c1-source.py 和 pdftoppm -png -singlefile tests/C04.pdf C04，C05 同理。已核文字和两张实际渲染页。当前机器缺 reportlab，采用项目 C.0 同类工具。Poppler 提示替代中文字体，初版页眉截断已缩短并复查。
- 比对成功断言、表差异和资源，随机题目 ID、数据库行摘要、时间、构建标识以及客户端字节不会跨次恒定。调试构建未打安装包。正式库、历史原始客户端、ACL、Junction、账户、系统安全、虚拟机和重启宿主机均不在流程内。
