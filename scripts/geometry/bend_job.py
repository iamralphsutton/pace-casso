"""One more route for a /draw job, from bend.py, beside the ones draw_job.py makes.

  python bend_job.py <lineart.png> <outdir> [--km=N]   -> <outdir>/bend.json

{ "routes": [{km, points:[[lat,lng],...], score}] }: one route, or none. The
score is eye.py's, the same scale draw_job.py ranks its picture versions on.
Drawings with lettering are left to draw_job.py. Written after the search and
again after the polish, so a run stopped half way still leaves a route.
"""
import json, math, os, subprocess, sys, time
from multiprocessing import Pool
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bend as B
import city as C

KM_LO, KM_HI = 15.0, 27.0     # the usual run
JOINS = 1.22                  # a route is about this much longer than its drawing
NODE = os.environ.get("NODE_EXE", "C:/Users/ralph/node-portable/node-v22.12.0-win-x64/node")


def trace(strokes, seats, out, pool, chunk):
    a, b = os.path.join(out, "bend_in.json"), os.path.join(out, "bend_tr.json")
    with open(a, "w") as f: json.dump([dict(H=x["pl"][2], polys=[p.tolist() for p in x["polys"]]) for x in seats], f)
    subprocess.run([NODE, os.path.join(B.HERE, "bend_trace.cjs"), a, b], check=True, env={**os.environ, "BEND_GRAPH": B.graph_file()})
    with open(b) as f: got = json.load(f)
    r = [x for x in pool.map(B.finish, [(strokes, s, t) for s, t in zip(seats, got) if t], chunksize=chunk) if x]
    return sorted(r, key=lambda x: -x["score"])


def write(strokes, found, lo, hi, out):
    """the best one whose length, after shorten(), is in range"""
    import eye
    for x in found[:25]:
        route = B.shorten(x["route"]); km = round(C.plen(route) / 1000, 1)
        if not lo <= km <= hi: continue
        s = float(np.clip(eye.likeness(eye.drawing(strokes), np.array(route), x["seat"]), 0, 1))
        tmp = os.path.join(out, "bend.json.tmp")
        with open(tmp, "w") as f:
            json.dump({"routes": [{"km": km, "score": round(s, 3), "points": [[float(C.lat[n]), float(C.lng[n])] for n in route]}]}, f)
        os.replace(tmp, os.path.join(out, "bend.json"))
        return km, s
    return None


def main():
    import oneline, simplify as Z
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    ask = next((float(a.split("=", 1)[1]) for a in sys.argv[3:] if a.startswith("--km=")), None)
    lo, hi = (KM_LO, KM_HI) if ask is None else (ask - max(1.5, .12 * ask), ask + max(1.5, .12 * ask))
    mask, letters = Z.masks_of(src)
    if letters.sum() > .05 * mask.sum(): print("lettering: left to draw_job.py"); return
    strokes = oneline.of_lineart(mask); t = time.time()
    if not strokes: print("no lines"); return
    L = sum(np.hypot(*np.diff(s, axis=0).T).sum() for s in strokes)
    Hs = (lo * 1000 / JOINS / L, hi * 1000 / JOINS / L)
    print(f"{len(strokes)} lines, half-size {Hs[0]:.0f} to {Hs[1]:.0f} m")
    with Pool(6) as pool:
        seats = B.search(strokes, Hs, bend=.08)
        found = trace(strokes, seats, out, pool, 1)
        print(f"search {time.time() - t:.0f} s:", write(strokes, found, 0 if ask is None else lo, hi, out), flush=True)
        if not found: return
        near = [[*x["pl"][:3], math.radians(x["pl"][3]), x["pl"][4]] for x in found[:3]]
        rng = (min(x[2] for x in near) * .8, max(x[2] for x in near) * 1.25); seats = []
        for seed, b in enumerate((.04, .08, .128)):
            seats += B.search(strokes, rng, near=near, nseat=600_000, keep=1500, ntop=70, bend=b, apart=.012, seed=seed, rot=12)
        found = sorted(found + trace(strokes, seats, out, pool, 4), key=lambda x: -x["score"])
        print(f"polish {time.time() - t:.0f} s:", write(strokes, found, 0 if ask is None else lo, hi, out))


if __name__ == "__main__":
    main()
