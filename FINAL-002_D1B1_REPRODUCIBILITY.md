# DEC-D1-06 后的复现与尝试记录

## 可离线复核

在 poc-001b 运行 python -X utf8 tests/d1b1-check.py。仅使用仓库中的摘要、日志和历史 SQL。脚本本次文件 SHA-256 3a3270c3b2c07bbf77abf1cd2fe25259fef46b8426f348d203274bc89a967940。Windows 换行可能有差异。

[provenance.json](final002d1b1-evidence/continued/provenance.json)记录五次实际构建源码、配置标识、配置及 EXE SHA-256。scripts 对应 ui6，richScripts 对应 richui2 补充驱动，canonicalScripts 对应交付脚本统一 LF。旧读者启动使用同一 b2.mjs 与 reader.ps1，早期 d1b1.mjs 仅有旧读者及业务分支，后续追加错误页和 rich 验证。未将早期试跑脚本的未留存字节哈希冒充为交付版。最终源码 16f71cebfc73b7c89534e4f73805666675c42a6c，EXE 41c25ecb3efee26c7301eea6b3d35f9b2e552cc19d111cad396be27a3b91774d。最终 Rust r5 基于 9fba90c，之后仅变更前端、测试驱动与交付文件。

## 执行方式

沿用下方预检的 Windows SDK、MSVC、PowerShell 7 配置，Node 24.13、WebView2 和已有离线依赖。在独立干净树 poc-001b 运行，不运行预检探针。新建空实验目录 $lab，生成全新不同标识，禁止复用原有目录。以下用交付脚本复现，构建后保留 EXE 副本，检查其 SHA-256 以及内嵌配置。驱动自行检查标识和独立目录并用回环调试。

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:KNOWPAPER_TEST_PWSH='1'
$lab=(New-Item -ItemType Directory (Join-Path $env:TEMP ([guid]::NewGuid().ToString('N')))).FullName
$id='org.shandong-study.score-b-test-'+[guid]::NewGuid().ToString('N').Substring(0,8)
@{identifier=$id;build=@{beforeBuildCommand=''}}|ConvertTo-Json|Set-Content "$lab/config.json"
npm run build
npm run tauri build -- --debug --no-bundle --config "$lab/config.json"
Copy-Item src-tauri/target/debug/knowpaper-preview.exe "$lab/client.exe"
Get-FileHash "$lab/client.exe"
node --disable-warning=ExperimentalWarning tests/b2.mjs "$lab/client.exe" $id "$lab/ui" $lab --d --d1b1 client
~~~

精确白名单为以下每行一个测试，除两个同名子进程外每次只匹配 1 个。--lib 仅合成迁移、恢复和保全，--bin 仅合成根、进程、切换、读写异常。执行前复核源码，禁止扩大过滤范围。

~~~powershell
$manifest='src-tauri/Cargo.toml'
foreach($n in @('initial','boundaries','negatives','compatibility','processes')){
  cargo test --offline --manifest-path $manifest --bin shandong-poc-001b "library_root::startup::tests::$n" -- --exact --nocapture
}
foreach($n in @('library_root::tests::dev010_t11_failed_candidate_keeps_current_database','library_root::tests::score_b_restart_rejects_non_upgraded_candidate_and_keeps_old_root','library_root::safety_tests::dev0101_control_write_failure_preserves_committed_root')){
  cargo test --offline --manifest-path $manifest --bin shandong-poc-001b $n -- --exact --nocapture
}
foreach($n in @('db::startup::historical_files','db::protection_tests::dev010_t06_restore_old_schema_in_isolation')){
  cargo test --offline --manifest-path $manifest --lib $n -- --exact --nocapture
}
$prevTemp=$env:TEMP
$prevTmp=$env:TMP
try {
  $env:TEMP=(New-Item -ItemType Directory "$lab/rich").FullName
  $env:TMP=$env:TEMP
  cargo test --offline --manifest-path $manifest --lib db::protection_tests::d1b1_populated_preservation -- --exact --nocapture
} finally { $env:TEMP=$prevTemp; $env:TMP=$prevTmp }
python tests/d1b1-rich.py $lab
node --disable-warning=ExperimentalWarning tests/b2.mjs "$lab/client.exe" $id "$lab/richui" $lab --c1 --d1b1 existing
~~~

旧读者另在 846613a 基线用不同全新标识执行相同的 Debug 构建，复制为独立实验目录 old.exe。先确认提交与隔离配置，保存哈希后，在交付树执行 tests/d1b1-reader.ps1 -Lab $lab -Id $oldId -Expected $oldHash。该脚本额外仅匹配 library_root::startup::tests::reader_fixture --exact --ignored，按状态分别生成合成根，核文件后改名保留。历史旧读者实测用 19782f6 阶段的测试夹具，未把它记为原版发行文件。不得指向正式配置。

