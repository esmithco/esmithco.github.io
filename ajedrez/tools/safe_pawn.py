"""Dec 1 (his screenshot: "Rc1 era segura: no pierdes nada" — but Ra1-c1 left a2 to the c2 rook: "I see that I lose a pawn"): 'safe' rows
only checked pieces (2+ points). A move called safe must not lose even a pawn: after his move, the engine's line (depth 14, 8 plies, then
on while captures go on) must not leave him 1+ point down compared with before the move. Rewrites seguras.js in place.
Usage: python3 safe_pawn.py <ajedrez dir>"""
import json,sys,chess,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from bank_recheck import settle,mat,load,SF
def work(rows):
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':64});out=[]
  for r in rows:
    b=chess.Board(r[0]);me=b.turn;m0=mat(b,me)
    try:
      b.push_san(r[2]);i=e.analyse(b,chess.engine.Limit(depth=14,time=3));out.append((r[0]+r[2],settle(b,i.get('pv',[]),me)-m0))
    except Exception:out.append((r[0]+r[2],0))
  e.quit();return out
if __name__=='__main__':
  d=sys.argv[1].rstrip('/');N=7
  sp,si,sj,SAFE=load(d+'/seguras.js','SAFE')
  S=[r for r in SAFE if r[3]=='s']
  with Pool(N) as p:R=p.map(work,[S[k::N] for k in range(N)])
  by={k:v for rr in R for k,v in rr}
  bad={r[0]+r[2] for r in S if by.get(r[0]+r[2],0)<=-1}
  print(len(S),'safe rows; lose a pawn or more:',len(bad))
  keep=[r for r in SAFE if not (r[3]=='s' and r[0]+r[2] in bad)]
  open(d+'/seguras.js','w').write(sp[:si]+'window.SAFE='+json.dumps(keep,separators=(',',':'),ensure_ascii=False)+';'+sp[sj:])
  print('rows',len(SAFE),'->',len(keep))
