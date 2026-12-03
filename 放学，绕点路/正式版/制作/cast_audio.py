"""Kokoro cast, pronunciation directions and local MP3 production for the autumn edition."""
import os
from pathlib import Path

import lameenc
import miniaudio
import numpy as np

MODEL = Path(os.environ.get("DETOUR_KOKORO_MODEL", str(Path(__file__).resolve().parent / "kokoro-int8-multi-lang-v1_1")))

CAST = {
    'gu': (59, 1.035), 'zeng': (5,.965), 'yi': (13,1.115),
    'peng': (17,1.06), 'kang': (9,1.025), 'xin': (26,1.085), 'yan': (36,1.045)
}
PRONUNCIATIONS={'曾欣':'增欣','曾同学':'增同学','曾小姐':'增小姐','QQ':'扣扣','分两行':'分两杭','先留一行':'先留一杭','第一行':'第一杭','第四行':'第四杭','那行怎么办':'那杭怎么办','还饭盒':'环饭盒','没收自己复印钱':'梅收自己复印钱','挂朝墙':'挂潮墙','你会弹':'你会谈','人弹结束音':'人谈结束音','多弹两颗':'多谈两颗','人一长':'人一掌','把砖数好':'把砖蜀好','数到二':'蜀到二','我数四':'我蜀四','得还我':'得环我','补觉':'补叫','路长半分钟':'路常半分钟','讲题长':'讲题常','；':'。','两分钟还你':'两分钟环你','袖口有点长':'袖口有点常','今天我长这样':'今天我掌这样','辈分还涨了':'辈分还掌了','工龄才长':'工龄才常','退休得清工资':'退休得清工资','台灯杆儿':'台灯杆儿','『':'','』':'','“':'','”':'','——':'，','……':'，'}
def spoken(line):
    for src,dst in PRONUNCIATIONS.items():
        line=line.replace(src,dst)
    return line.strip('，')+'。' if line.endswith('，') else line

def acting(role,line,face,motion):
    value=CAST[role][1]
    if face=='b':
        value+= .035 if role in ('peng','yi','gu','yan') else .01
    if face=='c': value-=.055
    if face=='d': value-=.03
    if face=='e': value+=.04
    if face=='f': value-=.025
    if motion=='lean': value-=.02
    if '……' in line: value-=.05
    if '？' in line and len(line)<9: value-=.05
    if line.endswith('！'): value+=.025
    return round(value,3)

def synthesizer():
    import sherpa_onnx as sherpa
    path=lambda f: str(MODEL/f)
    kokoro=sherpa.OfflineTtsKokoroModelConfig(model=path('model.int8.onnx'), voices=path('voices.bin'), tokens=path('tokens.txt'),lexicon=','.join(map(path,['lexicon-us-en.txt','lexicon-zh.txt'])),data_dir=path('espeak-ng-data'),dict_dir=path('dict'),lang='zh')
    m=sherpa.OfflineTtsModelConfig(kokoro=kokoro,num_threads=int(os.environ.get('VOICE_WORKER_THREADS',2)),provider='cpu')
    cfg=sherpa.OfflineTtsConfig(model=m,rule_fsts=','.join(map(path,['phone-zh.fst','date-zh.fst','number-zh.fst'])),silence_scale=.38)
    return sherpa.OfflineTts(cfg)

def trim_and_level(samples,sr):
    x=np.array(samples, dtype=np.float32)
    if not np.isfinite(x).all() or len(x)<sr*.12:
        raise ValueError('Zero or nonfinite speech')
    win=int(.012*sr); chunks=np.sqrt(np.mean(np.pad(x*x,(0,(-len(x))%win)).reshape(-1,win),axis=1))
    voiced=np.flatnonzero(chunks>max(.002,np.quantile(chunks,.9)*.036))
    if len(voiced)<7:raise ValueError('Silent clip')
    start=max(0,(voiced[0]-5)*win); end=min(len(x),(voiced[-1]+10)*win)
    x=x[start:end].copy()
    reference=chunks[chunks>np.max(chunks)*.09]
    gain=min(.111/np.sqrt(np.mean(reference**2)),.88/np.max(np.abs(x)))
    x*=gain
    fade=min(int(sr*.007),len(x)//2)
    x[:fade]*=np.linspace(0,1,fade); x[-fade:]*=np.linspace(1,0,fade)
    return np.r_[np.zeros(int(sr*.028),np.float32),x,np.zeros(int(sr*.09),np.float32)]

def encode(path,x,sr):
    encoder=lameenc.Encoder(); encoder.set_channels(1);encoder.set_in_sample_rate(sr);encoder.set_bit_rate(80);encoder.set_quality(2)
    pcm=np.rint(x*32767).clip(-32767,32767).astype('<i2').tobytes()
    payload=encoder.encode(pcm)+encoder.flush()
    temp=path.with_suffix(f'.{os.getpid()}.part');temp.write_bytes(payload);temp.replace(path)

def inspect(path):
    wav=miniaudio.decode_file(str(path),output_format=miniaudio.SampleFormat.FLOAT32,nchannels=1,sample_rate=24000)
    x=np.asarray(wav.samples)
    if not np.isfinite(x).all() or len(x)<.21*24000 or (np.abs(x)>.008).mean()<.09 or np.max(np.abs(x))>=1.0:raise ValueError(f'Invalid audio signal: {path}')
    return x

