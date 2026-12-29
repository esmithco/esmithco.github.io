"""Dec 29 2026 ("Count the trade is hurting me: I get used to thinking that I win with trades"). He was right about the exercise: in all its positions one
capture wins. This adds the other half: positions of HIS games where he captured (or took back) and it cost him the game's advantage, and the right
move was another one (window.TRADENO in trades.js).
  python3 tools/trades_no.py all.json trades.js [cache.json]        (all.json = output of eng.py; about 2 min, 7 processes)
Kept only when the difference can be SEEN: with his capture he ends 2+ points worse than with the best move once the captures stop, or gets mated, or
the pieces come off into a lost pawn ending. Depth 16, >= 1.3 pawns and 9 win-% apart, playable before (>= -1.2).
Rows: [fen, prevFen, their last move, good moves, best line, null, his capture, its line, eval best, eval his, end, game id, move, seconds, [why, points]]
why: m = points worse, x = mated, e = lost pawn ending, h = written by hand (HAND)"""
import json,os,sys,re,chess,chess.engine,math
from multiprocessing import Pool
wp=lambda c:100/(1+math.exp(-0.00368*max(-1500,min(1500,c))));V={1:1,2:3,3:3,4:5,5:9,6:0}
# by hand: the difference is not in the material count of the short lines (his game of Dec 29, 33…Rxd2 in 2 s: +7.8 → +1.6)
HAND={('191210753032','Rxd2'):{'es':'Rxf1+ y luego Qxd3+, las dos con jaque: ganas el caballo y el alfil sigue atacado. Con Rxd2, su torre se come la tuya de f8 con jaque.',
 'en':'Rxf1+ and then Qxd3+, both with check: you win the knight and the bishop is still attacked. After Rxd2, their rook takes yours on f8 with check.'}}
def cands(A):
    o=[]
    for r in sorted(A,key=lambda r:-r['end']):
        b=chess.Board();me=r['me']=='w';F=[]
        for i,s in enumerate(r['sans']):
            F.append(b.fen());x,y=r['ev'][i],r['ev'][i+1]
            if b.turn==me and i>=10 and 'x' in s and s!=r['best'][i] and -120<=x<=1000 and x-y>=130 and wp(x)-wp(y)>=9 and b.legal_moves.count()>=4:
                o.append(dict(fen=b.fen(),prev=F[i-1],last=r['sans'][i-1],san=s,end=r['end'],id=r['url'].split('/')[-1],n=i//2+1,t=None if r['ck'][i] is None or r['ck'][i-2] is None else round(r['ck'][i-2]-r['ck'][i])))
            b.push_san(s)
    return o
def bal(b,c):return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values())
def settle(e,b,c,pv):
    b=b.copy();k=0;last=False;pe=False
    for m in pv:
        if k>=6 and not last:break
        last=b.is_capture(m);b.push(m);k+=1
        if k<=4 and all(p.piece_type in(1,6) for p in b.piece_map().values()):pe=True
    while last and k<14 and not b.is_game_over():
        m=e.play(b,chess.engine.Limit(depth=11)).move
        if not b.is_capture(m):break
        b.push(m);k+=1
    return bal(b,c),b.is_checkmate() and b.turn!=c,b.is_checkmate() and b.turn==c,pe
def f(x):
    e=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');e.configure({'Hash':64});b=chess.Board(x['fen']);me=b.turn;S=[]
    for q in e.analyse(b,chess.engine.Limit(depth=16),multipv=5):
        c=b.copy();p=[]
        for m in q['pv'][:9]:p.append(c.san(m));c.push(m)
        S.append((p[0],q['score'].pov(me).score(mate_score=10000),p))
        if len(S)==1:x['mb']=settle(e,b,me,q['pv'])
    a=b.copy();a.push_san(x['san']);q=e.analyse(a,chess.engine.Limit(depth=16));c=a.copy();p=[x['san']]
    for m in q.get('pv',[])[:8]:p.append(c.san(m));c.push(m)
    x['ea']=q['score'].pov(me).score(mate_score=10000);x['bad']=p;x['mh']=settle(e,a,me,q.get('pv',[]));x['sc']=S;e.quit();return x
def rows(Z):
    o=[];g={}
    for x in Z:
        b0=x['sc'][0][1];good=[s for s,c,_ in x['sc'] if wp(b0)-wp(c)<5];d=x['mb'][0]-x['mh'][0]
        if x['san'] in good or b0<-120 or b0-x['ea']<130 or wp(b0)-wp(x['ea'])<9 or g.get(x['id'],0)>=2:continue
        w=['x',0] if x['ea']<=-9000 and x['mh'][2] else ['e',0] if x['mh'][3] and x['ea']<=-200 and not x['mb'][3] else ['m',d] if d>=2 and not x['mb'][1] else ['m',d] if d>=2 else None
        h=HAND.get((x['id'],x['san']));w=['h',h] if h else w
        if not w:continue
        g[x['id']]=g.get(x['id'],0)+1
        o.append([x['fen'],x['prev'],x['last'],good,x['sc'][0][2][:7],None,x['san'],x['bad'][:8],b0,x['ea'],x['end'],x['id'],x['n'],x['t'],w])
    return o
if __name__=='__main__':
    A=[r for r in json.load(open(sys.argv[1])) if len(r['sans'])>=16];C=cands(A);cf=sys.argv[3] if len(sys.argv)>3 else None
    H={(x['fen'],x['san']):x for x in (json.load(open(cf)) if cf and os.path.exists(cf) else [])};N=[c for c in C if (c['fen'],c['san']) not in H]
    with Pool(7) as p:
        for x in p.imap_unordered(f,N,chunksize=1):H[(x['fen'],x['san'])]=x
    if cf:json.dump(list(H.values()),open(cf,'w'))
    R=rows([H[(c['fen'],c['san'])] for c in C]);s=open(sys.argv[2],encoding='utf8').read();s=re.sub(r'\n/\* the other half[^\n]*\nwindow\.TRADENO=[^\n]*\n?','\n',s).rstrip('\n')
    open(sys.argv[2],'w',encoding='utf8').write(s+'\n/* the other half (tools/trades_no.py): captures of his games that cost him; the right move was another one */\nwindow.TRADENO='+json.dumps(R,ensure_ascii=False,separators=(',',':'))+';\n')
    import collections;print(len(C),'candidates',len(N),'new',len(R),'rows',collections.Counter(r[14][0] for r in R),len({r[11] for r in R}),'games')
