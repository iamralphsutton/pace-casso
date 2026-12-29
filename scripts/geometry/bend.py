"""The second route engine (Dec 27 2026): search the whole city on the GPU for
a seat, bend the drawing a little to suit the streets there, then trace each
line in one go (bend_trace.cjs). bend_job.py runs it beside draw_job.py.

On 10 random logos it had never seen, two blind reviewers preferred it to
draw_job.py's best on 6, the other way on 2. NYC only: it reads city.py's graph.
"""
import os,sys,math
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
import city as C
HERE=os.path.dirname(os.path.abspath(__file__))
CELL=12.0; NBIN=18; DMAX=160.0
def rasters():
    f=os.path.join(HERE,"bend_dirdist.npy" if C.CITY=="nyc" else f"bend_dirdist_{C.CITY}.npy")   # gitignored; made on the first run
    if os.path.exists(f): return np.load(f,mmap_mode="r")
    e=C._EG; ax,ay,bx,by=C.NX[e[:,0]],C.NY[e[:,0]],C.NX[e[:,1]],C.NY[e[:,1]]
    L=np.hypot(bx-ax,by-ay); ang=np.degrees(np.arctan2(by-ay,bx-ax))%180
    W=int((C.NX.max()+400-C.x0)/CELL)+1; H=int((C.NY.max()+400-C.y0)/CELL)+1
    n=np.maximum(1,(L/6).astype(int)); rep=np.repeat(np.arange(len(e)),n)
    t=(np.arange(len(rep))-np.repeat(np.cumsum(n)-n,n))/np.repeat(n,n)
    i=((ax[rep]+t*(bx-ax)[rep]-C.x0)/CELL).astype(int); j=((ay[rep]+t*(by-ay)[rep]-C.y0)/CELL).astype(int)
    out=np.zeros((NBIN+1,H,W),np.uint8)
    for k in range(NBIN+1):
        if k<NBIN:
            d=np.abs((ang-k*180/NBIN+90)%180-90); m=(d<=11)[rep]&(L[rep]>12)
        else: m=np.ones(len(rep),bool)
        g=np.ones((H,W),bool); g[j[m],i[m]]=False
        out[k]=np.minimum(nd.distance_transform_edt(g)*CELL,DMAX).astype(np.uint8)
    t=f+f'.{os.getpid()}.tmp.npy'; np.save(t,out); os.replace(t,f); return out
def sample(strokes,n=260):
    L=[np.hypot(*np.diff(s,axis=0).T).sum() for s in strokes]; T=sum(L); P=[];A=[];S=[]
    for k,s in enumerate(strokes):
        m=max(6,int(n*L[k]/T)); cum=np.r_[0,np.cumsum(np.hypot(*np.diff(s,axis=0).T))]
        u=(np.arange(m)+.5)/m*cum[-1]; x=np.interp(u,cum,s[:,0]); y=np.interp(u,cum,s[:,1])
        i=np.clip(np.searchsorted(cum,u)-1,0,len(s)-2); d=s[i+1]-s[i]
        P.append(np.c_[x,y]);A.append(d/np.maximum(1e-9,np.hypot(*d.T))[:,None]);S.append(np.full(m,k))
    return np.concatenate(P),np.concatenate(A),np.concatenate(S)
