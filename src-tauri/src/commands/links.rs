//! A soundcloud.com link opened inside the app. Twin: `src/api/links.ts`.

use soundcloud::Resource;
use tauri::State;

use crate::error::{CommandError, CommandResult};
use crate::state::AppState;

/// What a soundcloud.com (or on.soundcloud.com) link points at: a track, a
/// person or a playlist. Anything that is not a SoundCloud link is refused
/// before a request is made.
#[tauri::command]
pub async fn open_link(link: String, state: State<'_, AppState>) -> CommandResult<Resource> {
    Ok(state.client().await.resolve(&link).await?)
}

/// Whether `url` is a soundcloud.com page: the only thing the app opens in the
/// browser, so the window cannot be made to launch anything else.
fn is_soundcloud_page(url: &str) -> bool {
    let Ok(parsed) = tauri::Url::parse(url) else {
        return false;
    };
    parsed.scheme() == "https"
        && matches!(
            parsed.host_str(),
            Some("soundcloud.com" | "m.soundcloud.com" | "on.soundcloud.com")
        )
}

/// Opens a soundcloud.com page in the person's default browser.
#[tauri::command]
pub fn open_in_browser(url: String) -> CommandResult<()> {
    if !is_soundcloud_page(&url) {
        return Err(CommandError::App(
            "only soundcloud.com pages open in the browser".into(),
        ));
    }
    launch(&url)
}

/// Opens `url` in the default browser; callers decide what may be opened.
#[cfg(desktop)]
pub(crate) fn launch(url: &str) -> CommandResult<()> {
    use std::process::{Command, Stdio};
    let mut command = if cfg!(target_os = "macos") {
        Command::new("open")
    } else if cfg!(windows) {
        // `start` would read `&` in the address as a second command.
        let mut command = Command::new("rundll32");
        command.arg("url.dll,FileProtocolHandler");
        command
    } else {
        Command::new("xdg-open")
    };
    command
        .arg(url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    let mut child = command
        .spawn()
        .map_err(|error| CommandError::App(format!("the browser did not open: {error}")))?;
    // Reaped on a thread of its own: `xdg-open` may keep running a while.
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

/// On Android: SoundCloud's own app for its links if installed, else the
/// browser. Asked on a thread of its own: callers may be on the main thread,
/// which the Android side needs free to answer.
#[cfg(target_os = "android")]
pub(crate) fn launch(url: &str) -> CommandResult<()> {
    let url = url.to_owned();
    std::thread::spawn(move || {
        if let Err(error) = tauri_plugin_cloudify_mobile::open_url(&url) {
            eprintln!("cloudify: the browser did not open: {error}");
        }
    });
    Ok(())
}

#[cfg(all(not(desktop), not(target_os = "android")))]
pub(crate) fn launch(_url: &str) -> CommandResult<()> {
    Err(CommandError::App(
        "opening the browser is not built for this system".into(),
    ))
}

/// Android's share sheet with a soundcloud.com page (where the desktop copies the link).
#[tauri::command]
pub async fn share_link(url: String) -> CommandResult<()> {
    if !is_soundcloud_page(&url) {
        return Err(CommandError::App(
            "only soundcloud.com pages are shared".into(),
        ));
    }
    #[cfg(target_os = "android")]
    {
        tauri::async_runtime::spawn_blocking(move || tauri_plugin_cloudify_mobile::share(&url))
            .await
            .map_err(|_| CommandError::App("the share sheet did not answer".into()))?
            .map_err(|error| CommandError::App(error.to_string()))
    }
    #[cfg(not(target_os = "android"))]
    {
        Err(CommandError::App(
            "sharing is for Android; the desktop copies the link".into(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::is_soundcloud_page;

    #[test]
    fn only_soundcloud_pages_open() {
        assert!(is_soundcloud_page("https://soundcloud.com/artist/track"));
        assert!(is_soundcloud_page("https://on.soundcloud.com/abc"));
        assert!(!is_soundcloud_page("http://soundcloud.com/artist"));
        assert!(!is_soundcloud_page("https://soundcloud.com.evil.example/x"));
        assert!(!is_soundcloud_page("file:///etc/passwd"));
        assert!(!is_soundcloud_page("https://example.com"));
    }
}
