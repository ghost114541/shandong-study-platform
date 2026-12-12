# G05-POC-01 复核索引

## 输入与依据

- 冻结仓库 ghost114541/shandong-study-platform。原分支 content/content-004-score-safety 与本任务起点均为 `2f568a4a08d332f071129cf4072cbda56467208a`。main 和远程 HEAD 为 `ccda8e1fba1120f78959f030fdad490fd31ffff3`，content/content-004-scale-library 为 `41bae30278733255e91741e2da20961880c4e16f`。任务分支 content/g05-poc-01-controlled-isolation 创建前本地、远程均不存在。独立 worktree 初始干净，原工作区仅七个获准保留的未跟踪缓存。
- 用户提供的 G05-DECISION-01.txt，SHA-256 `b492bca7733e4de6a633408e26f1a7089fda6c49e20a9103b9f50ea495d83be8`。全文件 UTF-8 读取，[分章核对](g05/sections.txt) 使用 LF 和一级标题拆分，包含导言与 24 章。[第十四章](g05/original.md) 保留设计时态，批准范围以 [DEC-042](G05_CONTROLLED_ISOLATION_DECISION.md) 为准。
- [原始门禁](CONTENT-004_SCORE_01B_GO_LIVE_GATE.md) · [决策登记](docs/08-decisions.md) · [原产品矩阵](CONTENT-004_SCORE_01B_COMPATIBILITY_MATRIX.md)。

## 证据读取顺序

[操作计划](g05/PLAN.md) · [预检脚本](g05/pre.ps1) · [预检结果](g05/pre.json) · [首轮](g05/attempt1.txt) · [B](g05/B/events.txt) · [C](g05/C/events.txt) · [D 轮](g05/D/events.txt) · [E 轮](g05/E/events.txt) · [F 轮](g05/events.txt) · [F 轮日常令牌](g05/D.txt)。B/C/D/E 各自目录保存对应脚本。F 轮 [控制脚本](g05/run.ps1)、[管理脚本](g05/admin.ps1)、[原创探针](g05/Probe.cs)、[样本生成](g05/seed.py)、[业务](g05/business.mjs)、[取消打印](g05/cancel.ps1)。

每个 first/second 后紧跟角色和操作。5 表示拒绝访问，2 表示未找到文件，不计为拒绝。delete 为打开 DELETE 权限，remove 为实际删除调用，write 为写访问打开，create 为同目录新建。shortcut 解析 .lnk 后对目标执行直接启动。initial/granted/end/rollback 依次列出相对路径、NTFS 文件 ID、内容 SHA-256、脱敏安全描述符。ROLE_N 表示该轮 N，LOCAL 为本机 SID 脱敏值。角色映射不跨轮复用。APP 记录真实客户端，ART 记录合成应用文件。宿主仅提交计数与集合摘要。

## 构建绑定

[构建](g05/build.ps1) 使用冻结 poc-001 和 poc-001b 的 git archive，G05_SDK 指向已有 SDK 缓存，VS 18 x64，Windows SDK 10.0.26100.0，npm ci、锁定 Cargo 依赖、release opt-level 0。首次缺少共享样例和资源，随后补齐 VS 及 SDK 进程变量。只在副本替换 Tauri 标识、二进制名和 preview_lifecycle 的标识与互斥量。未更改业务、SQL 或迁移协议。未启用测试功能开关。[打包](g05/bundle.ps1) 为独立当前用户 NSIS，替换发布者、目录、临时文件与互斥量，跳过 WebView2 安装。两个安装器版本不同，内含同一冻结客户端，不能证明跨源码版本升级。

| 对象 | SHA-256 |
|---|---|
| g05-synthetic.exe，35,557,376 字节，打包前 | B883487D0CCD42A8FF24A7D722879F20216987A0C50C4AFE98CD60A12ED14A29 |
| G05Synthetic 0.2.1 安装器 | BAF52FEF3828666EFAC01648B2AD0228D5E915E26B8F12146A88981790D92318 |
| G05Synthetic 0.2.2 安装器 | FC486638EA30B1E14A2288AFDB528058D5DD941920BE57D1AA22AD2D75AFABF5 |

.NET Framework x64 csc 编译每轮 Probe.cs，实际 EXE 摘要由对应脚本硬校验。业务助手取自冻结 [Windows 测试](poc-001b/tests)，包括 dev009-fixtures.py 生成的 small.studyzip、windows-exact-revision.mjs 的原创 PDF 生成器、windows-exact-pack.mjs 合成题型和 windows-pdf-dialog.ps1。只在 N 的合成 WebView2 使用临时回环调试端口。端口开放期间同机其他进程可能接入，结果不覆盖对抗性程序。

[SHA-256 清单](g05/SHA256SUMS) 按 Git blob 内容计算，排除自身。干净 LF 检出后运行 `python g05/verify.py` 只读复核。管理脚本为实测留档，重放涉及真实账户及权限，不属于只读复核。

[首次宿主复核](g05/post.ps1) · [完整注册表路径复核](g05/final-host.ps1) · [启动项差异归类](g05/delta.ps1)。同名 JSON 保存脱敏输出。Git 证据统一换行，去除行尾空白，原设计保留原始文字。B 至 E 子目录为历史执行快照，脚本相对路径按执行时所在的 g05 根目录解析。
