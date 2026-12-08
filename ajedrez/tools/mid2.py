"""Phase 2: depth 16 multipv 3 — the 2400 move is the best and >= 60 cp better than the 2nd; answers = moves within 25 cp.
Then a short, true explanation from the board + Stockfish depth 12: what the move threatens (null move after it), what it stops
(null move before it, gone after it), and plan tags (pawn break, open file, 7th rank, outpost, behind the passed pawn, cut off the
king, active king, better piece). Row: [fen, prevFen, lastSan, answers SAN, {es,en}, best line SAN, eval, url, date]."""
import json, sys, chess, chess.engine, random
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
PN = {1: ('peón', 'pawn'), 2: ('caballo', 'knight'), 3: ('alfil', 'bishop'), 4: ('torre', 'rook'), 5: ('dama', 'queen'), 6: ('rey', 'king')}
def sc(i, b): return i['score'].pov(b.turn).score(mate_score=100000)
def mat(b, col): return sum(VAL[p.piece_type] * (1 if p.color == col else -1) for p in b.piece_map().values())
def settle(b, pv, col, n=4):
    c = b.copy(); m0 = mat(c, col); k = 0
    for m in pv:
        if k >= n and not c.is_capture(m): break
        if not c.is_legal(m): break
        c.push(m); k += 1
        if c.is_checkmate(): return 99 if c.turn != col else -99
        if k > 10: break
    return mat(c, col) - m0
def passed(b, sq, col):
    f, r = chess.square_file(sq), chess.square_rank(sq)
    for ff in (f - 1, f, f + 1):
        if not 0 <= ff < 8: continue
        for rr in range(8):
            if (col and rr > r) or (not col and rr < r):
                p = b.piece_at(chess.square(ff, rr))
                if p and p.piece_type == 1 and p.color != col: return False
    return True
def mob(b, sq, col):
    c = b.copy(); c.turn = col
    return sum(1 for m in c.pseudo_legal_moves if m.from_square == sq)
def mate_or(g, es, en): return ('mate', 'mate') if g >= 90 else (es, en)
def gain_txt(g):
    if g >= 90: return ('mate', 'mate')
    if g >= 5: return ('una torre o más', 'a rook or more')
    if g >= 3: return ('una pieza', 'a piece')
    if g >= 2: return ('material', 'material')
    return ('un peón', 'a pawn')

