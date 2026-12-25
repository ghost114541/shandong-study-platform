use super::{attachments, content, Database, DbError, ErrorKind, Result};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{BTreeSet, HashSet};

fn invalid() -> DbError {
    DbError::new(ErrorKind::InvalidContent, "讲解格式、依赖或状态无效")
}
fn ensure(ok: bool) -> Result<()> {
    if ok {
        Ok(())
    } else {
        Err(invalid())
    }
}
fn token(s: &str) -> bool {
    (1..=96).contains(&s.len())
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"._-".contains(&c))
}
fn parse(s: &str) -> Result<Value> {
    serde_json::from_str(s).map_err(|_| invalid())
}
fn field<'a>(v: &'a Value, k: &str) -> Result<&'a str> {
    v[k].as_str().ok_or_else(invalid)
}
fn safe(n: i64) -> bool {
    (1..=9007199254740991).contains(&n)
}
fn walk(v: &Value, d: u8) -> Result<()> {
    ensure(d <= 20)?;
    match v {
        Value::String(s) => ensure(s.len() <= 32768 && !s.contains('\0'))?,
        Value::Array(a) => {
            for x in a {
                walk(x, d + 1)?
            }
        }
        Value::Object(o) => {
            for x in o.values() {
                walk(x, d + 1)?
            }
        }
        _ => {}
    }
    Ok(())
}
#[derive(Default)]
struct Dependencies {
    assets: BTreeSet<String>,
    examples: Vec<(String, String, i64)>,
    links: Vec<(String, String)>,
}
fn inspect(c: &Connection, id: &str, body: &Value, draft: bool) -> Result<Dependencies> {
    ensure(
        body.to_string().len() <= 1048576
            && body["format"] == 1
            && body.as_object().is_some_and(|o| o.len() == 4),
    )?;
    walk(body, 0)?;
    let title = field(body, "title")?;
    ensure(title.len() <= 512 && (draft || !title.trim().is_empty()))?;
    let blocks = body["blocks"].as_array().ok_or_else(invalid)?;
    let assets = body["images"].as_array().ok_or_else(invalid)?;
    ensure(blocks.len() <= 128 && assets.len() <= 32)?;
    let ids = assets
        .iter()
        .map(|x| x.as_str().ok_or_else(invalid))
        .collect::<Result<HashSet<_>>>()?;
    ensure(ids.len() == assets.len())?;
    let subject: String = c.query_row(
        "SELECT k.subject_id FROM lesson l JOIN knowledge_point k ON k.id=l.node WHERE
                l.id=?",
        [id],
        |r| r.get(0),
    )?;
    let mut deps = Dependencies::default();
    let mut keys = HashSet::new();
    let mut substance = false;
    for b in blocks {
        let key = field(b, "key")?;
        ensure(
            token(key)
                && keys.insert(key)
                && b.get("heading")
                    .is_none_or(|v| v.as_str().is_some_and(|s| s.len() <= 512)),
        )?;
        let kind = field(b, "kind")?;
        let fields: &[&str] = match kind {
            "rich" => &["doc", "role"],
            "inline" => &["stem", "answer", "analysis"],
            "example" => &["question", "pinned"],
            "link" => &["target"],
            _ => return Err(invalid()),
        };
        ensure(b.as_object().unwrap().keys().all(|k| {
            ["key", "heading", "kind"].contains(&k.as_str()) || fields.contains(&k.as_str())
        }))?;
        match kind {
            "rich" | "inline" => {
                if let Some(role) = b.get("role") {
                    ensure(matches!(
                        role.as_str(),
                        Some("concept" | "principle" | "method" | "pitfall" | "general")
                    ))?;
                }
                for k in fields.iter().filter(|x| **x != "role") {
                    let doc = &b[*k];
                    content::validate_documents([Some(doc), None, None], &ids, 2)?;
                    let mut meaningful = false;
                    for node in doc["content"].as_array().ok_or_else(invalid)? {
                        match node["type"].as_str() {
                            Some("image") => {
                                let src = field(&node["attrs"], "src")?
                                    .strip_prefix("attachment:")
                                    .ok_or_else(invalid)?;
                                deps.assets.insert(src.into());
                                meaningful = true
                            }
                            Some("paragraph") => {
                                meaningful |= node["content"].as_array().is_some_and(|a| {
                                    a.iter().any(|v| {
                                        v["type"] == "inlineMath"
                                            || v["text"]
                                                .as_str()
                                                .is_some_and(|s| !s.trim().is_empty())
                                    })
                                })
                            }
                            _ => meaningful = true,
                        }
                    }
                    ensure(draft || kind != "inline" || meaningful)?;
                    substance |= meaningful;
                }
            }
            "example" => {
                let q = field(b, "question")?;
                let p = b["pinned"]
                    .as_i64()
                    .filter(|n| safe(*n))
                    .ok_or_else(invalid)?;
                ensure(c.query_row(
                    "SELECT EXISTS(SELECT 1 FROM question_revision r JOIN question q ON
                q.id=r.question_id WHERE q.subject_id=? AND q.id=? AND r.id=?)",
                    params![subject, q, p],
                    |r| r.get(0),
                )?)?;
                deps.examples.push((key.into(), q.into(), p));
            }
            _ => {
                let target = field(b, "target")?;
                ensure(c.query_row(
                    "SELECT EXISTS(SELECT 1 FROM knowledge_point WHERE subject_id=? AND id=?)",
                    params![subject, target],
                    |r| r.get(0),
                )?)?;
                deps.links.push((key.into(), target.into()));
            }
        }
    }
    ensure(
        (draft || substance)
            && ids.len() == deps.assets.len()
            && ids.iter().all(|s| deps.assets.contains(*s)),
    )?;
    Ok(deps)
}
// Visibility is a live read/write gate. Archived data must survive soft deletion.
fn available(
    c: &Connection,
    store: &attachments::AttachmentStore,
    deps: &Dependencies,
) -> Result<()> {
    for (_, q, r) in &deps.examples {
        let (version, text): (i64, String) = c
            .query_row(
                "SELECT content_version,content_json FROM question_revision r JOIN
                question_members m ON m.original_id=r.question_id JOIN visible_question v ON
                v.id=m.logical_id WHERE r.id=? AND r.question_id=?",
                params![r, q],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?
            .ok_or_else(|| DbError::new(ErrorKind::Missing, "例题修订不可用"))?;
        if version == 3 {
            let exact = super::score_sources::read_exact_revision(c, store, *r)?;
            for item in &exact.content.attachments {
                store.verify_declaration(c, item)?;
            }
        } else {
            let content = super::RevisionContent::from_json(&text)?;
            ensure(i64::from(content.schema_version) == version)?;
            for item in &content.attachments {
                store.verify_declaration(c, item)?;
            }
        }
    }
    for (_, target) in &deps.links {
        ensure(c.query_row(
            "SELECT EXISTS(SELECT 1 FROM visible_knowledge WHERE id=? AND enabled=1)",
            [target],
            |r| r.get(0),
        )?)?;
    }
    Ok(())
}
fn verify_files(
    c: &Connection,
    store: &attachments::AttachmentStore,
    deps: &Dependencies,
) -> Result<()> {
    for a in &deps.assets {
        store.verified(&attachments::registered(c, a)?)?;
    }
    Ok(())
}
fn check_rows(c: &Connection, r: i64, d: &Dependencies) -> Result<()> {
    for (table, n) in [
        ("lesson_image", d.assets.len()),
        ("lesson_example", d.examples.len()),
        ("lesson_link", d.links.len()),
    ] {
        ensure(
            c.query_row(
                &format!("SELECT count(*) FROM {table} WHERE revision=?"),
                [r],
                |row| row.get::<_, i64>(0),
            )? == n as i64,
        )?;
    }
    for a in &d.assets {
        ensure(c.query_row(
            "SELECT EXISTS(SELECT 1 FROM lesson_image i JOIN attachment a ON
                i.asset=a.attachment_id WHERE revision=? AND asset=? AND bytes=a.byte_size)",
            params![r, a],
            |row| row.get(0),
        )?)?;
    }
    for (k, q, p) in &d.examples {
        ensure(c.query_row(
            "SELECT EXISTS(SELECT 1 FROM lesson_example WHERE revision=? AND block=? AND
                question=? AND pinned=?)",
            params![r, k, q, p],
            |row| row.get(0),
        )?)?;
    }
    for (k, t) in &d.links {
        ensure(c.query_row(
            "SELECT EXISTS(SELECT 1 FROM lesson_link WHERE revision=? AND block=? AND
                target=?)",
            params![r, k, t],
            |row| row.get(0),
        )?)?;
    }
    Ok(())
}
fn rows(c: &Connection, sql: &str, args: impl rusqlite::Params) -> Result<Vec<Value>> {
    let mut stmt = c.prepare(sql)?;
    let mut cursor = stmt.query(args)?;
    let mut out = vec![];
    while let Some(r) = cursor.next()? {
        out.push(parse(&r.get::<_, String>(0)?)?);
    }
    Ok(out)
}
const BODY: &str =
    "json_object('format',format,'title',title,'blocks',json(blocks),'images',json(declarations))";
