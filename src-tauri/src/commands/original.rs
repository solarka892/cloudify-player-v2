//! The artist's own file, when the artist allows downloads: saved into the
//! computer's «Загрузки» (Downloads) folder as it is — not into the app's
//! saved tracks, and not played from there. Twin: `src/api/original.ts`.

use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tokio::io::AsyncWriteExt;

use crate::error::{CommandError, CommandResult};
use crate::state::AppState;

/// The saved file: its name, and where it lies (for «Показать»).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedOriginal {
    pub name: String,
    pub path: String,
}

/// Saves the artist's original of `track_id` into the Downloads folder.
#[tauri::command]
pub async fn download_original(
    track_id: u64,
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<SavedOriginal> {
    let client = state.client().await;
    let track = client.track(track_id).await?;
    if !track.downloadable {
        return Err(CommandError::App(
            "the artist does not allow downloading this track".into(),
        ));
    }
    let address = client.original_file_url(track_id).await?;
    let mut body = client.media_body(&address, 0).await?;
    // On Android the file is written in the app's cache first: only the system
    // may put it into Downloads (see the end).
    #[cfg(target_os = "android")]
    let folder = {
        let folder = app
            .path()
            .app_cache_dir()
            .map_err(|error| CommandError::Storage(format!("no cache folder: {error}")))?
            .join("originals");
        std::fs::create_dir_all(&folder)
            .map_err(|error| CommandError::Storage(format!("no cache folder: {error}")))?;
        folder
    };
    #[cfg(not(target_os = "android"))]
    let folder = downloads_folder(&app)?;
    let artist = track.user.as_ref().map(|user| user.username.as_str());
    let base = match artist {
        Some(artist) if !artist.is_empty() => format!("{artist} - {}", track.title),
        _ => track.title.clone(),
    };
    let extension = body
        .file_name
        .as_deref()
        .and_then(|name| Path::new(name).extension())
        .and_then(|ext| ext.to_str())
        .map(str::to_ascii_lowercase)
        .or_else(|| extension_of(body.content_type.as_deref()).map(str::to_owned))
        .or_else(|| {
            Path::new(address.split('?').next().unwrap_or_default())
                .extension()
                .and_then(|ext| ext.to_str())
                .map(str::to_ascii_lowercase)
        })
        .unwrap_or_else(|| "mp3".into());
    let target = free_name(&folder, &safe_name(&base), &extension);
    // Written beside under another name, then renamed: no half file under the real one.
    let partial = target.with_extension(format!("{extension}.part"));
    let write = async {
        let mut file = tokio::fs::File::create(&partial).await?;
        while let Some(chunk) = body
            .chunk()
            .await
            .map_err(|error| std::io::Error::other(error.to_string()))?
        {
            file.write_all(&chunk).await?;
        }
        file.flush().await?;
        tokio::fs::rename(&partial, &target).await
    };
    if let Err(error) = write.await {
        let _ = tokio::fs::remove_file(&partial).await;
        return Err(CommandError::Storage(format!(
            "the file could not be saved: {error}"
        )));
    }
    #[cfg(target_os = "android")]
    {
        let name = target
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default();
        let mime = mime_of(&extension).to_owned();
        let path = target.to_string_lossy().into_owned();
        let saved = tauri::async_runtime::spawn_blocking(move || {
            tauri_plugin_cloudify_mobile::save_to_downloads(&path, &name, &mime)
        })
        .await
        .map_err(|_| CommandError::Storage("Downloads did not answer".into()))?;
        let _ = tokio::fs::remove_file(&target).await;
        let name = saved.map_err(|error| CommandError::Storage(error.to_string()))?;
        // Nothing to reveal on a phone: the window shows no «Показать» there.
        Ok(SavedOriginal {
            name,
            path: String::new(),
        })
    }
    #[cfg(not(target_os = "android"))]
    Ok(SavedOriginal {
        name: target
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default(),
        path: target.to_string_lossy().into_owned(),
    })
}

/// Shows a saved original in the system's file manager; only files in the Downloads folder.
#[tauri::command]
pub fn reveal_original(path: String, app: AppHandle) -> CommandResult<()> {
    let folder = downloads_folder(&app)?;
    let path = PathBuf::from(path);
    if path.parent() != Some(folder.as_path()) || !path.is_file() {
        return Err(CommandError::App(
            "that file is not a saved original".into(),
        ));
    }
    reveal(&path)
}

fn downloads_folder(app: &AppHandle) -> CommandResult<PathBuf> {
    app.path()
        .download_dir()
        .map_err(|error| CommandError::Storage(format!("no Downloads folder: {error}")))
}

#[cfg(desktop)]
fn reveal(path: &Path) -> CommandResult<()> {
    use std::process::Command;
    let mut command = if cfg!(target_os = "macos") {
        let mut command = Command::new("open");
        command.arg("-R").arg(path);
        command
    } else if cfg!(windows) {
        let mut command = Command::new("explorer");
        command.arg(format!("/select,{}", path.display()));
        command
    } else {
        let mut command = Command::new("xdg-open");
        command.arg(path.parent().unwrap_or(path));
        command
    };
    command
        .spawn()
        .map(drop)
        .map_err(|error| CommandError::App(format!("the folder did not open: {error}")))
}

#[cfg(not(desktop))]
fn reveal(_path: &Path) -> CommandResult<()> {
    Err(CommandError::App(
        "showing a file is not built for phones yet".into(),
    ))
}

fn extension_of(content_type: Option<&str>) -> Option<&'static str> {
    let kind = content_type?.split(';').next()?.trim().to_ascii_lowercase();
    Some(match kind.as_str() {
        "audio/wav" | "audio/x-wav" | "audio/wave" => "wav",
        "audio/flac" | "audio/x-flac" => "flac",
        "audio/aiff" | "audio/x-aiff" => "aiff",
        "audio/mpeg" | "audio/mp3" => "mp3",
        "audio/mp4" | "audio/x-m4a" | "audio/aac" => "m4a",
        "audio/ogg" => "ogg",
        "application/zip" => "zip",
        _ => return None,
    })
}

