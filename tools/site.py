# The real place, from open map data (C) OpenStreetMap contributors, ODbL. Writes src/data/site.js.
# Game frame: x+ = west (Highway 2, the fields), z+ = north. Rotated so the mall's walls lie on the axes.
# usage: py -X utf8 tools/site.py  (reads osm/map.json, draws osm/site.png)
import json, math, sys
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageDraw
OSM='osm/map.json'; OUT='src/data/site.js'
LA0,LO0,TH=32.1480855,34.8046248,math.radians(20.788718492666572)
E={e['id']:e for e in json.load(open(OSM,encoding='utf-8'))['elements'] if e['type']=='way'}
def gm(p):
    e=(p['lon']-LO0)*math.cos(math.radians(LA0))*111320; n=(p['lat']-LA0)*110900
    return (-(e*math.cos(TH)-n*math.sin(TH)), e*math.sin(TH)+n*math.cos(TH))
W=lambda i:[gm(p) for p in E[i]['geometry']]
r1=lambda v:round(float(v),2)
# ---------------------------------------------------------------- buildings
MALL={1228721318:('spine',13.0),1228721320:('island',12.6),1228721323:('midN',12.6),1228721321:('mid',12.6),1228721319:('midS',12.6),1228721322:('eastS',12.6),1228721325:('east',12.6),1228721317:('tower',14.0)}
def snap(P):
    if P[0]==P[-1]: P=P[:-1]
    n=len(P); P=[list(p) for p in P]; ax=[]
    for i in range(n):
        a,b=P[i],P[(i+1)%n]; dx,dz=abs(b[0]-a[0]),abs(b[1]-a[1]); ax.append('x' if dx<dz*0.12 else 'z' if dz<dx*0.12 else None)
    for i in range(n):            # a wall along z has one x, a wall along x has one z
        j=(i+1)%n; k=0 if ax[i]=='x' else 1 if ax[i]=='z' else None
        if k is None: continue
        m=(P[i][k]+P[j][k])/2; P[i][k]=P[j][k]=m
    for i in range(n):            # (second pass settles the shared corners)
        j=(i+1)%n; k=0 if ax[i]=='x' else 1 if ax[i]=='z' else None
        if k is not None: P[j][k]=P[i][k]
    Q=[]                          # drop points that no longer turn
    for i in range(n):
        a,b,c=P[i-1],P[i],P[(i+1)%n]
        if abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>0.05: Q.append(b)
    s=sum(Q[i-1][0]*Q[i][1]-Q[i][0]*Q[i-1][1] for i in range(len(Q)))
    return Q if s>0 else Q[::-1]  # one winding for all: walking the edge, the outside is on the right
def inside(P,x,z):
    c=False
    for i in range(len(P)):
        (x1,z1),(x2,z2)=P[i-1],P[i]
        if (z1>z)!=(z2>z) and x<(x2-x1)*(z-z1)/(z2-z1)+x1: c=not c
    return c
def boxes(P,step=3.0):            # axis-aligned slices: exact for straight walls, thin steps for slanted ones
    zs=sorted({round(p[1],2) for p in P}); cut=[zs[0]]
    for a,b in zip(zs,zs[1:]):
        slant=any(abs(P[i-1][0]-P[i][0])>0.3 and abs(P[i-1][1]-P[i][1])>0.3 and min(P[i-1][1],P[i][1])<b-0.01 and max(P[i-1][1],P[i][1])>a+0.01 for i in range(len(P)))
        k=max(1,math.ceil((b-a)/step)) if slant else 1; cut+=[a+(b-a)*(i+1)/k for i in range(k)]
    out=[]
    for a,b in zip(cut,cut[1:]):
        if b-a<0.02: continue
        m=(a+b)/2; xs=sorted((P[i-1][0]+(P[i][0]-P[i-1][0])*(m-P[i-1][1])/(P[i][1]-P[i-1][1])) for i in range(len(P)) if (P[i-1][1]>m)!=(P[i][1]>m))
        for x0,x1 in zip(xs[::2],xs[1::2]):
            for q in out:
                if abs(q[3]-a)<0.02 and abs(q[0]-x0)<0.03 and abs(q[1]-x1)<0.03: q[3]=b; break
            else: out.append([x0,x1,a,b])
    return [[r1(v) for v in q] for q in out]
