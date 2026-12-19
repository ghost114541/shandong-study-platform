# FINAL-002-B.2 回归矩阵

执行源 [tests/b2.mjs](poc-001b/tests/b2.mjs)，[最终实跑日志](final002b2-evidence/b2-r9.txt)。40 个场景在同一串行流程中完成，按下列断言范围均 PASS。G 是真实 WebView2 DOM 操作和观察，使用自动化点击、输入和文件事件。I 是真实客户端 IPC 或进程控制，D 是仅在合成目录的只读数据核验，R 是 Rust 测试。未单跑前端单元测试，类型检查及源码静态检查不计 GUI。历史结果不计本轮。T23 公共写入不经普通客户端。T37 仅客户端 IPC。

|编号|层级|实测断言|结果|
|---|---|---|---|
|T01|I|独立标识启动，恢复合成库再启动，database_status 为 11 且目录属于测试根|PASS|
|T02|G|依次点击九科并选中各自合成知识点|PASS|
|T03|G|历史、地理、思想政治显示空状态，可打开无结果的关联练习|PASS|
|T04|G|六科均有 article，数学正文、例题及链接，恢复后跳到代入计算|PASS|
|T05|G|数学两篇互换，核不同正文|PASS|
|T06|G|数学正文生成 KaTeX DOM|PASS|
|T07|G|正文 img 解码后 naturalWidth 大于零|PASS|
|T08|G|物理正文出现 table|PASS|
|T09|G|主动展开内嵌答案，出现负数代入说明|PASS|
|T10|G|固定 v1 渲染版本标记，组件先校验题号及修订号|PASS|
|T11|G|固定 v2 同一校验并显示表格题|PASS|
|T12|G|固定 v3 同一校验，经 mixedRevision 精确读取|PASS|
|T13|I+G|给固定 v2 原题新增解析修订，讲解正文及 pinned 完全不变，恢复后仍能读三题|PASS|
|T14|G|直接范围显示两道顶层结果|PASS|
|T15|G|勾选下级后显示三道|PASS|
|T16|G|弹窗关闭前后 scrollY 相等，保留原节点及讲解|PASS|
|T17|G|新建个人讲解并输入标题|PASS|
|T18|G|在 Tiptap 编辑区输入平方说明|PASS|
|T19|G|插入独立公式、合成 PNG 文件、第二段表格并在保存后检查三种 DOM|PASS|
|T20|G|保存个人修订并设置排序，列表出现我的推导|PASS|
|T21|G|历史选择器回读初始公共修订|PASS|
|T22|G|公共与个人按钮切换核不同标题|PASS|
|T23|R+G|samples 先派生个人再原生追加公共版，启动默认我的顶点笔记，显式公共显示更新，切回个人仍在|PASS|
|T24|G|选历史修订另存历史另存，原历史保留|PASS|
|T25|G+I|等待草稿已保存，IPC 读取活动令牌和正文|PASS|
|T26|G|原生请求关闭，点保留草稿并离开，重启恢复并核标题|PASS|
|T27|G+I|确认持久化后仅终止本次子进程，再启动恢复异常恢复|PASS|
|T28|I+G|IPC 创建竞争会话先提交，界面保存被拒并显示版本已变化|PASS|
|T29|G+I|查看冲突两版，取消后重新对照并转新会话，提交合并笔记，旧令牌原内容仍可读|PASS|
|T30|G+I|取消后继续再放弃创建，核活动令牌集合和列表长度|PASS|
|T31|G+I+R|暂移合成图，诊断 repair 且界面提示修复，finally 还原。等长损坏由 Rust 验证|PASS|
|T32|I+G+R|IPC 回收固定题后显示例题修订不可用，恢复原题后保留冲突。错题号与缺失号由 Rust 拒绝|PASS|
|T33|G|对指定个人修订填写审核人、依据和结论，显示人工审核通过|PASS|
|T34|G+I|新修订无审核，IPC 返回 reviews 空数组|PASS|
|T35|G|回收第二篇，重启后打开讲解回收站|PASS|
|T36|G|点击恢复后回读平移与顶点|PASS|
|T37|I|回收物理讲解再回收节点，查询有阻断原因。只恢复节点后讲解仍隐藏且可独立恢复|PASS|
|T38|I+D|真实备份和预检文件对话框、确认恢复、重启，目录改变|PASS|
|T39|D|57 表逐行核对、13 文件逐件核对，唯一新增是本次备份日志|PASS|
|T40|G+I|恢复后读合并笔记、进练习返回、跳相关节点、再编辑保存并重启回读重启后笔记|PASS|

截图按节点留存，非逐项截图。[阅读](final002b2-evidence/read.png) · [编辑](final002b2-evidence/editor.png) · [审核](final002b2-evidence/review.png) · [恢复编辑](final002b2-evidence/recovery.png) · [回收站](final002b2-evidence/bin.png) · [缺图](final002b2-evidence/repair.png) · [备份恢复后](final002b2-evidence/restored.png)
