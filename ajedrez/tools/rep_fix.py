"""Nov 30 ("some lines are only 2-3 moves; some recommendations are worse than what the engine says; the symmetrical London line can
leave me much worse"): fixes repertoire lines with Stockfish.
  - for every one of HIS moves that is >= 0.5 worse than the engine's best (depth 18), the line is cut there and rebuilt with the best move
  - short lines are extended to at least `target` plies: his move = engine best (depth 18), the opponent's = engine best (depth 16)
  - notes after a changed ply are dropped (they no longer match); a short note is written for each new move of his
Usage: python3 rep_fix.py rep.json out.json [target_plies] [op:i,op:i…]   (rep.json = window.REP as JSON)"""
import json,sys,chess,chess.engine
from multiprocessing import Pool
SF='/opt/homebrew/bin/stockfish'
def sc(i,col):return i['score'].pov(col).score(mate_score=10000)
def fix(job):
  op,idx,l,side,target=job
  col=chess.WHITE if side=='w' else chess.BLACK
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':96})
  L18=chess.engine.Limit(depth=18,time=5);L16=chess.engine.Limit(depth=16,time=3)
  b=chess.Board();moves=[];notes=dict(l.get('notes') or {});changed=None;log=[]
  for p,m in enumerate(l['moves']):
    if b.turn==col:
      i=e.analyse(b,L18,multipv=2);best=i[0]['pv'][0];sb=sc(i[0],col)
      mv=b.parse_san(m)
      if mv!=best:
        b2=b.copy();b2.push(mv);sm=sc(e.analyse(b2,L18),col)
        if sb-sm>=50:
          changed=p;log.append('ply %d: %s -> %s (%d -> %d)'%(p,m,b.san(best),sm,sb));break
    moves.append(m);b.push_san(m)
  # keep the line's key only if it is still inside the line
  key=l.get('key')
  if changed is not None:
    for k in list(notes):
      if int(k)>=changed:del notes[k]
    if isinstance(key,int) and key>=changed:key=None
  # extend (from the cut or the end)
  while len(moves)<max(target,len(moves)) or (changed is not None and len(moves)<changed+8):
    if b.is_game_over():break
    lim=L18 if b.turn==col else L16
    i=e.analyse(b,lim);pv=i.get('pv',[])
    if not pv:break
    san=b.san(pv[0])
    if b.turn==col and str(len(moves)) not in notes:
      notes[str(len(moves))]={'es':'La mejor según el motor.','en':"The engine's best move."}
    moves.append(san);b.push(pv[0])
    if len(moves)>=60:break
  fin=sc(e.analyse(b,L18),col);e.quit()
  return {'op':op,'i':idx,'moves':moves,'notes':notes,'key':key,'changed':changed,'log':log,'final':fin,'old':len(l['moves'])}
if __name__=='__main__':
  R=json.load(open(sys.argv[1]));target=int(sys.argv[3]) if len(sys.argv)>3 else 14
  only=set(sys.argv[4].split(',')) if len(sys.argv)>4 else None
  jobs=[(op,i,l,R[op]['side'],target) for op in R for i,l in enumerate(R[op]['lines']) if not l.get('off') and (only is None or '%s:%d'%(op,i) in only)]
  with Pool(7) as p:res=p.map(fix,jobs)
  json.dump(res,open(sys.argv[2],'w'))
  for r in res:
    if r['changed'] is not None or len(r['moves'])!=r['old']:print(r['op'],r['i'],'plies',r['old'],'->',len(r['moves']),'final',r['final'],r['log'])
