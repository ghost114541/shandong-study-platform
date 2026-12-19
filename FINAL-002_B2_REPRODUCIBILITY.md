# Windows 合成复现

使用 Windows x64、WebView2、Visual Studio 开发环境和 Windows SDK、Rust MSVC、Node 24、Python 3、可执行的 pdftotext.exe、pdftoppm.exe 及 PowerShell 7。工作目录 poc-001b。新检出先 npm ci 并准备 Cargo.lock 对应依赖缓存。本次在现有独立工作树用新生成输入实跑，未另做无缓存纯净克隆试验。未设置 B2_GENERATED 时保留旧的本机固定哈希测试路径。

下面为等价复现命令，使用两个新随机标识和独立输出。运行前核对 build.rs、两条白名单测试与脚本。原生对话框需要交互式桌面。不要运行完整 Rust 集合。

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:KNOWPAPER_TEST_PWSH = '1'
$tag = [guid]::NewGuid().ToString('N').Substring(0,8)
$env:B2_GENERATED = "b2-gen-$tag"
$env:B2_OUTPUT = "b2-seed-$tag"
$exe = 'src-tauri/target/debug/knowpaper-preview.exe'
npm run build
function New-LessonTestBuild {
  $id = 'org.shandong-study.score-b-test-' + [guid]::NewGuid().ToString('N').Substring(0,8)
  $cfg = Join-Path (Get-Location) "$id.json"
  @{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Set-Content -Encoding utf8 $cfg
  npm run tauri build -- --debug --no-bundle --config $cfg | Out-Host
  return $id
}
$author = New-LessonTestBuild
node tests/final001.mjs $exe $author "src-tauri/target/$env:B2_GENERATED" --b2-fixtures
Push-Location src-tauri
cargo test --lib --offline db::lesson_tests::workflow -- --exact
cargo test --lib --offline db::lesson_tests::preservation -- --exact --nocapture
Pop-Location
$reader = New-LessonTestBuild
node tests/b2.mjs $exe $reader "src-tauri/target/b2-results-$tag" "src-tauri/target/$env:B2_OUTPUT/seed.knowbackup"
```

生成器从独立空库升级到 10，使用原创 PDF 和图片制作 v2 包 1.0.0、1.1.0、1.2.0，安装并增加个人版、收藏、重点、组卷和草稿。P 测试调用 dev009-fixtures.py 生成 v1，补表格和审核并迁移，打印 BEFORE、AFTER，最后导出七篇讲解的合成备份。B.2 通过正式恢复入口进入 11。脚本的异常退出只针对本脚本 spawn 的客户端，缺图只暂移该合成库中的指定哈希图片并在 finally 还原。输出包含本地备份及 WebView 配置，勿整体上传。

实跑生成器使用 8a05ea8 构建，客户端 SHA-256 为 77f601225bd97eeca051b926a82add519c344fbbce71fa829bdbaf8b49f90bbc。最终构建 a3f645b 未更改生成器和生产 Rust。保留 [生成日志](final002b2-evidence/b2-gen2.txt)、[迁移](final002b2-evidence/b2-generated3.txt)、[工作流](final002b2-evidence/b2-workflow-3.txt) 和 [客户端日志](final002b2-evidence/b2-r9.txt)。各次文件哈希及自增 ID 可能不同。
