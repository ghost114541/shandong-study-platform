use super::*;
use serde_json::{json, Value};
use std::{collections::BTreeMap, fs, path::Path, sync::atomic::AtomicBool};
fn count(c: &Connection, sql: &str) -> i64 {
    c.query_row(sql, [], |r| r.get(0)).unwrap()
}
fn digest(b: &[u8]) -> String {
    attachments::hash(b)
}
fn inventory(db: &Database) -> BTreeMap<String, Vec<String>> {
    let c = &db.connection;
    let mut out = BTreeMap::new();
    for name in c
        .prepare("SELECT name FROM sqlite_schema WHERE type='table'")
        .unwrap()
        .query_map([], |r| r.get::<_, String>(0))
        .unwrap()
    {
        let name = name.unwrap();
        let mut st = c.prepare(&format!("SELECT * FROM \"{name}\"")).unwrap();
        let columns = st.column_count();
        let keys: Vec<i64> = c
            .prepare("SELECT cid FROM pragma_table_info(?) WHERE pk>0 ORDER BY pk")
            .unwrap()
            .query_map([&name], |r| r.get(0))
            .unwrap()
            .map(|x| x.unwrap())
            .collect();
        let mut records = vec![];
        let mut cursor = st.query([]).unwrap();
        while let Some(row) = cursor.next().unwrap() {
            let values: Vec<String> = (0..columns)
                .map(|i| {
                    use rusqlite::types::ValueRef::*;
                    match row.get_ref(i).unwrap() {
                        Null => "N".into(),
                        Integer(v) => format!("I{v}"),
                        Real(v) => format!("R{:016x}", v.to_bits()),
                        Text(v) => format!("T{}", digest(v)),
                        Blob(v) => format!("B{}", digest(v)),
                    }
                })
                .collect();
            let key: Vec<_> = if keys.is_empty() {
                values.iter().collect()
            } else {
                keys.iter().map(|i| &values[*i as usize]).collect()
            };
            records.push(format!(
                "{} {}",
                digest(json!(key).to_string().as_bytes()),
                digest(json!(values).to_string().as_bytes())
            ));
        }
        records.sort();
        out.insert(name, records);
    }
    for folder in ["attachments", "paper-pdfs"] {
        let dir = db.attachment_store.base_path().join(folder);
        if !dir.exists() {
            continue;
        }
        for shard in fs::read_dir(dir).unwrap() {
            let shard = shard.unwrap();
            assert!(shard.file_type().unwrap().is_dir());
            for file in fs::read_dir(shard.path()).unwrap() {
                let f = file.unwrap();
                assert!(f.file_type().unwrap().is_file());
                let b = fs::read(f.path()).unwrap();
                out.insert(
                    format!(
                        "{folder}/{}/{}",
                        shard.file_name().to_str().unwrap(),
                        f.file_name().to_str().unwrap()
                    ),
                    vec![format!("{} {}", b.len(), digest(&b))],
                );
            }
        }
    }
    out
}
fn install(db: &mut Database, p: &Path) {
    let mut pack = ValidatedPack::read(p).unwrap();
    println!(
        "PACK {} {}",
        p.file_name().unwrap().to_str().unwrap(),
        digest(&fs::read(p).unwrap())
    );
    db.preview_pack(&pack).unwrap();
    db.install_pack(&mut pack, &AtomicBool::new(false), |_| {})
        .unwrap();
}
fn fresh(root: &Path) -> Database {
    Database::create_lesson_library(&root.join(DATABASE_FILENAME)).unwrap()
}
#[test]
fn preservation() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path();
    let a = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../f2run/run5");
    let archive = a.join("final.knowbackup");
    assert_eq!(
        digest(&fs::read(&archive).unwrap()),
        "2b8b064dbceb2b8dde2b25f299266a521202f02bb928b371dac7385bd005e3cf"
    );
    let src = root.join("source");
    fs::create_dir(&src).unwrap();
    let progress = &mut |_: &str, _: u64, _: u64| Ok(());
    unpack_backup(&archive, &src, progress).unwrap();
    let mut db = Database::open(&src.join(DATABASE_FILENAME)).unwrap();
    assert_eq!(db.schema_version().unwrap(), 10);
    assert_eq!(count(&db.connection, "PRAGMA application_id"), 0x53484431);
    let fixtures = Path::new(env!("CARGO_MANIFEST_DIR")).join("../tests/dev009-fixtures.py");
    assert!(std::process::Command::new("python").args(["-I","-c","import runpy,sys,pathlib;runpy.run_path(sys.argv[1])['make'](pathlib.Path(sys.argv[2]),'small')"]).arg(fixtures).arg(root).status().unwrap().success());
    let v1 = root.join("small.studyzip");
    install(&mut db, &v1);
    let mut table =
        RevisionContent::from_json(include_str!("../../../tests/dev013-table.json")).unwrap();
    table.answer = Some(
        json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"合成答案"}]}]}),
    );
    let r = db
        .create_question_with_revision("table", "math", &table)
        .unwrap();
    db.record_review(
        r,
        ReviewInput {
            reviewer: "tester",
            checked_on: "2025-01-01",
            evidence: "synthetic",
            verdict: Verdict::Passed,
            expires_on: None,
            review_of: None,
        },
    )
    .unwrap();
    db.create_user_knowledge("kid", "math", Some("linear"), "支点", 1)
        .unwrap();
    db.add_knowledge_alias("kid", "别名").unwrap();
    db.create_question_with_revision("bin", "math", &table)
        .unwrap();
    db.move_to_trash(TrashKind::Question, "bin", "bin-op")
        .unwrap();
    db.verify_library().unwrap();
    assert_eq!(
        count(
            &db.connection,
            "SELECT count(distinct content_version) FROM question_revision"
        ),
        3
    );
    for state in ["known", "known_zero", "unknown"] {
        assert!(count(&db.connection,&format!("SELECT count(*) FROM question_revision WHERE json_extract(content_json,'$.original_score.state')='{state}'"))>0);
    }
    assert!(
        count(
            &db.connection,
            "SELECT count(*) FROM favorite_target WHERE important=1"
        ) > 0
    );
    let before = inventory(&db);
    for table in [
        "knowledge_alias",
        "question_revision",
        "verification_record",
        "composition_item",
        "favorite_target",
        "favorite_member",
        "paper_region",
        "attachment",
        "edit_draft",
        "trash_item",
        "pack_version",
    ] {
        assert!(!before[table].is_empty(), "{table}");
    }
    assert_eq!(before["pack_version"].len(), 4);
    let copy = root.join("candidate");
    fs::create_dir(&copy).unwrap();
    let bak = root.join("before.knowbackup");
    db.prepare_lesson_upgrade(&bak, &copy, "before", progress)
        .unwrap();
    let staged = Database::open(&copy.join(DATABASE_FILENAME)).unwrap();
    staged.verify_library().unwrap();
    let after = inventory(&staged);
    for (table, v) in &before {
        if table == "schema_migration" {
            assert_eq!(after[table].len(), 11);
            assert!(v.iter().all(|x| after[table].contains(x)));
            continue;
        }
        if table == "backup_record" {
            assert_eq!(after[table].len(), v.len() + 1);
            assert!(v.iter().all(|x| after[table].contains(x)));
            assert_eq!(
                count(
                    &staged.connection,
                    "SELECT count(*) FROM backup_record WHERE id='before'"
                ),
                1
            );
            continue;
        }
        assert_eq!(v, &after[table], "{table}");
    }
    for (t, v) in &after {
        if !before.contains_key(t) {
            assert!(t.starts_with("lesson") && v.is_empty())
        }
    }
    println!("BEFORE {}", json!(before));
    println!("AFTER {}", json!(after));
    assert_eq!(db.schema_version().unwrap(), 10);
    assert_eq!(staged.schema_version().unwrap(), 11);
    assert_eq!(
        count(&staged.connection, "PRAGMA application_id"),
        0x53484431
    );
    assert!(Database::create_lesson_library(&copy.join(DATABASE_FILENAME)).is_err());
    assert!(staged
        .prepare_lesson_upgrade(&bak, &copy, "repeat", progress)
        .is_err());
    for (id, version) in staged
        .connection
        .prepare("SELECT id,content_version FROM question_revision")
        .unwrap()
        .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)))
        .unwrap()
        .map(|x| x.unwrap())
    {
        if version == 3 {
            assert_eq!(staged.read_exact_revision(id).unwrap().id, id)
        } else {
            assert_eq!(staged.revision(id).unwrap().unwrap().id, id)
        }
    }
    let old = root.join("restored10");
    fs::create_dir(&old).unwrap();
    unpack_backup(&bak, &old, progress).unwrap();
    let mut restored = Database::open(&old.join(DATABASE_FILENAME)).unwrap();
    let orig = inventory(&restored);
    let mut list = migrations::current_migrations();
    list.last_mut().unwrap().sql = "CREATE TABLE partial(x); INSERT INTO missing VALUES(1);";
    assert!(migrations::migrate(&mut restored.connection, &list).is_err());
    assert_eq!(orig, inventory(&restored));
    migrations::verify_snapshot_schema(&restored.connection, 10).unwrap();
    restored
        .connection
        .pragma_update(None, "user_version", 12)
        .unwrap();
    drop(restored);
    assert!(Database::open(&old.join(DATABASE_FILENAME)).is_err());
    let mut new = fresh(root);
    migrations::verify_snapshot_schema(&new.connection, 11).unwrap();
    install(&mut new, &v1);
    for version in ["1.0.0", "1.1.0", "1.2.0"] {
        install(&mut new, &a.join(format!("{version}.studyzip")));
    }
    assert_eq!(
        count(&new.connection, "SELECT count(*) FROM pack_version"),
        4
    );
    new.verify_library().unwrap();
    println!("PASS fresh 11, 10 backup restore, rollback, migration, all revisions, v1 + v2 x3");
}

