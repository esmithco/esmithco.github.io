# The app's own symbol font (Dec 24): ▶ ✓ ✗ ↺ ⏱ ⚖ 🔥 … drawn like the icons of iconos.js, so they look the same on every device.
# Run in a scratch dir: python3 simbolos.py <repo>/ajedrez/iconos.js  → simbolos.ttf + font.css (paste the @font-face into index.html). Standard library only.
# Builds the app's own symbol font (▶ ◀ ✓ ✗ ↺ ⏱ …) with the standard library only → simbolos.ttf + base64
import struct,math,base64,sys,time
UPM=1000
def circ(cx,cy,r,cw=True,n=12):
    P=[];k=r/math.cos(math.pi/n)
    for i in range(n):
        a=2*math.pi*i/n;b=a+math.pi/n;P+=[(cx+r*math.cos(a),cy+r*math.sin(a),1),(cx+k*math.cos(b),cy+k*math.sin(b),0)]
    return P[::-1] if cw else P
def cap(a,b,w):
    # capsule: a thick segment with round ends
    r=w/2;d=math.atan2(b[1]-a[1],b[0]-a[0]);P=[];n=6
    for c,s in((b,d-math.pi/2),(a,d+math.pi/2)):
        for i in range(n):
            t=s+math.pi*i/n;m=t+math.pi/(2*n);k=r/math.cos(math.pi/(2*n));P+=[(c[0]+r*math.cos(t),c[1]+r*math.sin(t),1),(c[0]+k*math.cos(m),c[1]+k*math.sin(m),0)]
        t=s+math.pi;P.append((c[0]+r*math.cos(t),c[1]+r*math.sin(t),1))
    return P[::-1]
def line(pts,w):return [cap(pts[i],pts[i+1],w) for i in range(len(pts)-1)]
def arc(cx,cy,r,a0,a1,w,n=20):
    p=[(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cy+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)];return line(p,w)
def rpoly(pts,r):
    # polygon with rounded corners
    P=[];n=len(pts)
    for i in range(n):
        a,b,c=pts[i-1],pts[i],pts[(i+1)%n]
        def to(p,q):
            L=math.hypot(q[0]-p[0],q[1]-p[1]);k=min(r/L,.45);return (p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k)
        u,v=to(b,a),to(b,c);P+=[(u[0],u[1],1),(b[0],b[1],0),(v[0],v[1],1)]
    A=sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)));return P if A<0 else P[::-1]
M=350                                   # optical middle (x-height/2 … cap/2)
def tri(cx,w,h,d):                      # play triangle pointing right (d=1) or left
    x0,x1=cx-w/2*d,cx+w/2*d;return [rpoly([(x0,M+h/2),(x1,M),(x0,M-h/2)],95)]
def trv(d,w=560,h=430,cx=350):return [rpoly([(cx-w/2,M-h/2*d),(cx,M+h/2*d),(cx+w/2,M-h/2*d)],90)]
def head(x,y,ang,L,w):
    a=math.radians(ang);return line([(x+L*math.cos(a+2.45),y+L*math.sin(a+2.45)),(x,y),(x+L*math.cos(a-2.45),y+L*math.sin(a-2.45))],w)
def turn(ccw,cx=440,r=285,w=98):
    if ccw:C=arc(cx,M,r,125,-190+0,w);return arc(cx,M,r,130,-170,w)+line([(cx-r-10+0,M+300),(cx+r*math.cos(math.radians(130)),M+r*math.sin(math.radians(130)))],w)*0
    return []
def undo(m=1,cx=440,r=280,w=100):       # circular arrow, opening at the top left; m=-1 mirrors it
    s=150;ex,ey=cx+r*math.cos(math.radians(s)),M+r*math.sin(math.radians(s))
    C=arc(cx,M,r,s,s-300,w)+line([(ex-20,ey+185),(ex-20,ey-5),(ex+170,ey-5)],w)
    return C if m==1 else [[(2*cx-x,y,o) for x,y,o in c][::-1] for c in C]
