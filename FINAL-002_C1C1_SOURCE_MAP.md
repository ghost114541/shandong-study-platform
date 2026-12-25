# 检索源码审计及方案

从 poc-001b 起算，db/ 位于 src-tauri/src。实施前在 8d0882f 核读，改动见 0dbe7f5。

|路径|数据流与约束|
|---|---|
|src-tauri/migrations/0002_knowledge.sql、0003_search_metadata.sql|revision_search_source 按题干、小问、段落顺序用 json_each 提取 text，非文字行内节点以换行分开。0002 初始回填 revision_search_text，0003 为题型回填并替换插入触发器。按修订 ID 保存，不覆盖旧修订。|
|db/questions.rs 的 insert_revision、score_sources.rs 的 insert_exact_revision、content.rs 的 table_search_documents|v1/v2 和 v3 插入后只为新修订追加 stem 与 prompt 表格段落。旧投影无答案、解析和公式源码。本轮未改写生成路径。|
|db/pack_resources.rs、db/protection.rs、src-tauri/src/protection_ipc.rs|安装新修订走上述两条插入路径，复用修订保留既有投影。online_snapshot 用 SQLite Backup 捕获表数据，confirm_restore 检查 Verified 候选再排队切换，重启打开恢复副本。没有检索回填步骤。|
|0002、0003、0009_data_protection.sql|logical_question 排除重复别名，visible_question 排除有效回收记录。current_question_revision 对同一题先取最新 user，否则最新 public。来源和标签仍经 question_members，知识点沿用可见递归和逻辑关联。|
|db/content.rs 的 RevisionContent、ExactRevisionContent、validate_documents、validate_table、validate_latex|v1、v2、v3 分值结构有别，文档字段一致。表格限 v2/v3。检索复用 kind、children，按 doc、段落、表行、格、表头遍历 text 和两类 Math 的 attrs.latex。相邻标记文本连续，段落、格、硬换行和公式分隔。跳过图像和来源属性。查询读取已存 JSON，不执行分值转换。|
|src-tauri/Cargo.toml、db/mod.rs、db/search.rs|启用现有 rusqlite functions。Database::open 注册仅本连接、确定性、DIRECTONLY 的 question_match。SearchScope 枚举只允许 stem、answer、analysis、all，缺省或 null 兼容旧调用。关键词经 label 校验和绑定，ASCII 大小写折叠，百分号、下划线视为字面量。|
|db/search.rs 的 search_plan、match_snippet|page_rows 在 WHERE 内判断命中，再 ORDER BY、LIMIT 页长加一、OFFSET。无范围时沿用旧 140 字符题面摘要。显式题面先走投影，未中且 JSON 有 latex 才补查。全文先试题面，再在当前修订按题面、答案、解析找首个命中文档，返回单条摘要，前文最多 24 字符、总计最多 144 字符另加标记。空词不筛内容，仅展示题面。审核筛选只用状态，不把审核文本当关键词源。|
|src-tauri/src/editor_ipc.rs、src/knowledge-api.ts|search_questions 转发单个 SearchQuery，沿用 SearchPage 和 snippet。默认 scope 为 stem，每页 25 条。其他使用 defaultFilters 的入口仍限题面。|
|src/search-workspace.tsx、advanced-filters.tsx、search-preview.tsx|草拟条件与已应用条件分开，保留高级筛选，范围变化重置页码并查询，输入防抖，提交取消计时。请求序号保护结果、错误和忙状态，切换时移除旧预览。预览继续按命中修订 ID 读取，答案由用户展开。|

## 方案取舍

保留已有投影的文字路径开销最低，但不能覆盖三个字段。直接对 JSON 做子串匹配会命中属性和证据，且遗漏跨粗体节点的词。SQLite json_each 可沿用旧投影思路，但需展开多个文档、表格和内联数组，再按顺序拼接、隔离边界与去重，容易产生额外中间行。选用 SQLite WHERE 调用 Rust 标量函数，逐修订提取白名单文档，可复用节点规则并避免展开行污染分页。代价是无命中时读取并解析候选 JSON，见[实测](FINAL-002_C1C1_PERFORMANCE.md)。只计时旧路径与入选方案，未计时完整 JSON1 替代实现。无 Schema、协议、历史数据或持久化索引改动。
