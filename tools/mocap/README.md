# Motion capture from the footage

Feasibility trial, 2026-12-28. Nothing on the site uses this yet.

1. `track.py` follows one person from a box drawn in the first frame: SAM 2 for the outline, YOLO pose for the joints. Joints outside the outline are dropped.
2. `lift.py` turns those joints into limb directions and body turn for the 3D figure. Depth is worked out from limb lengths, not measured. Say whether the person is seen from the back or front and which way they face.

```
python tools/mocap/track.py dist/camera/t3-04.mp4 13.67 6 .39,.2,.7,.96 a.pkl
python tools/mocap/lift.py red.json 15 back right a.pkl
```

What the trial found, on the 256 x 192 site footage:

- Man in red on stage (1:04:13, 6 s): outlined in 90 of 90 frames, joints in 86. Without the outline check, a wider 12 s stretch gave a person in 89% of frames, with some wrong joints.
- Two people on stage (2:27:17, 6 s): both followed throughout.
- Crowd at 10:45: outlines are lost within a second, because of strobes, haze and people crossing. Joints are found in single frames (77%).
- Painting the background white did not help the joint finder: 14 of 15 frames against 15 of 15 (man in red), 13 of 15 against 15 of 15 (two on stage). Painting whatever stays still automatically did worse, because the moving lights stay and still people vanish.
- The 480 to 576 pixel excerpts in `dist/archive` gave fewer finds than the site footage on the same shot (64% against 89%).
- MediaPipe's 3D pose was unreliable on these shots.