fn revision(
    c: &Connection,
    id: &str,
    r: i64,
    store: Option<&attachments::AttachmentStore>,
) -> Result<Value> {
    let (s, digest): (String, String) = c.query_row(
        &format!(
            "SELECT {BODY},digest FROM lesson_revision JOIN lesson_seal ON revision=id WHERE
                id=? AND lesson=?"
        ),
        params![r, id],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    let b = parse(&s)?;
    ensure(attachments::hash(b.to_string().as_bytes()) == digest)?;
    let d = inspect(c, id, &b, false)?;
    check_rows(c, r, &d)?;
    if let Some(st) = store {
        verify_files(c, st, &d)?;
        available(c, st, &d)?;
    }
    Ok(b)
}
fn head(c: &Connection, id: &str, scope: &str) -> Result<Option<i64>> {
    Ok(c.query_row(
        "SELECT revision FROM lesson_head WHERE lesson=? AND scope=?",
        params![id, scope],
        |r| r.get(0),
    )
    .optional()?)
}
fn session(c: &Connection, t: &str) -> Result<Value> {
    let sql=format!("SELECT
                json_object('id',lesson,'scope',scope,'base',base,'expected',expected_head,'seq',seq,'state',state,'body',{BODY})
                FROM lesson_draft WHERE token=?");
    let mut v = rows(c, &sql, [t])?.pop().ok_or_else(invalid)?;
    let id = field(&v, "id")?;
    let scope = field(&v, "scope")?;
    ensure(token(t) && token(id))?;
    let d = inspect(c, id, &v["body"], true)?;
    let stored = rows(
        c,
        "SELECT json_quote(asset) FROM lesson_draft_image WHERE token=? ORDER BY asset",
        [t],
    )?;
    ensure(json!(stored) == json!(d.assets))?;
    if let Some(base) = v["base"].as_i64() {
        revision(c, id, base, None)?;
    }
    let conflict = json!(head(c, id, scope)?) != v["expected"];
    v["conflict"] = json!(conflict);
    v["token"] = json!(t);
    Ok(v)
}
pub(super) fn scan(c: &Connection) -> Result<()> {
    ensure(!c.query_row(
        "SELECT EXISTS(
 SELECT 1 FROM lesson_revision r JOIN lesson l ON l.id=r.lesson
 WHERE r.scope='public' AND (l.namespace<>'builtin' OR r.base IS NOT
 (SELECT id FROM lesson_revision p WHERE p.lesson=r.lesson AND p.scope='public' AND p.seq=r.seq-1)))
 OR EXISTS(SELECT 1 FROM lesson_draft d JOIN lesson l ON d.lesson=l.id
 WHERE d.scope='public' AND (l.namespace<>'builtin' OR d.base IS NOT d.expected_head))
 OR EXISTS(SELECT 1 FROM lesson_review a WHERE a.previous IS NOT
 (SELECT max(b.id) FROM lesson_review b WHERE b.revision=a.revision AND b.kind=a.kind AND b.id<a.id)
 OR a.checked_on<(SELECT checked_on FROM lesson_review WHERE id=a.previous)
 OR date(a.checked_on,'+0 days') IS NOT a.checked_on OR a.checked_on>date('now')
 OR (a.expires IS NOT NULL AND (date(a.expires,'+0 days') IS NOT a.expires OR a.expires<a.checked_on)))
 OR EXISTS(SELECT 1 FROM lesson_trash WHERE restored<removed)",
        [],
        |r| r.get::<_, bool>(0),
    )?)?;
    ensure(!c.query_row(
        "SELECT EXISTS(SELECT 1 FROM lesson_revision r LEFT JOIN lesson_head h
                USING(lesson,scope) WHERE h.revision IS NULL OR r.id>h.revision OR r.seq<>(SELECT
                count(*) FROM lesson_revision x WHERE x.lesson=r.lesson AND x.scope=r.scope AND
                x.id<=r.id)) OR EXISTS(SELECT 1 FROM lesson l WHERE NOT EXISTS(SELECT 1 FROM
                lesson_head WHERE lesson=l.id) AND NOT EXISTS(SELECT 1 FROM lesson_draft WHERE
                lesson=l.id AND state='active') AND NOT EXISTS(SELECT 1 FROM lesson_trash WHERE lesson=l.id AND restored IS NULL))",
        [],
        |r| r.get::<_, bool>(0),
    )?)?;
    for row in rows(c, "SELECT json_array(lesson,id) FROM lesson_revision", [])? {
        revision(c, row[0].as_str().unwrap(), row[1].as_i64().unwrap(), None)?;
    }
    for t in rows(c, "SELECT json_quote(token) FROM lesson_draft", [])? {
        session(c, t.as_str().unwrap())?;
    }
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RepairSource {
    token: String,
    seq: i64,
}

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
enum Request {
    RepairPreview {
        token: String,
    },
    Start {
        repair: Option<RepairSource>,
        at: Option<String>,
        id: String,
        node: Option<String>,
        scope: String,
        base: Option<i64>,
        expected: Option<i64>,
        token: String,
        body: Value,
    },
    Save {
        token: String,
        seq: i64,
        body: Value,
    },
    Recover {
        token: String,
    },
    Drafts,
    Trash,
    Diagnose {
        token: String,
    },
    Close {
        token: String,
        seq: i64,
    },
    Commit {
        confirmation: Option<super::context::Confirmation>,
        token: String,
        seq: i64,
    },
    List {
        node: String,
    },
    History {
        id: String,
    },
    Read {
        id: String,
        revision: Option<i64>,
        scope: Option<String>,
    },
    Choose {
        id: String,
        scope: String,
    },
    Position {
        id: String,
        position: i64,
    },
    Remove {
        id: String,
        operation: String,
    },
    Restore {
        operation: String,
    },
    Review {
        revision: i64,
        kind: String,
        reviewer: String,
        date: String,
        evidence: String,
        verdict: String,
        expires: Option<String>,
        previous: Option<i64>,
    },
}
fn writable(c: &Connection, id: &str) -> Result<()> {
    ensure(c.query_row(
        "SELECT EXISTS(SELECT 1 FROM lesson l JOIN visible_knowledge k ON k.id=l.node
                WHERE l.id=? AND k.enabled=1 AND NOT EXISTS(SELECT 1 FROM lesson_trash WHERE
                lesson=l.id AND restored IS NULL))",
        [id],
        |r| r.get(0),
    )?)
}
fn dependencies(c: &Connection, store: &attachments::AttachmentStore, v: &Value) -> Result<()> {
    let id = field(v, "id")?;
    let d = inspect(c, id, &v["body"], true)?;
    verify_files(c, store, &d)?;
    // session() checked the sealed base, owner, digest and dependency rows.
    // Live resources are required for the proposed body only.
    available(c, store, &d)
}

