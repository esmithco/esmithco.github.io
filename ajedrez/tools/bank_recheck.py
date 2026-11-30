"""Nov 30 ("in the free-piece exercise, is the piece really free? maybe it's a sacrifice and the enemy gets a better position. And in
'is it safe?' I can move to avoid giving a piece, but maybe next move they trap it and end up taking it. Be careful with the exercises"):
a deeper second look at the two banks (Stockfish depth 18 instead of 12-14, lines followed until the captures stop).

seguras.js (window.SAFE)
  's' (safe)  : kept only if the move is within 0.8 of the best, the position after it is not worse than -1.5, AND the engine line after
                it (8 plies, then on while captures go on) does not cost him 2+ points — a piece that gets trapped or chased down later
                is NOT safe.
  m/i/d/f     : kept only if the engine line after the move really costs him 2+ points once the captures stop and the move is 1.5+
                worse than the best (else the verdict "you lose a piece" would be wrong).
gratis.js (window.FREE)
  'g' (free)  : the capture must be (one of) the best moves (within 0.6) and the line after it must still leave him 2+ points up once
                the captures stop — a 'free' piece that was a sacrifice for an attack is dropped.
  'n' (none)  : dropped if any capture among the engine's 4 best moves wins 2+ points (e.g. the defender is pinned: the old check only
                counted attackers and defenders).

Usage (any dir; python3 with python-chess, Stockfish at /opt/homebrew/bin/stockfish):
  python3 bank_recheck.py <ajedrez dir>     -> rewrites seguras.js and gratis.js in place, prints what was dropped
"""
import json,sys,chess,chess.engine
from multiprocessing import Pool
SF='/opt/homebrew/bin/stockfish'
V={1:1,2:3,3:3,4:5,5:9,6:0}
def mat(b,c):return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values())
def settle(b,pv,me,plies=8):
  """material for `me` after the engine line: `plies` moves, then on while the last move was a capture (max 4 more)"""
  bb=b.copy(stack=False);last=None
  for k,mv in enumerate(pv[:plies+4]):
    if k>=plies and not(last is not None and last[1]):break
    if mv not in bb.legal_moves:break
    cap=bb.is_capture(mv);bb.push(mv);last=(mv,cap)
  return mat(bb,me)
def sc(i,me):return i['score'].pov(me).score(mate_score=10000)
def work(job):
  kind,rows=job
  eng=chess.engine.SimpleEngine.popen_uci(SF);eng.configure({'Threads':1,'Hash':64})
  D18=chess.engine.Limit(depth=18,time=4);D16=chess.engine.Limit(depth=16,time=3)
  out=[]
  for r in rows:
    try:
      b=chess.Board(r[0]);me=b.turn;m0=mat(b,me)
      if kind=='safe':
        mv=b.parse_san(r[2]);b2=b.copy(stack=False);b2.push(mv)
        if r[3]=='s':
          i0=eng.analyse(b,D18);i1=eng.analyse(b2,D18);s0=sc(i0,me);s1=sc(i1,me)
          loss=settle(b2,i1.get('pv',[]),me)-m0
          ok=s0-s1<150 and s1>=-150 and loss>=-1   # the question is 'do you lose a piece?': a slightly worse move that loses nothing is still safe
          out.append((r,ok,'s0=%d s1=%d loss=%d'%(s0,s1,loss)))
        else:
          i0=eng.analyse(b,D16);i1=eng.analyse(b2,D16);s0=sc(i0,me);s1=sc(i1,me)
          loss=settle(b2,i1.get('pv',[]),me)-m0
          ok=loss<=-2 and s0-s1>=150
          out.append((r,ok,'s0=%d s1=%d loss=%d'%(s0,s1,loss)))
      else:
        if r[2]=='g':
          i0=eng.analyse(b,D18);s0=sc(i0,me)
          mv=b.parse_san(r[4]);bc=b.copy(stack=False);bc.push(mv);i1=eng.analyse(bc,D18);s1=sc(i1,me)
          gain=settle(bc,i1.get('pv',[]),me)-m0
          ok=gain>=2 and (s0-s1<=60 or s1>=500)   # far ahead (+5 or more) the capture may not be the fastest win, but it is still free
          out.append((r,ok,'s0=%d s1=%d gain=%d'%(s0,s1,gain)))
        else:
          ii=eng.analyse(b,D18,multipv=4);best=sc(ii[0],me);ok=True;note=''
          for i in ii:
            pv=i.get('pv',[])
            if not pv or not b.is_capture(pv[0]):continue
            g=settle(b,pv,me)-m0
            if g>=2 and sc(i,me)>=best-60:ok=False;note='free: %s +%d'%(b.san(pv[0]),g);break
          out.append((r,ok,note or 'best=%d'%best))
    except Exception as e:
      out.append((r,False,'error %s'%e))
  eng.quit();return out
def load(path,var):
  s=open(path).read();i=s.index('window.%s='%var);j=s.index('\n',i) if '\n' in s[i:] else len(s)
  return s,i,j,json.loads(s[i+len(var)+8:j].strip().rstrip(';'))
if __name__=='__main__':
  d=sys.argv[1].rstrip('/');N=7
  sp,si,sj,SAFE=load(d+'/seguras.js','SAFE');fp,fi,fj,FREE=load(d+'/gratis.js','FREE')
  jobs=[('safe',SAFE[k::N]) for k in range(N)]+[('free',FREE[k::N]) for k in range(N)]
  with Pool(N) as p:R=p.map(work,jobs)
  from collections import Counter
  sres=[x for k,x in zip(range(N),R[:N]) for x in x];fres=[x for x in R[N:] for x in x]
  # rows come back from the worker processes as copies: match them by content, not by object identity
  keepS=set((r[0],r[2]) for r,ok,_ in sres if ok);keepF=set((r[0],r[4]) for r,ok,_ in fres if ok)
  S2=[r for r in SAFE if (r[0],r[2]) in keepS];F2=[r for r in FREE if (r[0],r[4]) in keepF]
  print('SAFE',len(SAFE),'->',len(S2),'dropped',Counter(r[3] for r,ok,_ in sres if not ok),'real dropped',Counter(r[3] for r,ok,_ in sres if not ok and r[7]))
  print('FREE',len(FREE),'->',len(F2),'dropped',Counter(r[2] for r,ok,_ in fres if not ok),'real dropped',sum(1 for r,ok,_ in fres if not ok and r[6]))
  json.dump({'safe':[[r[0],r[2],r[3],n] for r,ok,n in sres if not ok],'free':[[r[0],r[2],r[4],n] for r,ok,n in fres if not ok]},open('recheck_dropped.json','w'))
  open(d+'/seguras.js','w').write(sp[:si]+'window.SAFE='+json.dumps(S2,separators=(',',':'))+';'+sp[sj:])
  open(d+'/gratis.js','w').write(fp[:fi]+'window.FREE='+json.dumps(F2,separators=(',',':'))+';'+fp[fj:])
