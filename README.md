# Entropy III — Rave Simulator

Explore a 3D reconstruction of the Embassy Ballroom in Perth, Western Australia, on 20–21 December 1997. Walk the dance floor, stand on the back wall or look out from the stage. The floating screen follows seven original camera tapes.

**Flashing lights** appear in the original footage. Simulated strobes are on by default, except when the device asks for reduced motion. Turn them off with Strobe effect. With reduced motion set, the beams also move more slowly. Hide the footage with its close button if needed.

## Run locally

From the repository root, run `python3 -m http.server 8000 --directory dist` and open [localhost:8000](http://localhost:8000). Use a WebGL-capable browser. No build step is needed. Serve `dist/` as the static web root with byte-range support for media seeking.

## Phones

Windows up to 800px wide get one simplified portrait layout from `dist/mobile.css` and `dist/mobile.js`: drag to look around, pinch to zoom, and Lineup, Playlist and View open as sheets from the bottom. Phones held sideways are asked to turn upright. Walking and the tape-by-tape archive tools are on larger screens only.

## Recordings

Camera tapes follow the recorded timeline, including cuts. The extended replay uses an external [Vimeo recording](https://vimeo.com/71414338) and estimates the camera position in the set. Venue dimensions, lighting, crowd movement and set changes are reconstructed.

The `dist/archive` folder contains excerpts, thumbnails and timing data. Audio is in `dist/audio`, and the silent camera segments are in `dist/camera`. The Three.js licence is in `dist/vendor/THREE-LICENSE.txt`.

## Tracklist

No published tracklist for Entropy III has been found. The 61 track starts in `dist/tracklist.js` were found by analysing the camera tape audio for the biggest changes in timbre and harmony, so each time is an estimate. Open Archive → Tracklist, select a track to play it, and name it with Shazam or from memory. Then add `artist`, `title` and `by` (how it was identified) to that entry in `dist/tracklist.js`.

## Comments

Type in the comment bar under the timeline to leave a comment at that moment of the tape, like on SoundCloud or Mixcloud, so listeners can name tracks as they hear them. Comments show as dots on the timeline, pop up as the tape plays and are listed under Archive → Comments. Anyone can post with a name, with no sign-in.

Comments are stored in the `ravesim-comments` D1 database (see `wrangler.toml` and `comments-api.mjs`). To hide one, run `UPDATE comments SET hidden = 1 WHERE id = <id>;` in the D1 console. Each row keeps a one-way hash of the poster's IP address, so comments from the same person can be grouped. Without the API, such as on a local `http.server`, comments are saved in the browser only.

## Playlist

Playlist groups the named tracks under each DJ's set (from `dist/lineup.js`) as collapsible lists; Play set jumps to the set and each track jumps to its start. The timeline is split into track segments like chapters on a YouTube concert video; hover a segment to see the track and its span. A comment marks only where a track starts, so a track runs until the next ID, the next estimated change in `dist/tracklist.js` (at least a minute in), the next set or the end of the tape. Ends marked ~ are estimates. Times are camera tape time; in the extended replay, segments show only outside the direct recording.

Comments float up on screen as the tape reaches them and stay for 10 seconds. A comment posted with Track ID ticked (the default) is a track ID. Playlist (top right) lists them in time order with the tracks already named in `dist/tracklist.js`; select one to jump there. While a named track plays, its title shows on screen under Now playing until the next ID starts, for up to 7 minutes.

Each ID links to Discogs. A release found by hand is stored in the comment's `discogs` column (`UPDATE comments SET discogs = 'https://www.discogs.com/master/…' WHERE id = ?;`); otherwise the link searches Discogs for the comment text.

## People on the night

MC Preecha wore a red shirt and jeans. DJ Kev wore a white shirt and black jeans and also MCed throughout. DJ Hutcho wore a black hat and glasses and had a beard. Rob Fender is on the mic from 27:22 on the first tape. Some ravers wore white gloves.
