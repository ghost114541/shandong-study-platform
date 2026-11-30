use serde::{Deserialize, Serialize};
use std::fmt;

pub const UNITS_PER_POINT: i64 = 100;
pub const MAX_ITEM_UNITS: i64 = 100_000;
pub const MAX_PAPER_UNITS: i64 = 10_000_000;
pub const MAX_PAPER_ITEMS: usize = 500;

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(try_from = "i64", into = "i64")]
pub struct ItemUnits(i64);

impl TryFrom<i64> for ItemUnits {
    type Error = &'static str;

    fn try_from(value: i64) -> Result<Self, Self::Error> {
        (0..=MAX_ITEM_UNITS)
            .contains(&value)
            .then_some(Self(value))
            .ok_or("单项分值必须在 0 至 1000 分之间。")
    }
}

impl From<ItemUnits> for i64 {
    fn from(value: ItemUnits) -> Self {
        value.0
    }
}

impl ItemUnits {
    pub fn parse(input: &str) -> Result<Self, &'static str> {
        const INVALID: &str = "请输入非负十进制分值，最多保留两位有效小数。";
        let (whole, fraction) = match input.trim().split_once('.') {
            Some((whole, fraction)) if !fraction.is_empty() => (whole, fraction),
            Some(_) => return Err(INVALID),
            None => (input.trim(), ""),
        };
        if whole.is_empty()
            || !whole
                .bytes()
                .chain(fraction.bytes())
                .all(|b| b.is_ascii_digit())
        {
            return Err(INVALID);
        }
        let fraction = fraction.trim_end_matches('0');
        let subunits = match fraction.as_bytes() {
            [] => 0,
            [tenths] => i64::from(tenths - b'0') * 10,
            [tenths, hundredths] => i64::from(tenths - b'0') * 10 + i64::from(hundredths - b'0'),
            _ => return Err(INVALID),
        };
        let whole = whole.parse::<i64>().map_err(|_| INVALID)?;
        Self::try_from(
            whole
                .checked_mul(UNITS_PER_POINT)
                .and_then(|units| units.checked_add(subunits))
                .ok_or(INVALID)?,
        )
    }
}

impl fmt::Display for ItemUnits {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&format_score(self.0))
    }
}

pub fn format_score(units: i64) -> String {
    let whole = units / UNITS_PER_POINT;
    match units % UNITS_PER_POINT {
        0 => whole.to_string(),
        fraction if fraction % 10 == 0 => format!("{whole}.{}", fraction / 10),
        fraction => format!("{whole}.{fraction:02}"),
    }
}

pub fn total_paper_score(items: &[ItemUnits]) -> Result<i64, &'static str> {
    if items.len() > MAX_PAPER_ITEMS {
        return Err("组卷最多 500 项。");
    }
    items.iter().try_fold(0i64, |sum, item| {
        sum.checked_add(item.0)
            .filter(|total| *total <= MAX_PAPER_UNITS)
            .ok_or("组卷总分超过 100000 分。")
    })
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ScoreEvidence {
    pub paper_id: String,
    pub paper_file_id: String,
    pub page: u32,
    pub basis: String,
    pub checked_on: String,
    pub method: String,
}

impl ScoreEvidence {
    pub fn is_valid(&self) -> bool {
        let date = self.checked_on.as_bytes();
        let calendar_date = match date {
            [y1, y2, y3, y4, b'-', m1, m2, b'-', d1, d2]
                if [y1, y2, y3, y4, m1, m2, d1, d2]
                    .into_iter()
                    .all(u8::is_ascii_digit) =>
            {
                let year = self.checked_on[..4].parse::<u32>().unwrap_or_default();
                let month = self.checked_on[5..7].parse::<u32>().unwrap_or_default();
                let day = self.checked_on[8..].parse::<u32>().unwrap_or_default();
                let days = match month {
                    2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
                    2 => 28,
                    4 | 6 | 9 | 11 => 30,
                    1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
                    _ => 0,
                };
                year > 0 && (1..=days).contains(&day)
            }
            _ => false,
        };
        calendar_date
            && self.page > 0
            && [
                &self.paper_id,
                &self.paper_file_id,
                &self.basis,
                &self.method,
            ]
            .into_iter()
            .all(|value| !value.trim().is_empty())
    }
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(tag = "state", rename_all = "snake_case", deny_unknown_fields)]
pub enum OriginalScore {
    Unknown,
    Known {
        score_units: ItemUnits,
        evidence: ScoreEvidence,
    },
    KnownZero {
        evidence: ScoreEvidence,
    },
    HistoricalPositive {
        stored_points: u32,
    },
    HistoricalZero,
    HistoricalPlaceholder {
        stored_points: u32,
        evidence: ScoreEvidence,
    },
}

