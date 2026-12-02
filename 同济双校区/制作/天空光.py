"""Build the display sky and independent linear HDR environment from a CC0 Radiance panorama.
Usage: python 天空光.py source.hdr output.js [more-output.js ...]
"""
import base64,gzip,io,math,re,sys
from pathlib import Path
import numpy as np
from PIL import Image

def read_rgbe(path):
    raw=Path(path).read_bytes()
    header=re.search(rb'-Y (\d+) \+X (\d+)\n',raw)
    h,w=map(int,header.groups());pos=header.end()
    image=np.empty((h,w,4),dtype=np.uint8)
    for row in image:
        if raw[pos:pos+2]!=b'\x02\x02':raise ValueError('Expected scanline RLE')
        pos+=4
        for c in range(4):
            x=0
            while x<w:
                n=raw[pos];pos+=1
                if n>128:
                    n-=128;row[x:x+n,c]=raw[pos];pos+=1
                else:
                    row[x:x+n,c]=np.frombuffer(raw,np.uint8,n,pos);pos+=n
                x+=n
    return np.ldexp((image[:,:,:3].astype('f4')+.5)/256,image[:,:,3,None].astype('i2')-128)

def build(path):
    linear=read_rgbe(path);h,w,_=linear.shape
    # Place the brightest sky patch on the azimuth of the key light.
    lum=linear[:h//2].mean(axis=2);yy,xx=np.unravel_index(np.argmax(lum),lum.shape)
    sun_u=(math.atan2(.66,-.90)/math.tau+.5)%1
    linear=np.roll(linear,round(sun_u*w-xx),axis=1)
    linear*=.64/float(np.median(lum))
    # Photographic display transform applies to the visible sky only. Keep float radiance for IBL.
    tone=np.clip((linear*(2.51*linear+.03))/(linear*(2.43*linear+.59)+.14),0,1)
    jpg=io.BytesIO();Image.fromarray((tone**(1/2.2)*255+.5).astype('uint8')).save(jpg,'JPEG',quality=93,optimize=True)
    channels=[np.asarray(Image.fromarray(linear[:,:,i]).resize((512,256),Image.Resampling.BOX)) for i in range(3)]
    env=np.ones((256,512,4),dtype='<f2')
    # The separate directional light represents direct solar irradiance. Cap its reflection peak
    # to avoid replacing window and metal detail with clipped white pixels on mobile.
    env[:,:,:3]=np.minimum(np.stack(channels,axis=2),32)
    encoded=base64.b64encode(gzip.compress(env.tobytes(),compresslevel=9,mtime=0)).decode()
    panorama=base64.b64encode(jpg.getvalue()).decode()
    script="""// Kloofendal 48d Partly Cloudy (Pure Sky), Greg Zaal & Jarod Guest, Poly Haven, CC0.
window.daylightPanorama='data:image/jpeg;base64,SKY';
window.loadCampusHDR=async function(T){
  if(!window.DecompressionStream)return null;
  const bytes=Uint8Array.from(atob('RADIANCE'),c=>c.charCodeAt(0));
  const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const tex=new T.DataTexture(new Uint16Array(buffer),512,256,T.RGBAFormat,T.HalfFloatType);
  tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace;
  tex.flipY=true;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
};
"""
    print('sky',w,h,'source peak at',xx,yy,'environment peak',float(env[:,:,:3].max()))
    return script.replace('SKY',panorama).replace('RADIANCE',encoded)
if __name__=='__main__':
    out=build(sys.argv[1])
    for dest in sys.argv[2:]:Path(dest).write_text(out)
