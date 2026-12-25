# FINAL-002-C.1-A 数据保全

[seed](final002c1a-evidence/seed.json) → [before](final002c1a-evidence/before.json) → [after](final002c1a-evidence/after.json)。独立应用标识与配置、独立恢复目录、SQLite、附件和原卷目录、独立 target 下的备份。仅合成内容。生成种子后通过本轮客户端的恢复业务入口载入，不访问正式库。

[驱动](poc-001b/tests/b2.mjs) 以只读 DatabaseSync 对每个阶段列举全部 57 张表，按主键和值分别 SHA-256，整数、二进制带类型，缺主键时以全行作键，排序后比较。每阶段 integrity_check 为 ok、foreign_key_check 零行。[专项](poc-001b/tests/c1.mjs) 验证原种子及准备后所有旧业务行在重启后仍逐键同摘要，未删除、替换或改写。sqlite_sequence 是内部计数表，另对三阶段每个计数逐一检查等于对应表最大 ID。题目修订 3→28，讲解修订 9→10，审核 1→1。业务阶段 24 张表变化，准备阶段另涉及收藏。未列出的表摘要不变。

|表|种子 → 准备后 → 最终行数|原因|
|---|---|---|
|favorite_collection、favorite_target、favorite_member|1→2→2、0→1→1、0→1→1|准备收藏夹、添加并标记原公共题，重启复读|
|edit_draft|0→1→20|原有活动草稿保留，17 题、再编辑和精确组卷留下关闭记录，仅原草稿仍活动|
|question、question_part|3→3→21、0→0→16|17 道样本及独立零分附题 Z，16 个小问|
|question_revision、revision_search_text|各 3→3→28|17 次初存、两次据卷补分、附题、两次多选改修、两次旧版编辑、一次单选变动，共 25 个新增修订及原触发器索引|
|sqlite_sequence|3→3→3|上述两个自增计数更新|
|paper、paper_file、paper_user_metadata|各 0→0→2|两份原创单页原卷|
|question_occurrence、paper_region|各 0→0→3|C04、C05、Z 三个来源位置|
|attachment、revision_attachment|3→3→6、0→0→3|三道图题的实际 PNG 声明及绑定|
|composition、composition_item|各 1→1→6|原固定组卷保留，新增两份原分、无计分、旧版及 UI 精确组卷各相应固定题|
|lesson_revision、lesson_seal、lesson_head、lesson_choice|9→9→10、9→9→10、8→8→9、6→6→7|基于公共讲解保存个人版|
|lesson_image、lesson_example、lesson_link|3→3→4、3→3→6、1→1→2|保留图、三个固定例题及知识点链接|
|lesson_draft、lesson_draft_image|9→9→10、3→3→4|讲解草稿与图片引用，取消核对再提交|

8 个资源逐个检查文件名与 SHA-256。三张原图大小及哈希不变，新增三 PNG 和两 PDF 均逐字节长度及 SHA-256 对照仓库文件，详见 after.json 末尾。C10 缺附件为单独故障注入，仅临时移开独立库中的合成 PNG，捕获拒绝后 finally 复原。错属、不存在、空依据、过期与复用通过 IPC 构造，无外部写库。Rust workflow 内原有 SQL 负例及保留根构造只发生在临时目录，未用于真实客户端路径。
