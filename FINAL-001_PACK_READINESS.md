# 固定客户端能否只换内容

## 兼容面

- [DEV-009 v1](DEV-009_PACK_FORMAT.md) 支持基础知识节点、旧题、原卷与授权清单。[精确公共包 v2](CONTENT-004_SCORE_01B_RESOURCE_PACK_V2.md) 要求 Schema 10、content_version 3、计分单位 1/100，完整快照与证据页。升级库和升级包是两件事。本轮固定区间从空白 Schema 10 开始。
- 生产链见 poc-001b/src/resource-packs-workspace.tsx → resource-packs-api.ts → src-tauri/src/resource_pack_ipc.rs → db/pack_format.rs、exact_pack.rs、pack_resources.rs、pack_install.rs。安装前检查版本、成员和引用；失败恢复依赖暂存与登记。v2 解包上限 240 MiB，长年扫描卷要设计分包，不能简单无限增大全量包。
- 同一 pack_id 以稳定 SemVer 和 upgrades_from 串联；试题 id 是身份，revision 是不可改绑的公共修订键，内容变化需换键。PDF 的 SHA 映射本地文件身份。不同所有者不能占用已有 ID。pack_resources.rs 的 check_knowledge 可引用同科启用标准节点，卷题位可引用包内或已登记同科公共题，不能借此引用任意个人题。exact_pack.rs 还须按包内原卷与区域复算分值来源。先装依赖和同题异 ID 仍是两类问题，附件哈希去重不能证明语义去重。
- 生成入口要求预先登记图像、PDF 并提交显式发布 JSON 和再分发权利声明。知识节点仅有标题、父级、排序、别名等，无完整讲解正文通道。协议只交换公共版本，排除私人历史、个人修订、收藏、草稿、审核与固定组卷。个人资料恢复依赖完整备份。不得为 PERSONAL_ONLY 伪造可再分发声明。OID-004 仍阻断未经许可的正式分发。

## 本轮实测

**同系列合成包链路成立，长期定版条件尚不具备。** [原生脚本](poc-001b/tests/final001.mjs)和[执行记录](poc-001b/output/final001/timeline.txt)。Windows 测试版 0.2.1，EXE SHA-256 `85727f5952ec0ec5cd07f3087ea007971bc69d2d9affa706c7506f7c17fef95f`，安装各阶段、重启及退出后复算一致。每次 check 查询 database_status=10，未比对整套 DDL 字节。使用客户端创建空库备份，再登记合成图片和四个 PDF，生成三个全量公共包，恢复空库后安装。

|包或动作|题 / 卷 / 不同文件|结果|
|---|---|---|
|空白库|0 / 0 / 0|无已装包版本|
|1.0.0|7 / 1 / 4|2024 数学，1 图、原卷/答案/解析，含表格、7.5 分、真实零分及未知|
|错误协议 3|7 / 1 / 4|选择即 unsupported_content，核对业务快照未变|
|同 ZIP 重选|7 / 1 / 4|already_installed=true，冲突为空，版本和题修订计数未变|
|1.1.0 接 1.0.0|8 / 2 / 5|新增 2025 题、卷、PDF，旧固定引用保留|
|1.2.0 接 1.1.0|8 / 2 / 5|第一题 r2 改解析，公版新 ID、来源快照一致、审核 unreviewed，个人版仍为当前|
|备份至新目录、重启|8 / 2 / 5|三版本和文件登记一致，逐个图/PDF 哈希通过，诊断问题为空|

三包 SHA-256 按顺序为

```text
c95ecfd0614bc9010c7af446e08cd540a720982a3711b603b613cf3feb1976d2
eff4cb59d3d4ac94dc9640bb5bd07d4089303d088e8081cd8a1b4bd2fd3c1890
5a4bacc6c5cc4e11068a9e8bdfc8e1e0a8405175bad8c8033e216dd2f5f71108
```

每次更新及恢复后对照两题收藏状态、重点、草稿载荷、当前个人修订、原公共修订、保存的精确组卷对象。恢复后还回读新公版。只读 SQLite 检查 integrity_check、foreign_key_check、题卷计数、包清单摘要、文件和按题及范围分组的修订数量。错误包“未写入”限这些业务观察项，不推断日志或数据库字节不变。未对所有表逐行比较。[两年份](poc-001b/output/final001/papers.png) · [版本历史](poc-001b/output/final001/packs.png)

## 固定前仍要证明

1. FINAL-004 从可追溯素材生成清单，明确仅限个人使用与可发布范围，未获授权素材不能进入公共导出。确定讲解、选项、材料、听力与证据可表达的最低兼容版本。
2. 建立跨包身份及同题多来源登记，试验同题异 ID、同 ID 改绑、同卷异版、跨包顺序颠倒、缺依赖、前序不符、跳版及降级。异常时保留原修订和本地更正。此次只对错误协议实测拒绝。
3. 用多年份分包和大图卷实测升级、容量、历史包重装和干净库全量重建，比较固定卷、个人版、自建别名、审核与原始页区。复用 [DEV-009 已知边界](DEV-009_KNOWN_ISSUES.md)和 [SCORE 冻结证据](CONTENT-004_SCORE_01B_FINAL_EVIDENCE.md)，本轮没有做掉电、磁盘耗尽或物理 Mac 验证。不能用重新导出公共包替代私人完整备份。