G={
 0x25B6:(700,tri(365,520,640,1)),0x25C0:(700,tri(335,520,640,-1)),
 0x25B2:(700,trv(1)),0x25BC:(700,trv(-1)),0x25B4:(560,trv(1,400,300,280)),0x25BE:(560,trv(-1,400,300,280)),
 0x2713:(800,line([(150,340),(325,155),(660,555)],112)),
 0x2717:(740,line([(150,130),(590,570)],112)+line([(150,570),(590,130)],112)),0x2715:(740,line([(150,130),(590,570)],100)+line([(150,570),(590,130)],100)),
 0x203A:(420,line([(130,590),(300,350),(130,110)],100)),0x2039:(420,line([(290,590),(120,350),(290,110)],100)),
 0x21BA:(880,undo(1)),0x27F2:(880,undo(1)),0x21BB:(880,undo(-1)),
 0x21A9:(860,line([(120,420),(560,420)],100)+arc(560,260,160,90,-90,100)+line([(560,100),(380,100)],100)+line([(300,610),(110,420),(300,230)],100)),
 0x23F1:(860,arc(430,310,300,0,360,96,28)+line([(430,320),(430,480)],90)+line([(430,320),(540,250)],90)+line([(330,735),(530,735)],96)),
 0x2605:(860,[rpoly([(430+(345 if i%2==0 else 165)*math.cos(math.radians(90-36*i)),335+(345 if i%2==0 else 165)*math.sin(math.radians(90-36*i))) for i in range(10)],55)]),
 0x2696:(900,line([(450,40),(450,660)],72)+line([(140,560),(760,560)],72)+line([(300,40),(600,40)],80)+[rpoly([(20,300),(280,300),(215,170),(85,170)],60),rpoly([(620,300),(880,300),(815,170),(685,170)],60)]+line([(150,540),(50,300)],34)+line([(150,540),(250,300)],34)+line([(750,540),(650,300)],34)+line([(750,540),(850,300)],34)),
}

# ---- the app's 48×48 icons as glyphs (emojis become the app's own drawings) ----
import re,subprocess,json
SRC=open(sys.argv[1] if len(sys.argv)>1 else 'iconos.js').read().split('function icoSvg')[0]
IC=json.loads(subprocess.check_output(['node','-e',SRC+';console.log(JSON.stringify(ICO))']))
def arcpts(x1,y1,rx,ry,phi,fa,fs,x2,y2):
    if rx==0 or ry==0 or (x1==x2 and y1==y2):return [(x2,y2)]
    x,y=(x1-x2)/2,(y1-y2)/2;L=x*x/rx/rx+y*y/ry/ry
    if L>1:rx*=math.sqrt(L);ry*=math.sqrt(L)
    q=max(0,(rx*rx*ry*ry-rx*rx*y*y-ry*ry*x*x)/(rx*rx*y*y+ry*ry*x*x));k=math.sqrt(q)*(-1 if fa==fs else 1);cxp,cyp=k*rx*y/ry,-k*ry*x/rx
    cx,cy=cxp+(x1+x2)/2,cyp+(y1+y2)/2;a=math.atan2((y-cyp)/ry,(x-cxp)/rx);b=math.atan2((-y-cyp)/ry,(-x-cxp)/rx);d=b-a
    if fs and d<0:d+=2*math.pi
    if not fs and d>0:d-=2*math.pi
    n=max(2,int(abs(d)/.35));return [(cx+rx*math.cos(a+d*i/n),cy+ry*math.sin(a+d*i/n)) for i in range(1,n+1)]
def flat(d):
    tk=re.findall(r'[A-Za-z]|-?(?:\d+\.\d*|\.\d+|\d+)',d);i=0;C=[];P=[];x=y=sx=sy=0;c=None;lc=(0,0)
    def nx(n):
        nonlocal i;r=[float(v) for v in tk[i:i+n]];i+=n;return r
    while i<len(tk):
        if tk[i].isalpha():c=tk[i];i+=1
        if c in 'zZ':
            C.append(P);P=[];x,y=sx,sy;continue
        r=c.islower();o=(x,y) if r else (0,0);C_=c.upper()
        if C_=='M':
            if P:C.append(P)
            a=nx(2);x,y=o[0]+a[0],o[1]+a[1];sx,sy=x,y;P=[(x,y)];c='l' if r else 'L';lc=(x,y);continue
        if not P:P=[(x,y)]
        if C_=='L':a=nx(2);x,y=o[0]+a[0],o[1]+a[1];P.append((x,y));lc=(x,y)
        elif C_=='H':a=nx(1);x=o[0]+a[0];P.append((x,y));lc=(x,y)
        elif C_=='V':a=nx(1);y=o[1]+a[0];P.append((x,y));lc=(x,y)
        elif C_ in 'CS':
            if C_=='C':a=nx(6)
            else:b=nx(4);a=[2*x-lc[0]-o[0],2*y-lc[1]-o[1]]+b
            p=[(x,y)]+[(o[0]+a[j],o[1]+a[j+1]) for j in(0,2,4)]
            for k in range(1,7):t=k/6;u=1-t;P.append(tuple(u**3*p[0][j]+3*u*u*t*p[1][j]+3*u*t*t*p[2][j]+t**3*p[3][j] for j in(0,1)))
            lc=p[2];x,y=p[3]
        elif C_=='A':a=nx(7);e=(o[0]+a[5],o[1]+a[6]);P+=arcpts(x,y,a[0],a[1],a[2],int(a[3]),int(a[4]),*e);x,y=e;lc=e
    if P:C.append(P)
    return C
