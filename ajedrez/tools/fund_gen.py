"""Write ajedrez/cambios.js: the 'Cambios: cuándo sí y cuándo no' unit (4 lessons, trade:1), put in FRONT of window.SPLAN."""
import json, sys
L = json.load(open(sys.argv[1])); out = sys.argv[2]
def ex(k, a):
    r = [r for r in L[k] if r[2] == a]; return r[0] if r else L[k][0]
def arrow(r, san):  # 'from to c' from SAN, via python-chess
    import chess
    b = chess.Board(r[0]); m = b.parse_san(san); return chess.square_name(m.from_square) + ' ' + chess.square_name(m.to_square)
def flip(r): return ' b ' in r[0]
def step(es, en, r, arrows='', rings=None): return [es, en, arrows, r[10] if rings is None else rings, r[0]]
LES = []
def lesson(id, t, rule, q, steps, qz, k):
    r0 = steps[0][4]
    LES.append({'id': id, 't': t, 'trade': 1, 'fen': r0, 'flip': ' b ' in r0, 'steps': steps, 'rule': rule, 'q': q, 'qz': qz, 'ex': L[k]})
a, n = ex('bish', 'now'), ex('bish', 'not')
lesson('tb', {'es': 'Alfil bueno y alfil malo', 'en': 'Good bishop and bad bishop'},
  {'es': 'Tu alfil malo es el del color de tus peones. Cámbialo; el bueno, consérvalo.', 'en': 'Your bad bishop is the one on your pawns\' colour. Trade it; keep the good one.'},
  {'es': '¿Cuál es tu alfil malo?', 'en': 'Which is your bad bishop?'},
  [step('Mira tus peones: ¿en qué color están? Tu alfil de ESE color es el malo: sus propios peones le tapan el camino.', 'Look at your pawns: what colour are they on? Your bishop of THAT colour is the bad one: its own pawns block it.', a),
   step('Regla: cambia tu alfil malo por su alfil (sobre todo si el suyo es bueno). Te quitas tu peor pieza.', 'Rule: trade your bad bishop for theirs (above all if theirs is good). You get rid of your worst piece.', a, arrow(a, a[3]) + ' g'),
   step('Al revés: si SU alfil es el malo (sus peones en su color) y el tuyo el bueno, no lo cambies. Que se quede con su pieza mala.', 'The other way round: if THEIR bishop is the bad one and yours the good one, don\'t trade. Let them keep their bad piece.', n, arrow(n, n[3]) + ' r'),
   step('En la partida, antes de cambiar alfiles: ¿de qué color son mis peones? ¿Y los suyos?', 'In a game, before trading bishops: what colour are my pawns on? And theirs?', n, '', '')],
  [[{'es': '¿Cuál es tu alfil malo?', 'en': 'Which is your bad bishop?'}, [{'es': 'El del mismo color que la mayoría de mis peones', 'en': 'The one on the same colour as most of my pawns'}, {'es': 'El que aún no ha salido', 'en': 'The one that has not come out yet'}, {'es': 'El que está más lejos del rey', 'en': 'The one furthest from the king'}], 0,
    {'es': 'Tus peones le tapan las diagonales: por eso es "malo".', 'en': 'Your pawns block its diagonals: that is why it is "bad".'}],
   [{'es': 'Su alfil es malo y el tuyo es bueno. ¿Cambias alfiles?', 'en': 'Their bishop is bad and yours is good. Do you trade bishops?'}, [{'es': 'No: que se quede con su pieza mala', 'en': 'No: let them keep their bad piece'}, {'es': 'Sí: cambiar siempre simplifica', 'en': 'Yes: trading always simplifies'}, {'es': 'Da igual', 'en': 'It does not matter'}], 0,
    {'es': 'Cambiar tu alfil bueno por su alfil malo le hace un favor: le quitas su problema.', 'en': 'Trading your good bishop for their bad one does them a favour: you remove their problem.'}]], 'bish')
