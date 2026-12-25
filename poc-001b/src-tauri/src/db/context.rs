//! Read-only checks. No inferred answer or durable attestation.
use super::{
    attachments::{hash, AttachmentStore},
    Database, DbError, ErrorKind, Result, RevisionContent,
};
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, BTreeSet},
    time::Instant,
};

macro_rules! pattern {
    ($s:literal) => {{
        static RE: std::sync::LazyLock<regex::Regex> =
            std::sync::LazyLock::new(|| regex::Regex::new($s).unwrap());
        &*RE
    }};
}
fn children(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or_default()
}
fn text(v: &Value) -> String {
    if let Some(t) = v["text"].as_str() {
        return t.into();
    }
    let mut s = String::new();
    for x in children(&v["content"]) {
        s.push_str(&text(x))
    }
    match v["type"].as_str() {
        Some("paragraph" | "hardBreak") => s.push('\n'),
        Some("inlineMath" | "blockMath" | "image") => s.push('\u{fffc}'),
        _ => {}
    }
    s
}
fn labels(s: &str) -> Vec<(String, String)> {
    let marks: Vec<_> = pattern!(r"(?m)(?:^|[ \t　]+)([A-Z])[.．、:：)]")
        .captures_iter(s)
        .collect();
    marks
        .iter()
        .enumerate()
        .map(|(i, m)| {
            let end = marks
                .get(i + 1)
                .map_or(s.len(), |x| x.get(0).unwrap().start());
            (
                m[1].into(),
                s[m.get(0).unwrap().end()..end]
                    .lines()
                    .next()
                    .unwrap_or("")
                    .trim()
                    .into(),
            )
        })
        .collect()
}
fn repeated<T: Ord>(v: &[T]) -> bool {
    v.iter().collect::<BTreeSet<_>>().len() != v.len()
}
#[derive(Serialize, Default, Debug)]
pub struct Findings {
    errors: Vec<String>,
    risks: Vec<String>,
    manual: Vec<String>,
    notes: Vec<String>,
}
fn scope(out: &mut Findings, name: &str, kind: &str, node: &Value, old: &Value, key: &str) {
    let s = text(&node[key]);
    let was = text(&old[key]);
    let a = text(&node["answer"]);
    let a = a.trim();
    let opts = labels(&s);
    let prev = labels(&was);
    let choice = kind.contains("选") || kind.contains("完形") || opts.len() >= 2 || prev.len() >= 2;
    let mut error = |msg: &str| out.errors.push(format!("{name} · {msg}"));
    if choice
        && !(key == "stem"
            && !children(&node["parts"]).is_empty()
            && opts.is_empty()
            && a.is_empty())
    {
        let map: BTreeMap<_, _> = opts.iter().cloned().collect();
        let before: BTreeMap<_, _> = prev.iter().cloned().collect();
        if map.len() != opts.len() {
            error("同一范围选项标签重复")
        }
        // An empty label may introduce a formula, image or next-line option.
        if opts
            .iter()
            .any(|(_, body)| body.is_empty() || body.contains('\u{fffc}'))
        {
            out.manual
                .push(format!("{name} · 逐项核对换行、公式和图片选项"));
        }
        if !prev.is_empty() && opts != prev {
            if map == before
                && map.len() == opts.len()
                && opts.len() == prev.len()
                && opts
                    .iter()
                    .all(|(_, body)| !body.is_empty() && !body.contains('\u{fffc}'))
            {
                out.notes
                    .push(format!("{name} · 带标签整行移动，对应文字未变"))
            } else if map.keys().eq(before.keys()) {
                out.risks
                    .push(format!("{name} · 标签下内容发生交换或改写，请核对答案"))
            } else {
                out.risks.push(format!("{name} · 选项标签增删或变更"))
            }
        }
        if !prev.is_empty() && map.is_empty() && !a.is_empty() {
            out.risks
                .push(format!("{name} · 原有选项全部消失或格式改变"));
        }
        let seven = kind.contains("七选五");
        if seven && map.is_empty() && prev.is_empty() {
            out.manual
                .push(format!("{name} · 未识别七项候选，请对照原文"));
        }
        if seven && map.len() != 7 && (!map.is_empty() || !prev.is_empty()) {
            error("七选五候选数量不为七")
        }
        let simple = pattern!(r"^[A-Z](?:[、,，/ \t\n]*[A-Z])*$").is_match(a);
        let numbered = pattern!(r"^(?:[①-⑳]\s*[A-Z][、,，\s]*)+$").is_match(a);
        // Do not reinterpret a free-form acronym as a single-choice key.
        let ambiguous_word = !seven
            && !kind.contains("多选")
            && a.len() > 1
            && a.bytes().all(|x| x.is_ascii_uppercase());
        if (simple || numbered) && !map.is_empty() && !ambiguous_word {
            let keys: Vec<_> = a.chars().filter(char::is_ascii_uppercase).collect();
            for k in &keys {
                if !map.contains_key(&k.to_string()) {
                    error(&format!("答案引用不存在的选项 {k}"))
                }
            }
            if seven {
                if keys.len() != 5 {
                    error("应选择五项")
                }
                if numbered
                    && a.chars()
                        .filter(|x| ('①'..='⑳').contains(x))
                        .collect::<BTreeSet<_>>()
                        != "①②③④⑤".chars().collect()
                {
                    error("答案空号不匹配")
                }
                if pattern!(r"(?i)at most once|不得重复|不可重复|每项限用一次").is_match(&s)
                    && repeated(&keys)
                {
                    error("违反明示的候选不可复用规则")
                }
            } else {
                if repeated(&keys) {
                    error("答案选项重复")
                }
                if kind.contains("单选") && keys.len() != 1 {
                    error("单选答案数量不为一")
                }
            }
        } else {
            out.manual
                .push(format!("{name} · 无法可靠解析选项或自由文本答案"))
        }
    } else if !a.is_empty() && !kind.contains("填空") {
        out.manual.push(format!("{name} · 自由文本答案需人工判断"))
    }
    let blanks = |t: &str| pattern!(r"[_＿]{2,}").find_iter(t).count();
    if !old.is_null() && blanks(&s) != blanks(&was) {
        out.risks.push(format!(
            "{name} · 空位数量由 {} 变为 {}",
            blanks(&was),
            blanks(&s)
        ))
    }
    if kind.contains("填空") || blanks(&s) > 0 {
        let nums: Vec<_> = pattern!(r"([①-⑳])\s*[_＿]{2,}")
            .captures_iter(&s)
            .map(|m| m[1].to_owned())
            .collect();
        let answers: Vec<_> = pattern!(r"[①-⑳]")
            .find_iter(a)
            .map(|x| x.as_str().to_string())
            .collect();
        if !nums.is_empty() && !answers.is_empty() && nums.len() == blanks(&s) {
            if repeated(&nums)
                || repeated(&answers)
                || nums.iter().collect::<BTreeSet<_>>() != answers.iter().collect()
            {
                error("填空编号与答案编号不一致或重复")
            }
        } else {
            out.manual.push(format!("{name} · 请逐空核对答案编号"))
        }
    }
    if !old.is_null() {
        for (field, label) in [("answer", "答案"), ("analysis", "解析")] {
            if !old[field].is_null() && old[field] != node[field] {
                out.risks
                    .push(format!("{name} · {label}发生变化，请复核对应关系"));
            }
        }
    }
    if !old.is_null() && node[key] != old[key] {
        for (ty, label) in [
            ("image", "图片"),
            ("table", "表格"),
            ("paragraph", "段落"),
            ("blockMath", "独立公式"),
        ] {
            let count = |v: &Value| {
                children(&v[key]["content"])
                    .iter()
                    .filter(|x| x["type"] == ty)
                    .count()
            };
            if count(node) < count(old) {
                out.risks
                    .push(format!("{name} · {label}减少，请对照材料、图表与跨页条件"))
            }
        }
        if opts == prev {
            out.risks.push(format!("{name} · 题面或条件有改动"))
        }
    }
    if pattern!(r"(?m)^(阅读原文|材料一|材料二|实验条件与单位|装置图及图注|观测数据|地图与方向|比例尺|表格与单位|起始页条件|续页条件|必要前文及前问结论|情境材料|任务)：\s*$").is_match(&s) {
        out.risks.push(format!("{name} · 核对提纲标题下是否已补齐正文与图表"));
    }
    if pattern!(r"见图|图中|如图").is_match(&s)
        && !children(&node[key]["content"])
            .iter()
            .any(|b| b["type"] == "image")
    {
        out.risks.push(format!("{name} · 有图示引用，核实是否漏图"))
    }
    if pattern!(r"见上文|前题|上一问|前一问|材料|比例尺|第\s*\d+\s*页").is_match(&s)
    {
        out.manual
            .push(format!("{name} · 对照全文、各页、比例尺及前置条件"))
    }
}
pub fn inspect(v: &Value, old: &Value) -> Findings {
    let mut out = Findings::default();
    let kind = v["question_type"].as_str().unwrap_or("");
    scope(&mut out, "整题", kind, v, old, "stem");
    let parts = children(&v["parts"]);
    let prior = children(&old["parts"]);
    for (i, p) in parts.iter().enumerate() {
        let o = prior
            .iter()
            .find(|x| x["id"] == p["id"])
            .unwrap_or(&Value::Null);
        scope(&mut out, &format!("第 {} 问", i + 1), kind, p, o, "prompt");
    }
    if prior
        .iter()
        .any(|x| !parts.iter().any(|p| p["id"] == x["id"]))
    {
        out.risks.push("小问已删除，请核对剩余引用与编号".into())
    }
    for doc in std::iter::once(&v["stem"])
        .chain(parts.iter().map(|p| &p["prompt"]))
        .chain(
            std::iter::once(v)
                .chain(parts)
                .flat_map(|p| [&p["answer"], &p["analysis"]]),
        )
    {
        for m in pattern!(r"(?:由|根据|引用|见|沿用)第\s*[（(]?(\d+)[）)]?\s*(?:小)?问")
            .captures_iter(&text(doc))
        {
            if !(1..=parts.len()).contains(&m[1].parse().unwrap_or(0)) {
                out.errors.push(format!("引用的第 {} 问不存在", &m[1]))
            }
        }
    }
    out
}