def icon(n,skip=('d2',),only=None):
    out=[];S=20.5
    for tag,at in re.findall(r'<(path|rect|circle)([^>]*)>',IC[n]):
        g=dict(re.findall(r'([\w-]+)="([^"]*)"',at));cl=g.get('class','')
        if cl in skip or 'stroke' in g.get('style',''):continue
        f=lambda k:float(g.get(k,0))
        if tag=='path' and cl in('s','s2'):
            for p in flat(g['d']):out+=line([(v[0]*S,(41-v[1])*S-20) for v in p],80 if cl=='s' else 40)
            continue
        if tag=='path':C=flat(g['d'])
        elif tag=='circle':C=[[(f('cx')+f('r')*math.cos(a*math.pi/10),f('cy')+f('r')*math.sin(a*math.pi/10)) for a in range(20)]]
        else:
            x,y,w,h=f('x'),f('y'),f('width'),f('height');r=min(f('rx'),w/2,h/2);C=[flat('M%f %fh%fa%f %f 0 0 1 %f %fv%fa%f %f 0 0 1 %f %fh%fa%f %f 0 0 1 %f %fv%fa%f %f 0 0 1 %f %fz'%(x+r,y,w-2*r,r,r,r,r,h-2*r,r,r,-r,r,-(w-2*r),r,r,-r,-r,-(h-2*r),r,r,r,-r))[0]]
        for p in C:
            q=[(round(a*S),round((41-b)*S)-20,1) for a,b in p];A=sum(q[i-1][0]*q[i][1]-q[i][0]*q[i-1][1] for i in range(len(q)));cut=cl in('k','fi')
            out.append(q if (A<0)!=cut else q[::-1])
    return out
def ring(cs,w):   # outline of a filled contour
    p=[(a,b) for a,b,_ in cs[0]];return line(p+[p[0]],w)
for cp,n in((0x1F525,'flame'),(0x1F6A8,'bell'),(0x1F4A1,'bulb'),(0x2601,'cloud'),(0x26A0,'warn'),(0x2764,'heart'),(0x1F3C6,'trophy'),(0x1F440,'eye'),(0x2694,'fork'),(0x1F4CC,'pin'),(0x1F4B0,'coin'),(0x265A,'king'),(0x1F3C1,'flag'),(0x1F9ED,'flag'),(0x1F916,'robot'),(0x1F389,'star')):G[cp]=(1000,icon(n))
G[0x1F90D]=(1000,ring(icon('heart'),62));G[0x2705]=G[0x2713];G[0x1F501]=G[0x21BB]
G[0x27B6]=(800,line([(150,110),(620,580)],100)+line([(300,590),(630,590),(630,260)],100));G[0x271A]=(760,line([(380,90),(380,610)],130)+line([(120,350),(640,350)],130))
def glyf(cs):
    pts=[];ends=[]
    for c in cs:
        q=[]
        for x,y,o in c:
            p=(round(x),round(y),o)
            if not q or q[-1]!=p:q.append(p)
        if q[0]==q[-1]:q.pop()
        pts+=q;ends.append(len(pts)-1)
    X=[p[0] for p in pts];Y=[p[1] for p in pts];b=struct.pack('>hhhhh',len(cs),min(X),min(Y),max(X),max(Y))+b''.join(struct.pack('>H',e) for e in ends)+struct.pack('>H',0)
    b+=bytes([(p[2]&1)|(0x40 if i==0 else 0) for i,p in enumerate(pts)])
    for V in(X,Y):
        l=0
        for v in V:b+=struct.pack('>h',v-l);l=v
    return b+b'\0'*(-len(b)%4),(min(X),min(Y),max(X),max(Y)),len(pts),len(cs)
