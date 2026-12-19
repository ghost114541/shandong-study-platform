# B.1 实施修订 · 原 B 设计归档于下方

网页独立审查 CONDITIONAL PASS 后，R01–R06 已纳入 [实施说明](FINAL-002_B1_SCHEMA_REVIEW.md) 和 [实际迁移](poc-001b/src-tauri/migrations/0011_lessons.sql)。下方历史 SQL 不作为执行输入。稳定主体不可改删，来源按内部权限确定。草稿新增 scope、expected_head 和图片声明，token 固定、序列递增。头指向同篇同范围封存修订，禁止倒退。回收只恢复一次，人工与自动各自串联前驱，审核不继承。10 是精确能力起点，11 是当前支持上限。[事务及接口](FINAL-002_B1_SOURCE_MAP.md) · [合成保全结果](FINAL-002_B1_MIGRATION_PRESERVATION.md)。

# FINAL-002-B · Schema 11 评审草案

**待批，未执行。** [前案](FINAL-002_KNOWLEDGE_DESIGN.md)及 docs/01-srs.md §2.2 FR-KNW-001～007、CNT-002 要求自由栏目、知识关联与完整审核。docs/08-decisions.md 和 docs/10-approval-2026-11-10.md 只批准 DEC-039～041。以下类比试题的规则和讲解计数均请独立审查。

## 兼容判断

poc-001b/src-tauri/migrations/0001_core.sql 的 knowledge_point 只有目录，question_revision 与 verification_record 绑定题。0002_knowledge.sql 加别名、题点关系和检索，0004_attachments.sql 注册内容寻址图片。0009_data_protection.sql 的 edit_draft 只接受 question/composition，trash_item 只接受 question/knowledge/paper。0010_exact_scores.sql 未引入讲解。必须新增版本，禁止借用这些字段、笔记或包成员。以下 SQL 仅置于 Markdown，未接入构建、打开库或迁移器。

## 身份、读写和接口约定

- 每库单用户。lesson.id 用本地 UUID，namespace 为 local 或经验证的发布者空间，source_key 为稳定篇键。node、来源身份创建后只读，按 position、id 排序，默认首篇有已封存修订者。一个节点可有多篇。新建时同事务创建无头主体和首份草稿，无头篇只在恢复入口可见。禁硬删，外键默认 NO ACTION。
- list_lessons(node) 过滤 visible_knowledge、祖先可见性与活动 lesson_trash。read_lesson(id, selector) 支持指定修订、首个公共版本、最新公共、个人或默认。默认先取显式 choice，再 user，再 public。明确选择缺失或损坏则报错。首版由 public seq=1 定位。历史只列已封存行，按 scope、seq 倒序。切换只写 choice，回到自动模式删除偏好。公共导入永远只追加 public、移动该头，不改个人头与偏好。首存个人版同时选择 user。公共更新用个人基线向上追溯的公共祖先判断新版提示。纯本地个人篇无公共入口。
- 格式 1 的 blocks 是有序数组。每项唯一非空 key，可选 heading，严格判别 kind。rich 带 doc:RichDocument 和可选 role（concept/principle/method/pitfall/general），inline 带 stem/answer/analysis 三份 RichDocument，example 带 question 和整数 pinned，link 带 target。只接受已知字段和受限节点、表格、公式、仓库图片；禁止 HTML、网络地址、路径和未知格式。草稿同结构可缺标题或有空正文。正式保存至少一段有实质内容，不能只有链接或空表格。按固定格式规范化键序、UTF-8 和数字表示，保留数组次序，对格式、标题、区块、来源权利及排序后的依赖清单取 SHA-256。图片 ID 自带哈希，另核对字节、媒体类型和权利。哈希用于验真，不限制同文再修订。
- save_lesson_revision 使用 BEGIN IMMEDIATE。读取活动节点、篇、目标 scope、expectedHead（含空值）、expectedBase、草稿 token/seq。公共只从前一公共头续写，个人默认基于个人头，首次可从选定的已封存公共版派生，基于历史另存须显式确认并比较当前头。公共首版、本地个人首版可无基线。每 scope 序号从 1 递增。先验正文和依赖，再插修订、关系，回读逐项比对，插 seal 后按旧头条件更新或首次插头，关闭对应草稿并提交。任何失败回滚，旧草稿保留，冲突展示两版，可另存新篇。公共同键同版本同哈希幂等，异文拒绝。禁止 REPLACE，连接启用外键和 recursive_triggers，防止替换隐式删行绕过触发器。
- 每个 example/link 恰有一行，对应 key 和目标必须相同，复合外键锁定题目归属，服务层再校验同科、可见和内容可解码。图片集合从所有富文档递归提取去重，与关系双向相等。复用 db/attachments.rs 的 verify_declaration、verified，写前暂存并验证，提交前确保文件已安全落盘。失败可能遗留无主文件，先诊断，禁止随失败直接删共享文件。读、恢复、迁移后再算哈希和关系，异常明确定位并禁用完成标志。SQL 保证归属和封存后不可改，语义、封存前集合一致性、无未封存残行及头单调性由唯一写入口与完整性扫描保证。
- record_lesson_review 在事务中验证真实日期、非未来、同类型前驱为最后一条、日期不倒退。依 db/review.rs 的 checked_on、id 倒序取截至当日最后记录，过期不回退，争议追加复核。人工与自动分流，新修订无审核。建议仅按可见公共当前头、内容依赖完整、有效人工通过且无未解争议的唯一篇计 CNT-002，合成、个人和草稿不计。题库计数不变。
- 自动保存沿用 db/drafts.rs 的 active、递增 sequence 和关闭保护。基线创建时固定，事务更新正文及全量草稿图片关系。过期写入拒绝，恢复再验 base、依赖与当前头，缺失保留原稿供修复。草稿引用题和链接按 blocks 扫描保留，禁硬删除所引对象。回收篇先刷新草稿再按 operation 软删，恢复校验依赖、节点及祖先，失败保持隐藏。知识点回收沿用 db/trash.rs 的 move_to_trash/restore_trash，篇随节点隐藏，独立篇墓碑不随之解除。回收题显示引用不可用，恢复仍按原号。历史、草稿（含关闭未清理）、回收、包、原题和备份快照均为保留根，本阶段不开永久清理。

