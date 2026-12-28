# Dec 28: his rule against …Bf5 — their e-pawn at home → c4, then Nc3 (no check on b4: the e7 pawn shuts the f8 bishop in); …e6 already played → knights first.
# Rewrites London lines 61, 63, 71, 72, 80, adds 81, 82. usage: python3 simetrica_c4.py <repertorio.js> <ms>
import json,sys,chess
f=sys.argv[1];nv=int(sys.argv[2]);s=open(f).read()
i=s.index('window.REP=')+11;R,end=json.JSONDecoder().raw_decode(s[i:]);L=R['london']['lines']
n=lambda es,en,*v:dict(es=es,en=en,**({'vs':dict(es=v[0],en=v[1])} if v else {}))
def line(k,name,mv,notes,**x):
    b=chess.Board();mv=mv.split()
    for m in mv:
        y=b.parse_san(m);assert b.san(y)==m,(m,b.san(y));b.push(y)
    for p in notes:assert p<len(mv),p
    while len(L)<=k:L.append({})
    o=dict(name=name,moves=mv,kind='main',notes={str(p):n(*t) for p,t in sorted(notes.items())},nv=nv,**x)
    if L[k].get('agr'):o['agr']=L[k]['agr']
    L[k]=o
line(72,n('Simétrica: su peón de e en casa, c4','Symmetrical: e-pawn at home, c4'),'d4 d5 Bf4 Bf5 e3 Nf6 c4 e6 Nc3 Bb4 Nf3 O-O Be2 Nbd7 O-O dxc4 Bxc4 Nb6 Bd3 Bxd3 Qxd3',{
 6:('c4: su peón de e sigue en casa y encierra a su otro alfil. No hay jaque en b4, así que golpeas d5 ya.','c4: their e-pawn is still home and shuts their other bishop in. There is no check on b4, so you hit d5 right away.',
    '¿Y si ya hubiera jugado …e6? Entonces todavía no: …Bxb1, Rxb1 y …Bb4+ te mueve el rey, como en tu partida del 16 de noviembre.','What if they had already played …e6? Then not yet: …Bxb1, Rxb1 and …Bb4+ moves your king, as in your game of November 16.'),
 8:('Salió …e6 y su alfil ya puede ir a b4. Nc3: tu caballo deja b1 y ese jaque desaparece.','…e6 is out and their bishop can now go to b4. Nc3: your knight leaves b1 and that check is gone.'),
 9:('…Bb4 no es jaque: solo clava tu caballo. Sigue sacando piezas.','…Bb4 is not check: it only pins your knight. Keep bringing pieces out.'),
 14:('Con tu rey enrocado, la clavada se acabó.','With your king castled, the pin is over.'),
 16:('Recuperas el peón y tu alfil queda activo.','You win the pawn back and your bishop is active.'),
 18:('…Nb6 atacó tu alfil. Bd3 lo salva y ofrece cambiar el suyo, el de f5.','…Nb6 hit your bishop. Bd3 saves it and offers to trade theirs, the one on f5.'),
 20:('Tu rey seguro, todo fuera y tu dama apoya e4: esa es tu próxima ruptura.','Your king is safe, everything is out and your queen supports e4: that is your next break.')})
line(81,n('Simétrica: si su alfil come en b1','Symmetrical: if their bishop takes on b1'),'d4 d5 Bf4 Bf5 e3 Nf6 c4 Bxb1 Rxb1 e6 Qb3 Qc8 Nf3 Nbd7 c5 c6 Bd3 Be7 O-O O-O Qc2',{
 7:('…Bxb1: lo que te daba miedo. ¿Y el jaque en b4? No hay: su peón de e7 encierra a ese alfil.','…Bxb1: what scared you. And the check on b4? There is none: their e7 pawn shuts that bishop in.'),
 8:('Rxb1: te quedas con los dos alfiles. Aquí ya estás claramente mejor.','Rxb1: you keep both bishops. You are already clearly better here.'),
 10:('Con …e6 su alfil ya mira b4. Qb3 vigila esa casilla y ataca b7, que se quedó sin su alfil.','With …e6 their bishop now looks at b4. Qb3 watches that square and hits b7, which lost its bishop.',
     '¿Y Nf3? Es natural, pero …Bb4+ llega con jaque y casi toda tu ventaja se va.','What about Nf3? It is natural, but …Bb4+ comes with check and almost all your advantage is gone.'),
 14:('c5: ganas espacio y le cierras a su alfil el camino a b4.','c5: you gain space and close their bishop’s road to b4.'),
 16:('Bd3 mira h7, y él ya no tiene alfil de casillas claras para cambiártelo.','Bd3 aims at h7, and they no longer have a light bishop to trade it.'),
 20:('Dama y alfil apuntan a h7. Tu plan: b4 y b5, donde tienes más espacio.','Queen and bishop aim at h7. Your plan: b4 and b5, where you have more space.')})
