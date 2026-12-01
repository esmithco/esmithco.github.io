"""Dec 1 (his game: 29.Na5 to win c6; 29...Bxe4 took a pawn AND now guarded c6; 30.Nxc6?? Bxc6 lost the knight — "I calculated it,
then played it fast and didn't see that the bishop now defended the pawn"): moments in HIS games where one of the opponent's pieces
was free for him BEFORE their move (a pawn or more: SEE >= 1 if it were his turn) and their move made it NOT free (same piece, same square, SEE <= 0),
with nothing else free for him (no capture wins even a pawn). Taking it must be a real mistake (depth 12: >= 1.5 worse than the best) and
the position fair (-2.5 .. +2.5). Rows are 'nothing free' rows for gratis.js with r[8] = 'was':
[fen, prevFen, 'n', target, capture SAN, value, 1 = he took it in the game, date, 'was']
Usage: python3 was_free.py out.json <chess.com month archives…>"""
import json,sys,io,datetime,chess,chess.pgn,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from safe import see,V
SF='/opt/homebrew/bin/stockfish'
def gains(b):
  out=[]
  for m in b.legal_moves:
    if b.is_capture(m) and b.piece_at(m.to_square):
      bb=b.copy(stack=False);bb.push(m);out.append((V[b.piece_at(m.to_square).piece_type]-see(bb,m.to_square),m))
  return out
def an(x):
  me=chess.WHITE if x['white']['username'].lower()=='esmithco' else chess.BLACK
  g=chess.pgn.read_game(io.StringIO(x['pgn']));e=None;out=[];date=datetime.datetime.fromtimestamp(x['end_time']).strftime('%Y%m%d')
  b=g.board();nodes=list(g.mainline())
  for k,nd in enumerate(nodes):
    mv=nd.move
    if b.turn!=me and b.ply()>=10 and not b.is_check():
      P=b.copy(stack=False);Q=P.copy(stack=False);Q.turn=me
      if Q.is_valid():
        free={}
        for gn,m in gains(Q):
          if gn>=1:free[m.to_square]=(gn,Q.piece_at(m.to_square))
        if free:
          F=P.copy(stack=False);F.push(mv)
          if not F.is_check() and F.legal_moves.count()>=3 and not any(gn>=1 for gn,_ in gains(F)):
            for sq,(gn,pc) in free.items():
              if mv.from_square==sq or F.piece_at(sq)!=pc:continue
              caps=[m for m in F.legal_moves if m.to_square==sq]
              if not caps:continue
              if e is None:e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':32})
              i=e.analyse(F,chess.engine.Limit(depth=12));s=i['score'].pov(me).score(mate_score=10000)
              if not -250<=s<=250:break
              best_cap=None;worst=None
              for c in caps:
                j=e.analyse(F,chess.engine.Limit(depth=12),root_moves=[c]);sc=j['score'].pov(me).score(mate_score=10000)
                if best_cap is None or sc>best_cap[0]:best_cap=(sc,c)
              if s-best_cap[0]<150:break
              nxt=nodes[k+1].move if k+1<len(nodes) else None
              out.append([F.fen(),P.fen(),'n',chess.square_name(sq),F.san(best_cap[1]),gn,1 if nxt is not None and nxt.to_square==sq and F.is_capture(nxt) else 0,date,'was'])
              break
    b.push(mv)
  if e:e.quit()
  return out
if __name__=='__main__':
  G=[]
  for f in sys.argv[2:]:G+=[x for x in json.load(open(f))['games'] if x.get('time_class')=='rapid' and x.get('rules')=='chess']
  with Pool(7) as p:R=p.map(an,G)
  rows=[r for rr in R for r in rr];json.dump(rows,open(sys.argv[1],'w'))
  print(len(G),'games;',len(rows),'positions;',sum(r[6] for r in rows),'where he took it in the game')
