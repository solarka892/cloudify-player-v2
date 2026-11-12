//! Every `#[tauri::command]` the frontend can call, grouped by area.
//! Each one has a typed twin in `src/api/`.

pub mod app;
pub mod diary;
pub mod inbox;
pub mod library;
pub mod people;
pub mod player;
pub mod resume;
pub mod search;
pub mod session;
