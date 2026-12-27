use super::*;
use shandong_poc_001b::db::{unpack_backup, validate_staged_library};
use std::process::Command;

thread_local! { static FAULT:Cell<&'static str>=const {Cell::new("")}; }
pub(super) fn inject(name: &str, root: &LibraryRoot) -> R<()> {
    match (FAULT.get(), name) {
        ("root-race", "publish-control") => write_new(&root.control.join("root.json"), b"foreign"),
        ("db-race", "before-move") => write_new(&root.profile.join(DATABASE_FILENAME), b"foreign"),
        ("mutated", "readback") => {
            fs::write(root.control.join("root.json"), b"wrong").unwrap();
            Ok(())
        }
        (f, n) if f == n => Err(format!("injected {n}")),
        _ => Ok(()),
    }
}
fn lab() -> PathBuf {
    tempfile::Builder::new()
        .prefix("d1b1-")
        .tempdir()
        .unwrap()
        .keep()
        .join("profile")
}
fn open(p: &Path) -> R<(LibraryRoot, Database)> {
    let mut r = LibraryRoot::lock(p)?;
    let db = r.open_database(|db| db.verify_library().map_err(|e| e.message), |_| {})?;
    Ok((r, db))
}
fn interrupt(p: &Path, point: &'static str) {
    FAULT.set(point);
    let err = open(p).err().expect("expected failure");
    FAULT.set("");
    println!("fault={point} stop={err}");
}
fn read_record(p: &Path) -> Record {
    serde_json::from_slice(&fs::read(p.join("data-protection/root.json")).unwrap()).unwrap()
}
fn digest(p: &Path) -> String {
    hex(&Sha256::digest(fs::read(p).unwrap()))
}
#[test]
fn initial() {
    let p = lab();
    let (r, db) = open(&p).unwrap();
    assert_eq!(db.schema_version().unwrap(), 11);
    assert!(matches!(read_record(&p).init, Init::Complete(_)));
    assert!(open(&p).is_err());
    let f = p.join(DATABASE_FILENAME);
    let before = id(&f, false).unwrap();
    drop((db, r));
    let (r, db) = open(&p).unwrap();
    assert_eq!(db.schema_version().unwrap(), 11);
    assert_eq!(before, id(&f, false).unwrap());
    println!(
        "new 11, Complete generation {}, restart same identity",
        read_record(&p).generation
    );
    drop((db, r));
}
#[test]
fn boundaries() {
    for f in [
        "before-building",
        "building",
        "ready",
        "moved",
        "published",
        "complete",
        "root-race",
        "db-race",
        "write",
        "mutated",
    ] {
        let p = lab();
        interrupt(&p, f);
        let db = p.join(DATABASE_FILENAME);
        let root = p.join("data-protection/root.json");
        if matches!(
            f,
            "before-building" | "building" | "root-race" | "write" | "mutated"
        ) {
            assert!(!db.exists());
            assert!(!names(&p).unwrap().iter().any(|n| n.starts_with(".init-")));
        }
        if f == "root-race" {
            assert_eq!(fs::read(&root).unwrap(), b"foreign");
        }
        if f == "db-race" {
            assert_eq!(fs::read(&db).unwrap(), b"foreign");
        }
        if matches!(f, "ready" | "moved" | "published" | "complete") {
            let rec = read_record(&p);
            let (_, db) = open(&p).unwrap();
            assert_eq!(db.schema_version().unwrap(), 11);
            let after = read_record(&p);
            assert_eq!(after.operation, rec.operation);
            assert_eq!(after.generation, 3);
            println!("{f} recovered same operation {}", after.operation);
        } else {
            for _ in 0..2 {
                assert!(open(&p).is_err());
            }
            println!("{f} refused twice");
        }
    }
    for scenario in [
        "stage-altered",
        "target-altered",
        "both-missing",
        "sidecar",
        "partial-log",
    ] {
        let p = lab();
        interrupt(
            &p,
            if scenario == "target-altered" {
                "moved"
            } else {
                "ready"
            },
        );
        let record = read_record(&p);
        let source = p
            .join(format!(".init-{}", record.operation))
            .join(DATABASE_FILENAME);
        let target = p.join(DATABASE_FILENAME);
        let residue = match scenario {
            "stage-altered" => source,
            "target-altered" => target.clone(),
            "both-missing" => {
                let held = p.parent().unwrap().join("held");
                fs::rename(source, &held).unwrap();
                held
            }
            "sidecar" => p.join("study.sqlite3-shm"),
            _ => p.join("data-protection/write-unknown.tmp"),
        };
        if scenario != "both-missing" {
            fs::write(&residue, b"foreign").unwrap();
        }
        let before = digest(&residue);
        for _ in 0..2 {
            assert!(open(&p).is_err());
        }
        assert_eq!(before, digest(&residue));
        assert_eq!(target.exists(), scenario == "target-altered");
        println!("Ready {scenario} refused twice, residue retained {before}");
    }
    for f in ["write", "mutated", "readback"] {
        let p = lab();
        let (mut r, _db) = open(&p).unwrap();
        let parent = r.managed_parent().unwrap();
        FAULT.set(f);
        assert!(r.create_stage(&parent).is_err());
        FAULT.set("");
        assert!(r.ensure_current().is_err());
        assert!(r.update(Phase::Failed, None).is_err());
        println!("active {f} poisoned, write guard closed");
    }
}
#[test]
fn negatives() {
    for f in [
        "empty",
        "resource",
        "wal",
        "missing",
        "deleted",
        "swapped",
        "wrong-op",
        "field",
        "extra",
        "transition",
        "broken",
        "zero",
        "truncated",
        "app",
        "version",
        "history",
        "structure",
        "unknown",
        "sibling",
    ] {
        let p = lab();
        let file = p.join(DATABASE_FILENAME);
        let root = p.join("data-protection/root.json");
        if matches!(f, "empty" | "resource" | "wal" | "unknown") {
            fs::create_dir(&p).unwrap();
            match f {
                "resource" => fs::create_dir(p.join("attachments")).unwrap(),
                "wal" => fs::write(p.join("study.sqlite3-wal"), b"wal").unwrap(),
                "unknown" => {
                    drop(Database::open(&file).unwrap());
                    fs::write(p.join("unknown"), b"?").unwrap()
                }
                _ => (),
            }
        } else if f == "sibling" {
            fs::create_dir(p.with_file_name("profile.knowpaper-libraries")).unwrap();
        } else if matches!(
            f,
            "zero" | "truncated" | "app" | "version" | "history" | "structure"
        ) {
            drop(Database::open(&file).unwrap());
            match f {
                "zero" => fs::write(&file, b"").unwrap(),
                "truncated" => fs::write(&file, b"SQLite format 3").unwrap(),
                _ => rusqlite::Connection::open(&file)
                    .unwrap()
                    .execute_batch(match f {
                        "app" => "PRAGMA application_id=1",
                        "version" => "PRAGMA user_version=99",
                        "structure" => "CREATE TABLE extraneous(id)",
                        _ => "UPDATE schema_migration SET checksum='bad' WHERE version=2",
                    })
                    .unwrap(),
            }
        } else {
            drop(open(&p).unwrap());
            match f {
                "missing" => fs::rename(&file, p.join("retained")).unwrap(),
                "deleted" => fs::rename(&root, p.join("retained")).unwrap(),
                "swapped" => {
                    fs::rename(&root, p.join("retained")).unwrap();
                    fs::copy(p.join("retained"), &root).unwrap();
                }
                "broken" => fs::write(&root, b"{").unwrap(),
                _ => {
                    let mut v = serde_json::to_value(read_record(&p)).unwrap();
                    match f {
                        "wrong-op" => v["operation"] = "0".repeat(32).into(),
                        "field" => {
                            v.as_object_mut().unwrap().remove("active");
                        }
                        "extra" => v["extra"] = true.into(),
                        _ => v["init"]["state"] = "Ready".into(),
                    }
                    fs::write(&root, bytes(&v).unwrap()).unwrap();
                }
            }
        }
        let retained = |d: &Path| -> Vec<_> {
            if !d.is_dir() {
                return vec![];
            }
            names(d)
                .unwrap()
                .into_iter()
                .map(|n| d.join(n))
                .filter(|q| q.is_file())
                .map(|q| (q.clone(), id(&q, false).unwrap(), digest(&q)))
                .collect()
        };
        let old = [retained(&p), retained(&p.join("data-protection"))].concat();
        let present = file.exists();
        for _ in 0..2 {
            assert!(open(&p).is_err(), "{f}");
        }
        assert_eq!(file.exists(), present);
        for (q, i, h) in &old {
            assert_eq!(id(q, false).unwrap(), *i);
            assert_eq!(digest(q), *h);
        }
        println!(
            "refused twice {f}, retained {} original file identities and sha256 {:?}",
            old.len(),
            old.iter().map(|x| &x.2).collect::<Vec<_>>()
        );
    }
}

#[test]
fn compatibility() {
    for v in [0, 1, 2] {
        let p = lab();
        let f = p.join(DATABASE_FILENAME);
        drop(Database::open(&f).unwrap());
        if v > 0 {
            let c = p.join("data-protection");
            fs::create_dir(&c).unwrap();
            write_new(
                &c.join("root.json"),
                &bytes(&super::initial(&p.canonicalize().unwrap(), v)).unwrap(),
            )
            .unwrap();
        }
        let before = digest(&f);
        for _ in 0..2 {
            let (_, db) = open(&p).unwrap();
            assert_eq!(db.schema_version().unwrap(), 9);
        }
        assert_eq!(before, digest(&f));
        println!("legacy journal={v} existing 9 identical {before}");
    }
    let p = lab();
    let parent = p.parent().unwrap();
    let mut cb = |_: &str, _: u64, _: u64| Ok(());
    let archive = parent.join("test.knowbackup");
    let (mut r, db) = open(&p).unwrap();
    let first = read_record(&p);
    db.create_backup(&archive, "synthetic", &mut cb).unwrap();
    drop(db);
    for action in [
        "restore", "copy", "rollback", "restore9", "upgrade", "rollback",
    ] {
        let db = Database::open_active(&r.active().join(DATABASE_FILENAME)).unwrap();
        if action == "rollback" {
            r.prepare_rollback().unwrap();
            r.queue_switch().unwrap();
        } else {
            let stage = r.create_stage(&r.managed_parent().unwrap()).unwrap();
            r.update(Phase::Staging, None).unwrap();
            if action == "upgrade" {
                let done = db
                    .prepare_exact_schema_upgrade(
                        &upgrade_archive(&stage).unwrap(),
                        &stage,
                        "exact",
                        &mut cb,
                    )
                    .unwrap();
                r.update(Phase::Verified, None).unwrap();
                r.queue_exact_schema_upgrade(&db, &done).unwrap();
            } else {
                match action {
                    "copy" => {
                        let m = db.stage_library(&stage, &mut cb).unwrap();
                        validate_staged_library(&stage, m, &mut cb).unwrap();
                    }
                    "restore9" => {
                        let old = parent.join("old.knowbackup");
                        Database::open(&parent.join("legacy").join(DATABASE_FILENAME))
                            .unwrap()
                            .create_backup(&old, "old", &mut cb)
                            .unwrap();
                        unpack_backup(&old, &stage, &mut cb).unwrap();
                    }
                    _ => {
                        unpack_backup(&archive, &stage, &mut cb).unwrap();
                    }
                }
                r.update(Phase::Verified, None).unwrap();
                r.queue_switch().unwrap();
            }
        }
        let pending = read_record(&p);
        assert_eq!(pending.library.phase, Phase::Pending);
        assert_eq!(pending.version, 3);
        drop((r, db));
        let (next, db) = open(&p).unwrap();
        r = next;
        let rec = read_record(&p);
        assert_eq!(rec.version, 3);
        assert_eq!(rec.init, first.init);
        assert_eq!(rec.operation, first.operation);
        assert_eq!(r.phase(), Phase::Complete, "{:?}", r.error());
        let v = db.schema_version().unwrap();
        assert_eq!(
            v,
            match action {
                "restore9" => 9,
                "upgrade" => 10,
                "rollback" if rec.generation > 25 => 9,
                _ => 11,
            }
        );
        println!(
            "{action} v3 retained operation {}, generation {}, schema {v}",
            rec.operation, rec.generation
        );
        drop(db);
        let f = r.active().join(DATABASE_FILENAME);
        let before = digest(&f);
        drop(r);
        let (again, db) = open(&p).unwrap();
        assert_eq!(db.schema_version().unwrap(), v);
        drop(db);
        assert_eq!(digest(&f), before);
        println!("reopen identical DB sha256 {before}");
        r = again;
    }
}

#[test]
fn processes() {
    const KEY: &str = "D1B1_RACE_DIR";
    if let Some(dir) = std::env::var_os(KEY) {
        let dir = PathBuf::from(dir);
        assert_eq!(
            dir.parent().unwrap().canonicalize().unwrap(),
            std::env::temp_dir().canonicalize().unwrap()
        );
        assert!(dir
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("d1b1-"));
        let i = std::env::var("D1B1_CHILD").unwrap();
        assert!(i == "a" || i == "b");
        write_new(&dir.join(&i), b"ready").unwrap();
        for _ in 0..500 {
            if dir.join("go").exists() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(10));
        }
        assert!(dir.join("go").exists());
        let result = open(&dir.join("profile"));
        if result.is_ok() {
            write_new(&dir.join("winner"), i.as_bytes()).unwrap();
            std::thread::sleep(std::time::Duration::from_millis(1000));
        }
        println!("child {} success={}", std::process::id(), result.is_ok());
        return;
    }
    let p = lab();
    let dir = p.parent().unwrap();
    let mut workers = ["a", "b"].map(|i| {
        Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "library_root::startup::tests::processes",
                "--nocapture",
            ])
            .env(KEY, dir)
            .env("D1B1_CHILD", i)
            .spawn()
            .unwrap()
    });
    for _ in 0..500 {
        if dir.join("a").exists() && dir.join("b").exists() {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(10));
    }
    assert!(dir.join("a").exists() && dir.join("b").exists());
    write_new(&dir.join("go"), b"go").unwrap();
    for child in &mut workers {
        assert!(child.wait().unwrap().success());
    }
    assert!(dir.join("winner").is_file());
    assert_eq!(read_record(&p).generation, 3);
    assert_eq!(open(&p).unwrap().1.schema_version().unwrap(), 11);
}

