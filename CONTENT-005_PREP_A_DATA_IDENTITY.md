# DEC-039 / DEC-040 登记方法

仓库外 checkpoint 下各目录用 records.json。source-register 关联 paper-identities、文件 UUID 和摘要，question-identities 关联 occurrences 与 revisions。独立 prepA UUID 随首次登记分配并持久化。题号仅定位，哈希仅校验。图表随 PDF 以文件 UUID、页段、题号引用，单独导出内容附件时另赋 UUID 和哈希。

保留共享材料、分问、选项、题序、公式原页。先查文件、考试身份、卷内位置，再对规范化题干及排序选项做精确比较，保留原始顺序另查答案。以字符二元组 Jaccard 排序全部题对，复核前十及另有疑点者。版式、截图、重排、修订、跨卷出现不增逻辑题。图像语义和深度改写仍需人工判断。

首次修订 before 为空，after 为排序键紧凑 UTF-8 JSON 的 SHA-256。原件另存。修订时保留旧快照和旧审查，追加新 UUID、父修订及前后指纹，逐项重做 review-history。字段、来源、答案、解析、分值、AI 工作备注、人工身份分列。当前工具只审计首版快照，后续多版须另验祖先链。

score-evidence 按 100 单位每分。unknown 用 null，known_zero 需明确零分证据，known 用正整数单位。DerivedFromParts 仅加总有依据的真实分问。评分细目单列，Custom 只属组卷，冲突保留双方证据并停止确认。此处模式为私人登记，未改变 SCORE-01B。
