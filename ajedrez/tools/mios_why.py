"""Dec 29 2026 — a real reason for the good move of every row of mios.js (window.MIOS): row[15] = {es, en}.
usage: mios_why.py <mios.js> <out.js>       (after mios.py; before/after mios_ataque.py does not matter: MIOSA is kept as it is)
His screenshot (10.Kf2, queen and bishop attacked): "to make a move where I know I'm going to lose is so difficult… every move I was losing" — he was
4 points UP and +2.7 with the right move, and the app only said "La buena era Qa4". Three cases, each checked on the engine's line (depth 18):
it wins something -> what falls; something falls anyway -> what falls, what you get back and how you stand; nothing falls -> what the move stops or
threatens (explain() of mid2.py), else 'you lose nothing'. In 21 of 239 rows something falls even with the best move; in 17 of those he is ahead."""
import sys,json,re,os,chess,chess.engine
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from mid2 import explain,PN,VAL,mat
ART={'es':{1:'tu peón',2:'tu caballo',3:'tu alfil',4:'tu torre',5:'tu dama'},'en':{k:'your '+PN[k][1] for k in range(1,6)}}
SU={'es':{1:'su peón',2:'su caballo',3:'su alfil',4:'su torre',5:'su dama'},'en':{k:'their '+PN[k][1] for k in range(1,6)}}
# written by hand and checked at depth 22 (key = the start of the position)
HAND={'rn2k1nr/pp3ppp/2p5/4p3/3qP3/2b1BQ1P/PPP2KP1/R4B1R b':{'es':'Tu alfil de c3 cae igual. Pero Qa4 toma c2 con jaque (Qxc2+): su rey va a g1 y encierra su torre de h1. Sigues ganando.','en':'Your bishop on c3 falls anyway. But Qa4 takes c2 with check (Qxc2+): their king goes to g1 and shuts in the h1 rook. You are still winning.'}}
def init():
    global E;E=chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish');E.configure({'Threads':1,'Hash':64})
def walk(b,pv):
    """plies of the line until the captures stop: (san, captured type, square, mine?, retaken?), final material, mate"""
    me=b.turn;c=b.copy();o=[]
    for i,m in enumerate(pv):
        if i>=6 and not c.is_capture(m):break
        cap=(1 if c.is_en_passant(m) else c.piece_type_at(m.to_square)) if c.is_capture(m) else 0
        o.append([c.san(m),cap,chess.square_name(m.to_square),c.turn==me]);c.push(m)
        if c.is_checkmate():return o,0,c.turn!=me
    while o and o[-1][1] and len(o)==len(pv):break   # a line that ends in a capture stays as it is (the caller asks for a long one)
    return o,mat(c,me),None
