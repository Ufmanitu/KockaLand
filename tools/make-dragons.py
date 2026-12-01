#!/usr/bin/env python3
"""A sárkányos könyvtámasz (fej-doboz + farok-doboz) kivágása a referencia-fotóból → src/dragon-img.js
   python3 tools/make-dragons.py <foto.jpg> [elonezet-mappa]
   A fotó: a két fekete doboz a fehér háttér előtt, a könyvek között (1080×1080). A dobozok közel fekete, semleges színűek, a háttér könyvek
   meleg/krémes (r-b nagy) → szín-küszöb + kézzel követett bal körvonal (orr/fül) + simítás; a szél színe a belső (nem a háttér-) pixelekből jön (nincs világos szegély).
   Kimenet: RGBA WebP (átlátszó háttér), ×UP felskálázva; a koordináták a kivágás 1×-es pixelében (= a 3D modell egysége)."""
import sys, io, base64, json
import numpy as np, cv2
from scipy import ndimage as ndi
from PIL import Image, ImageFilter

UP = 1.5
PAD = 6

def masks(im):
    H, W = im.shape[:2]
    b, g, r = [im[:, :, i].astype(int) for i in range(3)]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); chroma = mx - mn; rb = r - b
    dark = ((mx < 85) & (rb <= 8) & (chroma < 30)).astype(np.uint8)        # fekete/szürke (a doboz és a sárkány árnyékos részei)
    neutral = ((chroma < 26) & (rb <= 6) & (mx < 215)).astype(np.uint8)    # a sárkány fényes (szürke) pontjai
    def poly(m, pts): cv2.fillPoly(m, [np.array(pts, np.int32)], 1)
    def clean(m, seed):
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        lab, n = ndi.label(m); m = (lab == lab[seed[1], seed[0]]).astype(np.uint8)
        return ndi.binary_fill_holes(m).astype(np.uint8)
    # --- fej: a bal körvonal (fül, orr, áll) kézzel követve (a háttér ott krémszínű könyv + díszes minta) ---
    x0, y0, x1, y1 = 30, 335, 472, 805
    m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = dark[y0:y1, x0:x1]
    SIL = [(116, 566), (114, 576), (108, 582), (104, 592), (101, 612), (95, 618), (85, 611), (75, 604), (66, 597), (62, 610), (59, 622), (56, 632), (49, 640), (48, 655), (49, 668), (52, 678), (56, 690), (59, 702), (62, 714), (66, 724), (74, 731), (84, 737), (94, 744), (101, 752), (108, 759), (118, 763), (130, 764), (140, 767)]
    outer = np.zeros((H, W), np.uint8); poly(outer, [(112, 330)] + SIL + [(140, 800), (472, 800), (472, 330)])
    inner = np.zeros((H, W), np.uint8); poly(inner, [(124, 497), (113, 520), (111, 560), (116, 566), (150, 565), (230, 640), (230, 480), (150, 470)])
    lower = np.zeros((H, W), np.uint8); poly(lower, SIL + [(200, 770), (200, 565)])
    m |= (neutral & inner); m &= outer; m |= lower
    head = clean(m, (200, 420))
    # --- farok ---
    x0, y0, x1, y1 = 600, 335, 1075, 860
    m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = dark[y0:y1, x0:x1]
    tail = clean(m, (700, 420))
    return head, tail

def cutout(im, mask, smooth=0.9, shift=0.6, soft=1.1):
    m = ndi.gaussian_filter(mask.astype(np.float32), smooth) > 0.5
    din = ndi.distance_transform_edt(m); dout = ndi.distance_transform_edt(~m)
    sd = np.where(m, din - 0.5, -(dout - 0.5))
    a = np.clip((sd - shift) / soft + 0.5, 0, 1)
    core = din >= 3.0
    idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    F = im[idx[0], idx[1]].astype(np.float32)
    edge = (din < 3.0) | (~m)
    col = np.where(edge[..., None], F, im.astype(np.float32))
    ys, xs = np.where(a > 0.01)
    y0, y1, x0, x1 = ys.min() - PAD, ys.max() + PAD + 1, xs.min() - PAD, xs.max() + PAD + 1
    rgba = np.dstack([col[..., ::-1], a * 255])[y0:y1, x0:x1].astype(np.uint8)   # BGR → RGB
    return rgba, (int(x0), int(y0), int(x1), int(y1))

