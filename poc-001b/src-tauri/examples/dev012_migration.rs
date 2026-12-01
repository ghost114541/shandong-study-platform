#[path = "../src/library_paths.rs"]
mod library_paths;
#[path = "../src/library_root.rs"]
mod library_root;
#[path = "../src/upgrade_binding.rs"]
mod upgrade_binding;
#[path = "../src/storage.rs"]
mod storage;

use library_root::{LibraryRoot, Phase};
use lopdf::{dictionary, Document, Object, Stream};
use serde_json::{json, Value};
use shandong_poc_001b::db::{
    preflight_backup_space, unpack_backup, Database, DraftToken, DraftWrite, FavoriteCommand,
    ImportPaper, PaperDraft, PaperPoints, PaperSelection, PaperSettings, RevisionContent,
    TrashKind, ValidatedPack, ExactPaperDraft, DATABASE_FILENAME,
};
use std::{
    fs,
    path::{Path, PathBuf},
    time::Instant,
};

const KNOWLEDGE: &str = "dev012-portable-knowledge";
const TRASHED: &str = "dev012-portable-trash";
const DRAFT: &str = "ab37cd49-1a35-4a37-a943-807cb9e02012";

fn paragraph(text: &str) -> Value {
    json!({"type":"paragraph","content":[{"type":"text","text":text}]})
}

fn create_compositions(db: &mut Database) {
    let subjects = [
        "math",
        "chinese",
        "english",
        "physics",
        "chemistry",
        "biology",
        "politics",
        "history",
        "geography",
    ];
    let illustration = db
        .import_attachment(include_bytes!("../icons/icon.png"), Some("image/png"))
        .unwrap();
    let revisions: Vec<i64> = (1..=50).map(|number| {
        let mut stem = vec![
            paragraph(&format!("STEM-{number:03} 原创跨平台试题")),
            json!({"type":"paragraph","content":[
                {"type":"text","text":"行内公式与化学式："},
                {"type":"inlineMath","attrs":{"latex":r"2\mathrm{H_2}+\mathrm{O_2}\to2\mathrm{H_2O}"}}
            ]}),
            json!({"type":"blockMath","attrs":{"latex":r"\int_0^1 x^2\,dx=\frac13"}}),
        ];
        if number % 3 == 0 {
            stem.push(json!({"type":"image","attrs":{"src":format!("attachment:{}", illustration.id),"alt":"原创图示"}}));
        }
        if number == 1 {
            stem.push(paragraph("CJK-CHECK 简体中文检索：试卷、选择、观察、复习。兼容字：神。全角：ＡＢＣ１２３。"));
            for index in 1..=55 {
                stem.push(paragraph(&format!("READ-{index:03} 阅读材料：山间的云雾随气温变化，观测者沿溪记录各处的风向和水位。")));
                if index % 17 == 0 {
                    stem.push(paragraph(&format!("MATH-{index:03} 分页公式")));
                    stem.push(json!({"type":"blockMath","attrs":{"latex":
                        r"\int_{0}^{1} \sqrt{1+x^2}\,dx = \frac{\sqrt{2}+\ln(1+\sqrt{2})}{2}"}}));
                    stem.push(paragraph(&format!("END-MATH-{index:03} 公式后的正文")));
                }
            }
        }
        let attachments = if number % 3 == 0 { vec![&illustration] } else { Vec::new() };
        let content = RevisionContent::from_json(&json!({
            "schema_version":1, "question_type":"解答题", "score":4,
            "stem":{"type":"doc","content":stem},
            "answer":{"type":"doc","content":[paragraph(&format!("ANSWER-{number:03} 原创答案"))]},
            "analysis":{"type":"doc","content":[paragraph("由记录推导结论，并说明适用条件。")]},
            "parts":[
                {"id":"a","score":2,"prompt":{"type":"doc","content":[paragraph(&format!("PART-{number:03}-A 列出已知量。"))]}},
                {"id":"b","score":2,"prompt":{"type":"doc","content":[paragraph(&format!("PART-{number:03}-B 解释结果。"))]}}
            ],
            "attachments":attachments
        }).to_string()).unwrap();
        db.create_question_with_revision(&format!("dev012-mixed-{number:03}"), subjects[(number - 1) % subjects.len()], &content).unwrap()
    }).collect();
    for count in [20, 30, 50] {
        let group = "合成试题";
        let draft = PaperDraft {
            title: format!("DEV-012 原创混合卷 {count}"),
            previous_id: None,
            settings: PaperSettings {
                groups: vec![group.into()],
                ..Default::default()
            },
            items: revisions[..count]
                .iter()
                .map(|&revision_id| PaperSelection {
                    revision_id,
                    points: PaperPoints {
                        group: group.into(),
                        score: 4,
                        part_scores: vec![2, 2],
                    },
                })
                .collect(),
        };
        db.create_composed_paper(&draft).unwrap();
    }
}

