# FINAL-002-C.1-A.1 源码与证据路径

## 生产修改

- [context.rs](poc-001b/src-tauri/src/db/context.rs) 的 text 为段落、换行、块公式和图片保留边界。labels 只收集候选字母。scope 仍利用题型和数量触发提示，不据此证明选项存在、唯一或范围。答案字母、不可复用措辞、圈号与第几问的文字推断进入 risks。自由回答和复杂版面交人工核对。
- moved_paragraphs 要求至少两个唯一标签、顺序不同、文末逐段带单一标签且有正文。按标签重排旧 JSON 后要求与当前完整文档相等，包含前文、标记、换行、公式属性和图片引用。附件声明改变时撤回说明。即使吻合也只报告段落相同，保留顺序风险。多段归属不清、标签不变的交换、图像替换或 LaTeX 改动均不作相同承诺。保守代价是只改题干也可能提示核对选项。
- inspect 按 ID 配对小问，比较留存 ID 的相对次序，删除与文字引用各自提示。空或重复 ID 由 [content.rs](poc-001b/src-tauri/src/db/content.rs) 的既有契约明确禁止，检查器同步列为 errors。
- [context-check.tsx](poc-001b/src/context-check.tsx) 明示风险和人工核对。保留逐题必选、依据、取消、errors 禁用和对照显示。无长期确认状态。

## 审查过的调用链

[composition_ipc.rs](poc-001b/src-tauri/src/composition_ipc.rs) 分开编辑预检与固定快照。read_fixed 从 SQLite 取题目、指定版、基线及当前头，解析相应内容版本，校验附件数量、绑定和声明。v3 经 [score_sources.rs](poc-001b/src-tauri/src/db/score_sources.rs) 核对原卷身份、角色、摘要、页与区域。读取失败直接返回错误，不走提示分级。

verify 取走单次票，校验 nonce、单调时钟、去空白依据 4–300 字符，在调用事务中重读有序快照，拒绝 errors 和操作或快照摘要不符。旧实现以整秒大于 1800 判过期，可能多出近一秒。现以持续时间达到 1800 秒拒绝。

|调用方（均沿用）|入口|
|---|---|
|[旧组卷](poc-001b/src-tauri/src/db/paper_composition.rs) / [精确组卷](poc-001b/src-tauri/src/db/exact_composition.rs)|legacy / exact，事务内按题序验证|
|[讲解](poc-001b/src-tauri/src/db/lessons.rs)|个人提交校验引用可用性、文件与 lesson/token/seq|
|[打印](poc-001b/src-tauri/src/db/paper_print.rs)|按导出操作及固定版本核对，投影未改|

[模型](poc-001b/tests/c1-model.mjs) · [原创样本与差异](poc-001b/tests/c1a1.mjs) · [专项断言](poc-001b/tests/c1.mjs) · [客户端与摘要驱动](poc-001b/tests/b2.mjs) · [合成种子](poc-001b/src-tauri/src/db/lesson_tests.rs)
