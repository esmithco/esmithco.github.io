"""New winning positions (Lichess Elite 2400+ games) for the 'Gana la partida' ladder: the side to move is clearly winning
(depth 14, not a forced mate already, not in check, >= 6 legal moves, >= 4 pieces besides kings so it is a real game). Bands by eval."""
import json, sys, random, chess, chess.engine
from multiprocessing import Pool
SF='/opt/homebrew/bin/stockfish'
BANDS={1:(700,2500),2:(450,700),3:(300,450),5:(200,300)}
def band(cp):
    for k,(a,b) in BANDS.items():
        if a<=cp<b: return k
def work(g):
    eng=chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads':1,'Hash':32})
    b=chess.Board(); out=[]; prev=None; last=None; got=set()
    for ply,s in enumerate(g['sans']):
        try: m=b.parse_san(s)
        except Exception: break
        if ply>=24 and ply%3==0 and not b.is_check() and b.legal_moves.count()>=6 and len([p for p in b.piece_map().values() if p.piece_type!=6])>=4:
            try:
                i=eng.analyse(b,chess.engine.Limit(depth=8)); sc=i['score'].pov(b.turn)
                cp=sc.score(mate_score=100000)
                if not sc.is_mate() and cp>=200:
                    j=eng.analyse(b,chess.engine.Limit(depth=14)); sc2=j['score'].pov(b.turn)
                    k=None if sc2.is_mate() else band(sc2.score())
                    if k and k not in got: got.add(k); out.append([k,b.fen(),sc2.score(),prev,last])
            except Exception: pass
        prev=b.fen(); last=s; b.push(m)
        if len(got)>=2: break
    eng.quit(); return out
if __name__=='__main__':
    random.seed(4); d=json.load(open('../mid/sel.json'))
    G=[g for v in d['op'].values() for g in v]+d['rk']; random.shuffle(G); G=G[:3000]
    R=[]
    with Pool(7) as p:
        for i,r in enumerate(p.imap_unordered(work,G,chunksize=4)): R+=r
    json.dump(R,open('lad.json','w'))
    from collections import Counter; print(Counter(x[0] for x in R))
