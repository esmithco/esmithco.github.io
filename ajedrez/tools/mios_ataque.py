#!/usr/bin/env python3
"""Moments of his games where he let a PREPARING move go (window.MIOSA, appended to mios.js): a quiet move that attacks something which falls next.
Dec 28 2026: measured on his 595 rapid games, a free piece not taken is 7 % of his mistakes (a free piece shows up in 4 % of his moves and he takes 84 %
of them), a quiet move that wins something next is 15 %: so one moment of the five of the day is of this kind, unlabelled.
Source: comoganas.js (window.HOWWIN, his misses, strict: one clear non-capture that wins ≥ 1 point), measured again here with HIS move's line.
usage: python3 tools/mios_ataque.py comoganas.js mios.js [from yyyymmdd]"""
import sys,json,re,math,datetime,subprocess,chess,chess.engine
from multiprocessing import Pool
wp=lambda c:50+50*(2/(1+math.exp(-.00368208*max(-1000,min(1000,c))))-1)
def one(a):
    i,r=a;e=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish')
    try:
        b=chess.Board(r[0]);me=b.turn;L=chess.engine.Limit(depth=17)
        x=e.analyse(b,L);s0=x['score'].pov(me).score(mate_score=10000)
        try:h=b.parse_san(r[10])
        except Exception:return None
        hs=b.san(h);n=b.copy();n.push(h);y=e.analyse(n,L);s1=y['score'].pov(me).score(mate_score=10000)
        def line(bd,pv,k):
            bd=bd.copy();o=[]
            for m in pv[:k]:o.append(bd.san(m));bd.push(m)
            return o
        best=b.san(x['pv'][0]);cl=lambda q:re.sub('[+#]','',q)
        if cl(best) not in [cl(q) for q in r[3]]:   # the engine's favourite today is another move: the stored one must still be as good
            z=b.copy();z.push(b.parse_san(r[3][0]));w=e.analyse(z,L);s2=w['score'].pov(me).score(mate_score=10000)
            if wp(s2)<wp(s0)-4:return None
            bl=[b.san(b.parse_san(r[3][0]))]+line(z,w['pv'],7);ans=list(r[3])+[best]
        else:
            bl=line(b,x['pv'],8);ans=[best]+[q for q in r[3] if cl(q)!=cl(best)]
        if wp(s0)-wp(s1)<9 or s0-s1<150 or abs(s0)>900 or s0<-250:return None
        d=r[8];ts=int(datetime.datetime(int(d[:4]),int(d[4:6]),int(d[6:8]),12).timestamp())
        return [r[0],r[1],r[2],ans,bl,r[5],hs,[hs]+line(n,y['pv'],6),s0,s1,ts,'a%s_%d'%(d,i),b.fullmove_number,None,'att',[r[6],r[11],r[12],r[13],r[14]]]
    finally:e.quit()
if __name__=='__main__':
    H=json.loads(subprocess.run(['node','-e',"global.window=global;(0,eval)(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(JSON.stringify(HOWWIN))",sys.argv[1]],capture_output=True,text=True).stdout)
    fr=sys.argv[3] if len(sys.argv)>3 else '20250701';J=[(i,r) for i,r in enumerate(H) if r[7] and r[8]>=fr and r[10]]
    with Pool(6) as p:R=[x for x in p.map(one,J,chunksize=2) if x]
    R.sort(key=lambda x:-x[10]);s=open(sys.argv[2]).read();s=re.sub(r'\n?window\.MIOSA=.*','',s).rstrip('\n')+'\n'
    open(sys.argv[2],'w').write(s+'window.MIOSA='+json.dumps(R,ensure_ascii=False,separators=(',',':'))+';\n');print('candidatas',len(J),'quedan',len(R),'desde sep 2026',sum(1 for x in R if x[10]>1788000000))
