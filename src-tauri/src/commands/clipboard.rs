//! «Ловушка ссылок»: a SoundCloud link copied somewhere else is offered to
//! open when the window comes back to the front. The clipboard is read only
//! then, only here in Rust, and only a soundcloud.com link ever leaves this
//! function — anything else copied never reaches the window, nor any log.
//! Twin: `src/api/clipboard.ts`.

/// The clipboard's text if it is one SoundCloud link (and nothing more), else `None`.
#[tauri::command]
pub fn clipboard_soundcloud_link() -> Option<String> {
    read().and_then(|text| soundcloud_link(&text))
}

#[cfg(desktop)]
fn read() -> Option<String> {
    arboard::Clipboard::new().ok()?.get_text().ok()
}

#[cfg(not(desktop))]
fn read() -> Option<String> {
    None
}

/// `text` trimmed, when it is a single https link to soundcloud.com (or its
/// `m.`, `www.` and `on.` hosts) with a path.
fn soundcloud_link(text: &str) -> Option<String> {
    let text = text.trim();
    if text.len() > 500 || text.chars().any(char::is_whitespace) {
        return None;
    }
    let url = url::Url::parse(text).ok()?;
    let host = url.host_str()?;
    let ours = matches!(
        host,
        "soundcloud.com" | "www.soundcloud.com" | "m.soundcloud.com" | "on.soundcloud.com"
    );
    (url.scheme() == "https" && ours && url.path().len() > 1).then(|| text.to_owned())
}

#[cfg(test)]
mod tests {
    use super::soundcloud_link;

    #[test]
    fn only_a_soundcloud_link_comes_out() {
        assert_eq!(
            soundcloud_link("  https://soundcloud.com/artist/track \n").as_deref(),
            Some("https://soundcloud.com/artist/track")
        );
        assert!(soundcloud_link("https://on.soundcloud.com/AbC").is_some());
        assert!(soundcloud_link("https://soundcloud.com/").is_none());
        assert!(soundcloud_link("https://soundcloud.com.evil.example/x").is_none());
        assert!(soundcloud_link("my password is hunter2").is_none());
        assert!(soundcloud_link("look https://soundcloud.com/a/b").is_none());
        assert!(soundcloud_link("http://soundcloud.com/a/b").is_none());
    }
}
