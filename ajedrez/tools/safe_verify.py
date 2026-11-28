"""Nov 28 (he saw a "free piece" that was really a knight-for-knight trade): second pass over seguras.js. Every hanging row must really
lose >= 2 points by the engine line (depth 14, measured after the opponent reply, and not won back by the end). Usage: python safe_verify.py seguras.js"""
import json,chess,chess.engine,sys
from multiprocessing import Pool
V={1:1,2:3,3:3,4:5,5:9,6:0}
def mat(b,c):return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values())
def chk(rows):
  eng=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');out=[]
  for r in rows:
    if r[3]=='s':out.append(r);continue
    b=chess.Board(r[0]);me=b.turn;m0=mat(b,me);b.push_san(r[2])
    pv=eng.analyse(b,chess.engine.Limit(depth=14)).get('pv',[])[:6];bb=b.copy();ms=[]
    for k,mv in enumerate(pv):
      bb.push(mv)
      if k%2==0:ms.append(mat(bb,me)-m0)
    if ms and ms[-1]<=-2 and min(ms)<=-2:out.append(r)
  eng.quit();return out
if __name__=='__main__':
  p=sys.argv[1];s=open(p).read();i=s.index('window.SAFE=');R=json.loads(s[i+12:].rstrip().rstrip(';'))
  ch=[R[k::7] for k in range(7)]
  with Pool(7) as pl:O=[r for x in pl.map(chk,ch) for r in x]
  from collections import Counter
  print(len(R),'->',len(O),Counter(r[3] for r in O),'real',Counter(r[3] for r in O if r[7]))
  open(p,'w').write(s[:i]+'window.SAFE='+json.dumps(O,separators=(',',':'))+';\n')
