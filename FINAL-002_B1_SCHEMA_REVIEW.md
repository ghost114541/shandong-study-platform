# FINAL-002-B.1 · 六项修订复核

B 网页审查 CONDITIONAL PASS。原草案留档，数据库实际定义见 [0011_lessons.sql](poc-001b/src-tauri/migrations/0011_lessons.sql)，12 张 STRICT 表、28 个触发器。下面说明数据库和服务各自保障的范围。

|项|实现与限制|
|---|---|
|R01 身份|lesson 主键和 node、namespace、source_key 写后固定，禁止删除，position 单独更新。id 与 source_key 相等，1–96 个 ASCII 字母、数字、点、下划线或连字符，非路径。namespace 只允许 local 和 builtin，由 Rust 根据写权限与目标生成。普通 IPC 只建本地个人篇，公共新篇及追加仅限 crate 内明确受信调用，不能由请求自称发布者。尚无外部发布者认证或公共分发入口。新建同事务写 active 草稿，无头篇不进入列表。|
|R02 会话|lesson_draft 保存 token、lesson、scope、base、expected_head、seq、state、正文与图片声明。start 以 1 开始，save 必须严格增加。base 同篇，expected 同篇同 scope，均与会话绑定不可改。recover 重验正文、基线、图片和头差异。冲突标记 conflict，commit 返回 Conflict，原草稿仍在。允许从历史修订创建新会话，须同时传实际目标头。|
|R03 封存|公共首版 base 为空，后续只接公共当前头。个人初建可从已封存公共版派生，空本地篇可无基线。后续显式指定同篇历史或当前基线。BEGIN IMMEDIATE 内检查头、草稿序号、内容及依赖，插 revision 和 image/example/link，再按数量及每个键逐项反查，插 seal、复读、推进 head、首次个人选择 user、关稿，同事务提交。头的复合外键及 seal 外键、禁止删除和倒退触发器保护指针。choice 只改变展示。修订及关系不可改删，关系封存后不可追加。完整性检查复算正文摘要、序号、头、封存和依赖。|
|R04 回收|lesson_trash 用 operation 保留历史，同篇仅一条活动记录。只允许从未恢复改为有效且不早于回收的恢复时间，禁止重置、删除或重复恢复。恢复事务重新检查节点、当前依赖和结构。知识点仍走独立 trash_item，节点恢复不改变篇墓碑。|
|R05 草稿与审核|关闭不可逆，迟到写、乱序写或更改会话身份均拒绝。关闭草稿图片保留。显式 close 需要已有头，避免无头主体失去唯一草稿。lesson_review 只指封存版本，人工和自动各自要求最新前驱，同类日期不倒退，不接受未来审核或非法有效期。read 返回全链和每类最新 effective，过期通过显示 expired，争议保持到同类新记录，不回退或跨版本继承。审核人及依据由调用方提供，无独立真人身份认证。|
|R06 兼容|EXACT_SCHEMA=10 保持精确能力起点，CURRENT_SCHEMA=11 为可识别上限。默认旧库打开继续按既有策略，9→10 仍限原流程，10→11 仅显式独立候选。备份快照识别 1–11，本轮实测 10/11。pack_format.rs 和 exact_pack.rs 的协议 2 仍声明 10，协议 1 不变。9→10 切换日志的固定版本仍归原流程。|

## 正文契约

仅 format=1，title、blocks、images 必填。images 为无重复附件 ID，使用仓库 sha256- 键。区块使用唯一 key、可选 heading。rich 使用 doc 和可选 role，inline 使用 stem/answer/analysis，example 使用 question 和 pinned，link 使用 target。正文经原富文档节点校验后只接受 attachment: 图片。普通文字只作为文本节点，不执行 HTML。题号在同学科内验证归属，pinned 为 1 至 2^53−1 的整数；实时读写检查可见性与可解码性，归档扫描允许软删除对象仍保留原外键。内嵌和引用均不写题表。

每次请求序列化上限 1,100,000 字节，正文 1 MiB，标题与区块标题各 512 字节，单串 32 KiB，深度 20、128 个区块、32 张不同图片。为编辑会话保留元数据余量，容纳嵌套表格并限制单次递归和文件核验成本。沿用单图 5 MiB、单文档 16 张表且表格合计 512 KiB。属于工程初值，未测极限吞吐。

与 B 草案的差异包括显式图片声明、摘要覆盖重建后的格式/标题/有序块/图片 ID，依赖关系及字节数另行比对。来源用 scope、权利为 personal-only，公共内部序号用作版本键。不是外部分发签名。
