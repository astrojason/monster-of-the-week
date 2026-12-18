#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod vault;

use std::path::PathBuf;
use std::process::Command;

const DEFAULT_VAULT: &str = "/Users/jasonsylvester/Documents/Obsidian/Monster of the Week";

fn root() -> PathBuf {
    std::env::var_os("OBSIDIAN_VAULT").map_or_else(|| DEFAULT_VAULT.into(), PathBuf::from)
}

#[tauri::command(async)]
fn scan_vault() -> Result<vault::Scan, String> {
    vault::scan(&root())
}

#[tauri::command(async)]
fn read_note(path: String) -> Result<Option<String>, String> {
    vault::read(&root(), &path)
}

#[tauri::command(async)]
fn write_note(path: String, content: String, overwrite: bool) -> Result<(), String> {
    vault::write(&root(), &path, &content, overwrite)
}

#[tauri::command(async)]
fn open_in_obsidian(url: String) -> Result<(), String> {
    if !url.starts_with("obsidian://open?") {
        return Err(format!("Not an Obsidian link: {url}"));
    }
    let out = Command::new("open").arg(&url).output().map_err(|e| e.to_string())?;
    if out.status.success() {
        return Ok(());
    }
    Err(format!("Could not open Obsidian: {}", String::from_utf8_lossy(&out.stderr).trim()))
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![scan_vault, read_note, write_note, open_in_obsidian])
        .run(tauri::generate_context!())
        .expect("error while running Keeper's Files");
}
