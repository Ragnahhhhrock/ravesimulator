"""Give the moves of the clear people from people.py to figures in the room: writes dist/moves/<ten minutes>.json.

usage: place.py people-folder [from-second to-second]   (run from the repo folder, needs node)

Someone who is already in the room at that moment (a castAt figure in dist/main.js, on the same side of the picture
and facing the same way) keeps their place and looks, and gets the captured moves. Anyone else becomes a new figure,
placed from their size and side in the picture, in plain clothes of about the brightness seen. Where the two disagree,
or where there is no room, the figure that was there stays as it was. leave-out.json lists what turned out
not to be a person, by the second it starts, and known.json says who someone is, where
mal has said.
"""
import glob, json, math, os, pickle, subprocess, sys
import numpy as np
from lift import poses

RATE, GAP, MOST = 7.5, .5, 8
SPAN, END = 600, 9237  # seconds in a file, and where the night ends on the site
# Ultra-Sonic are traced already (usCue in dist/main.js), so anyone found on stage during their set is one of them.
BAND = (1950, 3715)
STAGE = (-6.8, 8.4, -15.7, -9.95)
rows = json.load(open('dist/camera-map/path.json'))['rows']


def eye(t):
    """The camera's x, y, z, yaw, pitch and field of view, as eyePose in main.js has them."""
    k = max((i for i, r in enumerate(rows) if t >= r[0]), default=0)
    a, b = rows[k], rows[k + 1] if k + 1 < len(rows) else None
    if b is None or len(b) > 7 and b[7]:
        return a[1:7]
    u = (t - a[0]) / (b[0] - a[0])
    e = u * u * (3 - 2 * u)
    return [p + (q - p) * e for p, q in zip(a[1:7], b[1:7])]


def spot(person, scale, t):
    """Where someone stands: metres in front of the camera and to its right, then their place in the room."""
    x, y, z, yaw, pitch, fov = eye(t)
    k, wide = person['joints'], math.tan(math.radians(fov) / 2)
    d = float(np.clip(1 / (2 * scale * wide), 1.4, 6))
    sh = np.median(k[:, [5, 6], :2].mean(1), 0) / person['h']
    side = (sh[0] - .5 * person['w'] / person['h']) * 2 * wide * d
    px, pz = x - math.sin(yaw) * d + math.cos(yaw) * side, z - math.cos(yaw) * d - math.sin(yaw) * side
    on = STAGE[0] < px < STAGE[1] and STAGE[2] < pz < STAGE[3]
    # Shoulders far too low for the stage belong to the front rows, seen over its edge.
    if on and y + d * (math.tan(pitch) + (.5 - sh[1]) * 2 * wide) < 1.8 and pz > z + .3:
        far = (STAGE[3] + .6 - z) / (pz - z)
        d, side, px, pz, on = d * far, side * far, x + (px - x) * far, STAGE[3] + .6, False
    # From up on the stage, someone on the floor must be far enough out to come into the picture at all.
    down = math.radians(fov) * .2 - pitch
    if not on and y > 2 and down > .1:
        far = (y - 1.39) / math.tan(down) / d
        if far > 1:
            d, side, px, pz = d * far, side * far, x + (px - x) * far, z + (pz - z) * far
    return d, float(side), float(px), float(pz), bool(on), yaw


def look(person):
    """Clothes and hair as far as the light lets them be told: brightness first, colour only when it stands out."""
    out = []
    for q in (1, 2):
        seen = [(np.array(r[q][:3]), r[q][3], np.array(r[4])) for r in person['colours'] if r[q]]
        if not seen:
            out.append(None)
            continue
        c, rank, around = (np.median([s[i] for s in seen], 0) for i in range(3))
        c, around = c[::-1], around[::-1]
        if around.max() > 45:
            # Enough light to see by: the colour itself, with half of the light's own tint taken out.
            if rank > .8 and c.max() > 140 and c.min() > .48 * c.max():
                out.append(0xe6e2da)  # white cloth takes the colour of whatever light is on it
                continue
            c = c * (around.mean() / np.maximum(around, 12)) ** .5
            c = np.clip(c * (1.25 if rank < .8 else 1.1), 18, 236).astype(int)
            out.append(int(c[0]) << 16 | int(c[1]) << 8 | int(c[2]))
            continue
        most, least = float(c.max()), float(c.min())
        if rank > .85 and most > 135 and least > 45:
            out.append(0xe6e2da)
        elif most > 110 and rank > .6 and (most - least) / most > .62 and c.argmax() == 0:
            out.append(0xa8323a)
        elif rank > .7 and most > 95:
            out.append(0x8a8f99)
        else:
            out.append(0x1b1c24 if rank < .45 or most < 60 else 0x3a3d48)
    return out


def same(p, q):
    """Whether two tracks hold the same detections, as someone followed by their top is also followed the usual way."""
    where = {i: k for i, k in zip(q['frame'], q['joints'])}
    return any(i in where and np.array_equal(where[i], k) for i, k in zip(p['frame'], p['joints']))


def light(colour):
    return None if colour is None else sum((colour >> s & 255) for s in (0, 8, 16)) / 765


