# FINAL-002-A 回归矩阵

**读取入口 PASS，FINAL-001 全新配置流程 PASS，附加 Rust 全库 FAIL，执行合规 PARTIAL。** PASS 仅适用于表内范围。PARTIAL 表示有差额，FAIL 有明确失败，BLOCKED 有外部阻断，NOT TESTED 未执行。本页不替代独立验收。

[最终日志](poc-001b/output/final002a/windows.txt) · [筛选后的窗口和渲染页](poc-001b/output/final002a/) · [前端测试](poc-001b/output/final002a/unit.txt) · [Rust 摘要](poc-001b/output/final002a/rust-summary.txt)

U 为真实 Windows Tauri/WebView2 内用 CDP 点击 DOM、读可见文本、截屏，非人工鼠标。I 为同一进程正式 IPC，原生文件框按 PID 操作。D 为独立测试库 SQLite 比对。P 为 Poppler 文本与页面检查。T 为单元测试。标题栏关闭走 CloseMainWindow，等进程退出及调试页消失后再启动。

|项目|方式 / 结果|本轮观察及证据，图片省略 .png|
|---|---|---|
|空库|U I PASS|startup，题目列表为空。新建 Schema 9 库用既有命令升级至 10 并重启，制包前另存空备份|
|从零制包|I P PASS|合成图片、七行原卷区域及答案、解析、次年 PDF，应用逐个创建 1.0.0、1.1.0、1.2.0，再生成错误协议副本。每包 SHA 见日志。空备份恢复后确认 0 题 0 卷|
|基础包导入与重启|I U D PASS|7 题 1 卷 4 文件。旧 current_revision 对首题报 unsupported_content 3，first-v3 启动直接打开精确 #7|
|默认首题 v1、v2|I U D PASS|先后创建同前缀题面、不同 ID 的整数单选与表格题。各正常关闭、重启，first-v1 #11、first-v2 #12 均为用户版|
|混合与最近|U D PASS|mixed，10 条标签互异，逐项点击命中 12、11、9、8、7、6、5、4、3、2。read-4/5/6/8 含完整小问、不完整分值、未知与多选|
|搜索及阅读|U PASS|数学、一次方程筛选，展开答案、加入精确组卷、打开完整试题读解析。answer、analysis。点击加入与后续 IPC 固定组卷分别测试|
|原卷双向|U PASS|original、paper-open，从题定位到 PDF，展开 7 个关联项，打开一题并出现返回原卷定位入口。另查原卷、答案、解析 PDF 切换和打印入口|
|收藏重点|I U PASS|创建错题复习、加入两题、标重点用 IPC，窗口点击打开 #1，favorite-open。恢复后复核收藏状态|
|个人与固定历史|I U D PASS|保留旧搜索预览，固定公共 #1，保存个人 #8 后点击旧结果仍为 #1，pinned。恢复后 personal #8、original-revision #1。公共更新未覆盖个人或固定题|
|组卷与双 PDF|I P PASS|保存、预览、导出均用 IPC。paper-1、answers-1 总计 7.5，另列 0.5 不重复加分。题卷无 x=4，答案卷有答案与解析。第二组 lab-paper-1、lab-answers-1 共 2.75，材料、三选项、两个小问和答案按卷分离，均查提取文本和渲染页|
|重复与错误协议|I D PASS|错误包拒绝后审计相同。重复预检 already_installed=true、无冲突，按业务逻辑不再安装，仍 7/1|
|两次连续更新|I D PASS|1.1.0 达 8 题 2 卷 5 文件，1.2.0 保持数量。复核公共解析变更、来源快照、新修订无审核记录 unreviewed、旧修订、个人版、固定卷、收藏和草稿|
|完整备份与恢复|I D U PASS|final.knowbackup 恢复到不同目录，重启后同三版，诊断 issues 为空。restored-first 首条为新增年度 #9，个人题仍 #8。完整性、外键和安装文件哈希检查通过|
|草稿与回收站|I U PASS|IPC 建立草稿、恢复临时知识节点，精确编辑控件输入后自动保存并保留离开，草稿至少 2 条|
|未知版本与异常隔离|D U PASS|流程结束后仅在经验证的新测试目录额外插入一条 v99 合成题。unsupported → recovered 正常读 v2，重启 unsupported-first 提示版本 99 后仍可打开个人 v3 #8|
|构建与单测|T PASS|生产前端 typecheck、Vite、Windows debug 构建成功，Node 52/52。Rust 编辑器定向测试通过|
|额外 cargo test --lib|T FAIL|78/79。dev005_t05 创建临时 Junction 被拒，后续防逃逸断言 BLOCKED。dev010_t28 意外执行临时 ACL 拒写及移除，详见报告。未重跑权限用例|
|其他范围|NOT TESTED|纯人工全 GUI 制包、安装版、纸质打印、Mac、CI、真实资料、大规模异常矩阵、讲解实现和新协议|

## 可复核性

本地 C:/download/KnowPaper/f2run 下 run5/ 为最终全新输出，run5.log 为原日志。独立标识 org.shandong-study.score-b-test-f200a005。原始备份、测试库、包和客户端留本机。仓库只带合成窗口、渲染和文本证据。运行 tests/final001.mjs 的参数依次为独立 EXE、未使用的相符标识、尚不存在的输出目录、--routing，环境 KNOWPAPER_TEST_PWSH=1。入口检查内嵌配置、库目录和独立 WebView2 路径。每次复跑应换标识重编。最终客户端 SHA-256 为 cacecdc55fd40e5d556b8b4a65c7db6c829833b59f6bd4902060565149d5c877，驱动工作文件为 3621e1ba08f49497ece296da158c83d8d2bbb8f7d1cfe8aea6a00b4d21e7c3dd（LF），内嵌 index-CExVXfWq.js。

八组指纹覆盖三次首题启动、旧搜索、备份恢复、最近逐项、异常切换和异常首题重启。每次对 question_revision、composition、composition_item 按 rowid 全行序列化计算 SHA-256，前后相等，含原始内容 JSON、分值和引用。建题、更新、注入按独立边界比较。核对 known_zero 与 unknown，未以零代未知。不推断整个数据库文件逐字节相同。

## 失败与重跑

- run1.log 在启动前因 debug 嵌入产品名和标识间多 0.2.1 被拦。增加精确匹配该布局，仍拒绝正式标识。run1b.log PDF 对话阶段中断，关闭失败掩盖原始异常，根因未确认。增加首错日志、延长对话与 CDP 超时，支持 pwsh。
- run2.log 完成恢复后错误要求 #8 排首，实为 #9。按返回列表核对首题，再按 ID 定位个人版。run3.log 以全新标识、包与目录跑通。run4.log 追加旧结果和备份指纹通过，个人版滚动截图时正文尚未挂载，编辑区文字提前满足条件。改为等待指定修订 article 内的正文。
- run5.log 全新流程无 PARTIAL，完成 END、逐项结果和截图核对。合成素材生成时 Poppler 报 Symbol、ArialUnicode 显示字体缺失，ASCII 区域检查通过。未以此证明全字体覆盖。