fn create_scan(db: &mut Database, path: &Path) {
    let mut pdf = Document::with_version("1.5");
    let pages_root = pdf.new_object_id();
    let raster = image::load_from_memory(include_bytes!("../icons/icon.png"))
        .unwrap()
        .thumbnail_exact(160, 160)
        .into_rgb8();
    let image = pdf.add_object(Stream::new(
        dictionary! {
            "Type" => "XObject", "Subtype" => "Image", "Width" => raster.width(),
            "Height" => raster.height(), "BitsPerComponent" => 8, "ColorSpace" => "DeviceRGB",
        },
        raster.into_raw(),
    ));
    let contents = pdf.add_object(Stream::new(
        dictionary! {},
        b"q 160 0 0 160 60 600 cm /Scan Do Q".to_vec(),
    ));
    let resources = pdf.add_object(dictionary! { "XObject" => dictionary! { "Scan" => image } });
    let pages: Vec<Object> = (0..100)
        .map(|_| {
            Object::Reference(pdf.add_object(dictionary! {
                "Type" => "Page", "Parent" => pages_root, "Contents" => contents,
            }))
        })
        .collect();
    pdf.objects.insert(
        pages_root,
        Object::Dictionary(dictionary! {
            "Type" => "Pages", "Count" => 100, "Kids" => pages, "Resources" => resources,
            "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
        }),
    );
    let catalog = pdf.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_root });
    pdf.trailer.set("Root", catalog);
    pdf.compress();
    pdf.save(path).unwrap();
    let registered = db
        .import_paper_pdf(
            path,
            &ImportPaper {
                paper_id: None,
                title: "DEV-012 原创 100 页扫描样本".into(),
                subject_id: "physics".into(),
                year: None,
                region: None,
                source: None,
                role: "original".into(),
            },
        )
        .unwrap();
    assert_eq!(registered.page_count, 100);
}

fn open(root: &mut LibraryRoot) -> Database {
    root.open_database(
        |db| db.verify_library().map_err(|error| error.message),
        |phase| eprintln!("restore startup: {phase}"),
    )
    .unwrap()
}

fn table(prefix: &str, rows: usize) -> Value {
    let rows = (0..=rows)
        .map(|row| {
            let kind = if row == 0 { "tableHeader" } else { "tableCell" };
            let mut label = paragraph(&format!("{prefix}-{row:03}"));
            label["content"][0]["marks"] = json!([{"type":"bold"}]);
            let detail = if row == 0 {
                paragraph("样本及公式")
            } else {
                json!({"type":"paragraph","content":[
                    {"type":"text","text":"依据实测数据记录位置和时间，并比较变化趋势。".repeat(4)},
                    {"type":"hardBreak"},
                    {"type":"inlineMath","attrs":{"latex":"x^2+12"}}
                ]})
            };
            json!({"type":"tableRow","content":[
                {"type":kind,"content":[label]},
                {"type":kind,"content":[detail]}
            ]})
        })
        .collect::<Vec<_>>();
    json!({"type":"table","content":rows})
}

