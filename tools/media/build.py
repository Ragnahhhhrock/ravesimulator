"""Make the site's footage, sound and excerpts from the two DVDs.

  python tools/media/build.py --ffmpeg FFMPEG --discs FOLDER --old FOLDER --work FOLDER [--only video|audio|excerpts] [--sample]

--discs holds "Disc 1/VIDEO_TS" and "Disc 2/VIDEO_TS". --old holds avN-a.raw, the old AVI sound (8 kHz mono) that the
site's timeline was made from, used to find where each tape starts on the disc. Needs numpy, and an ffmpeg with libx264 and
libopus. Nothing about the timeline changes: the sound keeps the site's seconds, and the footage keeps the seconds that
eyePath, the captures and the camera map use. maps.json says how each maps to the discs.
"""
import argparse, json, os, subprocess, sys
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
dist = os.path.join(here, '..', '..', 'dist')
M = json.load(open(os.path.join(here, 'maps.json')))
clips = json.load(open(os.path.join(dist, 'archive', 'clips.json')))
FPS, PART, W, H = 25, 120, 640, 480
FILES = ['VTS_01_1.avi', 'VTS_01_2.avi', 'VTS_01_3.avi', 'VTS_01_4.avi', 'VTS_01_5.avi', 'disc2 VTS_01_1.avi', 'disc2 VTS_01_2.avi']
SOUND = [1677.479184, 1681.946122, 1743.412245, 1731.787755, 559.36, 1687.562449, 484.179592]
# Second of the excerpt each poster shows, and its width.
POSTERS = {'clip': 5, 'ultra': 52.76, 'massage': 1, 'foyer': 26, 'serve': 13, 'greenroom': 7, 'scans': 9, 'red': 11, 'dance': 23}


def line(points, x, back=False):
    P = np.array(points, float)
    X, Y = (P[:, 1], P[:, 0]) if back else (P[:, 0], P[:, 1])
    x = np.asarray(x, float)
    return np.where(x < X[0], Y[0] + x - X[0], np.where(x > X[-1], Y[-1] + x - X[-1], np.interp(x, X, Y)))


def footage_at(tape, sec):
    """The footage second that belongs to a sound second. The same as pictureAt in dist/camera.js."""
    m = M['tapes'][tape]
    at = line(m['sound'], sec) - M['late']
    after, gap = M['skip'].get(str(m['disc']), (1e9, 0))
    at = at + np.where(at > after, gap, 0)
    return np.maximum(0, line(m['picture'], at, True))


def lag_table():
    """LAG for dist/camera.js: [second of the sound, seconds the picture is behind that number], to 0.02 s."""
    rows = []
    for i, t in enumerate(M['tapes']):
        x = np.arange(0, SOUND[i] + 1, .5)
        y = x - footage_at(i, x)
        y[x < 1] = y[np.argmax(x >= 1)]
        keep, todo = {0, len(x) - 1}, [(0, len(x) - 1)]
        while todo:
            a, b = todo.pop()
            off = abs(y[a:b + 1] - np.interp(x[a:b + 1], [x[a], x[b]], [y[a], y[b]]))
            k = a + int(off.argmax())
            if off.max() > .02:
                keep.add(k)
                todo += [(a, k), (k, b)]
        rows.append(' [' + ','.join('[%g,%g]' % (x[k], round(y[k], 2)) for k in sorted(keep)) + ']')
    return 'const LAG=[\n' + ',\n'.join(rows) + '\n];'


def frames_for(tape, footage):
    """Frame numbers on the disc for these footage seconds."""
    f = np.rint(line(M['tapes'][tape]['picture'], footage) * FPS).astype(int)
    return np.maximum.accumulate(np.maximum(f, 0))


def vobs(a, disc):
    folder = os.path.join(a.discs, 'Disc %d' % disc, 'VIDEO_TS')
    return 'concat:' + '|'.join(os.path.join(folder, n) for n in sorted(os.listdir(folder)) if n.upper().endswith('.VOB') and n.upper().startswith('VTS_01_') and not n.upper().endswith('_0.VOB'))


