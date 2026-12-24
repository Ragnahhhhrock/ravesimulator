# Sync to video: sync record

The "Sync to video" view (first called "Camera's eye") follows the camcorder's own position, direction and zoom in time with the footage.
The path is `eyePath` in `dist/main.js`: rows of `[night second, x, y, z, yaw, pitch, field of view, 1 at a cut]`.
It was read from contact sheets of the footage at one frame a second, with Mal's notes on where each shot was taken.
Positions are estimates to about a metre; hand shake is left out. Light colour already follows the footage twice a
second through `archive/cues` and needs no separate pass.

| Section | Night time | State | Notes |
| --- | --- | --- | --- |
| 1 | 0:00 to 6:00 | done | Guessed: 0:00 to 0:07 (close-ups of people), 4:20 to 4:32 (floor close-ups), 4:40 to 4:50 (dark) |
| 2 | 6:00 to 12:00 | done | Guessed (crowd close-ups in haze, camera placed on the stage front or in the crowd): 7:12 to 7:59, 8:26 to 8:46, 8:59 to 9:22, 10:00 to 11:46 |
| 3 | 12:00 to 18:00 | done | Guessed (crowd close-ups and haze): 12:00 to 12:19, 12:29 to 13:36, 14:36 to 14:48, 15:36 to 16:54. From the stage front (well placed, crowd itself estimated): 13:36 to 14:28, 14:48 to 15:04, 16:57 to 18:00 |
| 4 | 18:00 to 27:57 | done | Guessed (crowd close-ups, dark or hazy): 18:51 to 19:58, 20:13 to 20:28, 20:59 to 21:06, 24:17 to 24:31, 25:02 to 25:17. Outside in the queue, 22:28 to 23:02: the spot along the frontage is estimated. Dressing room 23:24 to 23:38: room size and spot are estimates |
| 5 | 27:57 to 39:57 | done | Guessed (crowd close-ups): 28:31 to 28:48, 34:27 to 34:45, 37:06 to 37:54, 38:34 to 38:41, 39:04 to 39:57. The long view of Ultra-Sonic from the back, 34:53 to 39:03, is placed on the low wall at the back centre; the zoom follows the footage but the exact spot along the wall is estimated |
| 6 | 39:57 to 55:59 | done | Guessed (crowd close-ups or dark): 39:57 to 40:37, 40:47 to 40:58, 41:28 to 41:34, 43:13 to 43:56, 45:56 to 46:22, 51:58 to 52:39. Stage side shots (41:35 to 42:06, 46:45 onward): one camera spot is used for all of them; the camera moved a little around it on the night |
| 7 | 55:59 to 1:25:03 | done | Read at one frame every two seconds. Guessed (crowd close-ups or dark): 56:19 to 57:24, 58:59 to 59:20, 1:03:09 to 1:04:08, 1:05:39 to 1:06:06, 1:06:37 to 1:06:54, 1:08:25 to 1:08:36, 1:12:47 to 1:12:58. On-stage shots use one spot each for looking across the stage and out over the crowd; the camera moved around those spots on the night |
| 8 | 1:25:03 to 1:53:55 | done | Read at one frame every two seconds. Guessed: the floor beside the DJ box, 1:26:05 to 1:29:15 (people against the salmon timber wall; the spot is estimated), 1:26:43 to 1:26:51 and 1:27:29 to 1:27:43 (dark or a close-up of cloth) |
| 9 | 1:53:55 to 2:33:57 | done | Read at one frame every two seconds. Nearly all on the stage. The dressing room at 2:17:24 to 2:17:55 uses the estimated room |

Every section now has a camera path. Not yet done: matching individual people in shot outside the two Ultra-Sonic stretches.

People matched to the footage so far: Ultra-Sonic's dancers and Mallorca Lee, 47:50 to 52:00 and 54:29 to 55:52
(`usDance`, `usMC`).

## People in shot

People the camcorder picks out are placed with `castAt(start, end, look)` in `dist/main.js`: each stands in front of the camera's position for the seconds they are on screen, with clothes and hair read from the footage. Nobody added this way is named.

| Span | State |
| --- | --- |
| 0:00 to 6:00 | earlier work: the DJ box, bar, massage, tattoo and lobby figures |
| 6:00 to 27:57 | first pass done: 30 people (for example the white t-shirt with lettering on the back at 8:40, the three men in the lobby at 9:43, the man on the mic by the DJ box at 15:05) |
| 27:57 to 55:59 | first pass done: 29 people in the crowd close-ups, plus Ultra-Sonic's dancers and MC at 47:50 to 52:00 and 54:29 to 55:52 |
| 55:59 onward | second pass done: 24 people the camera stops on, in the crowd and beside it on the stage (for example the shirtless dancer at 1:37, the man in shirt and tie at 1:30:40); the MCs still use the general stage figures |

## Second pass on the camera, 55:59 onward

