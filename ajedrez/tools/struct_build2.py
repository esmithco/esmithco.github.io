import json, re, datetime
D = json.load(open('deep.json')); OLD = {l['id']: l for l in json.load(open('old.json'))}
def E(es, en): return {'es': es, 'en': en}
def pv(x): return ' '.join(t for t in re.sub(r'\d+\.(\.\.)?', ' ', x or '').split())
TX = {
 'pyr': dict(dq=E('¿Qué paso del plan toca?', 'Which step of the plan is it?'),
   dsteps=E('1 · Rey a salvo y piezas fuera   2 · e4   3 · Ocupa el centro', '1 · King safe, pieces out   2 · e4   3 · Take the center'),
   whyNow=E('Aquí e4 ya funciona: lo cuidan tantas piezas como lo atacan y el rival no puede castigarlo. Ahora abre el centro para tus piezas.', 'Here e4 works: as many pieces guard it as attack it, and they cannot punish it. Now it opens the center for your pieces.'),
   whyAfter=E('El centro ya se abrió: ocúpalo. Una pieza a e4, una torre a la columna e, o d5/e5 para ganar espacio.', 'The center is open now: take it. A piece to e4, a rook to the e-file, or d5/e5 to gain space.')),
 'chain': dict(dq=E('¿Qué paso del plan toca?', 'Which step of the plan is it?'),
   dsteps=E('1 · Saca piezas   2 · Rompe: …c5 (base) o …f6 (punta)   3 · Ataca lo que queda débil', '1 · Develop   2 · Break: …c5 (base) or …f6 (head)   3 · Hit what is left weak'),
   whyNow=E('Su cadena te aprieta y tus piezas ya están listas: rómpela ahora.', 'Their chain squeezes you and your pieces are ready: break it now.'),
   whyAfter=E('Ya rompiste: ahora presiona el peón que quedó débil y usa la columna que se abrió.', 'You have broken: now press the pawn left weak and use the file that opened.')),
 'badb': dict(dq=E('¿Qué toca ahora?', 'What is it now?'),
   dsteps=E('Cambia tu alfil malo (el del color de tus peones) · guarda el bueno', 'Trade your bad bishop (the one on your pawns\' color) · keep the good one'),
   whyNow=E('Tu alfil malo por una pieza buena suya: buen cambio.', 'Your bad bishop for one of their good pieces: a good trade.'),
   whyAfter=E('Tras el cambio, sigue con tu plan: tus piezas buenas se quedan.', 'After the trade, go on with your plan: your good pieces stay.')),
 'file': dict(dq=E('¿Qué toca ahora?', 'What is it now?'),
   dsteps=E('1 · Torre a la columna abierta   2 · Dóblalas o entra en la 7.ª', '1 · Rook to the open file   2 · Double them or go to the 7th'),
   whyNow=E('La columna sin peones es para tu torre: desde ahí trabaja.', 'The file with no pawns is for your rook: from there it works.'),
   whyAfter=E('Tu torre ya tiene la columna: ahora la otra torre, o entra.', 'Your rook has the file: now the other rook, or go in.')),
 'pend': dict(dq=E('¿Cambias y vas al final de peones?', 'Do you trade into the pawn ending?'),
   dsteps=E('Cuenta antes: qué rey llega primero y quién tendrá peón pasado', 'Count first: which king gets there first and who gets a passed pawn'),
   whyNow=E('Ese final de peones es tuyo: cambia.', 'That pawn ending is yours: trade.'),
   whyAfter=E('Ya en el final: rey al frente y crea tu peón pasado.', 'In the ending now: king forward and make your passed pawn.')),
 'rook': dict(dq=E('¿Qué toca ahora?', 'What is it now?'),
   dsteps=E('Torre detrás de los peones pasados · el rey, activo', 'Rook behind passed pawns · king active'),
   whyNow=E('Detrás del peón pasado, tu torre gana fuerza con cada paso del peón.', 'Behind the passed pawn, your rook gets stronger with every step the pawn takes.'),
   whyAfter=E('La torre ya está bien: ahora el rey sale.', 'The rook is well placed: now bring the king.')),
}
A = 'r1bq1rk1/p4ppp/2nbpn2/1p1p4/2pP4/2P1PNB1/PPBN1PPP/R2QK2R w KQ - 0 10'
Bf = 'r2q1rk1/pb3ppp/2nbpn2/1p1p4/2pP4/2P1PNB1/PPBN1PPP/R2Q1RK1 w - - 2 11'
C = 'r2q1rk1/pb3ppp/2nbp3/1p6/2pPB3/2P2NB1/PP3PPP/R2Q1RK1 b - - 0 13'
PYR_STEPS = [
 ['El plan del Londres tiene 3 pasos: 1) rey a salvo y piezas fuera, 2) e4, 3) ocupar el centro que se abre.', 'The London plan has 3 steps: 1) king safe and pieces out, 2) e4, 3) take the center that opens.', '', 'c3 g,d4 g,e3 g', A],
 ['¿Cuándo? Aquí jugaron …c4: cierran el flanco de dama y dejan de presionar d4. Ahora el centro es tuyo.', 'When? Here they played …c4: they close the queenside and stop pressing d4. Now the center is yours.', '', 'c4 r,d4 g', A],
 ['Paso 1: antes de abrir el centro, enroca. Con el rey en e1, abrir el juego es peligroso.', 'Step 1: castle before opening the center. With the king on e1, opening the game is dangerous.', 'e1 g1 g', '', A],
 ['Paso 2: e4. Cuenta: lo atacan d5 y el caballo de f6; lo cuidan Nd2 y Bc2. Dos contra dos: va.', 'Step 2: e4. Count: d5 and the f6 knight attack it; Nd2 and Bc2 guard it. Two against two: go.', 'e3 e4 g,d2 e4 g,c2 e4 g,f6 e4 r,d5 e4 r', '', Bf],
 ['Paso 3: tras los cambios, tu alfil de e4 apunta a h7 y a c6; d5 abre más. Tus piezas ya no están apretadas.', 'Step 3: after the trades, your e4 bishop aims at h7 and c6; d5 opens more. Your pieces are no longer cramped.', 'e4 h7 g,e4 c6 g,d4 d5 g', '', C],
 ['Cuándo NO: con el rey en el centro, o si e4 tiene más atacantes que defensores. Entonces prepara: enroca, Nd2, Bd3, Qe2.', 'When NOT: with your king in the center, or if e4 has more attackers than guards. Then prepare: castle, Nd2, Bd3, Qe2.', '', 'e4 r', Bf],
]
out = []
for lid in ['pyr', 'chain', 'badb', 'file', 'pend', 'rook']:
    L = dict(OLD[lid]); L.update(TX[lid])
    if lid == 'pyr': L['steps'] = PYR_STEPS; L['fen'] = A
    rows = [x for x in D if x['les'] == lid and abs(x['ev']) <= 250 and not (x['kind'] == 'not' and (x.get('matPlan') or 0) <= -5)]   # fair positions; a 'not' must not be an unrelated queen blunder
    def key(x): return (x['playedSan'] in x['ansSan'], -int(x['end']))   # his misses first, newest first
    want = {'now': 4, 'not': 3, 'after': 3}
    pick = []; games = {}
    for kind in ['now', 'not', 'after']:
        n = 0
        for x in sorted([r for r in rows if r['kind'] == kind], key=key):
            if n >= want[kind] or games.get(x['url'], 0) >= 2: continue
            games[x['url']] = games.get(x['url'], 0) + 1; pick.append(x); n += 1
    # fill up to 10 with whatever kind is left
    for x in sorted(rows, key=key):
        if len(pick) >= 10: break
        if x in pick or games.get(x['url'], 0) >= 2: continue
        games[x['url']] = games.get(x['url'], 0) + 1; pick.append(x)
    ex = []
    for x in pick:
        d = datetime.date.fromtimestamp(int(x['end'])).isoformat()
        ex.append([x['fen'], x['prev'], x['kind'], x['ansSan'], x['playedSan'], x.get('planSan'), pv(x['pvBest']), pv(x.get('pvPlan')), x['ev'], x.get('evPlan'), x.get('matPlan'), d])
    L['ex'] = ex
    out.append(L)
    from collections import Counter
    print(lid, len(ex), Counter(e[2] for e in ex), sum(1 for x in pick if x['playedSan'] not in x['ansSan']), 'misses')
hdr = '/* estructuras.js — Aprende planes (generated by tools/struct_build2.py from tools/struct_scan.py + struct_deep.py over his games).\n   Each position is a decision: now = the plan move is right, not = the plan move is a mistake here (prepare first), after = the plan\n   move was just played (follow-up). Rows: [fen, prevFen, kind, answers, his move, plan move, best line, plan line, eval best, eval plan, material after the plan line, date]. */\n'
open('estructuras.js', 'w').write(hdr + 'window.SPLAN=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
