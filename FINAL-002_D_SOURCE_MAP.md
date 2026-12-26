# 审计来源与调用路径

基线 c6ee7b4。对照 [需求](docs/01-srs.md)、[初审](docs/00-audit-report.md)、[QA](docs/06-qa-acceptance.md)、[决策](docs/08-decisions.md)、[议题](docs/09-open-issues.md)、[签核](docs/10-approval-2026-11-10.md)、PROJECT_STATUS.md 与 FINAL-001 七份文档。入口编号见[功能表](FINAL-002_D_FUNCTION_INVENTORY.md)。以下文件相对 poc-001b/src 和 poc-001b/src-tauri/src。前端包装及 Rust 命令须结合页面状态判断。

|入口|调用与约束|存储证据|
|---|---|---|
|18、02|main.tsx:82–83、205–222，protection_status 决定精确与讲解开关。data-management.tsx:125–132 只到 10|db/mod.rs Database::open 调 db/migrations.rs apply，低版本迁至 MIGRATIONS 末项 9，10/11 校验既有库。create_lesson_library 单独显式创建。db/questions.rs recent_questions 按 r.id DESC|
|01、07|knowledge-workspace.tsx:155–201、question-knowledge.tsx → knowledge-api.ts → editor_ipc.rs list_knowledge、set_question_knowledge|db/knowledge.rs 区分自建、别名、原题关联。knowledge_point、question_knowledge，归并保留原题身份|
|02、13、14|lessons.tsx finish → context-check.tsx → lesson → db/lessons.rs lesson_action|Commit 核 active、权限、固定例题及本次凭据，事务写入。lesson_revision、lesson_seal、lesson_example、lesson_head、lesson_draft、lesson_trash|
|03、11、12|sqlite-api.ts、exact-workspace.tsx:484–545 → editor_ipc.rs current_exact_revision、list_revisions、record_revision_review|db/questions.rs、exact_score.rs、review.rs、historical_score_checks.rs。question_revision、verification_record 及来源快照。自动检查与人工记录分离|
|04、05|paper-reader-api.ts → paper_reader_ipc.rs import_paper_pdf、open_paper_pdf、list_pdf_locations、open_region_question|db/paper_files.rs region_question 按 file_id、source_key、ordinal 联结 paper_region 和 question_occurrence。pdf-page.tsx 按旋转后位置画框|
|06、07|search-workspace.tsx:182–238 → knowledge-api.ts → editor_ipc.rs search_questions|db/search.rs:205–250、359–370。knowledge_id 单值，递归后代可选，题面投影与 question_match JSON 匹配，在排序分页前过滤|
|08|favorites-api.ts → favorites_ipc.rs change_favorite_collection、change_favorites、favorite_status|db/favorites.rs，favorite_collection、favorite_target、favorite_member，标记与题目实体独立|
|09、10|exact-composition.tsx:232–328 → composition-api.ts → composition_ipc.rs、composition_export.rs|db/exact_composition.rs、paper_composition.rs、context.rs 校验固定内容与身份。composition_item 引用修订，score-units.ts 每分 100 单位|
|13、14、16|data-protection-api.ts → draft_trash_ipc.rs、protection_ipc.rs create_backup、preview_restore、confirm_restore|db/drafts.rs、trash.rs、backup.rs 与 library_root.rs。edit_draft、trash_item、backup_record。恢复后以实际根和重启状态验收|
|15|resource-packs-workspace.tsx:155–177 → resource-packs-api.ts → resource_pack_ipc.rs|db/pack_format.rs、exact_pack.rs、pack_resources.rs、pack_install.rs。preview_pack、install_pack_confirmed、recover_resource_packs，版本归属和操作记录分开，事务写入|
|17|editor.tsx:135、213–238，表格限文字及行内公式，attachment-image.tsx → read_attachment|db/attachments.rs 分片、临时文件发布及 verified，附件 SHA 与原卷文件分目录|

## 决策索引

01–38 在历史文档中以轮次登记。以下按轮次映射，不追认新 DEC。

- 01 双向题卷、02 考点、03 九科、04 离线、05 录入、06 组合与批量、07 组卷输出、08 系统讲解、09 地区覆盖、10 收藏，对应 01–10、15 和 CNT。
- 11 导航、12 库路径、13 规则整理、14 核对、15 功能先行、16 数量、17 升级分离、18 设备、19 技术栈、20 原素材，对应 HOM、DAT、EDT、QST、PKG、NFR、CNT。数量不由本轮样本填充。
- 21 小问依赖、22 编辑截题、23 标准和自建点、24 列表卡片、25 PDF 排版、26 阅读、27 更新、28 首页、29 浅色、30 数据保护，对应 QST、EDT、KNW、SRC、CMP、PDF、PKG、HOM、DAT。
- 31 权利、32 审核比例见 CNT。33 技术验证与迭代、34 受控变更、35 文档 Git、36 Windows 和 Mac、37 真实日志、38 审计顺序为交付约束。DEC-039 顶层去重、040 审核四要素、041 个人优先与固定引用见 QST-007/009/008、CMP-004。DEC-042 仅用 git show e7bb422:G05_CONTROLLED_ISOLATION_DECISION.md 读历史文本。受控环境、未受控副本残余风险、独立账户及历史程序受控归档仍受原门禁约束。没有恢复专项。

## 历史验收与变化

|历史文件族|本次采用范围|
|---|---|
|DEV-001_REPORT、002–005_REPORT 与 TEST_RESULTS|SQLite 与迁移、编辑、UTC 日期审核、逻辑题去重与筛选、图片。旧测试不证明精确页字段齐全|
|DEV-006–008_REPORT 与 TEST_RESULTS|传统固定卷及 PDF，007 T09/14 多页多来源，008 三类收藏及夹保护|
|DEV-009、010、010-1_REPORT 与 TEST_RESULTS|离线安装和中断、备份与草稿回收、目录保护。未重跑安全用例|
|DEV-011–013_REPORT、TEST_RESULTS 与 012_CLOSEOUT|Windows NSIS 有条件通过，Mac CI、虚拟环境和往返历史，表格与分页。均不能补实体打印和物理 Mac|
|FINAL-001_PRODUCT_AUDIT、FEATURE_MATRIX、LEARNING_WORKFLOW、PACK_READINESS、CONTENT_BASELINE、GAP_REGISTER、NEXT_PLAN|30 行矩阵及 15 项缺口重新对应 18 入口和 71 条 SRS；历史统计仅作风险基线|
|FINAL-002_A_REPORT、B_KNOWLEDGE_WORKFLOW、B1/B2/B21_REPORT|A0 修复保留，A 轮额外 Rust 失败与偏差不改。B 原型、11 存储、客户端、R07–10 修复后 B 整体关闭。R01–06、11 留账|
|FINAL-002_C0_COMPLEX_QUESTION_AUDIT、C1A/C1A1/C1B/C1C/C1C1/C2_REPORT|结构和语义反例 → 录入核对与误阻断修复 → 双卷 → 安装恢复 → 四范围 → 综合链。最新网页端裁定覆盖早期 A4 开放描述|

QA 草案 E2E-001 对照 D07/09/14 和历史截题，002 单问抽卷待裁决，003 对照 D10，004 多值卡片未齐，005 本轮综合样本 17 题，006 对照 D18–20 和历史中断，007 物理跨端未验，008 对照 D16–17 和历史删夹。没有将整套草案回填 PASS。