## 升级与恢复方案（批准后）

1. db/migrations.rs 当前 apply 与 upgrade_exact_candidate 分流，verify_snapshot_schema 比较 schema 对象与 schema_migration 历史。保留原 1–10 字节、校验和及 EXACT_SCHEMA=10 的语义，独立注册 11；不能简单递增 EXACT_SCHEMA，db/backup.rs 的 prepare_exact_schema_upgrade 仍依赖 9→10。旧库先按原路径到 10，再显式升级。未知高版本只报不兼容。
2. 仅在独立合成环境演练。暂停写入，先 create_backup 并实际还原验证，记录 application_id、user_version、迁移历史、逐表主键/行数/规范行摘要、所有资源路径相对键/大小/哈希。包含 SCORE-01B 精确分值与来源、历史组卷钉住值、审核、包、草稿和回收。用 hold_upgrade_state 前后复核源未变，独立候选执行。空间不足、忙、缺资源立即中止。
3. 单事务由 migrate 管理 DDL、schema_migration(version,name,checksum) 与 user_version，校验外键和完整性，新增表全空，不改业务行。候选关闭重开，逐表逐文件比对（迁移记录只允许新增 11，备份操作日志单列核对），对比空建 11 的结构。注入中途失败、重复升级、断电重启、来源变化。失败保留原库、备份和证据，不切换。成功才用既有恢复流程切换，保留旧库，禁止旧程序降级写入。
4. 扩展 backup.rs 的 write_backup、stage_library、verify_library、verify_registrations 和资源捕获、诊断、允许版本列表。10 备份先按原规则验证再进候选。11 清单显式标版本，覆盖仅历史/草稿图片，逐项重建校验依赖、选择、基线、审核和墓碑。恢复到第二独立目录、重启读回。若容器不兼容需另审，不能忽略成员。备份与分发协议分开。

## 10 → 11 SQL 草案（未经解析或执行）

