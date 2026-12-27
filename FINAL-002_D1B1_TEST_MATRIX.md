# B.1 执行矩阵

PASS 仅表示所列开发侧证据达到对应子项。历史原件及未跑的升级集成不计通过。证据均在 [continued](final002d1b1-evidence/continued)，下表短名对应同名 txt。每个故障输入、拒绝及摘要详见逐例日志。

## 原 18 项

|编号|输入及操作|结果与证据|
|---|---|---|
|T01|全新 e05 无旧库启动|PASS，ui6、r5-initial，直接 11|
|T02|真实点击数学演示函数|PASS，entry.png，空态可新建|
|T03|IPC 建合成一次函数和个人讲解，保存回读|PASS，saved.json|
|T04|退出 37728、启动 16540|PASS，readback.json、lesson.png，同一固定修订|
|T05|已有 11 再次打开|PASS，ui6、richui2、r5-d1b1_populated_preservation|
|T06|已有 9 查题、数据页、重开|PASS，richui2、r5-compatibility，无日志及旧 1/2 另测|
|T07|已有 10 查题、精确组卷、重开|PASS，richui2、r5-compatibility，保持 10|
|T08|双子进程同时争用新根|PASS，r5-processes，18212 失败、34048 成功，一套第 3 代|
|T09|已有空目录、资源残留、孤立 WAL、同级残留、登记缺库|PASS，r5-negatives，拒绝两次|
|T10|零长、截断、99、错应用、坏校验、额外表|PASS，r5-negatives，原件保留|
|T11|Building、Ready、移动后、Published、Complete 断点|PASS，r5-boundaries，Building 停止，其余同操作完成|
|T12|控制与 DB 竞争，写入错误、回读异常|PASS，r5-boundaries，外来目标保留|
|T13|稳定 v1/v2 及非规范 v3|PASS，r5-compatibility、r5-negatives|
|T14|真实迁移生成 1–8 活动文件|PASS，r5-historical_files，无字节变化|
|T15|8 隔离恢复及 11 归档恢复|PASS，r5-dev010_t06_restore_old_schema_in_isolation、ui6。8 用 stage_library 副本，未走历史安装包。|
|T16|录题、全文检索、收藏、个人讲解、固定组卷|PASS，ui6，生产 IPC 和真实界面阅读|
|T17|旧读者查看 v3|原始历史二进制 BLOCKED。846613a 隔离重建 PASS，readers|
|T18|已有库及异常原件保全|PASS，r5-d1b1_populated_preservation、richui2、r5-negatives 和离线检查|

## 专项 10 项

|编号|实际输入、操作及结果|依据|
|---|---|---|
|X01|Building 前退出，无 DB，两次重开拒绝，PASS|r5-boundaries|
|X02|重建旧读者先创建 9，新代码打开不迁移，PASS|readers，原件 BLOCKED|
|X03|首次根发布最后时刻插入竞争文件，183，未创建 DB，PASS|r5-boundaries|
|X04|四种合法记录，重建旧读者全部拒绝，写请求失败且文件集及摘要不变，PASS|readers，原件 BLOCKED|
|X05|缺字段、错误操作号、额外字段、损坏、跨状态、同内容换身份，PASS|r5-negatives|
|X06|Ready 已移动同次成功，外来目标、双缺失、篡改均停止，PASS|r5-boundaries|
|X07|写入、回读错误后 guard 拒绝，真实 Windows 拒绝替换后停止，PASS|r5-boundaries、r5-dev0101_control_write_failure_preserves_committed_root|
|X08|备份、恢复、复制、回退、恢复 9 再走既有升级到 10 并回退，PASS|r5-compatibility、ui6。复制和升级为 Rust 调用链。|
|X09|移走根保留凭据，界面拒绝、写 IPC 失败，退出后原件无变化，PASS|ui6、missing-root.png|
|X10|真实 11 启动、业务、重启、恢复、回退，PASS|ui6、richui2|

## D.1-A 原 24 项

- T01–T04 已执行，T03 创建保存以生产 IPC 完成，页面核入口和阅读。
- T05–T07 已执行首次初始化相关子项。无日志与有日志、不同来源由不同层级覆盖，未穷尽全部来源与布局组合。10 未新增升级提示或 10→11 入口。
- T08、T09、T10、T11、T12、T13、T14、T15、T16、T17、T18、T19、T20 整项 NOT RUN。X08 仅兼容回归。
- T21、T22 仅首启相关子项已执行。升级相关故障、布局修复、原始历史二进制等未计通过。
- T23、T24 整项 NOT RUN。新建 11 的备份回归不能替代升级后验收。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# B.1 预检停止时的矩阵

唯一实跑子例 PRE-01 使用 d1b1aa31 空起点，在基线 setup、取锁后及开库后记录状态并退出。观察到 Roaming 未预建、最终 9。[输入与输出](FINAL-002_D1B1_INITIALIZATION_EVIDENCE.md)仅覆盖 T01 的运行时目录观察。

|B1 项|状态|范围|
|---|---|---|
|T01|NOT RUN|新实现创建 11，预检不能计入通过。|
|T02–04|NOT RUN|讲解入口、保存回读、真实重启。|
|T05–07|NOT RUN|已有 11、9、10。|
|T08–10|NOT RUN|并发、空目录与缺库、损坏及异常历史。|
|T11–13|NOT RUN|阶段恢复、竞争、日志失败、旧日志及严格解析。|
|T14–16|NOT RUN|1–8 活动库、备份恢复、业务冒烟。|
|T17|BLOCKED|无获批修订后的 v3 样本及已核隔离的历史 EXE 配对。未运行历史程序。|
|T18|NOT RUN|正负保全。|

[原矩阵](FINAL-002_D1A_TEST_PLAN.md) T01 仅预检，整项 NOT RUN。T02–T07、T08–T20、T21–T22（含首启故障）、T23–T24 全部 NOT RUN。Rust 白名单为空，未运行任何 Rust 测试。未执行升级、恢复、故障注入或系统设置操作。
