//! The Tauri shell: windows, state and the commands the frontend calls.
//! Talking to SoundCloud lives in the `soundcloud` crate, not here.

mod ai_audio;
mod ai_state;
mod browser_signin;
mod catalog_cache;
mod cloud_sync;
mod commands;
mod connect_state;
mod diary_file;
#[cfg(desktop)]
mod discord;
mod dock_icon;
mod downloads;
mod error;
mod global_keys;
mod google_drive;
mod keychain;
mod local_files;
mod lyrics_cache;
mod me_file;
mod mini;
mod network_watch;
mod proxy_state;
mod resume_file;
mod signin;
mod sounds;
mod stash_file;
mod state;
mod stream_files;
mod weather;
#[cfg(desktop)]
mod write_relay;
#[cfg(target_os = "android")]
mod write_relay_android;

use tauri::{Manager, WindowEvent};

use crate::catalog_cache::CatalogState;
use crate::connect_state::ConnectState;
use crate::diary_file::DiaryState;
use crate::downloads::DownloadsState;
use crate::local_files::LocalFilesState;
use crate::lyrics_cache::LyricsState;
use crate::proxy_state::ProxyState;
use crate::resume_file::ResumeFiles;
use crate::sounds::SoundsState;
use crate::stash_file::SharedStash;
use crate::state::AppState;
use crate::stream_files::StreamFilesState;
use crate::weather::WeatherState;

