# C.1-C 源码与执行路径

所有相对路径从 poc-001b 起算。生产代码沿用 092bd127。测试提交 cc065629dd67cf8fbf70232b60f530f0a7f5325c。

|入口|审计结论与验证位置|
|---|---|
|src-tauri/src/resource_pack_ipc.rs、db/exact_pack.rs|创建时核验登记附件与 PDF，预检只为无冲突的新包保留安装选择。tests/c1c.mjs 的 run、install、reject 实际调用原生文件对话框及 IPC。|
|db/pack_format.rs、pack_zip.rs、pack_install.rs|清单、权利、版本、成员长度和 SHA、升级前驱、同版判定。tests/c1c-check.py 独立解包检查并仅为三种拒绝测试制作坏包。|
|db/pack_resources.rs、score_sources.rs|逻辑归属、外部修订键、版本关联、原卷区域及证据映射。portable 只把本地文件键换回哈希，verify 比较完整内容，inspect 回查前后两版。|
|db/lessons.rs、context.rs、paper_composition.rs|讲解独立存储。start/commit 与 save_exact_composition 分别绑定确认动作，read、preview_composition 和恢复后展开例题验证固定引用。|
|db/drafts.rs、favorites.rs、search.rs、paper_files.rs|草稿基线与动态冲突、个人关联、当前题面检索及原卷双向回读。inspect 用题号与文件版本定位。|
|db/backup.rs、protection_ipc.rs、composition_export.rs|备份登记、候选目录、重启切换、固定预览身份和双卷导出。tests/b2.mjs 提供隔离身份检查、restore 和 inventory。|
|db/lesson_tests.rs、tests/c1.mjs|仅测试新增空库备份及作者数据保存出口。C.0 samples、C.1-A.1 legal、C.1-B long/tank 与混合组卷参数复用。|
|tests/c1b-check.py --c1c|对预览顺序、分值、答案隔离、公式、像素和跨页范围进行成品核验，保留原检查模式。|

表内 db/ 均位于 src-tauri/src/。业务路径不直接写 SQLite，Node 仅以 readOnly 打开经验证的隔离目录。