55:59 to 2:33:57 has been re-read at one frame a second (it was one frame every two seconds) and the shot list re-laid, so the whole night now rests on a second-by-second read. Shots are still snapped to a set of fixed spots (stage front, side of the stage, behind the performers, keyboards, banner, side wall, front rows, back of the room), with a slow drift inside each shot; the hand-held wobble and exact framing inside a shot are not copied. The opening of the sixth reel repeats about three minutes of the fifth, so those minutes use the same shots twice.

## Named moments from Mal

- 8:34 to 8:45: the Dutch raver and his THUNDERDOME / DUTCH / RAVER shirt
- 8:46: the giant Dr Pepper can on the edge of the DJ box
- 9:24: Hutcho behind Kev at the top of the DJ box steps
- 10:04 to 10:14: the record winds down and restarts
- 41:29 to 41:33: Max opens his Reebok jacket to show his Perth Wildcats jersey and the VIP pass on his lanyard

## MCs after 55:59

`mcTrace` in `dist/main.js` places the MCs in red and white for the 39 spans where the footage shows them (for example red alone at the side of the stage from 1:10:21 to 1:11:11, both together from 1:17:47 to 1:18:23, white facing the crowd from 2:26:42 to 2:28:23). Where each stands across the stage is an estimate from which way the camera points. Six clear shots have since been re-read at two frames a second (1:10:21, 1:17:47, 1:31:06, 1:32:00, 2:12:14, 2:27:14) and carry facing, arm-up and hands-on-hips cues plus the people beside them; elsewhere arm and body moves are not traced.

## Crowd close-ups re-read at two frames a second

- 9:07 to 9:21: a man drinking from a bottle, a dark haired woman in a black top with a white chest band (still, then hands up by her chest, then hand to her mouth), a red haired woman with her back to the camera, then four women dancing one after another.
- 10:45 to 11:33: the man in the white number 8 shirt (arm up at 10:45 and 11:29), a man in a white tee with a dark round logo, a woman in a blue crop top and white skirt (both arms up at 10:51), and the faces the camera stops on between them.
- 15:05 to 15:21, in the DJ box: a palm put up to the lens, a man with his hand on his chin, the man in the cap, beard and glasses picking up a microphone and talking into it (his top reads STINGIN THE TAIL), and a fair haired man gesturing at the camera.
- 12:00 to 12:15: a woman in a white singlet dancing with her back to the camera, two women talking face to face, the one in black then dancing at the lens, a man in glow glasses and a white smiley tee, a young man in a black top, a long haired dancer in a patterned shirt.
- 16:16 to 16:32: the smiley tee again, a woman in a blue sequin halter top joined by a friend, a man in a black shirt dancing hard side on with a woman in a black singlet behind him. 16:40 to 16:52: the long haired man laughing into the lens, then a blonde woman seen from behind.
- 21:10 to 21:16, at the foot of the DJ box: a hand holding something up to the lens (the packet itself is not modelled), a man in glasses, a long haired man in a green and white top and a dark haired woman.
- 37:12 to 37:23: faces in the crowd one after another, a woman in profile with her hand at her mouth, a man with bleached white hair.
- 40:19 to 40:30: a woman in a white lace top with both arms up, then a curly haired woman in a striped black top lifting a hand.
- 43:58 to 44:20 and 44:46 to 45:10: people seen from behind against the stage, with their arm lifts and the faces that turn to the lens.
- 46:12 to 46:30: a run of dancers ending with a woman whose black tee reads funky.
- After 55:59: 1:03:11 (a man in a white tee seen from behind, hand to his ear), 1:03:49 (a shaved head talking to a friend), 1:45:35 (a man shading his eyes and pointing at the lens), 2:24:38 (hands held to the mouth, then a man cheering with both arms up for seven seconds), 2:26:02 (an arm straight up, then clapping overhead), 2:30:05 (a wide eyed woman at the lens).

Each figure has timed arm cues (`cues` on a `castAt` figure): one arm up, both up, hands on hips, hand to mouth, palm to the lens, microphone, arms down, hands by the chest, both hands to the mouth, clapping overhead. Bare chests, cigarettes and hair tied up are not modelled.

## Named by Mal, 24 December 2026

- 1:10:21: the man in the red shirt with short fair hair is MC Preecha.
- 2:27:14: the man in white and blue jeans dancing at the front of the stage is Mal. `malTrace` in `dist/main.js` moves Mal's own figure there for 2:26:42 to 2:28:23, in the pale see-through grey jumper over a white t-shirt that Mal wore all night (it reads white on the footage), with the hands on hips and arm up cues already read from the shot.
- The man beside Mal is DJ Rousa, in a black Mossimo t-shirt with yellow lettering on the back: SIGHT / FOR / SORE / EYES, the type slightly blurred as if seen through sore eyes. The lettering is drawn soft on purpose.
- Mal's outfit, in Mal's words: a Klue light grey woollen see-through jumper over a white JAG t-shirt, baggy Klue light denim jeans, blue Converse skate star shoes, a gold ring earring in the left ear.
