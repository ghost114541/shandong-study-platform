# 日常功能入口审计

对象为 Windows 调试客户端。下表从 main.tsx 的工作区开关向内追踪，F 对应 src，R 对应 src-tauri/src，均在 poc-001b 下。D 数字指[实测矩阵](FINAL-002_D_REGRESSION_MATRIX.md)，H 数字指 DEV 同号历史报告。可用判定限定于有相应资料的独立 11 库。没有把每一个按钮都计作本轮点击。

|项|从当前窗口进入|生产文件和记录|判断与复核边界|
|---|---|---|---|
|01|知识库 → 学科 → 节点，创建知识点、保存名称、保存别名|knowledge-workspace.tsx → db/knowledge.rs|可用 D04、11，H3。内置名称受保护，九科目录覆盖未验|
|02|节点 → 讲解列表 → 展开答案与解析、关联练习、基于此版编辑个人版、历史修订|lessons.tsx、lesson-content.tsx → db/lessons.rs|可用 D05–06。只在 11 挂载。空节点明确提示，固定例题与当前题分开|
|03|SQLite 题库 → 编辑试题 → 保存到 SQLite，或精确分值编辑 → 保存精确修订|sqlite-workspace.tsx、exact-workspace.tsx → editor_ipc.rs|可用 D03、07。两套字段面板不完全一致，旧题元数据面板没有等价地挂在精确页|
|04|试卷库 → 导入 PDF、筛选卷、打开文件版本 → 缩略图、缩放、搜索 PDF|paper-library.tsx、paper-reader.tsx → paper_reader_ipc.rs|PDF 可用 D09，H7。答案切换需同卷文件。未验证本轮全套附件或英语音轨|
|05|打开完整试题 → 查看原卷 → 高亮框或已关联试题 → 打开试题、返回原卷定位|paper-locations.tsx、pdf-page.tsx → db/paper_files.rs|可用 D10。按文件和区域走。跨页追加选区和 ordinal 存在，H7 T09、14，D 仅第 1 页|
|06|试题检索 → 搜索范围、关键词 → 结果 → 展开答案|search-workspace.tsx、search-preview.tsx → db/search.rs|可用 D11。默认题面，全文限当期正文，图片文字不作 OCR。预览需进完整题读解析|
|07|题目 → 试题知识点，检索 → 学科、知识点、包含下级、高级筛选与排序|question-knowledge.tsx、advanced-filters.tsx → db/knowledge.rs、search.rs|可关联多点 D11，按单点组合可用。多点交并未实现。普通筛选默认含下级，从知识库进入显式仅直属|
|08|题、卷或节点收藏 → 我的收藏 → 新建、重命名、删除收藏夹、标为重点|favorite-controls.tsx、favorites-workspace.tsx → favorites_ipc.rs|可用 D12，H8。批量收藏存在，未按错因自动归类|
|09|检索 → 加入组卷或加入精确组卷 → 分组、固定修订、分值、保存|composition-workspace.tsx、exact-composition.tsx → db/exact_composition.rs|可用 D13、15，H6。两条队列，精确卷能混合引用，须逐项核对，未见按选中集一次加入|
|10|已保存精确组卷 → 预览及导出双 PDF，单题 → 题卷或答案卷预览 → 确认并导出单题 PDF|exact-composition.tsx、exact-workspace.tsx、sqlite-workspace.tsx → composition_export.rs、pdf.rs|双卷 D14、24。旧题有无计分 PDF。单题据 H13 及源码，本轮未重导单题，实体打印未测|
|11|完整试题 → 阅读当前修订、阅读公共原版、历史修订，讲解也有公共及个人切换|exact-workspace.tsx 的 ExactHistory、lessons.tsx → db/questions.rs|可用 D06、08。原版指最早公共版，最新公共可在历史中选，默认个人优先|
|12|修订阅读 → 登记人工审核，讲解 → 审核历史与追加|exact-workspace.tsx、lessons.tsx → db/review.rs、lessons.rs|可用 D06、15。依修订留痕，模拟通过及争议仅测流程|
|13|编辑后保留草稿并离开 → 恢复草稿、对照冲突、按当前版本新建会话|use-autosave.ts、lessons.tsx、data-management.tsx → db/drafts.rs、lessons.rs|可用 D07、16。试题与讲解恢复方式有别，不承诺最后一个未保存字符|
|14|管理讲解 → 回收本篇讲解 → 讲解回收站 → 恢复讲解，普通资源走数据管理|lessons.tsx、trash-button.tsx → db/lessons.rs、trash.rs|可用 D17、H10。未做不可逆清空|
|15|资源管理 → 选择本地包、核对预检、安装；精确公共包需发布清单 JSON，可重新导出公共版本|resource-packs-workspace.tsx → resource_pack_ipc.rs|D18–20、24 可用。不是私人库一键制包，讲解正文不在现协议内|
|16|数据管理 → 完整备份、选择备份、确认恢复、重开|data-management.tsx → protection_ipc.rs、library_root.rs|D21–23 可用，副本记录提示异常保留。正式切换阻断|
|17|编辑工具栏 → 图片、公式、表格，试卷阅读 → 截取题目|editor.tsx、editor-table.ts、attachment-image.tsx → db/attachments.rs|D05、06、14、23 和 H5、7、13。错图拒绝，复杂 Office 粘贴与极端分页未充分验证|
|18|启动 → SQLite 题库、最近试题、顶部工作区切换及各页状态提示|main.tsx、sqlite-workspace.tsx、sqlite-api.ts → db/mod.rs|部分 D01–03、11。最近试题按修订排序，非可清除浏览史。首页、首次引导、独立设置与侧栏缺失|

## 后端能力与入口差异

显式创建 11 库的 Database::create_lesson_library 属存储层，普通启动走 Database::open。当前 UI 可恢复合规备份，无通用新建或升级到 11 的按钮。set_question_knowledge 可重复关联不同点，前端也能逐条添加，筛选两端均为单值。精确卷接受 items 数组，搜索页面的批量按钮只传给收藏。发布端接受结构化清单，客户端有文件选择，但欠缺从本地素材开始的可视编制流程。生产树未找到通用 DOCX、听力播放或约束自动选题的完整前后端实现。
