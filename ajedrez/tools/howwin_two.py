#!/usr/bin/env python3
"""¿Cómo lo ganas? — every piece the answer hits, not only the one that falls in the engine's line (Jan 1).
His screenshot: …Nd4 was right, the hint had marked the rook on f1, and …Ne2+ wins the one on c1. Both are true: …Ne2+ takes c1, and when White saves that
rook (Rfe1) …Nf3+ takes the other. r[11] only knew the engine's best defence. Here the answer is played, the 12 best replies are looked at, and for each one
the piece that falls is traced back to its square in the exercise (howwin_target.target):
  python3 howwin_two.py comoganas.js [--write]      (Stockfish, 7 processes, ~1 min; run it after howwin_target.py and visible.py)
r[16] = [san1, san2, square2, type2]: the answer threatens the piece on square2 (san2 takes it or hits it, and it still stands there), and when that one is saved
the marked piece r[11] falls (san1; null = not at once); 0 = only one piece."""
import sys,json,os,chess,chess.engine
from collections import Counter
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from howwin_target import target,V
def one(a):
    k,r=a;b=chess.Board(r[0]);me=b.turn
    if not r[11]:return k,0
    try:A=b.san(b.parse_san(r[3][0]));b.push_san(r[3][0])
    except Exception:return k,0
    if b.is_game_over():return k,0
    n=min(12,b.legal_moves.count());Q=E.analyse(b,chess.engine.Limit(time=1.0),multipv=n);C=Counter();F={};tot=0
    for q in Q:
        pv=q.get('pv',[])[:7]
        if len(pv)<2:continue
        if q['score'].pov(me).is_mate():continue
        c=b.copy();S=[A]
        for m in pv:S.append(c.san(m));c.push(m)
        t=target([r[0],0,0,0,S]);tot+=1
        if not t or t[0] is None:continue
        p=chess.Board(r[0]).piece_at(t[0])
        if not p or p.color==me:continue
        o=chess.square_name(t[0]);d=b.copy();rep=pv[0]
        # the piece must still stand on its square after their reply, and my next move must take it or hit it
        moved=rep.from_square==t[0];d.push(rep);m2=pv[1];cap=m2.to_square==t[0];d2=d.copy();d2.push(m2)
        hit=not moved and (cap or (d2.piece_at(t[0])==p and m2.to_square in d2.attackers(me,t[0])))
        if o!=r[11] and not hit:continue
        C[o]+=1
        if hit:F.setdefault(o,Counter())[S[2]]+=1
    if tot<4:return k,0
    B=chess.Board(r[0]);v=lambda o:V[B.piece_type_at(chess.parse_square(o))] or 9
    L=sorted([o for o,c in C.items() if o!=r[11] and c>=max(2,tot*.25) and (v(o)>=3 or v(o)>=v(r[11]))],key=lambda o:(-C[o],-v(o)))
    if not L:return k,0
    o=L[0];one1=S0(b,r,me)
    cs=[x for x,_ in F[o].most_common() if 'x'+o in x] or [F[o].most_common(1)[0][0]]
    return k,[one1,cs[0],o,chess.piece_symbol(B.piece_type_at(chess.parse_square(o))).lower()]
def S0(b,r,me):
    """my move after the best defence, when it takes or hits the marked piece at once"""
    d=b.copy();sq=chess.parse_square(r[11])
    try:
        rep=d.parse_san(r[4][1]);d.push(rep)
        if rep.from_square==sq:sq=rep.to_square
        m=d.parse_san(r[4][2]);san=d.san(m);cap=m.to_square==sq;d.push(m)
        return san if cap or (d.piece_at(sq) and d.piece_at(sq).color!=me and m.to_square in d.attackers(me,sq)) else None
    except Exception:return None
def init():
    global E;E=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');E.configure({'Threads':1,'Hash':64})
if __name__=='__main__':
    p=sys.argv[1];s=open(p).read();i=s.index('[',s.index('window.HOWWIN'));D,e=json.JSONDecoder().raw_decode(s[i:])
    with Pool(7,init) as P:R=dict(P.map(one,list(enumerate(D)),chunksize=6))
    n=0
    for k,r in enumerate(D):
        while len(r)<16:r.append(0)
        r[16:]=[R[k] or 0];n+=bool(R[k])
        if R[k] and '--write' not in sys.argv:print(k,r[0],r[3][0],'| line',' '.join(map(str,r[4][:6])),'|',R[k],'|',r[6])
    print(len(D),'two targets:',n)
    if '--write' in sys.argv:open(p,'w').write(s[:i]+json.dumps(D,separators=(',',':'),ensure_ascii=False)+s[i+e:])
