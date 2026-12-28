"""One line per stroke: the upload as the drawing bend.py likes best (Dec 27 2026).
simplify.py traces both sides of a thick line; this draws it once, turns the
white gap between two parts into a line, and makes eyes big enough to plot.

  python oneline.py <upload> <out.png> [--not=other.png,other2.png]

Writes nothing when the picture is a photo. When the drawing says the same as
one of --not, <out>.same.txt names that file instead. Shown first, before
simplify.py's drawings (Dec 27).
"""
import os,sys
import numpy as np, cv2
from scipy import ndimage as nd
from skimage.morphology import skeletonize
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import plan as P, simplify as Z
N=22; B=24        # N street blocks across the drawing, B pixels per block
MAX_LINES=24; MAX_BLOCKS=260     # more than this is a scribble on the streets
def ell(r): r=int(round(r)); return cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def smooth(p,closed,tol):
    q=cv2.approxPolyDP(p.astype(np.float32).reshape(-1,1,2),tol,closed).reshape(-1,2)
    if len(q)<3: return np.vstack([q,q[:1]]) if closed else q
    out=[]; n=len(q)
    for i in range(n):
        if not closed and i in(0,n-1): out.append(q[i]); continue
        a,b,c=q[i-1],q[i],q[(i+1)%n]; u,v=b-a,c-b
        ang=np.degrees(np.arccos(np.clip(u@v/(np.linalg.norm(u)*np.linalg.norm(v)+1e-9),-1,1)))
        out+= [b] if ang>60 else [b-.25*u,b+.25*v]
    if closed: out.append(out[0])
    return np.array(out)
def lines(thin,minlen):
    """centre lines of a thin mask, straight through junctions, short spurs removed"""
    sk=skeletonize(thin); K=np.ones((3,3)); 
    def walk(sk):
        nb=nd.convolve(sk.astype(int),K.astype(int),mode="constant")*sk-sk; J=sk&(nb>2); seg=sk&~nd.binary_dilation(J,K)
        lab,n=nd.label(seg,K); segs=[]
        for i in range(1,n+1):
            pts=np.argwhere(lab==i); S=set(map(tuple,pts)); 
            nbr=lambda p:[(p[0]+a,p[1]+b) for a in(-1,0,1) for b in(-1,0,1) if (a or b) and (p[0]+a,p[1]+b) in S]
            e=[p for p in S if len(nbr(p))<=1]; p=e[0] if e else next(iter(S)); path=[p]; S.discard(p)
            while True:
                q=nbr(path[-1])
                if not q: break
                q=min(q,key=lambda z:abs(z[0]-path[-1][0])+abs(z[1]-path[-1][1])); path.append(q); S.discard(q)
            segs.append([np.array(path)[:,::-1].astype(float),not e])
        return segs,J
    segs,J=walk(sk); jl,jn=nd.label(nd.binary_dilation(J,K),K); jc=np.array(nd.center_of_mass(jl>0,jl,range(1,jn+1))).reshape(-1,2)[:,::-1]
    out=[]; ends={}
    for s,cl in segs:
        if cl and len(s)>8 and np.hypot(*(s[0]-s[-1]))<4: out.append((s,True)); continue
        t=[None,None]
        for k in(0,-1):
            if len(jc):
                d=np.hypot(*(jc-s[k]).T); j=d.argmin()
                if d[j]<8: t[k]=int(j)
        if len(s)<minlen and (t[0] is None)!=(t[1] is None): continue
        if t[0] is not None: s=np.vstack([jc[t[0]],s])
        if t[1] is not None: s=np.vstack([s,jc[t[1]]])
        out.append((s,False)); 
        for k in(0,1):
            if t[k-0 if k==0 else -1] is not None: ends.setdefault(t[0 if k==0 else -1],[]).append((len(out)-1,k))
    # join the straightest pairs at each junction
    P_=[list(x) for x in out]; alias=list(range(len(P_)))
    link={}
    for j,L in ends.items():
        def dr(e):
            s=out[e[0]][0]; m=min(len(s)-1,B); return (s[m]-s[0] if e[1]==0 else s[-1-m]-s[-1])
        L=list(L)
        while len(L)>1:
            best=min(((a,b) for i,a in enumerate(L) for b in L[i+1:]),key=lambda z:(dr(z[0])@dr(z[1]))/(np.linalg.norm(dr(z[0]))*np.linalg.norm(dr(z[1]))+1e-9))
            c=(dr(best[0])@dr(best[1]))/(np.linalg.norm(dr(best[0]))*np.linalg.norm(dr(best[1]))+1e-9)
            if c>-.5 or best[0][0]==best[1][0]: break
            link[best[0]]=best[1]; link[best[1]]=best[0]; L.remove(best[0]); L.remove(best[1])
    used=set(); res=[(s,c) for s,c in out if c]
    order=[i for i in range(len(out)) if not out[i][1]]; order.sort(key=lambda i:((i,0) in link)+((i,1) in link))
    for i in order:
        if i in used: continue
        e=0 if (i,0) not in link else 1; cur=(i,e); path=[]
        while True:
            used.add(cur[0]); s=out[cur[0]][0]; path.append(s if cur[1]==0 else s[::-1]); nx=link.get((cur[0],1-cur[1]))
            if nx is None or nx[0] in used: break
            cur=nx
        s=np.vstack(path); res.append((s,len(s)>4*B and np.hypot(*(s[0]-s[-1]))<.5*B))
    return [r for r in res if len(r[0])>=minlen]
