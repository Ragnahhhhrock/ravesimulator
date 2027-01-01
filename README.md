# Entropy III — Rave Simulator

Explore a 3D reconstruction of the Embassy Ballroom in Perth, Western Australia, on 20–21 December 1997. Walk the dance floor, stand on the back wall or look out from the stage. The floating screen follows seven original camera tapes.

**Flashing lights** appear in the original footage. Simulated strobes are on by default, except when the device asks for reduced motion. Turn them off with Strobe effect. With reduced motion set, the beams also move more slowly. Hide the footage with its close button if needed.

## Run locally

From the repository root, run `python3 -m http.server 8000 --directory dist` and open [localhost:8000](http://localhost:8000). Use a WebGL-capable browser. No build step is needed. Serve `dist/` as the static web root with byte-range support for media seeking.

## Phones

Windows up to 800px wide get one simplified portrait layout from `dist/mobile.css` and `dist/mobile.js`: drag to look around, pinch to zoom, and Lineup, Playlist and View open as sheets from the bottom. Phones held sideways are asked to turn upright. Walking and the tape-by-tape archive tools are on larger screens only.

## Recordings

Camera tapes follow the recorded timeline, including cuts. Venue dimensions, lighting, crowd movement and set changes are reconstructed.

The `dist/archive` folder contains excerpts, thumbnails and timing data. Audio is in `dist/audio`, as MP4 (indexed, so that every browser jumps to the exact moment) with an Ogg copy of each for browsers that can't play those. Make an MP4 again after changing its Ogg with `ffmpeg -i tapeN.ogg -c copy -movflags +faststart tapeN.mp4`. The silent camera segments are in `dist/camera`. All of it is made from the two DVDs by `tools/media/build.py`, except `cues.json`. How sound and footage are kept together is in `docs/sound-sync.md`. Keep each file under 25 MB, the most Cloudflare takes. The Three.js licence is in `dist/vendor/THREE-LICENSE.txt`.

## Tracklist

The tracklist is DJ Rousa's, credited on the site, and it is the only one the site uses. `dist/tracklist.js` holds every track with its start and end as seconds on the whole night's timeline (2:33:57), so nothing is worked out or fetched while the night plays. The Now playing box shows a track exactly from its start up to its end and follows the playhead while it is dragged. Between tracks nothing shows. A track with no name shows as ID needed, and ~ marks a time DJ Rousa has still to check.

Don't edit `dist/tracklist.js` by hand. To bring in a new version of the list:

1. Replace `tools/tracklist/dj-rousa.txt` with the new file, as it was sent.
2. Run `node tools/tracklist/build.mjs`. It stops if a line can't be read, a time makes no sense or two tracks overlap. Put what should be used instead in `tools/tracklist/fixes.json`, with the reason. It also stops when a fix no longer matches a line, so that old fixes go.
3. Add YouTube videos for tracks that have no link in the list to `tools/tracklist/links.json`. A link in the list itself wins. A named track without a video links to a YouTube search.
4. If a DJ's set starts at a different time, change it in `dist/lineup.js`. Headings and notes in the list that name a DJ only decide which set the tracks go under.

Tracklist, at the top right, lists the tracks under each DJ's set as collapsible lists; Play set jumps to the set and each track jumps to its start. The previous and next track buttons beside play step through the same list, and the double-arrow buttons outside them step through the DJ sets; previous returns to the start of the current track or set first, unless pressed in its first 3 seconds. The timeline shows every track as a bar across its whole length: named tracks are bright, tracks that need an ID are striped. All of this is in `dist/playlist.js`.

## Comments

Type in the comment bar under the timeline to leave a comment at that moment, like on SoundCloud or Mixcloud. Comments show as dots on the timeline, float up on screen for 10 seconds as the night reaches them and are listed under The Night → Comments. Anyone can post with a name, with no sign-in. Comments never change the tracklist.

They are stored in the `ravesim-comments` D1 database (see `wrangler.toml` and `comments-api.mjs`). To hide one, run `UPDATE comments SET hidden = 1 WHERE id = <id>;` in the D1 console. Each row keeps a one-way hash of the poster's IP address, so comments from the same person can be grouped. Without the API, such as on a local `http.server`, comments are saved in the browser only.

Until 31 December 2026 visitors could post, edit, time and link track IDs. DJ Rousa's list replaced that. What they sent is still in the database but the site no longer reads it: `comments` rows with `is_id = 1`, and the `id_times`, `track_links`, `timeline_marks`, `timeline_suggestions` and `edit_history` tables.

## Ravers counter

The Ravers through the door counter by the logo shows how many people have visited. Each browser is counted once, by a random ID it keeps in local storage, so coming back or reloading doesn't add to it; another device or cleared browser data does. Search engine bots are not counted. `ravers-api.mjs` stores the ID and first visit time in the `ravers` table of the same D1 database, which it creates on the first visit. Without the API the box stays hidden.

## Analytics

`dist/analytics.js` sends page views to this site's own Google Analytics property (Entropy III Rave Simulator, in the 30 Products 30 Days account). The Measurement ID is not in this repository: the deploy workflow passes it to the Worker as `GA_MEASUREMENT_ID` and `/api/analytics` returns it. Without it, such as on a local server, nothing is tracked. Cloudflare's tag gateway also adds the main 30 Products 30 Days tag to every page on the domain, so visits count in that property too.

Events go to this site's own property only, and never include visitor names or comment text. Send a new one with `track(name, params)` from `dist/track.js`.

| Event | When | Details sent |
| --- | --- | --- |
| `video_play`, `video_pause` | The tapes start or stop (tape changes and jumps are not counted) | `position_seconds` |
| `video_complete` | The tapes reach the end of the night | |
| `comment_submit` | A comment is posted | `comment_type`, `set_name` |
| `youtube_click` | A track's YouTube link is opened | `link_type` (video or search), `track_name` for known videos |
| `set_select`, `track_select` | A DJ's set or a playlist track is chosen, or reached with the previous and next buttons | `set_name`, `identified`, `method` (`next` or `previous`, buttons only) |
| `view_change` | The visitor changes the view (the roaming camera is not counted) | `view_name`, `method` |
| `setting_change` | Roam camera, strobe or mute is switched | `setting`, `state` |
| `panel_open` | Playlist or Archive is opened | `panel` |
| `water_click` | Buy me a water is opened | |

## People on the night

MC Preecha wore a red shirt and jeans. DJ Kev wore a white shirt and black jeans and also MCed throughout. DJ Hutcho wore a black hat and glasses and had a beard. Rob Fender is on the mic from 27:22 on the first tape. Some ravers wore white gloves.

## Camera map

The main page has its own small venue map (`dist/nightmap.js`, `dist/nightmap.css`), which shows the camcorder's place in `eyePath` as the night plays. It is on by default and remembers being hidden. The outline comes from `dist/plan.js`, shared with the page below, which its "Set the camera" link opens at the current moment.

`dist/camera-map` is a floor plan showing where the camcorder is placed at each moment in the "Sync to video" path, beside the footage. `dist/_headers` tells search engines not to index it. Mal's own link carries a key, checked in `camera-map-api.mjs`, and what Mal saves goes straight to the `camera_corrections` and `venue_objects` tables of the same D1 database.

Anyone can set the camera's position there without the key. It is saved at once as a new `camera_corrections` row with `by` (the name given) and `open`, and the newest row for a moment wins, so Mal's own rows are never changed and come back if the visitor's is undone. Mal's link lists these under "Camera positions set by visitors" with Show, Keep and Undo; Keep removes `open`. The API refuses positions the page could not make.

Other people's object changes and notes wait in the `map_suggestions` table as `pending`, seen only by Mal and the browser that sent them. Mal's link shows them under "Suggestions to review", with Preview, Approve and Reject; approving copies the change into Mal's tables with `by`. Never apply a pending or rejected suggestion to the site. A visitor's camera position also has a row in `map_suggestions`, as `saved`, so that the browser that sent it can take it back. Notes and names are not sent to visitors, IP addresses are kept only as a hash, and one address can send 40 changes an hour.

The footage steps one frame at a time (25 a second). The map has top-down, isometric and 3D views; `views.js` builds the last two from the same plan paths (`PLAN` in `index.html`), so change the layout there. Furniture is placed separately in each file. Behind camera shows the full recreation through the camcorder's lens: the page loads the site itself in a frame as `/?shot`, where `dist/main.js` hides the controls and takes the moment and camera from the map through `window.raveShot`. That frame is not counted as a visit.

Move objects, on the same page, is for moving, turning and resizing the venue's furniture, equipment and decorations in every view. Each one is named where it is built in `dist/main.js` with `item(id, name)`; add the same call for anything new that should be movable. Saved places go to the `venue_objects` table, one row an object, and show on the map and in its Behind camera view only. To put them on the site, copy each row's `x, y, z, turn, w, h, d` into `placed` in `dist/objects.js`, which explains the form. They are absolute, so a row left in the table does no harm. Performers, crowd and the `walkable` rules in `dist/main.js` do not follow a moved object, apart from the dancers on the dance boxes, so check those. After adding, renaming or rebuilding an object, run `node tools/camera-map/objects.mjs` (needs Playwright) to refresh `objects.json`.

After any change to `eyePath` in `dist/main.js`, or to the guessed stretches in `docs/camera-sync.md`, run `node tools/camera-map/build.mjs` to refresh the page's `path.json`. Corrections are stored as offsets from the path, so remove the ones that have been applied to it.

## Footage as the main screen

The original footage and the 3D recreation play side by side at the same size, footage on the left, with the recreation matched to the footage by the Sync to video view. The button on either picture's bar makes that one large with the other in a small window, and the button on the small window puts them side by side again. A tap on the footage plays or pauses. Phones keep the two side by side, with the venue map below where there is room; larger windows have no room for the map until one picture is enlarged. On larger windows the lineup is hidden until its heading is pressed. `dist/screens.js` holds the arrangement and `dist/screens.css` lays it out from `body.sideBySide` and `body.footageMain`. The footage is 640 by 480 at 25 frames a second, made from the DVDs. When it is hidden, or the device asks for reduced motion, the 3D recreation fills the window until Show footage is pressed.

## Zooming the timeline

`dist/zoom.js` zooms the timeline from the whole night down to 30 seconds with the − and + buttons, the scroll wheel or two fingers. The slider then covers only the part on show, and the strip under it stands for the whole night. At five minutes or closer, times show tenths of a second. Because the slider's `value`, `min` and `max` belong to the part on show, read the playback position from `position()` in that file, never from the slider. Moving the timeline while a comment is being written moves the comment to the new moment.
