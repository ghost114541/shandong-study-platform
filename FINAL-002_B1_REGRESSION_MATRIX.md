# B.1 白名单及回归矩阵

执行前核对 build.rs、测试入口、迁移、打包和备份调用。仅准下列命令，测试从 poc-001b/src-tauri 运行。编译阶段还使用 cargo test --lib --offline --no-run，仅构建。前端在 poc-001b 执行 node node_modules/typescript/bin/tsc --noEmit。

```text
cargo check --offline
cargo test --lib --offline db::lesson_tests::preservation -- --exact --nocapture
cargo test --lib --offline db::lesson_tests::workflow -- --exact --nocapture
```

P 为 preservation，仅解包指定哈希的 A 轮合成备份到 tempfile，读取三个原始合成包，用 python -I 和 runpy 调用 dev009-fixtures.py 的 make(small)，不执行 generate 或 --all。只在临时库内安装、备份、恢复和注入失败。W 为 workflow，全部新建临时库，图片为内存生成 PNG，缺失和错哈希仅用自建文件。另用三条直接构造的无草稿公共修订做单一保留关系夹具。未运行其他测试，特别排除 dev010_t28、dev005_t05、library_root 权限测试、Junction、账户、系统配置、安装器、应用启动和历史脚本。每次 --exact 仅 1 个入口，80 filtered out。

|项|证据和预期|结果|
|---|---|---|
|1–4 P|新建 11 对照、10 候选升级、全表键与行和全部图片/PDF 逐文件比较|PASS|
|5–7 P|合成 DDL 中途缺表错误后原结构与记录完整，重复升级、未来版本 12 拒绝|PASS|
|8–10 W|无头隐藏，保存、修改和删除保护，指定修订回读|PASS|
|11–12 W|公共首版派生个人，再追加两次公共版，默认个人，显式切换|PASS|
|13–15 W|倒退头、换来源、硬删除、封存后追加链接拒绝|PASS|
|16–17 W|错属、跨科、null、零、负数、超安全整数、缺失号拒绝|PASS|
|18–20 W|实际隐藏文件、等长损坏、未注册图及多余声明拒绝|PASS|
|21–23 W|两会话竞争，落后提交保留可恢复草稿，乱序及关闭后写拒绝|PASS|
|24–25 W|人工过期、错前驱、日期倒退、争议、自动分列和新版本无审核|PASS|
|26 W|重复恢复、改历史、倒置时间、知识点与讲解分别恢复|PASS|
|27–28 W|历史、当前、活动稿、关闭稿、回收图片全部读回，11 备份第二目录重开|PASS|
|29 P|10 备份原版校验、独立恢复及后续候选验证|PASS|
|30–31 P|新 11 安装 v1，v2 安装并连续更新两次，四条登记|PASS|
|32 P|候选逐条读取 v1/v2 旧内容和 v3 精确修订并核 ID|PASS|

32 个场景按两个集成式 Rust 用例分组。冲突是同一连接交错会话，故障是 SQL 注入的测试失败路径，未做真实断电、磁盘耗尽或多进程争用。客户端整体验收 NOT TESTED。
