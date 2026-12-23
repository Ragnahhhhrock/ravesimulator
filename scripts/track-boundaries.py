"""Find where each track starts and ends on the seven camera tapes.

Writes the track list used by dist/tracklist.js. Needs ffmpeg, numpy and librosa, and
the current comments as JSON (curl https://ravesim.30products30days.com/api/comments).

    python3 scripts/track-boundaries.py comments.json > tracks.jsfrag

How it works: each tape's audio is reduced to one frame per second of harmony (chroma),
timbre (MFCC) and rhythm (tempogram). A checkerboard kernel over the self-similarity
matrix, at 8 s and 20 s scales, scores how much the sound changes at each second. Peaks
are candidate track changes. Track ID comments that sit on a peak anchor a start; set
changes Mal timed are fixed; other strong peaks become estimated starts. Where the old
and new track's sound are both present around a change, the overlap is the mix.
"""
import json, subprocess, sys
import numpy as np, librosa
SR=22050; HOP=1024; HT=HOP/SR
AUDIO='dist/audio/tape{}.ogg'
MUSIC_START={0:60.0}                      # first minute of tape 1 is setup, no music (Mal). The first set starts at 207 s (Mal);
                                          # the tape 1 track that ran from 109 s is moved to 207 s by hand in dist/tracklist.js.
SET_CHANGES={1:[272.5],2:[356.0]}         # UltraSonic in and out (Mal)
TAPE_END={6:155.9}                        # the music stops at 2:33:57 (Mal)
REMOVED={6:[122.0]}                       # tracks Mal had removed from the playlist: tape index -> start seconds

def features(i):
    y=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',AUDIO.format(i),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,dtype=np.float32)
    S=np.abs(librosa.stft(y,n_fft=4096,hop_length=HOP))
    chroma=librosa.feature.chroma_stft(S=S**2,sr=SR)
    mel=librosa.feature.melspectrogram(S=S**2,sr=SR,n_mels=64)
    mfcc=librosa.feature.mfcc(S=librosa.power_to_db(mel),n_mfcc=20)[1:14]
    onset=librosa.onset.onset_strength(S=librosa.power_to_db(mel),sr=SR)
    tg=librosa.feature.tempogram(onset_envelope=onset,sr=SR,hop_length=HOP,win_length=128)[2:60]
    n=int(len(onset)*HT); idx=(np.arange(len(onset))*HT).astype(int); ok=idx<n
    def per_second(X):
        cnt=np.bincount(idx[ok],minlength=n)+1e-9
        return np.array([np.bincount(idx[ok],weights=x[ok],minlength=n)/cnt for x in X])
    z=lambda X:(X-X.mean(1,keepdims=True))/(X.std(1,keepdims=True)+1e-9)
    k=np.ones(4)/4; sm=lambda X:np.array([np.convolve(x,k,'same') for x in X])
    C=per_second(chroma); C=C/(np.linalg.norm(C,axis=0,keepdims=True)+1e-9)
    F=np.vstack([z(sm(C)),z(sm(per_second(mfcc)))*0.8,z(sm(per_second(tg)))*0.6])
    return F/(np.linalg.norm(F,axis=0,keepdims=True)+1e-9)

def novelty(F,L):
    S=F.T@F; n=len(S); g=np.exp(-0.5*np.linspace(-2,2,2*L)**2); G=np.outer(g,g)
    sgn=np.sign(np.arange(-L,L)+0.5); K=G*np.outer(sgn,sgn); Sp=np.pad(S,L,mode='edge')
    return np.array([(Sp[t:t+2*L,t:t+2*L]*K).sum() for t in range(n)])/G.sum()

def peaks(F,gap=25):
    a=novelty(F,8); b=novelty(F,20)
    c=0.5*(a-np.median(a))/a.std()+0.5*(b-np.median(b))/b.std()
    P=[]
    for t in np.argsort(-c):
        if c[t]<0.8: break
        if 5<=t<=len(c)-5 and all(abs(t-p)>=gap for p in P): P.append(int(t))
    return sorted(P),c

