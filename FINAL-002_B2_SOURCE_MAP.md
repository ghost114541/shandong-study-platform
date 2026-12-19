# 实现与证据索引

以下路径相对于 poc-001b。

|文件|职责与调用关系|
|---|---|
|src/main.tsx、src/knowledge-workspace.tsx|Schema 11 显示 Lessons，九科沿用原树和顶层退出保护|
|src/lessons.tsx|选择、历史、对照冲突、个人派生、审核、排序、回收、恢复。Editor 使用 650 ms 防抖和 10 s 最长等待，串行 flush，退出前等待保存或显式放弃|
|src/lesson-content.tsx、src/lessons.css|四种区块、图片集合、阅读版式。复用 editor.tsx 的 QuestionEditor、editor-table、paper.tsx 的 Content、AttachmentImage、KaTeX。Practice 使用 knowledge.search，弹窗关闭恢复 scrollY，sqlite.mixedRevision 固定读取，原题入口另读 mixedCurrent|
|src-tauri/src/editor_ipc.rs → src-tauri/src/db/lessons.rs|沿用 lesson(request)。新增 trash 返回操作历史、所属节点、科目、时间及失败原因，diagnose(token) 返回 ready/conflict/repair/blocked。recover 增加依赖检查，drafts 只列活动个人稿，close 支持未成篇，restore 先核可恢复性，read 返回审核有效期。start/save/commit、choose/history/list/position/remove/review 沿用原操作|
|src-tauri/src/db/lesson_tests.rs|workflow、preservation 及 samples 原创夹具，B2_GENERATED 和 B2_OUTPUT 仅用于测试|
|tests/final001.mjs、tests/b2.mjs|--b2-fixtures 复用合成包生成。B.2 通过真实窗口 DOM、Tauri IPC、原生对话框、进程重启和 SQLite 只读摘要验收|

[矩阵](FINAL-002_B2_REGRESSION_MATRIX.md) · [逐行数据](final002b2-evidence/before.json) · [复现](FINAL-002_B2_REPRODUCIBILITY.md)
