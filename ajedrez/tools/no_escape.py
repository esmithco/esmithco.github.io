"""Dec 1 ("you ask if a move is safe, but I already have two pieces in danger: any move loses a piece — that's not fair"): drops every
¿Está segura? row whose position (right after the opponent's move, before his candidate move) is already lost material-wise: the
engine's best line (depth 14, followed 8 plies and on while captures go on) still costs him 2+ points. In such a position no move is
'safe' and the 'lost piece' answer teaches nothing.
Usage: python3 no_escape.py <ajedrez dir>   (rewrites seguras.js in place)"""
import json,sys,chess,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from bank_recheck import settle,mat,load,SF
def work(rows):
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':64});out=[]
  for r in rows:
    b=chess.Board(r[0]);me=b.turn
    try:
      i=e.analyse(b,chess.engine.Limit(depth=14,time=3));pv=i.get('pv',[]);s=i['score'].pov(me).score(mate_score=10000)
      loss=settle(b,pv,me)-mat(b,me)
      out.append((r[0],loss,s))
    except Exception as ex:out.append((r[0],0,0))
  e.quit();return out
if __name__=='__main__':
  d=sys.argv[1].rstrip('/');N=7
  sp,si,sj,SAFE=load(d+'/seguras.js','SAFE')
  with Pool(N) as p:R=p.map(work,[SAFE[k::N] for k in range(N)])
  by={f:(l,s) for rr in R for f,l,s in rr}
  from collections import Counter
  bad=[r for r in SAFE if by[r[0]][0]<=-2 or by[r[0]][1]<=-900]
  print(len(SAFE),'rows; no escape:',len(bad),Counter(r[3] for r in bad),'real ones:',sum(r[7] for r in bad))
  for r in bad[:6]:print(r[0],r[2],r[3],by[r[0]])
  keep=[r for r in SAFE if r not in bad]
  open(d+'/seguras.js','w').write(sp[:si]+'window.SAFE='+json.dumps(keep,separators=(',',':'),ensure_ascii=False)+';'+sp[sj:])
  print('kept',len(keep))
