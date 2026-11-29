# CONTENT-004-SCORE-01A 验收矩阵

| 编号 | 状态 | 结果 |
| --- | --- | --- |
| SCORE-A-T01 | PASS | 起点为指定 D 最终 HEAD，开始前核对远程。 |
| SCORE-A-T02 | PASS | 已追踪编辑、草稿、保存、原卷阅读、预览和原生打印。详见源码图。 |
| SCORE-A-T03 | PASS | Windows React 和直接保存 IPC 拒绝 7.5、12.5、2.5、0.5。 |
| SCORE-A-T04 | PASS | 空白、非法字符、负数、越界不写入或转换。 |
| SCORE-A-T05 | PASS | 合成组卷自定义 0 分，在题卷、答案和总分中按显式确认处理。 |
| SCORE-A-T06 | PASS | 未经确认的生成预览无计分。编辑器和快照值标注原卷待核。 |
| SCORE-A-T07 | PASS | 历史正整数只作为存储值或被显式采用的自定义整数。 |
| SCORE-A-T08 | PASS | 历史小数占位无自动计分。保持历史 0 值。 |
| SCORE-A-T09 | PASS | 合成题存储 3 分，自定义 8 分，实测两卷及原修订不变。 |
| SCORE-A-T10 | PASS | Rust 匹配两卷身份、有序固定条目、整题、小问和总分。 |
| SCORE-A-T11 | PASS | 错分、错序、替换修订、缺项及增项请求均被拒绝。 |
| SCORE-A-T12 | PASS | Windows 直接调用缺少必要分值确认数据的 IPC 被拒绝。 |
| SCORE-A-T13 | PASS | 其他组卷和新版本不能使用旧快照确认。 |
| SCORE-A-T14 | PASS | 图片警告确认 true 单独提供会被拒绝。 |
| SCORE-A-T15 | PASS | 实际历史四项 18 分卷旧请求被拒，固定修订及原双 PDF 保留。 |
| SCORE-A-T16 | PASS | 历史四项无计分双卷读取全部固定内容，图像和文字核对及页面检查通过。 |
| SCORE-A-T17 | PASS | Windows 实际 33 分和 74 分双卷，使用界面逐题确认。 |
| SCORE-A-T18 | PASS | 两卷同一顺序、固定修订、个题值和合计。 |
| SCORE-A-T19 | WINDOWS PASS / MAC BLOCKED | 单题和旧 JSON 的无计分 PDF 已生成。Windows 原卷系统打印弹窗实际打开并取消，已登记但未准备页面的请求被拒绝。未重新实测打印队列出纸，Apple Silicon 未实测。 |
| SCORE-A-T20 | PASS | 合成库输出联接点越界被拒。旧扩展盘符合法路径正常检测。 |
| SCORE-A-T21 | PASS | 缺失附件及答案渲染故障不会发布半套，旧双 PDF 字节保留，暂存残留为 0。 |
| SCORE-A-T22 | PASS | 实际隔离恢复 750 题及 765 修订，与 D 完整业务指纹一致。 |
| SCORE-A-T23 | PASS | 原 38 条引用经应用读出并与 D 保全指纹匹配。 |
| SCORE-A-T24 | PASS | 1,378 个注册资源全部匹配。 |
| SCORE-A-T25 | PASS | 实际恢复的草稿、收藏及引用试题经应用 IPC 重读。 |
| SCORE-A-T26 | PASS | 两次稳定观察、备份后、解包及 D 指纹一致。 |
| SCORE-A-T27 | PASS | 旧 D 与新 01A 备份均实际预检、确认、退出重启、切换。重开历史卷后旧请求再次拒绝。 |
| SCORE-A-T28 | DESIGN READY | 定点 0.01 分、兼容读写上限、证据状态、整题和小问。 |
| SCORE-A-T29 | DESIGN READY | 内容、库、草稿、固定快照、包与备份分别论证。 |
| SCORE-A-T30 | DESIGN READY | 幂等迁移、旧版拒绝、新增数据保全及回退。 |
| SCORE-A-T31 | DESIGN READY | 迁移测试覆盖小数、真实零、未知、溢出、数据回退及双平台输出。 |
| SCORE-A-T32 | PARTIAL | Rust 72 库和 9 应用、TypeScript 39 项、Node 16 项、Python 35 项和 Windows 专项通过。Apple Silicon 和历史附件及收藏整套环境测试请见下方。 |
| SCORE-A-T33 | PASS | 源码、Windows EXE、公开及私人辅助工具哈希已绑定。 |
| SCORE-A-T34 | PASS | 公共提交只含代码、原创合成夹具及脱敏结果。旧持久化协议与迁移文件一致。 |
| SCORE-A-T35 | PASS | 专项独立分支，main 无合并，未发 Release。 |

### 执行边界

- 已执行 `cargo test --locked`，复验内容、数据库、应用、资源包及备份。已执行 Vite Release 构建和类型检查。
- 原生重跑 EXPORT-T02/06–09 的 1、3、12 题代表夹具。EXPORT-T03–05 本轮使用 D 的 3、6、4 题固定卷复验，包含路径、图像、文本及答案分离。原 EXPORT-T01 的历史 A 缺内容问题仍保留 PARTIAL。旧 20、30、50 题性能与完整长表格套件本轮未重跑。
- 历史附件及收藏完整脚本的环境阻断保持原登记。真实隔离库草稿、收藏、资源恢复检查通过。物理 Apple Silicon 的 GUI、原生 PDF 和打印仍 BLOCKED。
- GitHub Actions 自动触发分支范围不含此专项，实际运行状态以脱敏证据和远程检查为准。

[原 EXPORT 矩阵](CONTENT-004_PDF_EXPORT_TEST_RESULTS.md) · [脱敏执行证据](poc-001b/output/content004-score-01a/)
