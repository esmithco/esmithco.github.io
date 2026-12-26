"""Model lines for the played exercises (Partida igualada, Desde tus errores, Mantén la ventaja, Gana la partida) -> ../modelos.js
Dec 26 ("if I'm going to be mated it is no use; after failing 3 times it is better that you show me how the advantage was kept or won").
Stockfish plays both sides from each start; his moves = the best, or one within 20 cp that has a reason he can see. Each of HIS moves gets
up to two reasons as codes (the app writes the sentence, mdTxt in app.js):
 m:N mate in N · win:G wins G points · rec:SQ recapture · esc out of check · st:SAN:G stops their threat · th:SAN:G threatens · ps passed pawn
 br:SQ pawn break · bh:SQ rook behind my passed pawn · bs:SQ rook behind theirs · r7 · op:F open file · hf:F half-open file · k active king
 out:SQ outpost · oo castles · tr:P trade while winning · te:P even trade · mb:P:A:Z more squares · alt:SAN:D the next best is D worse
Usage: python3 modelos.py starts.json out.js [procs]   (starts.json: [[fen, kind l|w], ...]; out.js.cache lets it go on after a stop)"""
import json, sys, os, logging, chess, chess.engine
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mid2 import settle, passed, mob, VAL
logging.getLogger('chess.engine').setLevel(logging.ERROR)
E = None
def eng():
    global E
    if E is None: E = chess.engine.SimpleEngine.popen_uci('stockfish'); E.configure({'Threads': 1, 'Hash': 64})
    return E
def cp(i, col): return i['score'].pov(col).score(mate_score=10000)
def wp(x): return 100 / (1 + 10 ** (-max(-1500, min(1500, x)) / 400))
Q = chess.engine.Limit(depth=11, time=.25)
def reasons(b, m, pv, s, base0, last):
    col = b.turn; opp = not col; o = []; b1 = b.copy(stack=False); b1.push(m); pc = b.piece_at(m.from_square); P = pc.symbol().lower()
    T = chess.square_name(m.to_square); FN = chess.FILE_NAMES
    if s > 9000: o.append(f'm:{10000 - s}')
    g = settle(b, pv, col) if b.is_capture(m) else 0
    rec = b.is_capture(m) and last is not None and last.to_square == m.to_square and base0
    if rec: o.append(f'rec:{T}')
    elif b.is_capture(m) and g >= 1 and s <= 9000: o.append(f'win:{min(g, 9)}')
    if b.is_check() and not o: o.append('esc')
    elif not b.is_check() and len(o) < 2 and s <= 9000:
        b0 = b.copy(stack=False); b0.push(chess.Move.null()); p0 = eng().analyse(b0, Q).get('pv', []); g0 = -settle(b0, p0, col) if p0 else 0
        if g0 >= 1:
            p1 = eng().analyse(b1, Q).get('pv', []); g1 = -settle(b1, p1, col) if p1 else 0
            if g1 <= g0 - 1 or (g0 >= 90 and g1 < 90): o.append(f'st:{b0.san(p0[0])}:{99 if g0 >= 90 else min(g0, 9)}')
        if len(o) < 2 and not b1.is_check():
            b2 = b1.copy(stack=False); b2.push(chess.Move.null()); p2 = eng().analyse(b2, Q).get('pv', []); g2 = settle(b2, p2, col) if p2 else 0
            if g2 >= 1 and not (o and o[0][:3] == 'win'): o.append(f'th:{b2.san(p2[0])}:{99 if g2 >= 90 else min(g2, 9)}')
    if len(o) >= 2: return o[:2]
    t = None; f = chess.square_file(m.to_square); f0 = chess.square_file(m.from_square); r = chess.square_rank(m.to_square)
    if b.is_castling(m): t = 'oo'
    elif P == 'p':
        hits = [q for q in b1.attacks(m.to_square) if b1.piece_at(q) and b1.piece_at(q).piece_type == 1 and b1.piece_at(q).color == opp]
        if passed(b1, m.to_square, col): t = 'ps'
        elif hits: t = f'br:{chess.square_name(hits[0])}'
    elif P == 'r' and not b.is_capture(m):
        pf = [q for q in b.pieces(1, True) | b.pieces(1, False) if chess.square_file(q) == f]; mine = [q for q in pf if b.piece_at(q).color == col]
        for q in pf:
            c = b.piece_at(q).color
            if passed(b, q, c) and (r < chess.square_rank(q)) == c and not any(b1.piece_at(chess.square(f, x)) for x in range(min(r, chess.square_rank(q)) + 1, max(r, chess.square_rank(q)))):
                t = ('bh:' if c == col else 'bs:') + chess.square_name(q); break
        if not t:
            if r == (6 if col else 1) and len(b.pieces(1, opp)) >= 3: t = 'r7'
            elif not pf and f0 != f: t = f'op:{FN[f]}'
            elif not mine and pf and f0 != f: t = f'hf:{FN[f]}'
    elif P == 'k' and len([x for x in b.piece_map().values() if x.piece_type in (2, 3, 4, 5)]) <= 4 and not b.is_check():
        c4 = lambda q: abs(chess.square_file(q) - 3.5) + abs(chess.square_rank(q) - 3.5)
        if c4(m.to_square) < c4(m.from_square): t = 'k'
    elif P in 'nb' and not b.is_capture(m):
        adv = r >= 3 if col else r <= 4
        prot = any(b1.piece_at(q).piece_type == 1 for q in b1.attackers(col, m.to_square))
        kick = any(chess.square_file(q) in (f - 1, f + 1) and ((chess.square_rank(q) > r) if col else (chess.square_rank(q) < r)) for q in b1.pieces(1, opp))
        if adv and prot and not kick: t = f'out:{T}'
    if not t and b.is_capture(m) and not o:
        v = b.piece_at(m.to_square)
        if v and v.piece_type != 1 and abs(VAL[v.piece_type] - VAL[pc.piece_type]) <= 0: t = ('tr:' if s >= 200 else 'te:') + v.symbol().lower()
    if not t and P in 'nbrq':
        a, z = mob(b, m.from_square, col), mob(b1, m.to_square, col)
        if z - a >= 3: t = f'mb:{P}:{a}:{z}'
    if t: o.append(t)
    return o[:2]