def enc(rgba):
    im = Image.fromarray(rgba, 'RGBA')
    w, h = im.size; iw, ih = int(round(w * UP)), int(round(h * UP))
    im = im.resize((iw, ih), Image.LANCZOS)
    r, g, b, a = im.split()
    rgb = Image.merge('RGB', (r, g, b)).filter(ImageFilter.UnsharpMask(radius=1.1, percent=45, threshold=2))
    im = Image.merge('RGBA', (*rgb.split(), a))
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=88, method=6, alpha_quality=100)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), iw, ih, len(buf.getvalue())

def main(photo, prev=None):
    im = cv2.imread(photo)
    if im is None: sys.exit('nem olvasható: ' + photo)
    mh, mt = masks(im)
    out = {}
    # a doboz-téglalapok és a pontok a FOTÓ pixelében; a kivágás-koordinátákra váltjuk
    SPEC = {
        'fej':   dict(mask=mh, box=(112, 350, 366, 795), eye=(254, 565), mouth=(116, 745)),
        'farok': dict(mask=mt, box=(618, 350, 856, 780), hinge=(858, 748), tip=(858, 672)),   # tip: a farokcsúcs ablaka (x ≥, y ≥); a zsanér a doboz jobb fala mellett
    }
    for k, sp in SPEC.items():
        rgba, (x0, y0, x1, y1) = cutout(im, sp['mask'])
        src, iw, ih, nb = enc(rgba)
        w, h = x1 - x0, y1 - y0
        o = dict(w=w, h=h, iw=iw, ih=ih, box=[round((sp['box'][0] - x0) / w, 4), round((sp['box'][1] - y0) / h, 4), round((sp['box'][2] - x0) / w, 4), round((sp['box'][3] - y0) / h, 4)])
        if k == 'fej':
            o['eye'] = [round((sp['eye'][0] - x0) / w, 4), round((sp['eye'][1] - y0) / h, 4)]
            o['mouth'] = [round((sp['mouth'][0] - x0) / w, 4), round((sp['mouth'][1] - y0) / h, 4)]
        else:
            o['hinge'] = [round((sp['hinge'][0] - x0) / w, 4), round((sp['hinge'][1] - y0) / h, 4)]
            o['tip'] = [round((sp['tip'][0] - x0) / w, 4), round((sp['tip'][1] - y0) / h, 4)]
        o['src'] = src; out[k] = o
        print(k, w, h, '->', iw, ih, round(nb / 1024, 1), 'KB')
        if prev:
            a = rgba[..., 3:4] / 255.0
            for name, bg in (('dark', (42, 26, 18)), ('white', (240, 240, 240))):
                c = (rgba[..., :3] * a + np.array(bg, np.float32) * (1 - a)).astype(np.uint8)
                Image.fromarray(c).save(prev + '/' + k + '-' + name + '.png')
    js = ['/* ===== Sárkány könyvtámasz: a két doboz nyomata (a referencia-fotóból kivágva, átlátszó háttérrel) – GENERÁLT: tools/make-dragons.py =====',
          '   w,h: a kivágás mérete a fotó pixeleiben (a 3D modell egysége); iw,ih: a kép pixelmérete; box: a doboz téglalapja [x0,y0,x1,y1] a kivágás 0..1 tört részében (alja = a polc);',
          '   fej: eye / mouth = a szem és a száj (kicsi füst) helye [u,v]; farok: hinge = a farokcsúcs zsanérja, tip = a farokcsúcs-ablak bal-felső sarka (u,v) – a csúcs külön mozog. */',
          "'use strict';", '', 'const DR_ART = ' + json.dumps(out, ensure_ascii=False, separators=(', ', ': ')) + ';', '']
    open('src/dragon-img.js', 'w').write('\n'.join(js))
    print('src/dragon-img.js', round(sum(len(v['src']) for v in out.values()) / 1024, 1), 'KB')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
