"""Turn 2D joints (COCO 17, from track.py) into figure poses for dist/main.js.

usage: lift.py out.json fps back|front left|right tracks.pkl [more tracks of the same frames...]

back or front is the side of the person the camera sees and left or right is the way they face in the
picture. Both are read by eye once per shot, because the tracker mixes them up in dim light.

Depth is not measured: each limb has a known length, so what is missing from its length in the
picture is its depth, taken as forwards from the chest. Output joints are metres in the figure's
own frame (x to its right, y up, z backwards), with `yaw`, its turn from the camera's direction.
"""
import json, pickle, sys
import numpy as np

UPPER, FORE, THIGH, CALF, TORSO, SHOULDERS = .27, .25, .37, .33, .56, .40
out, fps, view, way, sources = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5:]
SWAP = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13, 16, 15]


def load(path):
    """Joints per frame as fractions of picture height, and the picture's own confidence."""
    frames = pickle.load(open(path, 'rb'))
    rows = np.full((len(frames), 17, 3), np.nan)
    for i, f in enumerate(frames):
        if f['k'] is None:
            continue
        rows[i] = f['k'] / [f['h'], f['h'], 1]
        if (rows[i, 6, 0] > rows[i, 5, 0]) != (view == 'back'):
            rows[i] = rows[i, SWAP]
    return rows


tracks = [load(s) for s in sources]
n = min(len(t) for t in tracks)
stack = np.stack([t[:n] for t in tracks])
conf = np.nan_to_num(stack[..., 2])
conf[conf < .35] = 0


def smooth(values, weight, sigma=1.6):
    """Gaussian average that leans on confident frames and bridges the missing ones."""
    t = np.arange(len(values))
    g = np.exp(-.5 * ((t[:, None] - t[None]) / sigma) ** 2) + 1e-6 * np.exp(-np.abs(t[:, None] - t[None]) / 8)
    w = g * weight[None]
    return (w @ np.nan_to_num(values)) / np.maximum(w.sum(1), 1e-12)


w = conf ** 2
xy = np.zeros((n, 17, 2))
for k in range(17):
    weight = w[:, :, k].sum(0)
    mean = (np.nan_to_num(stack[:, :, k, :2]) * w[:, :, k, None]).sum(0) / np.maximum(weight, 1e-9)[:, None]
    for a in range(2):
        xy[:, k, a] = smooth(mean[:, a], weight)
seen = w.sum(0)
sh, hip = xy[:, [5, 6]].mean(1), xy[:, [11, 12]].mean(1)
scale = smooth(np.linalg.norm(sh - hip, axis=1), np.ones(n), 8) / TORSO  # picture heights per metre
px = lambda a, b: (xy[:, b] - xy[:, a]) / scale[:, None] * [1, -1]

# From behind, 0 is facing straight away from the camera and turning to the right of the picture is negative.
turn = np.arccos(np.clip(smooth(np.abs(px(5, 6)[:, 0]), np.minimum(seen[:, 5], seen[:, 6]) + 1e-6, 4) / SHOULDERS, 0, 1))
side = 1 if way == 'right' else -1
yaw = -side * turn if view == 'back' else np.pi + side * turn
c, s = np.cos(yaw), np.sin(yaw)


def bone(a, b, length, deep=1):
    """Unit direction in the figure's frame. Image x = x cos + z sin; depth away = x sin - z cos (yaw to the left)."""
    d = px(a, b)
    r = np.linalg.norm(d, axis=1)
    d = d / np.maximum(1, r / length)[:, None]
    depth = np.sqrt(np.maximum(0, length ** 2 - (d ** 2).sum(1))) * deep
    best = None
    for sign in (1, -1):
        z_cam = -sign * depth  # figure axes put away from the camera at -z
        x = d[:, 0] * c - z_cam * s
        z = d[:, 0] * s + z_cam * c
        v = np.stack([x, d[:, 1], z], 1)
        best = v if best is None else np.where((v[:, 2] < best[:, 2])[:, None], v, best)
    for a in range(3):
        best[:, a] = smooth(best[:, a], np.ones(n), 1.2)
    return best / np.linalg.norm(best, axis=1)[:, None]


bones = dict(ua=((5, 7), (6, 8), UPPER, 1), fa=((7, 9), (8, 10), FORE, 1), th=((11, 13), (12, 14), THIGH, .4))
result = {k: np.stack([bone(*l, m, deep), bone(*r, m, deep)], 1) for k, (l, r, m, deep) in bones.items()}
lean = smooth((sh - hip)[:, 0] / np.maximum(scale, 1e-6), np.ones(n), 2)
move = smooth(hip[:, 0] / scale, np.ones(n), 3)
data = dict(fps=fps, found=round(float((w.sum(0).max(1) > 0).mean()), 3),
            frames=[dict(yaw=round(float(yaw[i]), 3), lean=round(float(lean[i]), 3), x=round(float(move[i]), 3),
                         **{k: v[i].round(3).tolist() for k, v in result.items()}) for i in range(n)])
json.dump(data, open(out, 'w'), separators=(',', ':'))
print(out, n, 'frames', 'joints found in %.0f%%' % (100 * data['found']), 'yaw', yaw[::20].round(2))