```sql
-- REVIEW ONLY. No migration registration. Runner owns the transaction.
CREATE TABLE lesson(
 id TEXT PRIMARY KEY, node TEXT NOT NULL REFERENCES knowledge_point(id) ON DELETE RESTRICT,
 namespace TEXT NOT NULL, source_key TEXT NOT NULL, position INTEGER NOT NULL,
 UNIQUE(namespace,source_key)
) STRICT;
CREATE INDEX lesson_node ON lesson(node,position,id);
CREATE TABLE lesson_revision(
 id INTEGER PRIMARY KEY AUTOINCREMENT, lesson TEXT NOT NULL REFERENCES lesson(id),
 scope TEXT NOT NULL CHECK(scope IN ('public','user')),
 seq INTEGER NOT NULL CHECK(seq>0), base INTEGER, external_version TEXT,
 title TEXT NOT NULL CHECK(length(trim(title))>0),
 format INTEGER NOT NULL CHECK(format=1),
 blocks TEXT NOT NULL CHECK(json_valid(blocks) AND json_type(blocks)='array' AND json_array_length(blocks)>0),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^0-9a-f]*'),
 provenance TEXT NOT NULL, rights TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(lesson,id), UNIQUE(lesson,scope,id), UNIQUE(lesson,scope,seq),
 UNIQUE(lesson,external_version),
 CHECK((scope='public')=(external_version IS NOT NULL)),
 CHECK(base IS NULL OR base<id),
 FOREIGN KEY(lesson,base) REFERENCES lesson_revision(lesson,id)
) STRICT;
CREATE TABLE lesson_seal(
 revision INTEGER PRIMARY KEY REFERENCES lesson_revision(id)
) STRICT;
CREATE TABLE lesson_head(
 lesson TEXT NOT NULL, scope TEXT NOT NULL, revision INTEGER NOT NULL REFERENCES lesson_seal(revision),
 PRIMARY KEY(lesson,scope),
 FOREIGN KEY(lesson,scope,revision) REFERENCES lesson_revision(lesson,scope,id)
) STRICT;
CREATE TABLE lesson_choice(
 lesson TEXT PRIMARY KEY, scope TEXT NOT NULL,
 FOREIGN KEY(lesson,scope) REFERENCES lesson_head(lesson,scope)
) STRICT;
CREATE TABLE lesson_image(
 revision INTEGER NOT NULL REFERENCES lesson_revision(id),
 asset TEXT NOT NULL REFERENCES attachment(attachment_id) ON DELETE RESTRICT,
 bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 5242880), rights TEXT NOT NULL,
 PRIMARY KEY(revision,asset)
) STRICT;
CREATE INDEX lesson_image_ref ON lesson_image(asset);
CREATE TABLE lesson_example(
 revision INTEGER NOT NULL REFERENCES lesson_revision(id), block TEXT NOT NULL,
 question TEXT NOT NULL, pinned INTEGER NOT NULL,
 PRIMARY KEY(revision,block),
 FOREIGN KEY(question,pinned) REFERENCES question_revision(question_id,id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX lesson_question_ref ON lesson_example(question,pinned);
CREATE TABLE lesson_link(
 revision INTEGER NOT NULL REFERENCES lesson_revision(id), block TEXT NOT NULL,
 target TEXT NOT NULL REFERENCES knowledge_point(id) ON DELETE RESTRICT,
 PRIMARY KEY(revision,block)
) STRICT;
CREATE INDEX lesson_link_ref ON lesson_link(target);
CREATE TABLE lesson_review(
 id INTEGER PRIMARY KEY AUTOINCREMENT, revision INTEGER NOT NULL REFERENCES lesson_seal(revision),
 kind TEXT NOT NULL CHECK(kind IN ('human','auto')), reviewer TEXT NOT NULL CHECK(trim(reviewer)<>''),
 checked_on TEXT NOT NULL, evidence TEXT NOT NULL CHECK(trim(evidence)<>''),
 verdict TEXT NOT NULL CHECK(verdict IN ('pass','fail','disputed')),
 expires TEXT CHECK(expires>=checked_on), previous INTEGER CHECK(previous<id),
 UNIQUE(revision,kind,id), FOREIGN KEY(revision,kind,previous) REFERENCES lesson_review(revision,kind,id)
) STRICT;
CREATE INDEX lesson_review_latest ON lesson_review(revision,kind,checked_on DESC,id DESC);
CREATE TABLE lesson_draft(
 token TEXT PRIMARY KEY, lesson TEXT NOT NULL REFERENCES lesson(id), base INTEGER,
 seq INTEGER NOT NULL CHECK(seq>0), state TEXT NOT NULL CHECK(state IN ('active','closed')),
 saved TEXT NOT NULL, format INTEGER NOT NULL CHECK(format=1), title TEXT NOT NULL,
 blocks TEXT NOT NULL CHECK(json_valid(blocks) AND json_type(blocks)='array'),
 FOREIGN KEY(lesson,base) REFERENCES lesson_revision(lesson,id)
) STRICT;
CREATE INDEX lesson_recovery ON lesson_draft(lesson,state,saved);
CREATE TABLE lesson_draft_image(
 token TEXT NOT NULL REFERENCES lesson_draft(token), asset TEXT NOT NULL REFERENCES attachment(attachment_id),
 PRIMARY KEY(token,asset)
) STRICT;
CREATE INDEX lesson_pending_ref ON lesson_draft_image(asset);
CREATE TABLE lesson_trash(
 operation TEXT PRIMARY KEY, lesson TEXT NOT NULL REFERENCES lesson(id),
 removed TEXT NOT NULL, restored TEXT
) STRICT;
CREATE UNIQUE INDEX lesson_hidden ON lesson_trash(lesson) WHERE restored IS NULL;
CREATE TRIGGER lesson_revision_no_update BEFORE UPDATE ON lesson_revision
 BEGIN SELECT RAISE(ABORT,'immutable lesson_revision'); END;
CREATE TRIGGER lesson_revision_no_delete BEFORE DELETE ON lesson_revision
 BEGIN SELECT RAISE(ABORT,'immutable lesson_revision'); END;
CREATE TRIGGER lesson_image_no_update BEFORE UPDATE ON lesson_image
 BEGIN SELECT RAISE(ABORT,'immutable lesson_image'); END;
CREATE TRIGGER lesson_image_no_delete BEFORE DELETE ON lesson_image
 BEGIN SELECT RAISE(ABORT,'immutable lesson_image'); END;
CREATE TRIGGER lesson_image_closed BEFORE INSERT ON lesson_image
 WHEN EXISTS(SELECT 1 FROM lesson_seal WHERE revision=NEW.revision)
 BEGIN SELECT RAISE(ABORT,'sealed lesson'); END;
CREATE TRIGGER lesson_example_no_update BEFORE UPDATE ON lesson_example
 BEGIN SELECT RAISE(ABORT,'immutable lesson_example'); END;
CREATE TRIGGER lesson_example_no_delete BEFORE DELETE ON lesson_example
 BEGIN SELECT RAISE(ABORT,'immutable lesson_example'); END;
CREATE TRIGGER lesson_example_closed BEFORE INSERT ON lesson_example
 WHEN EXISTS(SELECT 1 FROM lesson_seal WHERE revision=NEW.revision)
 BEGIN SELECT RAISE(ABORT,'sealed lesson'); END;
CREATE TRIGGER lesson_link_no_update BEFORE UPDATE ON lesson_link
 BEGIN SELECT RAISE(ABORT,'immutable lesson_link'); END;
CREATE TRIGGER lesson_link_no_delete BEFORE DELETE ON lesson_link
 BEGIN SELECT RAISE(ABORT,'immutable lesson_link'); END;
CREATE TRIGGER lesson_link_closed BEFORE INSERT ON lesson_link
 WHEN EXISTS(SELECT 1 FROM lesson_seal WHERE revision=NEW.revision)
 BEGIN SELECT RAISE(ABORT,'sealed lesson'); END;
CREATE TRIGGER lesson_seal_no_update BEFORE UPDATE ON lesson_seal
 BEGIN SELECT RAISE(ABORT,'immutable lesson_seal'); END;
CREATE TRIGGER lesson_seal_no_delete BEFORE DELETE ON lesson_seal
 BEGIN SELECT RAISE(ABORT,'immutable lesson_seal'); END;
CREATE TRIGGER lesson_review_no_update BEFORE UPDATE ON lesson_review
 BEGIN SELECT RAISE(ABORT,'immutable lesson_review'); END;
CREATE TRIGGER lesson_review_no_delete BEFORE DELETE ON lesson_review
 BEGIN SELECT RAISE(ABORT,'immutable lesson_review'); END;
```
