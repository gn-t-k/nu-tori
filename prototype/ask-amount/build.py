"""source.html に写真を埋め込んで index.html を作る。python3 build.py"""
import base64, io, pathlib
from PIL import Image
here = pathlib.Path(__file__).parent; repo = here.parents[1]
def uri(p):
    im = Image.open(repo / p).convert("RGB"); im.thumbnail((620, 620)); b = io.BytesIO(); im.save(b, "JPEG", quality=80)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()
s = (here / "source.html").read_text()
s = s.replace("@@CURRY@@", uri("ios/NuTori/Assets.xcassets/CurryRice.imageset/curry-rice.jpg")).replace("@@OYAKO@@", uri("server/e2e/photos/oyakodon.jpg"))
(here / "index.html").write_text(s)
