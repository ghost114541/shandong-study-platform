# FINAL-002-C.1-A 源码与信任边界

相对目录为 poc-001b。构建提交 0f10cc3d784eea38f5b6e93c660f9e39355f7271。下列为静态路径，运行证据另见[矩阵](FINAL-002_C1A_REGRESSION_MATRIX.md)。

|职责|入口与实际约束|
|---|---|
|只读检查|[context.rs](poc-001b/src-tauri/src/db/context.rs) 的 text、labels、scope、inspect 按整题和 part.id 分域。输出 errors、risks、manual、notes。regex 已在原锁文件，现为直接依赖。没有样本 ID 或标准答案字典。|
|录入与对照|[context-check.tsx](poc-001b/src/context-check.tsx) 的 appendTemplate 只追加普通段落。ContextCheck 防止旧异步结果覆盖新内容，编辑检查延时 300 ms。Full 复用 Content 和附件声明。sqlite-workspace.tsx、exact-workspace.tsx 刷新编辑器，沿用原草稿、修订、Tiptap 与审核流程。|
|阅读|search-preview.tsx、favorites-workspace.tsx、lesson-content.tsx、两版编辑器与组卷工作区调用 ContextCheck。固定修订读取失败单列警示，未核实不阻断阅读。只在主动展开时显示编辑对照。|
|一次核对|[composition_ipc.rs](poc-001b/src-tauri/src/composition_ipc.rs) 和 main.rs 注册 inspect_context、context_snapshot。读请求不生成票据。带 action 的快照在资源库对象 AttachmentStore 的内存锁保存单个随机凭据、摘要和时间。后一次覆盖前一次，重启清空，最长 30 分钟。confirmContext 展示完整固定内容、风险和基线，逐题勾选并填写依据定位。取消不调用正式写入。|
|后端复核|context.rs 的 read_fixed 对每个修订读取题目、当前头、原始 JSON、基线。v1/v2 走 RevisionContent，v3 走 score_sources::read_exact_revision 检查历史分值、原卷身份和文件。逐一比对 revision_attachment 数量及绑定，attachments::verify_declaration 校验登记、字节和哈希。verify 取走票据，重读并检查确定性错误及操作、有序题目、修订、当前头、内容、基线、附件的摘要。|
|讲解|[lessons.rs](poc-001b/src-tauri/src/db/lessons.rs) 的 Commit 在立即事务中检查草稿版本、权限、所属题目、学科、可见性、依赖和文件。带固定例题时校验 lesson/草稿令牌/序号。lessons.tsx 先刷新草稿。原生受信种子入口不暴露给 IPC。内联例题继续使用讲解正文校验。|
|组卷|composition-api.ts、use-composition.ts、exact-composition.tsx 分别处理 legacy、exact 和双卷导出。正式 IPC 调用 paper_composition::checked_paper 和 exact_composition::checked_exact_paper，在写事务中先复核，再按原流程固定修订、分值和来源。原生历史构造方法仍供旧夹具等调用，不能把这些内部方法当作有确认保护的 IPC。|
|导出|[composition_export.rs](poc-001b/src-tauri/src/composition_export.rs) 在数据库互斥锁内沿用 prepare_single_print / prepare_composition_print 的预览身份、固定来源及计分约束。对实际准备好的 entries 调用 paper_print::verify_output_context，在独立读事务复核 single/身份 或 pair/卷 ID/身份，成功才进入输出。未更改打印投影、原卷打印和演示路径。|

**信任边界**　确认绑定的是本次操作所选题与内容。组卷标题和排版继续由组卷逻辑处理。依据描述只检查非空长度，不落库。程序不验证文字是否真实、用户是否实际看过底稿，持有 IPC 调用能力的代码可以模拟勾选和提交描述。凭据不构成人工审核、电子签名或长期证据。若需跨会话证明或自动校验外部原卷内容，需另行审批。
