"""Dec 28 2026 — mios.js (window.MIOS): the moments of his newest real games where ONE move of his cost material or mate, for the
first part of the daily session (item {t:'mist'}).
usage: mios.py <games.json> <out.js> <since YYYY-MM-DD> [until]
then: mios_why.py mios.js mios.js (the reason of each good move, row[15]) and mios_ataque.py comoganas.js mios.js
games.json = the output of ~/ChessOUT-datos/transferencia/new.py (depth-12 evals of every move). Every candidate is measured again at depth 16.
Row: [fen, prevFen, their last move, right answers (<= 60 cp below the best), best line, null, his game move, his line (move + punishment),
eval before, eval after, end time, game id, move number, seconds he thought, kind of miss]. Newest first, at most 2 per game.
Dec 28, later (his screenshot, ...Qxg2 already played: "this exercise came too late, the moment I had to see was the one before"): he had moved the
bishop that guarded g2 (7.Bc4, a pawn: +0.2 -> -1.6), but only losses of 2+ points counted, so the bank showed the move AFTER it. Now a pawn counts,
the FIRST mistake of the game comes first, and a position that his own previous moves had already damaged is never used."""
import sys,json,math,chess,chess.engine,datetime as D
from multiprocessing import Pool
V={1:1,2:3,3:3,4:5,5:9,6:0};wp=lambda c:100/(1+math.exp(-0.00368*max(-1500,min(1500,c))));cl=lambda c:max(-1000,min(1000,c))
def mat(b,me):return sum(V[p.piece_type]*(1 if p.color==me else -1) for p in b.piece_map().values())
def cand(r):
    b=chess.Board();s=0 if r['me']=='w' else 1;o=[];pf=None;ls=None
    for i,san in enumerate(r['sans']):
        m=b.parse_san(san);f=b.fen()
        if i%2==s and i>=9 and pf:
            a,e=r['ev'][i],r['ev'][i+1]
            # late = what he had in his last 3 moves is already gone (his own mistake is on the board)
            # or his move just before was already a mistake (…Qxg2 after 7.Bc4: the opponent gave part of it back, the moment is still 7)
            late=a<100 and (max([cl(r['ev'][i-2*k]) for k in(1,2,3) if i-2*k>=0]+[-999])-a>=80 or (i>=2 and cl(r['ev'][i-2])-cl(r['ev'][i-1])>=80))
            if -100<=a<=700 and not late and cl(a)-cl(e)>=120 and wp(a)-wp(e)>=9 and e<150 and b.legal_moves.count()>=5 and not b.is_check():
                t=(r['ck'][i-2]-r['ck'][i]) if r['ck'][i] is not None and r['ck'][i-2] is not None else None
                o.append((wp(a)-wp(e),[f,pf,ls,san,r['end'],r['url'].split('/')[-1],i//2+1,None if t is None else max(0,round(t))]))
        b.push(m);pf=f;ls=san
    k=o[:2]+[x for x in sorted(o,key=lambda x:-x[0]) if x not in o[:2]][:1];return [x[1] for x in k]
def init():
    global E;E=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');E.configure({'Threads':1,'Hash':64})
def line(b,pv,n):
    b=b.copy();o=[]
    for m in pv[:n]:o.append(b.san(m));b.push(m)
    return o,b
def one(c):
    f,pf,ls,san,end,gid,no,t=c;b=chess.Board(f);me=b.turn;L=chess.engine.Limit(depth=16,time=9)   # the time cap: one position once kept a worker busy for minutes
    R=E.analyse(b,L,multipv=6);sc=lambda x:x['score'].pov(me).score(mate_score=10000);s0=sc(R[0])
    # the one shown = the most natural of the equally good ones (castle, bring out a piece, capture), not the engine's odd f3
    def nat(x):
        q=x['pv'][0];pc=b.piece_type_at(q.from_square);h=chess.square_rank(q.from_square)==(0 if me else 7)
        return 3 if b.is_castling(q) else 2 if pc in(2,3) and h else 1 if b.is_capture(q) else 0
    top=max([x for x in R if s0-sc(x)<=35],key=lambda x:(nat(x),sc(x)));R=[top]+[x for x in R if x is not top]
    ok=[b.san(x['pv'][0]) for x in R if s0-sc(x)<=60]
    m=b.parse_san(san);
    if b.san(m) in ok:return None
    c2=b.copy();c2.push(m);A=E.analyse(c2,L);s1=A['score'].pov(me).score(mate_score=10000)
    if s0<-100 or s0>700 or cl(s0)-cl(s1)<120 or wp(s0)-wp(s1)<9 or s1>=150:return None
    # what he loses must be concrete: mate, or 1+ point once the captures stop
    k=c2.copy();lost=False;pv=A.get('pv') or []
    base=mat(b,me)
    for i,q in enumerate(pv[:10]):
        cap=k.is_capture(q);k.push(q)
        if i>=1 and not (i+1<len(pv) and k.is_capture(pv[i+1])) and mat(k,me)-base<=-1 and i%2==1:lost=True;n=i+1;break
        if k.is_checkmate():lost=True;n=i+1;break
    if not lost and s1>-9000:return None
    if not lost:n=8
    gl,_=line(b,R[0]['pv'],7);bl,_=line(c2,pv,min(9,n+1))
    return [f,pf,ls,ok,gl,None,b.san(m),[b.san(m)]+bl,cl(s0) if abs(s0)<9000 else s0,cl(s1) if abs(s1)<9000 else s1,end,gid,no,t]
def kind(r):
    # what he did not look at: the same rules as misKind in app.js (row[14]); the first four are seen by looking at the piece that moved / what is attacked
    b=chess.Board(r[0]);me=b.turn;m=b.parse_san(r[7][0]);a=b.copy();a.push(m)
    if len(r[7])<2:return ''
    q=a.parse_san(r[7][1])
    if a.is_capture(q) and a.piece_at(q.to_square):
        if q.to_square==m.to_square:return 'land'
        if m.from_square in b.attackers(me,q.to_square) and m.to_square not in a.attackers(me,q.to_square):return 'guard'
        if q.from_square in b.attackers(not me,q.to_square):
            p=chess.Board(r[1]);return 'last' if p.parse_san(r[2]).to_square==q.from_square else 'was'
    return 'chk' if r[7][1][-1] in '+#' else 'thr'
if __name__=='__main__':
    ts=lambda x:D.datetime.strptime(x,'%Y-%m-%d').timestamp()
    a=ts(sys.argv[3]);z=ts(sys.argv[4]) if len(sys.argv)>4 else 9e12
    G=[r for r in json.load(open(sys.argv[1])) if a<=r['end']<z and len(r['sans'])>=16];C=[c for r in G for c in cand(r)]
    print(len(G),'games',len(C),'candidates',flush=True)
    with Pool(7,init) as p:R=[r for r in p.map(one,C,chunksize=2) if r]
    n={};O=[]
    for r in sorted(R,key=lambda r:(-r[10],r[12])):
        n[r[11]]=n.get(r[11],0)+1
        if n[r[11]]<=2:O.append(r+[kind(r)])
    open(sys.argv[2],'w').write('/* Generated by tools/mios.py (Dec 28 2026): moments of his real rapid games where one move cost material or mate (Stockfish depth 16). Newest first. */\nwindow.MIOS='+json.dumps(O,ensure_ascii=False,separators=(',',':'))+';\n');print(len(O),'rows')
