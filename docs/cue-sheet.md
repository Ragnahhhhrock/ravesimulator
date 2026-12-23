# Entropy III cue sheet

Times are camera-tape time (minutes:seconds into each tape), not Perth clock time. The camera stopped between shots, so tape time is not elapsed time. "Checked" means a frame was pulled from `dist/camera/` and looked at. Audio around these cuts has not been listened to.

| Tape | Time | What the frame shows | Confidence | In the scene |
| --- | --- | --- | --- | --- |
| 1 | 01:04 | Man in a dark shirt with UV-bright sleeve trim beside dark rack gear | Checked, high | Chapter "Stage equipment", technician view |
| 1 | 01:07 | Silver-edged racks with rows of indicator lights | Checked, high | Technician desk and racks |
| 1 | 01:10 | Two men talking over a small mixer, one bald, one in a dark shirt | Checked, high. Speaker not identified | Technician figure only |
| 1 | 05:11 | Massage: hands working on a bare back on a white table | Checked, high | Chapter "Massage table" |
| 1 | 05:13 | Person in a pale patterned short-sleeve shirt leaning over a seated person | Checked. Shirt looks pale here, not dark | Chapter "Temporary tattoos" |
| 2 | 02:27 | Man in a white shirt at the decks, seen from behind in the DJ box | Checked. Identified by Mal as DJ Paul Holden | DJ figure wears a white shirt during Paul Holden's set |
| 2 | 13:44 | Pale housing with two dark apertures on a silver-edged flight case, beam leaving to the left | Checked, high | Striped scanner housing at stage right |
| 2 | 17:10 | Estimated start of the UltraSonic live PA | Estimate | Lineup cue |
| 2 | 21:36 | UltraSonic dancers, blue wash, vertical light tubes on stage | Checked, high | Chapter "UltraSonic · dancers" |
| 2 | 24:00 | Green wash over the dancers | Checked, high | Chapter "From the brick wall" |
| 3 | 15:14 | Pale pad sampler with a display and a four-by-four pad grid | Checked, high | Sampler beside the keyboard |
| 3 | 15:30 | Keyboard, keys glowing pink under UV | Checked, high | Stage keyboard |
| 4 | 06:36–06:50 | People dancing on stage seen from behind, facing the crowd. Red shirt at far left | Checked. Grey shirt not confirmed in these frames | Chapter "On stage · grey shirt" |
| 4 | 19:54–20:02 | Scanner fans from stage right: white-gold, then pink and violet, with near-dark frames between | Checked, high | Chapter "Scanner fans", sampled colour sequence and blackouts |

## Not found or not verified

- No published tracklist exists. Track starts in `dist/tracklist.js` are estimates from audio analysis.
- The technician conversation speaker, Rob Fender's appearance and the grey-shirt dancer at tape 4 06:40 need a firsthand check.
- The direct Vimeo recording and the YouTube camera reference could not be opened from the build environment, so the camera-to-direct-audio drift has not been measured.

## Lights-on pass (tape 7, house lights)

| Tape time | Seen | In the scene |
| --- | --- | --- |
| 02:30 to 03:10 | Rows of ceiling downlights, red upper walls, haze | Downlight grid lit with the house lights |
| 05:02, 06:34, 06:49 | Two open steel-frame dance boxes, one behind the other towards the rear bar, about chest high, dark square decks, bottles piled underneath | Two boxes with dancers; location confirmed by Mal from the frames, exact spot estimated |
| 06:20 to 06:40 | Parquet floor with a grey carpet border and a low dark red side wall | Already modelled |
| 06:40 to 07:00 | Black PA stacks and road cases by the stage | PA stacks modelled; road cases not yet |

Stage banner: tape 2 05:00 and tape 4 27:45 show a fluoro mandala cloth. No lettering is readable.

## Lights-on walk-through (tape 1, before doors)

| Tape time | Seen | In the scene |
| --- | --- | --- |
| 00:16 to 00:18 | DJ box from the floor: raised box, UV-painted cloth over the front, shelf with small pale boxes, wedge monitor, blacklight tube above, red wall behind | Cloth, shelf, monitor and tube added |
| 00:20 to 00:30 | Inside the DJ box: salmon-painted timber bench, turntable with a red spiral slipmat, amplifier set into the back panel, cream telephone, black clip lamps on the front ledge | Joinery recoloured; slipmat, amplifier, telephone and lamps added |
| 00:42 to 00:47 | White timber balustrade with a handrail and pale ledge, a second run above and behind, right after the DJ box shot | Runs along the edge of the left section, where carpet meets parquet, from the DJ box (location from Mal); length estimated |
| 01:36 | Left side: long dark ledge with the wall above lit in orange-red patches | Low wall with ledge and wall-wash patches |
| 01:32, 02:04 | Rear bar with a long white lit front | Already modelled |

