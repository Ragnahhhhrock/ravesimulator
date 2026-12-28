"""Outline one person through a shot and find everyone's joints in every frame.

usage: track.py shot-name out-folder   (run from the repo folder; shots are listed in shots.json)

A shot's `box` marks the person in its first frame, as fractions of the picture. The outline tool (SAM 2) follows
them from there, and the joint finder (YOLO pose) runs on every frame. lift.py keeps the joints that fit the outline.

Needs: pip install ultralytics, and sam2.1_s.pt and yolo11x-pose.pt from
github.com/ultralytics/assets/releases (v8.3.0) in the folder named by MOCAP_MODELS.
"""
import json, os, pickle, subprocess, sys, tempfile
import cv2
import numpy as np
from ultralytics import YOLO
from ultralytics.models.sam import SAM2VideoPredictor

name, folder = sys.argv[1:]
shot = next(s for s in json.load(open('tools/mocap/shots.json')) if s['name'] == name)
start, seconds, out = shot['at'], shot['seconds'], os.path.join(folder, name + '.pkl')
starts = [0]
for c in json.load(open('dist/archive/clips.json'))[:6]:
    starts.append(starts[-1] + c['fullDuration'])
tape = max(i for i, s in enumerate(starts) if s <= start)
at = start - starts[tape]
models = os.environ.get('MOCAP_MODELS', '.')
with tempfile.TemporaryDirectory() as tmp:
    clip = os.path.join(tmp, 'clip.mp4')
    first, last = int(at // 120), int((at + seconds) // 120)  # the footage is kept in two minute files
    with open(os.path.join(tmp, 'parts.txt'), 'w') as f:
        for part in range(first, last + 1):
            f.write("file '%s'\n" % os.path.abspath('dist/camera/t%d-%02d.mp4' % (tape + 1, part)))
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f.name, '-ss', str(at - first * 120), '-t', str(seconds),
                    '-an', '-vf', 'fps=15', '-crf', '8', clip], check=True)
    cap = cv2.VideoCapture(clip)
    frames = []
    while (got := cap.read())[0]:
        frames.append(got[1])
    h, w = frames[0].shape[:2]
    corners = [v * s for v, s in zip(shot['box'], (w, h, w, h))]
    sam = SAM2VideoPredictor(overrides=dict(task='segment', mode='predict', imgsz=512, conf=.25, save=False, verbose=False,
                                            model=os.path.join(models, 'sam2.1_s.pt')))
    masks = [r.masks.data[0].numpy().astype(np.uint8) if r.masks is not None and len(r.masks) else np.zeros((h, w), np.uint8)
             for r in sam(source=clip, bboxes=[corners], stream=True)]

pose = YOLO(os.path.join(models, 'yolo11x-pose.pt'))
rows = []
for image, mask in zip(frames, masks):
    r = pose(image, imgsz=640, conf=.1, classes=[0], verbose=False)[0]
    rows.append(dict(h=h, shape=mask.shape, mask=np.packbits(mask), people=r.keypoints.data.numpy() if len(r.boxes) else []))
pickle.dump(rows, open(out, 'wb'))
print(name, len(rows), 'frames, outlined in', sum(bool(m.any()) for m in masks), ', someone\'s joints in', sum(len(r['people']) > 0 for r in rows), flush=True)
