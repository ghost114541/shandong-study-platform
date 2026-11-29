# CONTENT-004-SCORE-01A 实际源码与输出入口

调查基线为 D 最终提交 `41bae30278733255e91741e2da20961880c4e16f`。位置以本专项应用源码为准，路径相对于 `poc-001b`。

| 路径 | D 基线行为 | 01A 处理及验证入口 |
| --- | --- | --- |
| SQLite 试题编辑 | `src/sqlite-workspace.tsx` 的 `updatePartScore` 从数字输入改小问并重算整题。保存调用 `sqlite.save`。输入中间态丢失，空值容易保留旧数字而无提示。 | 新 `score-input.tsx` / `score-input-value.ts` 保留原始文字，按 u32 与整题剩余上限验证。失焦提交有效值，表单校验阻断无效分值的正式保存。 |
| 试题内容、保存与草稿 IPC | `src/model.ts` 的 revision schema 和 `src-tauri/src/db/content.rs` 的 `RevisionContent::from_json`、`validate` 验证 v1/v2、u32 及小问之和。 `editor_ipc.rs` 的 `create_question`、`save_user_revision` 调用 DB 事务。 `draft_trash_ipc.rs` 的 `put_draft`、`load_draft`、`hydrate_composition_draft` 使用现有草稿载荷验证。 | 模型和存储保持原整数语义。前端表单共享显式校验，后端仍独立反序列化、校验、事务提交。有效整数才进入常规自动保存。 |
| 组卷编辑与历史快照 | `src/composition-api.ts` 的 `initialPoints` 复制原题整数， `use-composition.ts` 的 `save` 调用 `save_composition`。旧 `composition-workspace.tsx` 以截断、钳制和回落零分转换输入。 `db/paper_composition.rs` 的 `validate_item`、`save_paper_with_draft`、`load_paper` 检查分组、排序、版本与小问，并将分值、修订 ID 和位置固定在 composition / composition_item。旧记录读出时从固定修订投影整数。 | 显示原题存储值、组卷快照值和原卷待核状态，支持新组卷或新版本整数赋分。旧版保存入口和现有不可变触发器继续保护快照。 |
| 组卷预览 | `preview_composition` 调用 `composition_print_pair`，两个投影分别克隆固定题干和答案解析。Rust 对确定性序列化内容计算身份，原预览直接展示整数总分。 | 默认预览无计分。逐题确认面板分别列整题和小问，最终确认本次自定义总分。旧存储零和正整数继续可见并标注来源状态。 |
| 组卷双 PDF IPC | `composition_export.rs` 的 `export_composition` 接受组卷身份、预览身份和低清警告确认布尔字段。旧接口没有分值确认。 | `db/paper_print.rs` 的 `prepare_composition_print` 重读固定组卷，重算两个投影身份并匹配严格类型的确认内容。绑定有序修订、整题、小问、总分及双卷用途。练习模式须显式选择。警告确认独立。相同已保存快照及相同自定义用途允许重试。 |
| 单题与旧 JSON | `main.rs` 的旧 `export_pdf` 直接打印主窗口。单题只检查所传修订附件，演示参数可以走同一个主窗口打印出口。 | `preview_single_question` 和 `export_pdf` 转到后端受控打印。单题文件按固定修订和题卷/答案模式重新核对。演示用受控视图渲染校验后的演示数据。两类只提供无计分输出，单独发布文件目录。 |
| 打印视图与原生出口 | `composition_print_payload`、`composition_print_ready`、`composition-print-view.tsx` 加载指定打印窗一次性快照，随后由 `pdf.rs` 在 Windows 经 `pdf/windows.rs` 的 WebView2 PrintToPdf，macOS 经 `pdf/macos.rs` 及 AppKit。 | Rust 核对 DOM 的快照身份、模式、顺序、图片与可见分值；旧成对暂存及同卷重命名发布保持。预览页普通打印样式隐藏确认控件与历史存储值。 |
| 原卷系统打印 | `paper-print-dialog.tsx` 渲染原卷，`paper_reader_ipc.rs` 的 `show_source_print_dialog` 在 Windows 曾直接打开主窗口的系统打印，macOS 从登记原卷字节和页码范围打印。 | Windows 须提供登记文件和页码，核对文件及阅读器准备页的身份、范围和已加载图片。原卷文件的原始印刷分值按原文件打印。 |
| 资源包和备份 | `db/pack_format.rs::validate_manifest` 校验包 v1 及内容 v1，另逐题校验。 `db/backup.rs::validate_manifest` 与 `db/migrations.rs::verify_snapshot_schema` 校验备份 v1 与 Schema 9、资源和数据库结构。 | 保持这些持久化边界。另见兼容矩阵、精确迁移设计及实际测试结果。 |

基线覆盖已有 Rust 内容契约、固定组卷、图片完整性、包、备份及恢复测试，已有 TS 模型和原生双 PDF 回归。新测试补上非法字符串、空值、明确零分、快照确认字段和单题身份绑定，原生脚本复验 IPC、React 输入、PDF 成对发布、历史 PDF 路径保全。
