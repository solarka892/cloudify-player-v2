//! The client against local mock servers: where keys and tokens go, how
//! refusals are read, and how lists are paged. One mock server stands in for
//! soundcloud.com (the `client_id` lookup), another for api-v2.

use std::time::Duration;

use futures_util::future::join_all;
use serde_json::{Value, json};
use soundcloud::{
    Client, Cursor, ErrorKind, NotificationKind, OffsetRequest, PageRequest, Resource,
    StreamProtocol, Token, TrackFilters, TrackOrPlaylist,
};
use url::Url;
use wiremock::matchers::{body_json, header, method, path, query_param, query_param_is_missing};
use wiremock::{Mock, MockServer, Request, ResponseTemplate};

const KEY_A: &str = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const KEY_B: &str = "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const TOKEN: &str = "2-123456-42-AbCdEfGhIjKl";

/// soundcloud.com and api-v2, both local.
struct World {
    web: MockServer,
    api: MockServer,
}

impl World {
    async fn new() -> Self {
        Self {
            web: MockServer::start().await,
            api: MockServer::start().await,
        }
    }

    fn client(&self) -> Client {
        Client::builder()
            .web_base(Url::parse(&self.web.uri()).unwrap())
            .api_base(Url::parse(&self.api.uri()).unwrap())
            .build()
            .unwrap()
    }

    fn signed_in_client(&self) -> Client {
        let client = self.client();
        client.set_token(Token::new(TOKEN).unwrap());
        client
    }

    /// The home page, listing two bundles.
    async fn serve_page(&self, times: u64) {
        let html = r#"<!DOCTYPE html><html><head>
            <script crossorigin src="/assets/vendor.js"></script>
            <script crossorigin src="/assets/app.js"></script>
        </head></html>"#;
        Mock::given(method("GET"))
            .and(path("/"))
            .respond_with(ResponseTemplate::new(200).set_body_string(html))
            .expect(times)
            .mount(&self.web)
            .await;
    }

    /// The page plus a last bundle holding `key`, for as long as the test runs.
    async fn serve_key(&self, key: &str) {
        self.serve_page(1).await;
        Mock::given(method("GET"))
            .and(path("/assets/app.js"))
            .respond_with(ResponseTemplate::new(200).set_body_string(bundle(key)))
            .mount(&self.web)
            .await;
    }

    /// A first lookup that finds `first`, then every later one `second`.
    async fn serve_rotating_key(&self, first: &str, second: &str) {
        self.serve_page(2).await;
        Mock::given(method("GET"))
            .and(path("/assets/app.js"))
            .respond_with(ResponseTemplate::new(200).set_body_string(bundle(first)))
            .up_to_n_times(1)
            .with_priority(1)
            .mount(&self.web)
            .await;
        Mock::given(method("GET"))
            .and(path("/assets/app.js"))
            .respond_with(ResponseTemplate::new(200).set_body_string(bundle(second)))
            .with_priority(2)
            .mount(&self.web)
            .await;
    }

    async fn api_requests(&self) -> Vec<Request> {
        self.api.received_requests().await.unwrap_or_default()
    }

    async fn web_requests(&self) -> Vec<Request> {
        self.web.received_requests().await.unwrap_or_default()
    }
}

fn bundle(key: &str) -> String {
    format!(r#"(()=>{{var e={{env:"production",client_id:"{key}",api:"x"}};}})();"#)
}

fn track(id: u64) -> Value {
    json!({
        "id": id,
        "kind": "track",
        "title": format!("Track {id}"),
        "duration": 1000,
        "user": { "id": 100, "username": "artist" },
    })
}

fn user(id: u64) -> Value {
    json!({ "id": id, "kind": "user", "username": format!("user {id}") })
}

fn ok_json(body: Value) -> ResponseTemplate {
    ResponseTemplate::new(200).set_body_json(body)
}

#[tokio::test]
async fn the_key_is_read_from_the_last_bundle_first() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/assets/vendor.js"))
        .respond_with(ResponseTemplate::new(200).set_body_string("no key here"))
        .expect(0)
        .mount(&world.web)
        .await;
    Mock::given(method("GET"))
        .and(path("/tracks/1"))
        .and(query_param("client_id", KEY_A))
        .respond_with(ok_json(track(1)))
        .expect(1)
        .mount(&world.api)
        .await;

    let track = world.client().track(1).await.unwrap();
    assert_eq!(track.title, "Track 1");
}

#[tokio::test]
async fn concurrent_callers_share_one_lookup() {
    let world = World::new().await;
    let html = r#"<script src="/assets/app.js"></script>"#;
    Mock::given(path("/"))
        .respond_with(
            ResponseTemplate::new(200)
                .set_body_string(html)
                .set_delay(Duration::from_millis(200)),
        )
        .expect(1)
        .mount(&world.web)
        .await;
    Mock::given(path("/assets/app.js"))
        .respond_with(ResponseTemplate::new(200).set_body_string(bundle(KEY_A)))
        .expect(1)
        .mount(&world.web)
        .await;
    Mock::given(path("/tracks/1"))
        .respond_with(ok_json(track(1)))
        .expect(8)
        .mount(&world.api)
        .await;

    let client = world.client();
    let results = join_all((0..8).map(|_| client.track(1))).await;
    assert!(results.iter().all(Result::is_ok));
}

#[tokio::test]
async fn a_refused_key_is_replaced_and_the_request_retried_once() {
    let world = World::new().await;
    world.serve_rotating_key(KEY_A, KEY_B).await;
    Mock::given(path("/tracks/1"))
        .and(query_param("client_id", KEY_A))
        .respond_with(ResponseTemplate::new(401))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/tracks/1"))
        .and(query_param("client_id", KEY_B))
        .respond_with(ok_json(track(1)))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.client();
    assert_eq!(client.track(1).await.unwrap().id, 1);
}

#[tokio::test]
async fn a_second_401_with_a_session_means_the_session_is_over() {
    let world = World::new().await;
    world.serve_rotating_key(KEY_A, KEY_B).await;
    Mock::given(path("/me"))
        .respond_with(ResponseTemplate::new(401))
        .expect(2)
        .mount(&world.api)
        .await;

    let error = world.signed_in_client().me().await.unwrap_err();
    assert_eq!(error.kind(), ErrorKind::Unauthorized);
}

