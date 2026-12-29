"""The upload, cleaned the way a person would before drawing it (Dec 29 2026).

  python tidy.py <upload> <out.png>      writes nothing when there is nothing to clean

Ralph uploaded a white face on black that had a pale bar above and below it, as
phone screenshots do. The drawing step takes the colour at the picture's edge as
the paper, so the bars became the paper and the black square the drawing. He got
a good run only after cropping, inverting and wiping the drips himself.

  * grey, white or black bars on opposite sides are cut off
  * a plain box the mark sits on becomes the paper
  * a see-through logo in white is put on black (on white it was invisible)
  * thin drips and specks around much thicker lines are wiped
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage import morphology

GREY = 24       # a bar's colour channels are this close together
STEP = 18       # ... and it differs from the picture beside it by this much (sum of channels)
FAR = 90        # ink differs from the paper by this much, as in plan.ink_parts


def load(path):
    im = Image.open(path)
    if im.mode not in ("RGBA", "LA", "P"): return np.asarray(im.convert("RGB")).astype(int), False
    a = np.asarray(im.convert("RGBA")).astype(int)
    seen = a[..., 3] > 128
    pale = seen.any() and not seen.all() and (a[seen][:, :3].min(-1) > 215).mean() > 0.9
    bg = 0 if pale else 255
    k = a[..., 3:] / 255
    return np.rint(a[..., :3] * k + bg * (1 - k)).astype(int), bool(pale)


def plain(line, share=0.985):
    """the one colour of a row or column of pixels, or None"""
    c = np.median(line, axis=0)
    return c if (np.abs(line - c).sum(-1) < 40).mean() >= share else None


def bar(a):
    """how many rows at the top are a plain grey bar with another plain colour under it, and the bar's colour"""
    c = plain(a[0])
    if c is None or np.ptp(c) > GREY: return 0, None
    for n in range(1, int(len(a) * 0.45)):
        d = plain(a[n])
        if d is None: return 0, None
        if np.abs(d - c).sum() > STEP:
            m = min(n + 3, len(a) - 1)          # past the blurred edge
            d = plain(a[m], 0.9)
            return (m, c) if d is not None and np.abs(d - c).sum() > STEP else (0, None)
    return 0, None


