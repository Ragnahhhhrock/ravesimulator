# Sound and picture

The sound (`dist/audio`) owns the clock and the silent camera segments (`dist/camera`) follow it, in `dist/camera.js`.

## The recordings themselves
The sound on the original recordings runs behind the picture. Where the camera stopped and started again, the picture and the sound must change at the same moment, so those joins show by how much. Method: find the moments where the sound's spectrum changes for good, find the shot changes where the picture is unlike itself for seconds on both sides, and look for one straight line through the differences. The same search with the joins shuffled gives the score that chance reaches.

| Tape | Sound behind picture at 0 s | At 1700 s | Score | Chance (mean, sd) | Clearest joins (s) |
|---|---|---|---|---|---|
| 1 | 0.35 | 1.10 | 0.57 | 0.21, 0.08 | 109, 125, 309, 527, 539, 750 |
| 2 | 0.70 | 1.80 | 0.74 | 0.34, 0.09 | 550, 599, 668, 812, 1027, 1060 |
| 3 | 0.30 | 0.40 | 0.57 | 0.22, 0.07 | 91, 427, 491, 1099 |
| 4 to 7 | 0.35 | 0.35 | not clear | | assumed from the others |

These are `LAG` in `dist/camera.js`. The 3D view and the floor plan use the same corrected moment (`pictureAt`), because `eyePath` was matched to the footage.

## Keeping them together
- Small gaps are closed by playing the silent picture up to 1.5 times faster or slower. Only a gap over 0.8 s is a jump, aimed ahead by the time jumps have been taking.
- WebKit leaves `readyState` at 2 after a jump although the sound plays. `sounding` therefore watches the clock.