/// What every window's WebView2 is started with on Windows (elsewhere it is not read).
/// Chromium there can decide a window is covered when it is not (two graphics cards,
/// several screens) and put the page to sleep: timers once a minute, no animations,
/// while presses still draw. These flags keep it awake. The first three are wry's own
/// defaults, which giving any arguments replaces. All windows must start with the same
/// arguments, or WebView2 refuses the later ones; the main window gets the same string
/// from tauri.conf.json (checked by a test).
pub(crate) const WEBVIEW_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState::new().expect("Cloudify could not set up its connection to SoundCloud");
    tauri::Builder::default()
        .manage(state)
        .manage(WeatherState::new())
        .plugin(tauri_plugin_dialog::init())
        // Android's side: the token's safe, sign-in, the lock screen (nothing elsewhere).
        .plugin(tauri_plugin_cloudify_mobile::init())
        // Saved tracks and their covers, read by the window as `cloudify://localhost/track/<id>`.
        .register_asynchronous_uri_scheme_protocol("cloudify", |context, request, responder| {
            let app = context.app_handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                let downloads = app.state::<DownloadsState>();
                let local = app.state::<LocalFilesState>();
                let streams = app.state::<StreamFilesState>();
                responder.respond(downloads::protocol::handle(
                    &downloads, &local, &streams, &request,
                ));
            });
        })
        .setup(|app| {
            // Play, pause, next, previous and the mini player from anywhere (not on a phone).
            #[cfg(desktop)]
            {
                app.handle().plugin(global_keys::plugin())?;
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
                global_keys::register(app.handle());
            }
            // Headphones pulled out: the window pauses before the speakers play aloud.
            // (A phone hears this from its own system, through the plugin.)
            #[cfg(desktop)]
            {
                use tauri::Emitter;
                let handle = app.handle().clone();
                outputs::watch(move || {
                    let _ = handle.emit("output-gone", ());
                });
            }
            // Likes, follows and the rest from a hidden soundcloud.com window, past DataDome.
            #[cfg(desktop)]
            app.state::<AppState>()
                .client_unsigned()
                .set_write_relay(std::sync::Arc::new(write_relay::BrowserRelay::new(
                    app.handle().clone(),
                )));
            // On a phone, the same from a hidden WebView on the Android side.
            #[cfg(target_os = "android")]
            app.state::<AppState>()
                .client_unsigned()
                .set_write_relay(std::sync::Arc::new(write_relay_android::AndroidRelay));
            let data = app
                .path()
                .app_data_dir()
                .map_err(|error| format!("no folder for the app's data: {error}"));
            // The listening diary: a file in the app's own data folder, never anywhere else.
            let diary = match &data {
                Ok(folder) => DiaryState::open(&folder.join(diary_file::FILE)),
                Err(reason) => DiaryState::unavailable(reason.clone()),
            };
            app.manage(diary);
            // Streams joined into files, for a window that cannot hear HLS (see `stream_files`).
            let cache = app.path().app_cache_dir().ok();
            app.manage(StreamFilesState::open(cache.as_deref()));
            // What the app keeps besides the diary: saved tracks, their queue, how tracks sound.
            let stash = match &data {
                Ok(folder) => SharedStash::open(folder),
                Err(reason) => Err(reason.clone()),
            };
            // Saved tracks: the same folder; the queue a quit left goes on.
            let downloads = match &data {
                Ok(folder) => DownloadsState::open(app.handle(), folder, stash.clone()),
                Err(reason) => DownloadsState::unavailable(reason.clone()),
            };
            app.manage(downloads);
            app.manage(SoundsState::new(stash.clone()));
            app.manage(LyricsState::new(stash.clone()));
            app.manage(CatalogState::new(stash.clone()));
            app.manage(ConnectState::default());
            app.manage(ProxyState::default());
            // The optional AI layer: its setup, this month's cost and its answers, in `data/ai/`.
            app.manage(ai_state::AiState::open(data.as_deref().ok()));
            app.manage(commands::mirror::MirrorState(stash.clone()));
            app.manage(LocalFilesState::new(stash.clone(), data.as_deref().ok()));
            // «Синхронизация»: this computer's side of it in `data/sync/`; the window drives it.
            app.manage(cloud_sync::SyncState::open(data.as_deref().ok()));
            app.manage(google_drive::GoogleDriveState::default());
            app.manage(commands::update::UpdateState::default());
            app.manage(commands::storage::StorageState(stash));
            // Where the player stopped, for the next run: the same folder, for every window.
            let resume = match data {
                Ok(folder) => ResumeFiles::at(folder.join(resume_file::FOLDER)),
                Err(reason) => ResumeFiles::unavailable(reason),
            };
            app.manage(resume);
            // Presses on the lock screen and the notification reach the window as events.
            #[cfg(mobile)]
            {
                use tauri::Emitter;
                let handle = app.handle().clone();
                if let Err(error) = tauri_plugin_cloudify_mobile::on_media_action(move |action| {
                    // A link shared to Cloudify is not a press: it goes where pasted links go.
                    match action.url {
                        Some(url) if action.action == "link" => {
                            let _ = handle.emit("incoming-link", url);
                        }
                        // The system's «back»: the window decides what it closes.
                        _ if action.action == "back" => {
                            let _ = handle.emit("android-back", ());
                        }
                        _ => {
                            let _ = handle.emit("media-action", action);
                        }
                    }
                }) {
                    eprintln!("cloudify: the lock screen's buttons are not connected: {error}");
                }
            }
            // Find the `client_id` now, so the first real request does not wait for it.
            let client = app.state::<AppState>().client_unsigned();
            tauri::async_runtime::spawn(async move {
                if let Err(error) = client.warm_up().await {
                    eprintln!("cloudify: SoundCloud is not reachable yet: {error}");
                }
            });
            // A VPN switched on or off while the app runs: new connections, and the lists again.
            network_watch::start(app.handle());
            Ok(())
        })
        .on_window_event(|window, event| {
            // The sign-in window must not outlive the app's own window.
            if window.label() == "main"
                && matches!(event, WindowEvent::Destroyed)
                && let Some(signin) = window.app_handle().get_webview_window(signin::LABEL)
            {
                let _ = signin.close();
            }
            // Nor the mini player, which has no music without it; and where the mini player
            // stands is told to the main window, which keeps it for the next time.
            #[cfg(desktop)]
            match (window.label(), event) {
                ("main", WindowEvent::Destroyed) => mini::close(window.app_handle()),
                (mini::LABEL, WindowEvent::Moved(_) | WindowEvent::Resized(_)) => {
                    mini::moved(window)
                }
                (mini::LABEL, WindowEvent::Destroyed) => mini::closed(window),
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::app::app_info,
            commands::app::set_dock_icon,
            commands::app::open_project_page,
            commands::media::media_update,
            commands::media::media_stop,
            commands::media::app_leave,
            commands::media::haptic,
            commands::mini::mini_open,
            commands::mini::mini_toggle,
            commands::mini::mini_close,
            commands::mini::mini_back,
            commands::mini::global_keys,
            commands::session::session,
            commands::session::sign_in_with_window,
            commands::session::sign_in_silently,
            commands::session::sign_in_with_token,
            commands::session::sign_in_ways,
            commands::session::sign_in_with_browser,
            commands::session::stop_browser_sign_in,
            commands::session::open_disk_access_settings,
            commands::session::sign_out,
            commands::library::my_likes,
            commands::library::my_playlists,
            commands::library::my_albums,
            commands::library::my_liked_playlists,
            commands::library::my_reposts,
            commands::library::my_followings,
            commands::library::like_track,
            commands::library::unlike_track,
            commands::library::play_history,
            commands::library::playlist,
            commands::my_playlists::create_playlist,
            commands::my_playlists::rename_playlist,
            commands::my_playlists::add_to_playlist,
            commands::my_playlists::arrange_playlist,
            commands::my_playlists::delete_playlist,
            commands::links::open_link,
            commands::links::open_in_browser,
            commands::links::share_link,
            commands::clipboard::clipboard_soundcloud_link,
            commands::people::artist,
            commands::people::artist_top_tracks,
            commands::people::artist_tracks,
            commands::people::artist_albums,
            commands::people::artist_playlists,
            commands::people::artist_reposts,
            commands::people::artist_spotlight,
            commands::people::related_artists,
            commands::tracks::track,
            commands::original::download_original,
            commands::original::reveal_original,
            commands::tracks::track_comments,
            commands::tracks::post_comment,
            commands::tracks::delete_comment,
            commands::tracks::track_likers,
            commands::tracks::track_reposters,
            commands::tracks::track_in_playlists,
            commands::social::follow_user,
            commands::social::unfollow_user,
            commands::social::repost_track,
            commands::social::unrepost_track,
            commands::social::repost_playlist,
            commands::social::unrepost_playlist,
            commands::social::like_playlist,
            commands::social::unlike_playlist,
            commands::home::home_selections,
            commands::home::system_playlist,
            commands::home::feed,
            commands::genres::genre_recent,
            commands::genres::genre_popular,
            commands::inbox::notifications,
            commands::search::search_all,
            commands::search::search_tracks,
            commands::search::search_track_genres,
            commands::search::search_users,
            commands::search::search_playlists,
            commands::search::search_albums,
            commands::search::search_suggestions,
            commands::player::stream,
            commands::player::stream_file,
            commands::player::waveform,
            commands::player::track_station,
            commands::player::artist_station,
            commands::player::related_tracks,
            commands::diary::diary_start,
            commands::diary::diary_progress,
            commands::diary::diary_end,
            commands::diary::diary_liked,
            commands::diary::diary_more,
            commands::diary::diary_unreject,
            commands::diary::diary_taste,
            commands::diary::diary_plays,
            commands::diary::diary_days,
            commands::diary::diary_stats,
            commands::diary::diary_settings,
            commands::diary::diary_keep,
            commands::diary::diary_city,
            commands::diary::diary_forget,
            commands::diary::diary_clear,
            commands::resume::resume_read,
            commands::resume::resume_keep,
            commands::resume::resume_forget,
            commands::downloads::downloads,
            commands::downloads::download_tracks,
            commands::downloads::download_pause,
            commands::downloads::download_pause_all,
            commands::downloads::download_resume,
            commands::downloads::download_cancel,
            commands::downloads::download_delete,
            commands::downloads::downloads_size,
            commands::sound::sound_profile,
            commands::sound::sound_profiles_known,
            commands::sound::sound_forget,
            commands::lyrics::lyrics,
            commands::lyrics::lyrics_forget,
            commands::catalog::catalog_original,
            commands::catalog::catalog_forget,
            commands::proxy::proxy_status,
            commands::proxy::proxy_save,
            commands::proxy::proxy_test,
            commands::connect::lastfm_status,
            commands::connect::lastfm_save_keys,
            commands::connect::lastfm_begin,
            commands::connect::lastfm_finish,
            commands::connect::lastfm_disconnect,
            commands::connect::lastfm_now_playing,
            commands::connect::lastfm_scrobble,
            commands::connect::discord_set,
            commands::connect::discord_clear,
            commands::ai::ai_settings,
            commands::ai::ai_save_settings,
            commands::ai::ai_set_key,
            commands::ai::ai_check,
            commands::ai::ai_pull,
            commands::ai::ai_words,
            commands::ai::ai_assistant,
            commands::ai::ai_names,
            commands::ai::ai_describe,
            commands::ai::ai_descriptions,
            commands::ai::ai_transcript,
            commands::ai::ai_transcribe,
            commands::ai::ai_forget,
            commands::weather::weather_now,
            commands::mirror::mirror_read,
            commands::mirror::mirror_keep,
            commands::mirror::mirror_forget,
            commands::local_files::local_files,
            commands::local_files::add_local_files,
            commands::local_files::pick_files,
            commands::local_files::remove_local_files,
            commands::local_files::local_files_summary,
            commands::local_files::local_file_info,
            commands::local_files::edit_local_file,
            commands::local_files::local_sounds,
            commands::local_files::local_waveform,
            commands::local_files::local_cover_bytes,
            commands::local_files::local_picture,
            commands::storage::storage_summary,
            commands::storage::reveal_data_folder,
            commands::sync::sync_clouds,
            commands::sync::sync_status,
            commands::sync::sync_connect,
            commands::sync::sync_disconnect,
            commands::sync::sync_run,
            commands::sync::sync_reveal_folder,
            commands::sync::drive_account,
            commands::sync::drive_set_client,
            commands::sync::drive_forget,
            commands::update::update_check,
            commands::update::update_install,
        ])
        .run(tauri::generate_context!())
        .expect("Cloudify failed to start");
}

#[cfg(test)]
mod webview_args_test {
    #[test]
    fn the_main_window_starts_with_the_same_arguments() {
        let conf: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert_eq!(
            conf["app"]["windows"][0]["additionalBrowserArgs"],
            super::WEBVIEW_ARGS
        );
    }
}