ids=[c for c in json.load(open(sys.argv[1]))['comments'] if c['is_id']]
out=[]
for k in range(7):
    F=features(k+1); P,c=peaks(F)
    lo=MUSIC_START.get(k,0.0); hi=TAPE_END.get(k,float(F.shape[1]))
    B={}  # boundary time -> (conf, source)
    for t in SET_CHANGES.get(k,[]):
        if lo<t<hi: B[t]=('high','set')
    cs=[x for x in ids if x['tape']==k and lo<=x['sec']<hi]
    for x in cs:
        # An ID anchors a boundary only where the audio agrees (a change within 12 s before
        # or 5 s after it). Some IDs were posted while the comment clock was stuck, so an ID
        # with no matching change is left to name whatever track it falls in, and listed.
        near=[p for p in P if -12<=p-x['sec']<=5 and c[p]>=1.0]
        if near:
            p=max(near,key=lambda p:c[p]); B[float(p)]=('high','id+audio')
        else: print('ID does not match the audio:',x['id'],k+1,x['sec'],x['body'][:50],file=sys.stderr)
    for p in P:
        if c[p]<2.5 or not (lo+15<p<hi-15): continue
        if any(abs(p-b)<20 for b in B): continue
        B[float(p)]=('medium' if c[p]>=3.5 else 'low','audio')
    bs=sorted(B)
    # drop detected boundaries that leave a segment under 25 s, weakest first
    changed=True
    while changed:
        changed=False; edges=[lo]+bs+[hi]
        for j,b in enumerate(bs):
            if B[b][1]!='audio': continue
            if edges[j+1]-edges[j]<25 or edges[j+2]-edges[j+1]<25:
                bs.remove(b); changed=True; break
    edges=[lo]+bs+[hi]
    segs=[[edges[j],edges[j+1]] for j in range(len(edges)-1)]
    tracks=[]
    for j,(a,b) in enumerate(segs):
        tracks.append({'sec':a,'end':b,'startConf':'high' if j==0 and k in MUSIC_START else (B[a][0] if a in B else 'cut'),'src':B.get(a,('', 'tape'))[1]})
    # blends: overlap around each detected/ID boundary
    for j in range(1,len(tracks)):
        A=tracks[j-1]; N=tracks[j]; b=int(N['sec'])
        if B.get(N['sec'],('',''))[1]=='set': continue
        a0=int(A['sec']); n1=int(N['end'])
        ca=F[:,max(a0,b-60):max(a0+1,b-12)]; cb=F[:,min(b+12,n1-1):min(n1,b+60)]
        if ca.shape[1]<4 or cb.shape[1]<4: continue
        pa=ca.mean(1); pb=cb.mean(1)
        sa=pa@F; sb=pb@F; dd=sa-sb
        ref=np.median(np.abs(np.r_[dd[max(a0,b-60):b-12],dd[b+12:min(n1,b+60)]]))
        if ref<=0: continue
        t0=b
        while t0>max(a0+8,b-40) and abs(dd[t0-1])<0.35*ref: t0-=1
        t1=b
        while t1<min(n1-8,b+40) and abs(dd[t1])<0.35*ref: t1+=1
        if t1-t0>=6:
            N['sec']=float(t0); A['end']=float(t1); N['in']=float(t1-t0)
    out.append(tracks)

# Tracks Mal had removed: the track before takes over their time.
for k,secs in REMOVED.items():
    for s0 in secs:
        for j,t in enumerate(out[k]):
            if j and abs(t['sec']-s0)<10:
                out[k][j-1]['end']=t['end']; del out[k][j]; break

conf={'high':None,'medium':'strong','low':'weak','cut':'tape'}
lines=[]
for k,tape in enumerate(out):
    items=[]
    for j,t in enumerate(tape):
        src=t['src']; c=t['startConf']
        if j==0: s='tape' if k!=0 else 'set'
        elif src=='set': s='set'
        elif src in('id','id+audio'): s='id'
        else: s=conf[c]
        o=f"{{sec:{t['sec']:g},end:{t['end']:g}"
        if 'in' in t: o+=f",mix:{t['in']:g}"
        o+=f",start:'{s}'"
        items.append(o+'}')
    lines.append(items)
heads=['Tape 1 · doors, Mr.T, DJ Hutcho, DJ Kev','Tape 2 · Paul Holden, UltraSonic','Tape 3 · UltraSonic, Greg Packer, Daz Willott','Tape 4 · late night','Tape 5 · Greg Packer, old school','Tape 6 · final sets','Tape 7 · last tracks']
body=',\n'.join(f" // {heads[k]}\n ["+',\n  '.join(items)+"]" for k,items in enumerate(lines))
print(body)
