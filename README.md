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

No published tracklist for Entropy III has been found. `dist/tracklist.js` lists the 100 tracks heard on the camera tapes, each with a start and an end, found by `scripts/track-boundaries.py`: it scores how much the harmony, timbre and rhythm change each second and takes the biggest lasting changes as track changes. Where two tracks are mixed, the next starts before the last ends and `mix` is the overlap. Each start says how sure it is: `id` (a track ID comment that matches a change in the audio), `set` (a set change Mal timed), `strong` or `weak` (estimated from the audio; a weak one can be a breakdown inside one track) or `tape` (start of a camera tape). Track ID comments with no matching change in the audio within 12 s are not used to place a start, because some were saved while the comment clock was stuck on the old Vimeo recording; the script lists them. Rerun it with the current comments (`curl https://ravesim.30products30days.com/api/comments > comments.json`) and paste its output into `dist/tracklist.js`.

## Comments

Type in the comment bar under the timeline to leave a comment at that moment of the tape, like on SoundCloud or Mixcloud, so listeners can name tracks as they hear them. Comments show as dots on the timeline, pop up as the tape plays (a track ID pops up at its track's start, together with the now playing box) and are listed under Archive → Comments. Anyone can post with a name, with no sign-in.

With Track ID ticked, the bar has separate fields for the artist, the title and the version or mix, which are kept as one line, `Artist - Title (Version)`, and three optional ones: a start time, an end time and a YouTube link. Every time box takes 12:15 or 12.15, and 1:12:40 or 1.12.40. Now fills in the current moment. Naming a track that has no name yet fills in the start and end it has on the timeline; unless they are changed, they stay estimates. Times are positions on the whole night's timeline and show at once, with no approval, because they belong to the new ID: the start is the comment's own second, and the `id_times` table says it was given and holds the end. An ID with a start names the unnamed track that starts closest, within 45 seconds, or else starts a track of its own; unnamed tracks inside its start and end become part of it (`buildPlaylist` in `dist/comments.js`). Deleting the ID takes its times away too. If the track already has a name, the times are saved for that track instead, and the link is added if the track has none. Times in `timeline_marks` win over an ID's own.

Comments are stored in the `ravesim-comments` D1 database (see `wrangler.toml` and `comments-api.mjs`). To hide one, run `UPDATE comments SET hidden = 1 WHERE id = <id>;` in the D1 console. Each row keeps a one-way hash of the poster's IP address, so comments from the same person can be grouped. Every track ID has a Delete button for anyone, which asks Are you sure? first, on its row in the tracklist and under Archive → Comments. An ID that repeats an already named track has no row of its own, so it shows as Also named under that track. Deleting sets the same `hidden` column and adds a row to `edit_history` (item `x<id>`), with an Undo for 12 seconds. One address can delete 60 an hour. After that, set `hidden` back to 0 to restore one. Without the API, such as on a local `http.server`, comments are saved in the browser only.

## Ravers counter

The Ravers through the door counter by the logo shows how many people have visited. Each browser is counted once, by a random ID it keeps in local storage, so coming back or reloading doesn't add to it; another device or cleared browser data does. Search engine bots are not counted. `ravers-api.mjs` stores the ID and first visit time in the `ravers` table of the same D1 database, which it creates on the first visit. Without the API the box stays hidden.

## Analytics

`dist/analytics.js` sends page views to this site's own Google Analytics property (Entropy III Rave Simulator, in the 30 Products 30 Days account). The Measurement ID is not in this repository: the deploy workflow passes it to the Worker as `GA_MEASUREMENT_ID` and `/api/analytics` returns it. Without it, such as on a local server, nothing is tracked. Cloudflare's tag gateway also adds the main 30 Products 30 Days tag to every page on the domain, so visits count in that property too.

Events go to this site's own property only, and never include visitor names or comment text. Send a new one with `track(name, params)` from `dist/track.js`.

| Event | When | Details sent |
| --- | --- | --- |
| `video_play`, `video_pause` | The tapes start or stop (tape changes and jumps are not counted) | `position_seconds` |
| `video_complete` | The tapes reach the end of the night | |
| `comment_submit` | A comment is posted, track IDs included | `comment_type`, `set_name` |
| `track_id_submit` | A comment is posted with Track ID ticked | `set_name` |
| `name_track_start` | Name it is chosen, or an unknown track's bar is clicked | `set_name` |
| `youtube_click` | A track's YouTube link is opened | `link_type` (video or search), `track_name` for known videos |
| `youtube_link_add` | A YouTube link is added to a track | |
| `track_edit` | An edit to a named track is saved | |
| `set_select`, `track_select` | A DJ's set or a playlist track is chosen, or reached with the previous and next buttons | `set_name`, `identified`, `method` (`next` or `previous`, buttons only) |
| `view_change` | The visitor changes the view (the roaming camera is not counted) | `view_name`, `method` |
| `setting_change` | Roam camera, strobe or mute is switched | `setting`, `state` |
| `panel_open` | Playlist or Archive is opened | `panel` |
| `water_click` | Buy me a water is opened | |

## Playlist

Playlist lists every track under each DJ's set (from `dist/lineup.js`) as collapsible lists, with its start, end and length; Play set jumps to the set and each track jumps to its start. The previous and next track buttons beside play step through the same list, and the double-arrow buttons outside them step through the DJ sets; previous returns to the start of the current track or set first, unless pressed in its first 3 seconds. A track ID comment names the track it falls in; a second ID well inside an already named track splits it there. Tracks with no ID show as Unknown track with a Name it button, which jumps there and pins the comment bar to that track. The timeline shows every track as a bar across its whole length, in two alternating lanes so mixes show as overlaps; named tracks are bright, unknown ones striped, and clicking a striped bar starts naming it. Times marked ~ are estimates. The player has one timeline, the seven camera tapes (2:33:57); the Vimeo direct recording and the extended replay were removed at Mal's request.

Comments float up on screen as the tape reaches them and stay for 10 seconds. A comment posted with Track ID ticked (the default) is a track ID. Playlist (top right) lists them in time order with the tracks already named in `dist/tracklist.js`; select one to jump there. While a named track plays, its title shows on screen under Now playing, exactly from the track's start to its end on the timeline, and follows the playhead while it is dragged.

Each ID links to YouTube: to its video if one has been added, otherwise to a search for the comment text. Add link, on the track's row in the playlist and under Now playing, lets anyone paste a YouTube address, which shows straight away (`links-api.mjs`, the `track_links` table). The link is kept with the track ID comment that names the track. Only addresses of a single YouTube video are taken, and Add link never replaces one.

Edit, in the Now playing box and on each named track's row, opens the form under the timeline filled in with that track's artist, title, version or mix, start, end and link. Anyone can edit, and only what was changed is saved. A new start moves the track ID's dot too; clearing the link removes it.

Only one track plays at a time (`dist/overlap.js`). A track with no name is trimmed, moved or left out to make room for a named one, and an estimated start or end gives way to a neighbour. Times set by hand are never changed: where two named tracks both claim a stretch, saving warns with both names and the times, and the clash stays marked on both rows, on the timeline and in the Now playing box until one is changed. Nothing in the database changes; this is worked out each time the list is drawn.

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

The original footage fills the main screen and the 3D recreation plays in the small window, matched to the footage by the Sync to video view. The swap button on the small window, or a tap on the small 3D picture, changes them over; a tap on the large footage plays or pauses. `dist/screens.js` holds which one is large and `dist/screens.css` lays them out from `body.footageMain`. The footage is 640 by 480 at 25 frames a second, made from the DVDs. When it is hidden, or the device asks for reduced motion, the 3D recreation keeps the main screen until Show footage is pressed.

## Zooming the timeline

`dist/zoom.js` zooms the timeline from the whole night down to 30 seconds with the − and + buttons, the scroll wheel or two fingers. The slider then covers only the part on show, and the strip under it stands for the whole night. At five minutes or closer, times show tenths of a second. Because the slider's `value`, `min` and `max` belong to the part on show, read the playback position from `position()` in that file, never from the slider. Moving the timeline while a comment is being written moves the comment to the new moment.

## Marking start and stop times

Mark times, by the timeline, lets anyone mark where a track or a DJ set starts and stops (`dist/marks.js`, `marks-api.mjs`). Anyone's times save straight to the `timeline_marks` table and show at once, with no approval, at Mal's request. One address can send 200 changes an hour. The old `timeline_suggestions` table is no longer read. Mal's private link carries the same key as the camera map, and `/#key=...` works on the main page too; here it only lifts the hourly limits.

Every change to a track or set, edits to a track ID included, first writes what it replaced to the `edit_history` table: `was` holds the old marks and the old comment and link, `sent` what was asked for. Dragging a dot or saving an edit offers an Undo for 12 seconds. To undo an older one, POST `{"undo": "<its id>"}` to `/api/marks`; undo the newest first when a track has several.

Marks lie over the times in `dist/tracklist.js` and `dist/lineup.js`. An unmarked edge that touches a marked one moves with it. A track's key holds its tape and its original start second, so changing a `sec` in `tracklist.js` drops that track's marks: copy the marks into the file first, then delete their rows. The 3D recreation follows the footage, so UltraSonic walk on and off at the times in `lineup.js` whatever is marked.

The green dots are track ID comments, and each can be dragged to where its track starts. That moves the comment itself and marks the track's start at the same moment, which is also how `buildPlaylist` in `dist/comments.js` knows the ID names that track. Dropped outside its own track and more than 45 seconds from the start of an unnamed one, the ID starts a track of its own. Drags save at once, with an Undo.
