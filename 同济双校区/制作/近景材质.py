"""Build editable glTF material layers from a generated four-swatch albedo atlas."""
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SURFACES = {
    # swatch quadrant, target sRGB, nominal roughness, metallic, physical width/height in metres
    'facebrick': (0, (157, 96, 72), .85, .0, (1.25, 1.25)),
    'cutstone': (1, (195, 189, 170), .76, .0, (1.55, 1.55)),
    'terracotta': (2, (153, 83, 65), .84, .0, (2.8, 2.8)),
    'brushed': (3, (182, 187, 185), .39, .70, (1.25, 1.25)),
    'patina': (3, (144, 155, 151), .59, .47, (2., 2.)),
    'faircrete': (1, (203, 203, 190), .79, .0, (2., 2.)),
}
FACADES = {'brick','stone','white','slate','glass','pink','dorm','shop'}

@lru_cache(maxsize=4)
def swatch(index):
    with Image.open(Path(__file__).parent/'表面样张'/'校园材质原图.png') as atlas:
        w,h=atlas.size
        x=(index%2)*w//2; y=(index//2)*h//2
        crop=atlas.crop((x+3,y+3,x+w//2-3,y+h//2-3)).convert('RGB')
        return np.asarray(crop.resize((512,512),Image.Resampling.LANCZOS),dtype=float)/255

def image(array):
    return Image.fromarray((np.clip(array,0,1)*255+.5).astype('uint8'))

def layers(color,height,rough,metal):
    # Heights and roughness are artistic estimates. Normal Y uses the glTF convention.
    dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*.5
    dy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*.5
    normal=np.stack((-dx,dy,np.ones_like(dx)),axis=2)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    packed=np.stack((np.ones_like(dx),np.broadcast_to(rough,dx.shape),np.broadcast_to(metal,dx.shape)),axis=2)
    return image(color),image(normal*.5+.5),image(packed)

@lru_cache(maxsize=32)
def surface(name):
    index,tint,rough,metal,_=SURFACES[name]
    raw=swatch(index); lum=raw.mean(axis=2); deviation=lum-lum.mean()
    amp=.54 if name=='faircrete' else .78 if name=='cutstone' else .93
    color=np.array(tint)/255+(raw-raw.mean(axis=(0,1)))*amp
    height=deviation*(6 if index==0 else 2.7 if index==1 else 4 if index==2 else 2)
    if index==0:
        # Desaturated bright mortar joints sit below the red fired-clay faces.
        mortar=np.clip((.20-(raw[:,:,0]-raw[:,:,2]))*6,0,1)
        height-=mortar*1.7
    return layers(color,height,rough-deviation*.32,metal)

@lru_cache(maxsize=16)
def facade_layers(name,base):
    # 'base' is a serialized 128px facade layout. Keep its pane/sash rhythm in UV space.
    from io import BytesIO
    with Image.open(BytesIO(base)) as im: original=im.convert('RGB')
    arr=np.asarray(original.resize((512,512),Image.Resampling.NEAREST),dtype=float)/255
    r,g,b=np.moveaxis(arr,2,0)
    pane=(b>r+.004)&(g>=r+.008)
    brick=name in ('brick','dorm','pink')
    raw=swatch(0 if brick else 1); detail=raw-raw.mean(axis=(0,1));lum=detail.mean(axis=2)
    mortar=~pane
    albedo=arr+detail*mortar[:,:,None]*(.76 if brick else .36)
    y,x=np.indices(pane.shape)
    variation=.013*np.sin(y/512*3.14)+.01*np.cos((x+.24*y)*.08)
    albedo+=variation[:,:,None]*pane[:,:,None]
    paneheight=np.asarray(image(pane.astype(float)).filter(ImageFilter.GaussianBlur(1.8)),dtype=float)/255
    height=lum*mortar*(3.2 if brick else 1.3)-paneheight*1.9
    rough=np.where(pane,.21+.07*y/512,.81-lum*.24)
    return layers(albedo,height,rough,np.where(pane,.17,.015))

GRASSES={'lawn':(111,126,80),'meadow':(123,134,85),'garden':(98,119,72)}

@lru_cache(maxsize=3)
def grass_layers(name):
    folder=Path(__file__).parent/'表面样张'/'实测草地'
    def read(label):
        with Image.open(folder/(label+'.jpg')) as im:
            return np.asarray(im.convert('RGB').resize((512,512),Image.Resampling.LANCZOS),dtype=float)/255
    photo=read('颜色')
    albedo=np.array(GRASSES[name])/255+(photo-photo.mean(axis=(0,1)))*.77
    return image(albedo),image(read('法线')),image(read('遮蔽粗糙金属'))