fn repair_preview(c: &Connection, store: &attachments::AttachmentStore, t: &str) -> Result<Value> {
    let source = session(c, t)?;
    let id = field(&source, "id")?;
    writable(c, id)?;
    ensure(source["state"] == "active" && source["scope"] == "user")?;
    let mut body = source["body"].clone();
    let deps = inspect(c, id, &body, true)?;
    let mut missing = vec![];
    let mut assets = BTreeSet::new();
    let mut blocks = HashSet::new();
    for a in deps.assets {
        let single = Dependencies {
            assets: BTreeSet::from([a.clone()]),
            ..Default::default()
        };
        if verify_files(c, store, &single).is_err() {
            missing.push(format!("图片 {a}"));
            assets.insert(a);
        }
    }
    for (key, q, r) in deps.examples {
        let single = Dependencies {
            examples: vec![(key.clone(), q.clone(), r)],
            ..Default::default()
        };
        if available(c, store, &single).is_err() {
            missing.push(format!("例题 {q} #{r}（{key}）"));
            blocks.insert(key);
        }
    }
    for (key, target) in deps.links {
        let single = Dependencies {
            links: vec![(key.clone(), target.clone())],
            ..Default::default()
        };
        if available(c, store, &single).is_err() {
            missing.push(format!("知识点 {target}（{key}）"));
            blocks.insert(key);
        }
    }
    body["images"]
        .as_array_mut()
        .ok_or_else(invalid)?
        .retain(|a| !assets.contains(a.as_str().unwrap_or_default()));
    body["blocks"]
        .as_array_mut()
        .ok_or_else(invalid)?
        .retain_mut(|b| {
            if blocks.contains(b["key"].as_str().unwrap_or_default()) {
                return false;
            }
            for k in ["doc", "stem", "answer", "analysis"] {
                if let Some(nodes) = b.get_mut(k).and_then(|doc| doc["content"].as_array_mut()) {
                    nodes.retain(|n| {
                        !n["attrs"]["src"]
                            .as_str()
                            .and_then(|s| s.strip_prefix("attachment:"))
                            .is_some_and(|a| assets.contains(a))
                    });
                    if nodes.is_empty() {
                        nodes.push(json!({"type":"paragraph"}));
                    }
                }
            }
            true
        });
    let base_unavailable = source["base"]
        .as_i64()
        .is_some_and(|r| revision(c, id, r, Some(store)).is_err());
    Ok(
        json!({"source":source,"candidate":body,"missing":missing,"baseUnavailable":base_unavailable}),
    )
}
fn restorable(c: &Connection, store: &attachments::AttachmentStore, id: &str) -> Result<()> {
    if !c.query_row("SELECT EXISTS(SELECT 1 FROM lesson l JOIN visible_knowledge k ON k.id=l.node WHERE l.id=? AND k.enabled=1)",[id],|r|r.get::<_,bool>(0))? {
        return Err(DbError::new(ErrorKind::Missing,"请先恢复并启用知识点"))
    }
    let heads = rows(
        c,
        "SELECT json_quote(revision) FROM lesson_head WHERE lesson=?",
        [id],
    )?;
    if heads.is_empty()
        && !c.query_row(
            "SELECT EXISTS(SELECT 1 FROM lesson_draft WHERE lesson=? AND state='active')",
            [id],
            |r| r.get::<_, bool>(0),
        )?
    {
        return Err(DbError::new(ErrorKind::Missing, "已放弃创建，无正式修订"));
    }
    for n in heads {
        revision(c, id, n.as_i64().ok_or_else(invalid)?, Some(store))?;
    }
    Ok(())
}
fn autosave(
    c: &Connection,
    store: &attachments::AttachmentStore,
    t: &str,
    seq: i64,
    b: &Value,
    trusted: bool,
) -> Result<()> {
    let (id, scope): (String, String) = c.query_row(
        "SELECT lesson,scope FROM lesson_draft WHERE token=?",
        [t],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    writable(c, &id)?;
    ensure(safe(seq) && (trusted || scope == "user"))?;
    let d = inspect(c, &id, b, true)?;
    available(c, store, &d)?;
    verify_files(c, store, &d)?;
    c.execute(
        "UPDATE lesson_draft SET
                seq=?,title=?,blocks=?,declarations=?,saved=CURRENT_TIMESTAMP WHERE token=?",
        params![
            seq,
            b["title"].as_str(),
            b["blocks"].to_string(),
            b["images"].to_string(),
            t
        ],
    )?;
    c.execute("DELETE FROM lesson_draft_image WHERE token=?", [t])?;
    for a in d.assets {
        c.execute("INSERT INTO lesson_draft_image VALUES(?,?)", params![t, a])?;
    }
    Ok(())
}
impl Database {
    pub fn lesson(&mut self, request: Value) -> Result<Value> {
        self.lesson_action(request, false)
    }
    // Native seed installation only. IPC never supplies authority.
    pub(crate) fn lesson_action(&mut self, request: Value, trusted: bool) -> Result<Value> {
        use Request::*;
        ensure(self.schema_version()? == super::migrations::CURRENT_SCHEMA)?;
        walk(&request, 0)?;
        ensure(request.to_string().len() <= 1100000)?;
        let op = serde_json::from_value(request).map_err(|_| invalid())?;
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        let c = &*tx;
        let store = &self.attachment_store;
        let result = match op {
            RepairPreview { token } => repair_preview(c, store, &token)?,
            Start {
                repair,
                at,
                id,
                node,
                scope,
                base,
                expected,
                token: t,
                body,
            } => {
                ensure(
                    token(&id) && token(&t) && (scope == "user" || trusted && scope == "public"),
                )?;
                if let Some(node) = node {
                    let ns = if scope == "public" {
                        "builtin"
                    } else {
                        "local"
                    };
                    c.execute(
                        "INSERT INTO lesson VALUES(?,?,?,?,0)",
                        params![id, node, ns, id],
                    )?;
                }
                writable(c, &id)?;
                ensure(head(c, &id, &scope)? == expected)?;
                if scope == "public" {
                    ensure(
                        base == expected
                            && c.query_row(
                                "SELECT namespace='builtin' FROM lesson WHERE id=?",
                                [&id],
                                |r| r.get(0),
                            )?,
                    )?;
                } else {
                    ensure(
                        base.is_some() || expected.is_none() && head(c, &id, "public")?.is_none(),
                    )?;
                }
                if let Some(point) = &at {
                    ensure(c.query_row(
                        "SELECT node=? FROM lesson WHERE id=?",
                        params![point, id],
                        |row| row.get(0),
                    )?)?;
                }
                if let Some(origin) = repair {
                    let preview = repair_preview(c, store, &origin.token)?;
                    let source = &preview["source"];
                    ensure(
                        scope == "user"
                            && at.is_some()
                            && source["id"] == id
                            && source["seq"] == origin.seq
                            && source["base"] == json!(base)
                            && source["expected"] == json!(expected)
                            && source["conflict"] == false
                            && preview["candidate"] == body
                            && preview["missing"].as_array().is_some_and(|a| !a.is_empty()),
                    )?;
                } else if let Some(r) = base {
                    revision(c, &id, r, Some(store))?;
                }
                let deps = inspect(c, &id, &body, true)?;
                available(c, store, &deps)?;
                verify_files(c, store, &deps)?;
                c.execute("INSERT INTO
                lesson_draft(token,lesson,base,scope,expected_head,seq,state,saved,format,title,declarations,blocks)
                VALUES(?,?,?,?,?,1,'active',CURRENT_TIMESTAMP,1,?,?,?)",params![t,id,base,scope,expected,body["title"].as_str(),body["images"].to_string(),body["blocks"].to_string()])?;
                for a in deps.assets {
                    c.execute("INSERT INTO lesson_draft_image VALUES(?,?)", params![t, a])?;
                }
                session(c, &t)?
            }
            Save { token, seq, body } => {
                autosave(c, store, &token, seq, &body, trusted)?;
                session(c, &token)?
            }
            Recover { token } => {
                let v = session(c, &token)?;
                ensure(v["state"] == "active")?;
                writable(c, field(&v, "id")?)?;
                dependencies(c, store, &v)?;
                v
            }
            Diagnose { token: t } => {
                let mut v=rows(c,"SELECT json_object('id',lesson,'node',node,'seq',seq,'title',title,'token',token) FROM lesson_draft JOIN lesson ON lesson=id WHERE state='active' AND scope='user' AND token=?",[&t])?.pop().ok_or_else(invalid)?;
                let id = field(&v, "id")?;
                let (status, reason) = if writable(c, id).is_err() {
                    ("blocked", "讲解或知识点已回收或停用".to_string())
                } else {
                    match session(c, &t).and_then(|d| {
                        dependencies(c, store, &d)?;
                        Ok(d)
                    }) {
                        Err(e) => ("repair", e.message),
                        Ok(d) => {
                            if d["conflict"] == true {
                                ("conflict", String::new())
                            } else {
                                ("ready", String::new())
                            }
                        }
                    }
                };
                v["status"] = json!(status);
                v["reason"] = json!(reason);
                v
            }
            Trash => {
                let mut items=rows(c,"SELECT json_object('id',l.id,'node',l.node,'topic',k.title,'subject',s.name,'operation',operation,'removed',removed,'restored',restored,'title',coalesce((SELECT title FROM lesson_head h JOIN lesson_revision r ON r.id=h.revision LEFT JOIN lesson_choice p ON p.lesson=h.lesson WHERE h.lesson=l.id ORDER BY h.scope=coalesce(p.scope,'user') DESC LIMIT 1),(SELECT title FROM lesson_draft WHERE lesson=l.id ORDER BY saved DESC LIMIT 1))) FROM lesson_trash t JOIN lesson l ON l.id=t.lesson JOIN knowledge_point k ON k.id=l.node JOIN subject s ON s.id=k.subject_id ORDER BY removed DESC",[])?;
                for item in &mut items {
                    if item["restored"].is_null() {
                        item["reason"] = json!(restorable(c, store, field(item, "id")?)
                            .err()
                            .map(|e| e.message));
                    }
                }
                json!(items)
            }
            Drafts => {
                json!(rows(
                    c,
                    "SELECT json_quote(token) FROM lesson_draft WHERE state='active' AND scope='user' ORDER BY saved
                DESC",
                    []
                )?)
            }
            Close { token, seq } => {
                ensure(c.execute("UPDATE lesson_draft SET state='closed',seq=seq+1 WHERE token=? AND seq=? AND scope='user' AND state='active'",params![token,seq])?==1)?;
                c.execute("INSERT INTO lesson_trash SELECT 'discard-'||lower(hex(randomblob(16))),lesson,CURRENT_TIMESTAMP,NULL FROM lesson_draft d WHERE token=? AND NOT EXISTS(SELECT 1 FROM lesson_head h WHERE h.lesson=d.lesson) AND NOT EXISTS(SELECT 1 FROM lesson_draft a WHERE a.lesson=d.lesson AND state='active') AND NOT EXISTS(SELECT 1 FROM lesson_trash t WHERE t.lesson=d.lesson AND restored IS NULL)",[token])?;
                Value::Null
            }
            Commit { token, seq, confirmation } => {
                let v = session(c, &token)?;
                let id = field(&v, "id")?;
                let scope = field(&v, "scope")?;
                let b = &v["body"];
                writable(c, id)?;
                ensure(v["state"] == "active" && (trusted || scope == "user"))?;
                if v["conflict"] == true || v["seq"] != seq {
                    return Err(DbError::new(ErrorKind::Conflict, "版本已变化，草稿已保留"));
                }
                let d = inspect(c, id, b, false)?;
                available(c, store, &d)?;
                verify_files(c, store, &d)?;
                if !trusted && !d.examples.is_empty() {
                    let ids = d.examples.iter().map(|x| x.2).collect::<Vec<_>>();
                    super::context::verify(c, store, confirmation,
                        &format!("lesson/{token}/{seq}"), &ids)?;
                }
                let next: i64 = c.query_row(
                    "SELECT coalesce(max(seq),0)+1 FROM lesson_revision WHERE lesson=? AND scope=?",
                    params![id, scope],
                    |r| r.get(0),
                )?;
                let external = (scope == "public").then(|| next.to_string());
                c.execute("INSERT INTO
                lesson_revision(lesson,scope,seq,base,external_version,title,format,declarations,blocks,digest,provenance,rights)
                VALUES(?,?,?,?,?,?,1,?,?,?,?,'personal-only')",
 params![id,scope,next,v["base"].as_i64(),external,b["title"].as_str(),b["images"].to_string(),b["blocks"].to_string(),attachments::hash(b.to_string().as_bytes()),scope])?;
                let r = c.last_insert_rowid();
                ensure(safe(r))?;
                for a in &d.assets {
                    c.execute("INSERT INTO lesson_image SELECT ?,attachment_id,byte_size,'personal-only' FROM
                attachment WHERE attachment_id=?",params![r,a])?;
                }
                for (k, q, p) in &d.examples {
                    c.execute(
                        "INSERT INTO lesson_example VALUES(?,?,?,?)",
                        params![r, k, q, p],
                    )?;
                }
                for (k, target) in &d.links {
                    c.execute(
                        "INSERT INTO lesson_link VALUES(?,?,?)",
                        params![r, k, target],
                    )?;
                }
                check_rows(c, r, &d)?;
                c.execute("INSERT INTO lesson_seal VALUES(?)", [r])?;
                revision(c, id, r, Some(store))?;
                c.execute(
                    "INSERT INTO lesson_head VALUES(?,?,?) ON CONFLICT(lesson,scope) DO UPDATE SET
                revision=excluded.revision",
                    params![id, scope, r],
                )?;
                if scope == "user" && next == 1 {
                    c.execute("INSERT INTO lesson_choice VALUES(?,'user') ON CONFLICT(lesson) DO UPDATE SET
                scope='user'",[id])?;
                }
                c.execute(
                    "UPDATE lesson_draft SET state='closed',seq=seq+1 WHERE token=?",
                    [token],
                )?;
                json!(r)
            }
            List { node } => {
                json!(rows(
                    c,
                    "SELECT json_quote(l.id) FROM lesson l JOIN visible_knowledge k ON k.id=l.node
                WHERE node=? AND k.enabled=1 AND EXISTS(SELECT 1 FROM lesson_head WHERE
                lesson=l.id) AND NOT EXISTS(SELECT 1 FROM lesson_trash WHERE lesson=l.id AND
                restored IS NULL) ORDER BY position,l.id",
                    [node]
                )?)
            }
            History { id } => {
                json!(rows(
                    c,
                    "SELECT
                json_object('revision',id,'title',title,'scope',scope,'seq',seq,'base',base) FROM
                lesson_revision JOIN lesson_seal ON revision=id WHERE lesson=? ORDER BY id DESC",
                    [id]
                )?)
            }
            Read {
                id,
                revision: r,
                scope,
            } => {
                writable(c, &id)?;
                let n=match (r,scope){
 (Some(n),None)=>n,(None,Some(s))=>head(c,&id,&s)?.ok_or_else(invalid)?,
 (None,None)=>c.query_row("SELECT revision FROM lesson_head h LEFT JOIN lesson_choice p USING(lesson) WHERE
                lesson=? ORDER BY h.scope=coalesce(p.scope,'user') DESC LIMIT 1",[&id],|row|row.get(0))?,
 _=>return Err(invalid())};
                let b = revision(c, &id, n, Some(store))?;
                let effective=rows(c,"SELECT json_object('kind',kind,'id',id,'status',CASE WHEN expires<date('now') AND
                verdict='pass' THEN 'expired' ELSE verdict END) FROM lesson_review WHERE
                revision=?1 AND id IN(SELECT max(id) FROM lesson_review WHERE revision=?1 GROUP BY
                kind) ORDER BY kind",[n])?;
                let reviews=rows(c,"SELECT
                json_object('id',id,'kind',kind,'date',checked_on,'reviewer',reviewer,'evidence',evidence,'expires',expires,'previous',previous,'verdict',verdict,'status',CASE
                WHEN expires<date('now') AND verdict='pass' THEN 'expired' ELSE verdict END) FROM
                lesson_review WHERE revision=? ORDER BY id DESC",[n])?;
                json!({"revision":n,"body":b,"reviews":reviews,"effective":effective})
            }
            Choose { id, scope } => {
                writable(c, &id)?;
                c.execute(
                    "INSERT INTO lesson_choice VALUES(?,?) ON CONFLICT(lesson) DO UPDATE SET
                scope=excluded.scope",
                    params![id, scope],
                )?;
                Value::Null
            }
            Position { id, position } => {
                writable(c, &id)?;
                c.execute(
                    "UPDATE lesson SET position=? WHERE id=?",
                    params![position, id],
                )?;
                Value::Null
            }
            Remove { id, operation } => {
                writable(c, &id)?;
                ensure(token(&operation))?;
                c.execute(
                    "INSERT INTO lesson_trash VALUES(?,?,CURRENT_TIMESTAMP,NULL)",
                    params![operation, id],
                )?;
                Value::Null
            }
            Restore { operation } => {
                let id: String = c.query_row(
                    "SELECT lesson FROM lesson_trash WHERE operation=?",
                    [&operation],
                    |r| r.get(0),
                )?;
                restorable(c, store, &id)?;
                c.execute(
                    "UPDATE lesson_trash SET restored=CURRENT_TIMESTAMP WHERE operation=?",
                    [operation],
                )?;
                writable(c, &id)?;
                scan(c)?;
                Value::Null
            }
            Review {
                revision,
                kind,
                reviewer,
                date,
                evidence,
                verdict,
                expires,
                previous,
            } => {
                let owner: String = c.query_row(
                    "SELECT lesson FROM lesson_revision WHERE id=?",
                    [revision],
                    |r| r.get(0),
                )?;
                writable(c, &owner)?;
                self::revision(c, &owner, revision, Some(store))?;
                ensure(!reviewer.trim().is_empty() && !evidence.trim().is_empty())?;
                c.execute(
                    "INSERT INTO
                lesson_review(revision,kind,reviewer,checked_on,evidence,verdict,expires,previous)
                VALUES(?,?,?,?,?,?,?,?)",
                    params![revision, kind, reviewer, date, evidence, verdict, expires, previous],
                )?;
                json!(c.last_insert_rowid())
            }
        };
        tx.commit()?;
        Ok(result)
    }
}
