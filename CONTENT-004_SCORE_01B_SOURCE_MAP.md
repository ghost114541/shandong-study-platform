# SCORE-01B 源码及测试版本

## 2026-12-10 网页端独立字节复核

网页端对公开源码及登记工作区字节绑定给出 **PASS**。六份文件的 Git blob、Git 原始 SHA-256 与 Windows 工作区字节哈希均复核匹配，未解释差异 0。早期私人驱动仍缺少逐阶段文件，逐字节可重现构建未执行，矩阵 T48 保留 **PARTIAL**。

[集中开发冻结记录](CONTENT-004_SCORE_01B_FINAL_EVIDENCE.md)

## 2026-12-09 至 12-10 最终绑定

三套留存 EXE 的实物哈希、长度及独立应用标识已重新核对。实际留存配置覆盖仅包含 identifier。构建日志、Git 产品源码树及迁移 SQL 哈希、公开脚本 Git blob 与 Windows 原始字节关系，以及本次实际执行的私人驱动和结果哈希见最终证据。较早的私人操作驱动只保留收尾版本及按阶段的运行日志，缺失执行版本的阶段继续按登记证据处理。

[最终绑定](poc-001b/output/score-01b-remaining/final-evidence.json) · [证据复核](CONTENT-004_SCORE_01B_FINAL_EVIDENCE.md)

## 2026-12-02 真实副本与合成故障测试绑定

| 登记项 | 提交或 SHA-256 |
| --- | --- |
| 三套 Windows Release 应用构建源码 | `25aba4d5df9948c0ff2b573cfe20de6599c01faa` |
| 真实迁移、纠错及回退 EXE | `fec4d7c06f60ccf6e91f142c99bc0dc863ab325c4d259a10625a5c5a3d1c0486` |
| 第二套标识的独立备份恢复 EXE | `904aa872471c93315039de6f08518e06231e23292c1db3e374884a411d97d30d` |
| 合成故障及 A-P2 界面回归 EXE | `ce2b2f1c236643e3f646cc2dbe1e7020b3a2a02df69f9d2f41dd753a0331dac8` |
| 实际执行的正式迁移后保全审计脚本，Git blob | `2ba8a26040d2f9dd35258ebfe85d303543d2c2a6` |
| 同一测试脚本工作区 SHA-256 | `d280118a421b54b369fdb9310a817c8a111b94022d63a8cef7c468d2ab62bf1b` |
| 纠错后 Schema 10 备份 | `01d383ca0e7e24ed18563c53d26e1004d4b8903b00beda1995c2e150187e982b` |
| 正式配置、活动库和原始证据的首尾保护清单 | `a6ca1ffbf7ed0d2a9b67eb8c0c6252ba0d5dbaefae9d9b7d0bf7e8d3a34f932a` |

实际环境为 Windows 11 x64 25H2、WebView2 158.0.4370.45、MSVC 14.51.36231、Windows SDK 10.0.26100.0、Node 24.13.0 与 Python 3.12.0。三份构建的应用配置仅覆盖各自独立应用标识。实际应用源码无改动。通用只读比较脚本通过真实隔离清单和再激活库验证。含试题 ID 和本地路径的操作驱动按阶段执行并留存本机，清单登记其收尾版本。各次运行的日志、待切换指针、逐修订私有证据和 PDF 各自登记 SHA-256。

前轮网页端已独立核对 Windows 21 个及 macOS 10 个登记文件，接受 CI 46714045485 的四个作业及合成 Schema 10 回程。本轮新 Windows 证据待独立复验。 [本轮 50 项证据绑定](poc-001b/output/score-01b-remaining/real-isolated-closeout.json) · [公开审计脚本](poc-001b/tests/score01b_preservation_audit.py) · [前轮绑定](poc-001b/output/score-01b-remaining/p1-09-closeout-binding.json)

## 2026-12-01 集中收尾绑定