line(82,n('Simétrica: si comen en c4','Symmetrical: if they take on c4'),'d4 d5 Bf4 Bf5 e3 Nf6 c4 dxc4 Bxc4 e6 Nc3 Nbd7 Nf3 Bd6 Bg3 O-O O-O Bxg3 hxg3',{
 8:('Bxc4: recuperas el peón y sacas tu alfil en la misma jugada.','Bxc4: you win the pawn back and bring your bishop out in the same move.'),
 10:('Salió …e6: otra vez Nc3. Tu caballo deja b1 y no hay …Bxb1 con jaque en b4.','…e6 is out: Nc3 again. Your knight leaves b1 and there is no …Bxb1 with a check on b4.'),
 14:('Bg3, igual que en tu Clásica: si cambia, hxg3.','Bg3, just like in your Classical: if they trade, hxg3.'),
 18:('Todo fuera, tu rey seguro y más centro que él: d4 contra e6.','Everything out, your king safe and more center than them: d4 against e6.')})
line(71,n('Simétrica con …c6: c4 y Qb3','Symmetrical with …c6: c4 and Qb3'),'d4 d5 Bf4 Bf5 e3 c6 c4 e6 Nc3 Nf6 Qb3 b6 Nf3 Be7 Be2 O-O O-O Nbd7 cxd5 cxd5 Nb5',{
 6:('c4: la misma pregunta. ¿Su peón de e sigue en casa? Sí, así que no hay jaque en b4.','c4: the same question. Is their e-pawn still home? Yes, so there is no check on b4.'),
 8:('Salió …e6: tu caballo deja b1.','…e6 is out: your knight leaves b1.'),
 10:('Qb3: su alfil se fue a f5 y dejó b7 solo.','Qb3: their bishop went to f5 and left b7 alone.'),
 18:('cxd5: si retoma con el peón de c, la casilla b5 queda para tu caballo.','cxd5: if they take back with the c-pawn, the b5 square is for your knight.'),
 20:('Nb5: tu caballo y tu alfil de f4 miran c7. Si el caballo entra ahí, ataca la torre de a8.','Nb5: your knight and your f4 bishop look at c7. If the knight lands there, it hits the a8 rook.')})
line(61,n('Contra 1…c6: c4, y si dan jaque en a5','Against 1…c6: c4, and if they check on a5'),'d4 c6 Bf4 d5 e3 Bf5 c4 Bxb1 Rxb1 Qa5+ b4 Qxa2 c5 Nd7 Ne2 Ngf6 Nc3 Qa3 Rb3 Qxb3 Qxb3',{
 6:('c4: la misma pregunta. ¿Su peón de e sigue en casa? Sí, así que no hay jaque en b4.','c4: the same question. Is their e-pawn still home? Yes, so there is no check on b4.'),
 9:('…Qa5+: el único jaque que le queda. Con …c6 jugado, su dama llega a a5.','…Qa5+: the only check they have left. With …c6 played, their queen reaches a5.'),
 10:('b4: tapas el jaque y atacas su dama a la vez.','b4: you block the check and hit their queen at once.',
     '¿Y Ke2? Tu rey se queda en el centro y toda tu ventaja se va. ¿Y Qd2? Se puede, pero …Qxa2 y quedan casi iguales.','What about Ke2? Your king stays in the center and all your advantage is gone. And Qd2? Playable, but …Qxa2 and it is almost level.'),
 12:('c5 abre la diagonal de tu alfil de f1: ahora vigila a6. A su dama casi no le quedan salidas.','c5 opens your f1 bishop’s diagonal: it now watches a6. Their queen has almost no way out.'),
 14:('Ne2, camino de c3, para atacar a su dama.','Ne2, on its way to c3, to hit their queen.'),
 16:('Nc3 ataca su dama. a6 la vigila tu alfil: solo le queda a3.','Nc3 hits their queen. Your bishop watches a6: only a3 is left.'),
 18:('Rb3: su dama no tiene a dónde ir.','Rb3: their queen has nowhere to go.'),
 20:('Ganaste su dama por una torre.','You won their queen for a rook.')},key=10)
line(63,n('Contra …Nc6 y …Bf5: c4','Against …Nc6 and …Bf5: c4'),'d4 d5 Bf4 Nc6 e3 Bf5 c4 Nf6 Nc3 e6 a3 Be7 Nf3 O-O Be2 h6 O-O',{
 6:('c4: su peón de e sigue en casa, así que no hay jaque en b4. Golpeas d5 ya.','c4: their e-pawn is still home, so there is no check on b4. You hit d5 right away.',
    '¿Y si …Nb4 enseguida? Qa4+: su alfil encerrado aún no cuida b4 y ganas material. ¿Y si …e5? Bxe5.','What if …Nb4 at once? Qa4+: their shut-in bishop does not guard b4 yet and you win material. And if …e5? Bxe5.'),
 8:('Nc3: tu caballo deja b1 antes de que juegue …e6.','Nc3: your knight leaves b1 before they play …e6.'),
 10:('Con …e6 jugado, b4 sirve a su caballo y a su alfil. a3 se la quita a los dos.','With …e6 played, b4 works for their knight and their bishop. a3 takes it from both.'),
 16:('Tu rey seguro y d5 bajo presión. Tu torre va a c1.','Your king is safe and d5 is under pressure. Your rook goes to c1.')})
