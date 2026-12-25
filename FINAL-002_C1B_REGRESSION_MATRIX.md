# C.1-B Windows 专项矩阵

[客户端日志](final002c1b-evidence/client.txt) · [预览截图](final002c1b-evidence/preview.png) · [固定投影](final002c1b-evidence/book.json) · [成品索引](FINAL-002_C1B_PDF_VERIFICATION.md) · [Rust](final002c1b-evidence/build.txt)

每个文件前缀对应 -paper.pdf 和 -answers.pdf。T01–T18、T23–T25 均对真实成品执行逐项检查。输入由 tests/c1.mjs 与 c1b.mjs 驱动，T19–T22 的否定断言见 reject、deny 和 check_aged_ticket。PASS 仅表示该行所列范围。自动确认不具有人工审核效力。

| 编号 | 结果 | 证据位置 | 断言与观察 |
|---|---|---|---|
| T01 | PASS | full 第1题 | 单选题面含 A 至 C，参考答案 B 与五乘五解析对应 |
| T02 | PASS | full 第2题 | 多选 A、C 对应 2 和 11，解析说明排除 9 |
| T03 | PASS | full 第3题 | 两处空位完整，①3、②2 对应商与余数 |
| T04 | PASS | original 第1题 | 总分 3，原卷小问 1.25 和 1.75，核对计算步骤 |
| T05 | PASS | single、original 第2题、unknown 快照 | 单题总分未知、0.25 和未知，确证 0 显示 0 分，未知总分正式组卷拒绝 |
| T06 | PASS | full 第4题、mixed 第3题 | 公式 f(x)=2x+3，两问分别给出 11、x = −1 与推导 |
| T07 | PASS | full 第6至8题、long 第1题 | 中文及英文原文完整，42 天记录首尾跨页且顺序一致 |
| T08 | PASS | full 第10题 | 七个候选句完整，①A 至⑤E 和衔接解释保留 |
| T09 | PASS | full 第11至12题 | 电路及化学装置像素匹配，电压电流表与两问、Ω 和化学式可见 |
| T10 | PASS | full 第15题 | 北向、5 km 比例尺、140 和 95 表格及 10 km、45 mm 对应 |
| T11 | PASS | full 第14题 | 春秋两则材料保留，采购与完工两问分别对应证据 |
| T12 | PASS | full 第16题 | 居民参与参考方案及可操作性、覆盖、反馈评价要点在答案卷 |
| T13 | PASS | full 第17题、long 第2题 | 18 L、无进水和 2 L/min 持续 4 min 真正跨页，题面中正常的“答案”保留，解答 10 L |
| T14 | PASS | legal 第1至6题 | 多组 A/B 均保留，重复标签提示人工核对后可导出，独立两问答案 A 与 B |
| T15 | PASS | legal 第7至12题 | 续行、行内及独立公式、四幅图片顺序与原图相符，空解析明确标注 |
| T16 | PASS | mixed 全卷 | v1 圆、v2 表、v3 两题。4×4.55=18.2，2.01 和 2.54 单独计分，下一题未单独赋分 |
| T17 | PASS | public 双卷 | Rust 先保存再追加公共修订，客户端读到新面积题，导出仍为旧直径题，答案直径为六 |
| T18 | PASS | full 双卷 | 个人改成立方后旧票据拒绝，重新预览快照相同，固定卷仍输出平方及 B |
| T19 | PASS | 客户端 IPC | 对已核实的合成文件破坏字节、改名、替换原卷，三次实际导出全拒，目录不增，最后复原摘要 |
| T20 | PASS | 客户端 IPC 与 Rust | 缺失、重放、错误操作与版本变化被拒。1800 秒边界及老化 1801 秒后 verify_output_context 拒绝在 Rust 验证 |
| T21 | PASS | 客户端 UI 与 IPC | 练习卷答案预览取消无输出，伪旧身份拒绝，超宽公式阻断就绪 |
| T22 | PASS | 客户端 IPC | 题面可打印，仅答案 600 位公式超宽，第二窗口报错，目录清单不变，之后正常发布。未注入随机路径碰撞 |
| T23 | PASS | single 两份 | 分别取得单题题卷与答案快照，实际导出 C05，两问分值和缺项匹配 |
| T24 | PASS | restart 与 full | 关闭重开客户端，新凭据导出同一组卷，12 页逐页 PNG 摘要及文本一致 |
| T25 | PASS | legacy 与 mixed | 旧版整数自定义 7+7 与精确自定义 18.2 均取得同批两文件，分别核验无泄露 |
