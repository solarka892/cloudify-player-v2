# SoundCloud api-v2 — field notes

The only documentation there is for the API this app depends on. SoundCloud
publishes none of it: it is the internal API soundcloud.com itself calls from
the browser, and no API keys have been issued to third parties since 2015. Any
of it can change overnight.

**Rule:** every route the `soundcloud` crate calls is listed here, with what is
known for sure and what is only believed. When SoundCloud breaks something,
this page is where the fix starts.

Legend: ✅ seen working · 🔒 needs a signed-in token · ⚠️ route confirmed, body
or response shape not yet seen.

---

## Basics

| | |
|---|---|
| Base URL | `https://api-v2.soundcloud.com` |
| Public data | `client_id=<id>` query parameter on every request |
| The user's own data and every write | header `Authorization: OAuth <token>` **plus** `client_id` |
| User agent | a normal desktop browser UA; bot-looking UAs get treated differently |

The token goes **only** to `api-v2.soundcloud.com`. Several routes hand back
URLs on CDNs (`*.sndcdn.com`, `*.soundcloud.cloud`) — those must never see it.

## `client_id`

There is no registration, so the key is read the same way the website gets
it:

1. `GET https://soundcloud.com/` with a browser UA.
2. Collect every `<script src>` that ends in `.js` (they sit on
   `a-v2.sndcdn.com/assets/`, about a dozen of them). The page also loads
   third-party scripts — a consent banner from `cdn.cookielaw.org`, a tracker
   from `dwt.soundcloud.com` — so read only `*.sndcdn.com` bundles: the app
   talks to nobody but SoundCloud.
3. Fetch them **from last to first** — the key is usually in one of the last —
   and look for `client_id` followed by `:` or `=` and a quoted run of 20+
   letters and digits (32 in practice). The same bundle holds other
   `client_id`s (`…apps.googleusercontent.com`, `com.soundcloud.services.siwa`);
   requiring the closing quote right after the run skips them. ✅ 2026-11:
   nine bundles, the key in the last one (~3 MB).
4. Keep it in memory for 24 hours. On a `401`/`403` from a read route, fetch a
   fresh one and retry **once**. If the lookup finds the same key again, the
   refusal was about something else (usually a dead session): don't retry, and
   don't look again on every following refusal.

A bad or missing `client_id` is a plain `401`, the same answer as a missing
token. Never hard-code it, never commit it: it rotates.

## Errors — what a status really means

| Reply | Meaning |
|---|---|
| `400` `{"error": "invalid parameter"}` | A query value the route does not accept, e.g. an unknown search filter value. |
| `401` | Route exists, wants a (valid) token — or the `client_id` rotated. Retry once with a fresh id; a second `401` means the session is over (or, when no token was sent, that the key is refused). |
| `403` with `x-datadome: protected` | **DataDome**, a bot filter in front of SoundCloud, refused the request. Nothing is wrong with the key or the token. See "Writes". |
| `403` on playback of a restricted track | No session was sent. Send the token on both playback hops. A `403` on the second hop is about rights, not the key: don't spend a key lookup on it. |
| `404` | Wrong path **or wrong method**. |
| `415` on a write | The request had no body. Send `{}`. |
| `422` | The body shape is wrong. |
| `429` | Rate limited. Back off. |

The difference between `404` and `401`/`403` is how routes were mapped without
an account: a route that exists answers "who are you?", one that does not
answers "no such thing". On write routes an unauthenticated `403` (DataDome
captcha) is therefore a *positive* result.

## Paging

Two styles, and they are not interchangeable:

- **Cursor** — collections under `/users/…`, `/me/…`, `/stream`: send
  `linked_partitioning=1&limit=200`, follow the absolute `next_href` from each
  reply (add `client_id` again) until it is missing. Some `next_href`s already
  carry a `client_id` of their own (seen on `/tracks/{id}/related` and
  `/tracks/{id}/comments`): strip it before the URL leaves the crate, add the
  current one on use. `limit` above 200 is capped to 200.
- **Offset** — the `/search…` family: `limit` (≤200) and numeric `offset`. Its
  `next_href` is only `…&offset=N`, so expose `offset` to the UI rather than a
  URL. Pages do not overlap. Search can return one item more than `limit`, so
  take the next offset from `next_href` rather than counting.

## Shapes worth knowing

**Track:** `id`, `urn` (`soundcloud:tracks:123`), `title`, `permalink_url`,
`duration` / `full_duration` (ms), `artwork_url`, `user` (nested), `genre`,
`tag_list`, `description`, `created_at`, `playback_count`, `likes_count`,
`reposts_count`, `comment_count`, `waveform_url`, `media.transcodings[]`,
`track_authorization`, `policy`, `monetization_model`, `streamable`,
`downloadable`, `has_downloads_left`, `license`, `label_name`,
`purchase_url` / `purchase_title`.

**User:** `id`, `urn`, `username`, `avatar_url`, `permalink_url`,
`followers_count`, `followings_count`, `track_count`, `description`, `city`,
`country_code`.

**Playlist:** `id`, `title`, `track_count`, `artwork_url` (often `null`),
`is_album`, `set_type`, `user`, `tracks[]`, `duration`, `sharing`. No `urn`
on playlist objects (2026-11): build `soundcloud:playlists:{id}`.

- **Artwork size:** URLs end in `-large` (100px). Swap for `-t500x500` (or
  `-t300x300`, `-original`) for bigger art.
- **Missing artwork:** a track falls back to its uploader's avatar; a playlist
  to its first track's art, then to the owner's avatar. A user without a
  picture has SoundCloud's grey `https://a1.sndcdn.com/images/default_avatar_large.png`
  — treat it as no avatar.
- **`tag_list`** is space-separated, with multi-word tags in double quotes:
  `house "deep house" techno`.
- **`downloadable`** alone is not enough to offer the artist's own file: a
  capped download that ran out still says `true` with
  `has_downloads_left: false`.

---

## Playback ✅

A track carries several `media.transcodings`. Counted over ~550 search
results in 2026-11 — most tracks now come as HLS AAC only, MP3 is the
exception:

| `format.protocol` | `format.mime_type` | `preset` | `quality` | seen on |
|---|---|---|---|---|
| `hls` | `audio/mp4; codecs="mp4a.40.2"` | `aac_96k` | `lq` | nearly every track |
| `hls` | `audio/mpegurl` | `abr_sq` | `sq` | nearly every track |
| `hls` | `audio/mp4; codecs="mp4a.40.2"` | `aac_160k` | `sq` | most, not all (44–89% per query) |
| `progressive` | `audio/mpeg` | `mp3_1_0` / `mp3_0_1` | `sq` | a few tracks; all 14 Go+ previews seen |
| `hls` | `audio/mpeg` | `mp3_1_0` / `mp3_0_1` | `sq` | alongside progressive MP3 |
| `cbc-encrypted-hls`, `ctr-encrypted-hls` | as the `hls` rows | `aac_160k`, `aac_96k`, `abr_sq` | | label releases, often as the **only** ones |

