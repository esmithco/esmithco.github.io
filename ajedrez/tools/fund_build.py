"""Classify phase-3 rows into the 4 trade lessons (rule must agree with Stockfish), write reasons/rings, pick ≤ 10 yes + ≤ 10 no each."""
import json, sys, math, chess
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
NAME = {'es': {2: 'caballo', 3: 'alfil', 4: 'torre', 5: 'dama'}, 'en': {2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen'}}
def wp(cp): cp = max(-1500, min(1500, cp)); return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)
def light(sq): return (chess.square_file(sq) + chess.square_rank(sq)) % 2 == 1
def pawns_on(b, col, lt): return [sq for sq in b.pieces(chess.PAWN, col) if light(sq) == lt and 2 <= chess.square_file(sq) <= 5]   # center pawns (c-f files) decide
def sqn(sqs): return ', '.join(chess.square_name(s) for s in sorted(sqs, key=lambda s: (chess.square_file(s), chess.square_rank(s))))
def locked(b):
    o = []
    for sq in b.pieces(chess.PAWN, chess.WHITE):
        f = chess.square_file(sq)
        if 1 <= f <= 6 and chess.square_rank(sq) < 7:
            up = sq + 8; p = b.piece_at(up)
            if p and p.piece_type == chess.PAWN and p.color == chess.BLACK: o.append((sq, up))
    return o
def mob(b, sq):
    p = b.piece_at(sq); return sum(1 for s in b.attacks(sq) if not (b.piece_at(s) and b.piece_at(s).color == p.color))
def ring(sqs, c): return ','.join(chess.square_name(s) + ' ' + c for s in sqs)
def classify(x):
    b = chess.Board(x['fen']); me = b.turn; T = chess.Move.from_uci(x['t'])
    better = max(x['eT'], x['eA']); gap = wp(max(x['eT'], x['eA'])) - wp(min(x['eT'], x['eA']))
    if gap < 7 or x['mA'] >= 1 or x['mT'] >= 1: return None
    if abs(x['mT'] - x['mA']) > 1 or x['mT'] <= -2 or x['mA'] <= -2: return None
    if abs(x['eT']) > 5000 or abs(x['eA']) > 5000: return None   # mates: tactics, not a plan
    ans = 'now' if x['eT'] > x['eA'] else 'not'
    worse = min(x['eT'], x['eA'])
    a = b.piece_at(T.from_square).piece_type; v = b.piece_at(T.to_square).piece_type
    mine, theirs = T.from_square, T.to_square
    out = []
    eq = -250 <= better <= 450 and better - worse <= 300   # bigger gaps hide a tactic
    # L1 good / bad bishop
    if a == 3 and v == 3 and eq:
        lt = light(mine); my = pawns_on(b, me, lt); myo = pawns_on(b, me, not lt); th = pawns_on(b, not me, lt); tho = pawns_on(b, not me, not lt)
        mybad = len(my) - len(myo) >= 2; thbad = len(th) - len(tho) >= 2
        mygood = len(myo) - len(my) >= 1; 
        cs = {'es': 'claras' if lt else 'oscuras', 'en': 'light' if lt else 'dark'}
        if ans == 'now' and mybad and not thbad:
            out.append(('bish', {'es': 'Tus peones de %s están en casillas %s, como tu alfil: le tapan el camino. Es tu alfil malo: cámbialo por el suyo.' % (sqn(my), cs['es']),
                                'en': 'Your pawns on %s stand on %s squares, like your bishop: they block it. It is your bad bishop: trade it for theirs.' % (sqn(my), cs['en'])},
                        ring(my, 'r') + ',' + chess.square_name(mine) + ' r'))
        if ans == 'not' and thbad and not mybad:
            out.append(('bish', {'es': 'Sus peones de %s están en casillas %s: su alfil es el malo. El tuyo es el bueno: no le hagas el favor de cambiarlo.' % (sqn(th), cs['es']),
                                'en': 'Their pawns on %s stand on %s squares: their bishop is the bad one. Yours is the good one: don\'t do them the favour of trading it.' % (sqn(th), cs['en'])},
                        ring(th, 'g') + ',' + chess.square_name(theirs) + ' g'))
    # L2 bishop or knight
    if {a, v} == {2, 3} and eq:
        lk = locked(b); closed = len(lk) >= 2; opn = len(lk) == 0
        dbl = None
        if a == 3 and len(x['lT']) > 1:
            c = b.copy(); c.push(T); r2 = chess.Move.from_uci(x['lT'][1])
            if r2.to_square == T.to_square and c.piece_at(r2.from_square) and c.piece_at(r2.from_square).piece_type == 1:
                c.push(r2); f = chess.square_file(T.to_square)
                if sum(1 for s in c.pieces(chess.PAWN, not me) if chess.square_file(s) == f) >= 2: dbl = 'abcdefgh'[f]
        lkr = ','.join(chess.square_name(p) + ' g,' + chess.square_name(q) + ' g' for p, q in lk)
        lks = ', '.join(chess.square_name(p) + '-' + chess.square_name(q) for p, q in lk)
        if a == 3:   # my bishop takes their knight
            if ans == 'now' and dbl:
                out.append(('bn', {'es': 'Si retoma con el peón, le quedan dos peones en la columna %s (doblados): una debilidad para siempre. Por eso vale la pena dar tu alfil.' % dbl,
                                   'en': 'If they take back with the pawn, they get two pawns on the %s-file (doubled): a weakness for good. That is why giving your bishop is worth it.' % dbl}, chess.square_name(T.to_square) + ' g'))
            elif ans == 'now' and closed:
                out.append(('bn', {'es': 'Centro cerrado (peones trabados en %s): los alfiles chocan con los peones y el caballo salta por encima. Cambiar tu alfil por su caballo está bien.' % lks,
                                   'en': 'Closed center (pawns locked on %s): bishops run into pawns and the knight jumps over them. Trading your bishop for their knight is fine.' % lks}, lkr))
            elif ans == 'not' and opn:
                out.append(('bn', {'es': 'Posición abierta: no hay peones trabados en el centro y tu alfil llega lejos por las diagonales. Vale más que su caballo: consérvalo.',
                                   'en': 'Open position: no locked pawns in the center and your bishop reaches far along the diagonals. It is worth more than their knight: keep it.'}, chess.square_name(mine) + ' g'))
        else:        # my knight takes their bishop
            if ans == 'now' and opn:
                out.append(('bn', {'es': 'Posición abierta: no hay peones trabados en el centro y su alfil es fuerte por las diagonales. Cámbialo por tu caballo.',
                                   'en': 'Open position: their bishop is strong on the diagonals. Trade it for your knight.'}, chess.square_name(theirs) + ' r'))
            elif ans == 'not' and closed:
                out.append(('bn', {'es': 'Centro cerrado (peones trabados en %s): su alfil choca con los peones y tu caballo salta. Tu caballo vale más: no lo cambies.' % lks,
                                   'en': 'Closed center (pawns locked on %s): their bishop runs into pawns and your knight jumps. Your knight is worth more: don\'t trade it.' % lks}, lkr))
    # L3 material advantage
    m = x['mat']
    if m >= 2 and ans == 'now' and worse >= 100 and better - worse <= 600:
        q = v == 5
        out.append(('adv', {'es': 'Tienes %d punto%s de material más. Cada cambio le quita piezas para atacarte o defenderse: cambia.%s' % (m, 's' if m > 1 else '', ' Sin damas, tu rey queda tranquilo.' if q else ''),
                            'en': 'You are %d point%s of material up. Every trade takes away pieces they could attack or defend with: trade.%s' % (m, 's' if m > 1 else '', ' Without queens, your king is safe.' if q else '')}, chess.square_name(theirs) + ' g'))
    if m <= -2 and ans == 'not' and better <= -100 and better - worse <= 600:
        out.append(('adv', {'es': 'Vas %d punto%s abajo en material. Si cambias, te quedas con menos piezas para luchar: evita los cambios y busca juego.' % (-m, 's' if m < -1 else ''),
                            'en': 'You are %d point%s of material down. If you trade, you keep fewer pieces to fight with: avoid trades and look for play.' % (-m, 's' if m < -1 else '')}, chess.square_name(mine) + ' g'))
    # L4 active vs passive piece
    if abs(m) <= 1 and eq:
        mm, tm = mob(b, mine), mob(b, theirs); nm, nt = NAME['es'][a], NAME['es'][v]
        if ans == 'not' and mm >= tm + 3:
            out.append(('act', {'es': 'Cuenta casillas: tu %s controla %d; su %s, solo %d. No cambies tu pieza buena por su pieza mala.' % (nm, mm, nt, tm),
                                'en': 'Count squares: your %s controls %d; their %s only %d. Don\'t trade your good piece for their bad one.' % (NAME['en'][a], mm, NAME['en'][v], tm)}, chess.square_name(mine) + ' g,' + chess.square_name(theirs) + ' r'))
        if ans == 'now' and tm >= mm + 3:
            out.append(('act', {'es': 'Cuenta casillas: su %s controla %d; tu %s, solo %d. Cambia su pieza buena por tu pieza mala.' % (nt, tm, nm, mm),
                                'en': 'Count squares: their %s controls %d; your %s only %d. Trade their good piece for your bad one.' % (NAME['en'][v], tm, NAME['en'][a], mm)}, chess.square_name(theirs) + ' r,' + chess.square_name(mine) + ' g'))
    if not out: return None
    k, why, rg = out[0]
    sanT = b.san(T); alt = chess.Move.from_uci(x['lA'][0]); sanA = b.san(alt)
    pvs = lambda L: [m for m in chess.Board(x['fen']).variation_san([chess.Move.from_uci(u) for u in L]).replace('...', '. ').split() if not m[0].isdigit()]
    played = None
    if x.get('played'):
        try: played = b.san(chess.Move.from_uci(x['played']))
        except Exception: pass
    me_side = 1 if me == chess.WHITE else -1
    return k, [x['fen'], x['prev'], ans, sanT, sanA, pvs(x['lT']), pvs(x['lA']), x['eT'], x['eA'], why, rg, x['src'], x['date'], played if x['src'] == 'me' else None]
if __name__ == '__main__':
    R = json.load(open(sys.argv[1])); L = {'bish': [], 'bn': [], 'adv': [], 'act': []}
    for x in R:
        c = classify(x)
        if c: L[c[0]].append(c[1])
    for k in L:
        rows = L[k]; rows.sort(key=lambda r: (r[11] != 'me', -int(str(r[12] or '0')[:8] or 0)))
        y = [r for r in rows if r[2] == 'now'][:10]; n = [r for r in rows if r[2] == 'not'][:10]
        print(k, 'now', len([r for r in rows if r[2] == 'now']), 'not', len([r for r in rows if r[2] == 'not']), 'mine', sum(r[11] == 'me' for r in rows))
        L[k] = y + n
    json.dump(L, open(sys.argv[2], 'w'), ensure_ascii=False)