fn fail(msg: &str) -> DbError {
    DbError::new(ErrorKind::Conflict, msg)
}
pub(super) struct Ticket {
    nonce: String,
    digest: String,
    issued: Instant,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Confirmation {
    nonce: String,
    reference: String,
}
fn snapshot(c: &Connection, store: &AttachmentStore, ids: &[i64]) -> Result<Vec<Value>> {
    if ids.is_empty() || ids.len() > 500 {
        return Err(fail("请选择固定修订"));
    }
    ids.iter().map(|id| read_fixed(c, store, *id)).collect()
}

fn read_fixed(c: &Connection, store: &AttachmentStore, id: i64) -> Result<Value> {
    let (q, version, raw, base, latest): (String, i64, String, Option<String>, i64) = c
        .query_row(
            "SELECT r.question_id,r.content_version,r.content_json,b.content_json,h.id
         FROM question_revision r JOIN current_question_revision h ON h.question_id=r.question_id
         LEFT JOIN question_revision b ON b.id=r.base_revision_id AND b.question_id=r.question_id
         WHERE r.id=?",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
        )
        .optional()?
        .ok_or_else(|| fail("固定修订不存在或归属异常"))?;
    let assets = if version == 3 {
        super::score_sources::read_exact_revision(c, store, id)?
            .content
            .attachments
    } else {
        let v = RevisionContent::from_json(&raw)?;
        if i64::from(v.schema_version) != version {
            return Err(fail("版本不一致"));
        }
        v.attachments
    };
    let count: i64 = c.query_row(
        "SELECT count(*) FROM revision_attachment WHERE revision_id=?",
        [id],
        |r| r.get(0),
    )?;
    if count != assets.len() as i64 {
        return Err(fail("附件引用数量异常"));
    }
    for a in assets {
        let linked: bool = c.query_row(
            "SELECT EXISTS(SELECT 1 FROM revision_attachment WHERE revision_id=? AND attachment_id=?)",
            rusqlite::params![id,a.id],|r|r.get(0))?;
        if !linked {
            return Err(fail("附件未绑定修订"));
        }
        store.verify_declaration(c, &a)?;
    }
    let parse = |s: &str| serde_json::from_str::<Value>(s).map_err(|_| fail("修订内容损坏"));
    let content = parse(&raw)?;
    let old = parse(base.as_deref().unwrap_or("null"))?;
    let checks = inspect(&content, &old);
    Ok(
        json!({"id":id,"question":q,"current":latest,"content":content,"previous":old,"checks":checks,"digest":hash(raw.as_bytes())}),
    )
}
fn digest(action: &str, rows: &[Value]) -> String {
    hash(json!([action, rows]).to_string().as_bytes())
}
impl Database {
    pub fn context_snapshot(&mut self, ids: Vec<i64>, action: Option<String>) -> Result<Value> {
        let tx = self.connection.unchecked_transaction()?;
        let rows = snapshot(&tx, &self.attachment_store, &ids)?;
        let mut nonce = None;
        if let Some(action) = action {
            let key: String =
                tx.query_row("SELECT lower(hex(randomblob(24)))", [], |r| r.get(0))?;
            *self
                .attachment_store
                .context_ticket
                .lock()
                .map_err(|_| fail("无法核对"))? = Some(Ticket {
                nonce: key.clone(),
                digest: digest(&action, &rows),
                issued: Instant::now(),
            });
            nonce = Some(key);
        }
        tx.commit()?;
        Ok(json!({"rows":rows,"nonce":nonce}))
    }
}
pub(super) fn verify(
    c: &Connection,
    store: &AttachmentStore,
    proof: Option<Confirmation>,
    action: &str,
    ids: &[i64],
) -> Result<()> {
    let expired = || fail("材料完整性未核实或版本变化，请重新对照可靠依据");
    let t = store
        .context_ticket
        .lock()
        .map_err(|_| expired())?
        .take()
        .ok_or_else(expired)?;
    let p = proof.ok_or_else(expired)?;
    if p.nonce != t.nonce
        || t.issued.elapsed().as_secs() > 1800
        || !(4..=300).contains(&p.reference.trim().chars().count())
    {
        return Err(expired());
    }
    let rows = snapshot(c, store, ids)?;
    for row in &rows {
        if let Some(e) = row["checks"]["errors"][0].as_str() {
            return Err(fail(e));
        }
    }
    if t.digest != digest(action, &rows) {
        return Err(expired());
    }
    Ok(())
}
