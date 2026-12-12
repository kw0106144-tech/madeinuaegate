"""Print the staging screenshots to the workflow log as small JPEGs (base64 between markers), for the owner's review report.
python3 tools/screens_to_log.py <dir> <label>. Pictures only: nothing is sent anywhere, the log is the repository's own."""
import base64, io, os, sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None  # our own full-page screenshots (the rules tab with the 167 review cards is very tall)

d, label = sys.argv[1], sys.argv[2]
if not os.path.isdir(d):
    print('no screens in', d); sys.exit(0)
for f in sorted(os.listdir(d)):
    if not f.endswith('.png'):
        continue
    try:
        im = Image.open(os.path.join(d, f)).convert('RGB')
    except Exception as e:
        print('skipped %s: %s' % (f, e)); continue
    w = (1080 if f.startswith('tree-') else 720) if im.width > 900 else im.width
    im = im.resize((w, int(im.height * w / im.width)))
    im = im.crop((0, 0, im.width, min(im.height, 5200)))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=62, optimize=True)
    print('===SCREEN %s/%s.jpg===' % (label, f[:-4]))
    print(base64.b64encode(b.getvalue()).decode())
    print('===END===')
