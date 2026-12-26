# FINAL-002-C.2 综合验收报告

**开发侧建议 CONDITIONAL PASS，交网页端独立验收。** C.1-C.1 已获网页端 CONDITIONAL PASS，指定实施范围关闭。本次 40 项在下述限定场景通过。未确认新增 P0/P1，生产代码零改动。复杂试题整体、A4 和 F001-R05 保持开放。未进入 D 或 FINAL-003。

## 范围和构建

ghost114541/shandong-study-platform 的 final/final-002-core-functions，起点及生产构建源码均为 08832553df10c6d993a4a1be5fee54a3d15ba575。实施工作树起始干净。独立 Windows Tauri debug no-bundle，应用标识 org.shandong-study.score-b-test-c2af30b1，EXE SHA-256 为 8d5b225b9628fd83dadfe0769f3e4a641fb346370830d729d408d3eb8bb789f5。四条成功运行日志首行及结束时文件复核一致。最终交付提交以首次加入本报告的提交为准，可用下方命令定位，推送后回执给出完整值。

~~~sh
git log -1 --diff-filter=A --format=%H -- FINAL-002_C2_REPORT.md
~~~

[前端构建](final002c2-evidence/web.txt)含大包等提示，[Tauri 构建](final002c2-evidence/build.txt)成功。[模型](final002c2-evidence/model.txt)与[唯一 Rust 白名单](final002c2-evidence/rust.txt)独立通过。历史 Rust 78/79 FAIL 保持，未跑全量。

## 结果导航

- [矩阵](FINAL-002_C2_REGRESSION_MATRIX.md)和[代码路径](FINAL-002_C2_SOURCE_MAP.md)说明每项证据性质。[作者准备](final002c2-evidence/author.txt)、[结构与打印](final002c2-evidence/b.txt)、[主链](final002c2-evidence/life4.txt)、[检索](final002c2-evidence/reg5.txt)来自实际客户端。
- [生命周期及身份](FINAL-002_C2_LIFECYCLE.md)记录 32 个包内逻辑键、两道旧格式题及个人修订。[保全](FINAL-002_C2_DATA_PRESERVATION.md)覆盖 57 表、升级后 6 个实物资源、9 次安装拒绝与独立恢复。
- [PDF 核验](FINAL-002_C2_PDF_VERIFICATION.md)覆盖 34 个文件、105 页次，含重复导出。8 对前后文件仅时间字段不同。[退出门禁](FINAL-002_C2_EXIT_GATE.md)列保留风险。[复现](FINAL-002_C2_REPRODUCIBILITY.md)含离线检查。

只用原创合成夹具。自动化触发真实控件和正式 IPC，未做全程人工 GUI、正式题库正确性或学科审核。实体打印和物理 Mac 均 NOT TESTED。未访问正式活动库，未变更 Schema、迁移、持久化或安全边界，未开展系统安全、账户、VM、G05、PREP-A、合并或发布。
