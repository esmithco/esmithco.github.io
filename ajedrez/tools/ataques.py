"""python3 tools/ataques.py <data dir> ataques.js  — early attacks against his three openings (Dec 26).
Data dir (~/ChessOUT-datos/ataques): pick.json + deep2.jsonl = the clear attacks of his 548 rapid games of 2026 (London / Caro-Kann / Slav),
pick2.json + deep3.jsonl = the same from his repertoire lines and more of his Black games. Made there by coll.py (every early attack: knight
jump, pawn hit, bishop hit, queen sortie, pawn storm, gambit) -> deep1.py (depth 13 + null move: is something really threatened?) ->
sel.py / pick.py / coll2.py (threat worth >= 1.2 pawns, few good answers, his mistakes first) -> deep2.py (depth 17-18, 6 lines).
A row is kept only if the board can say WHY in words: what they want (from the null move) + how the answer stops it."""
import json,chess,sys,time
from collections import Counter,defaultdict
D0=sys.argv[1].rstrip('/')+'/'
V={1:1,2:3,3:3,4:5,5:9,6:100}
NE={1:'peón',2:'caballo',3:'alfil',4:'torre',5:'dama',6:'rey'};NN={1:'pawn',2:'knight',3:'bishop',4:'rook',5:'queen',6:'king'}
FEM={4,5}
def nm(b,sq,es=1,poss='tu'):
    p=b.piece_at(sq);s=chess.square_name(sq)
    if p.piece_type==6:return f'{poss} rey' if es else ('your' if poss=='tu' else 'their')+' king'
    return f'{poss} {NE[p.piece_type]} de {s}' if es else f"{'your' if poss=='tu' else 'their'} {s} {NN[p.piece_type]}"
def S(b,san):return ('…' if b.turn==chess.BLACK else '')+san
def mat(b,me):return sum(V[p.piece_type]*(1 if p.color==me else -1) for p in b.piece_map().values() if p.piece_type!=6)
def loose(b,sq):  # attacked piece is worth taking for the attacker's side
    p=b.piece_at(sq);at=b.attackers(not p.color,sq);df=b.attackers(p.color,sq)
    if not at:return False
    lo=min(V[b.piece_type_at(a)] for a in at)
    return lo<V[p.piece_type] or not df
