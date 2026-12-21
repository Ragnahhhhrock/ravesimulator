# Entropy III — Rave Simulator

Explore a 3D reconstruction of the Embassy Ballroom in Perth, Western Australia, on 20–21 December 1997. Walk the dance floor, stand on the back wall or look out from the stage. The floating screen follows seven original camera tapes.

**Flashing lights** appear in the original footage. Simulated strobes are on by default, except when the device asks for reduced motion. Turn them off with Strobe effect. With reduced motion set, the beams also move more slowly. Hide the footage with its close button if needed.

## Run locally

From the repository root, run `python3 -m http.server 8000 --directory dist` and open [localhost:8000](http://localhost:8000). Use a WebGL-capable browser. No build step is needed. Serve `dist/` as the static web root with byte-range support for media seeking.

## Recordings

Camera tapes follow the recorded timeline, including cuts. The extended replay uses an external [Vimeo recording](https://vimeo.com/71414338) and estimates the camera position in the set. Venue dimensions, lighting, crowd movement and set changes are reconstructed.

The `dist/archive` folder contains excerpts, thumbnails and timing data. Audio is in `dist/audio`, and the silent camera segments are in `dist/camera`. The Three.js licence is in `dist/vendor/THREE-LICENSE.txt`.

## Tracklist

No published tracklist for Entropy III has been found. The 61 track starts in `dist/tracklist.js` were found by analysing the camera tape audio for the biggest changes in timbre and harmony, so each time is an estimate. Open Archive → Tracklist, select a track to play it, and name it with Shazam or from memory. Then add `artist`, `title` and `by` (how it was identified) to that entry in `dist/tracklist.js`.

## People on the night

MC Preecha wore a red shirt and jeans. DJ Kev wore a white shirt and black jeans and also MCed throughout. DJ Hutcho wore a black hat and glasses and had a beard. Rob Fender is on the mic from 27:22 on the first tape. Some ravers wore white gloves.
