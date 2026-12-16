# 一次合成学习流程 · Windows / Tauri / WebView2

**流程完成，默认读题入口有 P1 缺陷。** 当前日常身份，独立标识、独立 WebView2 目录、原创数学题和空白测试库。首轮[空库](poc-001b/output/final001/empty.png)进入 SQLite 题库，先经升级命令构建 Schema 10 并重启应用。首轮制包后学习至双 PDF，重复导入时驱动错误地再次调用安装，详见下文。再次启动已装包的合成库时出现[错误截图](poc-001b/output/final001/startup.png)。随后以原空库备份恢复到另一目录，用同一 EXE 和原三包执行完整流程。

## 实测步骤

时间为[第二次记录](poc-001b/output/final001/timeline.txt)的累计秒数，从空库就绪后选择基础包开始。日志开头的 startup 1.865 秒在重置计时前。含对话框等待、截图、自动化延时与核验，不含制包、首次升级、人工阅读时间，不作为性能承诺。U 表示操作 WebView2 实际控件，I 表示在同一窗口调用正式客户端 IPC，选文件用该进程的原生对话框。

|秒|方式与操作|观察与证据|
|---:|---|---|
|7.432|I 选择、预览并安装基础包|7 题 1 卷，校验图片和三份 PDF|
|7.872|U 知识库|[九科与一次方程节点](poc-001b/output/final001/knowledge.png)显示 7 道|
|9.709|U 试题检索 → 数学 → 一次方程 → 搜索 → 选题 → 展开答案|[答案](poc-001b/output/final001/answer.png)为 x = 4，预览未显示解析|
|10.581|U 加入精确组卷、打开完整试题、阅读当前修订，滚动到修订区|[解析](poc-001b/output/final001/analysis.png)与 7.5 分同时可读|
|12.519|U 查看原卷 → 已关联试题 → 打开试题|[第 1 页高亮](poc-001b/output/final001/original.png)，回到题目后可返回原卷定位|
|13.004|I 新建错题复习夹、批加两题、标重点，U 看收藏，I 保存固定卷再保存个人版|[两条收藏与一重点](poc-001b/output/final001/favorites.png)。组卷固定原公共修订，保存命令直接指定该 ID，未逐按钮操作组卷表单|
|17.979|I 预览及确认 7.5 分双 PDF，提取文字并看两页渲染|[题卷](poc-001b/output/final001/paper-1.png)无答案，[答案卷](poc-001b/output/final001/answers-1.png)含答案解析。0.5 明细未加进总分，个人改题没有替换原题|
|53.566|I 写草稿、错误协议、重复包、年度包和解析修订包|[更新核对](FINAL-001_PACK_READINESS.md)通过所列业务断言|
|63.086|U 查看卷库和版本记录，I 完整备份|[两份试卷](poc-001b/output/final001/papers.png)和[三个版本](poc-001b/output/final001/packs.png)|
|81.287|I 预检、确认恢复、正常关闭并重启应用，检查新目录与数据库|原目录不同，5 个文件哈希一致，个人修订、旧公版、新公版、固定卷、草稿、收藏均回读。随后 U [查看恢复后的收藏](poc-001b/output/final001/restored.png)|
|86.668|U 同卷 PDF 下拉切换|[答案](poc-001b/output/final001/key.png) → [解析](poc-001b/output/final001/solution.png) → [原卷](poc-001b/output/final001/return.png)，7 处关联可见|
|87.183|U 打开并关闭[打印面板](poc-001b/output/final001/print.png)，I 自建知识点移入回收站再恢复|未点准备页面、未唤起系统打印，未清空回收站|
|91.401|U 精确编辑更改题型，等待 3.2 秒，I 查询草稿，U 保留并离开|[编辑区](poc-001b/output/final001/auto.png)；离开前有 2 条草稿。跨包保留断言针对第一条，未模拟崩溃|

## 需要减少的操作

- 从检索页选学科、选节点、提交、选题、展开答案共五个动作，读解析又要打开完整题、阅读修订并滚到页面下方。可从知识库直接带条件查题，但本次特意走筛选器。建议在预览区直接读解析及打开原卷。
- 新旧编辑、组卷入口并列，默认打开的最近题只显示相同 ID 前缀。安装精确题后重启，出现“无法打开 SQLite 工作区：不支持的富文本内容版本 3。”。F 路径见矩阵，sqlite-workspace.tsx:150–196 取 allQuestions[0] 后走 sqlite.current → current_revision，未走 main.tsx 的版本分流。暂可通过试题检索打开。列为 A0，不改生产代码。
- 资源管理制作要求发布 JSON。对常规学习者应只需选择兼容包、查看变化和确认。制包留给维护工具。

## 复跑与限制

在独立 checkout 的 poc-001b，用 Windows x64 MSVC、SDK、Node 24、Rust、Python、Poppler 和 WebView2。先 npm ci。在本地新建只含 identifier 的临时 JSON，值为 org.shandong-study.score-b-test- 后跟从未使用的 8 位十六进制后缀。不要复用已有配置。执行

```powershell
npm.cmd run tauri build -- --no-bundle --config $isolatedJson
node tests/final001.mjs src-tauri/target/release/knowpaper-preview.exe $freshIdentifier $newOutputDirectory
```

[独立驱动](poc-001b/tests/final001.mjs)复用 windows-exact-schema-upgrade、windows-exact-pack 的测试方法及已有 PDF 夹具和进程限定对话框助手。实际初次构建先缺 link.exe、再缺 kernel32.lib，加载既有本地 SDK 后成功。首次检查错误地要求二进制完全没有 Preview 字符串，未启动就中止；生命周期互斥量本身包含该常量，改查嵌入配置上下文并核对独立目录。Poppler 初次渲染素材提示 Symbol 和 ArialUnicode 显示字体缺失，ASCII 区域断言通过，另核过实际客户端画布及导出页。

首次重选同包后多调安装返回 conflict，提示预览失效。resource_pack_ipc.rs:152 和 resource-packs-workspace.tsx:240 对已安装包不保留安装会话并禁用按钮。按实际交互修正断言。提交脚本面向新标识从头复跑。第二次实际驱动为本地复用版（SHA-256 `f8f2d169ccebe1c3c13395211dff7a0e9139eeddcb21e93c45c347e34e6c16f2`），限定本次测试标识，替换制包段为首轮空库备份和三包路径，沿用相同学习与恢复断言。未再以第三个全新配置重跑整合脚本。检查日志还应搜索 PARTIAL 和 failure，不能只看退出码。原始失败日志、测试配置、包及备份留在本地。