| 证据 | 提交或 SHA-256 |
| --- | --- |
| Windows 生产配置构建源码与 Rust 测试源码 | `778bbf25470f7f59b61051e7d392498491f9679d` |
| Windows P1-09 和 P1-08 业务测试脚本 | `c91980235dcaa1ca11820f34ddbc00c957fe1ba4` |
| Windows WebView2 隔离 Release EXE | `5def14f01461451e9e7192f0219c4ed260938978e7f9b91adc8b33f26469e424` |
| Windows DEV-013 附加原生回归源码 | `52a840aa32e1b5a5c92e59d2ce85407cc1f2ba0f` |
| Windows DEV-013 独立 Release EXE | `c731e6eb390f86ba573fc8b8ba67bc3b97c2f1d207b1449316ce0fbe98f86797` |
| macOS 复验工作流与源码 | `6f2474b12259af8f075bfeeaf7bb540e209ab9ab`，[实际运行](https://github.com/ghost114541/shandong-study-platform/actions/runs/46714045485) |

本轮新证据分别登记 21 个 Windows 和 10 个 macOS 输入的 Git blob、原始 SHA-256 和本机工作区 SHA-256。Windows 业务脚本补充了换版 PDF 的挂接步骤，产品 EXE 使用前一提交构建。迁移脚本 0010 的工作区 SHA-256 为 `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722`，本轮 Git 差异为空。 [源文件及产物逐项绑定](poc-001b/output/score-01b-remaining/p1-09-closeout-binding.json)


## 2026-12-01 续做构建和执行绑定

| 证据 | 提交或 SHA-256 |
| --- | --- |
| Windows 复测生产源码及 Rust 测试源码 | `fcecfb646db59ad533e51a322c7c836f7bd6880f` |
| Windows 隔离 Release EXE，内嵌前端 | `bdd16f914139c57471c3f00c0ea97e5d599cadb3929673ac8ea91123ed255160` |
| 最终 Windows 业务、包与替代旧客户端执行时的测试源码 | `b917294089cffe3dfcdeca0ab42d6c9fe3fc4708` |
| 此前通过的 Windows 业务和 v2 测试脚本 | `e0c4ddd996720e177aded161911e657c4e88c4a5` |
| 替代旧客户端复测入口的最后改动 | `86926f9f2db8b89915273f3fc3a31ed7f45104e4` |
| Rust 库测试 EXE | `3b31f907a1cabda3874d783a3933eaa6953b1630baa7fb0969ab836b27c46227` |
| Rust 应用测试 EXE | `001b1c1a9df1dcffb31a0b42c6554cf2bb62cf5fb9aee8bf6594755d82fca864` |
| macOS 15 arm64 CI 构建源码 | `fcecfb646db59ad533e51a322c7c836f7bd6880f`，[报告](https://github.com/ghost114541/shandong-study-platform/actions/runs/46630137212) |
| macOS 受控打印测试钩子复验源码 | `bd60c3ce3e779e69607d0d7ef7e381e2fd9688e3`，[报告](https://github.com/ghost114541/shandong-study-platform/actions/runs/46633089789) |

macOS 两次应用和 DMG 的打包 SHA-256、CI 执行结果以及复验脚本的 Git blob 与原始内容 SHA-256 独立登记。 [macOS CI 证据](poc-001b/output/score-01b-remaining/macos-ci-results.json)

53 个文件已按 Git blob、Git 原始 SHA-256 和实际工作区 SHA-256 分别登记。33 个文件的工作区字节直接匹配，20 个文件归一化换行后逐字节匹配。6 个文件含混合换行，登记中的 `mixed` 指明较少的换行形式，逐项提供从 1 起算的行号和从 0 起算的字节偏移。最后的评分原卷复测与此前的脚本哈希分开登记。 [源码登记](poc-001b/output/score-01b-remaining/windows-source-binding.json)

| 早期 Windows 构建 | 源码提交 | 实际隔离 EXE SHA-256 | 执行边界 |
| --- | --- | --- | --- |
| 精确组卷草稿与单题 PDF | `2d129a6d52b0dff57a0e7c6f77a2e3386aa345e7` | `dbff5297876e7d8a4b83a233f31bfcad6af65e40dcc88d9b8ac7c70edddf2ecb` | Windows 草稿、单题和恢复首轮通过 |
| 正式资源包 v2 | `e32dc33ad085da66b5b90e76eeedcfe382f6c62a` | `da689acd9af3fed140665f790f1d251e4421c336dbabca3e2ae6e34a3bd6ecf3` | 首轮断言把省略的未映射字段视为数组，后续运行在关闭 CDP 时出现脚本异常。最终重跑使用上表的正式绑定 |
| 历史核验及全库审计 | `b4ac453ec2d58ea82eea8079a6feb4180c338de4` | `8f08fc8e3d5b0d613b26b02df9666fe7f4a803bc8dc74e3dd9eded667fa930fa` | 组卷与核验证据通过。v1 错误提示回归在后续提交修复并重跑 Rust 全套 |

早期运行的原日志和编译输出保留在本地受控目录。未在早期每次编译前采集全量工作区字节。正式交付采用上表逐次预先绑定的构建和脚本。Windows 单题与双 PDF、备份、已验证 v2 包、实际待升级根日志和替代旧客户端哈希单独登记。 [运行证据](poc-001b/output/score-01b-remaining/windows-results.json)

## 精确固定组卷及正式输出检查点

本轮业务测试源码 `25c94fe96db1645be744d3b9b3a7c87ff75c2c17`，继续实施起点 `4ea4ededa57faacb566416332c50c3934ff2e293`。12 点终止矩阵由 `5c176c6e9a576e15d723b74b198792f1d2d700ba` 构建，代码差异为后续修正的精确编辑页码传参。两个应用 EXE 均为 Windows x64 Release 模式，内嵌前端并使用各自独立应用标识。实际脚本、夹具及应用源码的 Git 原始字节与 Windows 工作区 SHA-256 如下。未修改 Schema 10 迁移脚本。

| 实际执行文件 | SHA-256 |
| --- | --- |
| 隔离业务 Windows EXE | `8aee7b00ba2b7f9fb5946152fbabdc51908aac7c053f460e7a71f6f4095c2ae8` |
| 隔离终止矩阵 Windows EXE | `6f8630a6693d4980a9f2e23ee5684f84547d8d83365c28d8b9b15a64d0b9e17d` |
| Rust 库测试 EXE | `36dc29e99649134e98645eefb65aa89759488a67e982751b25c124e52c1071b4` |
| Rust 应用测试 EXE | `119bc33eb5f1d1e35c6e8200188ab0b68933d25d6eb2024b64e665ca2d597a3c` |

| 文件 | Git blob | Git 原始字节 SHA-256 | Windows 实际 SHA-256 |
| --- | --- | --- | --- |
| `poc-001b/src-tauri/Cargo.toml` | `185aaee1e1f90aebbe3150ce258e78f58c224e15` | `5ffa8a0b89968c0517e8e271467e56bcd57ab3958b8c78e5b67a2647295c0477` | `5ffa8a0b89968c0517e8e271467e56bcd57ab3958b8c78e5b67a2647295c0477` |
| `poc-001b/src-tauri/migrations/0010_exact_scores.sql` | `d40b12ca9d9ba70b7f9708234b4a019df3d53942` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` |
| `poc-001b/src-tauri/src/composition_export.rs` | `9bf950cc99c9e9df306f270d27fa5549cf783e2f` | `266c2e2febdaf238dd21ebd522519a8694ec91268c7958782f8f73c2dd553b35` | `266c2e2febdaf238dd21ebd522519a8694ec91268c7958782f8f73c2dd553b35` |
| `poc-001b/src-tauri/src/composition_ipc.rs` | `ac5135834c634a555d88c816df5ff692701195a9` | `162ef52b97ccf5f7b47d1a1a4c77b66049d970cb34b2723202de6a89c12e87ff` | `162ef52b97ccf5f7b47d1a1a4c77b66049d970cb34b2723202de6a89c12e87ff` |
| `poc-001b/src-tauri/src/db/content.rs` | `c46189f9bf1208643c280aba93ede34f270c3424` | `7ee434e8911f50a78b782c2c0f7d2ced3d06d1c2584c86b138839bbb0d4404ef` | `7ee434e8911f50a78b782c2c0f7d2ced3d06d1c2584c86b138839bbb0d4404ef` |
| `poc-001b/src-tauri/src/db/drafts.rs` | `76d849321c6906acc423d04970100e0b378da40b` | `bc99a8b71810ea08754dab93a7be38058bf5bc117cf97a2c018acdcec3cd03d5` | `bc99a8b71810ea08754dab93a7be38058bf5bc117cf97a2c018acdcec3cd03d5` |
| `poc-001b/src-tauri/src/db/exact_composition.rs` | `14dcb6853703c20e59d441b6766f28a757754465` | `287f5410edaeb1b36dcd9aff4b9af90b13875099873f37f4ec2c37b58a673b0a` | `287f5410edaeb1b36dcd9aff4b9af90b13875099873f37f4ec2c37b58a673b0a` |
| `poc-001b/src-tauri/src/db/favorites.rs` | `17a331f2fc7a29be6b697e70f413c82ba06059a2` | `7393ab457276b28443bc9f7865d4580b6c899b1bcb7fb45546af90ee09114477` | `7393ab457276b28443bc9f7865d4580b6c899b1bcb7fb45546af90ee09114477` |
| `poc-001b/src-tauri/src/db/mod.rs` | `3e04d1a33b2c92e6607cb4e9ddd5a34898726d06` | `070da8daf039c74101582335d8956f2bf2d39ee9e8e0a62e75f3885d7ba24c44` | `d0e60c4ccb5bc1382994da1f784941a1de9c10c8db9184c35ecb7de244628b72` |
| `poc-001b/src-tauri/src/db/paper_composition.rs` | `37c26b5395aed2efb0d6e087537accc3ba213123` | `5f9fb85b515d6c4baa0b36019297d0c2bc71116a6f01f6876c6fc1fd2aaab1fe` | `b61070b4bc7d55acf481cb86e8b9a14519a43fd2e9e8055b32668df7a121a39a` |
| `poc-001b/src-tauri/src/db/paper_files.rs` | `5115803d40192c6a473c26c1d9a9be47a2a8573f` | `329c3ab6fcb628853380dfbba328d29f320c58b693a18efc4a765268693e6b82` | `329c3ab6fcb628853380dfbba328d29f320c58b693a18efc4a765268693e6b82` |
| `poc-001b/src-tauri/src/db/paper_print.rs` | `b6579e6559e03ed488bad6e5cbde4d93b13a105d` | `0d245afcf130b124df33483639bb0e99de043349041330dae9821004b57d7d4f` | `0d245afcf130b124df33483639bb0e99de043349041330dae9821004b57d7d4f` |
| `poc-001b/src-tauri/src/db/questions.rs` | `a90f1315e2c4af5dba043e2ec289453fa14d622e` | `5c99a2135d86999527ea4cd9162d4c321bfc9f9b85f6959e0148b50fa493a55b` | `5c99a2135d86999527ea4cd9162d4c321bfc9f9b85f6959e0148b50fa493a55b` |
| `poc-001b/src-tauri/src/db/review.rs` | `0f6bdbb2da6899456f01ab83f55410b8deea83b1` | `5a9755817559607d7e0aa3f3cd3c3bc96e6e23a89832c72b2e11e7da62466866` | `5a9755817559607d7e0aa3f3cd3c3bc96e6e23a89832c72b2e11e7da62466866` |
| `poc-001b/src-tauri/src/db/score_sources.rs` | `6decab719d68bf58fcb540b7a880bbfca1fa602a` | `5e7af1ad393c24f89b66673501f490fe3ab69ba95344730b3a68960a9a6f80cb` | `5e7af1ad393c24f89b66673501f490fe3ab69ba95344730b3a68960a9a6f80cb` |
| `poc-001b/src-tauri/src/db/search.rs` | `0043470f477b0a4bf2031e6e424afb6a3f0ae599` | `8faa2e69169146e2b9d3b5db2dbf722dd9902c6454a1955199335743014e0475` | `8faa2e69169146e2b9d3b5db2dbf722dd9902c6454a1955199335743014e0475` |
| `poc-001b/src-tauri/src/editor_ipc.rs` | `18555926fe88822e5413f6bf1cb27ddcd4274321` | `648448573c606ea866a3522bb6ad20a582afc3b7685c9633a1aaf7898eb8e945` | `78fdd6b085f56c1429b363da076f7b31a4dd45167a3cec02bbec8d1f03b45eb9` |
| `poc-001b/src-tauri/src/main.rs` | `7ebe0358b26eb990dcf36e673556e22781169546` | `389cb75b8dcefa051ba74440df05d9017f2819117c730a6364a76d02d55140fb` | `9647d21c7b4d35ff6c2fc38c5ee6c3bdc0c3fd62c808a03bfa6a6d3b3d8bec19` |
| `poc-001b/src-tauri/src/paper_reader_ipc.rs` | `d75bf5826a7c202a032fe1ca1adab43fe85a8074` | `eb103fd5894b028238e47273b38a46de4fc884f54d1a583219ad7f94399bb043` | `5ff6c37bcc3bcbcb5f542668aaa1658972073af0b369b896d58d9e0ff1a4222c` |
| `poc-001b/src-tauri/src/protection_ipc.rs` | `9877b92d5243e0812c16252388841c8efe042205` | `d5e2e31e497563f3d7eb178113dbc6e2defab07967a1c8ea6e7d34da81d25a4a` | `d5e2e31e497563f3d7eb178113dbc6e2defab07967a1c8ea6e7d34da81d25a4a` |
| `poc-001b/src/composition-api.ts` | `0d4ec789e5170115ca0ae6023b6b9b3ac0c14f9c` | `d9649462d34a6595e93ef4515aa9c63b7b92c56fe11ec166253755dd40253ba1` | `0e8c5f237c12002233deb92a69f91fef489ac4048983ab81ca247f57114a3389` |
| `poc-001b/src/composition-paper.tsx` | `bd37142510c178ac67967f1b1c3743fccf7c71b1` | `52a17961eb70b4b7222dccfd60c096048837241bff110b0b85d479f086a4b9d7` | `23a0c1ea506835b5c2004235f4de39b2983c7c90544303b8ab0e90490831950e` |
| `poc-001b/src/composition-workspace.tsx` | `336ce28162aeee8fb968fc930cd92ec98b9e2bae` | `2c54ed973788b6ec1c1625fb02ba9f94bd7b2bbccd77928f9e4e3ddbad68b4a5` | `6c944d955b51b969b3e76fcf3f2eb374855ef2b9e29fc962e61db2ef6d06d263` |
| `poc-001b/src/editor.tsx` | `c22783dd3a725166547c05422237a4cfbb60821b` | `ae758b3657ff5a21e8f2ac764f0a7bb202b1d371fb98e98b4f5f5b7ccc5f441d` | `ae758b3657ff5a21e8f2ac764f0a7bb202b1d371fb98e98b4f5f5b7ccc5f441d` |
| `poc-001b/src/exact-composition.tsx` | `24b57afa6f712e0c45306a97caf724fb14592477` | `15c2e12d52a9e9506cde1587bf1e581c1d950310ac39cfa7fde2588f7bcef378` | `c3331141966e75cfc46cabdeb2d1a1bf01ba986914580c9c5ad1f13c2a7f18ad` |
| `poc-001b/src/exact-workspace.tsx` | `6f92182cebe548ce60dc277e37edf9c04e3aa3e9` | `ffac0547825737b0e86a73b08dd96153854f06d28c72a30be3cbb92d112878d7` | `ffac0547825737b0e86a73b08dd96153854f06d28c72a30be3cbb92d112878d7` |
| `poc-001b/src/favorites-api.ts` | `92ece77826e9444e1b6aa2c45c00cb8a7a54b396` | `7aaa12359ddf4c1ec994351c0d2dafeeb1076aef6ee39327ba328ddbc14142f8` | `7aaa12359ddf4c1ec994351c0d2dafeeb1076aef6ee39327ba328ddbc14142f8` |
| `poc-001b/src/favorites-workspace.tsx` | `5b97f571765e8222ffd1b447368cbebde681ec5e` | `c06b62285a98db78ba5bcb2cb994d9d8ac0f571c439633edfa9e6b0e0512f94f` | `c06b62285a98db78ba5bcb2cb994d9d8ac0f571c439633edfa9e6b0e0512f94f` |
| `poc-001b/src/knowledge-api.ts` | `10829c8926310b250caea107098f158a8554b1e0` | `041ad7a54d1e7489aa92b3e5e556e35c00c99456fe1ca9322cb548c859d1c753` | `041ad7a54d1e7489aa92b3e5e556e35c00c99456fe1ca9322cb548c859d1c753` |
| `poc-001b/src/main.tsx` | `d46010e99b68e89d962a2df980436aecb86ea189` | `418709e78eb61662b6bbf6a7e3c75fe894a602549d31f92cf3c7900b9724d7b0` | `3d41bb4e5f1c0e9a553ac42fd8248839b2d9e2c9cba6af40e0f40e3a89f976ea` |
| `poc-001b/src/model.ts` | `9b778bf09ac9a9ba8d310d0552e471a7b9012f56` | `70e867e714c9f3023f161f447c9f75974b9cbb126bb11faf9c14bc179e189040` | `4ab97caa47c6ce626bd28e0d203f5b70a9462d15dbe676f082677d343405e044` |
| `poc-001b/src/paper-print-dialog.tsx` | `acc818bc8ff48ee3f27b2a13da261793448b1b62` | `f790ce2ffe54f7fc7eae2de3b205a6b1295328d062e9acb6d50e4aad8e74efa0` | `074db818d50c6012bc86bbbb6d88ff4d20ff1705a420a6e491a138ceb19b6e5b` |
| `poc-001b/src/paper.tsx` | `8eb26298b03107d662851083674842ad152b88b2` | `8c661f8e9269df0580a2469f6b78b477c7266163dff02529ef76852431928b6d` | `d6a2287c84430343c76f5a911c91551b47a350ed38bc5cee310721672fde8fa2` |
| `poc-001b/src/score-units.ts` | `d58762b2973c0b9f67ab116cc1201f8fd34fe472` | `ea8a8eee20f4bd7158a3f2410704fcae9b2c5b0e15f9efc566a010ecfe503953` | `ea8a8eee20f4bd7158a3f2410704fcae9b2c5b0e15f9efc566a010ecfe503953` |
| `poc-001b/src/search-preview.tsx` | `899856a1f09fff08a1a3fa1c5503d3d54e6e0e07` | `25699c83eebbb811bef9956e460a4ec7c4abf8f1dfb2a51368f47153c43fc0fc` | `44246419320150510e3bbac64f22e9b841a44d4e4474ec7eabeb15b74e77ed1e` |
| `poc-001b/src/search-workspace.tsx` | `11225a79f138ded0a8cbc999c2669405061b2fb1` | `325c59d48e66bae886c1dbed0d39467b1593335e279160ceb7f29dcd60059c3f` | `325c59d48e66bae886c1dbed0d39467b1593335e279160ceb7f29dcd60059c3f` |
| `poc-001b/src/sqlite-api.ts` | `0c5a41db5a17a1d516ad2b575e917bd361114ae0` | `53852c87ffee56c7e1846d2df93e0c1dd7e39a01f95e275857a5111f152ccd82` | `53852c87ffee56c7e1846d2df93e0c1dd7e39a01f95e275857a5111f152ccd82` |
| `poc-001b/src/sqlite-workspace.tsx` | `347641a906a43c3210da09afd662713a19e9183c` | `79c1ede1ba3c1cbd6c335e96e27317ecacdeaa61aace843b172cdb27bcf962cb` | `0783c5752b2537926b52e7024c636c989c00b99220f25d4a9370886fe496d3ca` |
| `poc-001b/tests/dev013-table.json` | `1fb6bb8e597e558b1d249bc9a7bf55a5c801ef51` | `a60c7f7e7a37abcd7955497b2a77f0fff30610f6db1c154bdbad27e3c9042b5c` | `a48a283544391414235989921398660d689fe886516919b705c38cac891adc98` |
| `poc-001b/tests/windows-exact-composition.mjs` | `b50d532502c9c681dcbfea37df79f756327e9a84` | `4a26f62320a36dfd0eb5754d4323bba51fd9c0eb7d16b061f8bc845487447fb7` | `4a26f62320a36dfd0eb5754d4323bba51fd9c0eb7d16b061f8bc845487447fb7` |
| `poc-001b/tests/windows-exact-revision.mjs` | `c09c050f8c60fdbf0cec1c06ac37b9c55854ad48` | `59ebd60330a43db9a2a55abecffd9ff7f737fe80605f914fe321f957a2867f6e` | `59ebd60330a43db9a2a55abecffd9ff7f737fe80605f914fe321f957a2867f6e` |
| `poc-001b/tests/windows-exact-schema-upgrade.mjs` | `3e8421b9d8f154a0876edf6d23d3e4e2f936d80a` | `ed6c9e7cfe10b1386aa48147ab562ca35e1c8f64bb22ab94c4ac6048ef94b281` | `ed6c9e7cfe10b1386aa48147ab562ca35e1c8f64bb22ab94c4ac6048ef94b281` |
| `poc-001b/tests/windows-pdf-dialog.ps1` | `ef4eb59d6c2dc5b53e615a5352cdd147e66a3103` | `e700b3946ef33785179ad0b8ecb0bd1d69ab6e0f81906967285db4aebfd8b0bc` | `e700b3946ef33785179ad0b8ecb0bd1d69ab6e0f81906967285db4aebfd8b0bc` |

恢复后再导出复用上表隔离业务 EXE。重印脚本所在提交为 `442736d6f8691ade072cfe83d6b109e375e0385e`，`poc-001b/tests/windows-exact-schema-upgrade.mjs` 的 blob 为 `6609bb8486f13c689e8f165475f62aa6b358a627`，Git 原始 SHA-256 为 `0029180bc2684988ff2bf208ea5ab7f102a38349f5d80b00999103bf305a94f8`，Windows 实际为 `0029180bc2684988ff2bf208ea5ab7f102a38349f5d80b00999103bf305a94f8`。

| 旧客户端或合成输入 | SHA-256 |
| --- | --- |
| SCORE-01A `d37202aff786fd6fb4d5d8229697894a92956dd9` 隔离复建 EXE | `f68491dfba0aa54bc3f71146856d7ce34a43ad91b75c07104dc1539f266d8eab` |
| DEV-012 留存隔离 EXE `org.shandong-study.dev012-74d09002` | `3089971a8c28ea38386b3218761c5be4b4b9eba3a33c4760d7af59b8d6b136f2` |
| 合成 Schema 10 备份 | `372b0218c5ec12fd0ea194650ce54b3b573ca4af4349d0d3900018162cba1e13` |
| 备份中合成 Schema 10 SQLite | `d87130ff9f1ce722d359a42e76bc47bb7098484790cec0eb2a5e7f6f2f3993b2` |
| 合成协议 2 负例 `case-protocol.studyzip` | `cf4af919511333fe7bd46cb78ab8f1c87a857c39cab985c66cc02663c0b45dd5` |

## SCORE-B-P2-02 旧工作区哈希复算

从 `7c7f95ac97ad270f8549dc036e321c6934bbc280` 以二进制读取 Git blob。修改源码前，以 `Path.read_bytes()` 读取当前 Windows 工作区，两份文件均复现原登记 SHA-256。Git 字节全用 LF，Windows 只有最后一个换行采用 CRLF。

| 文件 | Git 字节 | Windows 字节 | CRLF 行号（从 1 起） | 额外 CR 字节偏移（从 0 起） |
| --- | ---: | ---: | ---: | ---: |
| `poc-001b/src/exact-workspace.tsx` | 13,262 | 13,263 | 247 | 13,261 |
| `poc-001b/tests/windows-exact-revision.mjs` | 8,897 | 8,898 | 148 | 8,896 |

复算可对 Windows 字节执行 `data.replace(bytes((13, 10)), bytes((10,)))`，并与 `git cat-file blob 7c7f95a:<path>` 的二进制输出比较。两项逐字节相等，SHA-256 分别为 `1155df76fbf3211ae3a89e660474dbde4f5032ea2409d09f757714db08a8731a` 与 `428be1ddb0af81adf8e38bb1275b262d231733f0568d400e768cee5519063c39`。P2-02 原差异已解释，待独立复核。P2-01 维持已关闭。

## Schema 10 正式 v3 业务检查点

本轮实际源码 `7c7f95ac97ad270f8549dc036e321c6934bbc280`，续做基线 `b23a0dceb7f9ebebd52e76f6bcec8feb6f4f65c6`。所有下列文件归一化换行后与 Git 原始内容逐字节一致。测试后仅更新交接文档。历史 macOS 和旧版知识库桌面脚本未在本轮执行。

| 实际执行文件 | SHA-256 |
| --- | --- |
| Rust 库测试 EXE | `7dbc04a4de633ab196336eb0af255d059742f2e05c5595af8c20f3add2fa7420` |
| Rust 应用测试 EXE | `c876501b85324e55a359cf66ac770cbf7155af833fa5cb8854fe785696319ab8` |
| 隔离标识 Windows Release EXE | `3ccb086138c0dffadfa442493621d949ca679052031fae7eb5a2903d2ed8afae` |

| 文件 | Git blob | Git 原始字节 SHA-256 | Windows 实际 SHA-256 |
| --- | --- | --- | --- |
| `poc-001b/src-tauri/migrations/0010_exact_scores.sql` | `d40b12ca9d9ba70b7f9708234b4a019df3d53942` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` |
| `poc-001b/src-tauri/src/db/content.rs` | `4638ab21b930fc6d018fa9eb003cb33128b6a9a1` | `74acb0100879fff65b6cd4e562b60e5f6b20e540e64cc4b86609030fbfe4a98a` | `74acb0100879fff65b6cd4e562b60e5f6b20e540e64cc4b86609030fbfe4a98a` |
| `poc-001b/src-tauri/src/db/drafts.rs` | `c551250d5e36349b344a6d598a94065de4023d3a` | `0308f9efd185e8a6764ae564dc30a636380596a9a1b7c08c3561b189859f3d65` | `0308f9efd185e8a6764ae564dc30a636380596a9a1b7c08c3561b189859f3d65` |
| `poc-001b/src-tauri/src/db/mod.rs` | `c95387010ee61f62695ed66c95abaadde2290a63` | `aaa7461056f5c2547a33e424a234059a318f9b618303f7b6141a5f8256d938f5` | `6701bd7b6413097b01fe8fe63eb9bade48cb3a0f899232e0054144afaa666beb` |
| `poc-001b/src-tauri/src/db/paper_files.rs` | `8fcd5ea680a2b0177a4ecdad5d7b3391aaa50f26` | `6e7b00069387d8e14cefe577577a204a1f587cdeb613e0e2c96d3f6e3e64953d` | `6e7b00069387d8e14cefe577577a204a1f587cdeb613e0e2c96d3f6e3e64953d` |
| `poc-001b/src-tauri/src/db/paper_reader_tests.rs` | `da3ef8f7384def04968c1d40eca1d88d0040a34c` | `45c4b29731be0fd2c9778715cacde2f705a3c6332d36672098c95d49cfb914f6` | `45c4b29731be0fd2c9778715cacde2f705a3c6332d36672098c95d49cfb914f6` |
| `poc-001b/src-tauri/src/db/questions.rs` | `b10a924d0a81fa3efcb5a66d27428b4acd903c4c` | `fc622715120884f3087d8496f5c5d201edef7b485d8d6636779a033ddd0c8338` | `fc622715120884f3087d8496f5c5d201edef7b485d8d6636779a033ddd0c8338` |
| `poc-001b/src-tauri/src/db/score_sources.rs` | `7a8ec5ab0018c821da2dc86e1ef992a43e9f7c51` | `02aa71da42bae45297d737db7d216fbe0b0d9b4fc02ae68294d403177dfea2ae` | `02aa71da42bae45297d737db7d216fbe0b0d9b4fc02ae68294d403177dfea2ae` |
| `poc-001b/src-tauri/src/editor_ipc.rs` | `746dc382cce90aabd583df1c74064f4338629e13` | `1c0879c821cac85be8d924992ce1443f6da4c32befc41e8fc3f869f9dc893c84` | `12dcf150f14f4c7e83cff5bbcfbb316ed49e0264521d8727d1863956e6d84c33` |
| `poc-001b/src-tauri/src/main.rs` | `07e222aad932f6c656b3a2a5a90960e97a1caeac` | `1f668cbdf7626e5a35bd2ca40ac07c001ea0fb6f141e2f5665fe825c99fdfc65` | `265097f1a73b50196a3eb04d236863f4483c7663457d50e0a43cef22ced7b5a2` |
| `poc-001b/src/data-management.tsx` | `d1f4fe42e0932a089c9b7f15ad8f9883ff504f85` | `70b4abe1c61571384901eb094190c27722d39afc63cb65ab787954bcbc1e79b7` | `70b4abe1c61571384901eb094190c27722d39afc63cb65ab787954bcbc1e79b7` |
| `poc-001b/src/exact-workspace.tsx` | `a491e5cf619ec76308a85d47163c85fafaf57041` | `1155df76fbf3211ae3a89e660474dbde4f5032ea2409d09f757714db08a8731a` | `4f8339e7f71a2c4d72d1017879ab22880b568588b222e9a30a7d0764a1581951` |
| `poc-001b/src/main.tsx` | `d08410acbfb80c6d5707777be087cd0816c341aa` | `bb15d297025b76ca2592f428865d507697cabfce2dca0b91cc7189b206856aab` | `fe51e30e2c08e8440181122b5b6238e814683fbc4bb4452e8957ef2e10af6f8e` |
| `poc-001b/tests/dev013-table.json` | `1fb6bb8e597e558b1d249bc9a7bf55a5c801ef51` | `a60c7f7e7a37abcd7955497b2a77f0fff30610f6db1c154bdbad27e3c9042b5c` | `a48a283544391414235989921398660d689fe886516919b705c38cac891adc98` |
| `poc-001b/tests/dev013-table.test.ts` | `7699e524949bbf81d2320a3865454b7ee61f3363` | `d40daff56c4e9cb4f533a7ce12b780f0d83331898e51a87fb2a580dfee83d4f7` | `d40daff56c4e9cb4f533a7ce12b780f0d83331898e51a87fb2a580dfee83d4f7` |
| `poc-001b/tests/exact-score-part-cases.json` | `1a7534a16646c8ac1b2f2a6a718ee0bfd65f002d` | `a86636bc7cfe7b6e07bf5653d6342f39c824a5ba835ac6ccfbf7d38a523f1285` | `a86636bc7cfe7b6e07bf5653d6342f39c824a5ba835ac6ccfbf7d38a523f1285` |
| `poc-001b/tests/exact-score.test.ts` | `5c659ec4f58d83f30913b20edac379c26e75031a` | `a437101fd747e12813b9074f7315fdd7c55d5af3ce5aba05ed91bb5639f708b0` | `a437101fd747e12813b9074f7315fdd7c55d5af3ce5aba05ed91bb5639f708b0` |
| `poc-001b/tests/latest-read.test.ts` | `2349e625d20bb6ef18e09ddb00f342bcffe79266` | `91f618277b0763f00041a9cf58cf7ca63635200e960158466e9d19efee0ff97d` | `1e414f61bbedce6c4a2caf370cb848c6083857fa21ffb83b7030f323cb899299` |
| `poc-001b/tests/model.test.ts` | `886e97bfbb170f2ab61c0cafbccfa178a323bf40` | `f2503ef04635f077c0b9bae2ca2a6dc2036dfd0ac50bb1a0d25d3009ae5500e8` | `f2503ef04635f077c0b9bae2ca2a6dc2036dfd0ac50bb1a0d25d3009ae5500e8` |
| `poc-001b/tests/pdf-geometry.test.ts` | `5f00da431216570fe5531c84e155c63ef1a667da` | `07a68676078e21547e235b2ba744ba07043ab6cd38c30bf6128bf42248e957d8` | `07a68676078e21547e235b2ba744ba07043ab6cd38c30bf6128bf42248e957d8` |
| `poc-001b/tests/revision-contract.test.ts` | `b54d59e6d319b05ce0daa5eb074f98246f5f53b7` | `f953651ecbd9457161a2abb666d52e81347dc68ce8c4ab7a06036adbba8b282f` | `f953651ecbd9457161a2abb666d52e81347dc68ce8c4ab7a06036adbba8b282f` |
| `poc-001b/tests/score-input.test.ts` | `1608e5285771d7e1e6af7a14a57f09a7f0cd95ca` | `d8098e4312acc76233eac3f46e04a09466d1bba6bba2c9f5c0ce159a3654240c` | `9125ea827f97f2de7d759d7b5eca5527fbf0e7e5620ced8c9985a00b391cc8be` |
| `poc-001b/tests/windows-exact-revision.mjs` | `7f52aec2dc517e01ce8e08fe1e83d49064c1cab1` | `428be1ddb0af81adf8e38bb1275b262d231733f0568d400e768cee5519063c39` | `ebee10140f07bb58ab819841550c534bfd2cf45ef1a5213b03cc6742d6a9d604` |
| `poc-001b/tests/windows-exact-schema-upgrade.mjs` | `01d4f40a6d0b28d8bdcf7a941104c436d3334a82` | `00a282ad61f3151eeff3623f70be73a692c8f3d1a5fa813850222369f1f6925f` | `00a282ad61f3151eeff3623f70be73a692c8f3d1a5fa813850222369f1f6925f` |
| `poc-001b/tests/windows-pdf-dialog.ps1` | `ef4eb59d6c2dc5b53e615a5352cdd147e66a3103` | `e700b3946ef33785179ad0b8ecb0bd1d69ab6e0f81906967285db4aebfd8b0bc` | `e700b3946ef33785179ad0b8ecb0bd1d69ab6e0f81906967285db4aebfd8b0bc` |

## 跨重启一致性检查点

源码 `ab3b41954058af4b2119c3645151496a8ac64d8f`，续做基线 `73fe94925300e80fabdc2a11bf883954415ad5f1`。Windows 原生测试使用隔离应用标识与内嵌前端协议。默认标识构建未启动。实际历史 macOS 和 Windows 知识库脚本本轮未执行。测试后仅修改交接文档。

| 执行文件 | SHA-256 | 状态 |
| --- | --- | --- |
| Rust 库测试 EXE | `37f7dbe3d71c40657d0451c9a456a9cce667175adc3b580d65916ad7aaccafb6` | 已执行 |
| Rust 应用测试 EXE | `eb3b3d2cfd2bd475852f6d6775c22dea47255d7e222303890b22a5edc40111e7` | 已执行 |
| 隔离标识 Windows EXE | `101cb7ce88ffbaf76e8bb11198467c3be9d611e741ae3055068ccc6d70f32856` | 已执行 |
| 默认标识 Windows Release EXE | `8af3cc90c793157b283e10bf0aed936e879d171a0f97566623ffa9243b05858a` | 已编译，未启动 |

| 文件 | Git blob | Git 原始字节 SHA-256 | Windows 实际工作区 SHA-256 |
| --- | --- | --- | --- |
| `poc-001b/scripts/content002_trace_audit.py` | `ac51d50e08f64ee2572a47145622cc93a4598f3f` | `9ef8d5f46243b996e1e65ac87279478aa324541070b238632c55e569ef8c9c85` | `8d5a404335796f873866d22309b028be8a95ab76bbe7c91d167f1df1e10af8de` |
| `poc-001b/scripts/content003_trace.py` | `918de66608bb6b607165165b50aaac46a8fb13bb` | `cafbbf28c5fa95dc71d48d0651e7a92ad24951d2a1e4121593d509d81d6c22fa` | `4efc5cefb2c68c14f251bfc715ed84700ff308fcd261cac4c3afdba644089025` |
| `poc-001b/scripts/content004_stable_snapshot.py` | `4184c0446b5da548afb7381bf7bb880a42f9f608` | `6d93ad670936801712905dadbca80bf32fc0a89e8635ddba1265b3b145b92b57` | `6d93ad670936801712905dadbca80bf32fc0a89e8635ddba1265b3b145b92b57` |
| `poc-001b/src-tauri/examples/dev012_migration.rs` | `875e622e17bede9918868a7f5215dad438504b52` | `07856db73db60b71417af7ff4907b1d921bda3445083af71cad16dab8ce5173e` | `07856db73db60b71417af7ff4907b1d921bda3445083af71cad16dab8ce5173e` |
| `poc-001b/src-tauri/migrations/0010_exact_scores.sql` | `d40b12ca9d9ba70b7f9708234b4a019df3d53942` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` |
| `poc-001b/src-tauri/src/db/backup.rs` | `7d69f730d31cf02d63bbd180e62fbd208abeefa1` | `56223e90e09026634d885b83f93d31ce3686d2031a28bcf1f5d8dbb959369c4f` | `56223e90e09026634d885b83f93d31ce3686d2031a28bcf1f5d8dbb959369c4f` |
| `poc-001b/src-tauri/src/db/mod.rs` | `8c7139f6eea8cdf86ed409eac97076eac58d144c` | `a8e7da64d6ff912a5c24bc4ae2ed02ea958547175b78f3804265743fa0025216` | `d8b77c267f2c6e7e0ec96e7a1f0936c9021d75958f8f21a967518192d66ff653` |
| `poc-001b/src-tauri/src/library_root.rs` | `a240d1d7226d72d9b217accda4f042c5da8f9929` | `f41e6ffd1b07ad28229696616088446f0e2802f54d3743ab600385ec40fba645` | `f41e6ffd1b07ad28229696616088446f0e2802f54d3743ab600385ec40fba645` |
| `poc-001b/src-tauri/src/main.rs` | `65f99978318722bab1b814d7e125ca6984d98c68` | `d4fd2a7b943d6cafb329bbe15217ff03c92376447dbfddb0b307d9c77e3727aa` | `c5e5031a496436ab6d075b111cf868f860da43404277765191075c2d30629a2f` |
| `poc-001b/src-tauri/src/protection_ipc.rs` | `1065868703294209690a353843400e8c6a8c41e8` | `26130eed6b2e9c3ae9350d1186ca7989a187f0339fcea2bae0c51e5b78541535` | `26130eed6b2e9c3ae9350d1186ca7989a187f0339fcea2bae0c51e5b78541535` |
| `poc-001b/src-tauri/src/upgrade_binding.rs` | `ff28a70d687ef9043934243e844c004ce7c7a90d` | `0ac200e8a7df109c153fb1b23ec95be3d44ac94b48c905df1899a8d1395be75d` | `0ac200e8a7df109c153fb1b23ec95be3d44ac94b48c905df1899a8d1395be75d` |
| `poc-001b/tests/dev013-table.test.ts` | `7699e524949bbf81d2320a3865454b7ee61f3363` | `d40daff56c4e9cb4f533a7ce12b780f0d83331898e51a87fb2a580dfee83d4f7` | `d40daff56c4e9cb4f533a7ce12b780f0d83331898e51a87fb2a580dfee83d4f7` |
| `poc-001b/tests/exact-score-part-cases.json` | `1a7534a16646c8ac1b2f2a6a718ee0bfd65f002d` | `a86636bc7cfe7b6e07bf5653d6342f39c824a5ba835ac6ccfbf7d38a523f1285` | `a86636bc7cfe7b6e07bf5653d6342f39c824a5ba835ac6ccfbf7d38a523f1285` |
| `poc-001b/tests/exact-score.test.ts` | `5c659ec4f58d83f30913b20edac379c26e75031a` | `a437101fd747e12813b9074f7315fdd7c55d5af3ce5aba05ed91bb5639f708b0` | `a437101fd747e12813b9074f7315fdd7c55d5af3ce5aba05ed91bb5639f708b0` |
| `poc-001b/tests/latest-read.test.ts` | `2349e625d20bb6ef18e09ddb00f342bcffe79266` | `91f618277b0763f00041a9cf58cf7ca63635200e960158466e9d19efee0ff97d` | `1e414f61bbedce6c4a2caf370cb848c6083857fa21ffb83b7030f323cb899299` |
| `poc-001b/tests/model.test.ts` | `886e97bfbb170f2ab61c0cafbccfa178a323bf40` | `f2503ef04635f077c0b9bae2ca2a6dc2036dfd0ac50bb1a0d25d3009ae5500e8` | `f2503ef04635f077c0b9bae2ca2a6dc2036dfd0ac50bb1a0d25d3009ae5500e8` |
| `poc-001b/tests/pdf-geometry.test.ts` | `5f00da431216570fe5531c84e155c63ef1a667da` | `07a68676078e21547e235b2ba744ba07043ab6cd38c30bf6128bf42248e957d8` | `07a68676078e21547e235b2ba744ba07043ab6cd38c30bf6128bf42248e957d8` |
| `poc-001b/tests/revision-contract.test.ts` | `b54d59e6d319b05ce0daa5eb074f98246f5f53b7` | `f953651ecbd9457161a2abb666d52e81347dc68ce8c4ab7a06036adbba8b282f` | `f953651ecbd9457161a2abb666d52e81347dc68ce8c4ab7a06036adbba8b282f` |
| `poc-001b/tests/score-input.test.ts` | `1608e5285771d7e1e6af7a14a57f09a7f0cd95ca` | `d8098e4312acc76233eac3f46e04a09466d1bba6bba2c9f5c0ce159a3654240c` | `9125ea827f97f2de7d759d7b5eca5527fbf0e7e5620ced8c9985a00b391cc8be` |
| `poc-001b/tests/windows-exact-schema-preservation.py` | `9e9b73b2aeda24bf19ca994bd76660b852692a7d` | `a10913a22a788ce7398d9bb277f39999f23dda0037df8cfd369eebc624e23e1f` | `a10913a22a788ce7398d9bb277f39999f23dda0037df8cfd369eebc624e23e1f` |
| `poc-001b/tests/windows-exact-schema-upgrade.mjs` | `c03051b993564d9e0b0cec80ea8ef25e17ce1aa1` | `a107b89dfa11e209636dd061e0844d23a5051055d67eb2b9e8918648fcad17f2` | `a107b89dfa11e209636dd061e0844d23a5051055d67eb2b9e8918648fcad17f2` |

P2-01 复算方式为用 `git cat-file blob HEAD:poc-001b/tests/latest-read.test.ts` 以二进制读取 Git 原始字节，并用 Python `Path.read_bytes()` 读取 Windows 文件。原始字节 1090 字节，27 个 LF。工作区 1091 字节，其中第 27 行为 CRLF，其余 26 行为 LF。对工作区执行 `replace(bytes((13, 10)), bytes((10,)))` 后与原始字节完全相同，归一化 SHA-256 为 `91f618277b0763f00041a9cf58cf7ca63635200e960158466e9d19efee0ff97d`。该文件 Git 内容无变更，专项及全量回归使用实际工作区字节。

## 受控升级检查点

本机测试和构建源码 `5931fe00f4055553db194d76ccbde4c9ed4ccc9d`，续做基线 `3d2376d977fe5cc07cd1141249d6bd51c9185071`。测试之后只更新了公开交接文档。两个 Windows 应用均以 Release 模式和内嵌前端协议构建。启动验证使用独立应用标识。

| 执行文件 | SHA-256 | 本轮状态 |
| --- | --- | --- |
| Rust 库测试 EXE | `74a295a4bfc3379d567a0790b8229af238d273c9945b4b954adc97eb0a6b5a5a` | 已执行 |
| Rust 应用测试 EXE | `a9c933f35dfd5466d4c8ec65df4668da42ef43f2ed34eb3ad7074a53dbed6b9f` | 已执行 |
| 隔离标识 Windows EXE | `e01547feb37f3b19cfef288b95b6d0ed59e31d27dc4a22a8eb3330a5d4b1038d` | 已执行 |
| 默认标识 Windows Release 模式 EXE | `c5590434a6745ce1564b700b219b4e8bfc7a804736d5779e28bdf4e8b9c2e4f3` | 已编译，未启动 |

| 文件 | Git blob | Windows 工作区 SHA-256 | 本轮状态 |
| --- | --- | --- | --- |
| `poc-001b/scripts/content002_trace_audit.py` | `ac51d50e08f64ee2572a47145622cc93a4598f3f` | `8d5a404335796f873866d22309b028be8a95ab76bbe7c91d167f1df1e10af8de` | 已执行或由本轮脚本载入 |
| `poc-001b/scripts/content003_trace.py` | `918de66608bb6b607165165b50aaac46a8fb13bb` | `4efc5cefb2c68c14f251bfc715ed84700ff308fcd261cac4c3afdba644089025` | 已执行或由本轮脚本载入 |
| `poc-001b/scripts/content004_stable_snapshot.py` | `4184c0446b5da548afb7381bf7bb880a42f9f608` | `6d93ad670936801712905dadbca80bf32fc0a89e8635ddba1265b3b145b92b57` | 已执行或由本轮脚本载入 |
| `poc-001b/src-tauri/migrations/0010_exact_scores.sql` | `d40b12ca9d9ba70b7f9708234b4a019df3d53942` | `c519081c743f6bd8a99997dabb51e5dc9709087900eeca27a3efa52a775a2722` | 构建、测试源码或夹具 |
| `poc-001b/src-tauri/src/db/backup.rs` | `acf740d70afb75cfecb600a518111442cce835ce` | `458063d892ea0e45a2e86b0054f58f02628e037b4695355c9d18c5535ef288cd` | 构建、测试源码或夹具 |
| `poc-001b/src-tauri/src/db/migrations.rs` | `9e447591fa5e567cd0e161aff204b03397bd5685` | `0835ce8b5ec3777ff275c8f100d0d4cc29328f766b88da536ad54adf28012753` | 构建、测试源码或夹具 |
| `poc-001b/src-tauri/src/db/protection_tests.rs` | `7952a4eedadda73639fb0060d4d0662dcb5328b0` | `5bb48120cd8051d0345e88b1982861cda98719f3a6bcba568aa912083655eb15` | 构建、测试源码或夹具 |
| `poc-001b/src-tauri/src/library_root.rs` | `aaf4b903bd3b94ff5fac984d29644ebdbebfacf0` | `aefcc493acf41894a5ba73230d191c3ebac1f5e5043acd2c27d23ff5a95cd836` | 构建、测试源码或夹具 |
| `poc-001b/src-tauri/src/main.rs` | `9c4fcae2761f66bf562fd1889e242e8b9ea4a8ba` | `a0cc72b01854e44716b9105e63533faabb43608c6a03565dee1e0f5770f2dee9` | 构建、测试源码或夹具 |
| `poc-001b/src-tauri/src/protection_ipc.rs` | `d2128166dd3977ab5952542fa562d8c0d04f330b` | `d61c8e8b04817c8b8fadfe97ec11a3a2db6920fadb64b4356ece5fc6da7ec33a` | 构建、测试源码或夹具 |
| `poc-001b/src/data-management.tsx` | `7e9e2cf8f0098a93bbaef2d5b69f516fca7d1fb8` | `d129095cb9d256bd7cd26e77611cb0ff82e8160983b4b217b9ec27e9191a14f8` | 构建、测试源码或夹具 |
| `poc-001b/src/data-protection-api.ts` | `353960dbe9a46f604ddde527be04f093732885c2` | `133ef068f968274c96b38bf6b9be9b8a3719c05e63ea129d1aea4c06fe1150bd` | 构建、测试源码或夹具 |
| `poc-001b/tests/dev013-table.test.ts` | `7699e524949bbf81d2320a3865454b7ee61f3363` | `d40daff56c4e9cb4f533a7ce12b780f0d83331898e51a87fb2a580dfee83d4f7` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/exact-score-part-cases.json` | `1a7534a16646c8ac1b2f2a6a718ee0bfd65f002d` | `a86636bc7cfe7b6e07bf5653d6342f39c824a5ba835ac6ccfbf7d38a523f1285` | 构建、测试源码或夹具 |
| `poc-001b/tests/exact-score.test.ts` | `5c659ec4f58d83f30913b20edac379c26e75031a` | `a437101fd747e12813b9074f7315fdd7c55d5af3ce5aba05ed91bb5639f708b0` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/latest-read.test.ts` | `2349e625d20bb6ef18e09ddb00f342bcffe79266` | `1e414f61bbedce6c4a2caf370cb848c6083857fa21ffb83b7030f323cb899299` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/macos-app-check.py` | `d5002b0243432777f7ae98030ff61da3ee36e940` | `b0db17217b94fac270acf006aabb72f382cd0af7566cdf78281a67ef4f7c34a3` | 未执行 |
| `poc-001b/tests/model.test.ts` | `886e97bfbb170f2ab61c0cafbccfa178a323bf40` | `f2503ef04635f077c0b9bae2ca2a6dc2036dfd0ac50bb1a0d25d3009ae5500e8` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/pdf-geometry.test.ts` | `5f00da431216570fe5531c84e155c63ef1a667da` | `07a68676078e21547e235b2ba744ba07043ab6cd38c30bf6128bf42248e957d8` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/revision-contract.test.ts` | `b54d59e6d319b05ce0daa5eb074f98246f5f53b7` | `f953651ecbd9457161a2abb666d52e81347dc68ce8c4ab7a06036adbba8b282f` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/score-input.test.ts` | `1608e5285771d7e1e6af7a14a57f09a7f0cd95ca` | `9125ea827f97f2de7d759d7b5eca5527fbf0e7e5620ced8c9985a00b391cc8be` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/windows-exact-schema-preservation.py` | `9e9b73b2aeda24bf19ca994bd76660b852692a7d` | `a10913a22a788ce7398d9bb277f39999f23dda0037df8cfd369eebc624e23e1f` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/windows-exact-schema-upgrade.mjs` | `dccfca199c54143eeeddc25908afff9fa088a491` | `c57cafb204ecba7483ad1d283034a5644f30b082ccaf9ca70fbb92abc981ac6b` | 已执行或由本轮脚本载入 |
| `poc-001b/tests/windows-knowledge.mjs` | `2648a485174098a02dd158ba6150005ef5191fc7` | `4ead19bf876bf3442eea5a76f1d226035441e233959dba9b6a94f4a3cf664bbc` | 未执行 |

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
