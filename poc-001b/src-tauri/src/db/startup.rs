use super::*;
use rusqlite::{types::Value, OpenFlags};

fn invalid(reason: &str) -> DbError {
    DbError::new(ErrorKind::Integrity, reason)
}

fn validate(c: &Connection) -> Result<i32> {
    let v: i32 = c.pragma_query_value(None, "user_version", |r| r.get(0))?;
    let app: i32 = c.pragma_query_value(None, "application_id", |r| r.get(0))?;
    if app != 0x53484431 {
        return Err(invalid("资源库应用标识不符。"));
    }
    match v {
        1..=8 => {
            return Err(invalid(
                "历史 Schema 1–8 不允许原地升级，请保留原库并检查备份。",
            ))
        }
        9..=11 => (),
        _ => return Err(invalid("未知资源库版本。")),
    }
    migrations::verify_snapshot_schema(c, v)?;
    check_integrity(c, true)?;
    Ok(v)
}

fn close(c: Connection) -> Result<()> {
    c.close().map_err(|(_, e)| DbError::from(e))
}

impl Database {
    /// Production active roots only. Never run migrations on the file.
    pub fn open_active(path: &Path) -> Result<Self> {
        let probe = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let version = validate(&probe)?;
        close(probe)?;
        let connection = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE)?;
        connection.busy_timeout(BUSY_TIMEOUT)?;
        connection.pragma_update(None, "foreign_keys", true)?;
        connection.pragma_update(None, "recursive_triggers", true)?;
        if validate(&connection)? != version {
            return Err(invalid("打开时版本变化。"));
        }
        Self::configured(path, connection)
    }

    pub fn seal_initial(self) -> Result<()> {
        self.verify_library()?;
        let c = self.connection;
        let (busy, log, merged): (i64, i64, i64) =
            c.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?))
            })?;
        if (busy, log, merged) != (0, 0, 0) {
            return Err(invalid("新库日志未完全合并。"));
        }
        let mode: String = c.query_row("PRAGMA journal_mode=DELETE", [], |r| r.get(0))?;
        if mode != "delete" {
            return Err(invalid("无法生成独立快照。"));
        }
        close(c)
    }

    pub fn verify_initial(path: &Path) -> Result<()> {
        let c = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let mode: String = c.query_row("PRAGMA journal_mode", [], |r| r.get(0))?;
        if mode != "delete" || validate(&c)? != 11 {
            return Err(invalid("初始快照不符。"));
        }
        let mut reference = Connection::open_in_memory()?;
        reference.pragma_update(None, "foreign_keys", true)?;
        migrations::migrate(&mut reference, &migrations::current_migrations())?;
        let names = reference
            .prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name")?
            .query_map([], |r| r.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        if names.len() != 57 {
            return Err(invalid("初始表数量不符。"));
        }
        // Only clock-generated columns may vary. Check their format separately.
        for table in names {
            let columns=match table.as_str(){
                "schema_migration"=>"version,name,checksum,datetime(applied_at) IS applied_at",
                "favorite_collection"=>"id,name,sort_order,is_default,strftime('%Y-%m-%dT%H:%M:%fZ',created_at) IS created_at,updated_at IS created_at",
                _=>"*",
            };
            let rows = |db: &Connection| -> Result<Vec<Vec<Value>>> {
                let mut stmt =
                    db.prepare(&format!("SELECT {columns} FROM [{table}] ORDER BY 1"))?;
                let count = stmt.column_count();
                let result = stmt
                    .query_map([], |r| {
                        (0..count)
                            .map(|i| r.get(i))
                            .collect::<rusqlite::Result<Vec<Value>>>()
                    })?
                    .collect::<rusqlite::Result<Vec<_>>>()?;
                Ok(result)
            };
            if rows(&c)? != rows(&reference)? {
                return Err(invalid("初始默认记录不符。"));
            }
        }
        close(reference)?;
        close(c)
    }
}

#[cfg(test)]
#[test]
fn historical_files() {
    for v in 1..=8 {
        let dir = tempfile::tempdir().unwrap().keep();
        let p = dir.join(DATABASE_FILENAME);
        let mut c = Connection::open(&p).unwrap();
        migrations::migrate(&mut c, &migrations::MIGRATIONS[..v]).unwrap();
        close(c).unwrap();
        let before = fs::read(&p).unwrap();
        let result = Database::open_active(&p).err().unwrap();
        assert!(result.message.contains("1–8"));
        assert_eq!(fs::read(&p).unwrap(), before);
        println!("active {v} refused, {} bytes identical", before.len());
    }
}