#[tokio::test]
async fn a_second_401_without_a_session_blames_the_key() {
    let world = World::new().await;
    world.serve_rotating_key(KEY_A, KEY_B).await;
    Mock::given(path("/tracks/1"))
        .respond_with(ResponseTemplate::new(401))
        .expect(2)
        .mount(&world.api)
        .await;

    let error = world.client().track(1).await.unwrap_err();
    assert_eq!(error.kind(), ErrorKind::ClientId);
}

#[tokio::test]
async fn finding_the_same_key_again_stops_the_lookups() {
    let world = World::new().await;
    // Two lookups in all: the first, and one re-check after the first refusal.
    world.serve_page(2).await;
    Mock::given(path("/assets/app.js"))
        .respond_with(ResponseTemplate::new(200).set_body_string(bundle(KEY_A)))
        .expect(2)
        .mount(&world.web)
        .await;
    // A dead session: no retry with an unchanged key, and no lookup storm.
    Mock::given(path("/me"))
        .respond_with(ResponseTemplate::new(401))
        .expect(3)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    for _ in 0..3 {
        assert_eq!(
            client.me().await.unwrap_err().kind(),
            ErrorKind::Unauthorized
        );
    }
}

#[tokio::test]
async fn datadome_refusing_a_write_is_reported_as_bot_protection() {
    let world = World::new().await;
    // One lookup only: DataDome says nothing about the key.
    world.serve_key(KEY_A).await;
    let origin = world.web.uri();
    Mock::given(method("GET"))
        .and(path("/me"))
        .respond_with(ok_json(json!({ "id": 42, "username": "me" })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("PUT"))
        .and(path("/users/42/track_likes/7"))
        .and(query_param("client_id", KEY_A))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .and(header("origin", origin.as_str()))
        .and(header("referer", format!("{origin}/").as_str()))
        .and(header("content-type", "application/json"))
        .and(body_json(json!({})))
        .respond_with(
            ResponseTemplate::new(403)
                .insert_header("x-datadome", "protected")
                .set_body_json(json!({ "url": "https://geo.captcha-delivery.com/captcha/" })),
        )
        .expect(1)
        .mount(&world.api)
        .await;

    let error = world.signed_in_client().like_track(7).await.unwrap_err();
    assert_eq!(error.kind(), ErrorKind::BotFiltered);
}

#[tokio::test]
async fn writes_succeed_with_the_users_id_cached() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/me"))
        .respond_with(ok_json(json!({ "id": 42, "username": "me" })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("PUT"))
        .and(path("/users/42/playlist_likes/5"))
        .respond_with(ResponseTemplate::new(200).set_body_string("{}"))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("POST"))
        .and(path("/me/followings/9"))
        .respond_with(ResponseTemplate::new(201))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("DELETE"))
        .and(path("/users/42/track_likes/7"))
        .respond_with(ResponseTemplate::new(200))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    client.like_playlist(5).await.unwrap();
    client.follow(9).await.unwrap();
    client.unlike_track(7).await.unwrap();
}

#[tokio::test]
async fn the_token_goes_to_the_api_and_nowhere_else() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/tracks/1"))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .respond_with(ok_json(track(1)))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    client.track(1).await.unwrap();

    let web = world.web_requests().await;
    assert_eq!(web.len(), 2, "the page and one bundle");
    for request in &web {
        assert!(
            !request.headers.contains_key("authorization"),
            "{}",
            request.url
        );
        assert!(
            !request.url.as_str().contains("client_id"),
            "{}",
            request.url
        );
    }

    // A cursor or a waveform URL naming another host is refused before sending.
    let foreign: Cursor =
        serde_json::from_value(json!(format!("{}/users/1/followers", world.web.uri()))).unwrap();
    let error = client
        .user_followers(1, PageRequest::after(foreign))
        .await
        .unwrap_err();
    assert_eq!(error.kind(), ErrorKind::InvalidInput);
    let error = client
        .waveform(&format!("{}/w.json", world.web.uri()))
        .await
        .unwrap_err();
    assert_eq!(error.kind(), ErrorKind::InvalidInput);
    assert_eq!(world.web_requests().await.len(), 2);
}

#[tokio::test]
async fn signed_out_private_calls_send_nothing() {
    let world = World::new().await;
    let client = world.client();
    for error in [
        client.me().await.unwrap_err(),
        client.feed(PageRequest::default()).await.unwrap_err(),
        client
            .play_history(PageRequest::default())
            .await
            .unwrap_err(),
        client.like_track(1).await.unwrap_err(),
        client.follow(1).await.unwrap_err(),
        client.activities(PageRequest::default()).await.unwrap_err(),
    ] {
        assert_eq!(error.kind(), ErrorKind::SignInRequired);
    }
    assert!(world.web_requests().await.is_empty());
    assert!(world.api_requests().await.is_empty());
}