a, n = ex('bn', 'now'), ex('bn', 'not')
lesson('tn', {'es': 'Alfil o caballo', 'en': 'Bishop or knight'},
  {'es': 'Centro cerrado: el caballo vale tanto o más. Abierto: el alfil vale más.', 'en': 'Closed center: the knight is worth as much or more. Open: the bishop is worth more.'},
  {'es': '¿Alfil o caballo?', 'en': 'Bishop or knight?'},
  [step('Antes de cambiar alfil por caballo, mira el centro. ¿Hay peones trabados (uno frente al otro)? Entonces está cerrado.', 'Before trading bishop for knight, look at the center. Are pawns locked (facing each other)? Then it is closed.', a),
   step('Cerrado: los alfiles chocan con los peones; el caballo salta por encima. Cambiar tu alfil por su caballo está bien.', 'Closed: bishops run into pawns; the knight jumps over them. Trading your bishop for their knight is fine.', a, arrow(a, a[3]) + ' g'),
   step('Abierto (sin peones trabados): el alfil cruza el tablero. Vale más que un caballo: no lo regales.', 'Open (no locked pawns): the bishop crosses the board. It is worth more than a knight: don\'t give it away.', n, arrow(n, n[3]) + ' r'),
   step('Excepción útil: si al cambiar le dejas peones doblados (dos en la misma columna), suele valer la pena.', 'Useful exception: if the trade leaves them doubled pawns (two on one file), it is usually worth it.', n, '', '')],
  [[{'es': 'Centro cerrado, peones trabados. ¿Qué pieza vale más, normalmente?', 'en': 'Closed center, locked pawns. Which piece is usually worth more?'}, [{'es': 'El caballo', 'en': 'The knight'}, {'es': 'El alfil', 'en': 'The bishop'}, {'es': 'Siempre igual', 'en': 'Always the same'}], 0,
    {'es': 'El caballo salta por encima de los peones; el alfil choca con ellos.', 'en': 'The knight jumps over the pawns; the bishop runs into them.'}],
   [{'es': 'Posición abierta. ¿Cambias tu alfil por su caballo sin otro motivo?', 'en': 'Open position. Do you trade your bishop for their knight for no other reason?'}, [{'es': 'No: el alfil vale más aquí', 'en': 'No: the bishop is worth more here'}, {'es': 'Sí, son 3 y 3', 'en': 'Yes, 3 and 3'}, {'es': 'Sí, para simplificar', 'en': 'Yes, to simplify'}], 0,
    {'es': 'Los puntos (3 y 3) no cuentan todo: en posición abierta el alfil llega más lejos.', 'en': 'Points (3 and 3) don\'t tell everything: in an open position the bishop reaches further.'}]], 'bn')
a, n = ex('adv', 'now'), ex('adv', 'not')
lesson('ta', {'es': 'Con ventaja, cambia piezas', 'en': 'Ahead? Trade pieces'},
  {'es': 'Más material: cambia piezas (las damas primero). Menos material: evita cambios.', 'en': 'More material: trade pieces (queens first). Less material: avoid trades.'},
  {'es': '¿Vas ganando o perdiendo en material?', 'en': 'Are you ahead or behind in material?'},
  [step('Cuenta el material primero. Si tienes más, cada cambio te acerca a ganar: le quedan menos piezas para atacarte y para defenderse.', 'Count material first. If you have more, every trade brings you closer to winning: they have fewer pieces to attack you and to defend.', a, arrow(a, a[3]) + ' g'),
   step('Cambia piezas, no peones: tus peones de más son los que luego coronan. Y si puedes cambiar damas, mejor: tu rey queda tranquilo.', 'Trade pieces, not pawns: your extra pawns are the ones that queen later. And if you can trade queens, better: your king is safe.', a, '', ''),
   step('Si vas perdiendo, al revés: guarda tus piezas. Con piezas en el tablero hay trampas y ataques; sin ellas, solo cuenta el material.', 'If you are behind, the other way round: keep your pieces. With pieces on the board there are tricks and attacks; without them, only material counts.', n, arrow(n, n[3]) + ' r')],
  [[{'es': 'Tienes un alfil de más. Te ofrecen cambiar damas. ¿Aceptas?', 'en': 'You are a bishop up. They offer a queen trade. Accept?'}, [{'es': 'Sí: con ventaja, cambia piezas', 'en': 'Yes: when ahead, trade pieces'}, {'es': 'No: la dama es mi mejor pieza', 'en': 'No: the queen is my best piece'}, {'es': 'Solo si gano un peón', 'en': 'Only if I win a pawn'}], 0,
    {'es': 'Sin damas, el rival no tiene con qué atacar a tu rey y tu pieza de más decide.', 'en': 'Without queens they have nothing to attack your king with, and your extra piece decides.'}],
   [{'es': 'Vas un peón abajo. ¿Buscas cambios?', 'en': 'You are a pawn down. Do you look for trades?'}, [{'es': 'No: guardo piezas para tener juego', 'en': 'No: I keep pieces to have play'}, {'es': 'Sí: así empato', 'en': 'Yes: that way I draw'}, {'es': 'Da igual', 'en': 'It does not matter'}], 0,
    {'es': 'Cada cambio deja más claro que tienes menos. Con piezas puedes complicar.', 'en': 'Every trade makes it clearer that you have less. With pieces you can complicate.'}]], 'adv')
