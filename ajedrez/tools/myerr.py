"""Nov 28: count HIS recurring mistake types in his rapid games, for the 'Tus errores repetidos' screen (window.MYERR in seguras.js).
Input: blunders found by a depth-12 scan of every own move (drop >= 2 pawns from a position >= -3, landing < +1.5; fields fen, san, s0,
s1, pv = 6-ply engine line after his move, end). Each blunder is one of:
  m = the moved piece is taken (net >= 2)          i = a piece their LAST move attacked is taken (it was already en prise)
  d = a piece that was safe before his move is taken (he moved its defender, or opened a line to it)
  f = their reply is NOT a capture (check / double attack / threat) and he is >= 2 down two moves later
  mate = he allowed mate                            other = deeper or positional
Plus an overlay count w = a won position thrown away (>= +3 before, <= +1 after), trained by the Remata drill.
Usage: python myerr.py scan.json games1.json games2.json ...  -> prints JSON (with weekly counts: weeks[monday] = [games, i, d, m, f, w, mate])"""
import json,sys,re,chess,collections,datetime,time
sys.path.insert(0,__file__.rsplit('/',1)[0])
from safe import see,V
def mat(b,c):return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values() if p.piece_type!=6)
def kind(x):
  if x['s1']<=-9000:return 'mate'
  b=chess.Board(x['fen']);me=b.turn;m=b.parse_san(x['san']);m0=mat(b,me);b2=b.copy();b2.push(m);bb=b2.copy();mv=[]
  for tok in re.sub(r'\d+\.(\.\.)?',' ',x['pv']).split():
    try:mm=bb.parse_san(tok)
    except Exception:break
    mv.append(mm);bb.push(mm)
  if not mv:return 'other'
  bb=b2.copy();ms=[]
  for mm in mv:bb.push(mm);ms.append(mat(bb,me)-m0)
  r1=mv[0]
  if b2.is_capture(r1):
    net=ms[1] if len(ms)>1 else ms[0]   # after their capture and my best answer
    if net>-2:return 'other'
    sq=r1.to_square
    if sq==m.to_square:return 'm'
    bo=b.copy();bo.turn=not me
    if not bo.is_check() and see(bo,sq)>=2:return 'i'
    return 'd'
  if len(ms)>=4 and ms[2]<=-2 and ms[3]<=-2:return 'f'
  return 'other'
def monday(ts):
  d=datetime.date.fromtimestamp(ts);return (d-datetime.timedelta(days=d.weekday())).isoformat()
if __name__=='__main__':
  d=json.load(open(sys.argv[1]));B=d['b'];t30=time.time()-30*86400
  G=[]
  for f in sys.argv[2:]:G+=[x for x in json.load(open(f))['games'] if x.get('time_class')=='rapid' and x.get('rules')=='chess' and x['end_time']>=datetime.datetime(2026,10,1).timestamp()]
  W={};K=['i','d','m','f','w','mate']
  for x in G:W.setdefault(monday(x['end_time']),[0]*7)[0]+=1
  n=collections.Counter();r=collections.Counter()
  for x in B:
    k=kind(x);n[k]+=1
    if x['end']>=t30:r[k]+=1
    if x['s0']>=300 and x['s1']<=100:
      n['w']+=1
      if x['end']>=t30:r['w']+=1
    wk=W.setdefault(monday(x['end']),[0]*7)
    if k in K:wk[1+K.index(k)]+=1
    if x['s0']>=300 and x['s1']<=100:wk[5]+=1
  print(json.dumps({'games':len(G) or d['n'],'blunders':len(B),'n':dict(n),'last30':dict(r),'from':'20261001','to':max([x['end_time'] for x in G] or [0]),'weeks':W},separators=(',',':')))
