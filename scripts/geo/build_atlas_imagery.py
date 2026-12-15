"""
Builds the Atlas map's muted satellite and night layers (public/atlas/*.jpg) from NASA GIBS.

Sources, both NASA and in the public domain: Blue Marble Next Generation (day, 500 m) and
VIIRS Black Marble 2016 (night lights, 500 m), via the GIBS WMS in EPSG:4326
(https://gibs.earthdata.nasa.gov). Each layer is muted (less colour, darker, blended into the
map's background) so the vector map on top stays readable; the globe is reprojected
orthographically around GLOBE_CENTER, which components/atlas/projection.ts must match.

  python3 scripts/geo/build_atlas_imagery.py
Needs numpy and Pillow.
"""
import io, os, urllib.request
import numpy as np
from PIL import Image, ImageEnhance

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'atlas')
os.makedirs(OUT, exist_ok=True)
WMS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&CRS=EPSG:4326&FORMAT=image/jpeg'
LAYERS = {'day': 'BlueMarble_NextGeneration', 'night': 'VIIRS_Black_Marble'}
BG = np.array([20, 27, 33], np.float32)  # the map card's background, #141B21
GLOBE_CENTER = (10, 38)  # lon, lat at the globe's centre
GLOBE_SIZE = 1000
# lon0, lat0, lon1, lat1, width, height
CROPS = {'europe': (-60, 24, 82, 76, 3550, 1300), 'germany': (-6, 44, 27, 58, 3630, 1540)}  # wide enough for a wide desktop frame


def fetch(layer, lon0, lat0, lon1, lat1, w, h):
    url = f'{WMS}&LAYERS={layer}&BBOX={lat0},{lon0},{lat1},{lon1}&WIDTH={w}&HEIGHT={h}'
    with urllib.request.urlopen(url, timeout=120) as r:
        return np.asarray(Image.open(io.BytesIO(r.read())).convert('RGB'))


def mute(rgb, kind):
    im = Image.fromarray(rgb)
    if kind == 'day':
        im = ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(0.4)).enhance(0.62)
        keep = 0.78
    else:
        im = ImageEnhance.Color(im).enhance(0.55)
        keep = 0.85
    a = np.asarray(im, np.float32)
    return (a * keep + BG * (1 - keep)).clip(0, 255).astype(np.uint8)


def save(arr, name):
    path = os.path.join(OUT, name)
    Image.fromarray(arr).save(path, quality=72, optimize=False, progressive=True)
    print(name, os.path.getsize(path))


def globe(src):
    H, W = src.shape[:2]
    N = GLOBE_SIZE; R = N / 2 - 1; c = N / 2
    lam0, phi0 = np.radians(GLOBE_CENTER[0]), np.radians(GLOBE_CENTER[1])
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) + 0.5
    X = (x - c) / R; Y = -(y - c) / R
    rho = np.sqrt(X ** 2 + Y ** 2); inside = rho <= 1
    cc = np.arcsin(np.clip(rho, 0, 1)); sinc, cosc = np.sin(cc), np.cos(cc)
    with np.errstate(invalid='ignore', divide='ignore'):
        phi = np.arcsin(np.clip(cosc * np.sin(phi0) + np.where(rho > 0, Y * sinc * np.cos(phi0) / rho, 0), -1, 1))
        lam = lam0 + np.arctan2(X * sinc, rho * np.cos(phi0) * cosc - Y * np.sin(phi0) * sinc)
    lon = (np.degrees(lam) + 180) % 360 - 180; lat = np.degrees(phi)
    px = ((lon + 180) / 360 * W).astype(int).clip(0, W - 1); py = ((90 - lat) / 180 * H).astype(int).clip(0, H - 1)
    out = src[py, px].astype(np.float32)
    shade = 0.6 + 0.4 * np.sqrt(np.clip(1 - rho ** 2, 0, 1))
    out = out * shade[..., None]
    edge = np.clip((1 - rho) * R, 0, 1)[..., None]  # one pixel of anti-aliasing at the limb
    out = out * edge + BG * (1 - edge)
    out[~inside] = BG
    return out.clip(0, 255).astype(np.uint8)


for kind, layer in LAYERS.items():
    world = mute(fetch(layer, -180, -90, 180, 90, 4096, 2048), kind)
    save(globe(world), f'globe-{kind}.jpg')
    for name, (lon0, lat0, lon1, lat1, w, h) in CROPS.items():
        save(mute(fetch(layer, lon0, lat0, lon1, lat1, w, h), kind), f'{name}-{kind}.jpg')