def main():
    people = [p for f in sorted(glob.glob(sys.argv[1] + '/*.pkl')) for p in pickle.load(open(f, 'rb'))]
    lo, hi = map(float, sys.argv[2:4]) if len(sys.argv) > 3 else (0, 1e9)
    wrong = [w['at'] for w in json.load(open('tools/mocap/leave-out.json'))]
    known_to_be = json.load(open('tools/mocap/known.json'))
    found = json.loads(subprocess.run(['node', 'tools/mocap/casts.mjs'], capture_output=True, text=True, check=True).stdout)
    casts, mcs = found['casts'], found['mcs']
    stage = [(m['at'], m['at'] + len(m['frames']) / m['fps']) for m in json.load(open('dist/moves.json'))]
    out, count = {}, dict(matched=0, new=0, disagree=0, crowded=0, stage=0, band=0, mc=0)
    taken, placed, known, used = [], [], set(), []
    ends = lambda p: (p['at'], p['at'] + (p['frame'][-1] - p['frame'][0]) / RATE)
    for p in sorted(people, key=lambda p: -(9 if p.get('cast') else p['conf']) * min(4, len(p['frame']) / RATE)):
        a, b = ends(p)
        if a < lo or b > hi or a > END or any(abs(a - w) < .1 for w in wrong):
            continue
        # Shots captured one by one, from an outline, are better than this.
        if any(min(b, e) - max(a, s) > 0 for s, e in stage):
            count['stage'] += 1
            continue
        if any(q['part'] == p['part'] and same(p, q) for q in used):
            continue
        used.append(p)
        k = np.zeros((p['frame'][-1] - p['frame'][0] + 1, 17, 3))
        k[np.array(p['frame']) - p['frame'][0]] = p['joints'] / [p['h'], p['h'], 1]
        frames, _, _, turned, scale = poses(k, p['view'], p['way'], fps=RATE)
        mid = (a + b) / 2
        d, side, x, z, on, yaw = spot(p, scale, mid)
        top, legs = look(p)
        entry = dict(at=round(float(a), 2), turned=turned, fps=RATE, frames=frames)
        here = [c for c in casts if min(b, c['t1'] + .5) - max(a, c['t0'] - .5) > .6]
        fits, blocked = [], False
        for c in here:
            free = all(i != c['id'] or min(b, e) <= max(a, s) for i, s, e in taken)
            off = abs(c['side'] / c['d'] - side / d)
            clothes = abs((light(top) or .3) - (light(c['shirt']) or .3)) if top is not None else .2
            if free and off < .32 and clothes < .55 and c['back'] == (p['view'] == 'back') and not c['turned']:
                fits.append((off + clothes * .3, c['id']))
            elif off < .32:
                blocked = True
        # On stage, a red or a light top beside an MC's place is that MC (0 is MC Preecha in red, 1 the MC in white).
        mc = None
        for s, e, who, mx, mz, facing in (m[:6] for m in mcs) if on else ():
            if who > 1 or min(b, e) - max(a, s) < .6 or any(i == who and min(b, f) > max(a, g) for i, g, f in taken):
                continue
            q = eye(mid)
            ahead = -math.sin(q[3]) * (mx - q[0]) - math.cos(q[3]) * (mz - q[2])
            across = math.cos(q[3]) * (mx - q[0]) - math.sin(q[3]) * (mz - q[2])
            red = top is not None and (top >> 16) > 1.6 * max(top >> 8 & 255, top & 255) and (top >> 16) > 90
            # Two light tops in shot together: no telling which is the MC.
            pair = who == 1 and any(q is not p and min(b, ends(q)[1]) > max(a, ends(q)[0]) and (light(look(q)[0]) or 0) > .6 for q in people)
            if not pair and (red if who == 0 else (light(top) or 0) > .6) and ahead > .3 and abs(across / ahead - side / d) < .6:
                mc = who if (math.cos(facing - yaw) > 0) == (p['view'] == 'back') else -1
        if mc is not None:
            if mc < 0:
                count['disagree'] += 1
                continue
            taken.append((mc, a, b))
            out.setdefault(int(a // SPAN), []).append(entry | dict(host=mc))
            count['mc'] += 1
            continue
        cast = p.get('cast') or next((w['cast'] for w in known_to_be if abs(a - w.get('at', -9)) < .1), None)
        if cast:
            fits = [(0, cast)]
        if fits:
            cast = min(fits)[1]
            taken.append((cast, a, b))
            entry['cast'] = cast
            count['matched'] += 1
        else:
            if blocked:
                count['disagree'] += 1
                continue
            if on and BAND[0] < a < BAND[1]:
                count['band'] += 1
                continue
            for c in casts:
                if min(b, c['t1']) + .5 > max(a, c['t0']) - .5:
                    q = eye((c['t0'] + c['t1']) / 2)
                    placed.append((c['t0'] - .5, c['t1'] + .5, q[0] - math.sin(q[3]) * c['d'] + math.cos(q[3]) * c['side'],
                                   q[2] - math.cos(q[3]) * c['d'] - math.sin(q[3]) * c['side'], 'cast')) if (c['id'], c['t0']) not in known else None
                    known.add((c['id'], c['t0']))
            now = [q for q in placed if min(b, q[1]) > max(a, q[0])]
            if sum(len(q) == 4 for q in now) >= MOST or any(math.hypot(q[2] - x, q[3] - z) < GAP for q in now):
                count['crowded'] += 1
                continue
            placed.append((a - .5, b + .5, x, z))
            entry['new'] = dict(x=round(x, 2), z=round(z, 2), y=.89 if on else 0, ang=round(yaw - math.atan2(side, d) + turned, 2),
                                shirt=top if top is not None else 0x3a3d48, pants=legs if legs is not None else 0x23252e)
            count['new'] += 1
        out.setdefault(int(a // SPAN), []).append(entry)
    os.makedirs('dist/moves', exist_ok=True)
    for key in range(int(rows[-1][0] // SPAN) + 1):
        entries = out.get(key, [])
        json.dump(sorted(entries, key=lambda e: e['at']), open(f'dist/moves/{key}.json', 'w'), separators=(',', ':'))
    print(count, {k: os.path.getsize(f'dist/moves/{k}.json') for k in sorted(out)})


if __name__ == '__main__':
    main()
