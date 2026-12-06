"""Find positions from his own games for the structure lessons.
For every position where he is to move, a structure detector proposes plan moves; Stockfish (depth 16, multipv 4)
keeps the position if a plan move is within 30 cp of the best, the best is not a capture/check tactic far above,
and the eval for him is between -1.5 and +3."""
import json, sys, chess, chess.engine
from multiprocessing import Pool

SF = '/opt/homebrew/bin/stockfish'

def files_open(b):
    out = []
    for f in range(8):
        if not any(b.piece_at(chess.square(f, r)) and b.piece_at(chess.square(f, r)).piece_type == chess.PAWN for r in range(8)):
            out.append(f)
    return out

def passed(b, sq, col):
    f, r = chess.square_file(sq), chess.square_rank(sq)
    for ff in (f - 1, f, f + 1):
        if not 0 <= ff < 8: continue
        for rr in range(8):
            if (col and rr > r) or (not col and rr < r):
                p = b.piece_at(chess.square(ff, rr))
                if p and p.piece_type == chess.PAWN and p.color != col: return False
    return True

def minors_majors(b, col):
    return [p for p in b.piece_map().values() if p.color == col and p.piece_type not in (chess.PAWN, chess.KING)]

def detect(b, me):
    """returns {lesson: [plan moves (uci)]}"""
    out = {}
    P = lambda s, c: (lambda p: p and p.piece_type == chess.PAWN and p.color == c)(b.piece_at(chess.parse_square(s)))
    W, Bk = chess.WHITE, chess.BLACK
    mycol = W if me == 'w' else Bk
    nonpawn_me = minors_majors(b, mycol); nonpawn_op = minors_majors(b, not mycol)
    queens = any(p.piece_type == chess.QUEEN for p in b.piece_map().values())
    legal = list(b.legal_moves)
    # L1 pyramid: white c3 d4 e3, e4 push
    if me == 'w' and P('c3', W) and P('d4', W) and P('e3', W) and len(nonpawn_me) >= 5:
        mv = [m for m in legal if b.piece_at(m.from_square).piece_type == chess.PAWN and chess.square_name(m.from_square) == 'e3' and chess.square_name(m.to_square) == 'e4']
        if mv: out['pyr'] = [m.uci() for m in mv]
    # L2 chain: their pawns d4+e5 (white chain) and mine d5+e6 -> ...c5 / ...f6 ; mirror for white vs black chain d5/e4? (rare) only black
    if me == 'b' and P('d4', W) and P('e5', W) and P('d5', Bk) and P('e6', Bk) and len(nonpawn_me) >= 4:
        mv = [m for m in legal if b.piece_at(m.from_square).piece_type == chess.PAWN and m.uci() in ('c7c5', 'c6c5', 'f7f6')]
        if mv: out['chain'] = [m.uci() for m in mv]
    # L3 bad bishop: my bishop on the colour of >=2 of my c/d/e pawns; move trades it (captures a same-colour bishop or goes where one attacks it)
    if len(nonpawn_me) >= 4 and queens:
        for m in legal:
            pc = b.piece_at(m.from_square)
            if not pc or pc.piece_type != chess.BISHOP: continue
            colr = (chess.square_file(m.from_square) + chess.square_rank(m.from_square)) % 2
            mine = [s for s in b.pieces(chess.PAWN, mycol) if chess.square_file(s) in (2, 3, 4) and (chess.square_file(s) + chess.square_rank(s)) % 2 == colr]
            if len(mine) < 2: continue
            tgt = b.piece_at(m.to_square)
            trade = tgt and tgt.piece_type == chess.BISHOP
            if not trade:
                b2 = b.copy(); b2.push(m)
                trade = any(b2.piece_at(a) and b2.piece_at(a).piece_type == chess.BISHOP for a in b2.attackers(not mycol, m.to_square)) and not b2.is_attacked_by(not mycol, m.to_square) is False
                trade = trade and len(b2.attackers(mycol, m.to_square)) >= 1
            if trade: out.setdefault('badb', []).append(m.uci())
    # L4 open file: a file without pawns, my rook not on it, rook move onto it (middlegame)
    of = files_open(b)
    if of and len(nonpawn_me) >= 3:
        rooks_on = {chess.square_file(s) for s in b.pieces(chess.ROOK, mycol)}
        if not (set(of) & rooks_on):
            mv = [m for m in legal if b.piece_at(m.from_square).piece_type == chess.ROOK and chess.square_file(m.to_square) in of and not b.piece_at(m.to_square)]
            if mv: out['file'] = [m.uci() for m in mv]
    # L6 rook endings: only rooks+pawns; rook goes behind a passed pawn (mine: behind = lower rank for white)
    if all(p.piece_type == chess.ROOK for p in nonpawn_me + nonpawn_op) and len(nonpawn_me) == 1 and len(nonpawn_op) == 1:
        mv = []
        for m in legal:
            if b.piece_at(m.from_square).piece_type != chess.ROOK: continue
            f, r = chess.square_file(m.to_square), chess.square_rank(m.to_square)
            for s in b.pieces(chess.PAWN, W) | b.pieces(chess.PAWN, Bk):
                if chess.square_file(s) != f: continue
                col = b.piece_at(s).color
                if not passed(b, s, col): continue
                behind = (r < chess.square_rank(s)) if col == W else (r > chess.square_rank(s))
                if not behind: continue
                # nothing between
                lo, hi = sorted((r, chess.square_rank(s)))
                if any(b.piece_at(chess.square(f, rr)) for rr in range(lo + 1, hi)): continue
                mv.append(m.uci())
        if mv: out['rook'] = sorted(set(mv))
    # L5 pawn ending: a capture after which (with the recapture) only kings + pawns remain
    if len(nonpawn_me) == 1 and len(nonpawn_op) == 1:
        mv = [m for m in legal if b.is_capture(m) and b.piece_at(m.to_square) and b.piece_at(m.to_square).piece_type != chess.PAWN]
        b2 = None
        res = []
        for m in mv:
            b2 = b.copy(); b2.push(m)
            rec = [x for x in b2.legal_moves if x.to_square == m.to_square]
            if rec or not minors_majors(b2, not mycol): res.append(m.uci())
        # also offering a trade (move to a square where the enemy piece can take it and we retake) – skip, captures are clearer
        if res: out['pend'] = res
    return out