def threat(b,th):
    me=b.turn
    if not th or not th[0]:return None
    n=b.copy();n.push(chess.Move.null());T=th[0][0];m=n.parse_san(T);cap=n.piece_at(m.to_square);tS=S(n,T);c=n.copy();c.push(m)
    if c.is_checkmate():return dict(m=m,es=f'Quiere {tS}: mate.',en=f'They want {tS}: mate.',k='mate')
    pc=c.piece_at(m.to_square)
    hit=[s for s in c.attacks(m.to_square) if c.piece_at(s) and c.piece_at(s).color==me and (c.piece_at(s).piece_type==6 or V[c.piece_at(s).piece_type]>=3 and (V[c.piece_at(s).piece_type]>V[pc.piece_type] or not c.attackers(me,s)))]
    # was it already attacked before T?  (only new hits)
    hit.sort(key=lambda s:-V[c.piece_at(s).piece_type])
    l=n.copy();m0=mat(n,me);g=0
    for x in th[0]:
        try:l.push_san(x)
        except ValueError:break
    g=m0-mat(l,me)
    if cap and V[cap.piece_type]>=3:
        # a real win?
        rec=c.attackers(me,m.to_square)
        es=f'Quiere {tS}: se lleva {nm(n,m.to_square)}';en=f'They want {tS}: it takes {nm(n,m.to_square,0)}'
        return dict(m=m,es=es+'.',en=en+'.',k='cap',g=g)
    if len(hit)>=2 or (hit and c.is_check() and c.piece_at(hit[0]).piece_type==6 and len(hit)>=2):
        a,z=hit[0],hit[1]
        ck=c.piece_at(a).piece_type==6
        es=f'Quiere {tS}: '+(f'jaque, y a la vez ataca {nm(c,z)}' if ck else f'ataca a la vez {nm(c,a)} y {nm(c,z)}');en=f'They want {tS}: '+(f'check, and it hits {nm(c,z,0)} too' if ck else f'it hits {nm(c,a,0)} and {nm(c,z,0)} at once')
        return dict(m=m,es=es+'.',en=en+'.',k='fork',g=g)
    if cap and cap.piece_type==1:
        if g>=1:
            es=f'Quiere {tS}: se lleva {nm(n,m.to_square)}';en=f'They want {tS}: it takes {nm(n,m.to_square,0)}'
            if g>=3:
                # what falls next
                q=n.copy();nx=None
                for i,x in enumerate(th[0]):
                    mm=q.parse_san(x)
                    if i>0 and q.turn!=me and q.piece_at(mm.to_square) and V[q.piece_at(mm.to_square).piece_type]>=3:nx=nm(q,mm.to_square),nm(q,mm.to_square,0);break
                    q.push(mm)
                if nx:es+=f', y después cae {nx[0]}';en+=f', and then {nx[1]} falls'
            return dict(m=m,es=es+'.',en=en+'.',k='pawn',g=g)
        return None
    if g>=2 and c.is_check():
        q=n.copy();nx=None
        for i,x in enumerate(th[0]):
            mm=q.parse_san(x)
            if i>0 and q.turn!=me and q.piece_at(mm.to_square) and V[q.piece_at(mm.to_square).piece_type]>=3:nx=nm(q,mm.to_square),nm(q,mm.to_square,0);break
            q.push(mm)
        if nx:return dict(m=m,es=f'Quiere {tS}: jaque, y después cae {nx[0]}.',en=f'They want {tS}: check, and then {nx[1]} falls.',k='hit',g=g)
        return None
    if hit and g>=2:
        return dict(m=m,es=f'Quiere {tS}: ataca {nm(c,hit[0])} y cae.',en=f'They want {tS}: it hits {nm(c,hit[0],0)} and it falls.',k='hit',g=g)
    return None
def answer(b,A,T,af,best):
    """why A works against T"""
    me=b.turn;m=b.parse_san(A);aS=S(b,A);c=b.copy();c.push(m);last=None
    pc=c.piece_at(m.to_square);cap=b.piece_at(m.to_square)
    if b.is_castling(m):pc=None
    ex='';exn=''
    if pc:
        h=[s for s in c.attacks(m.to_square) if c.piece_at(s) and c.piece_at(s).color!=me and V[c.piece_at(s).piece_type]>=3 and c.piece_at(s).piece_type!=6 and (V[c.piece_at(s).piece_type]>V[pc.piece_type] or not c.attackers(not me,s))]
        h.sort(key=lambda s:-V[c.piece_at(s).piece_type])
        if h:ex=f' y ataca {nm(c,h[0],1,"su")}';exn=f' and hits {nm(c,h[0],0,"su")}'
    if T is None:return None
    t=T['m'];tn=chess.square_name(t.to_square)
    if cap and m.to_square==t.from_square:return f"{aS}: te comes {nm(b,m.to_square,1,'su')}, {'la' if b.piece_type_at(m.to_square) in FEM else 'el'} que amenaza{','+ex if ex else ''}.",f"{aS}: you take {nm(b,m.to_square,0,'su')}, the one that threatens{','+exn if exn else ''}."
    if c.is_check():
        if m.from_square==t.to_square:return f'{aS}: tu pieza sale de ahí con jaque.',f'{aS}: your piece leaves with check.'
        if cap:return f'{aS}: comes con jaque, y su amenaza tiene que esperar.',f'{aS}: you take with check, and their threat has to wait.'
        return f'{aS} es jaque: su amenaza tiene que esperar.',f'{aS} is check: their threat has to wait.'
    if m.from_square==t.to_square:
        if cap:return f'{aS}: tu pieza sale de ahí comiendo.',f'{aS}: your piece leaves and takes something.'
        if b.piece_type_at(m.from_square)==1:return f'{aS}: el peón se aparta{ex}.',f'{aS}: the pawn steps aside{exn}.'
        return f'{aS}: sale de ahí{ex}.',f'{aS}: it steps away{exn}.'
    try:
        ok=t in [x for x in c.legal_moves]
    except Exception:ok=True
    if not ok:return f'{aS} lo impide: ya no puede jugarlo{ex}.',f'{aS} stops it: they can no longer play it{exn}.'
    g0=b.attackers(me,t.to_square);g1=c.attackers(me,t.to_square)
    if len(g1)>len(g0) or (len(g1)>=1 and len(g0)==0):return f'{aS} cuida {tn}{ex}.',f'{aS} guards {tn}{exn}.'
    # the forked pieces moved away
    if T['k'] in('fork','hit'):
        nb=b.copy();nb.push(chess.Move.null())
        try:
            nb.push(t);hh=[s for s in nb.attacks(t.to_square)]
            if m.from_square in hh:return f'{aS}: tu pieza sale del doble ataque{ex}.' if T['k']=='fork' else f'{aS}: tu pieza sale de ahí{ex}.',f'{aS}: your piece steps out of the double attack{exn}.' if T['k']=='fork' else f'{aS}: your piece steps away{exn}.'
        except Exception:pass
    if cap and V[cap.piece_type]>=3:return f'{aS}: comes tú primero {nm(b,m.to_square,1,"su")}.',f'{aS}: you take first, {nm(b,m.to_square,0,"su")}.'
    if cap:return f'{aS}: comes tú primero{ex}.',f'{aS}: you take first{exn}.'
    if ex:return f'{aS} responde con otra amenaza:{ex[2:]}.',f'{aS} answers with a threat of your own: it{exn[4:]}.'
    return None

