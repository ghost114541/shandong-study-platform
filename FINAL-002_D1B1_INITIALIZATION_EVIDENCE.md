# Windows Debug · 最终现场

[客户端原始时序](final002d1b1-evidence/continued/ui6.txt) · [初始逐行摘要](final002d1b1-evidence/continued/fresh.json) · [迁移历史](final002d1b1-evidence/continued/history.json) · [发布绑定](final002d1b1-evidence/continued/binding.json)

独立标识 org.shandong-study.score-b-test-d1b16e05。脚本在首次启动前排除已有 Roaming、Local、受管同级，核嵌入配置和 EXE，独立 WebView 目录。无备份播种。操作号 6538aad6227dd121539af8dd5a13e348。

|进程|观察|
|---|---|
|37728|Complete 第 3 代，Schema 11，文件索引 1125899909667632。应用号 0x53484431，11 条迁移，完整性唯一 ok，外键零行。|
|16540|前进程退出后重开，文件索引及代次相同。个人讲解与组卷仍固定试题修订 1，当前修订已是 2。|
|37228|经过原生备份对话框和应用恢复，Complete 第 9 代，文件索引 2814749769935216。|
|17888|整库回退后第 13 代，恢复首次文件身份。操作号与初始快照凭据一致。|
|20952|临时移走根日志，保留其余凭据，状态和写入 IPC 均拒绝。正常退出后核 DB 和移出文件原始字节不变、未补建日志。测试驱动仅归还同一件合成原件。|

[讲解入口](final002d1b1-evidence/continued/entry.png) · [重启后固定例题](final002d1b1-evidence/continued/lesson.png) · [缺日志错误页](final002d1b1-evidence/continued/missing-root.png)。知识库导航、节点选择和阅读用真实 WebView 按钮，保存与业务查询用同客户端生产 IPC。未声称所有表单均手工录入。

暂存 DELETE 快照 716800 字节，SHA-256 cb942c40d51e3dad98f9113695f1fcc8ff37a79429a88ab2f8cdf5a3487f0af2。该值仅用于发布和断点恢复。后续合法 WAL 和业务变化按身份及逐行证据核验。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# Windows 首次启动时间线

输入 org.shandong-study.score-b-test-d1b1aa31。启动前脚本检测 Roaming、Local 同名目录均未发现。嵌入标识在 main 断言，setup 断言 app_data_dir 等于 %APPDATA% 下该标识。见[原始输出](final002d1b1-evidence/trace.log)。

|时点|Roaming|Local|观察|
|---|---|---|---|
|setup 内首次解析后|无|有|控制目录、profile.lock、study.sqlite3 都不存在。|
|LibraryRoot::lock 返回|有|有|仅 data-protection，内有 profile.lock。无 DB。|
|原启动维护后|有|有|物理锁、pack-install.lock、主文件、WAL、SHM 可见，状态 Ok(9)，进程退出码 0。|

精确锁顺序由[源码](FINAL-002_D1B1_SOURCE_MAP.md)补充。没有逐条系统调用跟踪。仅能证明该次基线启动的目录状态。未证实同级受管根、锁下身份复查或并发判据，不授权把任何已有空目录当新配置。未进行 GUI 交互，无界面截图。
