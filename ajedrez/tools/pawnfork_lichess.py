import chess, chess.pgn, json, sys, io
from pawnfork_scan import scan
from multiprocessing import Pool
def load(start,n):
  f=open('../lich/lichess_elite_2025-10.pgn');gs=[];i=0
  while True:
    off=f.tell()
    h=chess.pgn.read_headers(f)
    if h is None: break
    if i>=start:
      gs.append(off)
      if len(gs)>=n: break
    i+=1
  return gs
def work(offs):
  f=open('../lich/lichess_elite_2025-10.pgn');games=[]
  for o in offs:
    f.seek(o);g=chess.pgn.read_game(f)
    if g is None: continue
    tc=g.headers.get('TimeControl','')
    sans=[];b=g.board()
    for m in g.mainline_moves(): sans.append(b.san(m));b.push(m)
    games.append((sans,{'site':g.headers.get('Site'),'tc':tc}))
  return scan(games, lambda m: None)
if __name__=='__main__':
  N=int(sys.argv[1]);S0=int(sys.argv[2]) if len(sys.argv)>2 else 0;offs=load(S0,N);chunks=[offs[i::8] for i in range(8)]
  with Pool(8) as p: res=p.map(work,chunks)
  out=[x for r in res for x in r];print(len(out));json.dump(out,open(sys.argv[3] if len(sys.argv)>3 else 'lich_cand.json','w'))
