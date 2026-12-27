# Windows 首次启动时间线

输入 org.shandong-study.score-b-test-d1b1aa31。启动前脚本检测 Roaming、Local 同名目录均未发现。嵌入标识在 main 断言，setup 断言 app_data_dir 等于 %APPDATA% 下该标识。见[原始输出](final002d1b1-evidence/trace.log)。

|时点|Roaming|Local|观察|
|---|---|---|---|
|setup 内首次解析后|无|有|控制目录、profile.lock、study.sqlite3 都不存在。|
|LibraryRoot::lock 返回|有|有|仅 data-protection，内有 profile.lock。无 DB。|
|原启动维护后|有|有|物理锁、pack-install.lock、主文件、WAL、SHM 可见，状态 Ok(9)，进程退出码 0。|

精确锁顺序由[源码](FINAL-002_D1B1_SOURCE_MAP.md)补充。没有逐条系统调用跟踪。仅能证明该次基线启动的目录状态。未证实同级受管根、锁下身份复查或并发判据，不授权把任何已有空目录当新配置。未进行 GUI 交互，无界面截图。