fn create_table_composition(db: &mut Database) {
    let existing = db
        .list_papers()
        .unwrap()
        .into_iter()
        .find(|paper| paper.title == "DEV-012 原创混合卷 20")
        .unwrap();
    let mut items = db
        .load_paper(&existing.id)
        .unwrap()
        .items
        .into_iter()
        .skip(1)
        .map(|item| PaperSelection {
            revision_id: item.question.revision.id,
            points: item.points,
        })
        .collect::<Vec<_>>();
    let illustration = db
        .import_attachment(include_bytes!("../icons/icon.png"), Some("image/png"))
        .unwrap();
    let doc = |label| json!({"type":"doc","content":[table(label, 2)]});
    let content = RevisionContent::from_json(&json!({
        "schema_version":2, "question_type":"解答题", "score":4,
        "stem":{"type":"doc","content":[table("TABROW", 60),
            {"type":"image","attrs":{"src":format!("attachment:{}", illustration.id),"alt":"原创图示"}}
        ]},
        "answer":doc("TABSOLUTION"), "analysis":doc("TABANALYSIS"),
        "parts":[{"id":"a","score":4,"prompt":doc("TABPART"),"answer":doc("TABPARTANSWER"),"analysis":doc("TABPARTANALYSIS")}],
        "attachments":[illustration]
    }).to_string()).unwrap();
    let revision_id = db
        .create_question_with_revision("dev013-structured-table", "math", &content)
        .unwrap();
    items.insert(
        0,
        PaperSelection {
            revision_id,
            points: PaperPoints {
                group: "合成试题".into(),
                score: 4,
                part_scores: vec![4],
            },
        },
    );
    db.create_composed_paper(&PaperDraft {
        title: "DEV-013 原创表格混合卷 20".into(),
        previous_id: None,
        settings: PaperSettings {
            groups: vec!["合成试题".into()],
            ..Default::default()
        },
        items,
    })
    .unwrap();
}

fn seed(legacy: &Path, destination: &Path, tables: bool) {
    assert_eq!(std::env::consts::OS, "windows");
    let work = tempfile::tempdir().unwrap();
    unpack_backup(legacy, work.path(), &mut |_, _, _| Ok(())).unwrap();
    let mut db = Database::open(&work.path().join(DATABASE_FILENAME)).unwrap();
    create_compositions(&mut db);
    if tables {
        create_table_composition(&mut db);
    }
    create_scan(&mut db, &work.path().join("dev012-scan.pdf"));
    db.create_knowledge_point(KNOWLEDGE, "math", None, "DEV-012 原创自定义知识点")
        .unwrap();
    db.add_knowledge_alias(KNOWLEDGE, "跨平台别名").unwrap();
    let favorite = json!({"kind": "knowledge", "id": KNOWLEDGE});
    let collection = db.favorite_collections().unwrap().remove(0).id;
    db.change_favorites(FavoriteCommand::Add {
        collection,
        targets: vec![serde_json::from_value(favorite.clone()).unwrap()],
    })
    .unwrap();
    db.change_favorites(FavoriteCommand::Mark {
        target: serde_json::from_value(favorite).unwrap(),
        important: true,
    })
    .unwrap();
    db.create_knowledge_point(TRASHED, "math", None, "DEV-012 回收站样本")
        .unwrap();
    db.move_to_trash(TrashKind::Knowledge, TRASHED, "dev012-trash")
        .unwrap();
    db.put_draft(&DraftWrite {
        token: DraftToken {
            id: DRAFT.into(),
            sequence: 1,
        },
        object_type: "question".into(),
        object_id: "dev012-synthetic-draft".into(),
        base_revision: None,
        payload: json!({"field": "stem", "text": "原创自动草稿"}),
        attachments: Vec::new(),
    })
    .unwrap();
    let manifest = db
        .create_backup(destination, "dev012-windows", &mut |_, _, _| Ok(()))
        .unwrap();
    assert_eq!(
        (manifest.schema_version, manifest.platform.as_str()),
        (9, "windows")
    );
    println!("{}", serde_json::to_string_pretty(&manifest).unwrap());
}

const EXACT_QUESTION_DRAFT: &str = "ab37cd49-1a35-4a37-a943-807cb9e02013";
const EXACT_COMPOSITION_DRAFT: &str = "ab37cd49-1a35-4a37-a943-807cb9e02014";