def up(n,l):return ('sigues con +%d'%n if n>0 else 'quedas igualado' if n==0 else 'quedas en −%d'%-n) if l=='es' else ('you are still +%d'%n if n>0 else 'material is level' if n==0 else 'you are at −%d'%-n)
def one(r):
    for k in HAND:
        if r[0].startswith(k):return HAND[k],'mano'
    b=chess.Board(r[0]);me=b.turn;m=b.parse_san(r[4][0]);S=b.san(m);c=b.copy();c.push(m)
    pv=[m]+(E.analyse(c,chess.engine.Limit(depth=18,time=6)).get('pv') or []);L,g,mate=walk(b,pv);m0=mat(b,me)
    if mate:return {'es':'Es mate en %d.'%((len(L)+1)//2),'en':'Mate in %d.'%((len(L)+1)//2)},'mate'
    if mate is False:return None,'?'
    # equal trades cancel out (a queen for a queen, bishop for knight): what is left is what was really won or lost
    won=[x for x in L if x[1] and x[3]];lost=[x for x in L if x[1] and not x[3]]
    for x in sorted(won,key=lambda q:-VAL[q[1]]):
        y=next((z for z in lost if VAL[z[1]]==VAL[x[1]]),None)
        if y:won.remove(x);lost.remove(y)
    big=lambda A:max(A,key=lambda q:VAL[q[1]]);ev=r[8]/100
    # the count must agree with the engine: a sacrifice or a line that is not over says nothing about material
    calm=abs(ev-g)<=2.4 and (g<=m0 or ev>=g-1.4) and g-m0==sum(VAL[x[1]] for x in won)-sum(VAL[x[1]] for x in lost)
    if calm and g>m0 and won and not lost:
        x=big(won);es=('Ganas %s de %s'%(SU['es'][x[1]],x[2])) if x is L[0] else 'Cae %s de %s (%s)'%(SU['es'][x[1]],x[2],x[0]);en=('You win %s on %s'%(SU['en'][x[1]],x[2])) if x is L[0] else '%s on %s falls (%s)'%(SU['en'][x[1]].capitalize(),x[2],x[0])
        return {'es':es+': %s.'%up(g,'es').replace('sigues con','quedas con'),'en':en+': %s.'%up(g,'en').replace('are still','are')},'gana'
    if calm and g>m0 and won:
        return {'es':'El cambio termina a tu favor: %s.'%up(g,'es').replace('sigues con','quedas con'),'en':'The trade ends in your favor: %s.'%up(g,'en').replace('are still','are')},'cambio'
    x=big(lost) if lost else None
    if calm and g<m0 and x:   # 'it costs the least' only if his move really cost more
        d=b.copy();d.push_san(r[6]);h=walk(b,[d.peek()]+(E.analyse(d,chess.engine.Limit(depth=18,time=6)).get('pv') or []));x=x if h[2] is False or h[1]<g else None
    # it falls = it stands there now and is taken within their next two moves
    if calm and g<m0 and x and L.index(x)<=3 and b.color_at(chess.parse_square(x[2]))==me and b.piece_type_at(chess.parse_square(x[2]))==x[1]:
        es='%s de %s cae hasta con la mejor jugada.'%(ART['es'][x[1]].capitalize(),x[2]);en='%s on %s falls even with the best move.'%(ART['en'][x[1]].capitalize(),x[2])
        if won:
            y=big(won);ck='+' in y[0]
            es+=' A cambio tomas %s%s (%s) y %s.'%(SU['es'][y[1]],' con jaque' if ck else '',y[0],up(g,'es'));en+=' In return you take %s%s (%s) and %s.'%(SU['en'][y[1]],' with check' if ck else '',y[0],up(g,'en'))
        else:es+=' Es lo que menos cuesta: %s.'%up(g,'es');en+=' It costs the least: %s.'%up(g,'en')
        return {'es':es,'en':en},'cae'
    few=len([p for p in b.piece_map().values() if p.piece_type in(2,3,4,5)])<=4
    es,en=explain(E,b,m,'rk' if few else 'op')
    # useful or nothing: 'your rook goes from 5 to 11 squares' and 'air for your king' are not a reason
    k=[i for i,x in enumerate(es) if not re.search('casillas|Da aire|Rey activo'+('|Ruptura|peón pasado de '+S[-2:] if b.is_capture(m) else ''),x)][:2];es=[es[i] for i in k];en=[en[i] for i in k]
    es=[re.sub(r'^Amenaza (\S+#): ganarías mate\.','Amenaza mate: \\1.',x) for x in es];en=[re.sub(r'^It threatens (\S+#), winning mate\.','It threatens mate: \\1.',x) for x in en]
    es=[re.sub(r'y te gana mate\b','y te da mate',x) for x in es];en=[re.sub(r' wins mate\b',' is mate',x) for x in en]
    if len(' '.join(es))>125:es=es[:1];en=en[:1]
    if es:return {'es':' '.join(es),'en':' '.join(en)},'plan'
    if calm and g==m0 and not won and not lost:return {'es':'Con %s no pierdes nada: %s.'%(S,up(g,'es')),'en':'With %s you lose nothing: %s.'%(S,up(g,'en'))},'nada'
    return None,'sin'
if __name__=='__main__':
    s=open(sys.argv[1],encoding='utf-8').read();q=re.search(r'window\.MIOS\s*=\s*',s);R,n=json.JSONDecoder().raw_decode(s[q.end():])
    with Pool(6,init) as p:W=p.map(one,R,chunksize=3)
    from collections import Counter
    for r,(w,k) in zip(R,W):
        del r[15:];r.append(w)
        print(k,'|',r[2],'→',r[4][0],'| m',r[8],'|',' '.join(r[4]),'|',w and w['es'])
    print(Counter(k for _,k in W));open(sys.argv[2],'w',encoding='utf-8').write(s[:q.end()]+json.dumps(R,ensure_ascii=False,separators=(',',':'))+s[q.end()+n:])
