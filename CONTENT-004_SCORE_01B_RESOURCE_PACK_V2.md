# 精确公共资源包 v2

## 协议和版本

精确公共资源包采用 UTF-8 的 `.studyzip` ZIP 容器。`manifest.json` 声明 `protocol_version=2`、`db_schema=10`、`content_version=3`、最低软件版本和每个成员的路径、角色、大小、SHA-256。知识点、试题、原卷记录分别在 `data/knowledge.jsonl`、`data/questions.jsonl`、`data/papers.jsonl`。许可声明位于 `LICENSES/rights-and-attribution.json`。旧客户端按原协议规则拒绝新包。新版仍可安装符合原定义的 [协议 v1](DEV-009_PACK_FORMAT.md)。

`pack_id` 标识发布者维护的同一资源序列。`pack_version` 使用稳定 SemVer。`exact.upgrades_from` 在更新时须等于目标库已安装版本。完整包可安装到尚无此包的新库。同版本的相同清单及成员可重复验证。已安装的 v2 公共包拒绝回退到 v1，也拒绝公共修订键改绑内容或指回旧公共修订。

试题记录的 `id` 为公共试题身份，`revision` 为该题的公共修订键。内容或来源变化要登记新修订键。同一公共修订重复安装时沿用原固定修订。新公共修订采用自己的审核状态。安装保留个人修订、已有固定组卷及本地区域更正。

## 分值和来源

每分 100 个整数单位。每条试题的 `content.revision` 是完整 v3 内容，保留整题、小问、派生标志和未映射的计分明细。`known_zero` 表示经原卷证据核对的 0 分，`unknown` 表示待核。未映射计分明细不参与小问合计。`exact.historical_policy=excluded` 排除历史待核值、占位认定记录及私人历史。答案、解析和审核状态各有独立的证据边界。

原卷文件以公共试卷身份和 PDF SHA-256 标识。在包内计分证据及来源快照中，`paper_file_id` 使用 PDF SHA-256。安装时映射到本地登记的 PDF 版本 ID。快照同时保留原卷身份、SHA-256、从 1 起算的证据页码、公共题号、区域顺序和归一化矩形。区域页索引从 0 起算，区域顺序按原卷对应记录从 0 起算。安装前根据包内原卷和对应试题区域独立复算快照，安装后按不可变修订读取快照。PDF 和图片声明包含文件身份、角色、版本关联、大小及哈希，导出及安装验证真实文件字节。

## 应用入口

在 Schema 10 的资源管理中，使用「生成精确公共资源包」选择一份显式发布 JSON，再选择新的 `.studyzip` 输出路径。发布 JSON 使用 `pack_id`、`version`、`upgrades_from`、`display_name`、`source`、`rights`、`knowledge`、`questions`、`papers` 字段。试题的 `content` 包含 `revision` 和 `source_snapshot`。试题引用的内容寻址图片和原卷 PDF 须先登记在库中。发布者须确认再分发权利。应用按清单中的明确引用获取资源。带图片、富文本、表格和原卷快照的原创示例由 [Windows 测试](poc-001b/tests/windows-exact-pack.mjs) 经同一应用接口生成。

在已安装资源包列表选择「重新导出公共版本」，应用读取该公共版本登记的原始清单和记录，再校验资源。授权交换对象为知识点、公共试题、原卷来源和文件。草稿、收藏、个人修订、人工审核记录及固定组卷均在交换范围之外。

通过 Windows 实际安装、完整校验的 [原创合成包](poc-001b/output/score-01b-remaining/exact-public-synthetic.studyzip) 随本轮证据提供。

## 安装和备份

应用先验证 ZIP 路径和成员大小、完整性、内容版本、引用及来源。现有暂存日志处理进程中断。资源发布与公共修订、版本、附件及安装登记同属一次安装事务。提交前失败由恢复程序核对事务状态后清理暂存和未登记文件。原始公共发布记录随安装版本写入既有 `pack_version.manifest_json`，以便保留可精确复验的成员。Schema 10 的表结构、迁移 SQL 和校验记录沿用。精确组卷快照维持 v2，备份容器维持 v1。

v2 单包解包数据上限为 240 MiB，同时适用原有 ZIP 路径、成员及文件大小限制。输出先在目标目录暂存，经完整验证后发布。