# Starts explained by hand (checked at depth 21: every move of his within 0.1 of the best). Dec 26: "I haven't found the way, I always lose the
# pawn in the middle, the rook comes in and starts winning pawns, whatever I do" — he played …f6 / …exd5 / …f5 too early in five games in a row
HAND = {'4k2r/p3bppp/2r1p3/1p4P1/3PpB2/2P4P/PP3P2/2KR3R b k -': [0, 0, 'h6 h4 b4 gxh6 gxh6 Kc2 bxc3 bxc3 Ra6 Ra1 f5 Rhb1 Rg8 Rb8+ Kf7 Rxg8 Kxg8 Bxh6 Bxh4', '', {
  'es': {'i': 'Está igualada. Tres pasos, en orden: …h6 quita su peón de g5, …b4 rompe sus peones, …f5 sostiene tu peón de e4.',
    '0': 'Atacas g5. Cuando ese peón se vaya, nadie podrá comer …f5 al paso, y tu torre de h8 ya juega.', '2': 'Su peón de c3 no puede comer: tu torre de c6 lo clava contra su rey.', '4': 'Su peón de g5 ya no está.',
    '6': 'Le quedan peones sueltos en a2 y c3: ahora él tiene algo que cuidar.', '8': 'Atacas a2: su torre se queda a cuidarlo y no entra en tu campo.', '10': 'Ahora sí …f5: sostiene e4 y nadie lo come al paso.',
    '12': 'Tu torre toma la columna abierta.', '14': 'Tu rey cuida la torre. Cambiar torres te conviene: menos ataque contra tus peones.', '16': 'Recuperas la torre.', '18': 'Él comió h6, tú comes h4: mismos peones.'},
  'en': {'i': 'It is level. Three steps, in this order: …h6 removes their g5 pawn, …b4 breaks their pawns, …f5 holds your e4 pawn.',
    '0': 'You hit g5. Once that pawn is gone, nobody can take …f5 en passant, and your h8 rook is in play.', '2': 'Their c3 pawn cannot take: your c6 rook pins it to their king.', '4': 'Their g5 pawn is gone.',
    '6': 'They are left with loose pawns on a2 and c3: now they have something to guard.', '8': 'You hit a2: their rook stays to guard it and does not get into your side.', '10': 'Now …f5: it holds e4 and nobody can take it en passant.',
    '12': 'Your rook takes the open file.', '14': 'Your king guards the rook. Trading rooks suits you: fewer attackers on your pawns.', '16': 'You take the rook back.', '18': 'They took h6, you take h4: same pawns.'}}]}