def draw(m):
    """a filled mark (mask) -> its lines, in blocks*B pixels"""
    m=np.asarray(m)>0; ys,xs=np.nonzero(m); m=m[ys.min():ys.max()+1,xs.min():xs.max()+1]
    s=N*B/max(m.shape); m=cv2.resize(m.astype(np.float32),None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC); pad=3*B; m=(np.pad(m,pad)>.5).astype(np.uint8)
    out=[]; t=.8*B      # thinner than 1.6 blocks = a line
    # small separate marks and small holes: grown to a plottable loop, or dropped
    def marks(x,lo,hi):
        lab,n=nd.label(x); keep=x.copy(); mk=[]
        for i in range(1,n+1):
            a=(lab==i); ar=a.sum()/B**2; yy,xx=np.nonzero(a); w=max(np.ptp(yy),np.ptp(xx))/B
            if ar<hi and w<2.6 and ar>.45*np.pi/4*w*w:
                keep[a]=0
                if ar>lo: mk.append((xx.mean(),yy.mean(),max(1.0,np.sqrt(ar/np.pi))*B))
        return keep,mk
    m,mk=marks(m,.12,3.0)
    outer=nd.binary_fill_holes(m); hole=(outer&(m==0)).astype(np.uint8); h2,mk2=marks(hole,.25,3.0); m=(m|(hole&(1-h2))).astype(np.uint8)
    mk=[k for k in mk+mk2]
    core=cv2.morphologyEx(m,cv2.MORPH_OPEN,ell(t)); core=cv2.morphologyEx(core,cv2.MORPH_OPEN,ell(t))
    lab,n=nd.label(core); 
    for i in range(1,n+1):
        if (lab==i).sum()<5*B*B: core[lab==i]=0
    solid=core.sum()>.35*m.sum()
    if solid:
        body=cv2.morphologyEx(m,cv2.MORPH_CLOSE,ell(.28*B)); gap=(body&(1-m)).astype(np.uint8)
        near=cv2.dilate(core,ell(1.0*B)); b2=(body&near)|cv2.morphologyEx(body,cv2.MORPH_OPEN,ell(.35*B)); lab,n=nd.label(b2)
        c,_h=cv2.findContours(b2.astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
        for q in c:
            if cv2.contourArea(q)>1.6*B*B: out.append((q.reshape(-1,2).astype(float),True))
        inside=cv2.erode(cv2.morphologyEx(b2.astype(np.uint8),cv2.MORPH_CLOSE,ell(B)),ell(.35*B)); g=gap&inside
        g=cv2.dilate(g,ell(2)); out+=lines(g>0,1.8*B); rest=m&(1-cv2.dilate(b2.astype(np.uint8),ell(3)))
        out+=lines(rest>0,1.8*B)
    else: out+=lines(cv2.morphologyEx(m,cv2.MORPH_CLOSE,ell(.2*B))>0,1.2*B)
    # loose ends close to another line are drawn up to it
    allp=[p for p,_ in out]
    for i,(p,c) in enumerate(out):
        if c: continue
        oth=[q for j,q in enumerate(allp) if j!=i]
        if not oth: continue
        o=np.vstack(oth); p=p.copy()
        for e in (0,-1):
            d=np.hypot(*(o-p[e]).T); j=d.argmin()
            if 0<d[j]<1.3*B: p=np.vstack([o[j],p]) if e==0 else np.vstack([p,o[j]])
        out[i]=(p,c)
    st=[smooth(p,c,.22*B) for p,c in out]
    a=np.linspace(0,2*np.pi,13); st+=[np.c_[x+r*np.cos(a),y+r*np.sin(a)] for x,y,r in mk]
    return st


def of_lineart(mask):
    """a (touched-up) line drawing -> its lines in unit coordinates, y up"""
    ys,xs=np.nonzero(mask); m=mask[ys.min():ys.max()+1,xs.min():xs.max()+1]; s=N*B/max(m.shape); p=2*B
    m=np.pad(cv2.resize(m.astype(np.float32),None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LINEAR),p)>.35
    st=[smooth(q,c,.22*B) for q,c in lines(cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,ell(.12*B))>0,1.0*B)]
    st=[x for x in st if len(x)>1]
    if not st: return []
    A=np.vstack(st); c=(A.min(0)+A.max(0))/2; h=(A.max(0)-A.min(0)).max()/2
    return [((x-c)/h)*[1,-1] for x in st]