def explain(eng, b, m, kind):
    col = b.turn; es, en = [], []
    pc = b.piece_at(m.from_square); pes, pen = PN[pc.piece_type]
    san = b.san(m); to = chess.square_name(m.to_square)
    b1 = b.copy(); b1.push(m)
    L = chess.engine.Limit(depth=12)
    # what it stops
    stop = None
    try:
        b0 = b.copy(); b0.push(chess.Move.null())
        i0 = eng.analyse(b0, L); pv0 = i0.get('pv', [])
        g0 = -settle(b0, pv0, col)
        if pv0 and g0 >= 1:
            i1 = eng.analyse(b1, L); pv1 = i1.get('pv', [])
            g1 = -settle(b1, pv1, col) if pv1 else 0
            if g1 <= g0 - 1: stop = (b0.san(pv0[0]), g0)
    except Exception: pass
    # what it threatens
    thr = None
    if not b1.is_check():
        try:
            b2 = b1.copy(); b2.push(chess.Move.null())
            i2 = eng.analyse(b2, L); pv2 = i2.get('pv', [])
            g2 = settle(b2, pv2, col)
            if pv2 and g2 >= 1: thr = (b2.san(pv2[0]), g2)
        except Exception: pass
    if stop:
        ge, gn = gain_txt(stop[1])
        es.append(f'Frena su amenaza: si no, {"…" if col else ""}{stop[0]} y te gana {ge}.')
        en.append(f'It stops their threat: otherwise {"…" if col else ""}{stop[0]} wins {gn}.')
    if thr:
        ge, gn = gain_txt(thr[1])
        d = "" if col else "…"; es.append(f'Amenaza {d}{thr[0]}: ganarías {ge}.'); en.append(f'It threatens {d}{thr[0]}, winning {gn}.')
    # plan tags
    tags = []
    opp = not col
    oking = b.king(opp)
    if pc.piece_type == 1:
        hits = [s for s in b1.attacks(m.to_square) if b1.piece_at(s) and b1.piece_at(s).piece_type == 1 and b1.piece_at(s).color == opp]
        if passed(b, m.from_square, col) and kind == 'rk' or (passed(b, m.from_square, col) and chess.square_rank(m.to_square) in ((4, 5, 6) if col else (3, 2, 1))):
            tags.append(('Avanza tu peón pasado: cada paso acerca la coronación.', 'Push your passed pawn: every step brings it closer to queening.'))
        elif hits:
            h = chess.square_name(hits[0])
            tags.append((f'Ruptura: el peón ataca su peón de {h} y abre líneas para tus piezas.', f'A pawn break: it hits their {h} pawn and opens lines for your pieces.'))
        elif chess.square_name(m.to_square) in ('h3', 'h6', 'g3', 'g6', 'a3', 'a6') and kind == 'op':
            tags.append(('Da aire a tu rey o quita una casilla a sus piezas.', 'Air for your king, or a square taken from their pieces.'))
    if pc.piece_type == 4:
        f = chess.square_file(m.to_square)
        pawns_f = [s for s in b.pieces(1, chess.WHITE) | b.pieces(1, chess.BLACK) if chess.square_file(s) == f]
        mypawn_f = [s for s in pawns_f if b.piece_at(s).color == col]
        r7 = chess.square_rank(m.to_square) == (6 if col else 1)
        behind = False
        for s in pawns_f:
            pcol = b.piece_at(s).color
            if passed(b, s, pcol) and ((chess.square_rank(m.to_square) < chess.square_rank(s)) == (pcol == chess.WHITE)):
                lo, hi = sorted((chess.square_rank(m.to_square), chess.square_rank(s)))
                if not any(b1.piece_at(chess.square(f, rr)) for rr in range(lo + 1, hi)):
                    behind = (pcol == col, chess.square_name(s)); break
        if behind:
            if behind[0]: tags.append((f'Torre detrás de tu peón pasado de {behind[1]}: lo empuja desde atrás.', f'Rook behind your passed pawn on {behind[1]}: it pushes it from behind.'))
            else: tags.append((f'Torre detrás de su peón pasado de {behind[1]}: lo frena desde atrás y queda activa.', f'Rook behind their passed pawn on {behind[1]}: it stops it from behind and stays active.'))
        elif r7 and kind == 'rk' or (r7 and len(b.pieces(1, opp)) >= 3):
            tags.append(('La torre llega a la séptima: ataca sus peones y encierra al rey.', 'The rook reaches the 7th rank: it hits their pawns and boxes the king in.'))
        elif not pawns_f and chess.square_file(m.from_square) != f:
            tags.append((f'La torre toma la columna abierta {chess.FILE_NAMES[f]}.', f'The rook takes the open {chess.FILE_NAMES[f]}-file.'))
        elif not mypawn_f and pawns_f and chess.square_file(m.from_square) != f:
            tags.append((f'La torre va a la columna semiabierta {chess.FILE_NAMES[f]}: presiona su peón.', f'The rook goes to the half-open {chess.FILE_NAMES[f]}-file: pressure on their pawn.'))
        elif kind == 'rk' and oking is not None:
            mine_p = [s for s in b.pieces(1, col) if passed(b, s, col)]
            kf, kr = chess.square_file(oking), chess.square_rank(oking)
            for s in mine_p:
                pf = chess.square_file(s)
                if min(kf, pf) < f < max(kf, pf) or (chess.square_rank(m.to_square) != chess.square_rank(m.from_square) and False):
                    tags.append((f'Corta a su rey: la torre en la columna {chess.FILE_NAMES[f]} no lo deja llegar a tu peón.', f'It cuts their king off: the rook on the {chess.FILE_NAMES[f]}-file keeps it away from your pawn.')); break
    if pc.piece_type == 6 and (kind == 'rk' or len([p for p in b.piece_map().values() if p.piece_type in (2, 3, 4, 5)]) <= 4):
        tags.append(('Rey activo: en el final el rey es una pieza más; va hacia los peones.', 'Active king: in the endgame the king is a fighting piece; it heads for the pawns.'))
    if pc.piece_type in (2, 3):
        r = chess.square_rank(m.to_square); adv = r >= 3 if col else r <= 4
        prot = any(b1.piece_at(s) and b1.piece_at(s).piece_type == 1 and b1.piece_at(s).color == col for s in b1.attackers(col, m.to_square))
        f = chess.square_file(m.to_square)
        kick = False
        for ff in (f - 1, f + 1):
            if not 0 <= ff < 8: continue
            for s in b1.pieces(1, opp):
                if chess.square_file(s) == ff and ((chess.square_rank(s) > r) if col else (chess.square_rank(s) < r)): kick = True
        if adv and prot and not kick:
            tags.append((f'Puesto fuerte en {to}: un peón lo protege y ningún peón suyo puede echarlo.', f'A strong square on {to}: a pawn guards it and none of their pawns can chase it away.'))
    if not tags and pc.piece_type in (2, 3, 4, 5):
        a, z = mob(b, m.from_square, col), mob(b1, m.to_square, col)
        if z - a >= 3:
            tags.append((f'Tu {pes} pasa de {a} a {z} casillas: mejora tu pieza peor.', f'Your {pen} goes from {a} to {z} squares: it improves your worst piece.'))
    for t in tags[:1]: es.append(t[0]); en.append(t[1])
    return es, en