def paper(a):
    b = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    v, n = np.unique(b // 16, axis=0, return_counts=True)
    return np.median(b[(b // 16 == v[n.argmax()]).all(1)], axis=0)


def ink_of(a): return np.abs(a - paper(a)).sum(-1) > FAR


def cut_bars(a):
    did = False
    for _ in range(2):
        for turn in (False, True):
            b = a.transpose(1, 0, 2) if turn else a
            (t, tc), (u, uc) = bar(b), bar(b[::-1])
            if not t or not u or np.abs(tc - uc).sum() > 30: continue
            inner = b[t:len(b) - u]
            if min(inner.shape[:2]) < 40 or ink_of(inner).mean() < 0.002: continue
            a = inner.transpose(1, 0, 2) if turn else inner; did = True
    return a, did


def off_the_box(a):
    """a mark on a plain box: the box's colour becomes the paper"""
    ink = ink_of(a)
    lab, n = nd.label(ink)
    if not n: return a, False
    k = np.bincount(lab.ravel())[1:].argmax() + 1
    sl = nd.find_objects(lab)[k - 1]
    box = nd.binary_fill_holes(lab[sl] == k)
    h, w = box.shape
    if h * w < 0.15 * ink.size or min(h, w) < 40 or box.mean() < 0.93: return a, False
    if ink.sum() > 1.1 * ink[sl].sum(): return a, False      # there is more outside it
    px = a[sl]; v, c = np.unique(px[box] // 16, axis=0, return_counts=True)
    col = np.median(px[box][(px[box] // 16 == v[c.argmax()]).all(1)], axis=0)
    on = box & (np.abs(px - col).sum(-1) > FAR)
    inside = nd.binary_erosion(box, iterations=max(3, min(h, w) // 60))
    if not 0.004 < (on & inside).sum() / box.sum() < 0.5 or (np.abs(px - col).sum(-1) < 60)[box].mean() < 0.5: return a, False
    if (on & ~inside).sum() > 0.25 * on.sum(): return a, False
    out = px.copy(); out[~inside] = col
    return out, True


def wipe_drips(a):
    """paint running down from ONE closed shape: thin streaks that hang outside
    it, below its middle. At least four, and thinner than the shape's own lines:
    a jellyfish or a table keeps its legs."""
    ink = ink_of(a)
    if not 0.002 < ink.mean() < 0.5: return a, False
    full = np.ones((3, 3))
    whole = nd.binary_closing(np.pad(ink, 4), iterations=2)[4:-4, 4:-4]
    lab, n = nd.label(whole, full)
    if not n: return a, False
    size = np.bincount(lab.ravel()); size[0] = 0
    main = nd.binary_fill_holes(lab == size.argmax())
    # the closed shape itself, without anything narrow that sticks out of it
    ys, xs = np.nonzero(main); y0, x0 = ys.min(), xs.min()
    box = main[y0:ys.max() + 1, x0:xs.max() + 1]
    r = max(3, int(0.05 * np.sqrt(box.sum())))
    solid = np.zeros_like(whole)
    solid[y0:ys.max() + 1, x0:xs.max() + 1] = nd.distance_transform_edt(~(nd.distance_transform_edt(np.pad(box, 1))[1:-1, 1:-1] > r)) <= r
    if solid.sum() < 0.5 * main.sum() or (whole & solid).sum() > 0.6 * solid.sum(): return a, False
    dist = nd.distance_transform_edt(whole); sk = morphology.skeletonize(whole)
    out = whole & ~solid
    wide = float(np.median(dist[sk & nd.binary_dilation(solid, iterations=2) & ~nd.binary_erosion(solid, iterations=max(2, r // 2))]))
    if wide < 1.5: return a, False
    mid = np.nonzero(solid)[0].mean()
    lo, ln = nd.label(out, full)
    drips, area = 0, 0
    for i, sl in enumerate(nd.find_objects(lo), 1):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        part = lo[sl] == i; m = int(part.sum())
        if sl[0].start > mid and h > 3 * wide and h >= 1.5 * w and m / h < 1.8 * wide: drips += 1; area += m
        elif max(h, w) <= 6 * wide: area += m          # a drop, a speck, a rough edge
    if drips < 4 or area < 0.8 * out.sum(): return a, False
    # it does drip, so the streaks and specks inside the shape go as well
    inner = whole & solid
    core = nd.binary_dilation(nd.binary_opening(inner, morphology.disk(max(1, int(round(0.6 * wide))))), morphology.disk(1)) & inner
    tl, tn = nd.label(inner & ~core, full)
    for i, sl in enumerate(nd.find_objects(tl), 1):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if h > 4 * wide and h >= 2.5 * w: out[sl] |= tl[sl] == i
    il, n = nd.label(inner & ~out, full)
    for i, sl in enumerate(nd.find_objects(il), 1):
        part = il[sl] == i
        if part.sum() < 20 * wide ** 2 and dist[sl][part].max() <= 1.3 * wide: out[sl] |= part
    res = a.copy(); res[nd.binary_dilation(out, iterations=3) & ~nd.binary_dilation(whole & ~out, iterations=1)] = paper(a)
    # and the loose specks at the end of a brush stroke, far smaller than an eye
    # (on the full-strength paint: a grey smudge can tie a speck to the stroke)
    far = np.abs(res - paper(a)).sum(-1); left, n = nd.label(far > far.max() / 2, full)
    few = np.bincount(left.ravel()) < 4 * wide ** 2; few[0] = False
    big = (left > 0) & ~few[left]
    res[nd.binary_dilation(few[left], iterations=3) & ~nd.binary_dilation(big, iterations=1)] = paper(a)
    return res, True


def tidy(path):
    a, pale = load(path)
    a, bars = cut_bars(a)
    a, box = off_the_box(a)
    a, drips = wipe_drips(a)
    did = [n for n, on in (("white logo on black", pale), ("bars cut", bars), ("box off", box), ("drips wiped", drips)) if on]
    return a, did


if __name__ == "__main__":
    import simplify as Z
    src, out = sys.argv[1], sys.argv[2]
    if Z.is_photo(src): print("a photo, left alone"); sys.exit()
    a, did = tidy(src)
    print(", ".join(did) or "nothing to clean")
    if did: Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(out)
