# Cloudify promo video

A 62-second promo made with [Remotion](https://remotion.dev): React components
rendered frame by frame into an MP4, Russian and English.

```sh
npm install
node music/compose.mjs     # the soundtrack: original music made in code → public/music/theme.wav
npm run studio             # preview and scrub in the browser
node render.mjs all        # out/cloudify-ru.mp4 and out/cloudify-en.mp4
node render.mjs ru --music music/other.mp3 --out out/mine.mp4   # under another track
```

`public/shots` are screenshots of the development stand-in (public SoundCloud
data, nothing personal). Remotion is free for individuals; see its license.