def line(x):
    fen, kind = x
    try:
        b = chess.Board(fen); col = b.turn; mv = []; why = {}; seen = {b._transposition_key()}; s0 = None; s = None; n = 0; dec = 0; last = None; lastcap = False; N = 8 if kind == 'l' else 10
        while n < N and not b.is_game_over():
            inf = eng().analyse(b, chess.engine.Limit(nodes=260000), multipv=3); top = cp(inf[0], col)
            if s0 is None: s0 = top
            C = []
            for i in inf:
                if 'pv' not in i: continue
                v = cp(i, col)
                if top - v > 20 or wp(top) - wp(v) > 2 or (top > 9000 and v < top): continue
                bb = b.copy(stack=False); bb.push(i['pv'][0]); C.append((bb._transposition_key() in seen, i['pv'][0], i['pv'], v))
            C.sort(key=lambda c: c[0]); pick = None
            for rep, m, pv, v in C[:3]:
                rs = reasons(b, m, pv, v, lastcap, last)
                if pick is None or (rs and not pick[3] and not rep): pick = (m, pv, v, rs)
                if pick[3]: break
            m, pv, v, rs = pick
            if not rs and len(inf) > 1 and 'pv' in inf[1] and pv[0] == inf[0]['pv'][0] and top - cp(inf[1], col) >= 60: rs = [f"alt:{b.san(inf[1]['pv'][0])}:{round(min(999, top - cp(inf[1], col)) / 100, 1)}"]
            if rs: why[len(mv)] = ';'.join(rs)
            mv.append(b.san(m)); b.push(m); n += 1; s = v; seen.add(b._transposition_key())
            if b.is_game_over(): s = 10000 if b.is_checkmate() else 0; break
            dec = dec + 1 if v >= 900 else 0
            if kind == 'w' and (dec >= 2 and v < 9000 or n >= N): break
            if kind == 'l' and n >= N: break
            i = eng().analyse(b, chess.engine.Limit(nodes=130000)); u = i['pv'][0]; lastcap = b.is_capture(u); last = u; mv.append(b.san(u)); b.push(u); seen.add(b._transposition_key())
        return [' '.join(fen.split(' ')[:4]), [s0, s, ' '.join(mv), '/'.join(f'{k}={w}' for k, w in why.items())]]
    except Exception as e:
        global E
        try: E.quit()
        except Exception: pass
        E = None; return [' '.join(fen.split(' ')[:4]), None, repr(e)]
if __name__ == '__main__':
    st = json.load(open(sys.argv[1])); out = sys.argv[2]; pr = int(sys.argv[3]) if len(sys.argv) > 3 else 6; cf = out + '.cache'; D = {}
    if os.path.exists(cf):
        for l in open(cf):
            k, v, *_ = json.loads(l)
            if v: D[k] = v
    todo = [x for x in st if ' '.join(x[0].split(' ')[:4]) not in D]; print(len(st), 'starts,', len(todo), 'to do', flush=True)
    with Pool(pr) as p, open(cf, 'a') as f:
        for j, r in enumerate(p.imap(line, todo)):
            f.write(json.dumps(r) + '\n'); f.flush()
            if r[1]: D[r[0]] = r[1]
            if j % 50 == 49: print(j + 1, flush=True)
    D.update(HAND)
    K = {' '.join(x[0].split(' ')[:4]) for x in st}
    open(out, 'w').write('/* model lines of the played exercises, generated by tools/modelos.py: {first 4 FEN fields: [eval at the start, at the end (cp, his side), moves, reasons of his moves, {es,en} hand notes by ply (i = the idea)]} */\nwindow.MODEL=' + json.dumps({k: v for k, v in D.items() if k in K}, separators=(',', ':'), ensure_ascii=False) + ';\n')
    print('done', len(D))