B=[]
for i,(k,h) in MALL.items(): B.append(dict(id=k,h=h,p=snap(W(i))))
B.append(dict(id='cinema',h=19.0,p=snap(W(37986452))))
for i,k,h in ((1021305705,'fuel',6.2),(1021305704,'wash1',5.0),(1021305708,'wash2',4.5),(1021305706,'kiosk',4.5),(1021305707,'kiosk2',3.6),(905064908,'grill',5.0),(1320045385,'hall',8.0)): B.append(dict(id=k,h=h,p=snap(W(i))))
for b in B:
    if b['id']=='tower': b['p']=snap([(-82,96.5),(-47.4,96.5),(-47.4,147.9),(-73.5,147.9),(-82,139)])   # stands back from the road and the roundabout
    b['b']=boxes(b['p'])
# ---------------------------------------------------------------- walls: which way each looks and what it faces
mall=[b for b in B if b['id'] in dict(MALL.values())]
walls=[]
for b in mall:
    P=b['p']; n=len(P)
    for i in range(n):
        a,c=P[i],P[(i+1)%n]; L=math.hypot(c[0]-a[0],c[1]-a[1])
        if L<0.6: continue
        t=((c[0]-a[0])/L,(c[1]-a[1])/L); nx,nz=t[1],-t[0]       # outward
        mx,mz=(a[0]+c[0])/2,(a[1]+c[1])/2; gap=99
        for s in np.arange(1,60,0.5):
            if any(inside(q['p'],mx+nx*s,mz+nz*s) for q in mall): gap=float(s); break
        face='in' if gap<46 else 'west' if nx>0.6 else 'east' if nx<-0.6 else 'north' if nz>0 else 'south'
        walls.append(dict(b=b['id'],a=[r1(a[0]),r1(a[1])],c=[r1(c[0]),r1(c[1])],n=[round(nx,4),round(nz,4)],L=r1(L),gap=gap,f=face))
# ---------------------------------------------------------------- ground: painted, then traced back to clean outlines
X0,X1,Z0,Z1=-330,150,-262,412; S=5                      # 5 px a metre
im=Image.new('L',((X1-X0)*S,(Z1-Z0)*S),0); g=ImageDraw.Draw(im); T=lambda q:((q[0]-X0)*S,(q[1]-Z0)*S)
NAT,ASP,PAVE,BED=0,1,2,3
def line(P,w,c):
    P=[T(p) for p in P]; g.line(P,fill=c,width=round(w*S),joint='curve'); r=w*S/2
    for x,z in P: g.ellipse([x-r,z-r,x+r,z+r],fill=c)
poly=lambda P,c:g.polygon([T(p) for p in P],fill=c)
rect=lambda x0,x1,z0,z1,c:poly([(x0,z0),(x1,z0),(x1,z1),(x0,z1)],c)
def disc(x,z,r,c): X,Z=T((x,z)); g.ellipse([X-r*S,Z-r*S,X+r*S,Z+r*S],fill=c)
road={1557959046:8,1320045376:8,1557959047:7.4,1557959044:7.4,1557959043:7.4,1557959059:7.4,1557959060:7.4,1557959053:7.4,997478462:7.4,394732171:7.4,1021305737:7.4,1557959048:7.4,28989298:8,1560126312:8,1320045370:7.6,1320045372:7.6,1320045374:7.6,1320045375:7.6,1062893813:7.6,1060320212:7.6,1320045378:7.4,1557959056:7.4,1320045377:8,1021305738:6,25451031:5.5}
rounds=[(-94,157.6,15.2),(-94.6,380.9,10.6),(7,-91.8,7.6),(-292,-76.8,25),(-291,156.6,16.6),(-289.4,383.5,19.8)]
svc={1021305711:4.2,1021305743:7,1021305744:5,1021305731:4,1021305732:5,1021305715:4,1021305716:4,1021305740:4,1021305712:5,1021305739:5,1021305719:6,1021305720:5,1169371868:4,1557959045:6,31899050:4.2,36918223:4,1094217232:7,1557959038:5,1389441557:5}
for i in road: line(W(i),road[i]+5.0,PAVE)                # sidewalks first
for x,z,r in rounds: disc(x,z,r+8,PAVE)
poly([(-83,-62),(31,-62),(31,75),(30,110),(33,175),(32,205),(14,346),(-83,346)],PAVE)   # the mall's own paving
poly([(-81,-62),(-20,-62),(-20,-72),(-81,-70)],BED)       # the grass slope on the south
C=B[8]['p']; poly([(-168,-250),(24,-250),(24,-100),(-90,-104),(-168,-160)],PAVE)
P=[gm(p) for p in E[1228721327]['geometry']]
park=next(e for e in E.values() if e.get('tags',{}).get('amenity')=='parking' and any(abs(gm(p)[0]+262)<3 for p in e['geometry']) and len(e['geometry'])>8)
CP=[gm(p) for p in park['geometry']]; poly(CP,ASP)
for a,b in zip(CP,CP[1:]): line([a,b],2.6,BED)
rect(-85,-79.4,-61,139,PAVE); rect(-92.4,-87.2,-68,132,BED); rect(-95.2,-93.4,186,364,BED); rect(-96.6,-92.2,190,360,BED)
for i in road: line(W(i),road[i],ASP)
for x,z,r in rounds:
    disc(x,z,r+4.6,ASP); disc(x,z,max(r-4.6,2.4),BED)
