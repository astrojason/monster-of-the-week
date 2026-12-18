//! The only file access the UI has: markdown notes inside the vault, addressed by relative path.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Component, Path, PathBuf};

#[derive(serde::Serialize)]
pub struct Note {
    pub path: String,
    pub content: String,
}

#[derive(serde::Serialize, Default)]
pub struct Scan {
    pub notes: Vec<Note>,
    /// Notes that exist but could not be read, each with its reason.
    pub errors: Vec<String>,
}

fn resolve(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let path = Path::new(rel);
    let inside = path.components().all(|c| matches!(c, Component::Normal(_)));
    if !inside || path.extension().is_none_or(|e| e != "md") {
        return Err(format!("Not a vault note: {rel}"));
    }
    Ok(root.join(path))
}

pub fn scan(root: &Path) -> Result<Scan, String> {
    let mut out = Scan::default();
    let mut dirs = vec![root.to_path_buf()];
    while let Some(dir) = dirs.pop() {
        let fail = |e: std::io::Error| format!("Could not read {}: {e}", dir.display());
        for entry in fs::read_dir(&dir).map_err(fail)? {
            let path = entry.map_err(fail)?.path();
            let name = path.file_name().unwrap_or_default().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            if path.is_dir() {
                dirs.push(path);
            } else if name.ends_with(".md") {
                let rel = path.strip_prefix(root).map_err(|e| e.to_string())?;
                let rel = rel.to_string_lossy().to_string();
                match fs::read_to_string(&path) {
                    Ok(content) => out.notes.push(Note { path: rel, content }),
                    Err(e) => out.errors.push(format!("{rel}: {e}")),
                }
            }
        }
    }
    out.notes.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(out)
}

/// None when the note doesn't exist.
pub fn read(root: &Path, rel: &str) -> Result<Option<String>, String> {
    match fs::read_to_string(resolve(root, rel)?) {
        Ok(content) => Ok(Some(content)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("Could not read {rel}: {e}")),
    }
}

/// Refuses to touch an existing note unless `overwrite` is set.
pub fn write(root: &Path, rel: &str, content: &str, overwrite: bool) -> Result<(), String> {
    let path = resolve(root, rel)?;
    let fail = |e: std::io::Error| format!("Could not save {rel}: {e}");
    if !root.is_dir() {
        return Err(format!("Vault not found at {}", root.display()));
    }
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(fail)?;
    }
    if overwrite {
        return fs::write(&path, content).map_err(fail);
    }
    let mut file = fs::OpenOptions::new().write(true).create_new(true).open(&path).map_err(fail)?;
    file.write_all(content.as_bytes()).map_err(fail)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_inside_the_vault() {
        let root = Path::new("/vault");
        for bad in ["../x.md", "/etc/x.md", "a/../../x.md", "a.txt", ""] {
            assert!(resolve(root, bad).is_err(), "{bad}");
        }
        assert!(resolve(root, "03 Story/Plot Threads.md").is_ok());
    }

    #[test]
    fn writes_reads_and_scans() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        assert_eq!(read(root, "a/b.md").unwrap(), None);
        write(root, "a/b.md", "one", false).unwrap();
        assert!(write(root, "a/b.md", "two", false).is_err());
        assert_eq!(read(root, "a/b.md").unwrap().unwrap(), "one");
        write(root, "a/b.md", "two", true).unwrap();
        fs::create_dir(root.join(".obsidian")).unwrap();
        fs::write(root.join(".obsidian/x.md"), "hidden").unwrap();
        let notes = scan(root).unwrap().notes;
        assert_eq!(notes.len(), 1);
        assert_eq!((notes[0].path.as_str(), notes[0].content.as_str()), ("a/b.md", "two"));
    }
}
