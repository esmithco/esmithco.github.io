import json, sys
V = json.load(open('verified.json'))
OUT = sys.argv[1]

def E(es, en): return {'es': es, 'en': en}

L = [
 dict(id='pyr', t=E('El Londres: rompe con e4', 'The London: break with e4'),
  fen='r1bq1rk1/1p3ppp/p1nbpn2/3p4/2pP4/2P1PNB1/PPBN1PPP/R2QK2R w KQ - 0 10', flip=False,
  steps=[
   ['Tu pirámide c3-d4-e3 es sólida, pero detrás de ella tus piezas tienen poco espacio.', 'Your c3-d4-e3 pyramid is solid, but behind it your pieces have little room.', '', 'c3 g,d4 g,e3 g'],
   ['Con las piezas fuera, el plan es e4: abre el centro.', 'With your pieces out, the plan is e4: it opens the center.', 'e3 e4 g', ''],
   ['e4 golpea d5. Si cambian, tus alfiles y tu dama quedan libres.', 'e4 hits d5. If they trade, your bishops and queen are free.', 'e4 d5 g', 'd5 r'],
   ['Antes, cuenta: e4 lo atacan d5 y Nf6; lo cuidan Nd2 y Bc2. Dos contra dos: se puede.', 'First count: d5 and Nf6 attack e4; Nd2 and Bc2 guard it. Two against two: go.', 'd2 e4 g,c2 e4 g,f6 e4 r', 'e4 g'],
   ['Regla: pirámide, piezas fuera, y luego e4. Sin e4 te quedas apretado y sin plan.', 'Rule: pyramid, pieces out, then e4. Without e4 you stay cramped and planless.', 'e3 e4 g', '']],
  rule=E('Plan del Londres: con las piezas fuera, rompe con e4 (cuenta antes quién ataca y quién cuida e4).', 'London plan: with your pieces out, break with e4 (first count who attacks and who guards e4).'),
  q=E('Londres: ¿cuál es el plan?', 'London: what is the plan?'),
  qz=[[E('¿Cuándo juegas e4 en el Londres?', 'When do you play e4 in the London?'), [E('Con mis piezas fuera y e4 bien defendido', 'With my pieces out and e4 well guarded'), E('En la jugada 3, siempre', 'On move 3, always'), E('Nunca: la pirámide no se mueve', 'Never: the pyramid stays')], 0,
       E('Primero desarrollo y enroque; e4 llega cuando lo cuidan tantas piezas como lo atacan.', 'Develop and castle first; e4 comes when as many pieces guard it as attack it.')],
      [E('¿Qué pasa si nunca rompes con e4?', 'What happens if you never break with e4?'), [E('Mis piezas quedan apretadas y me quedo sin plan', 'My pieces stay cramped and I have no plan'), E('Gano espacio solo', 'I gain space by itself'), E('El rival se queda sin jugadas', 'The opponent runs out of moves')], 0,
       E('Es lo que te pasa: llegas al medio juego desarrollado pero apretado. e4 es la salida.', 'That is what happens to you: developed but cramped in the middlegame. e4 is the way out.')]]),
 dict(id='chain', t=E('Cadena de peones: ataca la base', 'Pawn chain: hit the base'),
  fen='r2qkb1r/pp1nnppp/2p1p3/3pPb2/3P4/2P2N2/PP2BPPP/RNBQ1RK1 b kq - 0 7', flip=True,
  steps=[
   ['Su cadena d4-e5 te quita espacio en el flanco de rey.', 'Their d4-e5 chain takes space on your kingside.', '', 'd4 r,e5 r'],
   ['Una cadena se ataca por la BASE: …c5 golpea d4.', 'Hit a chain at its BASE: …c5 strikes d4.', 'c6 c5 g', 'd4 r'],
   ['Si d4 se cambia, e5 se queda sin apoyo y tus piezas respiran.', 'If d4 is traded, e5 loses its support and your pieces breathe.', '', 'e5 g'],
   ['La otra ruptura es …f6, contra la punta (e5). Úsala con el rey seguro.', 'The other break is …f6, against the head (e5). Use it with your king safe.', 'f7 f6 g', 'e5 g'],
   ['Regla: contra una cadena, rompe con un peón (…c5 o …f6). Si no rompes, te ahogan.', 'Rule: against a chain, break with a pawn (…c5 or …f6). If you never break, you get squeezed.', 'c6 c5 g,f7 f6 g', '']],
  rule=E('Contra una cadena de peones: rompe con …c5 (la base) o …f6 (la punta). Sin ruptura te quedas sin espacio.', 'Against a pawn chain: break with …c5 (the base) or …f6 (the head). Without a break you run out of space.'),
  q=E('Su cadena d4-e5: ¿cuál es tu plan?', 'Their d4-e5 chain: what is your plan?'),
  qz=[[E('¿Dónde se ataca primero una cadena de peones?', 'Where do you hit a pawn chain first?'), [E('En la base (…c5 contra d4)', 'At the base (…c5 against d4)'), E('Con piezas, nunca con peones', 'With pieces, never pawns'), E('No se ataca: se espera', 'You do not: you wait')], 0,
       E('La base sostiene todo: si cae d4, e5 queda débil.', 'The base holds everything: if d4 falls, e5 is weak.')],
      [E('Antes de …c5, ¿qué conviene?', 'Before …c5, what helps?'), [E('Sacar piezas que también presionen d4 (…Nc6, …Qb6)', 'Bring out pieces that also press d4 (…Nc6, …Qb6)'), E('Mover el rey', 'Move the king'), E('Cambiar las damas', 'Trade queens')], 0,
       E('Más presión sobre d4 = la ruptura funciona mejor.', 'More pressure on d4 = the break works better.')]]),
 dict(id='badb', t=E('El alfil malo: cámbialo', 'The bad bishop: trade it'),
  fen='rn1qkbnr/pp2pppp/2p5/3pPb2/3P4/3B4/PPP2PPP/RNBQK1NR b KQkq - 2 4', flip=True,
  steps=[
   ['Tus peones centrales van a d5 y e6: casillas blancas.', 'Your center pawns go to d5 and e6: light squares.', '', 'd5 g,e6 g'],
   ['Un alfil de casillas blancas detrás de ellos choca con sus propios peones: es el alfil MALO.', 'A light-squared bishop behind them bumps into its own pawns: it is the BAD bishop.', '', 'f5 r'],
   ['Por eso en la Caro sale antes de …e6, y si te ofrecen cambiarlo, aceptas: Bxd3.', 'That is why in the Caro it comes out before …e6, and if they offer a trade, you take: Bxd3.', 'f5 d3 g', ''],
   ['Regla: el alfil del color de tus peones centrales es el malo: sácalo antes o cámbialo. El otro, guárdalo.', 'Rule: the bishop on the color of your center pawns is the bad one: get it out first or trade it. Keep the other.', 'f5 d3 g', '']],
  rule=E('El alfil del mismo color que tus peones centrales es el malo: cámbialo por un alfil o caballo bueno del rival.', 'The bishop on the same color as your center pawns is the bad one: trade it for a good enemy bishop or knight.'),
  q=E('Tus peones y tus alfiles: ¿qué cambias?', 'Your pawns and your bishops: what do you trade?'),
  qz=[[E('¿Cuál es tu alfil malo?', 'Which is your bad bishop?'), [E('El del mismo color que mis peones centrales', 'The one on the color of my center pawns'), E('El que está más lejos del rey', 'The one farthest from the king'), E('Siempre el de casillas blancas', 'Always the light-squared one')], 0,
       E('Sus propios peones le tapan las diagonales.', 'Its own pawns block its diagonals.')],
      [E('Si puedes cambiar tu alfil malo por el alfil bueno del rival…', 'If you can trade your bad bishop for their good bishop…'), [E('Suele ser buena idea', 'It is usually a good idea'), E('Nunca: los alfiles no se cambian', 'Never: bishops are not traded'), E('Da igual', 'It does not matter')], 0,
       E('Te quedas con las piezas que juegan y él con las que no.', 'You keep the pieces that work; they keep the ones that do not.')]]),
 dict(id='file', t=E('Torres a la columna abierta', 'Rooks to the open file'),
  fen='r2q1rk1/pp2bppp/2n1pn2/3p1b2/3P1B2/2N1PN2/PP2BPPP/R2Q1RK1 w - - 4 10', flip=False,
  steps=[
   ['La columna c no tiene peones: es una columna ABIERTA.', 'The c-file has no pawns: it is an OPEN file.', '', 'c1 g,c4 g,c8 g'],
   ['Las torres necesitan columnas abiertas: Rc1 la pone a trabajar.', 'Rooks need open files: Rc1 puts it to work.', 'a1 c1 g', ''],
   ['Más tarde la torre entra en c7, la séptima fila, y ataca los peones.', 'Later the rook goes to c7, the seventh rank, and attacks pawns.', 'c1 c7 g', 'c7 g'],
   ['Regla: sin plan claro, pon una torre en la columna abierta. El que la domina, entra.', 'Rule: with no clear plan, put a rook on the open file. Whoever controls it gets in.', 'a1 c1 g', '']],
  rule=E('Sin plan claro: torre a la columna abierta (sin peones). Desde ahí entra a la séptima fila.', 'With no clear plan: rook to the open file (no pawns). From there it gets to the seventh rank.'),
  q=E('¿Dónde va tu torre?', 'Where does your rook go?'),
  qz=[[E('¿Qué es una columna abierta?', 'What is an open file?'), [E('Una columna sin peones', 'A file with no pawns'), E('Una columna sin piezas', 'A file with no pieces'), E('La columna del rey', 'The king file')], 0,
       E('Sin peones, nada frena a la torre.', 'With no pawns, nothing stops the rook.')],
      [E('En el medio juego, sin plan claro, una buena idea es…', 'In the middlegame, with no clear plan, a good idea is…'), [E('Poner una torre en la columna abierta', 'Put a rook on the open file'), E('Mover un peón del enroque', 'Push a pawn in front of my king'), E('Sacar la dama a pasear', 'Take the queen for a walk')], 0,
       E('Es una jugada útil que casi nunca es mala.', 'It is a useful move that is almost never bad.')]]),
 dict(id='pend', t=E('Final de peones: cuenta antes de cambiar', 'Pawn endings: count before you trade'),
  fen='4R3/8/p1r2k2/7p/4p2K/4P3/PP6/8 b - - 0 36', flip=True,
  steps=[
   ['Queda una torre por lado. Si se cambian, todo se decide con reyes y peones.', 'One rook each. If they come off, kings and pawns decide everything.', '', 'c6 g,e8 r'],
   ['Re6 ofrece cambiar torres.', 'Re6 offers a rook trade.', 'c6 e6 r', ''],
   ['Tras Rxe6+ Kxe6, su rey come h5 al momento.', 'After Rxe6+ Kxe6, their king takes h5 at once.', 'h4 h5 r', 'h5 r'],
   ['Y en el flanco de dama tiene dos peones contra uno: hará un peón pasado. Perdido.', 'And on the queenside they have two pawns against one: they get a passed pawn. Lost.', '', 'a2 r,b2 r,a6 g'],
   ['Regla: antes de cambiar la última pieza, cuenta qué rey llega primero y quién tendrá peón pasado. Cambia solo si ese final es tuyo.', 'Rule: before you trade the last piece, count which king gets there first and who gets a passed pawn. Trade only if that ending is yours.', '', 'h5 r,a2 r,b2 r']],
  rule=E('Si el final de peones es tuyo (rey más activo, peón pasado), cambia la última pieza. Si no, no.', 'If the pawn ending is yours (more active king, passed pawn), trade the last piece. If not, do not.'),
  q=E('Final: ¿cambias? Juega lo mejor.', 'Endgame: do you trade? Play the best move.'),
  qz=[[E('Antes de cambiar la última pieza debes…', 'Before you trade the last piece you must…'), [E('Contar qué rey llega primero y quién tendrá peón pasado', 'Count which king gets there first and who gets a passed pawn'), E('Cambiar siempre: simplifica', 'Always trade: it simplifies'), E('No cambiar nunca', 'Never trade')], 0,
       E('El final de peones no perdona: se gana o se pierde por un tiempo.', 'Pawn endings are unforgiving: one tempo wins or loses.')],
      [E('En un final de peones, un peón pasado lejano…', 'In a pawn ending, an outside passed pawn…'), [E('Distrae al rey rival y suele ganar', 'Pulls the enemy king away and usually wins'), E('No importa', 'Does not matter'), E('Siempre se pierde', 'Is always lost')], 0,
       E('Mientras su rey lo persigue, tu rey come los otros peones.', 'While their king chases it, your king eats the other pawns.')]]),
 dict(id='rook', t=E('Finales de torres: detrás del peón pasado', 'Rook endings: behind the passed pawn'),
  fen='8/5pkp/4p1p1/R7/P1p4P/5PK1/2r2P2/8 b - - 0 38', flip=True,
  steps=[
   ['Su peón de a4 está pasado: ningún peón tuyo lo frena.', 'Their a4 pawn is passed: none of your pawns can stop it.', '', 'a4 r'],
   ['Su torre está delante de su propio peón: le estorba.', 'Their rook stands in front of its own pawn: it gets in the way.', '', 'a5 r'],
   ['Tu torre va DETRÁS del peón: Ra2. Lo ataca desde atrás y, cuanto más avance, más casillas controla.', 'Your rook goes BEHIND the pawn: Ra2. It attacks it from behind, and the farther it goes, the more squares it controls.', 'c2 a2 g', 'a4 r'],
   ['Regla: las torres van detrás de los peones pasados, los tuyos y los del rival. Y en los finales, el rey sale al centro.', 'Rule: rooks belong behind passed pawns, yours and theirs. And in endings, the king comes to the center.', 'c2 a2 g', '']],
  rule=E('Torres detrás de los peones pasados (los tuyos y los del rival); el rey, activo.', 'Rooks behind passed pawns (yours and theirs); the king, active.'),
  q=E('Final de torres: ¿qué juegas?', 'Rook ending: what do you play?'),
  qz=[[E('¿Dónde va la torre cuando hay un peón pasado?', 'Where does the rook go when there is a passed pawn?'), [E('Detrás del peón', 'Behind the pawn'), E('Delante del peón', 'In front of the pawn'), E('Al lado de mi rey', 'Next to my king')], 0,
       E('Desde atrás, la torre gana fuerza a medida que el peón avanza.', 'From behind, the rook gets stronger as the pawn advances.')],
      [E('En los finales, el rey…', 'In endings, the king…'), [E('Es una pieza más: llévalo al centro', 'Is one more piece: bring it to the center'), E('Se queda escondido en la esquina', 'Stays hidden in the corner'), E('Solo se mueve si hay jaque', 'Moves only when in check')], 0,
       E('Con pocas piezas ya no hay mate: el rey ataca y defiende peones.', 'With few pieces there is no mate danger: the king attacks and defends pawns.')]]),
]

for l in L:
    rows = V.get(l['id'], [])
    demo = ' '.join(l['fen'].split()[:4])
    good = []
    for x in rows:
        if ' '.join(x['fen'].split()[:4]) == demo: continue
        ev = x['ev18']
        if l['id'] in ('pyr', 'chain', 'badb', 'file') and not -120 <= ev <= 250: continue
        if l['id'] == 'rook' and not -120 <= ev <= 700: continue
        good.append(x)
    # his own misses first (he played something else), then newest
    good.sort(key=lambda x: (x['played_san'] in x['ans'], -x['end']))
    l['ex'] = [[x['fen'], x['ans'], x['played_san'], x['url'].rsplit('/', 1)[-1], x['end']] for x in good[:10]]
    print(l['id'], len(l['ex']))

js = '/* Aprende planes (Dec 6): structure/endgame lessons for HIS openings and endings, generated by tools struct/build.py.\n   ex rows = [fen, accepted moves (Stockfish depth 18, within 0.3 of the best), his move in that game, game id, time]. */\nwindow.SPLAN=' + json.dumps(L, ensure_ascii=False) + ';\n'
open(OUT, 'w').write(js)