poly([(-5,-161),(14,-161),(37,-153),(44,-110),(46,-140),(35,-259),(-14,-252),(-5,-165)],ASP)      # cinema car park
poly([(8,-84),(26,-83),(40,-80),(47,-55),(52,-10),(54,13),(30,-1),(12,-14),(6,-60)],ASP)           # petrol station
for i in svc: line(W(i),svc[i],ASP)
line(W(1021305751),6,ASP)
rect(-94.6,-89.0,-24,24,ASP); rect(-95.6,-89.8,70,132,ASP); rect(-97,-92.4,298,350,ASP); rect(-96.4,-91.6,206,253,ASP)   # ramps down to the car park under the mall
for a,b in (((-262,-60),(-111,-69.5)),((-111,-69.5),(-125,-45)),((-103,56),(-101,-70))): line([a,b],2.4,PAVE)
# Highway 2: two carriageways, each its own smooth centre line x(z)
def cx(ids):
    P=sorted({(p[1],p[0]) for i in ids for p in W(i)}); z=np.array([p[0] for p in P]); x=np.array([p[1] for p in P])
    zz=np.arange(-560,801,4.0); v=np.interp(zz,z,x); lo,hi=z.min(),z.max()
    v=np.where(zz<lo,x[0]+(zz-lo)*(x[3]-x[0])/(z[3]-z[0]),np.where(zz>hi,x[-1]+(zz-hi)*(x[-1]-x[-4])/(z[-1]-z[-4]),v)); return zz,ndi.gaussian_filter1d(v,7,mode='nearest')
