# C.1-B 源码路径与边界

路径相对 poc-001b。审计参照 [DEV-006](DEV-006_PDF_DESIGN.md)、[SCORE-01B](CONTENT-004_SCORE_01B_REPORT.md)、[C.0](FINAL-002_C0_CONTEXT_DESIGN.md)、tests/c1.mjs、c1a1.mjs、output/final002c0/samples.mjs、db/paper_tests.rs 与 tests.rs 的表格投影断言。

| 环节 | 读取和处理 |
|---|---|
| 旧版 | src/use-composition.ts 的 showPreview、exportPair 与 paper-print-dialog.tsx 使用整数题分和小问分。src-tauri/src/composition_ipc.rs 的 save_composition 走 checked_paper，db/paper_composition.rs 的 load_paper 读取固定项。预览默认练习，自定义确认逐项核对后以同一保存对象重建计分双卷。双卷身份组合两份快照摘要。 |
| 精确 | src/exact-composition.tsx 的 exportPair 按 saved.mode 提交。save_exact_composition 走 checked_exact_paper。db/exact_composition.rs 的 load_question、checked_points、load_exact_paper 核对固定修订、来源与分值，旧内容由 project_legacy 投影。按百分之一分处理，原卷、练习、自定义分开。双卷身份沿用 saved.identity()，各卷另有输出摘要。未知总分禁止正式计分。 |
| 投影 | db/paper_print.rs 的 from_paper 与 from_exact 原来在答案模式将 main 换为答案，analysis 为解析，遗漏 stem 与 prompt。现在只在答案的内存视图补充 context，取原样富文本。题卷 main 仍为 stem 或 prompt，analysis 为空。documents 遍历新增上下文，bind_attachments、image_count、prepare_print_images 按实际内容核对。单题 single_print_snapshot 复用相同投影。未改持久化、迁移、内容或资源包协议、命令参数。 |
| 显示 | src/composition-api.ts → composition-paper.tsx。数组下标加一，分组不重置，问号和整题号组合，part.id 为键。paper.tsx 的 Content 逐块渲染段落、表格、公式及图片。attachment-image.tsx 按声明加载预览，正式窗口按已验字节渲染。答案缺题面拒绝显示。style.css 配置 A4 页脚与图文分页。 |
| 核验 | context-check.tsx 与 db/context.rs 的 read_fixed、verify 绑定当前版本、固定内容、附件、来源、操作与顺序，票据取出即消费。composition_export.rs 先重读、验证计分与预览身份，再核验 pair 或 single 凭据。src/composition-print-view.tsx 等待图片解码、字体和公式排版。verify_dom 核对来源窗口、模式、摘要、图片、分值与顺序，本次把小问 ID 加入分值清单。 |
| 发布 | composition_export.rs 的 export_composition 先处理警告，再建同卷临时目录。每份独立受控窗口，25 秒就绪期限，pdf/windows.rs 调 PrintToPdf，pdf.rs 验文件头、可解析、无加密且有页，再原子写入。两份成功才一次重命名，已有目标报错。普通失败释放临时目录，强制终止可能留下未发布暂存。取消发生在前端核对阶段。单题单独发布。 |

未更改固定引用、评分证据、门禁阈值或确认持久性。保留 DEV-006 对题卷隔离的反向断言，将原先答案不得出现题干的断言改为两份均须包含题面。
