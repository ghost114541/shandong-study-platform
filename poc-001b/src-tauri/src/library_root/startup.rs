//! Root publication and initial snapshot. Only the two cooperative locks
//! authorize transitions. An ambiguous write poisons this session.
use super::*;
use crate::upgrade_binding::{identity, pinned_open};
use sha2::{Digest, Sha256};
use std::cell::Cell;
type R<T> = Result<T, String>;
const CONFLICT: &str = "资源库控制记录或文件身份冲突。已停止写入，请保留现场。";
fn require(ok: bool) -> R<()> {
    if ok {
        Ok(())
    } else {
        Err(CONFLICT.into())
    }
}
fn bytes<T: Serialize>(value: &T) -> R<Vec<u8>> {
    serde_json::to_vec(value).map_err(|e| e.to_string())
}
fn hex(data: &[u8]) -> String {
    data.iter().map(|b| format!("{b:02x}")).collect()
}
fn exists(p: &Path) -> R<bool> {
    match fs::symlink_metadata(p) {
        Ok(m) => {
            require(!paths::is_alias(&m))?;
            Ok(true)
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(io_error(e)),
    }
}
fn id(p: &Path, dir: bool) -> R<String> {
    if dir {
        paths::directory(p).map_err(io_error)?;
    } else {
        paths::regular_if_present(p).map_err(io_error)?;
    }
    identity(&pinned_open(p, dir, true).map_err(io_error)?).map_err(io_error)
}
fn names(p: &Path) -> R<Vec<String>> {
    let mut list = Vec::new();
    for e in fs::read_dir(p).map_err(io_error)? {
        let e = e.map_err(io_error)?;
        require(!paths::is_alias(
            &fs::symlink_metadata(e.path()).map_err(io_error)?,
        ))?;
        list.push(e.file_name().into_string().map_err(|_| CONFLICT)?);
    }
    list.sort();
    Ok(list)
}
fn write_new(p: &Path, data: &[u8]) -> R<()> {
    let mut f = File::create_new(p).map_err(io_error)?;
    f.write_all(data).map_err(io_error)?;
    f.sync_all().map_err(io_error)
}

#[cfg(windows)]
fn publish(from: &Path, to: &Path, replace: bool) -> R<()> {
    use std::os::windows::ffi::OsStrExt;
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn MoveFileExW(from: *const u16, to: *const u16, flags: u32) -> i32;
    }
    let wide = |p: &Path| p.as_os_str().encode_wide().chain([0]).collect::<Vec<_>>();
    let (a, b) = (wide(from), wide(to));
    // WRITE_THROUGH, never COPY_ALLOWED. Only subsequent control writes replace.
    if unsafe { MoveFileExW(a.as_ptr(), b.as_ptr(), 8 | u32::from(replace)) } == 0 {
        return Err(io_error(io::Error::last_os_error()));
    }
    Ok(())
}
#[cfg(unix)]
fn publish(from: &Path, to: &Path, replace: bool) -> R<()> {
    if replace {
        fs::rename(from, to).map_err(io_error)?;
    } else {
        fs::hard_link(from, to).map_err(io_error)?;
        require(id(from, false)? == id(to, false)?)?;
        fs::remove_file(from).map_err(io_error)?;
    }
    for p in [from, to] {
        File::open(p.parent().ok_or(CONFLICT)?)
            .and_then(|f| f.sync_all())
            .map_err(io_error)?;
    }
    Ok(())
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
struct Snapshot {
    stage: String,
    file: String,
    len: u64,
    sha256: String,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(tag = "state", content = "snapshot", deny_unknown_fields)]
enum Init {
    Building,
    Ready(Snapshot),
    Published(Snapshot),
    Complete(Snapshot),
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Record {
    version: u8,
    operation: String,
    profile: String,
    control: String,
    generation: u64,
    init: Init,
    library: Journal,
    active: Option<LibraryIdentity>,
    previous: Option<LibraryIdentity>,
    pending: Option<LibraryIdentity>,
}
#[derive(PartialEq)]
struct Disk {
    file: String,
    data: Vec<u8>,
}
fn read(p: &Path) -> R<Option<Disk>> {
    if !exists(p)? {
        return Ok(None);
    }
    paths::regular_if_present(p).map_err(io_error)?;
    let pin = pinned_open(p, false, false).map_err(io_error)?;
    Ok(Some(Disk {
        file: identity(&pin).map_err(io_error)?,
        data: fs::read(p).map_err(io_error)?,
    }))
}
impl Disk {
    fn seal(&self) -> Vec<u8> {
        format!("{} {}", self.file, hex(&Sha256::digest(&self.data))).into_bytes()
    }
}
pub(super) struct Guard {
    disk: Option<Disk>,
    record: Option<Record>,
    poison: Cell<bool>,
    profile: File,
    control: File,
}
fn receipt(control: &Path, g: u64) -> PathBuf {
    control.join(format!("init-{g:016x}.seal"))
}
fn valid_hex(s: &str, n: usize) -> bool {
    s.len() == n
        && s.bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}
fn check_record(r: &Record, profile: &Path, control: &Path) -> R<()> {
    let j = &r.library;
    require(
        r.version == 3
            && j.version == 3
            && valid_hex(&r.operation, 32)
            && r.profile == id(profile, true)?
            && r.control == id(control, true)?
            && j.active.is_absolute()
            && j.previous
                .iter()
                .chain(&j.candidate)
                .chain(&j.candidate_parent)
                .chain(&j.retained)
                .chain(&j.managed)
                .all(|p| p.is_absolute()),
    )?;
    let g = r.generation;
    let proof = match &r.init {
        Init::Building => {
            require(g == 0)?;
            None
        }
        Init::Ready(p) => {
            require(g == 1)?;
            Some(p)
        }
        Init::Published(p) => {
            require(g == 2)?;
            Some(p)
        }
        Init::Complete(p) => {
            require(g >= 3)?;
            Some(p)
        }
    };
    if let Some(p) = proof {
        require(
            valid_hex(&p.sha256, 64) && p.len > 0 && !p.stage.is_empty() && !p.file.is_empty(),
        )?;
    }
    if g <= 3 {
        require(
            j.active == profile
                && j.previous.is_none()
                && j.retained.is_empty()
                && j.managed.is_empty()
                && j.phase == Phase::Complete,
        )?;
    }
    require((j.phase == Phase::Pending) == r.pending.is_some() && (g >= 3) == r.active.is_some())?;
    if j.phase == Phase::Complete || j.phase == Phase::Switched {
        require(j.candidate.is_none() && j.candidate_parent.is_none() && j.error.is_none())?;
    } else {
        require(j.candidate.is_some())?;
    }
    require(j.candidate_schema == j.upgrade.as_ref().map(|_| 10))?;
    if let Some(binding) = &j.upgrade {
        require(
            matches!(j.phase, Phase::Pending | Phase::Failed)
                && j.candidate_parent.is_some()
                && [
                    &binding.archive_sha256,
                    &binding.source_fingerprint,
                    &binding.candidate_fingerprint,
                ]
                .iter()
                .all(|s| valid_hex(s, 64)),
        )?;
    }
    if let Some(a) = &r.active {
        require(*a == PinnedLibrary::open(&j.active).map_err(io_error)?.identity)?;
        if j.active == profile {
            require(id(&profile.join(DATABASE_FILENAME), false)? == proof.ok_or(CONFLICT)?.file)?;
        }
    }
    require(r.previous.is_some() == j.previous.is_some())?;
    if let Some(p) = &r.pending {
        if j.candidate_parent.is_none() {
            require(
                j.candidate == j.previous && Some(p) == r.previous.as_ref() && j.upgrade.is_none(),
            )?;
        }
        if let Some(b) = &j.upgrade {
            require(r.active.as_ref() == Some(&b.source) && p == &b.candidate)?;
        }
        require(
            *p == PinnedLibrary::open(j.candidate.as_ref().ok_or(CONFLICT)?)
                .map_err(io_error)?
                .identity,
        )?;
    }
    Ok(())
}
fn check_seal(control: &Path, g: u64, d: &Disk) -> R<()> {
    let path = receipt(control, g);
    paths::regular_if_present(&path).map_err(io_error)?;
    require(fs::read(path).map_err(io_error)? == d.seal() && !exists(&receipt(control, g + 1))?)
}
fn initial(profile: &Path, version: u8) -> Journal {
    Journal {
        version,
        active: profile.to_owned(),
        previous: None,
        candidate: None,
        phase: Phase::Complete,
        error: None,
        candidate_parent: None,
        candidate_schema: None,
        upgrade: None,
        retained: Vec::new(),
        managed: Vec::new(),
    }
}

impl LibraryRoot {
    pub fn lock(default: &Path) -> R<Self> {
        let parent = default
            .parent()
            .ok_or(CONFLICT)?
            .canonicalize()
            .map_err(io_error)?;
        let name = default.file_name().ok_or(CONFLICT)?;
        let profile = parent.join(name);
        let mut sibling = name.to_owned();
        sibling.push(".knowpaper-libraries");
        let sibling = parent.join(sibling);
        let control = profile.join("data-protection");
        let lock = control.join("profile.lock");
        let physical = profile.join(".knowpaper-library.lock");
        let root = control.join("root.json");
        // Snapshot every managed entry before the first mkdir.
        let prior = |path: &Path, dir: bool| -> R<Option<String>> {
            if exists(path)? {
                Ok(Some(id(path, dir)?))
            } else {
                Ok(None)
            }
        };
        let before = [
            prior(&profile, true)?,
            prior(&control, true)?,
            prior(&lock, false)?,
            prior(&physical, false)?,
            prior(&sibling, true)?,
            prior(&root, false)?,
            prior(&profile.join(DATABASE_FILENAME), false)?,
        ];
        let fresh = before[0].is_none();
        if fresh {
            require(before.iter().all(Option::is_none))?;
            fs::create_dir(&profile).map_err(io_error)?;
        }
        let profile_pin = pinned_open(&profile, true, true).map_err(io_error)?;
        if before[1].is_none() {
            fs::create_dir(&control).map_err(io_error)?;
        }
        let control_pin = pinned_open(&control, true, true).map_err(io_error)?;
        paths::regular_if_present(&lock).map_err(io_error)?;
        let profile_lock = File::options()
            .read(true)
            .write(true)
            .create_new(before[2].is_none())
            .open(&lock)
            .map_err(io_error)?;
        fs2::FileExt::try_lock_exclusive(&profile_lock)
            .map_err(|_| "此知卷配置已在另一进程打开。")?;
        let entries = names(&control)?;
        let contents = names(&profile)?;
        let disk = read(&root)?;
        if let Some(old) = &before[5] {
            require(disk.as_ref().is_some_and(|d| &d.file == old))?;
        }
        let mut record = None;
        let has_init = entries.iter().any(|n| n.starts_with("init-"))
            || contents.iter().any(|n| n.starts_with(".init-"));
        let journal = match &disk {
            None => {
                require(!has_init && !exists(&sibling)? && entries == ["profile.lock"])?;
                if !fresh {
                    if before[6].is_none() {
                        return Err(
                            "配置目录已存在但没有数据库，无法证明是全新配置。已停止自动创建。"
                                .into(),
                        );
                    }
                    require(contents.iter().all(|n| {
                        matches!(
                            n.as_str(),
                            "data-protection"
                                | ".knowpaper-library.lock"
                                | "study.sqlite3"
                                | "study.sqlite3-wal"
                                | "study.sqlite3-shm"
                                | "study.sqlite3-journal"
                                | "pack-install.lock"
                                | "pack-staging"
                                | "questions.json"
                                | "attachments"
                                | "paper-pdfs"
                        )
                    }))?;
                }
                initial(&profile, if fresh { 3 } else { 1 })
            }
            Some(d) => {
                #[derive(Deserialize)]
                struct Header {
                    version: u8,
                }
                let h: Header = serde_json::from_slice(&d.data).map_err(|_| CONFLICT)?;
                if h.version == 3 {
                    let r: Record = serde_json::from_slice(&d.data).map_err(|_| CONFLICT)?;
                    // Canonical encoding also rejects omitted nullable fields, duplicate and extra keys.
                    require(bytes(&r)? == d.data && r.generation < u64::MAX)?;
                    check_record(&r, &profile, &control)?;
                    check_seal(&control, r.generation, d)?;
                    require(exists(&receipt(&control, 0))?)?;
                    let j = r.library.clone();
                    record = Some(r);
                    j
                } else {
                    require(!has_init && matches!(h.version, 1 | 2))?;
                    let j: Journal = serde_json::from_slice(&d.data).map_err(|_| CONFLICT)?;
                    require(
                        j.active.is_absolute()
                            && j.previous
                                .iter()
                                .chain(&j.candidate)
                                .chain(&j.candidate_parent)
                                .chain(&j.retained)
                                .chain(&j.managed)
                                .all(|p| p.is_absolute()),
                    )?;
                    j
                }
            }
        };
        require(!fresh || disk.is_none())?;
        let active_lock = if fresh {
            let f = File::options()
                .read(true)
                .write(true)
                .create_new(true)
                .open(&physical)
                .map_err(io_error)?;
            fs2::FileExt::try_lock_exclusive(&f).map_err(io_error)?;
            f
        } else {
            lock_physical_library(&journal.active)?
        };
        for (i, p) in [
            &profile,
            &control,
            &lock,
            &physical,
            &sibling,
            &root,
            &profile.join(DATABASE_FILENAME),
        ]
        .iter()
        .enumerate()
        {
            let now = prior(p, matches!(i, 0 | 1 | 4))?;
            if before[i].is_some() || i >= 4 {
                require(before[i] == now)?;
            }
        }
        require(
            identity(&profile_lock).map_err(io_error)? == id(&lock, false)?
                && identity(&active_lock).map_err(io_error)?
                    == id(&journal.active.join(".knowpaper-library.lock"), false)?,
        )?;
        require(entries == names(&control)?)?;
        let mut locked = names(&profile)?;
        if before[3].is_none() && journal.active == profile {
            locked.retain(|n| n != ".knowpaper-library.lock");
        }
        require(locked == contents)?;
        let mut this = Self {
            profile,
            control,
            journal,
            _profile_lock: profile_lock,
            active_lock: Some(active_lock),
            guard: Guard {
                disk,
                record,
                poison: Cell::new(false),
                profile: profile_pin,
                control: control_pin,
            },
        };
        this.ensure_current()?;
        if fresh {
            require(
                names(&this.profile)? == [".knowpaper-library.lock", "data-protection"]
                    && names(&this.control)? == ["profile.lock"]
                    && !exists(&sibling)?,
            )?;
            let mut random = [0; 16];
            getrandom::fill(&mut random).map_err(|e| e.to_string())?;
            let r = Record {
                version: 3,
                operation: hex(&random),
                profile: id(&this.profile, true)?,
                control: id(&this.control, true)?,
                generation: 0,
                init: Init::Building,
                library: this.journal.clone(),
                active: None,
                previous: None,
                pending: None,
            };
            point("before-building", &this)?;
            this.write_record(r)?;
            point("building", &this)?;
        }
        if this.guard.record.is_some() {
            this.initialize(fresh)?;
        }
        this.ensure_current()?;
        Ok(this)
    }

    pub fn ensure_current(&self) -> R<()> {
        require(!self.guard.poison.get())?;
        let result = (|| {
            require(
                identity(&self.guard.profile).map_err(io_error)? == id(&self.profile, true)?
                    && identity(&self.guard.control).map_err(io_error)? == id(&self.control, true)?,
            )?;
            require(
                identity(&self._profile_lock).map_err(io_error)?
                    == id(&self.control.join("profile.lock"), false)?,
            )?;
            require(self.guard.disk == read(&self.control.join("root.json"))?)?;
            if let Some(r) = &self.guard.record {
                check_record(r, &self.profile, &self.control)?;
                check_seal(
                    &self.control,
                    r.generation,
                    self.guard.disk.as_ref().ok_or(CONFLICT)?,
                )?;
            }
            Ok(())
        })();
        if result.is_err() {
            self.guard.poison.set(true);
        }
        result
    }

    fn commit(&mut self, data: Vec<u8>, generation: Option<u64>) -> R<()> {
        self.ensure_current()?;
        self.guard.poison.set(true);
        let root = self.control.join("root.json");
        let mut nonce = [0; 16];
        getrandom::fill(&mut nonce).map_err(|e| e.to_string())?;
        let temp = self.control.join(format!("write-{}.tmp", hex(&nonce)));
        write_new(&temp, &data)?;
        let expected = Disk {
            file: id(&temp, false)?,
            data,
        };
        if let Some(g) = generation {
            write_new(&receipt(&self.control, g), &expected.seal())?;
            check_seal(&self.control, g, &expected)?;
        }
        point("write", self)?;
        require(read(&root)? == self.guard.disk && read(&temp)?.as_ref() == Some(&expected))?;
        point("publish-control", self)?;
        publish(&temp, &root, self.guard.disk.is_some())?;
        point("readback", self)?;
        require(read(&root)?.as_ref() == Some(&expected))?;
        self.guard.disk = Some(expected);
        Ok(())
    }

    fn write_record(&mut self, r: Record) -> R<()> {
        check_record(&r, &self.profile, &self.control)?;
        if let Some(old) = &self.guard.record {
            require(
                old.operation == r.operation && old.generation.checked_add(1) == Some(r.generation),
            )?;
            match (&old.init, &r.init) {
                (Init::Building, Init::Ready(_)) => (),
                (Init::Ready(a), Init::Published(b))
                | (Init::Published(a), Init::Complete(b))
                | (Init::Complete(a), Init::Complete(b))
                    if a == b =>
                {
                    ()
                }
                _ => return Err(CONFLICT.into()),
            }
        } else {
            require(matches!(r.init, Init::Building) && self.guard.disk.is_none())?;
        }
        self.commit(bytes(&r)?, Some(r.generation))?;
        self.journal = r.library.clone();
        self.guard.record = Some(r);
        self.guard.poison.set(false);
        self.ensure_current()
    }

    pub(super) fn persist(&mut self, next: Journal) -> R<()> {
        if let Some(mut r) = self.guard.record.clone() {
            use Phase::*;
            require(
                matches!(r.init, Init::Complete(_))
                    && matches!(
                        (self.phase(), next.phase),
                        (Complete | Failed | Verified, Precheck)
                            | (Precheck, Staging | Pending | Failed)
                            | (Staging, Verified | Failed)
                            | (Verified, Pending | Complete | Failed)
                            | (Pending, Switched | Failed)
                            | (Switched, Complete)
                    ),
            )?;
            r.generation += 1;
            if next.phase == Switched {
                r.previous = r.active.take();
                r.active = r.pending.take();
            }
            r.pending = if next.phase == Pending {
                Some(
                    PinnedLibrary::open(next.candidate.as_ref().ok_or(CONFLICT)?)
                        .map_err(io_error)?
                        .identity,
                )
            } else {
                None
            };
            r.library = next;
            self.write_record(r)
        } else {
            require(matches!(next.version, 1 | 2))?;
            self.commit(bytes(&next)?, None)?;
            self.journal = next;
            self.guard.poison.set(false);
            self.ensure_current()
        }
    }

    fn initialize(&mut self, fresh: bool) -> R<()> {
        let mut r = self.guard.record.clone().ok_or(CONFLICT)?;
        if matches!(r.init, Init::Complete(_)) {
            return Ok(());
        }
        let mut expected = vec!["profile.lock".to_owned(), "root.json".to_owned()];
        for g in 0..=r.generation {
            expected.push(format!("init-{g:016x}.seal"));
        }
        expected.sort();
        require(names(&self.control)? == expected)?;
        let stage = self.profile.join(format!(".init-{}", r.operation));
        let mut sibling = self.profile.file_name().ok_or(CONFLICT)?.to_owned();
        sibling.push(".knowpaper-libraries");
        require(!exists(&self.profile.with_file_name(sibling))?)?;
        let stage_name = stage.file_name().and_then(|n| n.to_str()).ok_or(CONFLICT)?;
        require(names(&self.profile)?.iter().all(|n| {
            n == stage_name
                || matches!(
                    n.as_str(),
                    "data-protection" | ".knowpaper-library.lock" | DATABASE_FILENAME
                )
        }))?;
        let source = stage.join(DATABASE_FILENAME);
        let target = self.profile.join(DATABASE_FILENAME);
        if r.init == Init::Building {
            if !fresh {
                return Err(format!(
                    "首次初始化 {} 在 Building 中断，请保留全部文件并检查。",
                    r.operation
                ));
            }
            self.ensure_current()?;
            require(!exists(&target)?)?;
            clean_sidecars(&self.profile)?;
            fs::create_dir(&stage).map_err(io_error)?;
            let dir = pinned_open(&stage, true, true).map_err(io_error)?;
            let stage_id = identity(&dir).map_err(io_error)?;
            require(names(&stage)?.is_empty() && id(&stage, true)? == stage_id)?;
            Database::create_lesson_library(&source)
                .and_then(|db| db.seal_initial())
                .map_err(|e| e.message)?;
            let created = pinned_open(&source, false, true).map_err(io_error)?;
            File::options()
                .write(true)
                .open(&source)
                .and_then(|f| f.sync_all())
                .map_err(io_error)?;
            let proof = snapshot(&source, &stage)?;
            require(
                proof.stage == stage_id && proof.file == identity(&created).map_err(io_error)?,
            )?;
            r.init = Init::Ready(proof);
            r.generation = 1;
            self.write_record(r.clone())?;
            point("ready", self)?;
        }
        let _dir = pinned_open(&stage, true, true).map_err(io_error)?;
        let proof = match &r.init {
            Init::Ready(p) | Init::Published(p) => p.clone(),
            _ => return Err(CONFLICT.into()),
        };
        require(id(&stage, true)? == proof.stage)?;
        if matches!(r.init, Init::Ready(_)) {
            self.ensure_current()?;
            if !exists(&target)? {
                require(snapshot(&source, &stage)? == proof)?;
                clean_sidecars(&self.profile)?;
                point("before-move", self)?;
                self.ensure_current()?;
                require(snapshot(&source, &stage)? == proof)?;
                clean_sidecars(&self.profile)?;
                publish(&source, &target, false)?;
                point("moved", self)?;
            }
            require(names(&stage)?.is_empty() && snapshot(&target, &stage)? == proof)?;
            r.init = Init::Published(proof.clone());
            r.generation = 2;
            self.write_record(r.clone())?;
            point("published", self)?;
        }
        let pin = PinnedLibrary::open(&self.profile).map_err(io_error)?;
        require(names(&stage)?.is_empty() && snapshot(&target, &stage)? == proof)?;
        r.init = Init::Complete(proof);
        r.generation = 3;
        r.active = Some(pin.identity.clone());
        self.write_record(r)?;
        point("complete", self)?;
        Ok(())
    }
}

fn clean_sidecars(dir: &Path) -> R<()> {
    for s in ["-wal", "-shm", "-journal"] {
        require(!exists(&dir.join(format!("{DATABASE_FILENAME}{s}")))?)?;
    }
    Ok(())
}
fn snapshot(file: &Path, stage: &Path) -> R<Snapshot> {
    let dir = file.parent().ok_or(CONFLICT)?;
    clean_sidecars(dir)?;
    if dir == stage {
        require(names(stage)? == [DATABASE_FILENAME])?;
    }
    let (pin, sha256) = hold_archive(file).map_err(io_error)?;
    Database::verify_initial(file).map_err(|e| e.message)?;
    clean_sidecars(dir)?;
    let file_id = identity(&pin).map_err(io_error)?;
    require(id(file, false)? == file_id)?;
    Ok(Snapshot {
        stage: id(stage, true)?,
        file: file_id,
        len: pin.metadata().map_err(io_error)?.len(),
        sha256,
    })
}

#[cfg(not(test))]
fn point(_: &str, _: &LibraryRoot) -> R<()> {
    Ok(())
}
#[cfg(test)]
fn point(name: &str, root: &LibraryRoot) -> R<()> {
    tests::inject(name, root)
}
#[cfg(test)]
mod tests;