/// A name every file system takes: no slashes, colons or other reserved
/// characters, no dots or spaces at the ends, not too long.
fn safe_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => ' ',
            c if c.is_control() => ' ',
            c => c,
        })
        .collect();
    let squeezed = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    let trimmed: String = squeezed
        .trim_matches(|c: char| c == '.' || c == ' ')
        .chars()
        .take(150)
        .collect();
    if trimmed.is_empty() {
        "SoundCloud".into()
    } else {
        trimmed
    }
}

/// `name.ext`, or `name (2).ext` and so on when it is taken.
fn free_name(folder: &Path, name: &str, extension: &str) -> PathBuf {
    let first = folder.join(format!("{name}.{extension}"));
    if !first.exists() {
        return first;
    }
    (2..)
        .map(|n| folder.join(format!("{name} ({n}).{extension}")))
        .find(|path| !path.exists())
        .unwrap_or(first)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_safe_everywhere() {
        assert_eq!(
            safe_name("AC/DC - Back: in Black?"),
            "AC DC - Back in Black"
        );
        assert_eq!(safe_name("..."), "SoundCloud");
        assert_eq!(safe_name(" track. "), "track");
    }

    #[test]
    fn kinds_become_extensions() {
        assert_eq!(extension_of(Some("audio/x-wav")), Some("wav"));
        assert_eq!(
            extension_of(Some("audio/mpeg; charset=binary")),
            Some("mp3")
        );
        assert_eq!(extension_of(Some("text/html")), None);
        assert_eq!(extension_of(None), None);
    }

    #[test]
    fn a_taken_name_gets_a_number() {
        let folder = std::env::temp_dir().join(format!("cloudify-original-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        std::fs::write(folder.join("a.wav"), b"").unwrap();
        std::fs::write(folder.join("a (2).wav"), b"").unwrap();
        assert_eq!(free_name(&folder, "a", "wav"), folder.join("a (3).wav"));
        assert_eq!(free_name(&folder, "b", "wav"), folder.join("b.wav"));
        std::fs::remove_dir_all(&folder).unwrap();
    }
}

/// The file's type for Android's Downloads, by its extension.
#[cfg(target_os = "android")]
fn mime_of(extension: &str) -> &'static str {
    match extension {
        "mp3" => "audio/mpeg",
        "m4a" | "aac" | "mp4" => "audio/mp4",
        "flac" => "audio/flac",
        "wav" => "audio/wav",
        "ogg" | "oga" | "opus" => "audio/ogg",
        "aif" | "aiff" => "audio/aiff",
        _ => "application/octet-stream",
    }
}
