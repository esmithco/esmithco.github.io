"""Nov 28 ("build the app on my most recurrent mistakes"): 'after my move, their piece attacks two things' positions for the safety drill.
From HIS rapid games: him to move; a candidate move that does NOT hang anything by itself (SEE), but after it the opponent has a
THREAT: their first reply is not a capture (a check, a double attack, a pin or a threat), and by the end of the engine line
(depth 12, measured after the opponent's capture) he is >= 2 points down. His real moves are kept first (real=1).
Rows (same format as seguras.js, kind 'f'): [fen, prevFen, move, 'f', lostSq, firstReplySAN, lostValue, real, date, lineSAN, double(1 = check or attacks two)]
Usage (scratch dir, venv): python forks.py out.json games1.json ..."""
import json,sys,io,random,datetime,chess,chess.pgn,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from safe import see,hangs,V
def mat(b,c):return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values() if p.piece_type!=6)
def an(x):
  me=chess.WHITE if x['white']['username'].lower()=='esmithco' else chess.BLACK
  g=chess.pgn.read_game(io.StringIO(x['pgn']));eng=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish')
  rnd=random.Random(x['end_time']+7);out=[];b=g.board();prev=None;date=datetime.datetime.fromtimestamp(x['end_time']).strftime('%Y%m%d')
  L=chess.engine.Limit(depth=12)
  def ev(bb):i=eng.analyse(bb,L);return i['score'].pov(me).score(mate_score=10000),i.get('pv',[])
  for k,nd in enumerate(g.mainline()):
    mv=nd.move
    if b.turn==me and b.ply()>=14 and prev and not b.is_check() and b.legal_moves.count()>=4:
      s0=None;cands=[]
      for m in b.legal_moves:
        if b.piece_at(m.from_square).piece_type==6:continue
        b2=b.copy(stack=False);b2.push(m)
        if hangs(b2,me) or b2.is_checkmate():continue
        cands.append(m)
      rnd.shuffle(cands);cands.sort(key=lambda m:0 if m==mv else 1)
      for m in cands[:5]:
        if s0 is None:
          s0,_=ev(b)
          if not -250<=s0<=500:break
        b2=b.copy(stack=False);b2.push(m);s1,pv=ev(b2)
        if s0-s1<250 or len(pv)<3:continue
        r1=pv[0];bb=b2.copy(stack=False)
        chk=bb.gives_check(r1);bb.push(r1)
        hit=[sq for sq in bb.attacks(r1.to_square) if bb.piece_at(sq) and bb.piece_at(sq).color==me and bb.piece_at(sq).piece_type in(2,3,4,5,6)]
        if b2.is_capture(r1):continue   # a plain capture is the 'free piece' drill; here their FIRST reply is a threat
        dbl=1 if (chk or len(hit)>=2) else 0
        # follow the line; the lost piece = first of his pieces captured by the opponent; count after the opponent's moves
        m0=mat(b,me);bb=b2.copy(stack=False);lost=None;cap=None;lv=0;ms=[]
        for j,mm in enumerate(pv[:6]):
          if j==2 and bb.is_capture(mm) and bb.piece_at(mm.to_square) and bb.piece_at(mm.to_square).color==me:
            lost=mm.to_square;cap=bb.san(mm);lv=V[bb.piece_at(mm.to_square).piece_type]   # taken on their SECOND move
          bb.push(mm);ms.append(mat(bb,me)-m0)
        # >= 2 down after their capture AND after my best answer to it (j=3), and still down at the end of the line
        if lost is None or lv<3 or len(ms)<4 or ms[2]>-2 or ms[3]>-2 or ms[-1]>-2:continue
        out.append([b.fen(),prev,b.san(m),'f',chess.square_name(lost),b2.san(r1),lv,1 if m==mv else 0,date,b2.variation_san(pv[:4]),dbl])
        break
    prev=b.fen();b.push(mv)
  eng.quit();return out
if __name__=='__main__':
  G=[]
  for f in sys.argv[2:]:G+=[x for x in json.load(open(f))['games'] if x.get('time_class')=='rapid' and x.get('rules')=='chess']
  with Pool(7) as p:R=p.map(an,G)
  rows=[r for rr in R for r in rr]
  from collections import Counter
  print(len(G),'games',len(rows),'fork rows','real',sum(r[7] for r in rows),Counter(r[5][0] for r in rows))
  json.dump(rows,open(sys.argv[1],'w'))
