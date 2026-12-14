"""Dec 14 ("not only hanging pieces: maybe a knight move that forks, putting pressure on a pawn with two pieces, the queen to a square
with check that attacks a rook — that can win a game too"): '¿Cómo lo ganas?' bank.
From HIS rapid games: his turn, nothing is free right now (no capture with SEE >= 1, so it is not '¿Algo gratis?'), the previous move
was not a capture (no recapture pending), not in check, and the engine's best move is NOT a capture yet wins material for good
(>= 1 point once the captures stop) against the best defence, clearly better than the 2nd move. Mates are left to 'Ver el mate'.
Phase 1 depth 10 multipv 2 (cheap filter) → phase 2 depth 16 multipv 4.
Rows: [fen, prevFen, lastSan, answers[], pv SAN[], gain, tag, missed(1/0), date, evalBest(cp, his side), hisSan]
tag: fork (the moved piece attacks 2+ targets or gives check and attacks), pile (the won thing is a pawn), pin, disc (discovered
attack), trap (a piece with no safe square), other.
Usage (scratch dir): python howwin.py out.json games.json [since=YYYYMMDD]"""
import json,sys,io,datetime,chess,chess.pgn,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from safe import see,V
SF='/opt/homebrew/bin/stockfish'
import os
PLY0,PLY1=int(os.environ.get('PLY0','14')),int(os.environ.get('PLY1','999'))   # Dec 14: PLY0=6 PLY1=14 = the opening ("I miss a good move because I follow the opening")
def mat(b,me):
  return sum((V[p.piece_type] if p.piece_type!=6 else 0)*(1 if p.color==me else -1) for p in b.piece_map().values())
def nothing_free(b):
  for m in b.legal_moves:
    if b.is_capture(m) and b.piece_at(m.to_square):
      bb=b.copy(stack=False);bb.push(m)
      if V[b.piece_at(m.to_square).piece_type]-see(bb,m.to_square)>=1:return False
  return True
def settle2(b,pv,me,n=7,cap=11):
  bb=b.copy(stack=True);lc=False;k=0
  for m in pv:
    if k>=cap or (k>=n and not lc):break
    if m not in bb.legal_moves:break
    lc=bb.is_capture(m);bb.push(m);k+=1
  return mat(bb,me),k
def sc(i,me):
  s=i['score'].pov(me)
  return None if s.is_mate() else s.score()
def tag(b,m,pv,me):
  bb=b.copy(stack=False);bb.push(m);p=bb.piece_at(m.to_square)
  # what the moved piece attacks
  tg=[s for s in bb.attacks(m.to_square) if bb.piece_at(s) and bb.piece_at(s).color!=me and (bb.piece_at(s).piece_type==6 or V[bb.piece_at(s).piece_type]>V[p.piece_type] or not bb.attackers(not me,s))]
  if bb.is_check() and len(tg)>=2:return 'fork'
  if len(tg)>=2:return 'fork'
  # discovered: another piece of mine now attacks something it did not
  for s,q in bb.piece_map().items():
    if q.color==me and s!=m.to_square:
      new=set(bb.attacks(s))-set(b.attacks(s))
      if any(bb.piece_at(t) and bb.piece_at(t).color!=me and bb.piece_at(t).piece_type>=2 for t in new):return 'disc'
  # pin: the attacked piece is pinned
  if any(bb.is_pinned(not me,t) for t in bb.attacks(m.to_square) if bb.piece_at(t) and bb.piece_at(t).color!=me):return 'pin'
  # what falls in the line
  c=b.copy(stack=False);won=None
  for x in pv[:9]:
    if x not in c.legal_moves:break
    if c.turn==me and c.is_capture(x) and c.piece_at(x.to_square):won=won or c.piece_at(x.to_square).piece_type
    c.push(x)
  if won==1:return 'pile'
  if len(tg)==1 and tg[0]:
    t=tg[0];q=bb.piece_at(t)
    if q.piece_type!=6:
      bb2=bb.copy(stack=False);bb2.turn=not me
      if not any(mm.from_square==t and see(_after(bb2,mm),mm.to_square)==0 for mm in bb2.legal_moves):return 'trap'
  return 'other'
def _after(b,m):
  bb=b.copy(stack=False);bb.push(m);return bb
def an(x):
  me=chess.WHITE if x['white']['username'].lower()=='esmithco' else chess.BLACK
  g=chess.pgn.read_game(io.StringIO(x['pgn']));eng=chess.engine.SimpleEngine.popen_uci(SF)
  date=datetime.datetime.fromtimestamp(x['end_time']).strftime('%Y%m%d');out=[];b=g.board();prev=None;prevmv=None;prevb=None
  for nd in g.mainline():
    mv=nd.move
    if b.turn==me and PLY0<=b.ply()<PLY1 and prev and not b.is_check() and not (prevb.is_capture(prevmv)) and len(list(b.legal_moves))>=6 and nothing_free(b):
      r=eng.analyse(b,chess.engine.Limit(depth=10),multipv=2)
      if len(r)==2:
        s1,s2=sc(r[0],me),sc(r[1],me);m1=r[0]['pv'][0]
        if s1 is not None and s2 is not None and -150<=s1<=600 and s1-s2>=110 and not b.is_capture(m1) and not m1.promotion:
          m0,_=settle2(b,r[0]['pv'],me)
          if m0-mat(b,me)>=1:out.append([b.fen(),prev,prevb.san(prevmv),b.san(mv),date])
    prevb=b.copy(stack=True);prev=b.fen();prevmv=mv;b.push(mv)
  eng.quit();return out
def ver(c):
  fen,prev,last,his,date=c;b=chess.Board(fen);me=b.turn;eng=chess.engine.SimpleEngine.popen_uci(SF)
  try:
    r=eng.analyse(b,chess.engine.Limit(depth=16),multipv=4)
    s=[sc(i,me) for i in r];best=r[0]['pv'][0]
    if s[0] is None or b.is_capture(best) or best.promotion or not (-150<=s[0]<=600):return None
    if len(r)>1 and s[1] is not None and s[0]-s[1]<100:return None
    pv=r[0]['pv']
    if any(i['score'].is_mate() for i in r[:1]):return None
    g0,k=settle2(b,pv,me);gain=g0-mat(b,me)
    if gain<1:return None
    # the material must be won within the line, not only later: check the 2nd move of the line still makes sense
    ans=[b.san(i['pv'][0]) for i,v in zip(r,s) if v is not None and v>=s[0]-40 and not b.is_capture(i['pv'][0])]
    bb=b.copy();sans=[]
    for m in pv[:max(k,4)]:
      if m not in bb.legal_moves:break
      sans.append(bb.san(m));bb.push(m)
    return [fen,prev,last,ans,sans,gain,tag(b,best,pv,me),0 if his in ans else 1,date,s[0],his]
  finally:eng.quit()
if __name__=='__main__':
  since=sys.argv[3] if len(sys.argv)>3 else '20250101'
  G=[x for x in json.load(open(sys.argv[2])) if x.get('time_class')=='rapid' and datetime.datetime.fromtimestamp(x['end_time']).strftime('%Y%m%d')>=since]
  print(len(G),'games',flush=True)
  with Pool(7) as p:C=[c for cc in p.map(an,G,chunksize=4) for c in cc]
  print(len(C),'candidates',flush=True)
  with Pool(7) as p:R=[r for r in p.map(ver,C,chunksize=2) if r]
  from collections import Counter
  print(len(R),'rows; missed',sum(r[7] for r in R),'tags',Counter(r[6] for r in R),'gain',Counter(r[5] for r in R))
  json.dump(R,open(sys.argv[1],'w'))