a, n = ex('act', 'not'), ex('act', 'now')
lesson('tp', {'es': 'No cambies tu mejor pieza', 'en': 'Don\'t trade your best piece'},
  {'es': 'Antes de cambiar, cuenta casillas: cambia sus piezas buenas por tus piezas malas, nunca al revés.', 'en': 'Before trading, count squares: trade their good pieces for your bad ones, never the other way round.'},
  {'es': '¿Cuál hace más: tu pieza o la suya?', 'en': 'Which does more: your piece or theirs?'},
  [step('Una pieza vale lo que hace. Cuenta las casillas que controla tu pieza y las que controla la suya.', 'A piece is worth what it does. Count the squares your piece controls and the ones theirs controls.', a),
   step('Si la tuya hace mucho más, no la cambies: le quitarías su problema (su pieza mala).', 'If yours does much more, don\'t trade it: you would remove their problem (their bad piece).', a, arrow(a, a[3]) + ' r'),
   step('Si la suya es la activa y la tuya la pasiva, cámbialas: te quitas tu peor pieza y le quitas su mejor.', 'If theirs is the active one and yours the passive one, trade: you lose your worst piece and they lose their best.', n, arrow(n, n[3]) + ' g')],
  [[{'es': 'Tu caballo está en el centro; su alfil, encerrado detrás de sus peones. ¿Cambias?', 'en': 'Your knight is in the center; their bishop is shut in behind its pawns. Trade?'}, [{'es': 'No: mi caballo hace más', 'en': 'No: my knight does more'}, {'es': 'Sí: son 3 y 3', 'en': 'Yes: 3 and 3'}, {'es': 'Sí, siempre simplifico', 'en': 'Yes, I always simplify'}], 0,
    {'es': 'Cambiar tu pieza activa por su pieza pasiva le hace un favor.', 'en': 'Trading your active piece for their passive one does them a favour.'}],
   [{'es': '¿Qué cuentas para saber qué pieza es mejor?', 'en': 'What do you count to know which piece is better?'}, [{'es': 'Las casillas que controla', 'en': 'The squares it controls'}, {'es': 'Sus puntos (3, 5, 9)', 'en': 'Its points (3, 5, 9)'}, {'es': 'Cuántas veces se ha movido', 'en': 'How many times it has moved'}], 0,
    {'es': 'Los puntos son el promedio; lo que importa en la posición es lo que hace la pieza.', 'en': 'Points are an average; what matters in the position is what the piece does.'}]], 'act')
for l in LES:   # the theory examples are never asked as exercises
    used = {st[4] for st in l['steps']}; l['ex'] = [r for r in l['ex'] if r[0] not in used]
with open(out, 'w') as f:
    f.write('/* cambios.js — Aprende planes, first unit "Cambios: cuándo sí y cuándo no" (Dec 10; tools/fund_*.py, Stockfish depth 17, his games + Lichess Elite).\n'
            '   Rows: [fen, prevFen, now|not, trade SAN, best other SAN, trade line, other line, eval trade, eval other, {es,en} why, rings, src, date, his move]. */\n')
    f.write('window.SPLAN=' + json.dumps(LES, ensure_ascii=False) + '.concat(window.SPLAN||[]);\n')
print('lessons', [(l['id'], len(l['ex'])) for l in LES])
