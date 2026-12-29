"""Dec 29 2026 ("I spend up to a minute, 30 seconds, three moves in a row… what use is an advantage if I have no time left to finish").
Calm moments of HIS games for the daily session (window.MIOSC in mios.js): he thought 15 s or more, nobody could win anything with one capture
(static exchange, both sides), nobody was in check or about to be mated, and at least 5 moves were equally good (within 5 win-% at depth 15),
his own among them. Measured on 106 games (Dec 14-29): he takes ~12 s whether one move is good or six are.

  python3 tools/mios_calma.py all.json mios.js [candidates=600] [seconds=15]      (all.json = output of eng.py; ~1 s per candidate with 7 processes)
Rows, same places as MIOS: [fen, prevFen, their last move, good moves (best first, up to 12), best line, null, his move, null, eval, null, end, game id, move, seconds]"""
import json,sys,math,re,chess,chess.engine
from multiprocessing import Pool
V={1:1,2:3,3:3,4:5,5:9,6:100}
T0=int(sys.argv[4]) if len(sys.argv)>4 else 15   # seconds he thought (it was 25 until v523: «Un solo reloj» uses 7 calm positions a day)
wp=lambda c:100/(1+math.exp(-0.00368*max(-1500,min(1500,c))))
def see(b,sq):
    ms=[m for m in b.legal_moves if m.to_square==sq and b.is_capture(m)]
    if not ms:return 0
    m=min(ms,key=lambda m:V[b.piece_type_at(m.from_square)]);p=b.piece_type_at(sq);b.push(m);g=(V[p] if p else 1)-see(b,sq);b.pop();return max(0,g)
def wins(b):return max([see(b,s) for s in {m.to_square for m in b.legal_moves if b.is_capture(m)}] or [0])
def mate1(b):
    for m in list(b.legal_moves):
        b.push(m);x=b.is_checkmate();b.pop()
        if x:return True
    return False
def calm(b):
    if b.is_check() or b.legal_moves.count()<8 or wins(b)>=1:return False
    n=b.copy();n.push(chess.Move.null());return wins(n)<1 and not mate1(n)
def cand(r):
    o=[];b=chess.Board();me=r['me']=='w';F=[]
    for i,s in enumerate(r['sans']):
        F.append(b.fen())
        if b.turn==me and 12<=i<=74:
            a,c=r['ck'][i],r['ck'][i-2]
            if a is not None and c is not None and c-a>=T0 and abs(r['ev'][i])<=350 and r['ev'][i]-r['ev'][i+1]<60 and calm(b):
                o.append(dict(fen=b.fen(),prev=F[i-1],last=r['sans'][i-1],san=s,t=round(c-a),n=i//2+1,end=r['end'],id=r['url'].split('/')[-1]))
        b.push_san(s)
    return o
def deep(x):
    e=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');e.configure({'Threads':1,'Hash':64});b=chess.Board(x['fen']);me=b.turn;S=[]
    for q in e.analyse(b,chess.engine.Limit(depth=15),multipv=12):
        c=b.copy();p=[]
        for m in q['pv'][:8]:p.append(c.san(m));c.push(m)
        S.append((p[0],q['score'].pov(me).score(mate_score=10000),p))
    e.quit();x['sc']=S;return x
def rows(Z,cap=450):
    out=[];g={}
    for x in sorted(Z,key=lambda x:-x['end']):
        b0=wp(x['sc'][0][1]);G=[s for s,c,_ in x['sc'] if b0-wp(c)<5]
        if len(G)<5 or x['san'] not in G or not calm(chess.Board(x['fen'])) or g.get(x['id'],0)>=2:continue
        g[x['id']]=g.get(x['id'],0)+1
        out.append([x['fen'],x['prev'],x['last'],G,x['sc'][0][2][:6],None,x['san'],None,x['sc'][0][1],None,x['end'],x['id'],x['n'],x['t']])
    return out[:cap]
def write(path,R):
    s=open(path,encoding='utf8').read();s=re.sub(r'\n/\* calm moments[^\n]*\n(window\.MIOSC=[^\n]*\n?)','\n',s).rstrip('\n')
    open(path,'w',encoding='utf8').write(s+'\n/* calm moments (tools/mios_calma.py): he thought 15+ s and 5+ moves were equally good */\nwindow.MIOSC='+json.dumps(R,ensure_ascii=False,separators=(',',':'))+';\n')
if __name__=='__main__':
    A=[r for r in json.load(open(sys.argv[1])) if len(r['sans'])>=20 and r['tc']=='600'];A.sort(key=lambda r:-r['end']);C=[]
    for r in A:
        C+=cand(r)
        if len(C)>=int(sys.argv[3] if len(sys.argv)>3 else 600):break
    with Pool(7) as p:Z=p.map(deep,C,chunksize=1)
    R=rows(Z);write(sys.argv[2],R);print(len(C),'candidates',len(R),'rows')