cps=sorted(G);gl=[(500,b'',(0,0,0,0),0,0)]+[(G[c][0],)+glyf(G[c][1]) for c in cps];N=len(gl)
bb=[g[2] for g in gl[1:]];box=(min(b[0] for b in bb),min(b[1] for b in bb),max(b[2] for b in bb),max(b[3] for b in bb));ASC,DSC=950,-240
loca=[0]
for g in gl:loca.append(loca[-1]+len(g[1]))
T={}
T['head']=struct.pack('>HHIIIHHQQhhhhHHhhh',1,0,0x10000,0,0x5F0F3CF5,3,UPM,0,0,*box,0,8,2,1,0)
T['hhea']=struct.pack('>HHhhhHhhhhhhhhhhhH',1,0,ASC,DSC,0,max(g[0] for g in gl),box[0],0,box[2],1,0,0,0,0,0,0,0,N)
T['maxp']=struct.pack('>IHHHHHHHHHHHHHH',0x10000,N,max(g[3] for g in gl),max(g[4] for g in gl),0,0,1,0,0,0,0,0,0,0,0)
T['hmtx']=b''.join(struct.pack('>Hh',g[0],g[2][0]) for g in gl)
T['loca']=b''.join(struct.pack('>I',x) for x in loca);T['glyf']=b''.join(g[1] for g in gl)
seg=[(c,c,(i+1-c)&0xffff) for i,c in enumerate(cps) if c<0x10000]+[(0xffff,0xffff,1)];n=len(seg);es=int(math.log2(n));sr=2*2**es
sub=struct.pack('>HHHHHHH',4,16+8*n,0,n*2,sr,es,n*2-sr)+b''.join(struct.pack('>H',s[1]) for s in seg)+b'\0\0'+b''.join(struct.pack('>H',s[0]) for s in seg)+b''.join(struct.pack('>H',s[2]) for s in seg)+b'\0\0'*n
s12=struct.pack('>HHIII',12,0,16+12*len(cps),0,len(cps))+b''.join(struct.pack('>III',c,c,i+1) for i,c in enumerate(cps))
T['cmap']=struct.pack('>HH',0,3)+struct.pack('>HHI',0,3,28)+struct.pack('>HHI',3,1,28)+struct.pack('>HHI',3,10,28+len(sub))+sub+s12
nm=[(1,'COut Symbols'),(2,'Regular'),(3,'COut Symbols 1'),(4,'COut Symbols'),(5,'Version 1.0'),(6,'COutSymbols')];st=b'';rec=b''
for i,x in nm:e=x.encode('utf-16-be');rec+=struct.pack('>HHHHHH',3,1,0x409,i,len(e),len(st));st+=e
T['name']=struct.pack('>HHH',0,len(nm),6+12*len(nm))+rec+st
T['post']=struct.pack('>IIhhIIIII',0x30000,0,-75,50,0,0,0,0,0)
T['OS/2']=struct.pack('>HhHHHhhhhhhhhhhh10sIIII4sHHHhhhHHIIhhHHH',4,700,600,5,0,650,600,0,75,650,600,0,350,50,300,0,b'\0'*10,0,0,0,0,b'COUT',0x40,min(cps),min(max(cps),0xffff),ASC,DSC,0,1000,300,1,0,500,700,0,32,1)
def cs(b):b+=b'\0'*(-len(b)%4);return sum(struct.unpack('>%dI'%(len(b)//4),b))&0xffffffff
tags=sorted(T);k=len(tags);e=int(math.log2(k));out=struct.pack('>IHHHH',0x10000,k,16*2**e,e,16*k-16*2**e);off=12+16*k;body=b''
for t in tags:
    b=T[t];out+=struct.pack('>4sIII',t.encode(),cs(b),off+len(body),len(b))
    if t=='head':ho=off+len(body)
    body+=b+b'\0'*(-len(b)%4)
f=bytearray(out+body);f[ho+8:ho+12]=struct.pack('>I',(0xB1B0AFBA-cs(bytes(f)))&0xffffffff)
open('simbolos.ttf','wb').write(f);open('font.css','w').write("@font-face{font-family:'COut';src:url(data:font/ttf;base64,%s) format('truetype');font-weight:100 900;unicode-range:%s}\n"%(base64.b64encode(bytes(f)).decode(),','.join('U+%04X'%c for c in cps)));print(len(f),'bytes',N,'glyphs')
