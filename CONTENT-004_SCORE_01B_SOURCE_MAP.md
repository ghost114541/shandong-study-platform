# SCORE-01B 源码及测试版本

## 独立复审后续做

源代码提交 `38766ac8e3f9fb00c8083064332ab0b14ec49cc8`。续做基线 `8ba6d626c91f63467088793be0951ed46e921bc3`。文档提交未修改业务源码或测试。

| 执行文件 | SHA-256 | 状态 |
| --- | --- | --- |
| Rust 库测试 EXE | `b409531554c5cf432d68dc4c133e66181c38056782e31179d5c3ac0ad0736338` | 已执行 |
| Rust 应用模块测试 EXE | `0f019ced4fcfbd767470b216f89dab9574e72d506efa8054a56aa820d796d215` | 已执行 |
| Windows Release 模式 EXE | `60b09b3e32b68975ec11d85ee765c74b85b6bf932746582700dbb77768921796` | 编译通过，未启动桌面应用 |
| Node 运行时 EXE | `d14ba95cdce1ef7dc9ad3ac74949ca5db38b27378ee30f30a23cf26f9e875a11` | 已执行 |
| Python 运行时 EXE | `42ac541168e97dedb9aabd8be335539fc41c682e414b9e8d137b164fb68683b0` | 已执行 |

| 文件 | Git blob | 本轮状态 |
| --- | --- | --- |
| `poc-001b/scripts/content003_native.mjs` | `b042cf839271946ccb52f7b39d62170834c49ded` | 未执行 |
| `poc-001b/scripts/content004_export_evidence.py` | `61c11254ea6e953aab59fa75648214fc9d326a73` | 未执行 |
| `poc-001b/src-tauri/src/db/content.rs` | `848875a6026541ef1321e4bcc1c508f8f984ef24` | 构建、测试或测试夹具 |
| `poc-001b/src-tauri/src/db/exact_score.rs` | `7d1fe1d2f5cb3fa68932e95ee4d9b444b1ee4827` | 构建、测试或测试夹具 |
| `poc-001b/src-tauri/src/db/migrations.rs` | `556c5fa8cc7e93587b4338cc7f1e39edf2efeafa` | 构建、测试或测试夹具 |
| `poc-001b/src-tauri/src/db/mod.rs` | `b73689b5987862fe70df4ba89f5ea955c7b082c0` | 构建、测试或测试夹具 |
| `poc-001b/src-tauri/src/db/paper_reader_tests.rs` | `c6b9b5ca197f3e8c0edfcc9246aa58f1111d358f` | 构建、测试或测试夹具 |
| `poc-001b/src-tauri/src/db/protection_tests.rs` | `b8765f037a913f09b01cd1af13b8cd873bd0e649` | 构建、测试或测试夹具 |
| `poc-001b/src-tauri/src/db/score_sources.rs` | `f721ebffe062b6b0ed9e3e200a591f1ae5ced7a6` | 构建、测试或测试夹具 |
| `poc-001b/src/model.ts` | `575e4e625c741601d30e4c8a98ef7b1fb0408a0b` | 构建、测试或测试夹具 |
| `poc-001b/tests/exact-score-part-cases.json` | `1a7534a16646c8ac1b2f2a6a718ee0bfd65f002d` | 构建、测试或测试夹具 |
| `poc-001b/tests/exact-score.test.ts` | `5c659ec4f58d83f30913b20edac379c26e75031a` | 构建、测试或测试夹具 |
| `poc-001b/tests/macos-app-check.py` | `d5002b0243432777f7ae98030ff61da3ee36e940` | 未执行 |
| `poc-001b/tests/windows-knowledge.mjs` | `2648a485174098a02dd158ba6150005ef5191fc7` | 未执行 |

本轮未执行私人迁移工具、旧版 EXE、Windows 桌面脚本及 macOS 脚本。

## 原部分检查点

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