G=6
def search(strokes,Hs,rot=20,asp=.10,nseat=3_000_000,keep=3000,ntop=40,iters=140,seed=0,bend=.05,near=None,apart=.18):
    import torch
    dev="cuda"; torch.manual_seed(seed)
    R=torch.from_numpy(np.array(rasters())).to(dev)
    P,A,S=sample(strokes); P=torch.tensor(P,dtype=torch.float32,device=dev);A=torch.tensor(A,dtype=torch.float32,device=dev)
    nb,GH,GW=R.shape; land=torch.tensor(np.c_[C.NX[C.land],C.NY[C.land]],dtype=torch.float32,device=dev)
    ns=len(P)
    def coarse(pl):
        cx,cy,H,th,la=pl.T; c,s=torch.cos(th),torch.sin(th); ex,ey=torch.exp(la),torch.exp(-la)
        x=P[None,:,0]*(H*ex)[:,None]; y=P[None,:,1]*(H*ey)[:,None]
        wx=cx[:,None]+c[:,None]*x-s[:,None]*y; wy=cy[:,None]+s[:,None]*x+c[:,None]*y
        i=((wx-C.x0)/CELL).long(); j=((wy-C.y0)/CELL).long(); ok=(i>=0)&(i<GW)&(j>=0)&(j<GH); i=i.clamp(0,GW-1); j=j.clamp(0,GH-1)
        dx=A[None,:,0]*ex[:,None]; dy=A[None,:,1]*ey[:,None]
        a=torch.rad2deg(torch.atan2(dy,dx)+th[:,None])%180; b=torch.round(a/(180/NBIN)).long()%NBIN
        sig=(0.022*H).clamp(35,75)[:,None]
        d=R[b,j,i].float(); an=R[NBIN,j,i].float(); d=torch.where(ok,d,DMAX); an=torch.where(ok,an,DMAX)
        return (.7*torch.exp(-(d/sig)**2)+.3*torch.exp(-(an/sig)**2)-1.5*(an>100).float()).mean(1)-.0015*torch.rad2deg(th).abs()
    best=[];bs=20000
    for _ in range(nseat//bs):
        n=land[torch.randint(len(land),(bs,),device=dev)]; H=torch.empty(bs,device=dev).uniform_(math.log(Hs[0]),math.log(Hs[1])).exp()
        th=torch.empty(bs,device=dev).uniform_(-math.radians(rot),math.radians(rot)); la=torch.empty(bs,device=dev).uniform_(-asp/2,asp/2)
        if near is not None:
            q0=torch.tensor(near,dtype=torch.float32,device=dev)[torch.randint(len(near),(bs,),device=dev)]
            n=q0[:,:2]+torch.randn(bs,2,device=dev)*.05*q0[:,2:3]; H=q0[:,2]*torch.exp(torch.randn(bs,device=dev)*.06); th=q0[:,3]+torch.randn(bs,device=dev)*.05; la=(q0[:,4]+torch.randn(bs,device=dev)*.03).clamp(-asp,asp)
        pl=torch.stack([n[:,0],n[:,1],H,th,la],1); sc=coarse(pl); v,i=sc.topk(60); best.append(torch.cat([v[:,None],pl[i]],1))
    B=torch.cat(best); B=B[B[:,0].argsort(descending=True)][:keep]
    # bend: affine + a smooth 6x6 field, by gradient on the direction-distance maps
    pl=B[:,1:].clone(); n=len(pl); base=pl.clone()
    q=torch.zeros(n,5,device=dev,requires_grad=True); D=torch.zeros(n,2,G,G,device=dev,requires_grad=True)
    P0=P-P.mean(0); pp=(P0**2).sum()
    opt=torch.optim.Adam([{"params":[q],"lr":.006},{"params":[D],"lr":.0035}])
    gp=(P/1.15)[None,None].expand(n,1,ns,2)
    Rf=R.float()
    def bil(b,wx,wy):
        fx=((wx-C.x0)/CELL-.5).clamp(0,GW-2.01); fy=((wy-C.y0)/CELL-.5).clamp(0,GH-2.01); i=fx.long().detach(); j=fy.long().detach(); u=fx-i; v=fy-j
        r=lambda jj,ii:Rf[b,jj,ii]
        return (r(j,i)*(1-u)+r(j,i+1)*u)*(1-v)+(r(j+1,i)*(1-u)+r(j+1,i+1)*u)*v
    dP=.01
    def warp(Q):   # unit points -> world
        cx=base[:,0]+q[:,0]*base[:,2]; cy=base[:,1]+q[:,1]*base[:,2]; H=base[:,2]*torch.exp(q[:,2]); th=base[:,3]+q[:,3]; la=(base[:,4]+q[:,4]).clamp(-asp,asp)
        f=torch.nn.functional.grid_sample(D,(Q/1.15)[None,None].expand(n,1,len(Q),2),mode="bicubic",padding_mode="border",align_corners=True)[:,:,0].permute(0,2,1)
        x=(Q[None,:,0]+f[...,0])*(H*torch.exp(la))[:,None]; y=(Q[None,:,1]+f[...,1])*(H*torch.exp(-la))[:,None]
        c,s=torch.cos(th)[:,None],torch.sin(th)[:,None]
        return cx[:,None]+c*x-s*y, cy[:,None]+s*x+c*y, H, th, f
    for it in range(iters):
        wx,wy,H,th,f=warp(P); wx2,wy2,*_=warp(P+dP*A)
        a=torch.rad2deg(torch.atan2(wy2-wy,wx2-wx)).detach()%180; b=torch.round(a/(180/NBIN)).long()%NBIN
        sig=(0.022*H*(1.8-1.0*it/iters)).clamp(28,120)[:,None]
        qd=torch.exp(-(bil(b,wx,wy)/sig)**2); qa=torch.exp(-(bil(torch.full_like(b,NBIN),wx,wy)/sig)**2)
        sup=(.75*qd+.25*qa).mean(1)
        gx=D[:,:,:,1:]-D[:,:,:,:-1]; gy=D[:,:,1:]-D[:,:,:-1]
        stiff=(gx**2).mean((1,2,3))+(gy**2).mean((1,2,3))+.15*(D**2).mean((1,2,3))
        # the lean and stretch a person sees: rotation + shear of the whole drawing, bend included
        lean=th+(P0[None,:,0]*f[...,1]-P0[None,:,1]*f[...,0]).sum(1)/pp
        shear=(P0[None,:,0]*f[...,1]+P0[None,:,1]*f[...,0]).sum(1)/pp; stretch=(base[:,4]+q[:,4])+(P0[None,:,0]*f[...,0]-P0[None,:,1]*f[...,1]).sum(1)/pp
        obj=sup-stiff*(.05/bend)**2*220-.9*(lean.abs()-.05).clamp(min=0)-.08*lean.abs()-.5*(shear.abs()-.04).clamp(min=0)-.5*(stretch.abs()-.07).clamp(min=0)
        opt.zero_grad(); (-obj.sum()).backward(); opt.step()
    with torch.no_grad():
        wx,wy,H,th,f=warp(P); o=obj.detach().argsort(descending=True).tolist(); picked=[]
        la=(base[:,4]+q[:,4]).clamp(-asp,asp); cx=(base[:,0]+q[:,0]*base[:,2]); cy=base[:,1]+q[:,1]*base[:,2]
        V=torch.tensor(np.concatenate([C.densify(s,.02) for s in strokes]),dtype=torch.float32,device=dev); vx,vy,*_=warp(V); ln=[len(C.densify(s,.02)) for s in strokes]
        # read once: a float() per candidate from the card took 25 s of a 70 s job
        cx,cy,H,thd,la,ob,su,fm=(v.detach().cpu().numpy() for v in (cx,cy,H,torch.rad2deg(th),la,obj,sup,f.norm(dim=2).amax(1))); vx,vy=vx.cpu().numpy(),vy.cpu().numpy()
        for i in o:
            c=(float(cx[i]),float(cy[i]),float(H[i]))
            if any(math.hypot(c[0]-p["pl"][0],c[1]-p["pl"][1])<apart*c[2] and abs(math.log(c[2]/p["pl"][2]))<apart*.7 for p in picked): continue
            w=np.c_[vx[i],vy[i]]; polys=np.split(w,np.cumsum(ln)[:-1])
            picked.append(dict(obj=float(ob[i]),sup=float(su[i]),pl=c+(float(thd[i]),float(la[i])),bend=float(fm[i]),polys=polys))
            if len(picked)>=ntop: break
    return picked
def unwarp(route,pl):
    cx,cy,H,th,la=pl; c,s=math.cos(math.radians(-th)),math.sin(math.radians(-th)); x=C.NX[route]-cx; y=C.NY[route]-cy
    return np.c_[(c*x-s*y)/(H*math.exp(la)),(s*x+c*y)/(H*math.exp(-la))]
def turns(route):
    p=np.c_[C.NX[route],C.NY[route]]; d=np.diff(p,axis=0); a=np.arctan2(d[:,1],d[:,0]); t=np.abs((np.diff(a)+np.pi)%(2*np.pi)-np.pi); return int((t>math.radians(40)).sum())
def finish(args):
    strokes,c,paths=args
    import fit as F, eye
    H=c["pl"][2]; st=[]
    for s in c["polys"]:
        p=C.clean(paths[len(st)],90.)
        if len(p)<2: return None
        st.append(p)
    route,conn=F.connect(st)
    if len(route)<2: return None
    U=unwarp(route,c["pl"]); dr=eye.drawing(strokes); parts,T,kt,Rm=dr
    R=C.densify(U,.01); kr=cKDTree(R); sc={}
    dt=kr.query(T)[0]; dp=kt.query(R)[0]
    cov=float(np.exp(-(dt/.022)**2).mean()); pre=float(np.exp(-(dp/.022)**2).mean()); near=2*cov*pre/(cov+pre)
    part=min(float((kr.query(p)[0]<.035).mean()) for p in parts); rooms=1.
    if Rm:
        B=eye._rooms(eye._raster([U])); kept=[max([float((a&b).sum()/(a|b).sum()) for b in B] or [0.]) for a in Rm]; rooms=float(np.average(kept,weights=[a.sum()**.5 for a in Rm]))
    # as seen: against the upright, unbent drawing (only moved and scaled)
    X=np.concatenate([C.densify(np.array(q),.02) for q in strokes]); Y=np.concatenate(c["polys"]); mx,my=X.mean(0),Y.mean(0); k=((X-mx)*(Y-my)).sum()/((X-mx)**2).sum()
    R0=C.densify((np.c_[C.NX[route],C.NY[route]]-my)/k+mx,.01); lk=[]
    for sg in (.05,): lk.append((np.exp(-(cKDTree(R0).query(T)[0]/sg)**2).mean(),np.exp(-(kt.query(R0)[0]/sg)**2).mean()))
    look=float(2*lk[0][0]*lk[0][1]/sum(lk[0])); M=np.linalg.lstsq(X-mx,Y-my,rcond=None)[0].T; lean=float(np.degrees(np.arctan2(M[1,0]-M[0,1],M[0,0]+M[1,1])))
    ink=set()
    for q in st:
        for a,b in zip(q,q[1:]): ink.add((min(a,b),max(a,b)))
    ex={(min(a,b),max(a,b)) for a,b in zip(route,route[1:])}-ink; xl=sum(math.hypot(C.NX[a]-C.NX[b],C.NY[a]-C.NY[b]) for a,b in ex)/H
    km=C.plen(route)/1000; tk=turns(route)/(km*1000/H)   # corners per half-size of line
    return dict(score=(near+.8*look+.4*part+.2*rooms)/2.4-.010*tk-.006*max(0,abs(lean)-4)-.06*xl,look=look,lean=lean,seat=[float(my[0]-k*mx[0]),float(my[1]-k*mx[1]),float(k),0.0],extra=xl,near=near,part=part,rooms=rooms,tk=tk,km=round(km,1),pl=c["pl"],bend=c["bend"],sup=c["sup"],conn=conn,route=[int(x) for x in route],pts=[[float(C.lat[x]),float(C.lng[x])] for x in route])


def graph_file():
    """the street graph as bend_trace.cjs reads it (gitignored; made on the first run)"""
    f=os.path.join(HERE,"bend_graph.bin" if C.CITY=="nyc" else f"bend_graph_{C.CITY}.bin")
    if not os.path.exists(f):
        t=f+f".{os.getpid()}.tmp"
        with open(t,"wb") as o:
            o.write(np.array([C.N,len(C._dst)],np.int32).tobytes())
            for a,k in ((C.NX,np.float64),(C.NY,np.float64),(C._ptr,np.int32),(C._dst,np.int32),(C.INGIANT,np.uint8)): o.write(a.astype(k).tobytes())
        os.replace(t,f)
    return f


def shorten(route):
    """the same picture in fewer km: the shortest walk over every street the
    route uses (route inspection), starting and ending wherever is cheapest"""
    import networkx as nx
    w=lambda a,b: math.hypot(C.NX[a]-C.NX[b],C.NY[a]-C.NY[b])
    g=nx.Graph()
    for a,b in zip(route,route[1:]):
        if a!=b: g.add_edge(a,b,w=w(a,b))
    odd=[n for n,d in g.degree() if d%2]; m=nx.MultiGraph(g)
    if len(odd)>2:
        D={u:nx.single_source_dijkstra(g,u,weight="w") for u in odd}; k=nx.Graph()
        for i,u in enumerate(odd):
            for v in odd[i+1:]: k.add_edge(u,v,weight=D[u][0][v])
        for t in ("S","T"):                      # two crossings stay unmatched: the start and the finish
            for u in odd: k.add_edge(t,u,weight=0)
        k.add_edge("S","T",weight=1e7)
        for a,b in nx.min_weight_matching(k):
            if a in ("S","T") or b in ("S","T"): continue
            p=D[a][1][b]
            for x,y in zip(p,p[1:]): m.add_edge(x,y,w=g[x][y]["w"])
    s=next((n for n,d in m.degree() if d%2),route[0])
    path=[s]+[e[1] for e in nx.eulerian_path(m,source=s)]
    same={tuple(sorted(e)) for e in zip(path,path[1:])}=={tuple(sorted(e)) for e in g.edges()}
    return [int(x) for x in path] if same else [int(x) for x in route]
