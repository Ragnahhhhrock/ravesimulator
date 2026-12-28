"""Turn the joints found by track.py into poses for the 3D figures: writes dist/moves.json.

usage: lift.py folder-of-tracks   (run from the repo folder)

Depth is not measured. Each limb has a known length, so whatever is missing from it in the picture is its
depth, taken as forwards from the chest. In shots.json, `view` is the side of the person the camera sees and
`way` is where they face in the picture. Both are read by eye, because the tracker mixes them up in dim light.

Each frame is 21 whole numbers, in hundredths: turn from the shot's average (radians), sideways and forward
lean (metres at the shoulder), then unit directions of the left and right upper arm, forearm and thigh, in the
figure's own axes (x to its right, y up, z backwards). `turned` is the shot's average turn away from the camera's direction.
"""
import json, os, pickle, sys
import numpy as np

UPPER, FORE, THIGH, TORSO, SHOULDERS = .27, .25, .37, .53, .40
SWAP = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13, 16, 15]
FPS, EVERY = 15, 2


def smooth(values, weight, sigma):
    """Gaussian average that leans on confident frames and bridges the missing ones."""
    t = np.arange(len(values))
    gap = np.abs(t[:, None] - t[None])
    w = (np.exp(-.5 * (gap / sigma) ** 2) + 1e-6 * np.exp(-gap / 8)) * weight[None]
    return w @ np.nan_to_num(values) / np.maximum(w.sum(1), 1e-12)


def fitting(row):
    """The joints that sit best inside the outline, with any that fall outside it marked unseen."""
    h, w = row['shape']
    mask = np.unpackbits(row['mask'])[:h * w].reshape(h, w)
    ys = np.where(mask.any(1))[0]
    if len(ys) < 10:
        return None
    pad = h // 48
    near = np.zeros((h + 2 * pad, w + 2 * pad), bool)
    for dy in range(0, 2 * pad + 1, 2):
        for dx in range(0, 2 * pad + 1, 2):
            near[dy:dy + h, dx:dx + w] |= mask > 0
    best, score = None, .5
    for k in row['people']:
        sure = k[:, 2] > .35
        x, y = np.clip(k[:, 0].astype(int), 0, w - 1), np.clip(k[:, 1].astype(int), 0, h - 1)
        inside = near[y + pad, x + pad]
        if sure.sum() < 5:
            continue
        fit = inside[sure].mean() - max(0, abs(k[[5, 6], 1].mean() - ys[0] - .25 * (ys[-1] - ys[0])) / (ys[-1] - ys[0]) - .15)
        if fit > score:
            best, score = np.c_[k[:, :2], k[:, 2] * inside], fit
    return best


def lift(rows, view, way, mic=None):
    k = np.zeros((len(rows), 17, 3))
    for i, r in enumerate(rows):
        joints = fitting(r)
        if joints is None:
            continue
        k[i] = joints / [r['h'], r['h'], 1]
    table, found, close, turned, _ = poses(k, view, way, mic)
    return table[::EVERY], found, close, turned