hz,near=cx([1060320213,175964455,230561181,371418853,175964452,175964456,371418849][:6]); _,far=cx([215840486,371418846,371418844,371418845,215840483,371418849])
hw=19.0
for v in (near,far): line([(float(x),float(z)) for x,z in zip(v,hz) if Z0-20<z<Z1+20],hw,ASP)
A=np.asarray(im); H,Wd=A.shape
def trace(mask,tol=0.07,minA=3.0):
    f=ndi.gaussian_filter(np.pad(mask,8).astype(np.float32),1.6)-0.5; seg={}
    s=f>0; k=(s[:-1,:-1]*1+s[:-1,1:]*2+s[1:,1:]*4+s[1:,:-1]*8); ys,xs=np.nonzero((k>0)&(k<15))
    def pt(e,y,x):
        if e==0: a,b=f[y,x],f[y,x+1]; return (x+a/(a-b),y)
        if e==1: a,b=f[y,x+1],f[y+1,x+1]; return (x+1,y+a/(a-b))
        if e==2: a,b=f[y+1,x],f[y+1,x+1]; return (x+a/(a-b),y+1)
        a,b=f[y,x],f[y+1,x]; return (x,y+a/(a-b))
    TAB={1:[(3,0)],2:[(0,1)],3:[(3,1)],4:[(1,2)],5:[(3,0),(1,2)],6:[(0,2)],7:[(3,2)],8:[(2,3)],9:[(2,0)],10:[(0,1),(2,3)],11:[(2,1)],12:[(1,3)],13:[(1,0)],14:[(0,3)]}
    key=lambda e,y,x:(y*2,x*2+1) if e==0 else (y*2+1,x*2+2) if e==1 else (y*2+2,x*2+1) if e==2 else (y*2+1,x*2)
    nxt={}
    for y,x in zip(ys.tolist(),xs.tolist()):
        for a,b in TAB[int(k[y,x])]: nxt[key(a,y,x)]=(key(b,y,x),pt(a,y,x))
    rings=[]
    while nxt:
        s0,(c,p)=nxt.popitem(); R=[p]
        while c!=s0 and c in nxt: c2,p=nxt.pop(c); R.append(p); c=c2
        if len(R)<8: continue
        R=np.array(R); ar=0.5*float(np.sum(R[:,0]*np.roll(R[:,1],-1)-np.roll(R[:,0],-1)*R[:,1]))
        if abs(ar)/S/S<minA: continue
        def dp(a,b):
            st=[(a,b)]; keep={a,b}
            while st:
                a,b=st.pop()
                if b-a<2: continue
                d=R[b%len(R)]-R[a]; q=R[a+1:b]-R[a]; l=math.hypot(*d); e=np.abs(q[:,0]*d[1]-q[:,1]*d[0])/l if l>1e-6 else np.hypot(q[:,0],q[:,1])
                m=int(np.argmax(e))
                if e[m]>tol*S: keep.add(a+1+m); st+=[(a,a+1+m),(a+1+m,b)]
            return keep
        h=len(R)//2; K=sorted(dp(0,h)|dp(h,len(R))); K=[i for i in K if i<len(R)]
        rings.append((ar,[[r1((R[i][0]-7.5)/S+X0),r1((R[i][1]-7.5)/S+Z0)] for i in K]))
    out=[dict(o=r,h=[]) for a,r in rings if a<0]; holes=[r for a,r in rings if a>0]
    for h in holes:
        c=[o for o in out if inside(o['o'],h[0][0],h[0][1])]
        if c: min(c,key=lambda o:abs(sum(o['o'][i-1][0]*o['o'][i][1]-o['o'][i][0]*o['o'][i-1][1] for i in range(len(o['o'])))))['h'].append(h)
    return out
G=dict(asphalt=trace((A==ASP)),pave=trace(A==PAVE),bed=trace(A==BED))
# ---------------------------------------------------------------- parked cars: both sides of every aisle of the big car park
aisles=[905064882,905064883,905064884,905064885,905064886,905064887,905064888,905064889,905064890,905064894,905064896,905064900,905064901,905064902,905064904,905064905,1228721330]
asp=ndi.distance_transform_edt(A==ASP)/S; lanes=np.full(A.shape,99.0,np.float32)
li=Image.new('L',im.size,0); lg=ImageDraw.Draw(li)
allA=[i for i,e in E.items() if e.get('tags',{}).get('service')=='parking_aisle']
for i in allA: lg.line([T(p) for p in W(i)],fill=1,width=round(5.6*S))
li=np.asarray(li)>0; spots=[]
at=lambda M,x,z:M[min(H-1,max(0,int((z-Z0)*S))),min(Wd-1,max(0,int((x-X0)*S)))]
taken=np.zeros(A.shape,bool)
for i in aisles+[1021305749,1021305750]:
    P=W(i)
    for a,b in zip(P,P[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1])
        if L<9 or abs(b[0]-a[0])<abs(b[1]-a[1]): continue
        t=((b[0]-a[0])/L,(b[1]-a[1])/L); n=(-t[1],t[0])
        for s in (-1,1):
            u=4.6
            while u<L-4.4:
                x=a[0]+t[0]*u+n[0]*s*5.5; z=a[1]+t[1]*u+n[1]*s*5.5; u+=2.55
                q=[(x+dx,z+dz) for dx in (-1.1,0,1.1) for dz in (-2.3,0,2.3)]
                if any(at(asp,*p)<0.35 or at(li,*p) or at(taken,*p) for p in q): continue
                ix,iz=int((x-X0)*S),int((z-Z0)*S); taken[iz-int(2.4*S):iz+int(2.4*S),ix-int(1.2*S):ix+int(1.2*S)]=True
                spots.append([r1(x),r1(z),round(math.atan2(n[0]*s,n[1]*s),3)])