def chk(x):
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 64})
    b = chess.Board(x['fen'])
    try:
        info = eng.analyse(b, chess.engine.Limit(depth=16), multipv=3)
        top = [(i['pv'][0], sc(i, b), i['pv']) for i in info if 'pv' in i and sc(i, b) is not None]
        m = chess.Move.from_uci(x['mv'])
        if len(top) < 2 or top[0][0] != m or top[0][1] - top[1][1] < 60: eng.quit(); return None
        ans = [b.san(u) for u, s, _ in top if top[0][1] - s <= 25]
        es, en = explain(eng, b, m, x['kind'])
    except Exception:
        eng.quit(); return None
    eng.quit()
    if not es: return None
    sec = b.san(top[1][0]); gap = (top[0][1] - top[1][1]) / 100
    es.append(f'La siguiente mejor, {sec}, es {gap:.1f} peor.'.replace('.', ',', 1) if False else f'La siguiente mejor, {sec}, es {str(round(gap,1)).replace(".", ",")} peor.')
    en.append(f'The next best, {sec}, is {round(gap,1)} worse.')
    x['row'] = [x['fen'], x['prev'], x['last'], ans, {'es': ' '.join(es), 'en': ' '.join(en)}, b.variation_san(top[0][2][:6]), top[0][1], x['url'], x['date']]
    return x

if __name__ == '__main__':
    random.seed(5)
    C = json.load(open('cand.json')); random.shuffle(C)
    per = {}; pg = {}; L = []
    for x in C:
        k = x['op']; cap = 180 if k == 'rk' else 120
        if per.get(k, 0) >= cap or pg.get(x['url'], 0) >= 1: continue
        per[k] = per.get(k, 0) + 1; pg[x['url']] = 1; L.append(x)
    print(len(L), per, file=sys.stderr)
    with Pool(int(sys.argv[1]) if len(sys.argv) > 1 else 4) as p:
        R = [r for r in p.map(chk, L, chunksize=2) if r]
    json.dump(R, open('deep.json', 'w'))
    from collections import Counter
    print(Counter(x['op'] for x in R))