## 逐次异常与修正

- [check1](final002d1b1-evidence/continued/check1.txt) 窗口借用和 persist 可见性错误。[r1](final002d1b1-evidence/continued/r1-initial.txt) 测试同名遮蔽。修正后 r2、r3 各七项通过，r4 四项通过，r5 重新执行十一项。源定位中 PowerShell 通配路径未展开，改用目录及 rg 过滤。一次移除临时重试代码时 node --check 指出残余表达式，修正后通过。
- ui1 状态 try_lock 竞争。ui2 驱动误用备份中的 study-math，改为默认 dev003-demo-functions。ui3 真实入口缺失，后台等待状态锁解决，移除驱动重试。ui4 正常链通过。ui5 缺日志已拒绝，错误页关闭两次等待超时，检查时该 PID 后续已消失。改为成功后才挂载工作区。ui6 全链通过。web 各次构建有分块体积提示。
- richui1 驱动未解构 evaluate，在 9 界面失败。修正后仅对本轮已核第 19 代 9 使用 --resume9 回退，richui2 从 11 重做三组。常规重跑不传恢复标志。全部尝试日志按同名 txt 保留，去除了机器路径和终端控制符。无真实断电、磁盘耗尽、系统权限更改、Junction 或完整 Rust 集合。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# 预检复现与构建绑定

基线 ebcb77b6cdccac188d8b15d2935f133367414eef。实际 Debug 构建为基线加 [probe.ps1](final002d1b1-evidence/probe.ps1) 在内存生成并临时写入的 main.rs，附加标识与路径断言、三次目录观测和退出。无单独生产源码提交。finally 恢复原字节，git status 复核生产树无差异。复用已有 dist，未核验前端来源，不作 GUI 结论。

|实测对象|SHA-256|
|---|---|
|probe.ps1|0A9B954A25CE7EE81A763BFFED20E86579B9B91CF38210F7F62A96290C8E8FD5|
|config.json|109A42157068FE0821DFD2D5047E708BC6749D6B33DADBA0A0E7DB7183E916C1|
|临时 main.rs|2D1DD4E4F062ECF543EED78561917DA798765ED229ED0580C5F6475D85363460|
|probe.exe|005C2E8B6EEC1E0A29FCECA0F347C5E684C0E0E6B08C30AF123379ECFC1B749B|
|trace.log|DA7C2878549CE1642936D51251D02ECFD8945B4D64F9694469FC60501D694119|

Windows x64、PowerShell 7，使用独占干净基线副本和独立 target。预置 npm 依赖、dist 与 Cargo 缓存。VS Community 18 MSVC 14.51.36231，Windows SDK NuGet 10.0.26100.0。将 SDK 包 c 目录作为 SDK 根，MSVC bin/Hostx64/x64 和 SDK bin/10.0.26100.0/x64 加入 PATH，LIB 含 MSVC lib/x64、SDK um/x64 与 ucrt/x64，INCLUDE 含 MSVC include 和 SDK Include/10.0.26100.0 下 um、ucrt、shared、winrt。KNOWPAPER_TEST_PWSH=1。

从 poc-001b 运行。先新建空的 ../../d1probe，复制留存脚本到其中。确认测试标识及其 .knowpaper-libraries 同级根均未使用，复跑须将副本中的 d1b1aa31 换为新随机八位十六进制后缀，禁止复用旧目录。确认脚本匹配基线插桩点并独占源码后执行 & ../../d1probe/probe.ps1。脚本会改写临时工作树的 main.rs 和 Debug 输出，不能在开发中的树上并行执行。核对退出码、目录序列与状态。不同环境、换行和标识可改变摘要。原始测试标识 org.shandong-study.score-b-test-d1b1aa31，未提交 EXE、数据库或 WebView 数据。

## 尝试记录

首次编排因 JS 模板引号语法错误未执行。首次实际构建误用不存在的系统 SDK 路径，windows.h 与 malloc.h 缺失，见[失败摘录](final002d1b1-evidence/build1.txt)。改用已存在的 NuGet SDK 后[构建成功](final002d1b1-evidence/build.txt)，唯一一次运行退出 0。辅助检查曾遇 SDK 路径不存在，进程退出后按名查询无结果，rg 的 PowerShell 通配路径改用 -g 后查到设计文件。以上均未重复启动客户端。
首次 git diff --check 将留存原件中的 CR 报为行尾空白。仅对三个证据原件声明 CR 行尾，保留原始字节及 SHA-256。