def same(a,b):
    """two line drawings whose lines lie on each other"""
    r=int(.35*Z.HI/N); A,B_=(nd.binary_dilation(x,iterations=r) for x in (a,b))
    return min((a&B_).sum()/max(a.sum(),1),(b&A).sum()/max(b.sum(),1))>=.97


def main():
    src,out=sys.argv[1],sys.argv[2]
    others=next((a.split("=",1)[1].split(",") for a in sys.argv[3:] if a.startswith("--not=")),[])
    # the upload without its words, when simplify.py took them off (Dec 28)
    bare=os.path.join(os.path.dirname(out),"lineart.picture.png")
    if os.path.exists(bare): src=bare
    if Z.is_photo(src): print("a photo, left alone"); return
    mask,_=P.ink_parts(src); st=draw(mask)
    L=sum(np.hypot(*np.diff(x,axis=0).T).sum() for x in st)/B
    print(f"{len(st)} lines, {L:.0f} blocks")
    if not st or len(st)>MAX_LINES or L>MAX_BLOCKS: print("too much for the streets, left out"); return
    A=np.vstack(st); c=(A.min(0)+A.max(0))/2; k=Z.HI*.92/(A.max(0)-A.min(0)).max()
    tmp=out+".tmp.png"; Z.render([((x-c)*k+Z.HI/2)[:,::-1] for x in st]).save(tmp)
    twin=next((o for o in others if o and os.path.exists(o) and same(Z.masks_of(tmp)[0],Z.masks_of(o)[0])),None)
    if twin:
        os.remove(tmp); print("the same as",os.path.basename(twin))
        with open(out+".same.txt","w") as f: f.write(os.path.basename(twin))
        return
    os.replace(tmp,out); print("drawn")


if __name__=="__main__": main()