def load(p,d):
    A=json.load(open(p));o=[]
    for l in open(d):
        i,mv,th,hs,af=json.loads(l);o.append((A[i],mv,th,hs,af))
    return o
OUT={'london':[],'caro':[],'slav':[]};drop={}
CES='{0} parece un ataque, pero no gana nada. Sigue con tu plan: saca una pieza o enroca.';CEN='{0} looks like an attack, but it wins nothing. Go on with your plan: bring a piece out or castle.'
for src,(p,d) in enumerate((('pick.json','deep2.jsonl'),('pick2.json','deep3.jsonl'))):
    for r,mv,th,hs,af in load(D0+p,D0+d):
        b=chess.Board(r['fen']);best=mv[0][1];op=r['op'];rep=r.get('rep') is not None
        def no(w):drop[(op,w)]=drop.get((op,w),0)+1
        if best<-90 or best>650:no('eval');continue
        calm=r.get('fam')=='calm'
        his=None;bad=0
        for h,v in hs.items():
            if his is None or best-v[1]>best-hs[his][1]:his=h
        if his and best-hs[his][1]>=80:bad=1
        ok=[x[0][0] for x in mv if x[1]>=best-(45 if not calm else 60)]
        if rep and r['repm'] not in ok:
            v=next((x[1] for x in mv if x[0][0]==r['repm']),None)
            if v is None or v<best-90:no('repmove');continue
            ok.append(r['repm'])
        # a move of the line is shown first when it is as good
        if rep and r['repm'] in ok:ok.sort(key=lambda m:m!=r['repm'])
        lead=next((x for x in mv if x[0][0]==ok[0]),mv[0])
        if calm:
            if th and best-th[1]>45 or len(ok)<4 or bad and best-hs[his][1]>=150:no('calm');continue
            T=None;ls=('…' if b.turn==chess.WHITE else '')+r['last'];txt=dict(es=CES.replace('{0}',ls),en=CEN.replace('{0}',ls))
        else:
            if not th or best-th[1]<110 or len(ok)>5:no('nothreat');continue
            T=threat(b,th);a=answer(b,ok[0],T,af,best) if T else None
            if not T or not a:no('notext');continue
            txt=dict(es=T['es']+' '+a[0],en=T['en']+' '+a[1])
        pb=chess.Board(r['prev']);lm=pb.parse_san(r['last'])
        if pb.is_capture(lm) and b.parse_san(ok[0]).to_square==lm.to_square:no('recapture');continue
        f='calm' if calm else (r.get('fam') or None)
        if not calm and pb.piece_type_at(lm.from_square)==1 and chess.square_name(lm.to_square) in('h3','a3','h6','a6') and T['k']=='cap':f='kick'
        if not f:
            m=pb.parse_san(r['last']);pc=pb.piece_type_at(m.from_square)
            f={2:'njump',5:'queen',3:'pin',4:'other',6:'other'}.get(pc) or ('storm' if chess.square_file(m.to_square)>=5 else 'center' if chess.square_file(m.to_square) in(3,4) else 'side')
        import time
        hv=hs.get(his) if his else None
        row=[r['fen'],r['prev'],r['last'],ok[:6],lead[0][:9],(th[0][0] if th and not calm else None),(his if not rep else None),(hv[0][:9] if hv and not rep else None),best,(hv[1] if hv and not rep else None),(time.strftime('%Y-%m-%d',time.localtime(r['date'])) if not rep else ''),('thr' if not calm else 'calm'),(1 if bad and not rep else 0),txt,f]
        OUT[op].append((row,rep,best-th[1] if th else 0))

