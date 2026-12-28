# Sound and picture

The sound (`dist/audio`) owns the clock and the silent camera segments (`dist/camera`) follow it, in `dist/camera.js`.

## Two sets of seconds
The site was first made from AVI copies of two DVDs. Saved track times, comments and sets are in the seconds of the AVIs' sound. The camera path, the captured moves and the camera map are in the seconds of the AVIs' picture. The media now comes from the DVDs, but both sets of seconds were kept, so nothing saved had to move.

The AVI copies ignored the discs' timestamps. The discs hold 9.4 s (disc 1) and 0.9 s (disc 2) more sound than those timestamps span, building unevenly, so in the AVIs sound and picture drifted apart, by up to 3.5 s at the end of the third tape.

## How they were matched
- Every ten seconds, the AVI's sound was matched with the disc's sound, and the AVI's picture with the disc's picture. `tools/media/maps.json` holds the result as straight lines, to about 0.04 s. The longest stretches without a sound match are two minutes, on tape 2.
- The discs' own sound runs 0.18 s behind their picture. It was measured at 69 moments where the camera stopped and started, when both must change at once (score 1.70; the best of 200 shuffles was 0.70). That is for disc 1, and most certain in the first 15 minutes. Disc 2, from 2:03:14 on the site, had too few clear moments, so it takes the same amount.
- `LAG` in `dist/camera.js` is the two put together. After changing `maps.json`, print it again with `python3 tools/media/build.py --lag`. `pictureAt` gives the footage second for a sound second, and the 3D view, the floor plan and the light colours use it too.

This replaces an earlier estimate made from the AVIs alone, which was a straight line for each tape and only assumed from 1:25:03 on.

## Making the media
`tools/media/build.py` makes the footage, sound, excerpts and posters. Its header says what it needs.

## Keeping them together
- Small gaps are closed by playing the silent picture up to 1.5 times faster or slower. Only a gap over 0.8 s is a jump, aimed ahead by the time jumps have been taking.
- WebKit leaves `readyState` at 2 after a jump although the sound plays. `sounding` therefore watches the clock.
