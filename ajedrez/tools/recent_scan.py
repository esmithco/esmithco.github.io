"""Nov 30 ("I've been losing a lot lately; I think I have a new base of mistakes and punish moves I haven't seen"): the phone only scans
the first 30 plies of games he won or drew (whole game only for losses), with a quick browser engine. This scans EVERY move of his rapid
games since a date (depth 12), then keeps only clear cards with the depth-18 check of recent_cards.work():
  own mistake  : he was not already worse (>= -1.0), his move is 1.5+ worse and the line after it costs him 2+ points (or mates)
  punish       : the opponent's move gave him a win of 2+ points (or mate) that is 1.5+ better than his second-best move
Card ids follow the app (first 4 FEN fields as chess.js writes them: en-passant square after every double step), so the phone's own
copy of the same card merges instead of duplicating. Adds them to datos.json (src 'app', vis set) and bumps the base.
Usage: python3 recent_scan.py <chess.com month archive .json>[,more] <datos.json> <progress.json> <since YYYY-MM-DD>"""
import json,sys,io,datetime,chess,chess.pgn,chess.engine
from multiprocessing import Pool
sys.path.insert(0,__file__.rsplit('/',1)[0])
from recent_cards import work,SF
def poskey(b):return ' '.join(b.fen(en_passant='fen').split(' ')[:4])
def scan(g):
  me=chess.WHITE if g['white']['username'].lower()=='esmithco' else chess.BLACK
  pg=chess.pgn.read_game(io.StringIO(g['pgn']));moves=list(pg.mainline_moves())
  e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':32});L=chess.engine.Limit(depth=12)
  b=pg.board();sans=[];ev=[]
  bb=b.copy()
  for m in moves:sans.append(bb.san(m));bb.push(m)
  x=b.copy()
  for k in range(len(moves)+1):
    if x.is_game_over():ev.append(None);break
    i=e.analyse(x,L);ev.append((i['score'].pov(me).score(mate_score=10000),[mv for mv in i.get('pv',[])]))
    if k<len(moves):x.push(moves[k])
  e.quit()
  out=[];x=b.copy();side='w' if me==chess.WHITE else 'b';op=(pg.headers.get('ECOUrl','').rsplit('/',1)[-1] or '').replace('-',' ')
  for p in range(len(moves)):
    if p+1>=len(ev) or ev[p] is None or ev[p+1] is None:break
    s_b,s_a=ev[p][0],ev[p+1][0]
    if p>=8:
      if x.turn==me and s_b>=-100 and s_b-s_a>=150 and ev[p][1] and ev[p][1][0]!=moves[p]:
        out.append({'id':poskey(x)+'|'+sans[p],'kind':'mine','side':side,'opening':op,'line':sans[:p],'played':sans[p],'s0':s_b,'s1':s_a,
          'drop':0,'sev':'blunder' if s_a<=-300 else 'mistake','trap':s_b>=-200 and s_a<=-300,'threat':None,'games':[g['url']],'count':1,'date':g['end_time'],'rep':False})
      if x.turn!=me and s_a-s_b>=150 and s_a>=150 and p+1<len(sans)+1:
        y=x.copy();y.push(moves[p])
        if not y.is_game_over():
          out.append({'id':'P|'+poskey(y),'kind':'punish','side':side,'opening':op,'line':sans[:p+1],'oppMove':sans[p],'s0':s_b,
            'gameMove':sans[p+1] if p+1<len(sans) else None,'games':[g['url']],'count':1,'date':g['end_time'],'rep':False})
    x.push(moves[p])
  return out
if __name__=='__main__':
  arch=sys.argv[1].split(',');D=json.load(open(sys.argv[2]));s=json.load(open(sys.argv[3]));P=json.loads(s) if isinstance(s,str) else s
  since=datetime.datetime.strptime(sys.argv[4],'%Y-%m-%d').timestamp()
  G=[]
  for a in arch:G+=[g for g in json.load(open(a))['games'] if g.get('time_class')=='rapid' and g.get('rules')=='chess' and g['end_time']>=since]
  print(len(G),'games')
  with Pool(7) as pl:R=pl.map(scan,G)
  seen=set(D['cards'])|set(P.get('appCards',{}));C=[];ids=set()
  for rr in R:
    for c in rr:
      if c['id'] in seen or c['id'] in ids:continue
      ids.add(c['id']);C.append(c)
  print(len(C),'candidates',sum(1 for c in C if c['kind']=='mine'),'mine')
  with Pool(7) as pl:W=pl.map(work,C)
  by={w['id']:w for w in W};n={'mine':0,'punish':0}
  for c in C:
    w=by[c['id']]
    if not w.get('ok'):continue
    c.update({k:w[k] for k in ('best','pvBest','pvBad','s0','s1','mat','ngood','alts') if k in w})
    if c['kind']=='punish':
      c['oppBest']=None;c['gain']=0;c['missed']=c.get('gameMove')!=w['best']
    c.update({'src':'app','vis':'lose' if c['kind']=='mine' else 'win','hide':False,'jo':False,'rc':'scan '+w['why']})
    D['cards'][c['id']]=c;n[c['kind']]+=1
  print('added',n)
  D['base']=int(datetime.date.today().strftime('%Y%m%d'))*10+2
  json.dump(D,open(sys.argv[2],'w'),separators=(',',':'))
  print('base',D['base'])
