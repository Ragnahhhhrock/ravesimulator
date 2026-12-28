# Motion capture from the footage

Moves read off clear stage shots and played by the matching 3D figures. The site reads `dist/moves.json`; `captured()` in `dist/main.js` plays it. Where someone stands and roughly which way they face still come from `mcTrace` or `castAt`. A capture sets the turn, lean, arms and thighs for the length of its shot, and wins over that figure's cues.

To add a shot:

1. Add it to `shots.json`: a name, whose figure it is (`host` is the MC's number, or `cast` with the same `move` name on a `castAt` figure), the second of the night it starts, how long it lasts, a box round the person in the first frame, which side of them the camera sees, which way they face in the picture, and the hand holding a microphone (0 left, 1 right) if there is one.
2. `python tools/mocap/track.py <name> <folder>` outlines them and finds joints. About a second a frame without a graphics card. Run one at a time.
3. `python tools/mocap/lift.py <folder>` writes `dist/moves.json` from every tracked shot in the folder. It leaves out shots it has no tracking for, so track all of `shots.json` first.

## The whole night

Everyone else is found automatically, and only people who are clear are used. The rest keep the figures and movement they had.

1. `python tools/mocap/scan.py <scan>` finds joints in every second frame of the whole night (needs `openvino`; about a minute and a half for each two minute part; can be stopped and started).
2. `python tools/mocap/people.py <scan> <people>` follows each person from frame to frame and keeps those who are clear for a second and a half or more. Someone is followed only while the picture itself, their size and their chest colour all agree, so a track does not pass to another person.
3. `python tools/mocap/place.py <people>` writes `dist/moves/<n>.json`, one file for each ten minutes, which the site fetches as the night reaches them. A `castAt` figure in the same spot and facing the same way takes the moves. Otherwise a new figure stands where the person was (`seatNewcomers()` in `dist/main.js`).

Look at the results and list anything that is not a person in `leave-out.json`. `known.json` says who someone is where mal has said.

Depth is worked out from limb lengths, not measured, so reach towards or away from the camera is approximate.

What has been found so far, on the 256 x 192 site footage:

- One or two clear people on stage, seen from the hips up, work well.
- When the camera is so close that only a back and shoulder show, too few joints are found (1:10:39, 2:12:30 and 2:12:39 were tried and left out).
- In the dark crowd most people are lost within a second, so few are used.
- Painting the background white does not help the joint finder. It found the man in red in 14 of 15 frames against 15 of 15 unpainted, and two men on stage in 13 against 15. Automatically painting whatever stays still did much worse, because moving lights stay and still people vanish.
- The larger excerpts in `dist/archive` gave fewer finds than the site footage on the same shot (64% against 89%).
- The captures so far were made from the older 256 by 192 footage at 15 frames a second. The footage is now 640 by 480 at 25, on the same seconds. Joints are in pixels, so check `people.py` and `track.py` against the new size before mixing old and new scans.
