"""Nov 29 ("I forget what my pieces are controlling, so I don't see that I can take pieces"): the offensive mirror of the safety drill.
From HIS rapid games: positions right after the opponent's move where he can win a piece for free (a capture with SEE >= 2 that the
engine also plays, depth 12) — 'g' rows, real=1 when he did NOT take it in the game — and positions where a capture looks tempting
(a piece >= 3 is attacked) but nothing is free (best capture SEE <= 0) — 'n' rows. Rows:
[fen, prevFen, kind g/n, target square, capture SAN (g) or '', value, missed-in-game (g), date]
Usage (scratch dir, venv): python free.py out.json games1.json ..."""
import json,sys,io,random,datetime,chess,chess.pgn,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from safe import see,V
def frees(b):
  """captures for the side to move that win >= 2 (SEE), best first"""
  out=[]
  for m in b.legal_moves:
    if not b.is_capture(m) or not b.piece_at(m.to_square):continue
    v=V[b.piece_at(m.to_square).piece_type]
    bb=b.copy(stack=False);bb.push(m);g=v-see(bb,m.to_square)
    if g>=2:out.append((g,m))
  return sorted(out,key=lambda x:-x[0])
def _after(b,m):
  bb=b.copy(stack=False);bb.push(m);return bb
def an(x):
  me=chess.WHITE if x['white']['username'].lower()=='esmithco' else chess.BLACK
  g=chess.pgn.read_game(io.StringIO(x['pgn']));eng=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish')
  rnd=random.Random(x['end_time']+11);out=[];b=g.board();prev=None;prevb=None;prevmv=None;date=datetime.datetime.fromtimestamp(x['end_time']).strftime('%Y%m%d');nn=0
  for nd in g.mainline():
    mv=nd.move
    lastcap=prevb is not None and prevmv is not None and prevb.is_capture(prevmv)
    if b.turn==me and b.ply()>=12 and prev and not b.is_check() and not lastcap:   # a recapture after a trade is not a 'free piece'
      fr=frees(b)
      if fr:
        i=eng.analyse(b,chess.engine.Limit(depth=12));pv=i.get('pv',[]);s=i['score'].pov(me).score(mate_score=10000)
        best=pv[0] if pv else None
        tg=[m for g2,m in fr if m==best]
        if tg and s>-300:
          m=tg[0];out.append([b.fen(),prev,'g',chess.square_name(m.to_square),b.san(m),fr[0][0],0 if mv.to_square==m.to_square and b.is_capture(mv) else 1,date])
      elif nn<2 and rnd.random()<.25:
        caps=[m for m in b.legal_moves if b.is_capture(m) and b.piece_at(m.to_square) and V[b.piece_at(m.to_square).piece_type]>=3]
        # Dec 1 ("you said nothing was free, I took a pawn and it was free"): no capture may win even a pawn (SEE >= 1)
        if caps and not any(b.is_capture(m) and b.piece_at(m.to_square) and V[b.piece_at(m.to_square).piece_type]-see(_after(b,m),m.to_square)>=1 for m in b.legal_moves):
          i=eng.analyse(b,chess.engine.Limit(depth=10));s=i['score'].pov(me).score(mate_score=10000)
          if -250<=s<=250:out.append([b.fen(),prev,'n','','',0,0,date]);nn+=1
    prev=b.fen();prevb=b.copy(stack=False);prevmv=mv;b.push(mv)
  eng.quit();return out
if __name__=='__main__':
  G=[]
  for f in sys.argv[2:]:G+=[x for x in json.load(open(f))['games'] if x.get('time_class')=='rapid' and x.get('rules')=='chess']
  with Pool(7) as p:R=p.map(an,G)
  rows=[r for rr in R for r in rr]
  from collections import Counter
  g=[r for r in rows if r[2]=='g']
  print(len(G),'games; free pieces',len(g),'missed in game',sum(r[6] for r in g),'by value',Counter(r[5] for r in g if r[6]),'nothing-free rows',sum(1 for r in rows if r[2]=='n'))
  json.dump(rows,open(sys.argv[1],'w'))