# ---- the board lessons
P=json.load(open(D0+'pick.json'));f=lambda i:P[i]['fen']
def F(m):
    b=chess.Board()
    for s in m.split():b.push_san(s)
    return b.fen()
TODAY=F('d4 d5 Bf4 Bf5 e3 Nc6 Nd2 Nb4')
T={}
T['london']=dict(t=('Si atacan tu Londres','If they attack your London'),flip=False,steps=[
 ('Cuando te atacan pronto, para: ¿qué casilla quieren? Aquí, c2. La miran dos piezas, el caballo y el alfil, y solo la cuida tu dama.','When they attack early, stop: which square do they want? Here, c2. Two pieces look at it, the knight and the bishop, and only your queen guards it.','b4 c2 r,f5 c2 r','c2 r',TODAY,''),
 ('Tu partida del 26 de diciembre: c3 atacó al caballo, pero Nc2+ llegó con jaque y se llevó la torre.','Your game on December 26: c3 hit the knight, but Nc2+ came with check and took the rook.','c2 c3 r','c2 r',TODAY,'c3 Nc2+ Ke2 Nxa1',1),
 ('Lo bueno: Bb5+ primero. Tras …c6, tu alfil va a a4 y desde ahí también cuida c2.','The good one: Bb5+ first. After …c6 your bishop goes to a4, and from there it guards c2 too.','f1 b5 g','c2 g',TODAY,'Bb5+ c6 Ba4'),
 ('Casi siempre basta con Rc1. Aquí jugaste Qa4+ y no bastó: tras …c6, c2 seguía igual. La torre en c1 lo cuida.','Rc1 is almost always enough. Here you played Qa4+ and it was not: after …c6, c2 was still hanging. The rook on c1 guards it.','a1 c1 g','c2 g',f(1),'Rc1'),
 ('Un caballo en e4 quiere tu alfil de g3. Cámbialo tú, con el alfil de d3. Si comes con el caballo, su peón ataca tu alfil.','A knight on e4 wants your g3 bishop. Trade it yourself, with the d3 bishop. If you take with the knight, their pawn hits your bishop.','d3 e4 g,e4 g3 r','',f(12),'Bxe4 dxe4 O-O'),
 ('…g5 ataca tu alfil. Bg3 y listo: ese peón ya no cuida a su rey.','…g5 hits your bishop. Bg3 and that is it: that pawn no longer guards their king.','f4 g3 g','g5 r',f(23),'Bg3'),
 ('…Qb6 quiere b2. Qc2 lo cuida y sigues con tu plan: una dama sola no es un ataque.','…Qb6 wants b2. Qc2 guards it and you go on with your plan: a queen alone is not an attack.','d1 c2 g,b6 b2 r','b2 g',F('d4 d5 Bf4 c5 e3 Nc6 c3 Qb6'),'Qc2'),
 ('¿Y si no amenaza nada? Entonces solo asusta. Aquí …Bb7 no gana nada: enroca y sigue.','And if there is no threat? Then it only scares. Here …Bb7 wins nothing: castle and go on.','e1 g1 g','',f(60),'O-O'),
])
T['caro']=dict(t=('Si atacan tu Caro-Kann','If they attack your Caro-Kann'),flip=True,steps=[
 ('Cuando te atacan pronto, para: ¿qué casilla quieren? Aquí Nb5 quiere c7: jaque a tu rey, y tu torre de a8.','When they attack early, stop: which square do they want? Here Nb5 wants c7: check to your king, and your a8 rook.','b5 c7 r,f4 c7 r','c7 r,a8 r',f(72),''),
 ('Una amenaza se para con una jugada: …Rc8 cuida c7 y saca a la torre de ahí. Después sigues desarrollando.','One threat, one move: …Rc8 guards c7 and takes the rook out of there. Then you go on developing.','a8 c8 g','c7 g',f(72),'Rc8'),
 ('La dama sale pronto. Qf3 ataca tu alfil de f5 y tu peón de d5: …e6 cuida los dos.','The queen comes out early. Qf3 hits your f5 bishop and your d5 pawn: …e6 guards both.','f3 f5 r,b3 d5 r','f5 g,d5 g',f(89),'e6'),
 ('Ng5 mira f7: …e6 y sigues. Si come en f7 es el gambito Alien: tómalo y aguanta (tiene su propia lección).','Ng5 looks at f7: …e6 and you go on. If it takes on f7 it is the Alien Gambit: take it and hold (it has its own lesson).','g5 f7 r','f7 g',F('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng5'),'e6 Nxf7 Kxf7'),
 ('Sus peones corren a encerrar tu alfil. A g4, …Bg6. A h4, …h5: ahí se frenan.','Their pawns run to lock your bishop in. To g4, …Bg6. To h4, …h5: there they stop.','h4 h5 r','h5 g',F('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng5 e6'),'g4 Bg6 h4 h5'),
 ('Si sus peones ya corrieron a g5, no enroques delante de ellos. Tu caballo salta al centro: …Ne4.','If their pawns already ran to g5, do not castle in front of them. Your knight jumps to the center: …Ne4.','f6 e4 g','g8 r',F('e4 c6 Nf3 d5 exd5 cxd5 d4 Nc6 Bd3 Bg4 Be3 Nf6 Nbd2 e6 h3 Bh5 g4 Bg6 Bxg6 hxg6 g5'),'Ne4'),
 ('Gambito: te da un peón para atacar con todo. …e5 y cambias las damas: sin su dama, el ataque se acaba.','A gambit: they give a pawn to attack with everything. …e5 and you trade queens: without their queen, the attack is over.','e7 e5 g','',F('e4 c6 d4 d5 Nc3 dxe4 f3 Nf6 fxe4'),'e5 dxe5 Qxd1+ Nxd1 Nxe4'),
])
T['slav']=dict(t=('Si atacan tu Eslava','If they attack your Slav'),flip=True,steps=[
 ('Cuando te atacan pronto, para: ¿qué casilla quieren? Aquí Nb5 quiere c7: jaque a tu rey, y tu torre de a8.','When they attack early, stop: which square do they want? Here Nb5 wants c7: check to your king, and your a8 rook.','b5 c7 r,f4 c7 r','c7 r,a8 r',f(135),''),
 ('Aquí hay un jaque que lo arregla: …Qa5+. El caballo tiene que volver a c3, y c7 queda a salvo.','Here a check solves it: …Qa5+. The knight has to go back to c3, and c7 is safe.','d8 a5 g','c7 g',f(135),'Qa5+ Nc3'),
 ('Ne5 ataca tu alfil de g4. Cámbialo antes de perderlo: …Bxe2.','Ne5 hits your g4 bishop. Trade it before you lose it: …Bxe2.','e5 g4 r,g4 e2 g','',f(133),'Bxe2 Qxe2'),
 ('Qb3 quiere b7. …Qb6 lo cuida y ofrece cambiar damas: al que ataca no le gusta.','Qb3 wants b7. …Qb6 guards it and offers a queen trade: the attacker does not like that.','b3 b7 r,d8 b6 g','b7 g',f(148),'Qb6'),
 ('e5 ataca tu caballo. No siempre hay que huir: …d4 ataca el suyo. Si come, tú también.','e5 hits your knight. You do not always have to run: …d4 hits theirs. If they take, so do you.','e5 f6 r,d5 d4 g','',f(157),'d4 exf6 dxc3 fxg7 Bxg7'),
 ('Sus peones corren a encerrar tu alfil. A g4, …Bg6. A h4, …h5: ahí se frenan.','Their pawns run to lock your bishop in. To g4, …Bg6. To h4, …h5: there they stop.','g4 f5 r','h5 g',f(140),'Bg6 h4 h5'),
 ('Gambito con e4: come, y saca tu alfil a f5. No sujetes el peón: termina tu desarrollo y enroca.','The e4 gambit: take, and bring your bishop to f5. Do not cling to the pawn: finish your development and castle.','d5 e4 g','',F('d4 d5 c4 c6 Nc3 Nf6 e4'),'dxe4 Nge2 Bf5 Ng3 e6'),
])

