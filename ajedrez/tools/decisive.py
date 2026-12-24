#!/usr/bin/env python3
"""Dec 24 2026 — his recent decisive mistakes -> THREATS rows for amenazas.js (¿Qué te responde?).
usage: decisive.py <eng.json> <out.json>
eng.json = one engine pass over his rapid games: [{me, sans, ev (his cp, ply 0..n), ck (clock after each ply), end, url, res}].
Kept: his move in a playable position (>= -1.5, not a won game that stays won) that drops >= 2 pawns to <= -1.2 (or throws +3 to <= 0),
at least 20 s on his clock, and at depth 18 the opponent's best line leaves him 2+ points down (or mated) vs before his move and stays so.
Row: [fen after, his move, fen before, [[reply, eval for them]...], line, eval before, after, date, level, null, fen before their last move]
level = 1 reply wins it at once, 2 = from ply 3, 3 = from ply 5-6; mates by length."""
import sys, json, chess, chess.engine, datetime as D
from multiprocessing import Pool
V = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
def bal(b, me): return sum((1 if p.color == me else -1) * V[p.piece_type] for p in b.piece_map().values())
E = None
def init():
    global E
    E = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); E.configure({'Threads': 1, 'Hash': 64})
def job(c):
    before, san, prev, date, a0 = c
    b = chess.Board(before); me = b.turn; m0 = bal(b, me)
    info0 = E.analyse(b, chess.engine.Limit(depth=18)); s0 = info0['score'].pov(me).score(mate_score=10000)
    if s0 < -150: return None
    b.push_san(san); after = b.fen()
    if b.is_check() or b.legal_moves.count() < 3: return None
    L = E.analyse(b, chess.engine.Limit(depth=18), multipv=min(4, b.legal_moves.count()))
    sc = lambda i: i['score'].pov(not me).score(mate_score=10000)
    s1 = -sc(L[0])
    if s0 - s1 < 180 or s1 > -100: return None
    pv = L[0]['pv'][:8]; c2 = chess.Board(after); mats = []; sans = []
    mate = L[0]['score'].pov(not me).mate()
    for mv in pv:
        sans.append(c2.san(mv)); cap = c2.is_capture(mv); c2.push(mv); mats.append(bal(c2, me) - m0)
    if mate and 0 < mate <= 3: lv = mate
    else:
        lv = None
        for k, l in ((0, 1), (2, 2), (4, 3)):
            if len(mats) > k and all(x <= -2 for x in mats[k:]): lv = l; break
        if lv is None: return None
    rep = [[b.san(i['pv'][0]), min(sc(i), 10000)] for i in L]
    return [after, san, before, rep, sans[:6], s0, s1, date, lv, None, prev]
if __name__ == '__main__':
    R = json.load(open(sys.argv[1])); C = []
    for r in R:
        me = 0 if r['me'] == 'w' else 1; b = chess.Board(); prev = None; last = None
        for i, s in enumerate(r['sans']):
            if i % 2 == me and i >= 8:
                a0, a1 = r['ev'][i], r['ev'][i + 1]; ck = r['ck'][i]
                if a0 is not None and a1 is not None and a0 >= -150 and a0 - a1 >= 200 and (a1 <= -120 or (a0 >= 300 and a1 <= 0)) and (ck is None or ck >= 20):
                    C.append((b.fen(), s, prev, D.datetime.fromtimestamp(r['end']).strftime('%Y-%m-%d'), a0))
            prev = b.fen(); b.push_san(s)
    print('candidates', len(C), flush=True)
    with Pool(7, init) as p: o = [x for x in p.imap_unordered(job, C, 4) if x]
    o.sort(key=lambda x: x[7], reverse=True)
    json.dump(o, open(sys.argv[2], 'w'), ensure_ascii=False); print('kept', len(o), [sum(x[8] == l for x in o) for l in (1, 2, 3)])