class Out:
    """One video file, fed frames in disc order."""
    def __init__(self, path, need, encode):
        self.path, self.need, self.encode, self.at, self.pipe = path, need, encode, 0, None

    def feed(self, k, frame):
        while self.at < len(self.need) and self.need[self.at] <= k:
            if self.pipe is None:
                os.makedirs(os.path.dirname(self.path), exist_ok=True)
                self.pipe = subprocess.Popen(self.encode, stdin=subprocess.PIPE)
            self.pipe.stdin.write(frame)
            self.at += 1
        if self.pipe and self.at == len(self.need):
            self.close()

    def close(self):
        if self.pipe:
            self.pipe.stdin.close()
            if self.pipe.wait():
                raise SystemExit('encoding failed: ' + self.path)
            self.pipe = None


def x264(a, path, extra=(), rate=500):
    return [a.ffmpeg, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-', *extra,
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-maxrate', '%dk' % rate, '-bufsize', '%dk' % (rate * 3), '-g', '50', '-keyint_min', '50', '-sc_threshold', '0',
            '-pix_fmt', 'yuv420p', '-colorspace', 'bt470bg', '-color_primaries', 'bt470bg', '-color_trc', 'smpte170m', '-movflags', '+faststart', path]


def run_disc(a, disc, outs):
    """Read a disc once, handing each frame to whichever files want it."""
    last = max(int(o.need[-1]) for o in outs)
    cmd = [a.ffmpeg, '-v', 'error', '-i', vobs(a, disc), '-map', '0:v:0', '-an', '-fps_mode', 'passthrough', '-vf',
           'bwdif=mode=send_frame:parity=tff:deint=all,hqdn3d=2:1.5:5:5,scale=%d:%d:flags=lanczos' % (W, H), '-pix_fmt', 'yuv420p', '-f', 'rawvideo', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=1 << 22)
    size, k, frame = W * H * 3 // 2, 0, None
    while k <= last:
        got = p.stdout.read(size)
        if len(got) < size:
            print('disc', disc, 'ended at frame', k, 'of', last + 1)
            break
        frame = got
        for o in outs:
            if o.at < len(o.need):
                o.feed(k, frame)
        k += 1
        if k % 15000 == 0:
            print('disc', disc, 'frame', k, flush=True)
    for o in outs:  # hold the last frame if the disc ran out
        if o.at < len(o.need):
            o.feed(10 ** 9, frame)
        o.close()
    p.kill()


def sound(a, disc):
    """The disc's sound as one unbroken run of samples, as the site's timeline has it."""
    path = os.path.join(a.work, 'disc%d-48k.raw' % disc)
    if not os.path.exists(path):
        subprocess.run([a.ffmpeg, '-v', 'error', '-y', '-i', vobs(a, disc), '-map', '0:a:0', '-af', 'asetpts=N/SR/TB', '-ac', '2', '-ar', '48000', '-f', 's16le', path], check=True)
    return np.memmap(path, np.int16, 'r').reshape(-1, 2)