#[tokio::test]
async fn cursor_pages_follow_next_href_with_a_fresh_key() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let next_href = format!(
        "{}/users/5/followers?offset=1700000000000&limit=2&client_id=STALEKEY",
        world.api.uri()
    );
    Mock::given(path("/users/5/followers"))
        .and(query_param_is_missing("offset"))
        .and(query_param("linked_partitioning", "1"))
        .and(query_param("limit", "2"))
        .respond_with(ok_json(json!({
            "collection": [user(1), user(2)],
            "next_href": next_href,
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/users/5/followers"))
        .and(query_param("offset", "1700000000000"))
        .and(query_param("client_id", KEY_A))
        .respond_with(ok_json(
            json!({ "collection": [user(3)], "next_href": null }),
        ))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.client();
    let first = client
        .user_followers(5, PageRequest::first(2))
        .await
        .unwrap();
    assert_eq!(first.items.len(), 2);
    let cursor = first.next.expect("a second page");
    assert!(!cursor.as_str().contains("client_id"));

    // The cursor travels through the frontend as a plain string.
    let cursor: Cursor = serde_json::from_value(serde_json::to_value(&cursor).unwrap()).unwrap();
    let second = client
        .user_followers(5, PageRequest::after(cursor))
        .await
        .unwrap();
    assert_eq!(second.items[0].username, "user 3");
    assert!(second.next.is_none());

    for request in world.api_requests().await {
        assert!(!request.url.as_str().contains("STALEKEY"));
    }
}

#[tokio::test]
async fn a_tracks_people_and_playlists_are_cursor_lists() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    for (route, body) in [
        (
            "/tracks/7/likers",
            json!({ "collection": [user(1), user(2)] }),
        ),
        ("/tracks/7/reposters", json!({ "collection": [user(3)] })),
        (
            "/tracks/7/playlists_without_albums",
            json!({ "collection": [{ "id": 9, "kind": "playlist", "title": "Ночь", "tracks": [] }] }),
        ),
    ] {
        Mock::given(method("GET"))
            .and(path(route))
            .and(query_param("linked_partitioning", "1"))
            .and(query_param("client_id", KEY_A))
            .respond_with(ok_json(body))
            .expect(1)
            .mount(&world.api)
            .await;
    }

    let client = world.client();
    let likers = client
        .track_likers(7, PageRequest::first(20))
        .await
        .unwrap();
    assert_eq!(likers.items.len(), 2);
    assert!(likers.next.is_none());
    let reposters = client
        .track_reposters(7, PageRequest::first(20))
        .await
        .unwrap();
    assert_eq!(reposters.items[0].username, "user 3");
    let playlists = client
        .track_in_playlists(7, PageRequest::first(20))
        .await
        .unwrap();
    assert_eq!(playlists.items[0].title, "Ночь");
}

#[tokio::test]
async fn a_profiles_spotlight_keeps_tracks_and_playlists_by_kind() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("GET"))
        .and(path("/users/5/spotlight"))
        .respond_with(ok_json(json!({
            "collection": [
                track(1),
                { "id": 2, "kind": "playlist", "title": "EP", "tracks": [] },
                { "id": 3, "kind": "something-new" },
            ],
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let pinned = world
        .client()
        .user_spotlight(5, PageRequest::first(10))
        .await
        .unwrap();
    let kinds: Vec<&str> = pinned
        .items
        .iter()
        .map(|item| match item {
            soundcloud::TrackOrPlaylist::Track(_) => "track",
            soundcloud::TrackOrPlaylist::Playlist(_) => "playlist",
        })
        .collect();
    assert_eq!(kinds, ["track", "playlist"]);
}

#[tokio::test]
async fn a_new_playlist_is_sent_with_its_name_sharing_and_tracks() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("POST"))
        .and(path("/playlists"))
        .and(body_json(json!({
            "playlist": { "title": "Ночь", "sharing": "private", "tracks": [1, 2] }
        })))
        .respond_with(ok_json(
            json!({ "id": 77, "kind": "playlist", "title": "Ночь", "tracks": [] }),
        ))
        .expect(1)
        .mount(&world.api)
        .await;

    let made = world
        .signed_in_client()
        .create_playlist("  Ночь ", false, &[1, 2])
        .await
        .unwrap();
    assert_eq!(made.id, 77);
    // A blank name is refused before anything is sent.
    assert!(
        world
            .signed_in_client()
            .create_playlist("   ", true, &[])
            .await
            .is_err()
    );
}

#[tokio::test]
async fn a_rename_never_sends_the_track_list() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("PUT"))
        .and(path("/playlists/5"))
        .and(body_json(json!({ "playlist": { "title": "Новое" } })))
        .respond_with(ok_json(json!({ "id": 5 })))
        .expect(1)
        .mount(&world.api)
        .await;
    world
        .signed_in_client()
        .rename_playlist(5, "Новое")
        .await
        .unwrap();
}

#[tokio::test]
async fn adding_a_track_sends_the_whole_list_once_and_never_twice() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("GET"))
        .and(path("/playlists/5"))
        .respond_with(ok_json(json!({
            "id": 5, "kind": "playlist", "track_count": 3,
            "tracks": [{ "id": 1 }, { "id": 2, "title": "whole" }, { "id": 3, "oddly": true }],
        })))
        .mount(&world.api)
        .await;
    Mock::given(method("PUT"))
        .and(path("/playlists/5"))
        .and(body_json(json!({ "playlist": { "tracks": [1, 2, 3, 9] } })))
        .respond_with(ok_json(json!({ "id": 5 })))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    assert!(client.add_to_playlist(5, 9).await.unwrap());
    // Already there: nothing is sent.
    assert!(!client.add_to_playlist(5, 2).await.unwrap());
}

#[tokio::test]
async fn a_track_list_that_came_back_short_is_never_sent() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("GET"))
        .and(path("/playlists/6"))
        .respond_with(ok_json(json!({
            "id": 6, "kind": "playlist", "track_count": 4, "tracks": [{ "id": 1 }],
        })))
        .mount(&world.api)
        .await;
    Mock::given(method("PUT"))
        .and(path("/playlists/6"))
        .respond_with(ok_json(json!({})))
        .expect(0)
        .mount(&world.api)
        .await;

    let refused = world.signed_in_client().add_to_playlist(6, 9).await;
    assert!(refused.is_err());
}

#[tokio::test]
async fn arranging_changes_the_list_soundcloud_holds_and_nothing_else() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    // 7 was never in the app's list: it keeps its place.
    Mock::given(method("GET"))
        .and(path("/playlists/5"))
        .respond_with(ok_json(json!({
            "id": 5, "kind": "playlist", "track_count": 4,
            "tracks": [{ "id": 1 }, { "id": 7 }, { "id": 2, "title": "whole" }, { "id": 3 }],
        })))
        .mount(&world.api)
        .await;
    Mock::given(method("PUT"))
        .and(path("/playlists/5"))
        .and(body_json(json!({ "playlist": { "tracks": [3, 7, 1] } })))
        .respond_with(ok_json(json!({ "id": 5 })))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    let now = client.arrange_playlist(5, &[3, 2, 1], &[2]).await.unwrap();
    assert_eq!(now, [3, 7, 1]);
    // Nothing would change: nothing is sent.
    let same = client.arrange_playlist(5, &[1, 2, 3], &[9]).await.unwrap();
    assert_eq!(same, [1, 7, 2, 3]);
}

#[tokio::test]
async fn a_short_list_is_never_arranged() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("GET"))
        .and(path("/playlists/6"))
        .respond_with(ok_json(json!({
            "id": 6, "kind": "playlist", "track_count": 4, "tracks": [{ "id": 1 }, { "id": 2 }],
        })))
        .mount(&world.api)
        .await;
    Mock::given(method("PUT"))
        .and(path("/playlists/6"))
        .respond_with(ok_json(json!({})))
        .expect(0)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    assert!(client.arrange_playlist(6, &[2, 1], &[]).await.is_err());
    assert!(client.arrange_playlist(6, &[], &[1]).await.is_err());
}

#[tokio::test]
async fn a_playlist_is_deleted_by_its_id() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("DELETE"))
        .and(path("/playlists/5"))
        .respond_with(ResponseTemplate::new(200))
        .expect(1)
        .mount(&world.api)
        .await;
    world.signed_in_client().delete_playlist(5).await.unwrap();
}

