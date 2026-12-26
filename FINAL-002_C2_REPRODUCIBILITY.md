# FINAL-002-C.2 复现

Windows x64 交互桌面、PowerShell 7、Node 24、Rust MSVC、WebView2、Python 3、PyMuPDF 与 Pillow。使用已有依赖和 Cargo 离线缓存，VS 18 Community 14.51.36231、SDK 10.0.26100.0 x64 的 PATH、LIB、INCLUDE 已预设。无洁净新机结论。下列命令从交付树 poc-001b 运行。

## 公开证据复核

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$copy=Join-Path $env:TEMP ([guid]::NewGuid().ToString('N'))
Copy-Item ../final002c2-evidence $copy -Recurse
python -X utf8 tests/c2-check.py $copy
python -X utf8 tests/c1c-check.py "$copy/life" preserve
python -X utf8 tests/c1b-check.py "$copy/life" --c2
python -X utf8 tests/c1b-check.py "$copy/print"
~~~

先核仓库文件，再在副本重新渲染。不同渲染器版本可能影响 PNG 摘要及公式提取顺序。c2-check.py 直接用原始分页响应复算逻辑 ID 与当前修订，核页号、末页标志、共同筛选和重复项。20 组含普通文字、跨样式、表格、两类公式、多小问、空串、无结果、数学筛选。空串四范围各 36 题，每页两条。硬换行处“命中次行”不跨行匹配。“共用词”三个字段命中同一题，全文仅一条。每轮共 151 个分页请求，另有 74 个期望断言和 78 组恢复响应比较。

## 实测运行方式

在单独工作树使用全新测试标识，输入只用 [C.1-C](FINAL-002_C1C_REPRODUCIBILITY.md) 留存的两份合成备份。缺失时须先另行准备同源输入，不能用用户备份代替。本次未运行种子生成 Rust。仅审查并执行 build.rs 的 Windows 构建和 db/context.rs 的 expiry_boundary 单元测试，后者为纯 Duration 比较，恰好 1 项，过滤 84 项。

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:KNOWPAPER_TEST_PWSH='1'
$tag=[guid]::NewGuid().ToString('N').Substring(0,8)
$id="org.shandong-study.score-b-test-$tag"
$base=Resolve-Path ../..
$cfg="$base/$id.json"
$seed='src-tauri/target/c1-b-c1c72f04/seed.knowbackup'
$empty='src-tauri/target/c1-c-c1c72f04/empty.knowbackup'
if((Get-FileHash $seed).Hash -ne '4951d926fa2dbd10a49c20264553a5b8a6e54bda95502da83ff7c270ab44c627'){throw 'seed'}
if((Get-FileHash $empty).Hash -ne 'bcce4f2f32943c0cb9a73a99dac3675f2ebf98d6c3362ecf29994cbf3e3a9024'){throw 'empty'}
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Out-File -Encoding utf8 -NoClobber $cfg
npm run build
npm run tauri build -- --debug --no-bundle --config $cfg
$exe='src-tauri/target/debug/knowpaper-preview.exe'
Get-FileHash $exe
node tests/c1-model.mjs
cargo test --manifest-path src-tauri/Cargo.toml --offline --lib db::context::expiry_boundary -- --exact
$a="$base/author-$tag"
$b="$base/print-$tag"
$l="$base/life-$tag"
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $a $seed --c1 --c1c-prepare
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $b $seed --c1 --c1b
python -X utf8 tests/c1b-check.py $b
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id $l $a --c1 --c1c $empty --c2
python -X utf8 tests/c1b-check.py $l --c2
node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id "$base/search-$tag" $empty --c1 --c1c1 $l --c2
Get-FileHash $exe
~~~

串行复用同一隔离测试标识，驱动检查嵌入配置、独立 Roaming/Local 和测试标记，每次独立 WebView 数据目录，回环调试。先恢复合成库再执行，外部 SQLite 只读。实际按钮、Tiptap setContent、文件输入、原生对话框和 IPC 配合。文件损坏夹具只作用于已验路径与哈希的合成副本，finally 复原。不得整体提交运行目录。

本次 author 备份 75f53bae1c811db25b1c89bc23220a1b5e02729fb75a0a540ad026060f7e7d05。主链首次未点击“阅读当前修订”导致等待超时，第二次冲突夹具在首个 PDF 目录尚未建立时读取失败，移到首卷成功后。第三次全通过，第四次补充小问命中和居中截图。检索先以旧夹具试跑，再用本轮输入扩充多小问和错图，最终以 life4 和 reg5 为准。测试驱动调整均未改生产。时间、标识、凭据、摘要可跨次变化。程序返回码须为零，核日志与实物，勿只看截图。