fn install_exact_fixture(db: &mut Database, reexport: &Path) {
    assert_eq!(db.schema_version().unwrap(), 10);
    let pack_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../output/score-01b-remaining/exact-public-synthetic.studyzip");
    let mut pack = ValidatedPack::read(&pack_path).unwrap();
    let preview = db.preview_pack(&pack).unwrap();
    assert_eq!(preview.manifest.protocol_version, 2);
    assert!(preview.conflicts.is_empty() && !preview.already_installed);
    let cancelled = std::sync::atomic::AtomicBool::new(false);
    assert!(!db.install_pack(&mut pack, &cancelled, |_| {}).unwrap().already_installed);
    db.reexport_exact_resource_pack(reexport, &preview.manifest.pack_id, &preview.manifest.pack_version).unwrap();
    assert!(db.preview_pack(&ValidatedPack::read(reexport).unwrap()).unwrap().already_installed);

    let items = [0, 1, 6, 2].map(|index| {
        let id = format!("public-exact-fixture-q{index}");
        let revision = db.current_exact_revision(&id).unwrap().unwrap();
        assert_eq!(revision.source_snapshot.len(), 1);
        json!({"revision_id": revision.id, "group": "fixture"})
    });
    let mut draft = json!({
        "title": "Original exact cross-platform fixture",
        "settings": {"groups":["fixture"],"scope":"","duration_minutes":null,"gap_mm":4,"answer_space_mm":0},
        "mode": "original", "items": items
    });
    let save = |db: &mut Database, draft: &Value| {
        db.save_exact_paper(serde_json::from_value::<ExactPaperDraft>(draft.clone()).unwrap(), None).unwrap()
    };
    assert_eq!(save(db, &draft).total_units(), Some(2275));
    draft["title"] = json!("Practice exact cross-platform fixture");
    draft["mode"] = json!("practice");
    assert_eq!(save(db, &draft).total_units(), None);
    assert!(db.put_draft(&DraftWrite {
        token: DraftToken { id: EXACT_COMPOSITION_DRAFT.into(), sequence: 1 },
        object_type: "composition".into(), object_id: EXACT_COMPOSITION_DRAFT.into(),
        base_revision: None, payload: json!({"exact_composition_version":1,"draft":draft}),
        attachments: Vec::new(),
    }).unwrap());
    assert!(db.put_draft(&DraftWrite {
        token: DraftToken { id: EXACT_QUESTION_DRAFT.into(), sequence: 1 },
        object_type: "question".into(), object_id: "exact-cross-platform-draft".into(),
        base_revision: None, payload: json!({"new_subject":"math", "content":{
            "schema_version":3, "question_type":"fixture", "original_score":{"state":"unknown"},
            "stem":{"type":"doc","content":[paragraph("Original exact question draft")]},
            "parts_cover_total":false,"parts":[]
        }}), attachments: Vec::new(),
    }).unwrap());
    verify_exact_fixture(db);
}

fn verify_exact_fixture(db: &Database) {
    assert_eq!(db.draft_payload(EXACT_QUESTION_DRAFT).unwrap()["content"]["schema_version"], 3);
    assert_eq!(db.draft_payload(EXACT_COMPOSITION_DRAFT).unwrap()["resources"].as_array().unwrap().len(), 4);
    let papers = db.list_exact_papers().unwrap();
    let original = papers.iter().find(|paper| paper.title == "Original exact cross-platform fixture").unwrap();
    let original = db.load_exact_paper(&original.id).unwrap();
    assert_eq!(original.total_units(), Some(2275));
    assert_eq!(original.items.iter().map(|item| i64::from(item.units().unwrap())).collect::<Vec<_>>(), [750, 1250, 250, 25]);
    for item in &original.items {
        assert_eq!(item.score_sources.len(), 1);
    }
}

fn seed_exact(legacy: &Path, output: &Path) {
    assert_eq!(std::env::consts::OS, "windows");
    let lab = tempfile::tempdir().unwrap();
    let source = lab.path().join("source");
    let candidate = lab.path().join("candidate");
    fs::create_dir(&source).unwrap();
    fs::create_dir(&candidate).unwrap();
    unpack_backup(legacy, &source, &mut |_, _, _| Ok(())).unwrap();
    let db = Database::open(&source.join(DATABASE_FILENAME)).unwrap();
    db.prepare_exact_schema_upgrade(&lab.path().join("before.knowbackup"), &candidate,
        "ci-schema9", &mut |_, _, _| Ok(())).unwrap();
    let mut candidate = Database::open(&candidate.join(DATABASE_FILENAME)).unwrap();
    install_exact_fixture(&mut candidate, &output.with_extension("studyzip"));
    let manifest = candidate.create_backup(output, "ci-schema10-windows", &mut |_, _, _| Ok(())).unwrap();
    assert_eq!(manifest.schema_version, 10);
    println!("{}", serde_json::to_string_pretty(&manifest).unwrap());
}

