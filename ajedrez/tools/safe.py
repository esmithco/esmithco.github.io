"""Nov 28 ("I keep giving my pieces away for free... maybe I have to train something more basic"): the 'Is it safe?' bank.
From HIS rapid games: positions where he is to move (after the opponent's move), with one candidate move shown as an arrow.
  kind 's' = the move is safe (often it LOOKS risky: lands on an attacked square that is guarded enough, or answers an attack)
  kind 'm' = the moved piece can be taken for free (moved to an attacked square)
  kind 'i' = another piece of his is left en prise (the opponent's last move attacked it, or the move took away its defender)
Every hanging move is checked with Stockfish (depth 12): drop >= 2 pawns and the engine's reply captures that piece.
Usage (scratch dir, venv with python-chess):  python safe.py out.js games1.json games2.json ...
Rows: [fen, prevFen, cand SAN, kind, lostSq, captureSAN, lostValue, real(1 = he played it in the game), date]"""
import json,sys,io,random,datetime,chess,chess.pgn,chess.engine
from multiprocessing import Pool
V={1:1,2:3,3:3,4:5,5:9,6:100}
def see(b,sq):
  """gain for the side to move capturing on sq with best play (legal captures only)"""
  t=b.piece_at(sq)
  if not t:return 0
  caps=[m for m in b.legal_moves if m.to_square==sq]
  if not caps:return 0
  m=min(caps,key=lambda m:V[b.piece_at(m.from_square).piece_type])
  b2=b.copy(stack=False);b2.push(m)
  return max(0,V[t.piece_type]-see(b2,sq))
def hangs(b,me):
  """after a move by `me`: his pieces (>= minor) the opponent wins >= 2 on. b = opponent to move"""
  out=[]
  for sq,p in b.piece_map().items():
    if p.color==me and p.piece_type in(2,3,4,5):
      g=see(b,sq)
      if g>=2:out.append((g,sq))
  return sorted(out,reverse=True)
def an(x):
  me=chess.WHITE if x['white']['username'].lower()=='esmithco' else chess.BLACK
  g=chess.pgn.read_game(io.StringIO(x['pgn']));eng=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish')
  L=chess.engine.Limit(depth=12);rnd=random.Random(x['end_time']);out=[];b=g.board();prev=None
  date=datetime.datetime.fromtimestamp(x['end_time']).strftime('%Y%m%d')
  def ev(bb):
    i=eng.analyse(bb,L);return i['score'].pov(me).score(mate_score=10000),i.get('pv',[])
  for nd in g.mainline():
    mv=nd.move
    if b.turn==me and b.ply()>=14 and not b.is_check() and b.legal_moves.count()>=3 and prev is not None:
      # pieces already en prise right now (opponent's last move attacked them)
      bn=b.copy(stack=False);bn.turn=not me
      enprise=[sq for g2,sq in hangs(bn,me)] if not bn.is_check() else []
      cands=[]
      for m in b.legal_moves:
        b2=b.copy(stack=False);b2.push(m)
        if b2.is_checkmate():continue
        h=hangs(b2,me);real=(m==mv)
        if h:
          g2,sq=h[0]
          kind='m' if sq==m.to_square else 'i'
          # natural-looking only: pieces/pawn moves, not king walks; for 'i' the lost piece must have been en prise already or lost its guard
          if b.piece_at(m.from_square).piece_type==6:continue
          cands.append((kind,m,sq,g2,real))
        else:
          moved_to_attacked=b2.is_attacked_by(not me,m.to_square) and b.piece_at(m.from_square).piece_type in(2,3,4,5)
          saves=bool(enprise) and not [1 for g3,s3 in h]
          if moved_to_attacked or saves:cands.append(('s',m,None,0,real))
      if cands:
        s0,_=ev(b)
        if -250<=s0<=600:
          def tempt(c):
            k,m,sq,g2,real=c;b2=b.copy(stack=False);b2.push(m);p=b.piece_at(m.from_square).piece_type
            att=any(b2.piece_at(t) and b2.piece_at(t).color!=me and b2.piece_at(t).piece_type>1 for t in b2.attacks(m.to_square))
            silly=p==5 and k=='m' and b2.attackers(not me,m.to_square) and min(b2.piece_at(a).piece_type for a in b2.attackers(not me,m.to_square))==1
            return (real*10)+(3 if b.is_capture(m) or b2.is_check() or att else 0)+rnd.random()*2-(4 if silly else 0)
          cands.sort(key=lambda c:-tempt(c))
          took={'s':0,'m':0,'i':0}
          for kind,m,sq,g2,real in cands[:6]:
            if took[kind]>=1 or sum(took.values())>=2:continue
            b2=b.copy(stack=False);b2.push(m);s1,pv=ev(b2)
            if kind=='s':
              if s0-s1>60 or s1<-150:continue
              out.append([b.fen(),prev,b.san(m),'s','','',0,1 if real else 0,date]);took['s']+=1
            else:
              if s0-s1<200 or not pv or pv[0].to_square!=sq or not b2.is_capture(pv[0]):continue
              cv=V[b.piece_at(m.to_square).piece_type] if b.piece_at(m.to_square) else (1 if b.is_en_passant(m) else 0)
              if g2-cv<2:continue   # a fair trade (he took something worth as much), not a free piece
              out.append([b.fen(),prev,b.san(m),kind,chess.square_name(sq),b2.san(pv[0]),g2,1 if real else 0,date]);took[kind]+=1
    prev=b.fen();b.push(mv)
  eng.quit()
  rnd.shuffle(out);keep=[r for r in out if r[7] and r[3]!='s'];cap={'s':3,'m':2,'i':2}
  for r in out:
    if r in keep:continue
    if cap[r[3]]>0:cap[r[3]]-=1;keep.append(r)
  return keep
if __name__=='__main__':
  G=[]
  for f in sys.argv[2:]:G+=[x for x in json.load(open(f))['games'] if x.get('time_class')=='rapid' and x.get('rules')=='chess']
  with Pool(7) as p:R=p.map(an,G)
  rows=[r for rr in R for r in rr];seen=set();U=[]
  for r in rows:
    k=r[0]+r[2]
    if k in seen:continue
    seen.add(k);U.append(r)
  from collections import Counter
  print(len(G),'games',len(U),'rows',Counter(r[3] for r in U),'real',Counter(r[3] for r in U if r[7]))
  open(sys.argv[1],'w').write('/* Generated by tools/safe.py (Nov 28): "Is it safe?" positions from his rapid games. Rows: [fen, prevFen, move, kind s/m/i, lostSq, captureSAN, lostValue, real, date] */\nwindow.SAFE='+json.dumps(U,separators=(',',':'))+';\n')
