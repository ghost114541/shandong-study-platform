# 30 项产品功能与需求矩阵

[原始 SRS](docs/01-srs.md) 仍为 DRAFT-0.2。下表 HOM 等省略 FR 前缀，数字省略前导零。确定项来自[选择记录](docs/08-decisions.md)，仅 DEC-039/040/041 有[追加明确批准](docs/10-approval-2026-11-10.md)。草案、建议与排除项不作为已批准功能。待决事项见[开放议题](docs/09-open-issues.md)。

路径基于 poc-001b，F 为 src/，R 为 src-tauri/src/，箭头指调用或数据流。U 为本轮真实窗口交互，I 为本轮同一客户端 IPC，S 为源码核查，H 后数字补齐三位指根目录 DEV-xxx_REPORT、TEST_RESULTS 与 KNOWN_ISSUES，T 指 [SCORE-01B 矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md)。H/T 只作历史证据。U/I 的操作和截图见[流程](FINAL-001_LEARNING_WORKFLOW.md)及[制包记录](FINAL-001_PACK_READINESS.md)。末列依次回答是否改端、是否只补内容，对应[缺口](FINAL-001_GAP_REGISTER.md)。部分指仅列出的路径成立，其余未验。

|# 需求|实际入口及源码调用|状态、方法与证据|复现边界及学习影响|改端 / 仅内容|
|---|---|---|---|---|
|1 HOM1–5|启动 → F/main.tsx → SQLiteWorkspace、DataManagement → R/main.rs|U 启动、切导航，部分；H1|[重启首题 v3 报错](poc-001b/output/final001/startup.png)，默认编辑器，顶栏分区，无完整首页、最近浏览、首次引导和独立设置，找常用资料慢|是 / 否 A0、A2|
|2 KNW1–2 CNT1|知识库 → F/knowledge-workspace.tsx → knowledge-api.ts → R/db/knowledge.rs|U 学科栏，H3 九科初始化|可选九科，标准树覆盖待核，演示节点不能充当教材|否 / 是 B2|
|3 KNW3–5|知识库 → F/knowledge-workspace.tsx → list_knowledge、create_knowledge|U+S 分类管理，H3 别名，未见讲解正文入口|打开节点没有概念、方法和例题编辑阅读链，无法按考点自学|是 / 否 A1+B2|
|4 KNW5–7|题目 → F/question-knowledge.tsx → set_question_knowledge；知识库 → openSearch|U 包内节点筛题，H3 多关联；KNW6 草案|单点可查，多点组合无入口，自定义别名跨版本本轮未测|可选 / 否 A5|
|5 QST1–7|SQLite 题库、试题检索 → F/sqlite-api.ts → R/editor_ipc.rs|U 检索列表到全文；默认最近题 v3 失败，H2、H4|题型和元数据可读，选项映射、依赖小问单独抽用未证实，影响复杂材料题|是 / 否 A0、A4|
|6 EDT1–5 QST2|两类编辑器 → F/editor.tsx、editor-table.ts、model.ts → R/editor_ipc.rs|I 图表题回读，H5、H13 公式表格与图片，手工排版 NOT TESTED|图片哈希可验，极宽表、粘贴 Office 公式精度无保证|待核 / 否 C3|
|7 QST1、3 SRC3|试题检索 → F/search-preview.tsx → exact-workspace.tsx 的 ExactHistory|U 展开答案、读当前修订，部分|预览不显示解析，阅读需再进编辑区，增加往返|是 / 否 A2|
|8 SRC1–4|试题检索 → F/advanced-filters.tsx、knowledge-api.ts → R/db/search.rs|U 学科+知识点+预览；H4 组合、D 报告数学分页；本轮未跨页|界面每页 25，单点、列表、批量收藏，未见卡片切换和批量导出组卷|是 / 否 A5|
|9 QST6 EDT4、6|试卷库 → F/paper-library.tsx → paper-reader-api.ts → R/paper_reader_ipc.rs|U 卷列表，I 两年份，H7 手工 PDF|有卷和文件版本，未见通用 DOCX 登记、批量推断确认，逐份录入较慢|是 / 否 A5|
|10 PDF1|试卷库 → F/paper-reader.tsx → pdf-document.ts、pdf-page.tsx|U 原卷画布，H7 缩放、翻页与搜索|无文本层无法按内容搜索，超大扫描需设备验证|待核 / 否 C3|
|11 PDF1|阅读器 PDF 版本 → F/paper-library.tsx change → PaperReader|U 三角色切换，H7|依赖同卷登记对应文件，缺答案文件不能切换|否 / 是 B2|
|12 PDF3 EDT3|截取题目 → F/paper-reader.tsx capture → sqlite-workspace.tsx|U 入口，H7 T11、T46 保存；本轮框选保存 NOT TESTED|手工框选后仍要录入字段、核对答案，截图不自动计正式题|否 / 是 B1|
|13 PDF2 QST6|F/paper-locations.tsx → paper-library.tsx → paper-reader.tsx openLinked → main.tsx|U 题到页、已关联试题返回，H7 T14|依赖文件版本与区域，缺标注只能翻页；跨页本轮未测|否 / 是 B2|
|14 FAV1–2 SRC3|我的收藏 → F/favorites-api.ts → R/favorites_ipc.rs|I 建夹、批加两题、标重点，U 看列表，H8；删除保护为草案|可按用途整理，跨页选择和移夹本轮未测|否 / 否|
|15 FAV1、§1.4|我的收藏 → F/favorites-workspace.tsx → favorite_page|I+U 错题复习夹可用|需自行归类，无自动判错或错因统计，专用错题本未批准|否 / 否 D1|
|16 DEC 第10轮|F/favorite-controls.tsx → favorites-api.ts，个人版在 exact-workspace.tsx|S+I 个人改题，独立笔记无入口|改题与重点不能当笔记系统，复杂笔记明确排除|否 / 否 D1|
|17 CMP1–5|检索 → F/main.tsx 队列 → exact-composition.tsx → R/composition_ipc.rs|U 加入，I 固定组卷，H6 传统组卷|双入口须区分，跨新旧内容混排未确证；固定引用有保留证据|是 / 否 A2|
|18 第7、25轮|F/use-composition.ts、exact-composition.tsx → R/composition_ipc.rs|S+U 仅手选、分组和计分，未找到约束自动选题入口或算法|无法按目标自动抽卷，未列为已批准要求|否 / 否 D1|
|19 QST3 CMP1–2|精确分值编辑 → F/score-units.ts → R/db/score_sources.rs|I 750 单位、unknown、known_zero；T46 历史编辑|数据可区分，旧题分值仍待核，不能把未知当零|否 / 是 B1|
|20 CMP3–5|精确组卷 → F/composition-api.ts → R/composition_export.rs|I 实际双 PDF 渲染及文字检查，H6、13|样本题答分离，复杂跨页和低清图未在本轮重测|待核 / 否 C3|
|21 PDF3|打印原卷 → F/paper-print-dialog.tsx → show_source_print_dialog|U 入口，T46 历史系统打开取消；实体 NOT TESTED|未出纸，不能承诺驱动分页或直接打印组卷|待核 / 否 C2|
|22 QST8–9 CMP4|精确分值编辑 → F/exact-workspace.tsx → save_exact_question、read_exact_revision|U 阅读，I 个人版、旧版与更新版对照|不静默替换固定引用，缺失引用修复路径未验，审核不可跨版挪用|待核 / 否 A3|
|23 PKG1–4|资源管理 → F/resource-packs-api.ts → R/resource_pack_ipc.rs → db/pack_install.rs|I 三版、重导、拒绝、恢复，H9|有兼容更新基础，初始内容、跨包冲突和私人更新尚不足定版|是 / 否 A3|
|24 PKG2、4|资源管理 → F/resource-packs-workspace.tsx → create_exact_resource_pack → R/db/exact_pack.rs|I 发包，U 入口；未手写 UI 提交|须构造发布 JSON、先登记文件并确认权利，无法直接将私人库转公共包|是 / 否 A3|
|25 DAT4|精确编辑 → F/use-autosave.ts → R/draft_trash_ipc.rs → db/drafts.rs|U 题型变更自动写草稿，I 草稿跨包、跨恢复，H10 异常恢复|静默 2 秒、最长 15 秒触发，异常退出最后输入不保证|否 / 否|
|26 DAT3|数据管理 → F/data-protection-api.ts → R/db/trash.rs|I 自建知识点移入再恢复，H10|未清空，批量永久删除及占用冲突本轮未测|否 / 否|
|27 DAT1–2、5 NFR7|数据管理 → F/data-management.tsx → R/protection_ipc.rs → library_root.rs|I 完整备份、独立目录、重启核对，H10、10.1|需重启应用、保留旧根占空间，未模拟掉电和磁盘不足|待核 / 否 C1|
|28 NFR2、4|NSIS → src-tauri/windows/preview-installer.nsi → R/preview_lifecycle.rs|H11 CONDITIONAL PASS，0.2.0 安装、0.2.1 升级、卸载保留与重装；本轮 NOT TESTED|非本轮安装件，离线初装与签名待验|待核 / 否 C2|
|29 NFR2、11|.github/workflows/macos-build-check.yml → src-tauri/tauri.macos.conf.json → R/pdf|H12、H13、T47 四作业 CI 与合成回程；物理机 NOT TESTED|不替代安装、GUI、系统打印和实机 E2E-007|待核 / 否 C2|
|30 CNT5、PKG1|F/paper-reader-api.ts roleLabels → R/db/pack_format.rs|S 只有原卷、答案、解析 PDF，D 已知问题确认库外音频|无完整音轨导入播放与恢复，英语整卷练习受限；音频细则待定|若支持则是 / 否 A6+B2|
