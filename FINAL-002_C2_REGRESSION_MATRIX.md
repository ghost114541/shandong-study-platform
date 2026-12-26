# FINAL-002-C.2 回归矩阵

相对 [证据目录](final002c2-evidence)。B 为 b.txt 和 print/，L 为 life4.txt 和 life/，S 为 reg5.txt 和 search/。GUI 指自动化点击真实 WebView 控件，IPC 指正式命令，DB 指外部只读核验。旧脚本日志内 T 编号沿用旧阶段，仅以下表左列为 C.2 编号。PASS 限所列断言和样本。

|编号|裁定|方法、输入与结果|
|---|---|---|
|T01|PASS|B GUI 保存 17 次并 IPC 回读，L 1.0.0.json 核九科和 16 小问|
|T02|PASS|B full-answers 页 1，单选 B、多选 A/C、商 3 余 2 对应原选项和空号|
|T03|PASS|L scored-answers，函数两问 11、x=-1，1.25+1.75=3|
|T04|PASS|B full-paper 页 2，渡口、Mina 两道共享文字、两空及七候选五项作答|
|T05|PASS|B full 两卷，电路、反应装置、地图解码像素比对，表和公式见页面|
|T06|PASS|B full-answers 页 6–8，两份档案、采购与完工区分、开放评价三项|
|T07|PASS|L fixed 两卷水箱条件，after-restore 的 locations 核 C04 双版和 C05 页区、序号、回跳，小问按 book 保序|
|T08|PASS|B 九个 GAP 均提示风险，未将缺 C、少空等推断硬拦；重复小问 ID 为确定错误|
|T09|PASS|B LEGAL L1–L12 无 errors，合并保存，legal 双卷导出|
|T10|PASS|B 八个 DIFF 含续行、重排、图片互换、行内及独立公式，风险非空且无自动确认 notes|
|T11|PASS|B 旧格式个人修改与原版回读，L mixed 固定 v1/v2/v3，C01 个人 #33|
|T12|PASS|L C01 #1、#33、#36 分别为历史公共、当前个人、升级公共|
|T13|PASS|L inspect 两次比较四份完整预览和固定讲解块，#1 保持|
|T14|PASS|B 缺文件、改字节、换原卷阻断，错例题归属被拒；S wrong-attachment 错图读取和保存拒绝；L source 错页拒装|
|T15|PASS|B exact、legacy、pair、single 操作分离，错修订、顺序及签发后更换依赖均拒绝|
|T16|PASS|B 缺失、空依据、重放、错操作及版本变化拒绝。rust.txt 仅测 1800 秒边界，未等待真实半小时|
|T17|PASS|L 查看、收藏标记、put_draft 无正式固定凭据即可完成|
|T18|PASS|L 重启后历史、固定引用、冲突草稿原载荷及收藏保持|
|T19|PASS|S queries 缺省与显式 stem 同结果，仅答案词在缺省下无命中|
|T20|PASS|S 整题及小问分范围断言，摘要前缀和全文去重|
|T21|PASS|S 中文 ABC 123、x^2、跨样式命中、次行、硬换行负例和独立公式|
|T22|PASS|S 个人答案优先，已废弃答案、回收、旧公共文字及草稿隔离|
|T23|PASS|S 元数据及后代组合，pages 三排序各四页，race 迟到回调未覆盖当前解析，GUI 错误恢复|
|T24|PASS|S union 和 union-restored 各 20 组 151 页，逻辑题及修订集合相等|
|T25|PASS|L GUI parts、hit、detail 显示小问答案、当前题面和解析，返回检索后个人修订并 IPC 收藏，恢复回查|
|T26|PASS|L GUI anchor → current → knowledge，内嵌当前版收起后原讲解文本及定位截图相同|
|T27|PASS|L book 四份固定卷共 30 条目，双卷修订序列一致|
|T28|PASS|B/L 对题卷按投影逐段比对，未混入答案专用字段，原图与公式另验|
|T29|PASS|B/L 答案卷逐题及小问核上下文、答案、解析、分值或缺省提示|
|T30|PASS|B single 未知总分且原卷计分发布拒绝，L scored 真实零，mixed 两问 2.01+2.54=4.55|
|T31|PASS|L 原卷总分 3，自定义 18.2，练习不计分|
|T32|PASS|L fixed-paper 页 1–2 续行可对应，boundary.png，续表美观 P2|
|T33|PASS|B legal 图选项和公式、long 长记录，L fixed 跨页，逐页审阅见 PDF 专文|
|T34|PASS|B GUI 取消、超宽公式发布失败无批次、single 两种导出；L 混合卷真实目标冲突拒绝并重新成功|
|T35|PASS|L 安装 32 题，升级 27 复用、5 追加，两包再导出哈希相同|
|T36|PASS|L after-update 与 after-restore 精确相等，固定内容与个人对象回读|
|T37|PASS|L 九组预检后实际安装均 conflict，逐组前后表及文件不变|
|T38|PASS|L 备份、独立目录、重启及逐对象回读，备份状态提示单列|
|T39|PASS|L 恢复后检索并再导出 8 文件，S 78 组完整响应重放及另 151 页比较|
|T40|PASS|L allowed 与各阶段 57 表、资源、原行摘要及完整性检查，S 和 B 分别核只读窗口|

合计 40 PASS，PARTIAL、FAIL、BLOCKED、NOT TESTED 各 0。矩阵外物理 Mac 与实体打印 NOT TESTED。
