# Motion capture from the footage

Moves read off clear stage shots and played by the matching 3D figures. The site reads `dist/moves.json`; `captured()` in `dist/main.js` plays it. Where someone stands and roughly which way they face still come from `mcTrace` or `castAt`. A capture sets the turn, lean, arms and thighs for the length of its shot, and wins over that figure's cues.

To add a shot:

1. Add it to `shots.json`: a name, whose figure it is (`host` is the MC's number, or `cast` with the same `move` name on a `castAt` figure), the second of the night it starts, how long it lasts, a box round the person in the first frame, which side of them the camera sees, which way they face in the picture, and the hand holding a microphone (0 left, 1 right) if there is one.
2. `python tools/mocap/track.py <name> <folder>` outlines them and finds joints. About a second a frame without a graphics card. Run one at a time.
3. `python tools/mocap/lift.py <folder>` writes `dist/moves.json` from every tracked shot in the folder. It leaves out shots it has no tracking for, so track all of `shots.json` first.

Depth is worked out from limb lengths, not measured, so reach towards or away from the camera is approximate.

What has been found so far, on the 256 x 192 site footage:

- One or two clear people on stage, seen from the hips up, work well.
- When the camera is so close that only a back and shoulder show, too few joints are found (1:10:39, 2:12:30 and 2:12:39 were tried and left out).
- The dark crowd does not work yet: outlines are lost within a second.
- Painting the background white does not help the joint finder. It found the man in red in 14 of 15 frames against 15 of 15 unpainted, and two men on stage in 13 against 15. Automatically painting whatever stays still did much worse, because moving lights stay and still people vanish.
- The larger excerpts in `dist/archive` gave fewer finds than the site footage on the same shot (64% against 89%).
