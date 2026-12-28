"""Outline one person through a shot and find their joints.

usage: track.py video start seconds x0,y0,x1,y1 out.pkl
The box marks the person in the first frame, as fractions of the picture. The outline tool (SAM 2) follows
them from there; the joint finder (YOLO pose) runs on every frame, and only joints that sit inside the
outline are kept, which throws out other people and bad guesses.

Needs: pip install ultralytics, and sam2.1_s.pt and yolo11x-pose.pt from
github.com/ultralytics/assets/releases (v8.3.0) in the folder named by MOCAP_MODELS.
"""
import os, pickle, subprocess, sys, tempfile
import cv2
import numpy as np
from ultralytics import YOLO
from ultralytics.models.sam import SAM2VideoPredictor

video, start, seconds, box, out = sys.argv[1:]
models = os.environ.get('MOCAP_MODELS', '.')
with tempfile.TemporaryDirectory() as tmp:
    clip = os.path.join(tmp, 'clip.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-ss', start, '-t', seconds, '-i', video, '-an', '-vf', 'fps=15', '-crf', '8', clip], check=True)
    cap = cv2.VideoCapture(clip)
    frames = []
    while (got := cap.read())[0]:
        frames.append(got[1])
    h, w = frames[0].shape[:2]
    corners = [float(v) * s for v, s in zip(box.split(','), (w, h, w, h))]
    sam = SAM2VideoPredictor(overrides=dict(task='segment', mode='predict', imgsz=512, conf=.25, save=False, verbose=False,
                                            model=os.path.join(models, 'sam2.1_s.pt')))
    masks = [r.masks.data[0].numpy().astype(np.uint8) if r.masks is not None and len(r.masks) else np.zeros((h, w), np.uint8)
             for r in sam(source=clip, bboxes=[corners], stream=True)]

pose = YOLO(os.path.join(models, 'yolo11x-pose.pt'))
rows = []
for image, mask in zip(frames, masks):
    near = cv2.dilate(mask, np.ones((h // 24 | 1, h // 24 | 1)))
    r = pose(image, imgsz=640, conf=.1, classes=[0], verbose=False)[0]
    best, score = None, .7
    for k in r.keypoints.data.numpy() if len(r.boxes) else []:
        sure = k[:, 2] > .35
        x, y = np.clip(k[:, 0].astype(int), 0, w - 1), np.clip(k[:, 1].astype(int), 0, h - 1)
        inside = near[y, x] > 0
        body = k[[5, 6, 11, 12], 1]
        if sure.sum() < 5 or not mask.any():
            continue
        ys = np.where(mask.any(1))[0]
        fit = inside[sure].mean() - abs(body[:2].mean() - ys[0] - .2 * (ys[-1] - ys[0])) / (ys[-1] - ys[0])
        if fit > score:
            best, score = np.c_[k[:, :2], k[:, 2] * inside], fit
    rows.append(dict(h=h, mask=np.packbits(mask), shape=mask.shape, k=best))
pickle.dump(rows, open(out, 'wb'))
print(out, len(rows), 'frames, outlined in', sum(m.any() for m in masks), ', joints in', sum(r['k'] is not None for r in rows))
