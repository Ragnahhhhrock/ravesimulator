"""Follow each person found by scan.py through each shot, and pick out the ones clear enough to copy.

usage: people.py scan-folder out-folder   (run from the repo folder; parts already done are skipped)

A person is clear when they are followed for at least a second and a half, large enough in the picture, with
shoulders and at least one arm seen, and when the camera's side of them (back or front) is not in doubt.
"""
import glob, json, os, pickle, sys
import cv2
import numpy as np

RATE = 7.5
starts = [0]
for c in json.load(open('dist/archive/clips.json'))[:6]:
    starts.append(starts[-1] + c['fullDuration'])


def torso(k):
    return k[[5, 6, 12, 11], :2]


def shade(image, k):
    """The colour of someone's chest, next to the colour of the whole picture, so that strobes matter less."""
    x, y = (k[[5, 6], :2].mean(0) * .6 + k[[11, 12], :2].mean(0) * .4).astype(int)
    q = int(max(3, np.linalg.norm(k[5, :2] - k[6, :2]) * .2))
    patch = image[max(0, y - q):max(0, y + q), max(0, x - q):max(0, x + q)]
    return None if patch.size < 27 else patch.reshape(-1, 3).mean(0) - image[::8, ::8].reshape(-1, 3).mean(0)


def carry(path, k):
    """Where the picture itself moves someone's chest, from one looked-at frame to the next: (x, y), or None if it is lost."""
    a, b, c, d = k[5, :2], k[6, :2], k[11, :2], k[12, :2]
    u, v = np.meshgrid(np.linspace(.1, .9, 5), np.linspace(.05, .8, 6))
    u, v = u.ravel()[:, None], v.ravel()[:, None]
    p = ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v).astype(np.float32)[:, None]
    q, good = p, np.ones(len(p), bool)
    for one, two in zip(path, path[1:]):
        q, ok, _ = cv2.calcOpticalFlowPyrLK(one, two, q, None, winSize=(17, 17), maxLevel=3)
        good &= ok.ravel() > 0
    back = q
    for one, two in zip(path[::-1], path[-2::-1]):
        back, ok, _ = cv2.calcOpticalFlowPyrLK(one, two, back, None, winSize=(17, 17), maxLevel=3)
        good &= ok.ravel() > 0
    good &= np.linalg.norm(back - p, axis=2).ravel() < 3
    return np.median((q - p)[good, 0], 0) if good.sum() >= 8 else None


def follow(rows, frames, every=2):
    """Join detections into tracks. The next detection must be where the picture carried the chest to, of about
    the same size and shape, and with the same colour of chest. Without all of that the track ends, so that it
    never passes on to someone who walks across. `frames` is every frame, and `rows` every second one."""
    live, done = [], []
    grey = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames]
    for i, r in enumerate(rows):
        n = len(r['box'])
        now = i * every
        chest = [shade(frames[now], k) for k in r['joints']]
        if i and np.abs(r['small'].astype(int) - rows[i - 1]['small']).mean() > 70:
            done, live = done + live, []
        pairs = []
        for a, t in enumerate(live):
            k = t['joints'][-1]
            then = t['frame'][-1] * every
            moved = carry(grey[then:now + 1], k)
            box = t['box'] + (0 if moved is None else np.tile(moved, 2))
            size = max(box[2] - box[0], (box[3] - box[1]) * .5)
            mid = k[[5, 6], :2].mean(0) + (0 if moved is None else moved)
            for b in range(n):
                q, j = r['box'][b], r['joints'][b]
                step = np.linalg.norm(j[[5, 6], :2].mean(0) - mid) / size
                grow = abs(np.log((q[3] - q[1]) / (box[3] - box[1]))) * .5 + abs(np.log((q[2] - q[0]) / (box[2] - box[0]))) * .3
                both = (k[:, 2] > .4) & (j[:, 2] > .4)
                shape = np.linalg.norm(k[both, :2] - j[both, :2] + (0 if moved is None else moved), axis=1).mean() / size if both.sum() > 3 else step
                same = 0 if chest[b] is None or t['chest'] is None else np.linalg.norm(chest[b] - t['chest']) / 60
                cost = step + grow + .5 * shape + .25 * same
                if step < (.16 if moved is None else .24) and cost < .65 and same < 1:
                    pairs.append((cost, a, b))
        used_a, used_b, ended = set(), set(), set()
        for cost, a, b in sorted(pairs):
            if a in used_a or b in used_b:
                continue
            used_a.add(a), used_b.add(b)
            # Two people about equally likely to be the one followed: stop rather than guess.
            if any(x == a and y != b and other < cost + .12 for other, x, y in pairs):
                ended.add(a), used_b.discard(b)
                continue
            t = live[a]
            t['frame'].append(i), t['joints'].append(r['joints'][b]), t['conf'].append(r['conf'][b])
            t['box'] = r['box'][b]
            t['chest'] = chest[b] if t['chest'] is None or chest[b] is None else .6 * t['chest'] + .4 * chest[b]
        keep = []
        for a, t in enumerate(live):
            (done if a in ended or i - t['frame'][-1] > 2 else keep).append(t)
        live = keep
        for b in range(n):
            if b not in used_b and r['conf'][b] > .35:
                live.append(dict(frame=[i], joints=[r['joints'][b]], conf=[r['conf'][b]], box=r['box'][b], chest=chest[b]))
    return done + live


