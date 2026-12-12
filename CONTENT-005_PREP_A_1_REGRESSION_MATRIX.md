## 2026-12-13 [PREP-A.2 第二检查点](CONTENT-005_PREP_A_2_REPORT.md)

以下源码指纹仅对应 A.1，当前版请查新矩阵。 [测试与保全矩阵](CONTENT-005_PREP_A_2_REGRESSION_MATRIX.md)

以下为历史登记。

# PREP-A.1 回归与外部冻结依据

Windows Python 3.12.0，PyMuPDF 2.2（MuPDF 1.28.6）。在依赖可用的独立 Python 环境中，从仓库根执行。用 Git 中 LF 字节计算 SHA-256。私人目录变量指向新快照，PDF 位于其父目录。

```powershell
python -B -m unittest discover -s tools/prep_a -v
python -B tools/prep_a/audit.py $env:PREP_A1_ROOT b5268cc2adba4a0bff624c23b8ea71c3be0a74f184b2fb660fe5a663fe476494
```

|文件或外部依据|SHA-256|
|---|---|
|audit.py|1f7259482fdb938f2c8e9feab3a77d736886a03c9068418dc91cd8efe5478c5c|
|test_audit.py|043fb62ef343b78d7ac17e2981b6442d488046f7b2e5f450c24c5feef98d7b2d|
|旧登记与原件索引|f71152b94d091547f9b200ee9a7013c6841da68a1f2c4857583faf6cc21f5c43|
|中间清单|922c9a2289e1d214c7556ca1307c50efb3cec486c040883dcbb79a28a60b17eb|
|最终外部清单指纹|b5268cc2adba4a0bff624c23b8ea71c3be0a74f184b2fb660fe5a663fe476494|
|含差异与专项记录的独立索引|372890a3ba7e61fed338dc2e99f8b30dbece8cc7e5f745b6877fcbb5d45b390e|

外部指纹以本次固定提交为信任依据，不能临时从受检清单重算并充当授权值。公开测试只使用动态生成的合成 PDF 和模拟登记。结构负例重封测试清单以单测语义校验，另测原封条被改。实际执行43项全部通过，私人快照另验通过。

|组别|实际覆盖|结果|
|---|---|---|
|R01|有效非空追加版、空集、数量、缺文件、缺行、卷集合、清单及登记摘要|通过|
|R02|仅结论、审核依据与结论缺陷、题文篡改|通过|
|R03|重复题、文件、出现、修订、审核，缺身份、假身份、日期、人工混淆、失联、循环、父摘要、错绑和继承|通过|
|R04|页码零、越界、布尔、文件与位置、未知模式与零、确零、整数、分问、评分细目、求和、Custom|通过|
|合并与原件|提前 NEW 和 PDF 字节篡改|通过|

工具只验证登记、可提取的原文证据及审核结论绑定。不能鉴别冒名签署、自动判断语义正确性或认证版次。未运行正式客户端、CI 或数据库测试。
