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
