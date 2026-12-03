from pathlib import Path
import re, subprocess, wave, os, concurrent.futures, sys
import numpy as np
from scorebook import SCORES, KANG_LOWER

RATE=44100
BASE=Path(__file__).parent
FF=os.environ.get('FFMPEG','ffmpeg')
OUT=BASE.parents[1]/'assets'/'music'
VOICINGS={
 'F':('F2','C3','A3','C4','F4'), 'Dm7':('D2','A2','F3','C4','A3'), 'Bb':('Bb2','F3','A3','D4','F4'), 'C7':('C3','G3','E3','Bb3','E4'), 'Am':('A2','E3','C4','E4','G3'),
 'Gm7':('G2','D3','Bb3','F4','A3'), 'D':('D3','A3','F#3','A3','D4'), 'G':('G2','D3','B3','D4','G4'), 'A7':('A2','E3','G3','C#4','E4'),
 'Bm':('B2','F#3','D4','F#4','A3'), 'Em':('E2','B2','G3','B3','E4'), 'C':('C3','G3','E3','G3','C4'), 'G7':('G2','D3','F3','B3','D4'),
 'D7':('D3','A3','C4','F#3','A4'), 'B7':('B2','F#3','A3','D#4','F#4'), 'Cmaj7':('C3','G3','E3','B3','D4'), 'Fmaj7':('F2','C3','A3','E4','G4'), 'Fm':('F2','C3','Ab3','C4','Eb4')
}
def midi(n):
 m=re.fullmatch('([A-G])([b#]?)([0-8])',n)
 return 12*(int(m[3])+1)+dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)[m[1]]+{'':0,'#':1,'b':-1}[m[2]]
