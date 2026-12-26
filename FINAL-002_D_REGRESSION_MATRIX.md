# D01–D24 综合冒烟

同一 Windows EXE。下列 PASS 仅针对每行断言，D09 限合成原卷。G 为 WebView2 DOM 自动点击、输入和截图，I 为真实 IPC，N 为原生文件对话框，Q 为只读 SQLite 与文件核验，P 为客户端 PDF 及离线渲染。五段日志及同名目录见 [lesson](final002d-evidence/lesson.txt)、[author](final002d-evidence/author.txt)、[life](final002d-evidence/life.txt)、[search](final002d-evidence/search.txt)、[daily](final002d-evidence/daily.txt)。

|编号|层次|断言与证据定位|结果|
|---|---|---|---|
|D01|G I Q|lesson/fresh，全新标识、空题、Schema 9、45 表、知识库可开、无精确入口|PASS|
|D02|G I N Q|lesson/seeded，预检 11 备份、实际恢复、重开、检查数据库版本与根目录，异常退出后再开|PASS|
|D03|G I|lesson/read，三个 data-question-version；life/book 混合卷；search 空串三版均有命中|PASS|
|D04|G|lesson T02/03/08，九科逐科点节点，六科有正文，历史地理政治空节点及返回|PASS|
|D05|G I|lesson T04–16，图表、公式、固定题、更新关联题后讲解正文不变、关联练习切换返回|PASS|
|D06|G I Q|lesson/editor，自动草稿、提交、个人公共切换、追加模拟审核、历史另存不继承审核|PASS|
|D07|G I|author C01–16（含 C07a/b，共 17 题） 编辑器输入并保存，IPC 读回，life/detail 展开答案再读解析，另存 C01 个人修订|PASS|
|D08|G I|daily/versions，C01 默认个人 33 → 公共原版 1 → 历史列表选新公共 36，逐一核文章 ID|PASS|
|D09|G I N|life 导入修订 PDF，安装 C04、C05 两份原卷并开文件核 SHA，daily/region 第 1 页完成渲染|PASS 限原卷文件全页，未覆盖正式整套卷资格|
|D10|G I|daily 题 C04 → 高亮区域 → 点击回同题，life 两版 C04 和 C05 核文件、页、矩形、区域序号及反向 ID|PASS|
|D11|G I Q|search 74 项、20 组并集每轮 151 页、组合条件逐一反例、旧响应和错误恢复；daily/two 单题关联两点后分别过滤|PASS|
|D12|I G|life 建夹、加入、标重点、恢复查状态及夹 ID；daily 我的收藏看到夹名及取消重点|PASS|
|D13|I Q|life/book 四卷 30 项，原卷 300、自定 1820 百分之一分单位，两套练习总分 null，自定小问 201+254|PASS|
|D14|I P|life/pre 前缀 4 套题答卷，27 页，另核目标冲突拒绝|PASS|
|D15|I Q|life/after-update，更新 5 个公共修订，重读全部旧版与当前公共版，四个预览对象含题答均与保存时相等|PASS|
|D16|G I|lesson/recovery 与 conflict，正常离开、强停测试子进程后恢复，并发提交后旧基线被拒，合并后原草稿仍可读|PASS|
|D17|G I|lesson/bin 平移与顶点回收、重启、恢复、标题重现|PASS|
|D18|I N G Q|life/first-ipc，空 11 库预检、安装 1.0.0，32 个公共对象及资源管理版本|PASS|
|D19|I N G Q|life/next-ipc，1.1.0 升级，重复包预检 already_installed，强制再次安装拒绝|PASS|
|D20|I N Q|life/before-*、after-*，含重复共九组，摘要损坏、缺文件、错误前序、来源改绑等无写入|PASS|
|D21|I N Q|life/backed，实际归档 SHA 与源记录一致，verified=1|PASS|
|D22|I N Q|life/restored，确认恢复、重启、目录不同、Schema 11，副本提示例外另记|PASS|
|D23|G I Q|life/after-restore 与 after-update 完整对象相等，讲解 GUI 再展开，四卷再预览；search 另库 78 组响应回放相等|PASS|
|D24|I N P Q|两包重导同摘要，四套双卷再导，8 对文件及 27 对页面比较，restored=final|PASS|

[Rust 与模型](final002d-evidence/build.txt)独立于上述场景。仅 db::context::expiry_boundary 1/1，84 filtered。c1-model.mjs 的 v1/v2 解析、17 题模板和 12 个合法样本通过。历史 78/79 FAIL 不变。GUI 自动化包含脚本设置编辑器内容与模拟确认，没有代签人工审核。安装与导出主要通过 IPC，不能据此认定所有菜单路径均点过。