# ---------------------------------------------------------------- traffic: whole journeys, sampled every 2 m
def arc(c,r,a0,a1): k=max(3,int(abs(a1-a0)/12)); return [(c[0]+r*math.cos(math.radians(a0+(a1-a0)*i/k)),c[1]+r*math.sin(math.radians(a0+(a1-a0)*i/k))) for i in range(k+1)]
def path(P,sm=2.2):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; keep=np.r_[True,np.diff(d)>0.05]; P,d=P[keep],d[keep]; s=np.arange(0,d[-1],1.0)
    Q=np.stack([np.interp(s,d,P[:,k]) for k in (0,1)],1); Q=ndi.gaussian_filter1d(Q,sm,axis=0,mode='nearest'); return [[r1(a),r1(b)] for a,b in Q[::2]]
def off(P,o):                       # shift to the right of travel (o>0)
    P=np.array(P,float); d=np.gradient(P,axis=0); d/=np.hypot(d[:,0],d[:,1])[:,None]; return [(p[0]-q[1]*o,p[1]+q[0]*o) for p,q in zip(P,d)]
hwy=[]
for name,v,dr,sp in (('n',near,1,27),('s',far,-1,28)):
    for k,o in enumerate((5.4,1.8,-1.8,-5.4)):          # k 0 = the slow lane, on the right
        P=[(float(x),float(z)) for x,z in zip(v,hz)][::dr]; hwy.append(dict(id=name+str(k),k='hwy',v=sp-4+k*2.4,p=[[r1(a),r1(b)] for a,b in off(P,-o if False else o)][::2]))
E1=(-292,-76.8); RA=(-94,157.6); RB=(-94.6,380.9); E3=(-289.4,383.5); E2=(-291,156.6)
yn=[(-95.6,-60),(-96,-24),(-96.8,43.8),(-97.6,91.3),(-98.6,132)]; ys=[(-88.6,122),(-85.7,50.3),(-84,-27.5),(-83.4,-62)]
def yael_n(o): return off(path(yn+[(-102.2,143)]+arc(RA,13.6,218,138)[1:-1]+[(-101.6,179)]+[(-100,190),(-98.9,280),(-98.8,362)],4),o)
def yael_s(o): return off(path([(-90.4,362),(-90.2,350),(-89.5,278),(-87.6,205),(-86,187)]+[(-84,177)]+arc(RA,13.6,42,-40)[1:-1]+[(-87.4,134)]+ys,4),o)
nor=[(-318,-250),(-311.5,-147),(-308.4,-115)]
R=[]
for o,sp in ((1.75,10.5),(-1.75,11.5)):
    n=yael_n(o); s=yael_s(o); r=13.6+0; ob=9.0-o*0.9
    # in from the south-east roundabout, along the south road, left into the mall street, north, out at the far roundabout
    R.append(dict(id='in%d'%(o>0),k='city',v=sp,p=path([(-334,-329),(-320.6,-210),(-312.3,-147),(-308.4,-112)]+arc(E1,24.5,238,300)+[(-262,-88.5),(-244,-85.6),(-170,-87.4),(-112,-89.3)]+([(-103,-89.6),(-97.4,-86.6),(-94.6,-79),(-94.4,-66)] if o>0 else [(-105,-89.4),(-100.6,-86),(-98,-78),(-97.6,-66)])+n[3:]+arc(RB,ob+1.5,196,118)+[(-112,386.5),(-140,385.2),(-256,385.3)]+arc(E3,19,3,92)[1:]+[(-297.2,411),(-295.4,486),(-295.7,560)],3)))
    R.append(dict(id='out%d'%(o>0),k='city',v=sp,p=path([(-274.3,562),(-279.7,411)]+arc(E3,19,55,-18)[1:-1]+[(-256,376.8),(-140,378.9),(-112,379.4)]+[(-105,375),(-101.2,370.6)]+arc(RB,ob+1.5,238,300)[1:-1]+[(-89.6,368)]+s[2:-2]+([(-84.8,-72),(-87.6,-78.4),(-94,-80)] if o>0 else [(-81.4,-72),(-84,-79),(-94,-80.4)])+[(-104,-78.9),(-160,-75.6),(-237,-71.8),(-256,-69)]+arc(E1,24.5,20,142)[1:]+[(-318,-66),(-345,-69.6),(-374,-70.6)],3)))