def poses(k, view, way, mic=None, fps=FPS):
    """The poses for joints in picture heights, one row a frame, with no confidence where someone was not seen."""
    n, rate = len(k), fps / FPS
    k = np.where(((k[:, 6, 0] > k[:, 5, 0]) != (view == 'back'))[:, None, None], k[:, SWAP], k)
    seen = np.where(k[:, :, 2] < .35, 0, k[:, :, 2]) ** 2
    xy = np.stack([np.stack([smooth(k[:, j, a], seen[:, j], 1.4 * rate) for a in (0, 1)], 1) for j in range(17)], 1)
    ones = np.ones(n)
    sh, hip = xy[:, [5, 6]].mean(1), xy[:, [11, 12]].mean(1)
    hips = np.minimum(seen[:, 11], seen[:, 12])
    # A close-up can leave the hips out of the picture. Then the widest the shoulders get sets the size instead.
    close = (hips > .2).mean() < .4
    width = np.abs(xy[:, 6, 0] - xy[:, 5, 0])
    if close:
        scale = np.full(n, np.percentile(width, 85) / SHOULDERS)
    else:
        scale = smooth(np.linalg.norm(sh - hip, axis=1), hips + 1e-6, 8 * rate) / TORSO
    px = lambda a, b: (xy[:, b] - xy[:, a]) / scale[:, None] * [1, -1]
    # From behind, 0 is facing straight away from the camera, and turning to the right of the picture is negative.
    turn = np.arccos(np.clip(smooth(width / scale, np.minimum(seen[:, 5], seen[:, 6]) + 1e-6, 4 * rate) / SHOULDERS, 0, 1))
    side = 1 if way == 'right' else -1
    yaw = smooth(-side * turn if view == 'back' else np.pi + side * turn, ones, 3 * rate)
    c, s = np.cos(yaw), np.sin(yaw)

    def bone(a, b, length, deep):
        d = px(a, b)
        d = d / np.maximum(1, np.linalg.norm(d, axis=1) / length)[:, None]
        away = np.sqrt(np.maximum(0, length ** 2 - (d ** 2).sum(1))) * deep
        both = [np.stack([d[:, 0] * c - z * s, d[:, 1], d[:, 0] * s + z * c], 1) for z in (away, -away)]
        v = np.where((both[0][:, 2] < both[1][:, 2])[:, None], both[0], both[1])
        v = np.stack([smooth(v[:, q], ones, 1 * rate) for q in range(3)], 1)
        return v / np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]

    parts = [bone(a, b, m, deep) for a, b, m, deep in ((5, 7, UPPER, 1), (6, 8, UPPER, 1), (7, 9, FORE, 1), (8, 10, FORE, 1),
                                                       (11, 13, THIGH, .4), (12, 14, THIGH, .4))]
    # An arm the picture does not show for a while hangs at the figure's side, or holds the microphone to the mouth.
    rests = [(-.14, -.98, .05), (.14, -.98, .05), (-.02, -.95, -.3), (.02, -.95, -.3)]
    if mic is not None:
        out = 1 if mic else -1
        rests[mic], rests[mic + 2] = (.25 * out, -.82, -.5), (-.53 * out, .78, -.33)
    t = np.arange(n)
    near = np.exp(-.5 * ((t[:, None] - t[None]) / 3 / rate) ** 2)
    shown = lambda j: np.clip((near @ seen[:, j] / near.sum(1) - .05) / .25, 0, 1)[:, None]
    for q, (joint, rest) in enumerate(zip((7, 8, 9, 10), rests)):
        w = shown(joint) if q < 2 else np.minimum(shown(joint), shown(joint - 2))
        v = parts[q] * w + np.array(rest) * (1 - w)
        parts[q] = v / np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]
    legs = np.minimum(seen[:, 13], seen[:, 14])
    if close or (legs > .2).mean() < .4:
        parts[4:] = [np.tile([x, -.99, -.05], (n, 1)) for x in (-.08, .08)]
    lean = np.zeros(n) if close else np.clip(smooth((sh - hip)[:, 0] / scale, hips + 1e-6, 2 * rate), -.3, .3)
    table = np.column_stack([yaw - yaw.mean(), lean * c, lean * s, *parts])
    found = float((seen[:, 5:11].max(1) > 0).mean())
    return (table * 100).round().astype(int).tolist(), found, close, round(float(yaw.mean()), 2), float(np.median(scale))


if __name__ == '__main__':
    out = []
    for shot in json.load(open('tools/mocap/shots.json')):
        if not os.path.exists(f"{sys.argv[1]}/{shot['name']}.pkl"):
            print(shot['name'], 'is not tracked yet')
            continue
        frames, found, close, turned = lift(pickle.load(open(f"{sys.argv[1]}/{shot['name']}.pkl", 'rb')), shot['view'], shot['way'], shot.get('mic'))
        print(shot['name'], len(frames), 'poses, joints in %.0f%% of frames' % (100 * found), '(close-up)' if close else '')
        out.append({k: shot[k] for k in ('host', 'cast', 'at', 'mic') if k in shot} | dict(turned=turned, fps=FPS / EVERY, frames=frames))
    json.dump(out, open('dist/moves.json', 'w'), separators=(',', ':'))
