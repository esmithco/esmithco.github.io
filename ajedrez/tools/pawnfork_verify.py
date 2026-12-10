import json, chess, chess.engine, sys, random
from multiprocessing import Pool
def sc(i,X): return i['score'].pov(X).score(mate_score=10000)
E=None
def init():
  global E;E=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');E.configure({'Threads':1,'Hash':64})
def work(c):
  try:
    b=chess.Board(c['fen']);X=b.turn
    if b.legal_moves.count()<3 or not c.get('prev'): return None
    i0=E.analyse(b,chess.engine.Limit(depth=14));e0=sc(i0,X)
    if e0<-150 or e0>600: return None
    m=b.parse_san(c['move']);b.push(m)
    i1=E.analyse(b,chess.engine.Limit(depth=14));e1=sc(i1,X);pv=i1.get('pv',[])
    if not pv: return None
    sans=[];bb=b.copy()
    for mm in pv[:8]: sans.append(bb.san(mm));bb.push(mm)
    F=dict((f,t) for f,t in c['forks']);drop=e0-e1;tg=None
    if drop>=150 and sans[0] in F: tg='p'
    elif drop<=40 and e1>=-150: tg='s'
    if not tg: return None
    f=sans[0] if tg=='p' else c['forks'][0][0]
    return {'fen':c['fen'],'prev':c['prev'],'move':c['move'],'kind':tg,'sq':F[f],'fork':f,'pv':sans,'e0':e0,'e1':e1,'mine':c['mine'],'meta':c['meta']}
  except Exception as ex: return None
if __name__=='__main__':
  C=json.load(open(sys.argv[1]));random.seed(1)
  if len(sys.argv)>3: random.shuffle(C);C=C[:int(sys.argv[3])]
  with Pool(8,initializer=init) as p: R=[r for r in p.map(work,C,chunksize=8) if r]
  json.dump(R,open(sys.argv[2],'w'))
  from collections import Counter;print(Counter((r['kind'],r['mine']) for r in R))