Tape 7 06:48 to 06:58 shows the same left side with the lights on: grey carpet, then a low dark red wall about waist high with a dark ledge, then the red wall washed in bright patches under a dark bulkhead. The row of white lit panels at the back of the room in the same pan (06:40) is the backlit fridges behind the bar (Mal).

UltraSonic start: Mal places the start of UltraSonic's part at 32:30 overall, tape 2 04:32, where the camera moves from the floor to the stage. The lineup, playlist and the opening screen's UltraSonic button all use that point.

UltraSonic end: Mal places the end of UltraSonic's set at 1:01:56 overall, tape 3 05:56, a cut from the applauding crowd to a new shot of the stage. Greg Packer's set is taken to start there; the DJ box is first seen at tape 3 07:06.

UltraSonic entrance: Mal says that at 32:40 overall (tape 2 04:42) Mallorca Lee, the other male member and the two dancers emerge onto the stage while Kev introduces them, and that nobody from the group is on stage before that. Tape 2 04:41 to 04:43 shows people filing past the banner at the rear of the stage towards the equipment. The simulator has Kev alone on the stage mic from 32:30, the group walking on from the rear corner at 32:40, and Kev leaving at 32:58. The entry side and Kev's exit time are estimates.

## Stage wash and crowd layering (tape 3, 01:47 to 03:00)

Filmed from the back of the room, panning left and right across the whole crowd. The stage end swells between near darkness and a flood of bright blue-white haze. Against the flood the crowd reads as dark shapes with raised arms, with only the front rows and people under a moving beam lit. A dancer on a raised platform stands out above the crowd, right of centre. The model follows this: crowd brightness depends on distance from the stage and on the beam pools, and the Back of room view pans slowly until the visitor looks around. Swell timing is not synchronised to the tape.

## Camera movement

No viewpoint is static. The opening view is the fly-through, which takes three flight patterns in turn: a race track circuit over the crowd, a figure 8 across the dance floor, and a run from the stage to the back of the room and back. The other viewpoints pan, sway and ease in and out, and the front row, DJ box and back of room views punch in and out with a fast zoom. Movement stops when the visitor looks around or walks, and is left out under reduced motion. These are presentation choices, not a record of where the camera was.

## Venue layout from Mal's description (23 Dec 2026)

Mal described the layout from memory and corrected three sketches; the model follows the last one, with the footage where it shows something.

- The entrance was on the left hand side of the venue and did not open onto the dance floor. The ticket box was to the left as you came in. From there an angled passage led out to the main room, where you came out facing the bar. Tape 1 02:10 to 02:30 shows the red lobby, timber doors, the lit ticket window, a bench, a plant and white-framed glass cabinets (ballroom dancing gear, per Mal).
- The bar ran along the back of the room and its left end angled down towards the south.
- At the rear left was a larger, darkened room holding the tattooist and the masseuse (tape 1 05:09 to 05:22). It had no door: it was mostly open to the main room and walled only on its outside faces, with a flanged corner that shows on the outside of the building.
- The passage to the toilets was at the lower right, past the bar. The fire exit was at the top right.
- A low wall with a metal tube railing divided the dance floor from the carpeted section on the left. It ran along almost all of that side and opened at the rear (tape 1 00:31). The DJ box was raised.
- The dressing room model is removed. The passage to it was at the rear of the DJ box (tape 1 00:07 to 00:08, orange walls).
- Tape 1 00:42 to 00:47 is the venue's own CD collection in a cabinet at the rear of the DJ box, not a balustrade as first read. It was not used on the night.
- A blue-purple neon bar hung at the rear of the DJ box (00:16). A scan light sat on top of the speaker stack on each side of the stage (00:41).
- Tape 1 01:00 to 01:20 is UltraSonic's sound test before doors, with Mallorca Lee testing the microphone; the group is shown on stage for those 20 seconds. At 01:20 Mal is outside the fire exit doors on the far right of the venue, beside the event's yellow generator, and at 01:26 looks in at the side of the stage (Mal). Doors and generator are modelled on the right wall beside the stage; the exact spot is an estimate.
- Tape 1 01:53: Mallorca Lee sprays the car park concrete at the rear of the venue in fluoro green, on three lines: a smiley face and ML (Mallorca Lee), US/OZ (Ultra-Sonic, Australian tour), 97 (Mal). It was about halfway along the edge of the car park beside the building (Mal). The car park is modelled on the fire exit side, which is an estimate.
- The cloth over the front of the DJ box is hand painted, pale blue with a red spiral and red flames (tape 1 04:02, tape 4 03:48).
- Hand painted banners hung on the left wall, each above a wall light (00:47 to 00:50, filmed from the left rear). Three are painted from those frames; the artwork is a best reading of blurred footage.