fn act(db: &mut Database, v: Value) -> Value {
    db.lesson(v).unwrap()
}
fn body(a: &str, r: i64) -> Value {
    let doc = json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"解题方法"}]}]});
    json!({"format":1,"title":"解题","images":[a],"blocks":[
 {"kind":"rich","key":"a","doc":{"type":"doc","content":[{"type":"image","attrs":{"src":format!("attachment:{a}")}}]}},
 {"kind":"inline","key":"b","stem":doc,"answer":doc,"analysis":doc},
 {"kind":"example","key":"c","question":"q","pinned":r},
 {"kind":"link","key":"d","target":"related"}]})
}
fn start(t: &str, base: Option<i64>, b: &Value) -> Value {
    json!({"op":"start","id":"one","scope":"user","token":t,"base":base,"expected":base,"body":b})
}
fn commit(t: &str) -> Value {
    json!({"op":"commit","token":t,"seq":1})
}
#[test]
fn workflow() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let dir = root.join("new");
    fs::create_dir(&dir).unwrap();
    let mut db = fresh(&dir);
    for id in ["topic", "related"] {
        db.create_user_knowledge(id, "math", None, id, 0).unwrap();
    }
    let q = RevisionContent::from_json(include_str!("../../../tests/dev013-table.json")).unwrap();
    let r = db.create_question_with_revision("q", "math", &q).unwrap();
    db.create_question_with_revision("other", "math", &q)
        .unwrap();
    let cross = db
        .create_question_with_revision("cross", "physics", &q)
        .unwrap();
    let mut pics = vec![];
    for i in 1..=8 {
        let mut bytes = std::io::Cursor::new(Vec::new());
        image::DynamicImage::ImageRgb8(image::RgbImage::from_pixel(8, 8, image::Rgb([i, 80, 40])))
            .write_to(&mut bytes, image::ImageFormat::Png)
            .unwrap();
        pics.push(db.import_attachment(bytes.get_ref(), None).unwrap().id);
    }
    let bodies: Vec<_> = pics.iter().map(|a| body(a, r)).collect();
    let mut seed = start("pub", None, &bodies[0]);
    seed["node"] = json!("topic");
    seed["scope"] = json!("public");
    assert!(db.lesson(seed.clone()).is_err());
    db.lesson_action(seed, true).unwrap();
    let list = json!({"op":"list","node":"topic"});
    assert_eq!(act(&mut db, list.clone()), json!([]));
    let p = db
        .lesson_action(commit("pub"), true)
        .unwrap()
        .as_i64()
        .unwrap();
    let mut u = start("u", None, &bodies[1]);
    u["base"] = json!(p);
    act(&mut db, u);
    let user = act(&mut db, commit("u")).as_i64().unwrap();
    let mut last = p;
    for t in ["p2", "p3"] {
        let mut draft = start(t, Some(last), &bodies[1]);
        draft["scope"] = json!("public");
        db.lesson_action(draft, true).unwrap();
        last = db.lesson_action(commit(t), true).unwrap().as_i64().unwrap();
    }
    let read = json!({"op":"read","id":"one"});
    assert_eq!(act(&mut db, read.clone())["revision"], user);
    act(&mut db, json!({"op":"choose","id":"one","scope":"public"}));
    assert_eq!(act(&mut db, read.clone())["revision"], last);
    act(&mut db, json!({"op":"choose","id":"one","scope":"user"}));
    assert_eq!(
        act(&mut db, json!({"op":"read","id":"one","revision":p}))["body"],
        bodies[0]
    );
    assert_eq!(
        act(&mut db, json!({"op":"history","id":"one"}))
            .as_array()
            .unwrap()
            .len(),
        4
    );
    for sql in [
        "UPDATE lesson SET source_key='bad'",
        "DELETE FROM lesson",
        "UPDATE lesson_revision SET title='x'",
        "DELETE FROM lesson_seal",
        "UPDATE lesson_head SET revision=1 WHERE scope='public'",
        "INSERT INTO lesson_link VALUES(1,'more','topic')",
    ] {
        assert!(db.connection.execute(sql, []).is_err(), "{sql}");
    }
    for n in [
        Value::Null,
        json!(0),
        json!(-1),
        json!(9007199254740992i64),
        json!(999),
    ] {
        let mut b = bodies[0].clone();
        b["blocks"][2]["pinned"] = n;
        assert!(db.lesson(start("bad", Some(user), &b)).is_err());
    }
    for (key, value) in [
        ("/blocks/2/question", json!("other")),
        ("/blocks/1/kind", json!("html")),
        (
            "/blocks/0/doc/content/0/attrs/src",
            json!("https://example.invalid"),
        ),
        ("/images", json!([pics[0], pics[1]])),
        ("/blocks/0/doc/content/0/type", json!("script")),
    ] {
        let mut b = bodies[0].clone();
        *b.pointer_mut(key).unwrap() = value;
        assert!(db.lesson(start("bad", Some(user), &b)).is_err());
    }
    let mut bad = body(&pics[0], cross);
    bad["blocks"][2]["question"] = json!("cross");
    assert!(db.lesson(start("cross", Some(user), &bad)).is_err());
    for src in ["file:///tmp/x", "C:/tmp/x", "attachment:unknown"] {
        let mut b = bodies[0].clone();
        b["blocks"][0]["doc"]["content"][0]["attrs"]["src"] = json!(src);
        if src.starts_with("attachment:") {
            b["images"] = json!(["unknown"]);
        }
        assert!(db.lesson(start("bad", Some(user), &b)).is_err());
    }
    for value in [
        json!("<b>raw html</b>"),
        json!({"type":"doc","content":[{"type":"script"}]}),
    ] {
        let mut bad = bodies[1].clone();
        bad["blocks"][1]["answer"] = value;
        assert!(db.lesson(start("invalid", Some(user), &bad)).is_err());
    }
    let hash = &pics[0][7..];
    let file = dir.join("attachments").join(&hash[..2]).join(hash);
    let orig = fs::read(&file).unwrap();
    fs::rename(&file, dir.join("held")).unwrap();
    let history = json!({"op":"read","id":"one","revision":p});
    assert!(db.lesson(history.clone()).is_err());
    fs::write(&file, vec![0; orig.len()]).unwrap();
    assert!(db.lesson(history.clone()).is_err());
    fs::write(&file, orig).unwrap();
    let audit = json!({"op":"review","revision":user,"kind":"human","reviewer":"A","date":"2025-01-03","evidence":"synthetic","verdict":"pass","expires":"2025-01-04"});
    let prior = act(&mut db, audit.clone());
    assert!(db.lesson(audit.clone()).is_err());
    assert_eq!(
        act(&mut db, read.clone())["reviews"][0]["status"],
        "expired"
    );
    let mut old = audit.clone();
    old["previous"] = prior;
    old["date"] = json!("2025-01-02");
    assert!(db.lesson(old.clone()).is_err());
    old["date"] = json!("2025-01-04");
    old["verdict"] = json!("disputed");
    act(&mut db, old);
    let mut auto = audit;
    auto["kind"] = json!("auto");
    act(&mut db, auto);
    for (t, i) in [("win", 1), ("lose", 2), ("discard", 3)] {
        act(&mut db, start(t, Some(user), &bodies[i]));
    }
    act(&mut db, json!({"op":"close","token":"discard","seq":1}));
    act(&mut db, commit("win"));
    assert_eq!(act(&mut db, read.clone())["reviews"], json!([]));
    assert_eq!(
        db.lesson(commit("lose")).unwrap_err().kind,
        ErrorKind::Conflict
    );
    let recover = json!({"op":"recover","token":"lose"});
    assert_eq!(act(&mut db, recover.clone())["conflict"], true);
    let save = |t: &str, n: i64| json!({"op":"save","token":t,"seq":n,"body":bodies[2]});
    act(&mut db, save("lose", 4));
    assert!(db.lesson(save("lose", 3)).is_err());
    assert!(db.lesson(save("win", 8)).is_err());
    let mut bin = start("bin", None, &bodies[4]);
    bin["id"] = json!("bin");
    bin["node"] = json!("topic");
    act(&mut db, bin);
    act(&mut db, commit("bin"));
    act(
        &mut db,
        json!({"op":"remove","id":"bin","operation":"remove"}),
    );
    assert_eq!(act(&mut db, list.clone()), json!(["one"]));
    assert!(db
        .connection
        .execute("DELETE FROM lesson_trash", [])
        .is_err());
    assert!(db
        .connection
        .execute("UPDATE lesson_trash SET restored='2000-01-01 00:00:00'", [])
        .is_err());
    // Synthetic native public seeds without draft rows isolate each retention root.
    // The other five images above exercise the full business path.
    for (name, seq, index) in [
        ("standalone", 1, 5),
        ("standalone", 2, 6),
        ("removed", 1, 7),
    ] {
        let tx = db.connection.transaction().unwrap();
        if seq == 1 {
            tx.execute(
                "INSERT INTO lesson VALUES(?1,'related','builtin',?1,0)",
                [name],
            )
            .unwrap();
        }
        let b = &bodies[index];
        let base: Option<i64> = tx
            .query_row(
                "SELECT max(id) FROM lesson_revision WHERE lesson=?",
                [name],
                |r| r.get(0),
            )
            .unwrap();
        tx.execute("INSERT INTO lesson_revision(lesson,scope,seq,base,external_version,title,format,declarations,blocks,digest,provenance,rights)
                    VALUES(?,'public',?,?,?,'解题',1,?,?,?,'public','personal-only')",
            rusqlite::params![name,seq,base,seq.to_string(),b["images"].to_string(),b["blocks"].to_string(),digest(b.to_string().as_bytes())]).unwrap();
        let rev = tx.last_insert_rowid();
        tx.execute("INSERT INTO lesson_image SELECT ?,attachment_id,byte_size,'personal-only' FROM attachment WHERE attachment_id=?",rusqlite::params![rev,pics[index]]).unwrap();
        tx.execute("INSERT INTO lesson_example VALUES(?,'c','q',?)", [rev, r])
            .unwrap();
        tx.execute("INSERT INTO lesson_link VALUES(?,'d','related')", [rev])
            .unwrap();
        tx.execute("INSERT INTO lesson_seal VALUES(?)", [rev])
            .unwrap();
        tx.execute("INSERT INTO lesson_head VALUES(?,'public',?) ON CONFLICT(lesson,scope) DO UPDATE SET revision=excluded.revision",rusqlite::params![name,rev]).unwrap();
        tx.commit().unwrap();
    }
    act(
        &mut db,
        json!({"op":"remove","id":"removed","operation":"isolated"}),
    );
    db.verify_library().unwrap();
    let before = inventory(&db);
    let bak = root.join("all.knowbackup");
    let progress = &mut |_: &str, _: u64, _: u64| Ok(());
    db.create_backup(&bak, "all", progress).unwrap();
    let second = root.join("second");
    fs::create_dir(&second).unwrap();
    unpack_backup(&bak, &second, progress).unwrap();
    let mut back = Database::open(&second.join(DATABASE_FILENAME)).unwrap();
    back.verify_library().unwrap();
    let after = inventory(&back);
    for (key, v) in &before {
        if key != "backup_record" {
            assert_eq!(v, &after[key], "{key}");
        }
    }
    assert_eq!(after["attachment"].len(), 8);
    assert_eq!(
        after
            .keys()
            .filter(|k| k.starts_with("attachments/"))
            .count(),
        8
    );
    println!("RESTORED {}", json!(after));
    for a in pics {
        back.attachment_store
            .verified(&attachments::registered(&back.connection, &a).unwrap())
            .unwrap();
    }
    assert_eq!(act(&mut back, history)["body"], bodies[0]);
    assert_eq!(act(&mut back, recover)["body"], bodies[2]);
    assert_eq!(
        act(&mut back, json!({"op":"read","id":"one","revision":user}))["effective"][1]["status"],
        "disputed"
    );
    let mut fork = start("fork", Some(user), &bodies[1]);
    fork["expected"] = act(&mut back, read.clone())["revision"].clone();
    act(&mut back, fork);
    let fork_id = act(&mut back, commit("fork"));
    assert_ne!(fork_id, user);
    let restore = json!({"op":"restore","operation":"remove"});
    back.move_to_trash(TrashKind::Knowledge, "topic", "hide")
        .unwrap();
    assert!(back.lesson(restore.clone()).is_err());
    assert_eq!(act(&mut back, list.clone()), json!([]));
    back.restore_trash(count(
        &back.connection,
        "SELECT id FROM trash_item WHERE operation_id='hide'",
    ))
    .unwrap();
    assert_eq!(act(&mut back, list.clone()), json!(["one"]));
    act(&mut back, restore.clone());
    assert!(back.lesson(restore).is_err());
    assert!(back
        .connection
        .execute("UPDATE lesson_trash SET restored=NULL", [])
        .is_err());
    assert_eq!(act(&mut back, list).as_array().unwrap().len(), 2);
    println!(
        "PASS versions, guards, references, reviews, conflicts, trash, eight images, 11 restore"
    );
}