#[tokio::test]
async fn search_pages_by_offset_with_filters() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/search/tracks"))
        .and(query_param("q", "deep cuts"))
        .and(query_param("offset", "0"))
        .and(query_param("limit", "2"))
        .and(query_param("filter.genre", "deep house"))
        .and(query_param("filter.duration", "long"))
        .respond_with(ok_json(json!({
            "collection": [track(1), track(2)],
            "total_results": 9,
            "next_href": format!("{}/search/tracks?query_urn=x&offset=2&limit=2&q=deep%20cuts", world.api.uri()),
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let filters: TrackFilters =
        serde_json::from_value(json!({ "genre": "Deep House", "duration": "long" })).unwrap();
    let page = world
        .client()
        .search_tracks(
            "  deep cuts ",
            &filters,
            OffsetRequest {
                offset: 0,
                limit: Some(2),
            },
        )
        .await
        .unwrap();
    assert_eq!(page.items.len(), 2);
    assert_eq!(page.total, Some(9));
    assert_eq!(page.next_offset, Some(2));

    let error = world
        .client()
        .search("   ", OffsetRequest::default())
        .await
        .unwrap_err();
    assert_eq!(error.kind(), ErrorKind::InvalidInput);
}

#[tokio::test]
async fn genre_counts_leave_the_genre_out_and_keep_the_other_filters() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/search/tracks"))
        .and(query_param("q", "pyrokinesis"))
        .and(query_param("facet", "genre"))
        .and(query_param("limit", "1"))
        .and(query_param("filter.duration", "long"))
        .and(query_param_is_missing("filter.genre"))
        .respond_with(ok_json(json!({
            "collection": [track(1)],
            "total_results": 13,
            "facets": [{ "name": "genre", "facets": [
                { "value": "rock", "count": 1, "filter": "filter.genre=rock" },
                { "value": "ambient", "count": 2, "filter": "filter.genre=ambient" },
            ]}],
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let filters: TrackFilters =
        serde_json::from_value(json!({ "genre": "Rock", "duration": "long" })).unwrap();
    let genres = world
        .client()
        .search_track_genres("pyrokinesis", &filters)
        .await
        .unwrap();
    let counts: Vec<(&str, u64)> = genres
        .iter()
        .map(|genre| (genre.genre.as_str(), genre.count))
        .collect();
    assert_eq!(counts, [("ambient", 2), ("rock", 1)]);
}

#[tokio::test]
async fn stream_prefers_progressive_mp3_and_sends_the_session_on_both_hops() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let api = world.api.uri();
    let auth = format!("OAuth {TOKEN}");
    let transcoding = |name: &str, protocol: &str, mime: &str, preset: &str| {
        json!({
            "url": format!("{api}/media/soundcloud:tracks:9/{name}/stream/{protocol}"),
            "preset": preset, "snipped": false, "quality": "sq",
            "format": { "protocol": protocol, "mime_type": mime },
        })
    };
    let mut body = track(9);
    body["track_authorization"] = json!("TRACK-AUTH");
    body["media"] = json!({ "transcodings": [
        transcoding("enc", "cbc-encrypted-hls", "audio/mp4; codecs=\"mp4a.40.2\"", "aac_160k"),
        transcoding("abr", "hls", "audio/mpegurl", "abr_sq"),
        transcoding("aac", "hls", "audio/mp4; codecs=\"mp4a.40.2\"", "aac_160k"),
        transcoding("mp3", "progressive", "audio/mpeg", "mp3_1_0"),
    ]});
    Mock::given(path("/tracks/9"))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(body))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/media/soundcloud:tracks:9/mp3/stream/progressive"))
        .and(query_param("track_authorization", "TRACK-AUTH"))
        .and(query_param("client_id", KEY_A))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(
            json!({ "url": "https://cf-media.sndcdn.com/x.128.mp3?Policy=p" }),
        ))
        .expect(1)
        .mount(&world.api)
        .await;

    let stream = world.signed_in_client().stream(9).await.unwrap();
    assert_eq!(stream.protocol, StreamProtocol::Progressive);
    assert_eq!(stream.mime_type, "audio/mpeg");
    assert_eq!(stream.url, "https://cf-media.sndcdn.com/x.128.mp3?Policy=p");
    assert!(!stream.preview);
}

#[tokio::test]
async fn a_refused_transcoding_falls_back_to_the_next() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let api = world.api.uri();
    let mut body = track(9);
    body["media"] = json!({ "transcodings": [
        { "url": format!("{api}/media/t/aac/stream/hls"), "preset": "aac_160k", "snipped": false,
          "quality": "sq", "format": { "protocol": "hls", "mime_type": "audio/mp4; codecs=\"mp4a.40.2\"" } },
        { "url": format!("{api}/media/t/mp3/stream/progressive"), "preset": "mp3_1_0", "snipped": false,
          "quality": "sq", "format": { "protocol": "progressive", "mime_type": "audio/mpeg" } },
    ]});
    Mock::given(path("/tracks/9"))
        .respond_with(ok_json(body))
        .mount(&world.api)
        .await;
    // A rights refusal on playback is not a stale key: no new lookup.
    Mock::given(path("/media/t/mp3/stream/progressive"))
        .respond_with(ResponseTemplate::new(403))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/media/t/aac/stream/hls"))
        .respond_with(ok_json(
            json!({ "url": "https://playback.media-streaming.soundcloud.cloud/x/playlist.m3u8" }),
        ))
        .expect(1)
        .mount(&world.api)
        .await;

    let stream = world.client().stream(9).await.unwrap();
    assert_eq!(stream.protocol, StreamProtocol::Hls);
    assert!(stream.url.ends_with("playlist.m3u8"));
}

#[tokio::test]
async fn a_drm_only_track_is_not_available() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let mut body = track(9);
    body["media"] = json!({ "transcodings": [
        { "url": format!("{}/media/t/enc/stream/ctr-encrypted-hls", world.api.uri()), "preset": "aac_160k",
          "snipped": false, "quality": "sq",
          "format": { "protocol": "ctr-encrypted-hls", "mime_type": "audio/mp4; codecs=\"mp4a.40.2\"" } },
    ]});
    Mock::given(path("/tracks/9"))
        .respond_with(ok_json(body))
        .expect(1)
        .mount(&world.api)
        .await;

    let error = world.client().stream(9).await.unwrap_err();
    assert_eq!(error.kind(), ErrorKind::NotAvailable);
    assert_eq!(world.api_requests().await.len(), 1, "nothing was resolved");
}

#[tokio::test]
async fn playlists_are_filled_in_and_kept_in_order() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    // Two complete tracks, then stubs for 3..=60 and for 61, which SoundCloud
    // no longer returns.
    let mut entries: Vec<Value> = vec![track(1), track(2)];
    entries.extend((3..=61).map(|id| json!({ "id": id, "kind": "track", "policy": "ALLOW" })));
    Mock::given(path("/playlists/3"))
        .and(query_param("representation", "full"))
        .respond_with(ok_json(json!({
            "id": 3, "kind": "playlist", "title": "Long", "track_count": 61, "tracks": entries,
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    // Answers in reverse order, as `/tracks?ids=` keeps no order either.
    Mock::given(path("/tracks"))
        .respond_with(|request: &Request| {
            let ids: Vec<u64> = request
                .url
                .query_pairs()
                .find(|(name, _)| name == "ids")
                .map(|(_, value)| value.split(',').map(|id| id.parse().unwrap()).collect())
                .unwrap_or_default();
            if ids.len() > 50 {
                return ResponseTemplate::new(400);
            }
            let tracks: Vec<Value> = ids
                .iter()
                .rev()
                .filter(|id| **id != 61)
                .map(|id| track(*id))
                .collect();
            ok_json(Value::Array(tracks))
        })
        .expect(2)
        .mount(&world.api)
        .await;

    let playlist = world.client().playlist(3).await.unwrap();
    let ids: Vec<u64> = playlist.tracks.unwrap().iter().map(|t| t.id).collect();
    assert_eq!(ids, (1..=60).collect::<Vec<_>>());
}

#[tokio::test]
async fn pasted_links_are_normalised_before_resolving() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/resolve"))
        .and(query_param(
            "url",
            "https://soundcloud.com/forss/flickermood",
        ))
        .respond_with(ok_json(track(293)))
        .expect(1)
        .mount(&world.api)
        .await;

    let resolved = world
        .client()
        .resolve("m.soundcloud.com/forss/flickermood/?si=abc#t=0:30")
        .await
        .unwrap();
    assert!(matches!(resolved, Resource::Track(track) if track.id == 293));

    let error = world
        .client()
        .resolve("https://example.com/forss")
        .await
        .unwrap_err();
    assert_eq!(error.kind(), ErrorKind::InvalidInput);
}

#[tokio::test]
async fn a_transcoding_off_the_api_host_is_never_asked() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let mut body = track(9);
    // A payload naming another host must not draw the session (or the key) there.
    body["media"] = json!({ "transcodings": [
        { "url": format!("{}/media/t/mp3/stream/progressive", world.web.uri()), "preset": "mp3_1_0",
          "snipped": false, "quality": "sq", "format": { "protocol": "progressive", "mime_type": "audio/mpeg" } },
    ]});
    Mock::given(path("/tracks/9"))
        .respond_with(ok_json(body))
        .expect(1)
        .mount(&world.api)
        .await;

    let error = world.signed_in_client().stream(9).await.unwrap_err();
    assert_eq!(error.kind(), ErrorKind::NotAvailable);
    for request in world.web_requests().await {
        assert!(!request.url.path().starts_with("/media"), "{}", request.url);
    }
}

#[tokio::test]
async fn home_rows_keep_soundclouds_own_playlists() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/mixed-selections"))
        .respond_with(ok_json(json!({
            "collection": [
                {
                    "urn": "soundcloud:selections:personalised-curated-global",
                    "title": "Curated by SoundCloud",
                    "kind": "selection",
                    "items": { "collection": [
                        { "kind": "playlist", "id": 728644707, "title": "Tomorrow's Rap Hits",
                          "track_count": 149, "artwork_url": "https://i1.sndcdn.com/artworks-a-large.jpg" },
                    ]},
                },
                {
                    "urn": "soundcloud:selections:trending-by-genre-playlists",
                    "title": "Trending by genre",
                    "kind": "selection",
                    "items": { "collection": [
                        { "kind": "system-playlist",
                          "id": "soundcloud:system-playlists:trending-by-genre:house",
                          "urn": "soundcloud:system-playlists:trending-by-genre:house",
                          "title": "House", "artwork_url": null,
                          "calculated_artwork_url": "https://i1.sndcdn.com/artworks-h-large.jpg",
                          "user": { "id": 193, "username": "SoundCloud" },
                          "tracks": [{ "id": 1, "kind": "track" }, { "id": 2, "kind": "track" }] },
                    ]},
                },
            ],
            "next_href": null,
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let rows = world.client().mixed_selections(10).await.unwrap();
    assert_eq!(rows.len(), 2);
    let curated = &rows[0].playlists[0];
    assert!(!curated.is_system());
    assert_eq!((curated.id, curated.track_count), (728644707, 149));
    let house = &rows[1].playlists[0];
    assert!(house.is_system());
    assert_eq!(
        house.urn,
        "soundcloud:system-playlists:trending-by-genre:house"
    );
    assert_eq!(
        house.artwork_url.as_deref(),
        Some("https://i1.sndcdn.com/artworks-h-large.jpg")
    );
    assert_eq!(house.track_count, 2);
}

#[tokio::test]
async fn a_system_playlist_opens_by_urn_and_is_filled_in() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let urn = "soundcloud:system-playlists:trending-by-genre:house";
    // Every track a stub, as SoundCloud sends them; 4 is gone from SoundCloud.
    let stubs: Vec<Value> = [3, 1, 4, 2]
        .iter()
        .map(|id| json!({ "id": id, "kind": "track", "policy": "ALLOW" }))
        .collect();
    Mock::given(method("GET"))
        .and(path(format!("/system-playlists/{urn}")))
        .and(query_param("client_id", KEY_A))
        .respond_with(ok_json(json!({
            "urn": urn, "id": urn, "kind": "system-playlist", "title": "House",
            "calculated_artwork_url": "https://i1.sndcdn.com/artworks-h-large.jpg",
            "user": { "id": 193, "username": "SoundCloud" },
            "tracks": stubs,
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/tracks"))
        .and(query_param("ids", "3,1,4,2"))
        .respond_with(ok_json(json!([track(2), track(1), track(3)])))
        .expect(1)
        .mount(&world.api)
        .await;

    let playlist = world.client().system_playlist(urn).await.unwrap();
    assert!(playlist.is_system());
    assert_eq!(playlist.title, "House");
    assert_eq!(playlist.track_count, 4);
    let tracks = playlist.tracks.expect("filled in");
    let ids: Vec<u64> = tracks.iter().map(|t| t.id).collect();
    assert_eq!(ids, [3, 1, 2]);
    assert_eq!(playlist.duration_ms, 3000, "the tracks' own lengths");
}

#[tokio::test]
async fn a_strange_system_urn_is_refused_before_sending() {
    let world = World::new().await;
    let client = world.signed_in_client();
    for urn in [
        "soundcloud:playlists:5",
        "soundcloud:system-playlists:../../me",
        "soundcloud:system-playlists:x?limit=1",
    ] {
        let error = client.system_playlist(urn).await.unwrap_err();
        assert_eq!(error.kind(), ErrorKind::InvalidInput, "{urn}");
    }
    assert!(world.web_requests().await.is_empty());
    assert!(world.api_requests().await.is_empty());
}

#[tokio::test]
async fn the_feed_reads_posts_and_reposts_page_by_page() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let auth = format!("OAuth {TOKEN}");
    let next_href = format!(
        "{}/stream?offset=2026-11-10T08%3A00%3A00.000Z%2Ctrack-reposts%2C123&limit=4",
        world.api.uri()
    );
    let reposter = json!({ "id": 7, "username": "a friend" });
    Mock::given(path("/stream"))
        .and(query_param_is_missing("offset"))
        .and(query_param("linked_partitioning", "1"))
        .and(query_param("limit", "4"))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(json!({
            "collection": [
                { "type": "track", "created_at": "2026-11-12T09:00:00Z", "track": track(1),
                  "user": { "id": 100, "username": "artist" } },
                { "type": "track-repost", "created_at": "2026-11-11T20:00:00Z", "track": track(2),
                  "user": reposter, "caption": "listen" },
                { "type": "track-promoted", "track": track(3), "user": { "id": 9, "username": "ad" } },
                { "type": "playlist-repost", "created_at": "2026-11-10T08:00:00Z",
                  "playlist": { "id": 50, "title": "a mix", "track_count": 12 },
                  "user": reposter },
            ],
            "next_href": next_href,
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/stream"))
        .and(query_param(
            "offset",
            "2026-11-10T08:00:00.000Z,track-reposts,123",
        ))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(json!({
            "collection": [
                { "type": "playlist", "created_at": "2026-11-09T12:00:00Z",
                  "playlist": { "id": 51, "title": "an album", "is_album": true },
                  "user": { "id": 100, "username": "artist" } },
            ],
            "next_href": null,
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    let first = client.feed(PageRequest::first(4)).await.unwrap();
    assert_eq!(first.items.len(), 3, "the promotion is left out");
    assert!(first.items[0].reposted_by.is_none());
    assert_eq!(
        first.items[0].created_at.as_deref(),
        Some("2026-11-12T09:00:00Z")
    );
    let repost = &first.items[1];
    assert_eq!(repost.reposted_by.as_ref().unwrap().username, "a friend");
    assert!(matches!(repost.item, TrackOrPlaylist::Track(ref t) if t.id == 2));
    assert!(matches!(first.items[2].item, TrackOrPlaylist::Playlist(ref p) if p.id == 50));

    let second = client
        .feed(PageRequest::after(first.next.expect("a second page")))
        .await
        .unwrap();
    assert!(second.next.is_none());
    assert!(matches!(second.items[0].item, TrackOrPlaylist::Playlist(ref p) if p.is_album));
}

/// `/me` once, for the session's own id, which the inbox routes are keyed on.
async fn serve_me(world: &World) {
    Mock::given(method("GET"))
        .and(path("/me"))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .respond_with(ok_json(json!({ "id": 42, "username": "me" })))
        .expect(1)
        .mount(&world.api)
        .await;
}

#[tokio::test]
async fn notifications_say_who_did_what_and_page_on() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    serve_me(&world).await;
    let auth = format!("OAuth {TOKEN}");
    let next_href = format!(
        "{}/activities?cursor=2026-11-10T00%3A00%3A00Z&limit=4&client_id=STALEKEY",
        world.api.uri()
    );
    Mock::given(method("GET"))
        .and(path("/activities"))
        .and(query_param_is_missing("cursor"))
        .and(query_param("linked_partitioning", "1"))
        .and(query_param("limit", "4"))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(json!({
            "collection": [
                { "type": "favoriting", "created_at": "2026-11-12T08:00:00Z",
                  "user": user(5), "origin": track(1) },
                // A type the app does not know, and something that is not an entry at all.
                { "type": "track-promoted", "origin": track(2) },
                "not an entry",
                { "type": "comment", "created_at": 1_793_621_497_000_u64,
                  "user": { "id": "five", "username": "odd" },
                  "origin": { "kind": "comment", "body": "огонь", "user": user(6), "track": track(3) } },
                { "type": "affiliation", "user": user(42), "origin": user(9) },
            ],
            "next_href": next_href,
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("GET"))
        .and(path("/activities"))
        .and(query_param("cursor", "2026-11-10T00:00:00Z"))
        .and(query_param("client_id", KEY_A))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(json!({ "collection": [], "next_href": null })))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    let first = client.activities(PageRequest::first(4)).await.unwrap();
    let kinds: Vec<NotificationKind> = first.items.iter().map(|n| n.kind).collect();
    assert_eq!(
        kinds,
        [
            NotificationKind::Like,
            NotificationKind::Comment,
            NotificationKind::Follow
        ]
    );
    let [like, comment, follow] = first.items.as_slice() else {
        panic!("three notifications");
    };
    assert_eq!(like.user.as_ref().unwrap().username, "user 5");
    assert!(matches!(&like.item, Some(TrackOrPlaylist::Track(t)) if t.title == "Track 1"));
    // A commenter in an odd shape is taken from the comment itself.
    assert_eq!(comment.user.as_ref().unwrap().id, 6);
    assert_eq!(comment.comment.as_deref(), Some("огонь"));
    assert_eq!(
        comment.created_at.as_deref(),
        Some("2026-11-02T12:11:37.000Z")
    );
    // The entry named the reader; the follower is the origin.
    assert_eq!(follow.user.as_ref().unwrap().id, 9);

    let cursor = first.next.expect("a second page");
    assert!(!cursor.as_str().contains("client_id"));
    let second = client.activities(PageRequest::after(cursor)).await.unwrap();
    assert!(second.items.is_empty());
    assert!(second.next.is_none());
    for request in world.api_requests().await {
        assert!(!request.url.as_str().contains("STALEKEY"));
    }
}

#[tokio::test]
async fn notifications_named_only_by_id_are_filled_in() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    serve_me(&world).await;
    let auth = format!("OAuth {TOKEN}");
    Mock::given(method("GET"))
        .and(path("/activities"))
        .and(header("authorization", auth.as_str()))
        .respond_with(ok_json(json!({
            "collection": [
                // A stub, a URN, and the same track again: one batch asks for both once.
                { "type": "favoriting", "user": user(5), "origin": { "kind": "track", "id": 1 } },
                { "type": "track-repost", "user": user(6), "origin": "soundcloud:tracks:2" },
                { "type": "favoriting", "user": user(7), "track": { "urn": "soundcloud:tracks:1" } },
                // A playlist named by id alone, and a track SoundCloud no longer returns.
                { "type": "playlist-like", "user": user(8), "origin": { "id": 30 } },
                { "type": "favoriting", "user": user(9), "origin": { "kind": "track", "id": 404 } },
            ],
            "next_href": null,
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("GET"))
        .and(path("/tracks"))
        .and(query_param("ids", "1,2,404"))
        .respond_with(ok_json(json!([track(2), track(1)])))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(method("GET"))
        .and(path("/playlists/30"))
        .respond_with(ok_json(
            json!({ "id": 30, "kind": "playlist", "title": "Этажи", "track_count": 3 }),
        ))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    let page = client.activities(PageRequest::default()).await.unwrap();
    let titles: Vec<Option<&str>> = page
        .items
        .iter()
        .map(|n| match &n.item {
            Some(TrackOrPlaylist::Track(track)) => Some(track.title.as_str()),
            Some(TrackOrPlaylist::Playlist(playlist)) => Some(playlist.title.as_str()),
            None => None,
        })
        .collect();
    assert_eq!(
        titles,
        [
            Some("Track 1"),
            Some("Track 2"),
            Some("Track 1"),
            Some("Этажи"),
            None
        ]
    );
}

#[tokio::test]
async fn a_timed_comment_is_sent_and_read_back() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let origin = world.web.uri();
    Mock::given(method("POST"))
        .and(path("/tracks/7/comments"))
        .and(query_param("client_id", KEY_A))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .and(header("origin", origin.as_str()))
        .and(header("content-type", "application/json"))
        .and(body_json(json!({
            "comment": { "body": "дроп на 1:23!", "timestamp": 83_000 }
        })))
        .respond_with(ResponseTemplate::new(201).set_body_json(json!({
            "id": 555,
            "kind": "comment",
            "body": "дроп на 1:23!",
            "timestamp": 83_000,
            "created_at": "2026-12-07T10:00:00Z",
            "user": user(42),
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let comment = world
        .signed_in_client()
        .post_comment(7, "  дроп на 1:23!\n", Some(83_000))
        .await
        .unwrap()
        .expect("the reply holds the comment");
    assert_eq!(comment.id, 555);
    assert_eq!(comment.timestamp_ms, Some(83_000));
    assert_eq!(comment.user.map(|u| u.id), Some(42));
}

#[tokio::test]
async fn an_untimed_comment_sends_no_timestamp_and_an_empty_reply_still_counts() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("POST"))
        .and(path("/tracks/7/comments"))
        .and(body_json(json!({ "comment": { "body": "класс" } })))
        .respond_with(ResponseTemplate::new(201))
        .expect(1)
        .mount(&world.api)
        .await;
    let client = world.signed_in_client();
    assert_eq!(client.post_comment(7, "класс", None).await.unwrap(), None);
}

#[tokio::test]
async fn a_comment_refused_by_datadome_is_not_taken_for_done() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("POST"))
        .and(path("/tracks/7/comments"))
        .respond_with(
            ResponseTemplate::new(403)
                .insert_header("x-datadome", "protected")
                .set_body_json(json!({ "url": "https://geo.captcha-delivery.com/captcha/" })),
        )
        .expect(1)
        .mount(&world.api)
        .await;
    let error = world
        .signed_in_client()
        .post_comment(7, "привет", Some(1000))
        .await
        .unwrap_err();
    assert_eq!(error.kind(), ErrorKind::BotFiltered);
}

#[tokio::test]
async fn a_blank_or_too_long_comment_is_never_sent() {
    let world = World::new().await;
    Mock::given(method("POST"))
        .respond_with(ResponseTemplate::new(201))
        .expect(0)
        .mount(&world.api)
        .await;
    let client = world.signed_in_client();
    let blank = client.post_comment(7, " \n ", None).await.unwrap_err();
    assert_eq!(blank.kind(), ErrorKind::InvalidInput);
    let long = client
        .post_comment(7, &"я".repeat(1001), None)
        .await
        .unwrap_err();
    assert_eq!(long.kind(), ErrorKind::InvalidInput);
    // Signed out, nothing is sent either.
    let signed_out = world
        .client()
        .post_comment(7, "hi", None)
        .await
        .unwrap_err();
    assert_eq!(signed_out.kind(), ErrorKind::SignInRequired);
}

#[tokio::test]
async fn a_comment_is_deleted_by_its_own_id() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(method("DELETE"))
        .and(path("/comments/555"))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .and(body_json(json!({})))
        .respond_with(ResponseTemplate::new(200))
        .expect(1)
        .mount(&world.api)
        .await;
    world.signed_in_client().delete_comment(555).await.unwrap();
}

#[tokio::test]
async fn a_genres_newest_tracks_page_on_and_its_tag_stays_one_segment() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    let next_href = format!(
        "{}/recent-tracks/drum%20&%20bass%2Fx?offset=2026-12-07T15%3A00%3A39.000Z%2Crecent-content-tracks-by-tag%2Csoundcloud%3Atracks%3A2&limit=2",
        world.api.uri()
    );
    // The tag is lowercased, and its `/` is escaped rather than followed.
    Mock::given(path("/recent-tracks/drum%20&%20bass%2Fx"))
        .and(query_param_is_missing("offset"))
        .and(query_param("limit", "2"))
        .respond_with(ok_json(json!({
            "collection": [track(1), track(2)],
            "next_href": next_href,
            "query_urn": "soundcloud:recent-tracks:x",
        })))
        .expect(1)
        .mount(&world.api)
        .await;
    Mock::given(path("/recent-tracks/drum%20&%20bass%2Fx"))
        .and(query_param(
            "offset",
            "2026-12-07T15:00:39.000Z,recent-content-tracks-by-tag,soundcloud:tracks:2",
        ))
        .respond_with(ok_json(json!({ "collection": [], "next_href": next_href })))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.client();
    let first = client
        .recent_tracks(" Drum & Bass/x ", PageRequest::first(2))
        .await
        .unwrap();
    assert_eq!(first.items.len(), 2);
    let cursor = first.next.expect("a second page");
    let second = client
        .recent_tracks("ignored with a cursor", PageRequest::after(cursor))
        .await
        .unwrap();
    // An empty page ends the list, whatever `next_href` says.
    assert!(second.items.is_empty());
    assert!(second.next.is_none());

    for bad in ["  ", ".."] {
        let error = client
            .recent_tracks(bad, PageRequest::first(2))
            .await
            .unwrap_err();
        assert_eq!(error.kind(), ErrorKind::InvalidInput, "{bad:?}");
    }
}

#[tokio::test]
async fn a_genres_popular_tracks_are_any_track_narrowed_by_genre_or_tag() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    Mock::given(path("/search/tracks"))
        .and(query_param("q", "*"))
        .and(query_param("filter.genre_or_tag", "r&b & soul"))
        .and(query_param("offset", "0"))
        .and(query_param("limit", "2"))
        .respond_with(ok_json(json!({
            "collection": [track(1), track(2)],
            "total_results": 2_539_158,
            "next_href": format!("{}/search/tracks?query_urn=x&offset=2&limit=2&q=*&filter.genre_or_tag=r%26b%20%26%20soul", world.api.uri()),
        })))
        .expect(1)
        .mount(&world.api)
        .await;

    let client = world.client();
    let page = client
        .tag_tracks(
            "R&B & Soul",
            OffsetRequest {
                offset: 0,
                limit: Some(2),
            },
        )
        .await
        .unwrap();
    assert_eq!(page.items.len(), 2);
    assert_eq!(page.total, Some(2_539_158));
    assert_eq!(page.next_offset, Some(2));

    let error = client
        .tag_tracks(" ", OffsetRequest::default())
        .await
        .unwrap_err();
    assert_eq!(error.kind(), ErrorKind::InvalidInput);
}

#[tokio::test]
async fn reconnecting_keeps_the_session_and_the_key() {
    let world = World::new().await;
    // The page is read once: new connections do not look the key up again.
    world.serve_key(KEY_A).await;
    Mock::given(method("GET"))
        .and(path("/tracks/1"))
        .and(query_param("client_id", KEY_A))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .respond_with(ok_json(track(1)))
        .expect(3)
        .mount(&world.api)
        .await;

    let client = world.signed_in_client();
    let clone = client.clone();
    client.track(1).await.unwrap();
    client.reconnect().unwrap();
    assert!(client.is_signed_in());
    client.track(1).await.unwrap();
    // Every clone shares the new connections.
    clone.track(1).await.unwrap();
}

/// A relay that answers every write with `reply` (or fails) and keeps what it was asked.
struct FakeRelay {
    reply: Result<soundcloud::RelayReply, soundcloud::RelayFailed>,
    seen: std::sync::Mutex<Vec<(String, Url, String, String)>>,
}

impl soundcloud::WriteRelay for FakeRelay {
    fn send(&self, request: soundcloud::RelayRequest) -> soundcloud::RelayFuture<'_> {
        self.seen.lock().unwrap().push((
            request.method,
            request.url,
            request.authorization,
            request.body,
        ));
        let reply = self.reply.clone();
        Box::pin(async move { reply })
    }
}

fn relay(
    reply: Result<soundcloud::RelayReply, soundcloud::RelayFailed>,
) -> std::sync::Arc<FakeRelay> {
    std::sync::Arc::new(FakeRelay {
        reply,
        seen: std::sync::Mutex::new(Vec::new()),
    })
}

#[tokio::test]
async fn writes_go_through_the_relay_when_there_is_one() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    serve_me(&world).await;
    // Nothing may reach the API directly.
    Mock::given(method("PUT"))
        .respond_with(ResponseTemplate::new(500))
        .expect(0)
        .mount(&world.api)
        .await;
    let fake = relay(Ok(soundcloud::RelayReply {
        status: 200,
        datadome: false,
        body: b"{}".to_vec(),
    }));
    let client = world.signed_in_client();
    client.set_write_relay(fake.clone());

    client.like_track(7).await.unwrap();

    let seen = fake.seen.lock().unwrap();
    assert_eq!(seen.len(), 1);
    let (verb, url, authorization, body) = &seen[0];
    assert_eq!(verb, "PUT");
    assert_eq!(url.path(), "/users/42/track_likes/7");
    assert!(url.as_str().starts_with(&world.api.uri()));
    assert!(
        url.query_pairs()
            .any(|(k, v)| k == "client_id" && v == KEY_A)
    );
    assert_eq!(authorization, &format!("OAuth {TOKEN}"));
    assert_eq!(body, "{}");
}

#[tokio::test]
async fn a_datadome_refusal_through_the_relay_is_still_bot_filtered() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    serve_me(&world).await;
    let client = world.signed_in_client();
    client.set_write_relay(relay(Ok(soundcloud::RelayReply {
        status: 403,
        datadome: true,
        body: br#"{"url":"https://geo.captcha-delivery.com/captcha/"}"#.to_vec(),
    })));

    let error = client.like_track(7).await.unwrap_err();
    assert_eq!(error.kind(), ErrorKind::BotFiltered);
}

#[tokio::test]
async fn a_relay_that_cannot_send_leaves_the_write_to_the_client() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    serve_me(&world).await;
    Mock::given(method("PUT"))
        .and(path("/users/42/track_likes/7"))
        .and(header("authorization", format!("OAuth {TOKEN}").as_str()))
        .respond_with(ResponseTemplate::new(200).set_body_string("{}"))
        .expect(1)
        .mount(&world.api)
        .await;
    let client = world.signed_in_client();
    client.set_write_relay(relay(Err(soundcloud::RelayFailed("no window".into()))));

    client.like_track(7).await.unwrap();
}

#[tokio::test]
async fn reads_never_go_through_the_relay() {
    let world = World::new().await;
    world.serve_key(KEY_A).await;
    serve_me(&world).await;
    let fake = relay(Err(soundcloud::RelayFailed("unused".into())));
    let client = world.signed_in_client();
    client.set_write_relay(fake.clone());

    client.me().await.unwrap();
    assert!(fake.seen.lock().unwrap().is_empty());
}