Estimates, not confirmed: every size, the angle and length of the passage and where it comes through the left wall, the room's exact outline, where the tattooist and masseuse sat inside it, and how far the low wall stood from the left wall.

Tape 1 02:11 to 02:17 (Mal, 23 Dec 2026): Daz Willott, the promoter, stands at the end of the dance floor by the bar with a drink, in a dark football shirt with a pale chest band. Turning right from there shows the rear left room, with fold out tables (orange tops) at the front and the massage table at the rear. 02:14 looks down the angled passage: salmon red walls, pale floor, the open entrance doors at the far end and the ticket counter out of view on the right. 02:17 shows the display cabinets set into the walls with glass sliding doors and a plant in a cylindrical stainless steel pot. Where the tables and the massage table sit inside the room is an estimate.

Tape 1 02:20 to 02:22 (Mal): from the end of the passage the ticket office window is straight ahead and the main entrance doors are on the left; a table stands by the window for searching bags, and the plant is at the bottom right. A pale statue of a standing woman in the Greek style stands against the red wall to the right of the ticket window. Mal thinks it may be Aphrodite; not confirmed. Its exact spot is an estimate. 02:23 to 02:24 (Mal): the door into the ticket office is beside the window, and prints or paintings hang on the wall by the statue. 02:29 (Mal): from the centre of the entrance looking out there is a white plastic chain used as a rope barrier and a white van parked outside; where each stood is an estimate. Mal: neon tubes ran under the lip of the bar counter, lighting its front; warm white is taken from tape 1 02:11. 02:30 (Mal): the first arrivals start to file in through the main entrance, so the room holds only crew and staff before then; the man in a leather jacket at 02:35 is security. 02:57 (Mal): a second bouncer in a leather jacket stands outside the entrance. The lobby is widened so the ticket window, ticket office door, statue and prints are spaced as on the tape at 02:20 to 02:24.