line(80,n('Caballo a b4 con su alfil en f5: Rc1','Knight to b4 with their bishop on f5: Rc1'),'d4 d5 Bf4 Nc6 e3 Bf5 c4 e6 Nc3 Nb4 Rc1 Nf6 a3 Nc6 Nf3 Be7 Be2 O-O O-O',{
 8:('Salió …e6: tu caballo deja b1.','…e6 is out: your knight leaves b1.'),
 9:('…Nb4: su caballo y su alfil miran c2. Quiere Nc2+, jaque y torre.','…Nb4: their knight and their bishop look at c2. They want Nc2+, check and rook.'),
 10:('Rc1: cuida c2 y saca la torre de a1. Se acabó la amenaza.','Rc1: it guards c2 and takes the rook off a1. The threat is over.',
     '¿Y Qa4+? Es lo que jugaste el 22 de noviembre: tras …c6, a c2 la siguen mirando dos y solo la cuida tu dama. ¿Y si …Nxa2? Tu caballo de c3 lo come.','What about Qa4+? It is what you played on November 22: after …c6, two pieces still look at c2 and only your queen guards it. And if …Nxa2? Your c3 knight takes it.'),
 12:('a3: ahora sí, lo echas. Ya no tiene jaque en c2.','a3: now you kick it. It no longer has a check on c2.'),
 18:('Su caballo gastó dos jugadas en ir y volver. Tú las usaste para sacar piezas.','Their knight spent two moves going and coming back. You used them to bring pieces out.')},key=10)
# the lines where …e6 comes first: same moves, the note says why c4 waits
L[69]['name']=n('Simétrica con …e6: primero los caballos','Symmetrical with …e6: knights first')
L[69]['notes']['6']=n('Ya jugó …e6: su otro alfil puede llegar a b4. Por eso aquí c4 espera y primero sales con Nf3.','They already played …e6: their other bishop can reach b4. That is why c4 waits here and Nf3 comes first.',
  'Si juegas c4 ya: …Bxb1, Rxb1 y …Bb4+ te mueve el rey. Si su peón de e siguiera en casa, c4 sería la buena.','If you play c4 now: …Bxb1, Rxb1 and …Bb4+ moves your king. If their e-pawn were still home, c4 would be the move.')
L[69]['notes']['8']=n('Nbd2: tu caballo deja b1 y desde d2 taparía un jaque en b4. Ahora sí puedes jugar c4.','Nbd2: your knight leaves b1 and from d2 it would block a check on b4. Now you can play c4.')
L[70]['name']=n('Simétrica con …e6 y …c6: Bd3','Symmetrical with …e6 and …c6: Bd3')
# one position = one move of his, in every London line
pos={};bad=0
for k,l in enumerate(L):
    if l.get('off'):continue
    b=chess.Board()
    for p,m in enumerate(l['moves']):
        if p%2==0:
            e=' '.join(b.fen().split()[:4])
            if e in pos and pos[e][0]!=m:print('CONFLICTO',k,p,m,pos[e]);bad+=1
            pos.setdefault(e,(m,k,p))
        b.push_san(m)
open(f,'w').write(s[:i]+json.dumps(R,ensure_ascii=False,separators=(',',':'))+s[i+end:]);print('ok',len(L),'conflictos',bad)
# «Tu sistema»: in the rows with their bishop on f5, e-pawn on e7 and his e3 played, c4 is the first answer (it was only "also good")
if len(sys.argv)>3:
    g=sys.argv[3];s=open(g).read();i=s.index('window.SYS=')+11;Y,end=json.JSONDecoder().raw_decode(s[i:]);k=0
    for r in Y['london']:
        b=chess.Board(r[0]);q=lambda x:str(b.piece_at(chess.parse_square(x)) or '')
        if r[3]=='n' and (q('f5'),q('e7'),q('e3'),q('c2'))==('b','p','P','P') and 'c4' in r[4]+r[5]:
            r[4]=['c4']+[m for m in r[4] if m!='c4'];r[5]=[m for m in r[5] if m!='c4'];k+=1
    open(g,'w').write(s[:i]+json.dumps(Y,ensure_ascii=False,separators=(',',':'))+s[i+end:]);print('sistema: c4 first in',k)
