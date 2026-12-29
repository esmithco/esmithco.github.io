"""Dec 29 (his screenshot: 16.Kc3?, he tapped the d4 knight — which the e5 pawn simply takes — and the app said "wrong"; the row only accepted the
king on c3 and the bishop on e3, the two pieces that pawn forks afterwards). Last step for BOTH banks of ¿Está segura? (seguras.js, tenedores.js),
rows m / i / d / p:
  1. every other piece of his that really falls after the move counts too: a capture that wins 2+ points on that square (static exchange), and with
     Stockfish that capture costs him 2+ points once the captures stop and leaves him 1.5+ worse than his best move. r[11] = {square: line};
  2. a row is dropped when even the best move loses 2+ points (no escape: "any move loses a piece, that's not fair", Dec 1; tenedores.js had never
     gone through no_escape.py), when nothing really falls, or when the move is not 1.5 worse than the best (depth 18).
Usage: python3 safe_also.py <ajedrez dir> [--write]    (about 3 min in 6 processes)"""
import json,sys,re,chess,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from bank_recheck import settle,mat,SF
V={1:1,2:3,3:3,4:5,5:9,6:100}
def see(b,sq):
  best=None
  for m in b.legal_moves:
    if m.to_square==sq and b.is_capture(m) and not b.is_en_passant(m):
      a=V[b.piece_type_at(m.from_square)]
      if best is None or a<best[0]:best=(a,m)
  if not best:return 0
  v=V[b.piece_type_at(sq)];b.push(best[1]);r=max(0,v-see(b,sq));b.pop();return r
def sans(b,pv,n=7):
  c=b.copy(stack=False);o=[]
  for k,m in enumerate(pv[:12]):
    cap=c.is_capture(m)
    if k>=n and not cap:break
    o.append(c.san(m));c.push(m)
  return ' '.join(o)
def look(e,b,me,m0,D,T,roots=None):
  i=e.analyse(b,chess.engine.Limit(depth=D,time=T),root_moves=roots);pv=i.get('pv',[])
  return i['score'].pov(me).score(mate_score=10000),settle(b,pv,me)-m0,pv
def fails(x):return x['l0']<=-2 or x['s0']<=-900 or (x['l1']>-2 and x['s1']>-900) or x['s0']-x['s1']<150
def work(rows):
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':64});out=[]
  for f,i,r in rows:
    b=chess.Board(r[0]);me=b.turn;m0=mat(b,me);a=b.copy(stack=False);mv=a.parse_san(r[2]);a.push(mv);x={'f':f,'i':i}
    for D,T in((15,2),(18,5)):          # the deep look only for the rows that fail the quick one
      x['s0'],x['l0'],_=look(e,b,me,m0,D,T);x['s1'],x['l1'],_=look(e,a,me,m0,D,T)
      if not fails(x):break
    x['drop']=fails(x);x['also']={}
    if not x['drop']:
      want=set(str(r[4]).split(','));fr,to=chess.square_name(mv.from_square),chess.square_name(mv.to_square)
      if fr in want:want.add(to)
      for s in chess.SQUARES:
        p=a.piece_at(s);n=chess.square_name(s)
        if not p or p.color!=me or p.piece_type in(1,6) or n in want or see(a,s)<2:continue
        sc,l,pv=look(e,a,me,m0,16,3,[m for m in a.legal_moves if m.to_square==s])
        if pv and l<=-2 and x['s0']-sc>=150:x['also'][n]=sans(a,pv)
    out.append(x)
  e.quit();return out
def read(p):
  s=open(p).read();k=re.search(r'window\.SAFE=(\(window\.SAFE\|\|\[\]\)\.concat\()?',s).end();R,j=json.JSONDecoder().raw_decode(s[k:]);return s[:k],R,s[k+j:]
if __name__=='__main__':
  d=sys.argv[1].rstrip('/');F={f:read(d+'/'+f) for f in('seguras.js','tenedores.js')};N=6
  J=[(f,i,r) for f in F for i,r in enumerate(F[f][1]) if r[3] in('m','i','d','p')]
  with Pool(N) as p:A=sum(p.map(work,[J[k::N] for k in range(N)]),[])
  by={(x['f'],x['i']):x for x in A}
  from collections import Counter
  print(len(J),'rows; dropped',Counter(F[x['f']][1][x['i']][3] for x in A if x['drop']),'; also',Counter(F[x['f']][1][x['i']][3] for x in A if x['also']))
  for f,(h,R,t) in F.items():
    K=[]
    for i,r in enumerate(R):
      x=by.get((f,i));
      if x and x['drop']:continue
      r=list(r)[:11]
      if x and x['also']:r+=[None]*(11-len(r))+[x['also']]
      K.append(r)
    print(f,len(R),'->',len(K))
    if '--write' in sys.argv:open(d+'/'+f,'w').write(h+json.dumps(K,separators=(',',':'),ensure_ascii=False)+t)
