# DEC-D1-06 后的读写边界

|入口|v3 处理|证据|
|---|---|---|
|首次创建|顶层 version=3，Building 即对旧读者不可用。|[历史源码重建](final002d1b1-evidence/continued/readers.txt)|
|普通备份|create_backup 只更新库内登记及归档。根记录不降级。|[恢复和回退](final002d1b1-evidence/continued/ui6.txt)|
|预览恢复、复制及布局修复共用的 stage|create_stage → Staging → Verified → queue_switch。预览丢弃可 Verified → Complete，失败记录 Failed。|[Rust 正向链](final002d1b1-evidence/continued/r5-compatibility.txt)。布局修复和取消未单独做 GUI 验收。|
|回退|prepare_rollback 使用 previous，Pending 绑定既有身份，Switched 交换活动和上次身份。|真实客户端及 Rust|
|已有 9→10|保留旧升级绑定、归档和双库复核。v3 外层和内部版本均保持 3。旧 1/2 配置仍走原版本策略。|Rust 先恢复 9，再通过原方法升 10，回退 9。未实现 10→11。|
|重启及失败|Pending → Switched → Complete。Precheck、Staging、Verified 中断转 Failed，只有日志写入可确认时才允许安全返回已验证的原库。|[错误注入](final002d1b1-evidence/continued/r5-boundaries.txt)、[拒绝替换](final002d1b1-evidence/continued/r5-dev0101_control_write_failure_preserves_committed_root.txt)|

D1B1-R01 P1 已按批准边界实施。Building 前仅有锁不构成创建资格。历史源码重建进程 36688 在空窗创建 9，新启动代码重读后主文件 SHA-256 ac9832f8a2eb7a5421fb6e5b2069d81fc4762bc95f2732517cf3f1e05ddc81ef 不变。

D1B1-R02 P1 开发侧验证通过，待独立复核。v3 各代保留初始化身份、操作号、摘要。普通切换保留 previous、retained 和 managed 路径。v3 要求应用写出的规范编码，手工排版也会被拒绝。旧稳定态 1/2 用原解析路径。

D1B1-R03 P2 转 FINAL-005。新版识别残留凭据并停写。历史客户端面对外部删除日志、直接 SQLite 访问、同时伪造多份凭据及不遵守锁的外部程序不具备绝对隔离保证。原始历史二进制 BLOCKED。无 G05 或正式库验收结论。

---

## 预检历史 · 846613a 留存原文，状态由上文更新

# v3 与旧读者的冲突

**可达路径推导，非历史二进制实测。** 假定新程序已独占创建独立 Building 意图后退出，未写 root.json，目标为空。此时旧客户端成功取得锁，读不到 root.json，合成 v1 Complete，检查正常的空目标路径，创建 9。若移动已完成但根尚未登记，旧程序可直接验证并打开 11，启动维护或业务写入可能改变 Ready 摘要。两者都违背 DEC-D1-02。独立凭据即使完全正确也不参与旧读者的判断。

## 普通操作边界

原 v1/v2 绝对路径稳定态有读取入口，未验证回归。备份本身并不替旧程序建立首启拒绝标志。恢复、复制和回退共用 Journal 变更与切换，现有序列化无法保证新回执完整保留。尤其恢复到旧版本再走原 9→10 登记时，显式 version=2 会丢失拒绝旧读者的约束。finalize 失败后仍可能返回可用连接。需裁定 v3 包装下普通操作的写入、回执保留与失败冻结范围，不能改写成 v2 或隐藏入口。未实施新升级登记。

建议将 v3 首条记录置于旧读者必查的 root.json。若坚持首次只能写 Complete，可另审独立的新配置命名空间和启动路由，旧版永远解析到原路径。两者都要核对旧程序在意图前、记录缺失及普通恢复后的行为。