Start of tape 1 as timed by Mal (23 Dec 2026): 0:00 to 1:48 pre-event and sound check; 1:49 to 2:03 Mallorca Lee paints the Ultra-Sonic tag; the event starts at 2:06; first arrivals at 2:30; the first set starts at 3:27 (Mal guesses Mr.T, who is first in DJ Hutcho's running order). 01:37 looks from the left of the stage down the east side of the room, with the toilets doorway glowing red to the left of the bar.

Tape 1 03:27 to 04:02 (Mal): 03:27 is filmed from the centre rear of the DJ box, panning left to the stage and back. 03:49 shows the lighting and staging control desk with CRT monitors on the east side, to the right of the stage. 04:02 is from the floor on the west side facing the DJ box: Mr.T in a pale long sleeved top and cap, the painted cloth draped on the front of the box and two violet neon tubes across the back.

Mal (23 Dec 2026): the corner of the DJ box was angled, and there was a gap about 1.5 to 2 m wide between the edge of the DJ box and the speaker stack at the start of the stage that you could walk through. Modelled by stopping the stage short on that side and moving that speaker stack in; the gap leads round the back of the DJ box to the dressing room passage. The angled corner is cut at 45 degrees and is the front corner at the stage end of the painted cloth (tape 1 04:06). The neon tubes are fixed to the wall at the rear of the box behind the DJ (04:01), with the CD cabinet above them. The stage being shorter on that side only is an estimate. The lighting desk is placed from 03:49 and 03:51: lamp and blue CRT at one end, a second CRT at the other, console between, operator facing the dance floor.

Tape 1 04:20 to 05:29 (Mal, 23 Dec 2026): the bar's corner is set at 45 degrees, roughly at the centre of the bar, which runs along a good part of the rear of the venue and on into the small room; 04:22 is shot from that corner towards the dance floor and stage; 05:25 to 05:29 shows the whole length. Red lit coolers stand on the counter and a till sits at the far end. 05:02 shows a giant octopus mannequin on scaffolding; Mal thinks it stood at the rear right of the building, or possibly in a corner of the small room, and is not sure. The tape shows the stage lights far beyond it, so it is placed at the rear right of the hall as a guess. 05:10 a woman receiving a massage; 05:13 an exit from the small room to an outdoor area (wall not known, placed in the outer wall as a guess); 05:14 a man receiving a temporary tattoo. 05:33: the outdoor section and chillout area, against the exterior of the small room, bounded by white lattice work. 05:49: DJ Kev and Daz Willott in the DJ box. 06:00: DJ Hutcho in the DJ box mixing (seen from 05:53), and Mr.T was still playing at 05:49 (Mal), so Hutcho's set is taken to start at 05:53. Mal: the desk's CRTs sit at 45 degrees, turned in towards the operator seated at the centre of the desk. Mal: at 01:08 the amps and amplifier racks stand to the right of the stage in the north east corner of the building (two stacked road cases added against the rear wall; exact spot estimated). Mal: at 01:16 the stage banner is fixed to the ceiling and falls back to the wall, hanging at an angle (the amount of lean is estimated). DJ box desk rebuilt from tape 1 00:20 to 00:30 with Mal's corrections: three Technics SL-1200s in all. Two stand side by side at the right edge of the desk with the black mixer to their left. The sole deck seen at 00:21 is on the left hand side of the box, on a run of desk that faces the stage, and the PA controller box with its microphone sits flat on the desk at the corner where the two runs meet. One monitor speaker sits in a corner on the desk and a second is angled up on the floor of the box (their corners are estimates). Mal: the octopus's tentacles were longer and thicker; they now hang from the top of the scaffold to the floor, each about as thick as a thigh. Mal: the bar wrapped around two walls at right angles and was shorter than first built; it is now a run of about 9 m along the rear wall, a short 45 degree corner and a run of about 3 m at right angles (lengths estimated). Mal, 04:03: the neon tube is directly above the CD storage on the rear wall of the DJ box (the tape shows two tubes end to end). Mal, 04:42: DJ Hutcho is behind the decks in the DJ box; he is shown there from 04:34 to 04:48 while Mr.T's set label stays. Mal: the PA control and microphone were beige; the octopus had a lighter underside. Correction (Mal): it was DJ Hutcho, not Mr.T, playing at 05:49; Hutcho is behind the decks at 04:42 and is first seen at 04:34, so his set is started there (the changeover is not on the tape). Mal: the bar run facing the stage is right; the second run is about the same length at a right angle, the small room juts off it, and double doors to the outdoor chillout area face the bar from the opposite side of the room (west wall; sizes estimated). Octopus remodelled from tape 1 04:52 to 05:07 (Mal): mantle tipped back under the ceiling, large eyes with a pale horseshoe on a dark blue disc, thick flattened tentacles arching over the scaffold tubes and hanging to the floor with a paler underside and whitish frilled edge, on a taller tube tower with a ladder frame. The stage lights seen far beyond it at 04:55 to 04:57 fit a spot at the rear of the hall. Octopus tentacle placement (Mal): the two front tentacles are longer, jut out over the dance floor and hang by their ends from the ceiling on wire (04:56); three at the rear dangle to the floor; one on its right is propped up by scaffolding (05:06, taken as the right as seen from the dance floor); the last two are guesses. Colour taken from the well lit frames at 04:51 to 04:52. Small room (Mal, 05:09 to 05:23, shot from the top right of the room facing the courtyard doors): the tattoo artist sits with his back to the angled wall, so the tattoo setup is in the flanged corner; the massage table stands out in the room (spot estimated). Bar from the small room (Mal, 05:24 to 05:30): grey cash register near the end of the second run, a rack of glassware against the wall and a woman leaning on the wall behind the register. DJ box rear wall (Mal): the neon tubes and the CD cabinet beneath them sit further left seen from the dance floor, centred behind the DJ as at 04:02.