CAP=dict(side=6,storm=8,kick=2,center=8,queen=9,pin=8,bish=8,other=2,calm=9)
GAMB,GPLAN={},{}
TX={'london':('Si atacan tu Londres','If they attack your London'),'caro':('Si atacan tu Caro-Kann','If they attack your Caro-Kann'),'slav':('Si atacan tu Eslava','If they attack your Slav')}
for op in OUT:
    seen=Counter();n=Counter();rows=[]
    for row,rep,d in sorted(OUT[op],key=lambda x:(-x[0][12],x[1])):
        k=(row[2],row[5],row[3][0]);fa=row[14]
        if seen[k]>=2 or n[fa]>=CAP.get(fa,99) and not row[12]:continue
        seen[k]+=1;n[fa]+=1;rows.append(row)
    GAMB['atq_'+op]=rows;print(op,len(rows),'his mistakes',sum(r[12] for r in rows),dict(n))
    st=[]
    for s in T[op]['steps']:
        b=chess.Board(s[4])
        for m in s[5].split():b.push_san(m)
        st.append(list(s[:6])+([[51,-371]] if len(s)>6 else []))
    a,z=TX[op]
    GPLAN['atq_'+op]=dict(t=dict(es=a,en=z),flip=T[op]['flip'],steps=st,tx=dict(t=dict(es=a,en=z),btn=dict(es='Si te atacan',en='If they attack you'),
      gate=dict(es='No hay nada que memorizar.|Una pregunta: ¿qué casilla quiere? Mira sus jaques y tus piezas sin defensa.|Para eso, y luego sigue tu plan.',en='Nothing to memorize.|One question: which square do they want? Look at their checks and your undefended pieces.|Stop that, then go on with your plan.')))
h="/* Early attacks against his openings (Dec 26; tools/ataques.py). GPLAN.atq_<op> = the board lesson, GAMB.atq_<op> = the positions (row format of gambitos.js; r[13] = what they want + how the answer stops it, r[14] = kind of attack) */\n"
j=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
open(sys.argv[2],'w').write(h+'Object.assign(window.GPLAN=window.GPLAN||{},'+j(GPLAN)+');\nObject.assign(window.GAMB=window.GAMB||{},'+j(GAMB)+');\n')