def tape_starts(a):
    """The sample each tape starts at, by matching the old sound. Every window has to agree."""
    starts, base = [], {1: 0.0, 2: 0.0}
    for i, t in enumerate(M['tapes']):
        S = sound(a, t['disc'])
        old = np.memmap(os.path.join(a.old, 'av%d-a.raw' % (i + 1)), np.int16, 'r')
        found = []
        for s in np.linspace(20, SOUND[i] - 30, 24):
            x = old[int(s * 8000):int(s * 8000) + 48000].astype(float)
            lo = max(0, int((base[t['disc']] + s - 3) * 48000))
            y = S[lo:lo + 12 * 48000].astype(float).mean(1)
            y = y[:len(y) // 6 * 6].reshape(-1, 6).mean(1)
            x -= x.mean(); y -= y.mean()
            n = 1 << 18
            c = np.fft.irfft(np.fft.rfft(y, n) * np.conj(np.fft.rfft(x, n)), n)[:len(y) - len(x)]
            e = np.concatenate([[0], np.cumsum(y ** 2)])
            c = c / (np.sqrt((e[len(x):len(x) + len(c)] - e[:len(c)]) * (x ** 2).sum()) + 1)
            k = int(c.argmax())
            if c[k] > .5:
                found.append(lo / 48000 + k / 8000 - s)
        found = np.array(found)
        at = float(np.median(found))
        print('tape', i + 1, 'starts at', round(at, 4), 'on disc', t['disc'], '; windows', len(found), '; spread', round(float(np.percentile(found, 95) - np.percentile(found, 5)), 4), '; expected', round(base[t['disc']], 4), flush=True)
        starts.append(at)
        base[t['disc']] = at + SOUND[i]
    return starts


def cut(a, tape, starts, sec, length, args, path):
    S = sound(a, M['tapes'][tape]['disc'])
    lo = int(round((starts[tape] + sec) * 48000))
    n = int(round(length * 48000))
    x = np.array(S[max(0, lo):lo + n])
    x = np.concatenate([np.zeros((max(0, -lo), 2), np.int16), x])
    x = np.concatenate([x, np.zeros((max(0, n - len(x)), 2), np.int16)])[:n]
    subprocess.run([a.ffmpeg, '-v', 'error', '-y', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', '-', *args, path], input=x.tobytes(), check=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--ffmpeg', default='ffmpeg')
    p.add_argument('--lag', action='store_true', help='only print LAG for dist/camera.js')
    p.add_argument('--discs')
    p.add_argument('--old')
    p.add_argument('--work')
    p.add_argument('--only')
    p.add_argument('--disc', type=int)
    p.add_argument('--sample', action='store_true', help='one short stretch, for judging quality')
    a = p.parse_args()
    if a.lag:
        return print(lag_table())
    if not (a.discs and a.old and a.work):
        p.error('--discs, --old and --work are needed')
    if a.only in (None, 'audio', 'excerpts'):
        starts = tape_starts(a)
    if a.only in (None, 'audio'):
        os.makedirs(os.path.join(dist, 'audio'), exist_ok=True)
        for i in range(7):
            ogg = os.path.join(dist, 'audio', 'tape%d.ogg' % (i + 1))
            cut(a, i, starts, 0, SOUND[i], ['-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on'], ogg)
            subprocess.run([a.ffmpeg, '-v', 'error', '-y', '-i', ogg, '-c', 'copy', '-movflags', '+faststart', ogg[:-3] + 'mp4'], check=True)
            print('sound', i + 1, os.path.getsize(ogg), flush=True)
    outs = {1: [], 2: []}
    if a.only in (None, 'video'):
        for i, t in enumerate(M['tapes']):
            total = int(round(clips[i]['pictureDuration'] * FPS))
            for part in range(0, (total + PART * FPS - 1) // (PART * FPS)):
                n = np.arange(part * PART * FPS, min(total, (part + 1) * PART * FPS))
                need = frames_for(i, n / FPS)
                path = os.path.join(dist, 'camera', 't%d-%02d.mp4' % (i + 1, part))
                if not a.sample or (i, part) in ((0, 4), (0, 7), (3, 2)):
                    outs[t['disc']].append(Out(path, need, x264(a, path)))
    made = []
    if a.only in (None, 'excerpts'):
        for c in clips:
            i = FILES.index(c['file'])
            silent = os.path.join(a.work, os.path.basename(c['path'])[:-4] + '-sound.wav')
            cut(a, i, starts, c['offset'], c['duration'], [], silent)
            sec = c['offset'] + np.arange(int(round(c['duration'] * FPS))) / FPS
            need = frames_for(i, footage_at(i, sec))
            path = os.path.join(dist, c['path'])
            outs[M['tapes'][i]['disc']].append(Out(path, need, x264(a, path, ['-i', silent, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '128k'], 800)))
            made.append(c)
    for disc in (1, 2):
        if outs[disc] and a.disc in (None, disc):
            run_disc(a, disc, outs[disc])
    for c in made:
        if a.disc and M['tapes'][FILES.index(c['file'])]['disc'] != a.disc:
            continue
        name = os.path.basename(c['path'])[:-4]
        at = POSTERS.get(name, POSTERS['clip'])
        poster = os.path.join(dist, c['poster'])
        old = subprocess.run([a.ffmpeg, '-i', poster], capture_output=True, text=True).stderr
        size = next(s for s in ('240x180', '576x432', '480x360') if s in old)
        subprocess.run([a.ffmpeg, '-v', 'error', '-y', '-ss', str(at), '-i', os.path.join(dist, c['path']), '-frames:v', '1', '-vf', 'scale=%s:flags=lanczos' % size.replace('x', ':'), '-q:v', '3', poster], check=True)
    print('done')


if __name__ == '__main__':
    main()
