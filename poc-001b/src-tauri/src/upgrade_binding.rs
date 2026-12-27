use crate::library_paths as paths;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use shandong_poc_001b::db::DATABASE_FILENAME;
use std::{
    fs::{File, OpenOptions},
    io::{self, Read},
    path::{Path, PathBuf},
};

#[derive(Clone, Debug, Eq, PartialEq, Deserialize, Serialize)]
pub(crate) struct LibraryIdentity {
    path: PathBuf,
    directory: String,
    database: String,
}

pub(crate) struct PinnedLibrary {
    pub(crate) identity: LibraryIdentity,
    _directory: File,
    _database: File,
}

impl PinnedLibrary {
    pub(crate) fn open(root: &Path) -> io::Result<Self> {
        let path = paths::directory(root)?;
        let database_path = path.join(DATABASE_FILENAME);
        paths::regular_if_present(&database_path)?;
        let directory = pinned_open(&path, true, true)?;
        let database = pinned_open(&database_path, false, true)?;
        let identity = LibraryIdentity {
            path,
            directory: identity(&directory)?,
            database: identity(&database)?,
        };
        Ok(Self {
            identity,
            _directory: directory,
            _database: database,
        })
    }

    pub(crate) fn recheck(&self) -> io::Result<()> {
        if Self::open(&self.identity.path)?.identity != self.identity {
            return Err(io::Error::other("资源库目录或数据库文件已被替换。"));
        }
        Ok(())
    }
}

pub(crate) fn hold_archive(path: &Path) -> io::Result<(File, String)> {
    paths::regular_if_present(path)?;
    let mut file = pinned_open(path, false, false)?;
    let mut digest = Sha256::new();
    let mut buffer = [0; 64 * 1024];
    loop {
        let count = file.read(&mut buffer)?;
        if count == 0 {
            break;
        }
        digest.update(&buffer[..count]);
    }
    Ok((
        file,
        digest
            .finalize()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect(),
    ))
}

pub(crate) fn pinned_open(path: &Path, _directory: bool, _allow_write: bool) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        const FILE_FLAG_BACKUP_SEMANTICS: u32 = 0x0200_0000;
        // Share reads and (for SQLite) writes, while refusing delete/rename.
        options.share_mode(if _allow_write { 3 } else { 1 });
        if _directory {
            options.custom_flags(FILE_FLAG_BACKUP_SEMANTICS);
        }
    }
    options.open(path)
}

#[cfg(unix)]
pub(crate) fn identity(file: &File) -> io::Result<String> {
    use std::os::unix::fs::MetadataExt;
    let metadata = file.metadata()?;
    Ok(format!("{}:{}", metadata.dev(), metadata.ino()))
}

#[cfg(windows)]
pub(crate) fn identity(file: &File) -> io::Result<String> {
    use std::ffi::c_void;
    use std::os::windows::io::AsRawHandle;
    #[repr(C)]
    struct FileInformation {
        attributes: u32,
        timestamps: [u32; 6],
        volume: u32,
        size: [u32; 2],
        links: u32,
        index: [u32; 2],
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetFileInformationByHandle(
            handle: *mut c_void,
            information: *mut FileInformation,
        ) -> i32;
    }
    let mut information = std::mem::MaybeUninit::uninit();
    // The Win32 call writes the fixed-size BY_HANDLE_FILE_INFORMATION struct.
    if unsafe { GetFileInformationByHandle(file.as_raw_handle(), information.as_mut_ptr()) } == 0 {
        return Err(io::Error::last_os_error());
    }
    let information = unsafe { information.assume_init() };
    Ok(format!(
        "{}:{}:{}",
        information.volume, information.index[0], information.index[1]
    ))
}
