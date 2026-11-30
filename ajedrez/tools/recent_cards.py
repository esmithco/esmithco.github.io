"""Nov 30 ("I've been losing a lot lately... I think I have a new base of mistakes and punish moves that I haven't seen"): of the 103
cards his phone made from his games since Nov 24, 57 were hidden as 'deep' (the loss comes 2-3 moves later) — exactly the 2-3-move
tactics he now loses to. This checks the phone-made cards of recent games with Stockfish depth 18 and adds them to datos.json
(src 'app', as on Nov 15), so the app takes the deep numbers and shows the clear ones:
  own mistake : playable before (best >= -1.0), his move 1.5+ worse, and the line after it costs him 2+ points (measured after the
                opponent's replies, 6 plies) or mates him; at most 2 moves about as good as the best; the best line does not itself
                give away 2+ points (simple answer)
  punish      : the best move wins 2+ points after the replies (6 plies) or mates, and is 1.5+ better than the 2nd best move
Passing cards get vis 'lose'/'win' (shown even when the loss comes 2-3 moves later); failing ones hide:true.
Usage: python3 recent_cards.py <progress.json (Firebase string)> <datos.json> <since YYYY-MM-DD>"""
import json,sys,datetime,chess,chess.engine
from multiprocessing import Pool
SF='/opt/homebrew/bin/stockfish'
V={1:1,2:3,3:3,4:5,5:9,6:0}
def bal(b,c):return sum((1 if p.color==c else -1)*V[p.piece_type] for p in b.piece_map().values())
def after_replies(b0,pv,col,n=6):
  """material change for col along pv, measured after each OPPONENT move; the last such value (or mate = +-99)"""
  b=b0.copy();d0=bal(b,col);last=0
  for m in pv[:n]:
    if m not in b.legal_moves:break
    b.push(m)
    if b.is_checkmate():return 99 if b.turn!=col else -99
    if b.turn==col:last=bal(b,col)-d0   # the opponent just moved
  return last
def cost_on_way(b0,pv,col,n=6):
  b=b0.copy();d0=bal(b,col);worst=0
  for m in pv[:n]:
    if m not in b.legal_moves:break
    b.push(m)
    if b.turn==col:worst=min(worst,bal(b,col)-d0)
  return worst
def sanl(b,pv,n=8):
  x=b.copy();o=[]
  for m in pv[:n]:
    if m not in x.legal_moves:break
    o.append(x.san(m));x.push(m)
  return o
def sc(i,col):return i['score'].pov(col).score(mate_score=10000)
def work(c):
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':64});L=chess.engine.Limit(depth=18,time=5)
  try:
    b=chess.Board()
    for m in c['line']:b.push_san(m)
    col=b.turn;r=e.analyse(b,L,multipv=3);s0=sc(r[0],col);best=r[0]['pv'][0];scs=[sc(i,col) for i in r]
    ngood=sum(1 for x in scs if s0-x<=80);alts=[b.san(i['pv'][0]) for i in r[1:] if s0-sc(i,col)<=35]
    out={'id':c['id'],'best':b.san(best),'pvBest':sanl(b,r[0]['pv']),'ngood':ngood,'alts':alts}
    if c['kind']=='mine':
      mv=b.parse_san(c['played']);b2=b.copy();b2.push(mv);r2=e.analyse(b2,L);s1=sc(r2,col);pvb=r2.get('pv',[])
      loss=after_replies(b2,pvb,col);way=cost_on_way(b,r[0]['pv'],col)
      ok=s0>=-100 and s0-s1>=150 and loss<=-2 and ngood<=2 and way>-2 and mv!=best
      out.update({'s0':s0,'s1':s1,'pvBad':sanl(b2,pvb),'mat':loss,'ok':ok,'why':'s0=%d s1=%d loss=%d ngood=%d way=%d'%(s0,s1,loss,ngood,way)})
    else:
      gain=after_replies(b,r[0]['pv'],col);gap2=s0-scs[1] if len(scs)>1 else 999
      ok=gain>=2 and gap2>=150
      out.update({'s1':s0,'mat':gain,'ok':ok,'why':'s=%d gain=%d gap2=%d'%(s0,gain,gap2)})
    return out
  except Exception as ex:
    return {'id':c['id'],'ok':False,'why':'error %s'%ex}
  finally:e.quit()
if __name__=='__main__':
  s=json.load(open(sys.argv[1]));P=json.loads(s) if isinstance(s,str) else s
  D=json.load(open(sys.argv[2]));since=datetime.datetime.strptime(sys.argv[3],'%Y-%m-%d').timestamp()
  C=[c for k,c in P['appCards'].items() if k not in D['cards'] and (c.get('date') or 0)>=since and c.get('line') is not None]
  print(len(C),'recent phone cards to check')
  with Pool(7) as p:R=p.map(work,C)
  by={r['id']:r for r in R};from collections import Counter;cnt=Counter()
  for c in C:
    r=by[c['id']];n=dict(c);n['src']='app'
    for k in ('box','due','reps','lapses','last','at'):n.pop(k,None)   # progress stays in his synced data
    if r['ok']:
      for k in ('best','pvBest','pvBad','s0','s1','mat','ngood','alts'):
        if k in r:n[k]=r[k]
      n['vis']='lose' if c['kind']=='mine' else 'win';n['hide']=False;n['jo']=False
    else:n['hide']=True
    n['rc']=r['why'];D['cards'][c['id']]=n;cnt[(c['kind'],r['ok'],c.get('vis'))]+=1
  for k,v in sorted(cnt.items(),key=str):print(k,v)
  D['base']=int(datetime.date.today().strftime('%Y%m%d'))*10+1
  json.dump(D,open(sys.argv[2],'w'),separators=(',',':'))
  print('base',D['base'])
