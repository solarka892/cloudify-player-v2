//! Every `#[tauri::command]` the frontend can call, grouped by area.
//! Each one has a typed twin in `src/api/`.

pub mod ai;
pub mod app;
pub mod catalog;
pub mod clipboard;
pub mod connect;
pub mod diary;
pub mod downloads;
pub mod genres;
pub mod home;
pub mod inbox;
pub mod library;
pub mod links;
pub mod local_files;
pub mod lyrics;
pub mod media;
pub mod mini;
pub mod mirror;
pub mod my_playlists;
pub mod original;
pub mod people;
pub mod player;
pub mod proxy;
pub mod resume;
pub mod search;
pub mod session;
pub mod social;
pub mod sound;
pub mod storage;
pub mod sync;
pub mod tracks;
pub mod update;
pub mod weather;