Each also has `snipped` (true for a Go+ preview) and a `url` on
`api-v2.soundcloud.com/media/…`.

Label releases (`MONETIZE` + `AD_SUPPORTED`) are often offered to an
anonymous caller **only encrypted**: 22 of the first 50 results for
"daft punk". There is nothing to play then; say so before the user clicks
(the list payloads carry the transcodings). Whether a session changes that
is not known.

**Seen 2026-12-07, signed in, through a VPN to the US (the library fetched
after the VPN was up):** label releases (`MONETIZE` + `AD_SUPPORTED`, e.g.
«Juliet», «Man On The Moon») still came as `playable = false`. By this app's rule
that means no stream it can play; for label releases it has so far always been
the encrypted-only case above (the raw transcodings of these four were not
looked at). So the VPN did not change them. Of the author's 1,814 saved likes, 4
were `BLOCK` («не в твоём регионе») and 215 `playable = false` («не играет
здесь»). A track can also be `BLOCK` *because of* the VPN: a licence for one
country only (a Russian band's release) closes from a US address.

Resolving one into something playable is a second request:

```
GET <transcoding.url>?client_id=<id>&track_authorization=<track.track_authorization>
→ 200 { "url": "<signed CDN url>" }
```

| Transcoding | Resolves to | Notes |
|---|---|---|
| progressive mp3 | `cf-media.sndcdn.com/…128.mp3?Policy=…` | Plain MP3, 128 kbps, supports HTTP `Range`. |
| progressive mp3, Go+ preview | `cf-preview-media.sndcdn.com/preview/0/30/…128.mp3?Policy=…` | The 30-second preview. |
| hls mp3 | `cf-hls-media.sndcdn.com/playlist/…` | m3u8 of raw MP3 frames. |
| hls aac | `playback.media-streaming.soundcloud.cloud/…/playlist.m3u8` | m3u8. |
| hls `abr_sq` | — | **404 (`{}`) on resolve. Skip it.** |
| encrypted hls | `playback.media-streaming.soundcloud.cloud/cbcs/…` | Resolves fine, but it is DRM. Skip it. |

**What HLS AAC looks like (seen 2026-11-19, ~12 tracks, all `aac_160k`):** a
VOD media playlist (`#EXT-X-VERSION:7`, `#EXT-X-TARGETDURATION:10`,
`#EXT-X-PLAYLIST-TYPE:VOD`, `#EXT-X-ENDLIST`) whose `#EXT-X-MAP` names
`…/init.mp4` (761 bytes: `ftyp` + `moov` with empty sample tables, a `trex`
and an edit list that skips the encoder's 2112 priming samples), then
`…/data000.m4s`, `data001.m4s`… of about 10 s each (`styp`, `sidx`, `moof`,
`mdat`; timescale 44 100). Every URL is absolute and signed with
`expires=…` (some hours out). The playlist, the init and the segments all
answer `access-control-allow-origin: *`. Saved by concatenating the
segments' samples behind a rebuilt `moov`, the result reads in `afinfo` as
an ordinary 160 kbps AAC file of the track's full length.

Order of preference: whole track before preview (`snipped: false` first),
then progressive mp3, then hls mp3, then hls aac; within one of those, higher
quality first (`sq` before `lq`, so `aac_160k` before `aac_96k`). **Drop
anything whose protocol or preset says `encrypted`** (`cbc-encrypted-hls` is
FairPlay, `ctr-encrypted-hls` is Widevine/PlayReady): there is no key, so it
would load and play silence. If a resolve is refused, try the next one.

`track_authorization` was not checked on an ordinary public track (the hop
answered `200` without it and with garbage). Send it anyway: the website does.

- The signed URL is short-lived. Resolve right before playing; never cache it.
- The CDN answers `access-control-allow-origin: *`, so the webview can route
  the audio through Web Audio (equaliser) with `crossOrigin="anonymous"`.
- **Send the token on both hops** (`GET /tracks/{id}` and the resolve) when
  signed in. A rights-restricted track answers an anonymous caller `403` even
  from an allowed region; the website plays it because it has a session.
  Believed from one case, not proven.
- A track that comes back with no usable transcoding is "not available here",
  not an error in the app.

### Go and Go+ ✅ (anonymous side)

| field | official Go+ upload | fan re-upload of the same song |
|---|---|---|
| `policy` | `SNIP` | `MONETIZE` |
| `monetization_model` | `SUB_HIGH_TIER` | `BLACKBOX` |
| `duration` | `30000` (the preview) | full length |
| `full_duration` | the song's real length | full length |
| transcodings | all `snipped: true` | `snipped: false` |

Enums as the web app declares them — `monetization_model`: `NOT_APPLICABLE`,
`AD_SUPPORTED`, `SUB_HIGH_TIER`, `BLACKBOX`; `policy`: `ALLOW`, `MONETIZE`,
`BLOCK`, `SNIP`. soundcloud.com shows its Go+ badge exactly when
`monetization_model == "SUB_HIGH_TIER"`, for everyone.

The account's plan is believed to be on `/me` as
`consumer_subscription.product.id`: `consumer-mid-tier` (Go),
`consumer-high-tier` (Go+), `consumer-high-dj-tier` (DJ); missing means free.
Not yet seen signed in. What a subscriber is sent for a Go+ track has not been
seen either — expected: the same track with `snipped: false`.

Downloads: never save a `SUB_HIGH_TIER` track — for a subscriber it would
outlive the plan, for anyone else it is the 30-second preview.

### Waveform ✅

`waveform_url` (from `GET /tracks/{id}`) points at JSON, not an image:

```
GET https://wave.sndcdn.com/<id>.json
→ { "width": 1800, "height": 140, "samples": [11, 86, 91, …] }
```

No key, no token. Only ever fetch it from that host — the URL comes out of a
payload.

---

## Reading

### Resolve a link ✅

```
GET /resolve?url=https://soundcloud.com/artist/track
```

Returns the object itself; `kind` is `track`, `user` or `playlist` (a
playlist with stubs, as below). Check the host is SoundCloud before sending
anything, since links come from the user.

It is picky (2026-11): `www.soundcloud.com`, `m.soundcloud.com`, a trailing
slash and a missing scheme are all `404`. Normalise to
`https://soundcloud.com/<path>` first; the query and fragment are ignored
(drop them — `si` and `utm_*` are share tracking).

**`on.soundcloud.com` short links are a `404` on `/resolve`.** The short-link
host itself answers a plain `GET` with `302` and the full link in `Location`
(with `ref`, `si`, `utm_*` tracking added); an unknown code is a `404`. Read
the `Location` without following it, check it lands on `soundcloud.com`,
then resolve that.

### Tracks ✅

```
GET /tracks/{id}
GET /tracks?ids=1,2,3                        batch, max 50 per request
GET /tracks/{id}/related?limit=30            powers radio and autoplay
GET /tracks/{id}/comments?threaded=0&filter_replies=0
GET /tracks/{id}/likers
GET /tracks/{id}/reposters
GET /tracks/{id}/playlists_without_albums    "in playlists"
GET /tracks/{id}/download                    🔒 the artist's original file
```

`/related` (first page, 50) is the selection's second source of new music,
beside the station; both grow from the tracks heard to the end lately
(`related_tracks` and `track_station` commands).

`/likers`, `/reposters` and `/playlists_without_albums` are plain cursor
lists of users and playlists; ✅ 2026-11-12 signed out on "Flickermood" (ten
reposters and seven playlists on the first page; all sixteen comments on the
first page were timed).

`/tracks?ids=` does **not** keep the requested order — re-sort afterwards. It
answers a bare JSON array (not `{ collection }`), and 51 ids is a `400`.
`/related` pages by cursor like the user lists. Comments carry `timestamp`,
milliseconds into the track (absent on untimed ones).

### Playlists ✅

```
GET /playlists/{id}?representation=full
```

⚠️ **Only the first ~5 tracks are complete.** The rest are stubs
(`{ id, kind, policy, monetization_model }`). Fill them in with
`/tracks?ids=` in batches of 50, then put them back in the playlist's order.
Measured: a 478-track playlist came back as 5 full + 473 stubs (and a
479-track one as 5 + 474 in 2026-11). Playlists inside lists
(`/users/{id}/albums`, `/search/playlists`) carry the same 5 + stubs;
`/mixed-selections` sends them without `tracks` at all. SoundCloud's own
playlists (`soundcloud:system-playlists:…`) are opened by URN instead and
come as stubs only: see "Discovery".

### Users ✅ (all public, `client_id` is enough)

```
GET /users/{id}
GET /users/{id}/tracks              uploads, newest first
GET /users/{id}/toptracks           most played
GET /users/{id}/albums
GET /users/{id}/playlists           albums included, flagged is_album
GET /users/{id}/playlists_without_albums
GET /users/{id}/likes               items: { created_at, kind: "like", track | playlist }, both mixed
GET /users/{id}/playlist_likes      items: { created_at, playlist }
GET /users/{id}/followings
GET /users/{id}/followers
GET /users/{id}/spotlight           pinned; tracks and playlists mixed
GET /users/{id}/relatedartists      "fans also like"
GET /stream/users/{id}/reposts      items carry track | playlist
```

All cursor-paged. `/users/{id}/web-profiles` wants a URN, not a number (`400`
otherwise); unused. `/spotlight` mixes tracks and playlists in one
`collection`: read each item by its own `kind` and skip anything else
(`Client::user_spotlight`; ✅ 2026-11-12 signed out: two pinned items on
Forss's profile decode, and `/relatedartists` gives ten people).

### The signed-in user 🔒

```
GET /me
GET /me/play-history/tracks?limit=200&linked_partitioning=1   items: { played_at, track }
GET /stream?limit=200&linked_partitioning=1                   the feed from people you follow
```

`/me/play-history` without `/tracks` is a `404`; anonymously
`/me/play-history/tracks` answers `401`, so that is the route (2026-11).
✅ Signed in (2026-11-03, through the app) it answers and its items decode
with the current model; the raw `played_at` was not inspected, so keep
accepting both an ISO string and an epoch number.

`/me` is how a token is validated: `200` means good, `401` means dead (after
the one `client_id` retry). The play history repeats a track once per play —
de-duplicate for display.

**The feed** (`/stream`, «Лента» on the home page) is newest first and
cursor-paged like the user lists (its `offset` is a time and a type:
`2026-11-10T08:00:00.000Z,track-reposts,123`). Each item is
`{ type, created_at, user, caption?, track | playlist }`: `type` is `track`,
`track-repost`, `playlist` or `playlist-repost`; `user` is the reposter for a
repost and the uploader otherwise; `created_at` is when it was posted or
reposted. Anything else (promotions) is skipped. The same track comes once per
post and once per repost, so the app shows it once, at its newest, with
everyone who reposted it (`features/home/feedRows.ts`). Anonymously `/stream`
is a `401` (2026-11-12); the shape above is believed from the website and the
crate's tests, not yet seen signed in — every field is read as optional.

### Search ✅

```
GET /search?q=…                  everything, interleaved
GET /search/tracks?q=…
GET /search/users?q=…
GET /search/playlists?q=…
GET /search/albums?q=…
GET /search/queries?q=…          autocomplete: [{ output, query }]
```

Replies: `{ collection, total_results, next_href }`. Offset paging (see above).
A blank query should not be sent at all. `/search/queries` ignores `limit`
(nine back for five asked).

Track filters, as query parameters (all ✅ 2026-11):

| parameter | values |
|---|---|
| `filter.genre` | a genre name **in lowercase**: `house`, `deep house`, `r&b & soul` |
| `filter.duration` | `short` `medium` `long` `epic` (under 2 min, 2–10, 10–30, over 30) |
| `filter.created_at` | `last_hour` `last_day` `last_week` `last_month` `last_year` |
| `filter.license` | `to_share` `to_modify_commercially` `to_use_commercially` |
| `filter.content_tier` | `SUB_HIGH_TIER` — what the website's Go+ tab adds |

An unknown value of the fixed-list filters is a `400 {"error": "invalid
parameter"}`. A genre that matches nothing — including the right genre in the
wrong case: `House` finds nothing, `house` finds 3.7 million — comes back as
an empty result, indistinguishable from "nothing found". So reject bad values
before sending, and lowercase the genre.

**Counts by field (`facet`)** ✅ 2026-11-04. Add `facet=genre` to
`/search/tracks` and the reply gains
`facets: [{ name: "genre", facets: [{ value, count, filter }] }]` — the genres
among this search's tracks, values already lowercase (`hip-hop & rap`,
`alternative rock`), each with its count and the ready query parameter
(`filter.genre=hip-hop+%26+rap`). The counts respect the other `filter.*`
parameters sent with it; nine genres come back, not sorted. That is what the
app's genre filter offers: `search_track_genres` asks with `limit=1`, the
other filters, and no genre (so choosing one never hides the rest).
`facet=model` on `/search` counts the kinds instead: `sound`, `set`
(playlists and albums) and `person`. Search replies also carry a
`query_urn` (`soundcloud:search:<hex>`), repeated in `next_href`; nothing
needs it.

What a search really returns (2026-11-04, «pyrokinesis», «molchat doma»,
«deep house», no session): `/search` puts the best-matching person first —
the artist when the query is their name — then mostly tracks; the same artist
also leads `/search/users`. A genre query has no such person: `deep house`
first finds a verified account called `x`. So the app makes an artist the
page's hero only when a near-top person's name *is* the query and they are
verified or have 5 000+ followers. Among artists' own tracks, label releases
(`MONETIZE` + `AD_SUPPORTED`) are again offered only encrypted to an anonymous
caller: 23 of the first 120 for «pyrokinesis».

### Discovery ✅

```
GET /mixed-selections?limit=10              the website's home page: rows
GET /system-playlists/{urn}                 one of SoundCloud's own playlists, by URN
GET /stations/soundcloud:track-stations:{track_id}/tracks?limit=50
GET /stations/soundcloud:artist-stations:{user_id}/tracks?limit=50
GET /recent-tracks/{tag}?limit=48            a genre's or tag's newest tracks
GET /search/tracks?q=*&filter.genre_or_tag={tag}   its most played
```

- `/mixed-selections` is the website's home page: rows, each
  `{ urn, title, kind: "selection", items: { collection } }`. Read every item
  by its own `kind` — `playlist` or `system-playlist` — and skip anything
  else; a row left with nothing is dropped. Each row comes whole (its own
  `items.next_href` is `null`), and `limit` changed nothing from 1 to 200.
  Signed out (✅ 2026-11-12) there are three, the same for everyone:

  | row `urn` | `title` | items |
  |---|---|---|
  | `soundcloud:selections:buzzing` | Artists to watch out for | 8 playlists («Buzzing Electronic», «Buzzing R&B»…) of an account called «New!» |
  | `soundcloud:selections:personalised-curated-global` | Curated by SoundCloud | 12 playlists of SoundCloud's curator accounts («Scenes: Indie», «Hustle: Rap & Hip-Hop») |
  | `soundcloud:selections:trending-by-genre-playlists` | Trending by genre | 20 system playlists, one per genre |

  The playlists in a row have no `tracks` key; their own `artwork_url` and
  `track_count` are there. The app names the rows in Russian by URN, else by
  their English title, and keeps an unknown row's own title
  (`features/home/selections.ts`). What a signed-in home page adds has not
  been seen.
- **System playlists** (`kind: "system-playlist"`) are SoundCloud's own. In
  that row: `urn` `soundcloud:system-playlists:trending-by-genre:{genre}`
  (`trap`, `all-genres`, `r-n-b`, `house`…), and `id` is **the URN again** (a
  string — there is no number); `title` and `short_title` are the genre,
  `description` «Trending tracks in Trap», `permalink_url`
  `https://soundcloud.com/discover/sets/trending-by-genre:trap`, `user`
  SoundCloud (id 193), `playlist_type` `PLAYLIST`, `likes_count`,
  `artwork_url` `null` with the website's own `calculated_artwork_url` beside
  it, and `tracks`: 49–50 entries, **every one a stub**. No `track_count`, no
  `duration`. The crate gives them the usual `Playlist` shape with `id: 0`,
  the URN as their name, the calculated art, the stubs counted, and the
  length added up from the tracks once they are filled in.
- ✅ **`GET /system-playlists/{urn}`** opens one (signed out, 2026-11-12): the
  same object, its tracks still all stubs (`representation=full` changes
  nothing). Fill them in with `/tracks?ids=`, as for any playlist; all 49 of
  «Trap» came back. The colons may go raw or as `%3A`. The URN's tail alone
  (`/system-playlists/trending-by-genre:trap`) is
  `400 {"errors":["Invalid urn"]}`, an unknown genre a `404`, and
  `/playlists/{urn}` a `500`. It is what the website itself does: its route
  table names `systemPlaylist → system-playlists/:urn` and its
  `/discover/sets/{permalink}` page opens one. The URN comes back from the
  frontend, so the crate sends it only when it starts with
  `soundcloud:system-playlists:` and holds nothing but letters, digits, `-`,
  `_` and `:` (nothing that could lead the request to another route).
- Stations are system playlists too: a user object carries `station_urn`
  `soundcloud:system-playlists:artist-stations:{id}`, and
  `/system-playlists/soundcloud:system-playlists:artist-stations:183` and
  `…:track-stations:293` answer the same way (`playlist_type`
  `ARTIST_STATION` / `TRACK_STATION`, 48 stubs). The app still asks
  `/stations/{urn}/tracks`, which sends them whole. Someone else's personal
  mix (`…:the-upload:183`) is a `404`.
- Stations return `{ collection: [track] }` once, **no paging**, and ignore
  `limit` (48 back for 5 asked). The station object itself
  (`/stations/{urn}`) is a `404`; only `/tracks` works.
- ✅ **A genre or tag** (signed out, 2026-12-07; the website's tag page asks
  the same two). `GET /recent-tracks/{tag}` lists its newest tracks, newest
  first (`created_at` seconds apart for `deep house`), whole track objects,
  cursor-paged: `{ collection, next_href, query_urn }`, the cursor an
  `offset` of time, kind and URN
  (`2026-12-07T15:00:39.000Z,recent-content-tracks-by-tag,soundcloud:tracks:…`).
  It matches the genre **or any tag**, in any case and any script: `house`
  brings «Deep House» and a track tagged house; `House` answers the same;
  `русский рэп` works; an unknown tag is an empty collection with no
  `next_href`. A page can hold fewer than asked (4 for 5). The tag is one
  path segment: spaces as `%20`, `&` raw (`hip-hop%20&%20rap`), and the
  crate escapes `/` and refuses `.`/`..`, so a tag can never reach another
  route. `GET /search/tracks?q=*&filter.genre_or_tag={tag}` is its most
  played: `q=*` is any track, `total_results` the size of the genre (7.6
  million for `house`, 500 thousand for `phonk`), most played first roughly
  (plays 2.6 M, 6.5 M, 3.7 M…). `filter.genre_or_tag` is lowercase-only like
  `filter.genre` (`House` → nothing) and finds **nothing for a non-Latin
  tag** (`русский`, `русский рэп`: 0). `sort=popular`, `sort=recent` and
  `sort=bogus` all change nothing. Pages stop at an offset of 1 000 (empty,
  though a `next_href` still comes). Every genre the app offers
  (`features/genres/catalog.ts`, SoundCloud's own genre names such as
  `hip-hop & rap`, `r&b & soul`, `drum & bass`, `folk & singer-songwriter`,
  plus `phonk`, `lofi`, `drill`, `hyperpop`) was checked to answer both.
  The «Trending by genre» row's playlists end in their genre's slug
  (`trap`, `hip-hop`, `r-n-b`, `alternative-hip-hop`, `folk`, … — 19 genres
  and `all-genres`).
- `/charts` is **dead** (`404`; `400 {}` on 2026-11-12). Genre browsing is
  `/recent-tracks/{tag}`. What replaced it on the website, ✅ `GET
  /charts/selections` (signed out, 2026-11-12), answers rows shaped like
  `/mixed-selections` (`soundcloud:selections:music-charts-us` «Music Charts
  US», `…-uk`…), each of 10 playlists («All music genres», «New & Hot», «Hip
  Hop»…) without tracks. Not used yet.
- Named in the website's route table, not tried: `GET
  /me/system_playlist_likes/urns` and `PUT`/`DELETE
  /users/{me}/system_playlist_likes/{urn}` (liking a system playlist, a
  write), `GET /me/library/stations` (`401` signed out, so it exists: see
  "Still unknown"), `GET /playlists/discovery` (an empty collection signed
  out), `GET /stream/posts`.

### Notifications 🔒 ⚠️

```
GET /activities?linked_partitioning=1&limit=30        Client::activities
```

Every other spelling 404s (`/notifications`, `/me/activities`, …). Items have
`type` (`track`, `playlist`, `track-repost`, `playlist-repost`, `comment`,
`favoriting`, `affiliation`), a `user` and an `origin`. Decode `origin` by its
**own `kind` field**, not by guessing from its shape — a track and a comment
look alike enough to be confused. No "mark as seen" route has been found;
track unread state locally.

How the crate reads it (2026-11-12, `model/inbox.rs`). Not yet seen signed in,
so the reading is believed, not checked; it is cursor-paged like the user
lists, through `Client::page`.

| `type` | the app's kind | what `origin` is read as |
|---|---|---|
| `favoriting` | like | the `track` or `playlist` by its kind; a wrapper (`kind: "like"`) by its nested `track` / `playlist` |
| `track-repost`, `playlist-repost` | repost | the track or playlist |
| `affiliation` | follow | the follower (`kind: "user"`) |
| `comment` | comment | the comment: `body` (or `content` / `text` / `comment`), its `track`, its `user` |
| `track`, `playlist` | upload | the new track or playlist from someone followed |

- An origin without a `kind` of its own is read as its `type` names it (a
  `track-repost` is about a track); a `favoriting` without one is a playlist
  when it has `track_count` / `tracks` / `is_album` / `set_type`, a track when
  it has a `title`, else a wrapper.
- **Where the thing is looked for** (2026-12-07, after the app showed «лайкнул
  — SoundCloud не сказал что» for real likes; the live shape is still not
  seen, so every plausible place is tried). First the `origin`; when that
  holds no whole thing, the entry itself (the stream's shape: `track` /
  `playlist` beside `user`). A wrapper (`kind` `like`, `comment`, …, or no
  kind and no title) is looked into under `track`, `playlist`, `item`,
  `object`, `target`, `resource`, `origin`, `like`, `favoriting`, `repost`,
  `comment`, `track_urn`, `playlist_urn`, up to three levels deep. A whole
  thing anywhere beats an id anywhere.
- **Named only by id.** A stub (`{ "kind": "track", "id": 1 }`, an id as a
  string, an object with only a `urn`) or a bare URN
  (`soundcloud:tracks:1`, `soundcloud:playlists:3`) is fetched after the page
  is read: tracks in one `/tracks?ids=` batch, playlists one by one with
  `GET /playlists/{id}` (without filling in their tracks). A lookup that fails
  only leaves that row without its title; the page still arrives.
- Also accepted, in case the types are spelt otherwise: `like`, `track-like`,
  `playlist-like`, `favorite`, `repost`, `follow`, `following`,
  `track-comment`, in any case, under `type` or else `activity_type`. Other
  types (promotions and the like) are dropped.
- A `user` or `origin` in another shape costs only that part (the row then
  says «SoundCloud не сказал что»), never the entry or the page.
- `user` is who did it; when it names the signed-in user, the origin's person
  is taken instead (a wrapper's or a comment's `user`, a follow's origin — but
  never a track's or playlist's own `user`, who posted it). A comment's text
  is the origin's `body` / `content` / `text` / `comment`, else an
  entry-level `comment` (a string or an object holding the text). `created_at` may be ISO or an epoch number. A `uuid`, if
  there is one, is the entry's id; otherwise one is built from the type, who,
  when and what.
- The app keeps "seen up to" on this computer, per account — by SoundCloud's
  own `created_at` of the newest entry the panel showed, never this
  computer's clock — and asks for the newest 5 every 5 minutes for the
  bell's dot.
- A `401` from this route is not taken at its word, since it was never seen
  signed in: the app asks `/me` first. Signed
  in after all, it is reported as that part refused (`forbidden`), not as an
  expired sign-in.

### Messages 🔒 ⚠️ — not used

**The app no longer reads messages (removed 2026-12-07):** SoundCloud lets a
third-party app only read them, and reading without replying was not wanted.
The crate has no calls for these routes any more; the facts below are kept
for the record.

Keyed on the pair of user ids (the website's URL is `/messages/{me}:{other}`).

| | route | in the crate |
|---|---|---|
| inbox | `GET /users/{me}/conversations` | removed (was `Client::conversations`) |
| unread count | `GET /users/{me}/conversations/unread` | removed (was `Client::unread_conversations`) |
| one thread | `GET /users/{me}/conversations/{other}/messages` | removed (was `Client::conversation_messages`) |
| mark read / unread | `PUT /users/{me}/conversations/{other}` | not used: it is a write |
| delete thread | `DELETE /users/{me}/conversations/{other}` | not used |
| send | `POST /users/{me}/conversations/{other}` | blocked for us, see "Writes" |

Bodies have never been seen: decode every field as optional and accept several
spellings (`content` / `body` / `message`, `sender_urn` / `sender_id`) so an
unexpected key degrades instead of failing. A message can carry a `track`.

How the crate used to read them (2026-11-12 to 2026-12-07). The lists paged by
cursor; each item was read key by key, so a renamed or doubled key cost that
one field, never the page. The first key found won:

- **text:** `content`, `body`, `message`, `text` — a string, or an object
  holding `content` / `body` / `text`.
- **sender:** under `sender`, `from`, `author`, `user`: a user object, or
  only its id there (a number, a numeric string or `soundcloud:users:N`, also
  as an object's `id` / `urn`); else an id under `sender_urn`, `sender_id`,
  `from_urn`, `from_id`, `author_id`, `user_urn`, `user_id`. A message is
  "mine" when that is `/me`; with no sender at all it is not.
- **id:** `id`, `urn`, `message_id`, `uuid`; else one is made up from when,
  who and a fingerprint of what it says (starting with `~`), and look-alikes
  on one page get `#2`, `#3`…, so two identical «ок» are never merged.
- **sent:** `sent_at`, `created_at`, `timestamp`, `date`, `time` — ISO or epoch.
- **carries:** a `track` or `playlist` object, or `attachment` /
  `attachments[]` read by their own `kind`. A message with neither text nor
  a track is dropped.
- **conversation id:** `id`, `urn`, `conversation_id`, `conversation_urn`.
- **the other person:** a user under `user`, `other_user`, `recipient`,
  `partner`, `correspondent`, `with`, or the one among `users` /
  `participants` / `members` who is not `/me`; else the id when it is the two
  user ids (`123:456`, or the same with URNs); else the last message's
  sender. With no id and nobody named, the conversation is dropped; with an
  id but nobody, it is listed but cannot be opened.
- **last message:** `last_message`, `latest_message`, `message`, `last`.
- **unread:** `unread` / `is_unread`, else `read` / `is_read` / `seen`
  (inverted), else `unread_count` / `unread_messages_count` /
  `unread_messages` above 0; unknown (`null`) when there is none of these.
- **unread count:** a bare number, or a number (or numeric string) under
  `unread`, `count`, `unread_count`, `unread_conversations`,
  `unread_conversations_count`, `total`, `total_unread`, or the length of
  `collection` / `conversations`; `null` when the reply is none of these.
- **order:** the thread's order is not known, so the app sorts by sent time;
  with no times at all it takes SoundCloud's order as newest first, like its
  other lists.

The app never marked anything read on SoundCloud (that would be a write); it
remembered locally which conversations were opened, and polled the latest 20
every 5 minutes for the speech bubble's dot.

---

## Writes 🔒

```
PUT    /users/{me}/track_likes/{track_id}        like a track
DELETE /users/{me}/track_likes/{track_id}        unlike
PUT    /users/{me}/playlist_likes/{playlist_id}  like a playlist or album
DELETE /users/{me}/playlist_likes/{playlist_id}
POST   /me/followings/{user_id}                  follow   (PUT is a 404)
DELETE /me/followings/{user_id}                  unfollow
PUT    /me/track_reposts/{track_id}              repost
DELETE /me/track_reposts/{track_id}
PUT    /me/playlist_reposts/{playlist_id}
DELETE /me/playlist_reposts/{playlist_id}
POST   /tracks/{id}/comments                     ⚠️ write a comment, see "Comments"
DELETE /comments/{id}                            ⚠️ delete your own, see "Comments"
PUT    /playlists/{id}                           edit (title, sharing, tracks)
DELETE /playlists/{id}
POST   /playlists                                ⚠️ create, body believed {"playlist":{"title","sharing","tracks"}}
```

`{me}` is the signed-in user's numeric id (from `/me`) — cache it, and forget
it when the token changes. Wrong guesses that cost real bugs before:
`PUT /likes/tracks/{id}` and `PUT /me/followings/{id}` are both `404`, and
`POST /reposts/tracks/{id}` (captioned repost) is a `404` too.

Every write needs **a body** (even `{}`, or it is `415`), gets the same
one-time `client_id` retry as reads, and should carry
`Origin: https://soundcloud.com` and `Referer: https://soundcloud.com/`.

⚠️ **Playlist edit is a foot-gun.** `PUT /playlists/{id}` replaces the whole
track list: a `"tracks": []` in the body empties the playlist. A rename must
not send `tracks` at all.

What the app sends (`endpoints/my_playlists.rs`, 2026-11-12; ⚠️ the bodies
are what the website is believed to send — never seen accepted, since writes
from the app have not been tried against a real account):

| action | request |
|---|---|
| create | `POST /playlists` `{"playlist":{"title","sharing":"public"\|"private","tracks":[ids]}}`; the reply is the new playlist |
| rename | `PUT /playlists/{id}` `{"playlist":{"title"}}` — no `tracks` |
| add a track | read `GET /playlists/{id}?representation=full` as plain JSON, take every `tracks[].id` (stubs too), refuse if fewer than `track_count`, append, `PUT` `{"playlist":{"tracks":[ids]}}`; nothing is sent when the track is there already |
| take out / reorder | `arrange_playlist`: read the whole list as for adding (refused if short), take out the named ids, put the ids named in the new order into the places those ids held (ids not named stay where they are, ids no longer there are ignored), `PUT` `{"playlist":{"tracks":[ids]}}`; nothing is sent when nothing changes. The answer is the list as sent |
| delete | `DELETE /playlists/{id}` (body `{}`) |

Writes now carry their JSON body through `Client::write_json`; the others
still send `{}`.

### Comments ⚠️

What the app sends (`endpoints/comments.rs`, 2026-12-07). **Verified:** only
that the routes exist — signed out, `POST /tracks/{id}/comments` answered
`403` and `DELETE /comments/{id}` `401` (the old app's probing), i.e. "who are
you?", not "no such thing". **Assumed, never seen accepted:** everything else
below; no write has been tried from a real account.

| action | request |
|---|---|
| write | `POST /tracks/{id}/comments` `{"comment":{"body":"…","timestamp":83000}}` — `timestamp` is milliseconds into the track and is **left out** for an untimed comment. The body is trimmed; blank or over 1000 characters (Unicode scalar values) is refused before sending (`InvalidInput`) |
| delete | `DELETE /comments/{id}` with `{}` (the nested `/tracks/{id}/comments/{id}` is not used) |

- The envelope mirrors the playlist routes and the official API
  (`comment.body`, `comment.timestamp` in ms). A `422` would mean the body
  shape is wrong and nothing else is.
- The 1000-character limit is a belief, not a measurement.
- The reply to `POST` is read leniently: the comment itself or under
  `comment`; its id a number, a numeric string or the tail of
  `urn` (`soundcloud:comments:123`); missing `body` / `timestamp` are taken
  from what was sent; `user` in any odd shape is dropped. An empty, non-JSON
  or id-less reply still counts as accepted (the status says so) and comes
  back as `None`: the app keeps the comment it built itself and asks the list
  again, which brings the real one (with its id, so it can be deleted).
- A `403` with `x-datadome` is `BotFiltered`, as for every write: the app
  takes the comment back and says why, never shows it as posted.

### DataDome — why writes may fail anyway

Writes sit behind **DataDome**, a bot filter that the read routes do not have.
A refused write answers `403` with `x-datadome: protected` (and sets a
`datadome` cookie). Measured with an otherwise-working client:

| request | result |
|---|---|
| like, no cookie | `403` DataDome |
| like + the browser's real `datadome` cookie | `403` DataDome |
| like + cookie + a complete Firefox header set over HTTP/2 | `403` DataDome |
| `GET /tracks/{id}`, same client | `200` |

So it is not headers or cookies: the filter fingerprints the **TLS
handshake**, and a Rust HTTP client does not look like a browser there.
Report it to the user as "SoundCloud's bot protection refused this", never as
a bad key or an expired login — that sends them fixing what is not broken.

What the app does (way 1 below): on a computer, every write goes through a
hidden window on `https://soundcloud.com/` (`src-tauri/src/write_relay.rs`,
plugged into the client as a `WriteRelay`). A script in that page `fetch`es
the API route with `credentials: "include"`, the token in `Authorization` and
the `datadome` cookie's value in `X-Datadome-ClientId`. The preflight allows
all of it (checked 2026-12-09: `access-control-allow-origin:
https://soundcloud.com`, `allow-credentials: true`, `X-Datadome-ClientId` among
the allowed headers). `x-datadome` is not an exposed header, so the page reads
a refusal from a `403` whose body names `captcha-delivery`/`datadome`. On such
a refusal the window is shown with DataDome's check; once the `datadome`
cookie changes the write is tried once more. When the window cannot carry a
write before sending it (no window, the page did not load), the client sends
it itself as before. Phones still send writes from Rust. Not yet measured
against the live site: whether the hidden window really passes.

Ways out that were weighed:

1. Make the write from a webview on soundcloud.com's own origin (a real
   browser engine, real handshake; a person solves the captcha once). It cannot
   be a `fetch` from the app's own page: CORS only allows
   `https://soundcloud.com`. **This is the one in use.**
2. Impersonate a browser's TLS fingerprint — a heavy dependency and an arms
   race.
3. Open the page in the user's browser and let them click.

---

## Sign-in

There is no OAuth flow to implement (no app registration). The session the
website creates is reused: after sign-in soundcloud.com sets an
**`oauth_token` cookie**, and that value is the token.

Ways to get it:

1. **A webview window** showing `https://soundcloud.com/signin`; once the
   cookie appears, read it from the webview's cookie store (it is HttpOnly, so
   page JavaScript cannot see it — the native cookie API can). Works on macOS
   (WKWebView passes the captcha). On Linux, WebKitGTK tends to get an
   unsolvable captcha. On Android the WebView is Chromium and usually passes;
   drop `; wv` from its user agent and touch nothing else.
2. **The user's own browser**: open soundcloud.com there, then read
   `oauth_token` from its cookie database. Firefox-family browsers keep it in
   plain SQLite (`cookies.sqlite`). Safari's file is readable only with Full
   Disk Access. Chromium-family browsers encrypt cookies with a key in the OS
   keychain — out.
3. **Paste**: the user copies `oauth_token` from DevTools. Always works.

Validate any token with `GET /me` before storing it. Store it in the OS
keyring only.

How the app does way 1 (`src-tauri/src/signin.rs`, 2026-11): a separate
window labelled `signin` opens `https://soundcloud.com/signin` as an
**incognito** webview (nothing of the session stays in it, so switching
accounts works), with a current Safari user agent on macOS so Google and Apple
sign-in do not refuse an embedded webview. No capability names that window,
so the remote page cannot call the app. An async command polls the window's
cookie store every ~600 ms for `oauth_token` on `soundcloud.com` and
`m.soundcloud.com` (accepting only that domain and its subdomains), checks the
value with `/me`, stores it, and closes the window. A value `/me` refused is
not tried twice; closing the window ends the wait. Reading cookies happens
off the main thread: on Windows it deadlocks there. Not yet tried against a
real account.

Phones are redirected to `m.soundcloud.com`, where the cookie is set
host-only — look for it on that host as well, or the sign-in never "finishes".

How the app does way 2 (`src-tauri/src/browser_signin/`, 2026-11): only when
the person picks a browser. It first reads that browser's cookies (signed in
there already → done at once); otherwise it opens `soundcloud.com/signin` in
it (`open -a <app>` on macOS, the browser's own program on Windows and Linux,
the default browser as a fallback) and reads again every 1.5 s, only the files
that changed, for up to ten minutes. Every `oauth_token` on `soundcloud.com`
or a subdomain is tried newest first with `/me`; a refused one is not tried
twice.

