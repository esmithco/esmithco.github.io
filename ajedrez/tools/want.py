#!/usr/bin/env python3
"""Dec 24 2026 — quiere.js (window.WANT): "¿Qué quiere él?" from his own games.
Finding: in 138 of his 161 decisive mistakes (Oct-Dec 2026) the punishing move was already possible BEFORE his move; in 121 passing would
already lose >= 1.5 pawns. The missing question comes before his own move: what does he want to do now?
usage: want.py <eng.json> <out.js>   (eng.json: one pass over his rapid games, see decisive.py)
Every position with him to move (ply 14-90, not in check, their last move not a capture, eval -1.5..+6): null move -> does the opponent win
2+ points of material (settled) or mate in <= 3?  'y' = a real threat, 'n' = nothing serious although they have captures/checks.
Row: [fen, prevFen, lastSan, 'y'|'n', [threat SANs], threat line, [his good moves], best line, missed 0/1, his move, level, date, 'mate'|'mat'|'']
level 1 = the threat is a plain capture or mate in 1, 2 = the first move only prepares it (fork, check, mate in 2), 3 = later / mate in 3."""
import sys, json, chess, chess.engine, datetime as D, random, warnings, logging
from multiprocessing import Pool
logging.disable(logging.CRITICAL)
V = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
E = None
def bal(b, me): return sum((1 if p.color == me else -1) * V[p.piece_type] for p in b.piece_map().values())
def init():
    global E
    E = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); E.configure({'Threads': 1, 'Hash': 64})
def nul(fen):
    p = fen.split(' '); p[1] = 'b' if p[1] == 'w' else 'w'; p[3] = '-'; return chess.Board(' '.join(p))
def sc(i, c): return i['score'].pov(c).score(mate_score=10000)
def settle(b, pv, me):
    """material change for `me` along pv, stopped once captures are over (>= 1 ply); returns list of balances after each ply"""
    m0 = bal(b, me); c = b.copy(); o = []; caps = []
    for mv in pv[:9]:
        caps.append(c.is_capture(mv)); c.push(mv); o.append(bal(c, me) - m0)
    return o, caps
def quick(c):
    fen, prev, last, his, a0, a1, date = c
    b = chess.Board(fen); me = b.turn; n = nul(fen)
    if not n.is_valid(): return None
    i = E.analyse(n, chess.engine.Limit(depth=10)); return c, a0 - sc(i, me)
def deep(c):
    (fen, prev, last, his, a0, a1, date), want = c
    b = chess.Board(fen); me = b.turn; opp = not me; n = nul(fen)
    L = E.analyse(n, chess.engine.Limit(depth=16), multipv=min(4, n.legal_moves.count())); s_null = sc(L[0], me)
    G = E.analyse(b, chess.engine.Limit(depth=16), multipv=min(6, b.legal_moves.count())); s0 = sc(G[0], me)
    if s0 < -150 or s0 > 700: return None
    good = [b.san(i['pv'][0]) for i in G if s0 - sc(i, me) <= 60]
    pv = L[0]['pv']; c2 = nul(fen); line = []
    for mv in pv[:7]: line.append(c2.san(mv)); c2.push(mv)
    mate = L[0]['score'].pov(opp).mate(); o, caps = settle(n, pv, me)
    gl = []; c3 = chess.Board(fen)
    for mv in G[0]['pv'][:7]: gl.append(c3.san(mv)); c3.push(mv)
    if want == 'y':
        if s0 - s_null < 180: return None
        if mate and 0 < mate <= 3: lv, kind = mate, 'mate'
        else:
            kind = 'mat'; lv = None
            for k, l in ((0, 1), (2, 2), (4, 3)):
                if len(o) > k and all(x <= -2 for x in o[k:]): lv = l; break
            if lv is None: return None
        thr = [n.san(i['pv'][0]) for i in L if sc(i, opp) >= sc(L[0], opp) - 80 and s0 + sc(i, opp) >= 150]
        if len(thr) > 3: return None
        hb = chess.Board(fen); hm = hb.parse_san(his); hb.push(hm); missed = 1 if a0 - a1 >= 150 else 0
        return [fen, prev, last, 'y', thr, line, good, gl, missed, his, lv, date, kind]
    if s0 - s_null > 40 or mate: return None
    if any(x <= -1 for x in o): return None
    # looks like something: they have a capture or a check available
    if not any(n.is_capture(m) or n.gives_check(m) for m in n.legal_moves): return None
    if s0 < -100 or s0 > 400: return None
    return [fen, prev, last, 'n', [], line, good, gl, 0, his, 0, date, '']
if __name__ == '__main__':
    R = json.load(open(sys.argv[1])); C = []
    for r in R:
        me = 0 if r['me'] == 'w' else 1; b = chess.Board(); fens = [b.fen()]; cap = []
        for s in r['sans']: m = b.parse_san(s); cap.append(b.is_capture(m)); b.push(m); fens.append(b.fen())
        for i in range(14, min(90, len(r['sans']))):
            if i % 2 != me or cap[i - 1]: continue
            a0, a1 = r['ev'][i], r['ev'][i + 1]
            if a0 is None or a1 is None or a0 < -150 or a0 > 700: continue
            bb = chess.Board(fens[i])
            if bb.is_check() or bb.legal_moves.count() < 5: continue
            C.append((fens[i], fens[i - 1], r['sans'][i - 1], r['sans'][i], a0, a1, D.datetime.fromtimestamp(r['end']).strftime('%Y-%m-%d')))
    print('positions', len(C), flush=True); random.seed(7)
    with Pool(8, init) as p:
        Q = [x for x in p.imap_unordered(quick, C, 16) if x]
        Y = [(c, 'y') for c, g in Q if g >= 160]; N = [(c, 'n') for c, g in Q if g <= 40]; random.shuffle(N); N = N[:900]
        print('threat candidates', len(Y), flush=True)
        o = [x for x in p.imap_unordered(deep, Y + N, 4) if x]
    y = sorted([x for x in o if x[3] == 'y'], key=lambda x: (-x[8], x[11]), reverse=False)
    miss = sorted([x for x in y if x[8]], key=lambda x: x[11], reverse=True); ok = sorted([x for x in y if not x[8]], key=lambda x: x[11], reverse=True)
    n = sorted([x for x in o if x[3] == 'n'], key=lambda x: x[11], reverse=True)[:350]
    print('y missed', len(miss), 'y seen', len(ok), 'n', len(n), 'levels', [[sum(x[10] == l for x in q) for l in (1, 2, 3)] for q in (miss, ok)])
    rows = miss + ok[:350] + n
    open(sys.argv[2], 'w').write('/* Generated Dec 24 2026 by tools/want.py from his rapid games (Stockfish depth 16). Row: [fen, prevFen, lastSan, y|n, threats, threat line, his good moves, best line, missed in the game, his move, level, date, mate|mat]. */\nwindow.WANT=' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')
