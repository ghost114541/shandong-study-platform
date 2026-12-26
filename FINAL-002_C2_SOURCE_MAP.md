# FINAL-002-C.2 源码与证据定位

相对 poc-001b。db 指 src-tauri/src/db。沿用 [C.0 样本](FINAL-002_C0_SAMPLE_MATRIX.md)、[A.1 风险分类](FINAL-002_C1A1_REGRESSION_MATRIX.md)、[B 打印路径](FINAL-002_C1B_SOURCE_MAP.md)、[C 包与恢复](FINAL-002_C1C_SOURCE_MAP.md)、[C.1 检索](FINAL-002_C1C1_SOURCE_MAP.md)。旧矩阵只用于定义输入和预期。

|场景|生产路径与判据|本轮驱动|
|---|---|---|
|01–10|src/exact-workspace.tsx，db/context.rs 的 inspect_context 路径和 db/content.rs。结构错误、差异风险及人工项分列|tests/c1-model.mjs、c1.mjs、c1a1.mjs，检查完整内容和差异|
|11–18|db/context.rs 的 verify 与 ticket_expired，db/attachments.rs、score_sources.rs、lessons.rs。按操作、引用和当前依赖重验|c1.mjs、c1b.mjs、c1c.mjs 和 c1c1.mjs 错图声明|
|19–24|db/search.rs 先取当前可见修订，题面优先旧 revision_search_text，未命中且含 latex 时再查富文本。全文旧投影未命中时调用 question_match，答案、解析直接走对应字段。db/content.rs 遍历富文本，样式连续、换行分隔。两条路径存在差异可能，未以源码推断集合相等|c1c1.mjs 做期望值、排序、回放、迟到响应。c2.mjs 的 union 收全分页，c2-check.py 从原始命中复算|
|25–26|src/search-workspace.tsx、search-preview.tsx、main.tsx、exact-workspace.tsx、lesson-content.tsx。侧栏展开答案，当前修订阅读显示解析，固定例题内嵌当前版|c1c.mjs 与 b2.mjs 的真实 WebView 控件、截图及收藏 IPC|
|27–34|db 下组卷投影，src-tauri/src/composition_export.rs 先校验快照和凭据，再渲染两文件，检查 destination.exists 后同卷改名。pdf/windows.rs 调用 WebView2|c1b.mjs、c1c.mjs、c2.mjs 的 conflict、c1b-check.py 和 c2-check.py|
|35–40|db/pack_resources.rs、protection.rs、src-tauri/src/protection_ipc.rs。安装、预检、备份、排队恢复与重新启动|c1c.mjs、c1c-check.py、b2.mjs 的 restore、inventory。只读外部连接独立验证|

修改仅限测试及交付文件。旧驱动通过 --c2 启用附加分支。没有生产修复或前后补丁对照。冲突注入只对本次隔离根新产生的批次建立空目标，验证拒绝且为空后移除该空目录。
