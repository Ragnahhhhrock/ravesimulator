"""Find everyone's joints in the whole night's footage, 7.5 times a second.

usage: scan.py out-folder [tape-part ...]   (run from the repo folder, for example scan.py scan t1-00 t1-01)

Writes one file per two minute recording and skips the ones already done, so it can be stopped and started.
About 90 seconds a recording on four processor cores. Needs: pip install ultralytics openvino, and
yolo11x-pose.pt exported with YOLO('yolo11x-pose.pt').export(format='openvino', imgsz=640), in MOCAP_MODELS.
"""
import glob, os, pickle, sys, time
import cv2
import numpy as np
from ultralytics import YOLO

out, only = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True)
model = YOLO(os.path.join(os.environ.get('MOCAP_MODELS', '.'), 'yolo11x-pose_openvino_model'), task='pose')
for path in sorted(glob.glob('dist/camera/t*.mp4')):
    name = os.path.basename(path)[:-4]
    done = os.path.join(out, name + '.pkl')
    if os.path.exists(done) or only and name not in only:
        continue
    began, cap, rows, i = time.time(), cv2.VideoCapture(path), [], 0
    fps = cap.get(cv2.CAP_PROP_FPS)
    step = round(fps / 7.5)
    while True:
        ok, image = cap.read()
        if not ok:
            break
        if i % step == 0:
            r = model(image, imgsz=640, conf=.15, classes=[0], verbose=False)[0]
            small = cv2.resize(image, (32, 24), interpolation=cv2.INTER_AREA)
            rows.append(dict(t=i / fps, box=r.boxes.xyxy.numpy().astype('f4'), conf=r.boxes.conf.numpy().astype('f4'),
                             joints=r.keypoints.data.numpy().astype('f4') if len(r.boxes) else np.zeros((0, 17, 3), 'f4'), small=small))
        i += 1
    with open(done + '.part', 'wb') as f:
        pickle.dump(rows, f)
    os.replace(done + '.part', done)
    print(name, len(rows), 'frames', sum(len(r['box']) for r in rows), 'people', '%.0f s' % (time.time() - began), flush=True)