def pick(rows, frames, first, last, every=2):
    """Follow the one person in a light top between two rows, whatever crosses in front of them."""
    out, now = [], None
    for i in range(max(0, first), min(len(rows), last)):
        r, best = rows[i], None
        for box, k, conf in zip(r['box'], r['joints'], r['conf']):
            c = shade(frames[i * every], k)
            tall, mid = np.linalg.norm(k[[5, 6], :2].mean(0) - k[[11, 12], :2].mean(0)), k[[5, 6], 0].mean()
            if c is None or c.mean() < 55 or tall < 35 or min(k[5, 2], k[6, 2]) < .35:
                continue
            far = abs(mid - now['mid']) / tall if now and i - now['frame'][-1] < 4 else 0
            if far < .9 and (best is None or tall - 40 * far > best[0]):
                best = (tall - 40 * far, k, conf, mid)
        if best is None:
            continue
        if now is None or i - now['frame'][-1] > 3:
            now = dict(frame=[], joints=[], conf=[])
            out.append(now)
        now['frame'].append(i), now['joints'].append(best[1]), now['conf'].append(best[2])
        now['mid'] = best[3]
    return out


def trim(t):
    """Drop the frames at either end that do not show both shoulders and an arm or a hip."""
    k = np.stack(t['joints'])[:, :, 2]
    fine = np.where((np.minimum(k[:, 5], k[:, 6]) > .4) & (k[:, [7, 8, 11, 12]].max(1) > .4))[0]
    if len(fine):
        for key in ('frame', 'joints', 'conf'):
            t[key] = t[key][fine[0]:fine[-1] + 1]
    return t


def judge(t, w, h):
    """The reasons a person is or is not clear."""
    k, f = np.stack(t['joints']), np.array(t['frame'])
    long = (f[-1] - f[0] + 1) / RATE
    if long < 1.5:
        return 'short'
    if len(f) < .7 * (f[-1] - f[0] + 1):
        return 'patchy'
    c = k[:, :, 2]
    shoulders = np.minimum(c[:, 5], c[:, 6])
    if np.median(shoulders) < .5:
        return 'shoulders'
    sh, hip = k[:, [5, 6], :2].mean(1), k[:, [11, 12], :2].mean(1)
    hips = np.minimum(c[:, 11], c[:, 12]) > .4
    width = np.abs(k[:, 6, 0] - k[:, 5, 0])
    tall = np.median(np.linalg.norm(sh - hip, axis=1)[hips]) / h if hips.mean() > .4 else 1.3 * np.percentile(width, 85) / h
    if tall < .16:
        return 'small'
    if max((c[:, 7] > .5).mean(), (c[:, 8] > .5).mean()) < .5:
        return 'arms'
    side = np.sign(k[:, 6, 0] - k[:, 5, 0]) * np.minimum(1, width / h / tall * 2.5) * shoulders
    side = side.sum() / shoulders.sum()
    face = np.median(c[:, 0])
    if side > .15 and face < .75:
        t['view'] = 'back'
    elif side < -.15 and face > .4:
        t['view'] = 'front'
    else:
        return 'side unclear'
    look = (k[:, 0, 0] - sh[:, 0])[c[:, 0] > .3]
    t['way'] = 'left' if len(look) and np.median(look) < 0 else 'right'
    return 'clear'


def colours(t, frames):
    """How bright and what colour the top, the legs and the head are, next to the whole picture, frame by frame."""
    out = []
    for i, k in zip(t['frame'][::3], t['joints'][::3]):
        image = frames[i]
        light = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        row = [float((light < 1).mean())]
        sh, hip = k[[5, 6], :2].mean(0), k[[11, 12], :2].mean(0)
        size = max(8, np.linalg.norm(sh - hip))
        for spot in (sh + (hip - sh) * .45, hip + (hip - sh) * .45, sh - (hip - sh) * .42):
            x, y, q = int(spot[0]), int(spot[1]), int(max(3, size * .13))
            patch = image[max(0, y - q):y + q, max(0, x - q):x + q]
            if patch.size < 27 or not (0 <= x < image.shape[1] - 6 and 0 <= y < image.shape[0] - 6):
                row += [None]
                continue
            m = np.median(patch.reshape(-1, 3), 0)
            row += [[*m.tolist(), float((light < m.mean()).mean())]]
        out.append(row + [np.median(image.reshape(-1, 3), 0).tolist()])
    return out


if __name__ == '__main__':
    known = json.load(open('tools/mocap/known.json'))
    os.makedirs(sys.argv[2], exist_ok=True)
    for path in sorted(glob.glob(sys.argv[1] + '/*.pkl')):
        name = os.path.basename(path)[:-4]
        if os.path.exists(f'{sys.argv[2]}/{name}.pkl'):
            continue
        people, why = [], {}
        rows = pickle.load(open(path, 'rb'))
        cap, frames = cv2.VideoCapture(f'dist/camera/{name}.mp4'), []
        while (got := cap.read())[0]:
            frames.append(got[1])
        h, w = frames[0].shape[:2]
        base = starts[int(name[1]) - 1] + int(name[3:]) * 120
        sure = [(t, w['cast']) for w in known if 'from' in w and w['from'] < base + 120 and w['to'] > base
                for t in pick(rows, frames, int((w['from'] - base) * RATE), int((w['to'] - base) * RATE))]
        for t, cast in sure + [(t, None) for t in follow(rows, frames)]:
            v = judge(trim(t), w, h)
            why[v] = why.get(v, 0) + 1
            if v != 'clear':
                continue
            people.append(dict(part=name, at=base + rows[t['frame'][0]]['t'], frame=t['frame'], joints=np.stack(t['joints']), h=h, w=w,
                               view=t['view'], way=t['way'], cast=cast, conf=float(np.mean(t['conf'])), colours=colours(t, frames[::2])))
        pickle.dump(people, open(f'{sys.argv[2]}/{name}.pkl', 'wb'))
        print(name, len(people), 'clear people,', round(sum((p['frame'][-1] - p['frame'][0]) / RATE for p in people)), 'seconds;', why, flush=True)