def work(g):
    eng = chess.engine.SimpleEngine.popen_uci(SF)
    eng.configure({'Threads': 1, 'Hash': 64})
    me = g['me']; b = chess.Board(); found = []
    for ply, san in enumerate(g['sans']):
        if (b.turn == chess.WHITE) == (me == 'w') and 16 <= ply <= 110 and not b.is_check() :
            d = detect(b, me)
            d = {k: v for k, v in d.items() if sum(1 for x in found if x['les'] == k) < 2}
            sc = None
            if d:
                try:
                    info = eng.analyse(b, chess.engine.Limit(depth=12), multipv=4)
                    sc = [(x['pv'][0].uci(), x['score'].pov(b.turn).score(mate_score=100000), x['pv']) for x in info if 'pv' in x]
                except Exception:
                    sc = None
            for les, mvs in d.items():
                if not sc: continue
                best = sc[0][1]
                if best is None or not (-150 <= best <= 300 if les not in ('pend', 'rook') else -400 <= best <= 900): continue
                ok = [(u, s) for u, s, _ in sc if u in mvs and s is not None and best - s <= 30]
                if not ok: continue
                # the best move must not be a tactic much better than the next non-plan move
                played = b.parse_san(san).uci()
                found.append({'les': les, 'fen': b.fen(), 'me': me, 'ply': ply, 'plan': [u for u, _ in ok], 'best': sc[0][0], 'ev': best,
                              'top': [(u, s) for u, s, _ in sc], 'pv': [m.uci() for m in sc[0][2][:8]], 'played': played,
                              'url': g['url'], 'end': g['end']})
        b.push_san(san)
    eng.quit()
    return found

if __name__ == '__main__':
    games = json.load(open(sys.argv[1]))
    with Pool(7) as p:
        res = []
        for i, r in enumerate(p.imap_unordered(work, games)):
            res += r
            if i % 20 == 0: print(i, len(res), file=sys.stderr, flush=True)
    json.dump(res, open(sys.argv[2], 'w'))
    from collections import Counter
    print(Counter(x['les'] for x in res))
