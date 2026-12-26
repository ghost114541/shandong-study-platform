# FINAL-002-D.1-A · Schema 11 初始化与安全升级设计审计

**开发侧设计审计完成，待网页端独立验收。FINAL-002 整体 PARTIAL，D-R01 为开放的 P1 核心功能退出门禁。** 本次没有生产修复或客户端通过结论。

## 基线与决定

ghost114541/shandong-study-platform，final/final-002-core-functions。开始时目标 worktree 干净，本地 HEAD、上游和远端均为 020c2cb2e2b533effc77dba1aea5a40c8bf857c3。四个冻结分支本地与远端一致。

|冻结分支|提交|
|---|---|
|main|ccda8e1fba1120f78959f030fdad490fd31ffff3|
|content/content-004-score-safety|2f568a4a08d332f071129cf4072cbda56467208a|
|content/content-005-prep-a|f460727661f5b21cb6c298ee716d73ede58f9ebd|
|content/g05-poc-01-controlled-isolation|e7bb4226172a09ca5684df32256fc665d1594947|

依据用户转交的网页端决定，FINAL-002-D 审计任务 CONDITIONAL PASS，有条件关闭。适用范围仅已有 11 的 Windows 隔离合成库日常学习主链。网页端审查含远端和冻结分支、九份文档、测试代码、十组辅助库、16 份 PDF 共 54 页次、八对恢复比较、五组客户端日志、46 个快照、构建与精确 Rust 白名单以及 D-R01 生产路径。以上为验收记录，本轮未重跑。

D-R01 从历史 008 计划提前至 D.1。D-R02、D-R03 为 P2 转 FINAL-003 待实际复核。FINAL-002-C、A4、F001-R05 原决定不变，P01–P08 全部保留，未经用户批准不得取消或修改原需求。详见[状态](PROJECT_STATUS.md)与[缺口](FINAL-001_GAP_REGISTER.md)。

## 设计判断

- [生产调用链](FINAL-002_D1A_SOURCE_AUDIT.md)确认首次无日志启动可创建 9，普通 UI 仅连 9→10。11 构造及候选准备已有库层路径。登记版本、归档命名和跨库业务摘要三处阻断直接复用。即使 12 张新表为空，原业务摘要仍不同。
- [初始化](FINAL-002_D1A_INITIALIZATION_DESIGN.md)建议只对可证明的新配置使用同卷暂存、一次事务建 11、无覆盖发布。无法打开、空文件、残件和登记缺库分开处理。
- [升级](FINAL-002_D1A_UPGRADE_DESIGN.md)建议两次独立确认、备份、准备、登记和重启。升级控制日志 v3 是待批方案，不改变 SQLite Schema 或资源包格式。[失败与回退](FINAL-002_D1A_FAILURE_RECOVERY.md)区分指针提交前后和未知状态。
- [保全](FINAL-002_D1A_DATA_PRESERVATION.md)分开核源、归档、候选及启动维护。源验证成功与副本内未发布行可同时成立。旧记录不豁免。
- [实施范围及五项审批](FINAL-002_D1A_IMPLEMENTATION_PLAN.md)和[24 项计划](FINAL-002_D1A_TEST_PLAN.md)供独立裁定。尤其需验证运行时是否预建配置目录、旧日志兼容和发布原语。本次静态审计无法证明并发、断电或真实 GUI 行为。

仅交付八份设计文档和两份登记更新。历史 Rust 78/79 FAIL 不变。未修改生产、Schema、迁移或协议，未接触正式活动库，未运行 Rust 或客户端专项，未恢复 G05/PREP-A，未执行系统安全专项、安装、合并或发布。提交推送并复核后停止，未进入 D.1-B 或 FINAL-003。D-R01 仅在实际修复及隔离客户端验收后方可审议关闭。