R.append(dict(id='e_n',k='city',v=13,p=path([(-334,-329),(-320.6,-210),(-312.3,-147),(-308.4,-112)]+arc(E1,24.5,238,408)+[(-283,-42),(-283.6,-30),(-282.1,31.7),(-279.8,131)]+arc(E2,16.6,-22,28)+[(-280.1,182),(-280.2,350)]+arc(E3,19.8,-40,58)+[(-279.7,411.6),(-274.3,562)],3)))
R.append(dict(id='e_s',k='city',v=13,p=path([(-295.7,572),(-295.4,486),(-297.1,411)]+arc(E3,19.8,118,238)+[(-297.6,349),(-297.2,271),(-297.3,207)]+arc(E2,16.6,118,232)+[(-297.8,131),(-301.3,-27),(-302.2,-42)]+arc(E1,24.5,124,292)+[(-284.4,-108),(-290,-119),(-292.6,-128),(-295,-145),(-315,-286),(-329,-409)],3)))
crossings=[[-105,-82,135.2,138.8],[-106,-84,182,185.6],[-104,-83,49.6,53.8],[-102.6,-99.4,-93,-75],[-75.6,-72.4,-94,-76]]
data=dict(bounds=dict(x0=X0,x1=X1,z0=Z0,z1=Z1),buildings=[dict(id=b['id'],h=b['h'],p=[[r1(a),r1(c)] for a,c in b['p']],b=b['b']) for b in B],walls=walls,ground=G,hwy=dict(z0=-560,step=4,near=[r1(v) for v in near],far=[r1(v) for v in far],w=hw),rounds=rounds,spots=spots,paths=hwy+R,crossings=crossings)
json_=lambda o:json.dumps(o,separators=(',',':'),ensure_ascii=False)
open(OUT,'w',encoding='utf-8',newline='\n').write('// Made by tools/site.py. Map data (C) OpenStreetMap contributors, ODbL (openstreetmap.org/copyright). x+ = west, z+ = north, metres.\nexport const SITE = '+json_(data)+';\n')
# ---------------------------------------------------------------- a picture to check by eye (north up, west on the left)
K=2.4; px=lambda q:((X1-q[0])*K,(Z1-q[1])*K); v=Image.new('RGB',(int((X1-X0)*K),int((Z1-Z0)*K)),'#b9b48c'); d=ImageDraw.Draw(v)
area=lambda R:abs(sum(R[i-1][0]*R[i][1]-R[i][0]*R[i-1][1] for i in range(len(R))))
for name,c in (('asphalt','#5c5f63'),('pave','#d8d2c6'),('bed','#6f9a55')):
    m=Image.new('L',v.size,0); md=ImageDraw.Draw(m)
    for q in sorted(G[name],key=lambda q:-area(q['o'])):
        md.polygon([px(p) for p in q['o']],fill=255)
        for h in q['h']: md.polygon([px(p) for p in h],fill=0)
    v.paste(c,(0,0),m)
d=ImageDraw.Draw(v)
for b in B: d.polygon([px(p) for p in b['p']],fill='#c78f5a',outline='#502c10')
for s in spots: x,y=px(s); d.rectangle([x-2,y-5,x+2,y+5],fill='#3558a8')
for p in hwy+R: d.line([px(q) for q in p['p']],fill='#ffd24a' if p['k']=='hwy' else '#ff5a4a')
for w in walls:
    if w['f']=='in': d.line([px(w['a']),px(w['c'])],fill='#c0007a',width=3)
v.save('osm/site.png')
import os
print('kb',os.path.getsize(OUT)//1024,'spots',len(spots),'walls',len(walls),'in',round(sum(w['L'] for w in walls if w['f']=='in')),{k:(len(q),sum(len(o['o'])+sum(map(len,o['h'])) for o in q)) for k,q in G.items()},'boxes',{b['id']:len(b['b']) for b in B})
