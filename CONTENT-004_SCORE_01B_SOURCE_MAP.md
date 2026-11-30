# SCORE-01B 源码及测试版本

测试及 Windows Release 模式构建源码 `91d47dc36068cb956e6d05f7c1f95e8f33e9d9d4`。基线 `d37202aff786fd6fb4d5d8229697894a92956dd9`。公开工具与验收脚本按照同一提交登记。

| 路径 | Git blob | 用途 |
| --- | --- | --- |
| `poc-001b/scripts/content002_trace_audit.py` | `ac51d50e08f64ee2572a47145622cc93a4598f3f` | 模型、合成测试或只读审计 |
| `poc-001b/scripts/content003_native.mjs` | `b042cf839271946ccb52f7b39d62170834c49ded` | 已登记，本轮原生脚本未执行 |
| `poc-001b/scripts/content003_trace.py` | `918de66608bb6b607165165b50aaac46a8fb13bb` | 模型、合成测试或只读审计 |
| `poc-001b/scripts/content004_export_evidence.py` | `61c11254ea6e953aab59fa75648214fc9d326a73` | 已登记，本轮原生脚本未执行 |
| `poc-001b/scripts/content004_stable_snapshot.py` | `4184c0446b5da548afb7381bf7bb880a42f9f608` | 模型、合成测试或只读审计 |
| `poc-001b/src-tauri/migrations/0010_exact_scores.sql` | `d40b12ca9d9ba70b7f9708234b4a019df3d53942` | 模型、合成测试或只读审计 |
| `poc-001b/src-tauri/src/db/content.rs` | `dc6c0c75a3af5d917a48008bf37c4d770743b7b2` | 模型、合成测试或只读审计 |
| `poc-001b/src-tauri/src/db/exact_score.rs` | `1d7bbf04ae9d95f608b85d35e9e3ed891970c028` | 模型、合成测试或只读审计 |
| `poc-001b/src-tauri/src/db/migrations.rs` | `1365589a9f276900123d43dd5c6c0a4ea5c371bc` | 模型、合成测试或只读审计 |
| `poc-001b/src-tauri/src/db/mod.rs` | `93f187f8b22850ebff965e7f22be433d0e7bca08` | 模型、合成测试或只读审计 |
| `poc-001b/src/model.ts` | `f0b360d8d6cd8bb557f52f14d0989e6147424a37` | 模型、合成测试或只读审计 |
| `poc-001b/src/score-units.ts` | `986140b26a97c91e7314d065333b2eb8750d0b32` | 模型、合成测试或只读审计 |
| `poc-001b/tests/exact-score.test.ts` | `7d674e869ab9a894887f5c2f79f567fb90ef5163` | 模型、合成测试或只读审计 |
| `poc-001b/tests/macos-app-check.py` | `d5002b0243432777f7ae98030ff61da3ee36e940` | 已登记，本轮原生脚本未执行 |
| `poc-001b/tests/test_content004_score_snapshot.py` | `db4bd3bd98ba3c9e242ac7deb686b5ad16357d3e` | 模型、合成测试或只读审计 |
| `poc-001b/tests/windows-knowledge.mjs` | `2648a485174098a02dd158ba6150005ef5191fc7` | 已登记，本轮原生脚本未执行 |

新编译的 `shandong-poc-001b.exe` 长度 18,764,800 字节，SHA-256 为 `0f7cacc3b8b7a61925cccb3e716c3c017f080d7cb4049ff773e586159e7e2862`。该构建用于编译验证。生产计分、原生启动及 Schema 10 应用验收待测。构建目录中保留的 01A 文件另行校验，SHA-256 为 `c25cb478126e28427744e121f2d1952f7f6687fd320484b19bd1d21d0a35b60b`。本轮未运行私人迁移与勘误工具。