def tone(note,length,how,rng):
 f=440*2**((midi(note)-69)/12)
 duration={'felt':.82,'glass':1.38,'mallet':.60,'bass':.19,'pizz':.34,'reed':.33,'nylon':.49,'guitarmute':.20,'rhodes':.92,'keys':.83,'brush':.12}[how]
 t=np.arange(int((length+duration)*RATE),dtype=np.float64)/RATE
 release=np.maximum(0,t-length)
 if how in ('reed','brush'):
    atk=.045
    phi=2*np.pi*f*t + .09*np.sin(2*np.pi*4.2*t)*(1-np.exp(-2*t))
    wavelet=np.sin(phi)+.25*np.sin(3*phi)+.075*np.sin(5*phi)+.06*np.sin(2*phi)
    envelope=(1-np.exp(-t/atk))*(.89+.11*np.exp(-t*3))*np.exp(-release*12)
    wavelet+=.009*rng.normal(size=len(t))*np.exp(-t*6)
 else:
    cfg={
     'felt':([1,.32,.13,.065,.025],[.87,2.1,3.5,5.5,7.5],.013,5.8),
     'glass':([1,.04,.27,.06,.035],[1.1,1.6,2,3.7,6.1],.013,3.2),
     'mallet':([1,.035,.22,.029,.035],[2.4,5,5.4,7,10],.007,7.2),
     'bass':([1,.29,.12,.055,.017],[1.45,3,4.5,6,8],.014,15),
     'pizz':([1,.46,.22,.11,.095],[3.5,5.2,6.5,8.9,12],.005,12),
     'nylon':([1,.53,.23,.08,.06],[1.6,2.75,3.7,6.5,8.5],.009,8.6),
     'guitarmute':([1,.38,.23,.14,.05],[4.7,6.8,9,14,18],.006,18),
     'rhodes':([1,.23,.16,.07,.026],[1.05,2.65,3.12,4.2,8],.015,5.8),
     'keys':([1,.38,.13,.085,.033],[.95,2,3.5,5.8,7.8],.012,7)
    }
    amps,decays,atk,fall=cfg[how]
    ratios=([1,2.012,3.985,5.42,7.1] if how=='glass' else [1,2.002,3.004,4.007,5.009])
    if how=='mallet':ratios=[1,2,3.98,6.1,7.9]
    phi=2*np.pi*f*t;wavelet=np.zeros_like(t)
    for a,d,r in zip(amps,decays,ratios):
     if f*r<RATE*.44:wavelet+=a*np.exp(-d*t)*np.sin(phi*r)
    if how in ('felt','rhodes','keys'):wavelet+=.13*np.sin(1.0018*phi)*np.exp(-1.53*t)
    if how in ('nylon','pizz','guitarmute'):
     n=rng.normal(size=len(t)); z=np.empty_like(n);z[0]=0;z[1:]=n[1:]-.74*n[:-1]
     wavelet+=.038*z*np.exp(-t*118)
    envelope=(1-np.exp(-t/atk))*np.exp(-fall*release)
 damp=min(len(t)//3,320);envelope[-damp:]*=np.linspace(1,0,damp)
 return wavelet*envelope

def drum(style,rng):
 span={'clap':.084,'rim':.105,'brush':.105,'kick':.155,'snap':.08}[style];t=np.arange(round(RATE*span))/RATE
 if style=='kick':sig=np.sin(2*np.pi*(42*t+.50*(1-np.exp(-t*32))))*np.exp(-t*29)
 elif style=='rim':sig=(np.sin(2*np.pi*1140*t)+.51*np.sin(2*np.pi*1710*t))*np.exp(-t*92)
 else:
    n=rng.normal(size=len(t)); hi=np.concatenate(([0],np.diff(n)))*.42
    smooth=np.convolve(n,np.ones(5)/5,mode='same')
    hits={'clap':[0,.008,.017],'brush':[0],'snap':[0,.006]}[style]
    env=sum(np.where(t>=h,np.exp(-np.maximum(0,t-h)*{'clap':88,'brush':46,'snap':115}[style]),0) for h in hits)
    sig=(hi*.30+smooth*.88)*env
 sig*=np.minimum(1,t/.002)*np.minimum(1,np.maximum(0,(span-t))/.015)
 return sig

def compose(id):
    title,tempo,beats,sub,harm,mel=SCORES[id];beat=60/float(tempo);length=beats*beat;nb=len(harm)
    x=np.zeros((round(nb*length*RATE),2),dtype=np.float64);rng=np.random.default_rng(10007+list(SCORES).index(id)*163)
    def add(s,t,gain,pan):
        start=round(t*RATE)%len(x);arr=s[:,None]*np.sqrt(np.array([1-pan,pan]))*gain
        n=min(len(arr),len(x)-start)
        x[start:start+n]+=arr[:n]
        if n<len(arr):x[:len(arr)-n]+=arr[n:]
    def note(n,at,bc,dur,g,k,pan):
        add(tone(n,dur*beat,k,rng),bc+at*beat,g*rng.uniform(.965,1.035),pan)
    def groove(grid):
        if id=='yan' and grid%2==1:return (grid//2+0.637)*beat
        return grid*length/sub
    def playline(row,bc,k,g,pan,legato=.91):
        for idx,n in enumerate(row):
            if n in ('.','-'):continue
            end=idx+1
            while end<sub and row[end]=='.':end+=1
            a=groove(idx)
            b=length if end==sub else groove(end)
            l=max(.045,(b-a)*legato)
            add(tone(n,l,k,rng),bc+a+.004,g*(1.05 if idx==0 else .98)*rng.uniform(.96,1.04),pan)
    for j,(ch,row) in enumerate(zip(harm,mel)):
        bc=j*length; bass,fifth,third,upper,top=VOICINGS[ch]
        if id=='zeng':
            playline(row,bc,'felt',.248,.55)
            if j in [1,3,7,11,13,15]:
                echo=next((n for n in reversed(row) if n not in ('.','-')),None)
                note(echo,2.45,bc,.45,.052,'glass',.74)
            note(bass,0,bc,1.64,.14,'bass',.39)
            for k,n in enumerate((third,upper)):note(n,1.04+k*.1,bc,1.15,.071,'felt',.33+k*.17)
            if j%4!=3:note(fifth,2.33,bc,.52,.057,'nylon',.37)
        elif id=='yi':
            playline(row,bc,'mallet',.235,.56,.85)
            note(bass,.02,bc,1.37,.20,'bass',.44)
            if j%4!=3:note(fifth,2.50,bc,.54,.14,'bass',.41)
            for pos in (1.50,3.48):
                for k,n in enumerate((third,upper)):note(n,pos+.013*k,bc,.34,.064,'guitarmute',.29+.10*k)
            for b in (1.01,3.025):add(drum('clap',rng),bc+b*beat,.12,.60)
            for b in (0,2):add(drum('kick',rng),bc+b*beat,.11,.48)
            if j%4==2:add(drum('brush',rng),bc+3.72*beat,.12,.69)
        elif id=='peng':
            playline(row,bc,'pizz',.35,.59,.77)
            note(bass,.015,bc,.82,.18,'bass',.42)
            note(third,.56,bc,.38,.076,'pizz',.25);note(upper,1.05,bc,.46,.083,'pizz',.31)
            if j in (3,7,11,15,19,23):note(top,1.30,bc,.48,.075,'reed',.68)
            if j%2==0:add(drum('snap',rng),bc+1.50*beat,.096,.33)
        elif id=='kang':
            playline(row,bc,'felt',.238,.61,.95)
            playline(KANG_LOWER[j],bc,'reed',.105,.32,.86)
            if j in (0,3,7,8,11,15):
                note(bass,.03,bc,2.24,.118,'bass',.43)
            if j in (5,10,13):note(upper,2.0,bc,.63,.054,'glass',.72)
        elif id=='xin':
            playline(row,bc,'rhodes',.26,.57)
            note(bass,0,bc,2.43,.17,'bass',.38);note(fifth,3.03,bc,1.42,.126,'bass',.43)
            note(upper,1.04,bc,.75,.081,'nylon',.26);note(third,2.03,bc,.72,.065,'nylon',.36)
            if j%4!=3:note(top,4.08,bc,1.28,.056,'felt',.74)
            if j%2==0:add(drum('rim',rng),bc+3.96*beat,.027,.67)
            if j%4==2:add(drum('brush',rng),bc+5.04*beat,.10,.61)
        elif id=='yan':
            playline(row,bc,'nylon',.305,.58,.92)
            note(bass,.025,bc,1.24,.161,'bass',.42);note(fifth,2.02,bc,.83,.116,'bass',.44)
            for pos in (0.64,2.66):
                for k,n in enumerate((third,upper,top)):note(n,pos+k*.023,bc,.67,.056,'rhodes',.27+k*.09)
            for b in (1.01,3.03):add(drum('brush',rng),bc+b*beat,.082,.65)
            if j%4 in (1,3):add(drum('rim',rng),bc+3.64*beat,.027,.32)
    dry=x.copy()
    for secs,g in [(0.041,.12),(.079,.086),(.138,.068),(.207,.04),(.279,.020)]:
        x+=np.roll(dry[:,::-1],round(secs*RATE),axis=0)*g
    x-=x.mean(axis=0)
    x*=min(.13/np.sqrt(np.mean(x*x)),.81/np.max(np.abs(x)))
    wav=BASE/f'{id}.wav'
    with wave.open(str(wav),'wb') as f:
        f.setparams((2,2,RATE,len(x),'NONE','not compressed'))
        f.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    tmp=BASE/f'{id}.m4a'
    subprocess.run([str(FF),'-nostdin','-loglevel','error','-y','-i',str(wav),'-c:a','aac','-profile:a','aac_low','-b:a','160k','-metadata','title='+title,'-movflags','+faststart',str(tmp)],check=True)
    (OUT/f'{id}.m4a').write_bytes(tmp.read_bytes())
    return (id,title,round(len(x)/RATE,3),round(float(20*np.log10(np.sqrt(np.mean(x*x)))),2),round(float(np.max(np.abs(x[0]-x[-1]))),4))
if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ProcessPoolExecutor(max_workers=2) as pool:
        for result in pool.map(compose,sys.argv[1:] or list(SCORES)):print(*result,flush=True)