#[test]
#[ignore = "only with separately verified isolated historical debug reader"]
fn reader_fixture() {
    let name = std::env::var("D1_READER_ID").unwrap();
    let tag = name
        .strip_prefix("org.shandong-study.score-b-test-")
        .unwrap();
    assert!(valid_hex(tag, 8));
    let parent = PathBuf::from(std::env::var_os("APPDATA").unwrap())
        .canonicalize()
        .unwrap();
    let p = parent.join(&name);
    assert!(!exists(&parent.join(format!("{name}.knowpaper-libraries"))).unwrap());
    match std::env::var("D1_READER_PHASE").unwrap().as_str() {
        "existing9" => {
            assert_eq!(names(&p.join("data-protection")).unwrap(), ["profile.lock"]);
            let f = p.join(DATABASE_FILENAME);
            let before = digest(&f);
            let (_, db) = open(&p).unwrap();
            assert_eq!(db.schema_version().unwrap(), 9);
            drop(db);
            assert_eq!(digest(&f), before);
            println!("old-created 9 reopened unchanged {before}");
        }
        f => {
            assert!(!exists(&p).unwrap());
            let fault = [
                "before-building",
                "building",
                "ready",
                "published",
                "complete",
            ]
            .into_iter()
            .find(|x| *x == f)
            .unwrap();
            interrupt(&p, fault);
            if f == "before-building" {
                assert!(!p.join(DATABASE_FILENAME).exists());
                assert!(open(&p).is_err());
            } else {
                assert_eq!(
                    read_record(&p).generation,
                    match f {
                        "building" => 0,
                        "ready" => 1,
                        "published" => 2,
                        _ => 3,
                    }
                );
            }
        }
    }
}
