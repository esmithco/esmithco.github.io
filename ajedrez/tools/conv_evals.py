"""Nov 29 (his screenshot: Nh4 was in the 'good moves' list, the verdict printed a fixed '+3.0' and the eval bar showed the phone's quick
look '+0.6' — at depth 20 Nh4 is +3.56, as good as the best g4 +3.63). Adds r[12] = {move: [eval for him, 'pv SAN']} at depth 18 for
the best move and every move in r[6], so the app shows the same deep number in the verdict and on the bar.
Usage (scratch dir, venv): python conv_evals.py conv.js"""
import json,sys,chess,chess.engine
from multiprocessing import Pool
def work(rows):
  e=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');out=[]
  for r in rows:
    b=chess.Board(r[0]);me=b.turn;d={}
    for mv in dict.fromkeys([r[2]]+list(r[6] or [])):
      try:m=b.parse_san(mv)
      except Exception:continue
      bb=b.copy();bb.push(m);i=e.analyse(bb,chess.engine.Limit(depth=18))
      d[mv]=[i['score'].pov(me).score(mate_score=10000),bb.variation_san(i.get('pv',[])[:5]) if i.get('pv') else '']
    out.append(d)
  e.quit();return out
if __name__=='__main__':
  p=sys.argv[1];s=open(p).read();i=s.index('window.CONV=');R=json.loads(s[i+12:].rstrip().rstrip(';'))
  ch=[R[k::7] for k in range(7)]
  with Pool(7) as pl:res=pl.map(work,ch)
  for k in range(7):
    for j,d in enumerate(res[k]):
      r=R[k+7*j]
      while len(r)<12:r.append(None)
      if len(r)>12:r[12]=d
      else:r.append(d)
  import re
  for r in R:
    for mv,v in r[12].items():v[1]=re.sub(r'\d+\.(\.\.)?\s*','',v[1]).strip()
  head=s[:i].rstrip().replace('the move he played in the game].','the move he played in the game, r[10] basic, r[11] mate-ok, r[12] = {move: [deep eval for him, pv]} (tools/conv_evals.py)].')
  open(p,'w').write(head+'\nwindow.CONV='+json.dumps(R,separators=(',',':'))+';\n')
  print(len(R),'rows; moves evaluated',sum(len(r[12]) for r in R))