impl OriginalScore {
    pub fn from_legacy(points: u32) -> Self {
        if points == 0 {
            Self::HistoricalZero
        } else {
            Self::HistoricalPositive {
                stored_points: points,
            }
        }
    }

    pub fn historical_units(&self) -> Option<i64> {
        match self {
            Self::HistoricalPositive { stored_points }
            | Self::HistoricalPlaceholder { stored_points, .. } => {
                i64::from(*stored_points).checked_mul(UNITS_PER_POINT)
            }
            Self::HistoricalZero => Some(0),
            _ => None,
        }
    }

    pub(super) fn validate(&self) -> bool {
        match self {
            Self::Known {
                score_units,
                evidence,
            } => score_units.0 > 0 && evidence.is_valid(),
            Self::KnownZero { evidence } | Self::HistoricalPlaceholder { evidence, .. } => {
                evidence.is_valid()
            }
            Self::HistoricalPositive { stored_points } => *stored_points > 0,
            _ => true,
        }
    }

    pub fn known_units(&self) -> Option<ItemUnits> {
        match self {
            Self::Known { score_units, .. } => Some(*score_units),
            Self::KnownZero { .. } => Some(ItemUnits(0)),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(tag = "source", rename_all = "snake_case", deny_unknown_fields)]
pub enum EffectiveScore {
    Original { score_units: ItemUnits },
    DerivedFromParts { score_units: ItemUnits },
    Custom { score_units: ItemUnits },
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{ExactRevisionContent, RevisionContent};
    use serde_json::json;

    #[test]
    fn score_b_p1_01_shared_part_contract() {
        let cases: Vec<serde_json::Value> =
            serde_json::from_str(include_str!("../../../tests/exact-score-part-cases.json"))
                .unwrap();
        let evidence = json!({
            "paper_id": "synthetic-paper", "paper_file_id": "synthetic-version",
            "page": 1, "basis": "Synthetic rubric", "checked_on": "2024-02-29", "method": "fixture"
        });
        let original = |units: &serde_json::Value| match units.as_i64() {
            None => json!({"state":"unknown"}),
            Some(0) => json!({"state":"known_zero","evidence":evidence}),
            Some(units) => json!({"state":"known","score_units":units,"evidence":evidence}),
        };
        let doc = json!({"type":"doc","content":[{"type":"paragraph"}]});
        for case in cases {
            let parts: Vec<_> = case["parts"].as_array().unwrap().iter().enumerate()
                .map(|(index, units)| json!({"id": index.to_string(), "prompt":doc, "original_score": original(units)}))
                .collect();
            let payload = json!({
                "schema_version":3, "question_type":"synthetic",
                "original_score":original(&case["whole"]), "stem":doc, "parts":parts,
                "parts_cover_total":case["covers"].as_bool().unwrap_or(true)
            });
            let draft: ExactRevisionContent = serde_json::from_value(payload.clone()).unwrap();
            let result = ExactRevisionContent::from_json(&payload.to_string());
            let valid = case["valid"].as_bool().unwrap();
            assert_eq!(draft.validate(true).is_ok(), valid, "{}", case["name"]);
            assert_eq!(result.is_ok(), valid, "{}", case["name"]);
            if let Ok(content) = result {
                let observed: Vec<_> = content
                    .parts
                    .iter()
                    .map(|part| part.original_score.known_units().map(i64::from))
                    .collect();
                assert_eq!(json!(observed), case["parts"], "{}", case["name"]);
                assert_eq!(
                    json!(content.effective_original_total().unwrap()),
                    case["effective"],
                    "{}",
                    case["name"]
                );
            }
        }
    }

    #[test]
    fn decimal_input_and_totals_are_exact_and_bounded() {
        for (input, units, display) in [
            ("7.500", 750, "7.5"),
            ("12.5", 1250, "12.5"),
            ("0.25", 25, "0.25"),
            ("0", 0, "0"),
            ("1000", 100_000, "1000"),
        ] {
            let parsed = ItemUnits::parse(input).unwrap();
            assert_eq!(i64::from(parsed), units);
            assert_eq!(parsed.to_string(), display);
        }
        for input in [
            "",
            " ",
            "-0",
            "+1",
            "7.501",
            "1e2",
            "1.",
            ".25",
            "1x",
            "1000.01",
            "999999999999999999999",
        ] {
            assert!(ItemUnits::parse(input).is_err(), "{input}");
        }
        assert_eq!(
            total_paper_score(
                &[750, 1250, 250, 25].map(|value| ItemUnits::try_from(value).unwrap())
            ),
            Ok(2275)
        );
        assert_eq!(
            total_paper_score(&[ItemUnits(100_000); 100]),
            Ok(10_000_000)
        );
        assert!(total_paper_score(&[ItemUnits(100_000); 101]).is_err());
        assert!(total_paper_score(&[ItemUnits(0); 501]).is_err());
        let legacy = OriginalScore::from_legacy(u32::MAX);
        assert_eq!(legacy.known_units(), None);
        assert_eq!(
            legacy.historical_units().unwrap() * 500,
            214_748_364_750_000
        );
    }

    #[test]
    fn v3_preserves_table_and_derives_only_complete_known_subscores() {
        let evidence = json!({
            "paper_id": "synthetic-paper", "paper_file_id": "synthetic-version",
            "page": 1, "basis": "Synthetic rubric", "checked_on": "2024-02-29", "method": "fixture"
        });
        let known = |units| json!({"state":"known", "score_units":units, "evidence":evidence});
        let paragraph = json!({"type":"paragraph"});
        let doc = json!({"type":"doc", "content":[paragraph]});
        let table = json!({"type":"doc","content":[{"type":"table","content":[
            {"type":"tableRow","content":[{"type":"tableHeader","content":[paragraph]}]}
        ]}]});
        let parts: Vec<_> = [150, 250, 50].iter().enumerate().map(|(index, units)|
            json!({"id":index.to_string(), "prompt":doc, "original_score":known(*units)})).collect();
        let mut payload = json!({
            "schema_version":3, "question_type":"synthetic", "original_score":{"state":"unknown"},
            "stem":table, "parts_cover_total":true, "parts":parts
        });
        let parse =
            |payload: &serde_json::Value| ExactRevisionContent::from_json(&payload.to_string());
        let exact = parse(&payload).unwrap();
        assert_eq!(exact.stem, table);
        assert_eq!(
            exact.effective_original_total().unwrap(),
            Some(EffectiveScore::DerivedFromParts {
                score_units: ItemUnits(450)
            })
        );
        assert!(RevisionContent::from_json(&payload.to_string()).is_err());
        payload["original_score"] = known(451);
        assert!(parse(&payload).is_err());
        payload["original_score"] = known(750);
        payload["parts"][1]["original_score"] = json!({"state":"unknown"});
        assert_eq!(
            parse(&payload).unwrap().effective_original_total().unwrap(),
            Some(EffectiveScore::Original {
                score_units: ItemUnits(750)
            })
        );
        payload["original_score"] = json!({"state":"unknown"});
        assert_eq!(
            parse(&payload).unwrap().effective_original_total().unwrap(),
            None
        );
        payload["original_score"] = json!({"state":"known_zero", "evidence":evidence});
        payload["parts"] = json!([]);
        payload["parts_cover_total"] = json!(false);
        assert_eq!(
            parse(&payload).unwrap().effective_original_total().unwrap(),
            Some(EffectiveScore::Original {
                score_units: ItemUnits(0)
            })
        );
        payload["original_score"]["evidence"]["checked_on"] = json!("2025-02-29");
        assert!(parse(&payload).is_err());
    }
}