- **Firefox family** (Firefox, LibreWolf, Waterfox, Zen, Floorp):
  `cookies.sqlite` in each profile — `Profiles/*/` under
  `~/Library/Application Support/<Browser>` (macOS) or `%APPDATA%\<Browser>`
  (Windows), right under `~/.mozilla/firefox` (Linux; also its Snap, Flatpak
  and `~/.config/mozilla` places). Table `moz_cookies`: `host`, `name`,
  `value`, `creationTime` (microseconds since 1970). The browser keeps the
  file open and a fresh sign-in sits in `cookies.sqlite-wal`, so the app
  copies both into a private temporary folder (0700), reads the copy and
  deletes it.
- **Safari**: `~/Library/Containers/com.apple.Safari/Data/Library/Cookies/Cookies.binarycookies`
  (`~/Library/Cookies/` before macOS 10.14). Big-endian header (`cook`, page
  count, page sizes), little-endian pages (`00 00 01 00`, cookie count,
  offsets), records with the offsets of domain / name / path / value at
  16 / 20 / 24 / 28 and creation time (f64, seconds since 2001) at 48.
- **macOS guards other apps' data.** Safari's container always needs Full
  Disk Access; on macOS 26 even `~/Library/Application Support/Firefox`
  answers "Operation not permitted" to another app. Both show up as
  "needs access", with a button to System Settings → Privacy & Security →
  Full Disk Access (`x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles`).
  While the app runs from a terminal (`pnpm tauri dev`), it is the terminal
  that needs the access.
