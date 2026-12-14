import json,sys,chess,chess.engine,multiprocessing as mp,time
SF='/opt/homebrew/bin/stockfish';D=int(sys.argv[2]) if len(sys.argv)>2 else 18
def sc(s):return s.pov(s.turn).score(mate_score=10000) if False else None
def work(o):
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':2,'Hash':256})
  b=chess.Board(o['fen']);me=b.turn;res={}
  try:
    for i in e.analyse(b,chess.engine.Limit(depth=D),multipv=8):
      if 'pv' not in i:continue
      m=i['pv'][0];res[b.san(m)]=[i['score'].pov(me).score(mate_score=10000),b.variation_san(i['pv'][:10]).replace('. ','.').split(' ')]
    ex=[]
    for x in o['x']:
      if not isinstance(x,str):continue
      try:m=b.parse_san(x)
      except Exception:continue
      s=b.san(m)
      if s not in res and m not in ex:ex.append(m)
    for m in ex:
      i=e.analyse(b,chess.engine.Limit(depth=D),root_moves=[m])
      res[b.san(m)]=[i['score'].pov(me).score(mate_score=10000),b.variation_san(i['pv'][:10]).replace('. ','.').split(' ')]
  finally:e.quit()
  return {'fen':o['fen'],'src':o['src'],'m':res}
if __name__=='__main__':
  P=json.load(open('pos.json'))
  if len(sys.argv)>3:P=P[:int(sys.argv[3])]
  t=time.time();out=[]
  with mp.Pool(4) as pool:
    for k,r in enumerate(pool.imap_unordered(work,P)):
      out.append(r)
      if k%50==0:print(k,round(time.time()-t),flush=True);json.dump(out,open(sys.argv[1],'w'))
  json.dump(out,open(sys.argv[1],'w'));print('done',len(out),round(time.time()-t))