fn restore(archive: &Path, output: &Path, schema: i32) {
    let (source, destination, backup_id) = match std::env::consts::OS {
        "macos" => ("windows", "macos", "dev012-macos"),
        "windows" => ("macos", "windows", "dev012-roundtrip-windows"),
        platform => panic!("This fixture runs on macOS or Windows, not {platform}"),
    };
    let lab = tempfile::tempdir().unwrap();
    let profile = lab.path().join("知卷 DEV-012");
    let mut root = LibraryRoot::lock(&profile).unwrap();
    let empty = open(&mut root);
    assert_eq!(empty.schema_version().unwrap(), 9);
    assert!(empty.questions().unwrap().is_empty());
    drop(empty);

    let start = Instant::now();
    let parent = root.managed_parent().unwrap();
    preflight_backup_space(archive, &parent).unwrap();
    let candidate = root.create_stage(&parent).unwrap();
    root.update(Phase::Staging, None).unwrap();
    let preview = unpack_backup(archive, &candidate, &mut |_, _, _| Ok(())).unwrap();
    assert_eq!(
        (
            preview.manifest.schema_version,
            preview.manifest.platform.as_str()
        ),
        (schema, source)
    );
    root.update(Phase::Verified, None).unwrap();
    root.queue_switch().unwrap();
    drop(root);

    let mut root = LibraryRoot::lock(&profile).unwrap();
    drop(open(&mut root));
    assert_eq!(root.active(), &candidate);
    assert_eq!(
        root.previous(),
        Some(profile.canonicalize().unwrap().as_path())
    );
    assert_eq!(root.phase(), Phase::Complete);
    drop(root);

    let mut root = LibraryRoot::lock(&profile).unwrap();
    let db = open(&mut root);
    assert_eq!(root.active(), &candidate);
    assert_eq!(db.subjects().unwrap().len(), 9);
    if schema == 10 {
        verify_exact_fixture(&db);
    }
    assert_eq!(db.draft_payload(DRAFT).unwrap()["text"], "原创自动草稿");
    assert!(db
        .trash_items()
        .unwrap()
        .iter()
        .any(|row| row.target_id == TRASHED));
    assert!(db
        .diagnostics(&mut |_, _, _| Ok(()))
        .unwrap()
        .issues
        .is_empty());
    let restore_seconds = start.elapsed().as_secs_f64();
    let start = Instant::now();
    let manifest = db
        .create_backup(output, backup_id, &mut |_, _, _| Ok(()))
        .unwrap();
    assert_eq!(
        (manifest.schema_version, manifest.platform.as_str()),
        (schema, destination)
    );
    println!(
        "{}",
        json!({
            "restoreSeconds": restore_seconds,
            "backupSeconds": start.elapsed().as_secs_f64(),
            "inputManifest": preview.manifest,
            "outputManifest": manifest,
        })
    );
}

fn main() {
    let args: Vec<PathBuf> = std::env::args_os().skip(1).map(PathBuf::from).collect();
    let [mode, input, output] = args.as_slice() else {
        panic!("Usage: dev012_migration <seed|seed-tables|seed-exact|restore|restore-exact|install-exact> <input> <output>");
    };
    let input = input.canonicalize().unwrap();
    let output = std::env::current_dir().unwrap().join(output);
    fs::create_dir_all(output.parent().unwrap()).unwrap();
    match mode.to_str() {
        Some("seed") => seed(&input, &output, false),
        Some("seed-tables") => seed(&input, &output, true),
        Some("restore") => restore(&input, &output, 9),
        Some("seed-exact") => seed_exact(&input, &output),
        Some("restore-exact") => restore(&input, &output, 10),
        Some("install-exact") => {
            assert_eq!(std::env::consts::OS, "macos");
            assert!(input.is_dir());
            install_exact_fixture(&mut Database::open(&input.join(DATABASE_FILENAME)).unwrap(), &output);
        }
        _ => panic!("Expected seed or restore"),
    }
}