- **Chromium family** (Chrome, Yandex Browser, Edge, Brave, Arc, Opera,
  Vivaldi): values are encrypted (a key in the keychain on macOS, app-bound
  encryption on Windows) — listed only to say it will not work.

Not yet tried against a real account.

---

## Beyond SoundCloud: lyrics (LRCLIB)

SoundCloud has no lyrics. [LRCLIB](https://lrclib.net) is free and needs no
key:

```
GET https://lrclib.net/api/get?artist_name=…&track_name=…&duration=<seconds>
GET https://lrclib.net/api/search?q=…
```

Reply: `{ syncedLyrics, plainLyrics }`; synced lyrics are LRC
(`[mm:ss.xx] line`). SoundCloud titles are messy, so strip bracketed noise
(`(Official Video)`, `[Free DL]`) and a leading `Artist - ` before asking, and
fall back from `get` to `search`. No result is normal for remixes and DJ sets,
not an error.

## The official API (api.soundcloud.com) — not used yet

SoundCloud also runs a documented public API for registered apps
(https://developers.soundcloud.com/docs/api/guide, OpenAPI spec at
`/docs/api/explorer/api.json`, read 2026-11-03). Cloudify does not use it; this
is what it would take and give.

**Getting in.** Registering an app needs an **Artist Pro** subscription
(https://developers.soundcloud.com/docs/api/register-app), via
soundcloud.com/you/apps or SoundCloud's CLI; you get a `client_id` and a
`client_secret`. Auth is OAuth 2.1 (`secure.soundcloud.com/authorize` →
`POST secure.soundcloud.com/oauth/token`) with PKCE (S256) and a redirect URI,
for desktop a custom scheme. **All clients are treated as confidential**: the
secret is needed for every token, so it cannot ship inside an open-source app —
it would have to live on the user's machine (keychain), per user. Access tokens
last about an hour; refresh tokens are single-use (store the new one every time).
`Client Credentials` (no user) is for public data only, limited to 50 tokens per
12 h per app and 30 per hour per IP. Header: `Authorization: OAuth <token>`.
`POST /disconnect` revokes the app; `POST /sign-out` also ends the website session.

**Limits are per app (`client_id`), not per user**
(https://developers.soundcloud.com/docs/api/rate-limits): about 100 requests a
minute overall; streams 1 500 per 24 h; search 3 000 per hour; likes 500 per
24 h (reads of like lists included); reposts 500 per 24 h; downloads 10 a minute.
429 with `Retry-After` and `X-Ratelimit-*` headers. Fine for one listener, not
for a public release sharing one app ("production access" can raise them ~10×).

**Routes** (ids are URNs, `soundcloud:tracks:123`):

| Area | Routes |
|---|---|
| Me | `GET /me`, `/me/tracks`, `/me/playlists`, `/me/likes/tracks`, `/me/likes/playlists`, `/me/likes/system-playlists`, `/me/reposts/tracks`, `/me/reposts/playlists`, `/me/recently-played/tracks`, `/me/followers`, `/me/followings`, `/me/followings/tracks`, `/me/feed`, `/me/feed/tracks`, `/me/activities`, `/me/activities/tracks`, `/me/activities/all/own` |
| Writes | `POST/DELETE /likes/tracks/{urn}`, `/likes/playlists/{urn}`; `POST/DELETE /reposts/tracks/{urn}`, `/reposts/playlists/{urn}`; `PUT/DELETE /me/followings/{urn}`; `POST /tracks/{urn}/comments` (`comment.body`, `comment.timestamp` ms) |
| Tracks | `GET/POST /tracks` (search with `q`, `ids`, `genres`, `access`, `bpm[from]`/`bpm[to]`, `duration[…]`; upload), `GET/PUT/DELETE /tracks/{urn}`, `/streams`, `/preview`, `/related`, `/comments`, `/favoriters`, `/reposters`, `PUT /storefront` |
| Playlists | `GET/POST /playlists`, `GET/PUT/DELETE /playlists/{urn}`, `/tracks`, `/reposters`; `GET /system-playlists/{id}` (Daily Drops, Weekly Wave and the like, presumably) |
| Users | `GET /users` (search), `/users/{urn}` and its `tracks`, `playlists`, `likes/tracks`, `likes/playlists`, `likes/system-playlists`, `reposts/…`, `followers`, `followings`, `related`, `web-profiles`, `favorites` |
| Other | `GET /resolve`, `/oembed` |

Not there, unlike api-v2: stations, the home page's rows (`/mixed-selections`),
search suggestions, messages, notifications beyond `/me/activities`.

**Rules that matter for Cloudify.** A custom player must credit the uploader,
show a SoundCloud logo and link back to the track. The terms (as the app
registration pages quote them) forbid downloading or storing audio, Discord
bots, library-transfer tools and DJ software without approval — so offline
downloads (features stage 3) and a Discord status could not go through this API.

**Where it would help:** the writes. Through api-v2 a like or follow from a
non-browser client is refused by DataDome (see "Writes"); the official API is
made for apps. If the author has Artist Pro, a personal app (secret kept in the
keychain, never in the repo) could carry likes, reposts, follows, comments and
playlist edits, and maybe system playlists, while api-v2 stays the source for
everything else. Not built. **Decided 2026-11-03: not now** — api-v2 stays the
only path; revisit if likes and follows through it really get refused.

## Still unknown

- Notification and comment bodies — needs one signed-in session watched in
  DevTools. For comments: the `POST` body and reply, whether an untimed
  comment sends no `timestamp` or a `0`/`null`, the real length limit, and
  whether `DELETE /comments/{id}` is the route the website uses. The crate reads them leniently (see "Notifications"); once seen,
  the guesses can be cut down to the real keys. (Message bodies too, but the
  app no longer reads messages.)
- What a mention («упомянул») is called in `/activities`.
- How `client_id` gets rate-limited, and when.
- What a Go+ subscriber receives.
- Whether a session gets unencrypted streams for label releases that an
  anonymous caller is offered only encrypted.
- Uploading tracks (a policy → S3 → create flow; routes not found by guessing).
- Blocking or reporting a user (`/users/{id}/block` is a 404).
- The user's liked stations (the website's library has a «Stations» tab):
  the website's route table names `GET /me/library/stations`, which answers
  `401` signed out (2026-11-12), so it exists; its reply has not been seen.
  Until it is, the library builds its own from the artists most present in
  the likes, through `/stations/soundcloud:artist-stations:{id}/tracks`.
- What a signed-in `/mixed-selections` adds to the three rows everyone gets
  (mixes made for one listener are believed to be system playlists too).
