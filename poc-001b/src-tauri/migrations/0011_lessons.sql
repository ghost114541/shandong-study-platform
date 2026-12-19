-- Schema 11. migrations::migrate owns the transaction.
CREATE TABLE lesson(
 id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 96 AND id NOT GLOB '*[^a-zA-Z0-9._-]*'), node TEXT NOT NULL REFERENCES knowledge_point(id) ON DELETE RESTRICT,
 namespace TEXT NOT NULL CHECK(namespace IN ('local','builtin')),
 source_key TEXT NOT NULL CHECK(length(source_key) BETWEEN 1 AND 96 AND source_key NOT GLOB '*[^a-zA-Z0-9._-]*'), position INTEGER NOT NULL,
 CHECK(source_key=id), UNIQUE(namespace,source_key)
) STRICT;
CREATE INDEX lesson_node ON lesson(node,position,id);
CREATE TABLE lesson_revision(
 id INTEGER PRIMARY KEY AUTOINCREMENT, lesson TEXT NOT NULL REFERENCES lesson(id),
 scope TEXT NOT NULL CHECK(scope IN ('public','user')),
 seq INTEGER NOT NULL CHECK(seq>0), base INTEGER, external_version TEXT,
 title TEXT NOT NULL CHECK(length(trim(title))>0),
 format INTEGER NOT NULL CHECK(format=1),
 declarations TEXT NOT NULL CHECK(json_valid(declarations)), blocks TEXT NOT NULL CHECK(json_valid(blocks) AND json_type(blocks)='array' AND json_array_length(blocks)>0),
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
 question TEXT NOT NULL, pinned INTEGER NOT NULL CHECK(pinned BETWEEN 1 AND 9007199254740991),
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
 scope TEXT NOT NULL CHECK(scope IN ('public','user')), expected_head INTEGER,
 seq INTEGER NOT NULL CHECK(seq>0), state TEXT NOT NULL CHECK(state IN ('active','closed')),
 saved TEXT NOT NULL, format INTEGER NOT NULL CHECK(format=1), title TEXT NOT NULL,
 declarations TEXT NOT NULL CHECK(json_valid(declarations)), blocks TEXT NOT NULL CHECK(json_valid(blocks) AND json_type(blocks)='array'),
 FOREIGN KEY(lesson,scope,expected_head) REFERENCES lesson_revision(lesson,scope,id),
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
 removed TEXT NOT NULL, restored TEXT CHECK(restored IS NULL OR restored>=removed)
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
CREATE TRIGGER lesson_guard_delete BEFORE DELETE ON lesson BEGIN SELECT RAISE(ABORT,'protected history'); END;
CREATE TRIGGER lesson_head_guard_delete BEFORE DELETE ON lesson_head BEGIN SELECT RAISE(ABORT,'protected history'); END;
CREATE TRIGGER lesson_trash_guard_delete BEFORE DELETE ON lesson_trash BEGIN SELECT RAISE(ABORT,'protected history'); END;
CREATE TRIGGER lesson_draft_guard_delete BEFORE DELETE ON lesson_draft BEGIN SELECT RAISE(ABORT,'protected history'); END;

CREATE TRIGGER lesson_identity BEFORE UPDATE OF id,node,namespace,source_key ON lesson
 BEGIN SELECT RAISE(ABORT,'stable identity'); END;
CREATE TRIGGER lesson_head_forward BEFORE UPDATE ON lesson_head
 WHEN NEW.lesson<>OLD.lesson OR NEW.scope<>OLD.scope OR NEW.revision<=OLD.revision
 BEGIN SELECT RAISE(ABORT,'invalid head'); END;
CREATE TRIGGER lesson_restore BEFORE UPDATE ON lesson_trash
 WHEN NEW.operation<>OLD.operation OR NEW.lesson<>OLD.lesson OR NEW.removed<>OLD.removed
 OR OLD.restored IS NOT NULL OR NEW.restored IS NULL OR NEW.restored<OLD.removed
 OR datetime(NEW.restored) IS NOT NEW.restored
 BEGIN SELECT RAISE(ABORT,'invalid restore'); END;
CREATE TRIGGER lesson_remove BEFORE INSERT ON lesson_trash
 WHEN NEW.restored IS NOT NULL OR datetime(NEW.removed) IS NOT NEW.removed
 BEGIN SELECT RAISE(ABORT,'invalid removal'); END;
CREATE TRIGGER lesson_session BEFORE UPDATE ON lesson_draft
 WHEN OLD.state='closed' OR NEW.token<>OLD.token OR NEW.lesson<>OLD.lesson OR NEW.scope<>OLD.scope
 OR NEW.base IS NOT OLD.base OR NEW.expected_head IS NOT OLD.expected_head OR NEW.seq<=OLD.seq
 BEGIN SELECT RAISE(ABORT,'stale draft'); END;
CREATE TRIGGER lesson_audit BEFORE INSERT ON lesson_review
 WHEN NEW.previous IS NOT (SELECT max(id) FROM lesson_review WHERE revision=NEW.revision AND kind=NEW.kind)
 OR date(NEW.checked_on,'+0 days') IS NOT NEW.checked_on OR NEW.checked_on>date('now')
 OR NEW.checked_on<(SELECT checked_on FROM lesson_review WHERE id=NEW.previous)
 OR (NEW.expires IS NOT NULL AND date(NEW.expires,'+0 days') IS NOT NEW.expires)
 BEGIN SELECT RAISE(ABORT,'invalid review chain'); END;
CREATE TRIGGER lesson_draft_asset_no_update BEFORE UPDATE ON lesson_draft_image
 BEGIN SELECT RAISE(ABORT,'replace active draft dependencies as a set'); END;
CREATE TRIGGER lesson_draft_asset_keep BEFORE DELETE ON lesson_draft_image
 WHEN (SELECT state FROM lesson_draft WHERE token=OLD.token)='closed'
 BEGIN SELECT RAISE(ABORT,'closed draft'); END;
CREATE TRIGGER lesson_draft_asset_stop BEFORE INSERT ON lesson_draft_image
 WHEN (SELECT state FROM lesson_draft WHERE token=NEW.token)='closed'
 BEGIN SELECT RAISE(ABORT,'closed draft'); END;
