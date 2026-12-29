"""Up to three more routes for a /draw job, from bend.py, beside the ones draw_job.py makes.

  python bend_job.py <lineart.png> <outdir>   -> <outdir>/bend.json

{ "routes": [{km, points:[[lat,lng],...], score}] }: the best of 20 to 27 km,
of 12.5 to 17.5 km and of 5.5 to 9.7 km (3.4 to 6 miles, Dec 29). The score is eye.py's, the same scale draw_job.py ranks its picture versions on.
Drawings with lettering are left to draw_job.py. Written after the search and
again after the polish, so a run stopped half way still leaves a route.
"""
import json, math, os, subprocess, sys, time
from multiprocessing import Pool
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bend as B
import city as C

BANDS = ((20.0, 27.0), (12.5, 17.5), (5.5, 9.7))   # a long one, a shorter one and one most people can run, km
JOINS = 1.22                  # a route is about this much longer than its drawing
NODE = os.environ.get("NODE_EXE", "C:/Users/ralph/node-portable/node-v22.12.0-win-x64/node")


def trace(strokes, seats, out, pool, chunk):
    a, b = os.path.join(out, "bend_in.json"), os.path.join(out, "bend_tr.json")
    with open(a, "w") as f: json.dump([dict(H=x["pl"][2], polys=[p.tolist() for p in x["polys"]]) for x in seats], f)
    subprocess.run([NODE, os.path.join(B.HERE, "bend_trace.cjs"), a, b], check=True, env={**os.environ, "BEND_GRAPH": B.graph_file()})
    with open(b) as f: got = json.load(f)
    r = [x for x in pool.map(B.finish, [(strokes, s, t) for s, t in zip(seats, got) if t], chunksize=chunk) if x]
    return sorted(r, key=lambda x: -x["score"])


def pick(strokes, found, lo, hi):
    """the best one whose length, after shorten(), is in range"""
    import eye
    n = 0
    for x in found:
        if not lo * .8 <= x["km"] <= hi * 1.35: continue      # shorten() takes off up to a quarter
        n += 1
        if n > 25: break
        route = B.shorten(x["route"]); km = round(C.plen(route) / 1000, 1)
        if not lo <= km <= hi: continue
        s = float(np.clip(eye.likeness(eye.drawing(strokes), np.array(route), x["seat"]), 0, 1))
        return {"km": km, "score": round(s, 3), "fit": round(x["score"], 3), "points": [[float(C.lat[n]), float(C.lng[n])] for n in route]}
    return None


def write(strokes, found, out, had=()):
    """had: the routes written before, one per band. The polish may add but never lose: with many new
    candidates just over a band's length, the short one found earlier was not looked at again (Dec 29)"""
    best = []
    for i, b in enumerate(BANDS):
        both = [r for r in (pick(strokes, found, *b), had[i] if had else None) if r]
        best.append(max(both, key=lambda r: r["score"]) if both else None)
    routes = [r for r in best if r]
    tmp = os.path.join(out, "bend.json.tmp")
    with open(tmp, "w") as f: json.dump({"routes": routes}, f)
    os.replace(tmp, os.path.join(out, "bend.json"))
    return best


def said(best): return [(r["km"], r["score"], r["fit"]) for r in best if r]


def main():
    import oneline, simplify as Z
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    mask, letters = Z.masks_of(src)
    if letters.sum() > .05 * mask.sum(): print("lettering: left to draw_job.py"); return
    strokes = oneline.of_lineart(mask); t = time.time()
    if not strokes: print("no lines"); return
    L = sum(np.hypot(*np.diff(s, axis=0).T).sum() for s in strokes)
    with Pool(6) as pool:
        seats = []
        for lo, hi in BANDS: seats += B.search(strokes, (lo * 1000 / JOINS / L, hi * 1000 / JOINS / L), bend=.08)
        found = trace(strokes, seats, out, pool, 1)
        first = write(strokes, found, out)
        print(f"search {time.time() - t:.0f} s:", said(first), flush=True)
        seats = []
        for lo, hi in BANDS:
            near = [[*x["pl"][:3], math.radians(x["pl"][3]), x["pl"][4]] for x in found if lo * .9 <= x["km"] <= hi * 1.2][:3]
            if not near: continue
            rng = (min(x[2] for x in near) * .85, max(x[2] for x in near) * 1.15)
            for seed, b in enumerate((.04, .08, .128)):
                seats += B.search(strokes, rng, near=near, nseat=600_000, keep=1500, ntop=45, bend=b, apart=.012, seed=seed, rot=12)
        found = sorted(found + (trace(strokes, seats, out, pool, 4) if seats else []), key=lambda x: -x["score"])
        print(f"polish {time.time() - t:.0f} s:", said(write(strokes, found, out, first)), flush=True)


if __name__ == "__main__":
    main()
