# FINAL-002-B · 从讲解到练习

直接用浏览器打开 [FINAL-002_B_READER.html](FINAL-002_B_READER.html)。独立静态原型，无 IPC、库、配置或外网依赖。刷新重置。六科各有一主节点及一空子节点，数学两篇，合计七篇原创测试稿、十二道逻辑题、十三个题目版本。正式讲解和试题增量均为零。

1. 选数学 → 一次函数 → 从图上读变化量。观察斜率分式和坐标图，展开内嵌例题看答案与解析，再展开题库例题 q0 #1。切换第二篇可读截距。章节自由组合。
2. 直接关联仅一题，含下级两题。列表按逻辑 ID 去重，内存样本用最大版本模拟当前头。展开 q0 #2，返回讲解仍是 #1，保持原展开项与文内滚动。点相关知识进入斜率，显示讲解待补，仍可查一题。切换节点或篇主动回到文首。
3. 物理用等距采样图和时间位置表辨析平均速度，化学从燃烧方程式计算耗氧量，生物读细胞示意图，语文分析擦灯动作，英语辨认条件从句。图为内嵌本地 SVG 数据，公式用 MathML，正文为固定可信标记。禁止拿该 HTML 插值方式接收外部内容。此演示只验证浏览器阅读，未覆盖客户端渲染、文件仓库或编辑。

## 批准后接入方案

- 现有 poc-001b/src/knowledge-workspace.tsx:182 用 openSearch 传 descendants=false；knowledge-api.ts 的默认筛选为 true。沿用 db/knowledge.rs 的树与题点接口、db/search.rs 和 0008_resource_packs.sql 的 effective_question_knowledge、logical_question_knowledge。按 subjectId、knowledgeId、descendants 发起查询，显式展示范围，尊重个人关联、有效包及回收过滤。一般练习取有效当前版，引用例题只接受指定修订，调用链见[前置核查](FINAL-002_B_PREFLIGHT.md)。失效、错属、回收、缺附件均就地提示，保留原引用，显式修复生成新讲解修订。
- main.tsx 在切页卸载前保存节点路径、篇和修订、区块 key 与偏移、展开项、筛选、页码和选题。试题 → 列表 → 讲解逐层返回，等图片公式布局完成再复位。旧版不可用时展示原因。异步请求按会话序号丢弃迟到响应。
- 复用 src/editor.tsx 的 QuestionEditor、editor-table.ts、attachment-image.ts，按区块传 RichDocument，开启 tables/externalImages，阅读走 readOnly，公式沿用 KaTeX 和 mhchem。图片走受控导入和附件 ID，生产不接受原型 SVG。内嵌题面、答案、解析分别编辑；引用从题库选择后预览确切版本。按需添加、排序、删除栏目。保存失败保留草稿，冲突并排看基线与新头。离开前复用 confirmLeave 和自动保存刷新。历史、公开与个人切换、复核、回收见[事务方案](FINAL-002_B_KNOWLEDGE_SCHEMA_DESIGN.md)。
- db/pack_format.rs 的 Knowledge 只承载目录和 rights_id，严格字段与成员校验继续保留。pack_zip.rs 路径和容量检查、pack_install.rs 安装、exact_pack.rs 协议 2 均不改。FINAL-004 再审独立篇/修订/审核、稳定外部题与修订映射、节点与图片依赖、权利来源及分发许可、清单数量/摘要、前驱版本及最低客户端。预检拒绝未知成员、缺依赖、同键异文和旧客户端不支持的协议。不得分发个人覆盖或草稿。

## 剩余工作估算

单人有效工作日，按设计通过且不改分发协议估计。迁移与数据保全 3–5，读写与依赖校验 3–4，客户端阅读编辑和恢复 4–6，审核、备份及 Windows 回归 3–5，合计 13–20 日。不含独立审查等待、正式内容生产或 FINAL-004。
