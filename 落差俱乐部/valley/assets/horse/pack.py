"""Package Mint's CC0 Bay Horse as the same GLB bytes for browser and local HTML."""
import base64
import hashlib
from pathlib import Path
import sys

data = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(data).hexdigest() != '47cc6fa8c44b2949723bb55b2fadb984a2b3848167ce32f85b349cfd496c2335':
    raise ValueError('Expected the GLB listed in CREDITS.md')
Path(__file__).with_name('bay.js').write_text(
    '// Mint Bay Horse, CC0. See assets/horse/CREDITS.md.\n'
    'globalThis.ValleyBayGLB="' + base64.b64encode(data).decode('ascii') + '";\n',
    encoding='ascii')
