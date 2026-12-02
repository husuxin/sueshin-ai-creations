"""Prepare local textures for the gate and historic library in the detailed street scene."""
import base64,io,json,sys
from pathlib import Path
from PIL import Image
import numpy as np
from 建模 import shared,HERE
from 近景材质 import surface
output=HERE.parents[1]/'assets'/'地标材质.js'
def jpeg(im):
    out=io.BytesIO();im.save(out,format='JPEG',quality=91,subsampling=0)
    return 'data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode()
material={}
for name in ['facebrick','cutstone','brushed','faircrete']:
    color,normal,orm=surface(name)
    # Neutral diffuse carries chipped edge / grain contrast. Individual mesh tints restore brick colours.
    gray=np.asarray(color.convert('L'),dtype=float)
    neutral=Image.fromarray(np.uint8(np.clip(222+(gray-gray.mean())*1.15,0,255)))
    material[name]=dict(map=jpeg(neutral),normal=jpeg(normal),orm=jpeg(orm))
output.write_text('window.campusSurfaceMaps='+json.dumps(material,separators=(',',':'))+';')
