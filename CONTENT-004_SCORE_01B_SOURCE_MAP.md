# SCORE-01B 源码及测试版本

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
