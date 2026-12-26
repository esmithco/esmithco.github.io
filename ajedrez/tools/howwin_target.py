#!/usr/bin/env python3
"""¿Cómo lo ganas? — the piece that is marked after a first miss (Dec 25).
His screenshot: "Mira la pieza marcada: ¿cómo la ganas?" with the ring on f5, an EMPTY square: r[11] was the square where the first capture
of the line happens, not where the piece stands now (108 of 436 rows). Now the line is followed exchange by exchange, the one that wins the
most is taken, and the piece it wins is traced back to the square it stands on in the exercise.
  python3 howwin_target.py comoganas.js out.js [others.json]     (board only, no engine; others = howwin_target.py others …)
  python3 howwin_target.py others comoganas.js others.json       (Stockfish depth 14, 5 lines: other moves that also win material)
r[11] = square of that piece now, r[12] = its type, r[13]/r[14] = my attackers / their defenders right after the move (0/0 when it is
taken on another square). A 'pile' tag whose target is not a pawn taken where it stands becomes 'trap' (it has no safe square) or 'other'.
r[15] = {san: points} other moves that win something too: as much as the answer = right; less = "ganas un peón, pero hay una que gana más"."""
import sys,json,chess
from collections import Counter
V={1:1,2:3,3:3,4:5,5:9,6:0}
def see(b,sq):
    """material the side to move wins by capturing on sq (cheapest first)"""
    A=[m for m in b.legal_moves if m.to_square==sq and b.is_capture(m)]
    if not A:return 0
    m=min(A,key=lambda m:V[b.piece_type_at(m.from_square)] or 99);v=V[b.piece_type_at(sq) or 1];c=b.copy(stack=False);c.push(m);return max(0,v-see(c,sq))
def target(r):
    b=chess.Board(r[0]);me=b.turn;c=b.copy();org={s:s for s in b.piece_map()};G=[];last=None
    for x in r[4]:
        try:m=c.parse_san(x)
        except Exception:break
        cap=c.is_capture(m);sq=m.to_square
        if cap:
            vs=sq if c.piece_at(sq) else chess.square(chess.square_file(sq),chess.square_rank(m.from_square));t=c.piece_type_at(vs);v=V[t]*(1 if c.turn==me else -1)
            if not G or last!=sq:G.append([0,[],c.turn==me])
            G[-1][0]+=v
            if c.turn==me:G[-1][1].append((V[t],org.get(vs),t,vs))
            org.pop(vs,None)
        last=sq if cap else None
        o=org.pop(m.from_square,None);org[sq]=o
        if c.is_castling(m):
            a,z=((7,5) if chess.square_file(sq)==6 else (0,3));rk=chess.square_rank(sq);org[chess.square(z,rk)]=org.pop(chess.square(a,rk),None)
        c.push(m)
    G=[g for g in G if g[1] and g[0]>0]
    if not G:return None
    # I start the exchange: what I take first is the point; they start it: the biggest thing I take back is
    g=max(G,key=lambda g:g[0]);v,o,t,at=g[1][0] if g[2] else max(g[1],key=lambda z:z[0]);return o,t,at
def trapped(b,sq,opp):
    """after my move: the piece is attacked and every move of it still loses it"""
    c=b.copy(stack=False)
    if c.turn!=opp:return False
    n=c.copy(stack=False);n.turn=not opp;n.ep_square=None
    if n.is_valid() and see(n,sq)<=0:return False
    for m in c.legal_moves:
        if m.from_square!=sq:continue
        got=V[c.piece_type_at(m.to_square)] if c.is_capture(m) and c.piece_type_at(m.to_square) else 0;d=c.copy(stack=False);d.push(m)
        if see(d,m.to_square)-got<=0:return False
    return True
def fix(r):
    b=chess.Board(r[0]);me=b.turn;t=target(r);r=r+[None]*(15-len(r))
    if not t or t[0] is None or not b.piece_at(t[0]) or b.piece_at(t[0]).color==me:r[11:15]=[None,None,0,0];return r,'none'
    old=r[11];o,ty,at=t;r[11]=chess.square_name(o);r[12]=chess.piece_symbol(b.piece_type_at(o));a=b.copy(stack=False);a.push(a.parse_san(r[3][0] if r[3] else r[4][0]))
    r[13],r[14]=(len(a.attackers(me,o)),len(a.attackers(not me,o))) if at==o else (0,0)
    if r[6]=='pile' and (ty!=1 or at!=o):r[6]='trap' if trapped(a,o,not me) else 'other'
    return r,'same' if old==r[11] else 'moved'
def others(src,out,only=None):
    import chess.engine
    s=open(src).read();i=s.index('[',s.index('window.HOWWIN'));D,_=json.JSONDecoder().raw_decode(s[i:]);e=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');e.configure({'Threads':1,'Hash':64})
    bal=lambda b,me:sum(V[p.piece_type]*(1 if p.color==me else -1) for p in b.piece_map().values());R={}
    keep=json.load(open(only)) if only else None
    for r in D:
        if keep is not None and r[0] not in keep:continue
        b=chess.Board(r[0]);me=b.turn;b0=bal(b,me);q={}
        I=e.analyse(b,chess.engine.Limit(depth=14),multipv=5);wp=lambda c:100/(1+2.718281828**(-.00368208*max(-1500,min(1500,c))));s0=I[0]['score'].pov(me).score(mate_score=100000)
        for x in I[1:]:
            sc=x['score'].pov(me).score(mate_score=100000)
            if sc is None or sc<0 or wp(s0)-wp(sc)>=20:continue      # it must also leave him well: a pawn that costs the position is no win
            c=b.copy(stack=False);k=0;pv=x['pv']
            while k<len(pv) and (k<7 or c.is_capture(pv[k])):c.push(pv[k]);k+=1
            g=bal(c,me)-b0
            if g>=1 and b.san(pv[0]) not in r[3]:q[b.san(pv[0]).rstrip('+#')]=g
        if q:R[r[0]]=q
    e.quit();json.dump(R,open(out,'w'));print(len(R),'rows with another winning move')
if __name__=='__main__':
    if sys.argv[1]=='others':others(*sys.argv[2:5]);sys.exit()
    O=json.load(open(sys.argv[3])) if len(sys.argv)>3 else {}
    s=open(sys.argv[1]).read();i=s.index('[',s.index('window.HOWWIN'));D,e=json.JSONDecoder().raw_decode(s[i:]);C=Counter();out=[]
    for k,r in enumerate(D):
        r,w=fix(r);C[w]+=1;r=r[:15]+([O[r[0]]] if r[0] in O else []);out.append(r)
        if w=='none' or k==84:print(k,w,json.dumps(r))
    assert all(r[11] is None or chess.Board(r[0]).piece_at(chess.parse_square(r[11])).color!=chess.Board(r[0]).turn for r in out)
    open(sys.argv[2],'w').write(s[:i]+json.dumps(out,separators=(',',':'),ensure_ascii=False)+s[i+e:]);print(C,Counter(r[6] for r in out))
