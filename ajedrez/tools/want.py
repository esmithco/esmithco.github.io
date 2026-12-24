#!/usr/bin/env python3
"""Dec 24 2026 — quiere.js (window.WANT): "¿Qué quiere él?" from his own games. Second version, same day: his words "they are very easy —
every move attacks something, so all he wants is to take the piece he is attacking". Measured: 386 of 576 threats were exactly that
(the piece that just moved takes what it attacks). Now the bank is the HIDDEN ones, and what LOOKS like a threat but is not.
usage: want.py quick <eng.json> <cand.json>      null move at depth 10 on every position with him to move
       want.py deep <cand.json> <out.js> [n]     a depth-13 filter, then depth 15 on the ones where something falls
class of a threat: direct (the piece that just moved wins what it attacks) · plain (another piece wins something) · looks-defended (he takes
something you guard, and the point comes after) · check · quiet (fork, trap, mate coming).
Row: [fen, prevFen, lastSan, 'y'|'n', [threat SANs], threat line, [his good moves], best line, missed 0/1, his move, level, date,
      'mate'|'mat'|'', x]   x (y) = {c: class, d: demo line (threat, the natural reply, what follows), i: [follow-up moves = the idea behind],
      a: [other moves of theirs that also hurt]};  x (n) = {f: a capture that looks like the threat}
level 1 = wins at once / mate in 1, 2 = the first move prepares it, 3 = later."""
import sys, json, chess, chess.engine, datetime as D, random, logging, collections
from multiprocessing import Pool
logging.disable(logging.CRITICAL)
V = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 100}; W = dict(V); W[6] = 0
E = None
def init():
    global E
    E = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); E.configure({'Threads': 1, 'Hash': 64})
def bal(b, me): return sum((1 if p.color == me else -1) * W[p.piece_type] for p in b.piece_map().values())
def nul(fen):
    p = fen.split(' '); p[1] = 'b' if p[1] == 'w' else 'w'; p[3] = '-'; return chess.Board(' '.join(p))
def sc(i, c): return i['score'].pov(c).score(mate_score=10000)
def an(b, d, k=1):
    r = E.analyse(b, chess.engine.Limit(depth=d), multipv=min(k, b.legal_moves.count())); return r
def see(b, m):
    if b.is_en_passant(m): return 1
    g = V[b.piece_type_at(m.to_square)] if b.piece_at(m.to_square) else 0
    c = b.copy(stack=False); c.push(m); L = [x for x in c.legal_moves if x.to_square == m.to_square]
    if not L: return g
    return g - max(0, see(c, min(L, key=lambda x: V[c.piece_type_at(x.from_square)])))
def cls(n, t, lm):
    if n.is_capture(t):
        if see(n, t) > 0: return 'direct' if t.from_square == lm.to_square else 'plain'
        return 'looks-defended'
    return 'check' if n.gives_check(t) else 'quiet'
def fake(n, lm):
    """the piece that just moved attacks a piece of his (3+), but taking it does not win anything"""
    L = [m for m in n.legal_moves if m.from_square == lm.to_square and n.is_capture(m) and not n.is_en_passant(m)]
    big = [m for m in L if W[n.piece_type_at(m.to_square)] >= 3]
    if any(see(n, m) > 0 for m in L): return None
    return n.san(max(big, key=lambda m: V[n.piece_type_at(m.to_square)])) if big else None
def sans(b, pv, k):
    c = b.copy(stack=False); o = []
    for m in pv[:k]: o.append(c.san(m)); c.push(m)
    return o
def quick(c):
    fen, prev, last, his, a0, a1, date = c; me = chess.Board(fen).turn; n = nul(fen)
    if not n.is_valid(): return None
    lm = chess.Board(prev).parse_san(last); i = an(n, 10)[0]
    return c + [a0 - sc(i, me), cls(n, i['pv'][0], lm), fake(n, lm)]
def settled(b, pv, me):
    """balance for him at the end of pv, cut where the captures stop once something was lost"""
    c = b.copy(stack=False); m0 = bal(c, me); k = 0
    for j, m in enumerate(pv):
        cap = c.is_capture(m); c.push(m); k = j + 1
        if c.is_checkmate(): return -99 if c.turn == me else 99, k
        if bal(c, me) - m0 <= -2 and (j + 1 >= len(pv) or not c.is_capture(pv[j + 1])): break
    return bal(c, me) - m0, k
def deep(c):
    fen, prev, last, his, a0, a1, date, gain, kl, fk, want = c
    b = chess.Board(fen); me = b.turn; opp = not me; n = nul(fen); lm = chess.Board(prev).parse_san(last)
    # cheap look first: most candidates are positional, nothing really falls
    if want == 'y':
        q0 = an(n, 13)[0]
        if not (q0['score'].pov(opp).mate() or 0) > 0 and settled(n, q0['pv'][:9], me)[0] > -2: return None
    L = an(n, 15, 6); s_null = sc(L[0], me); G = an(b, 15, 5); s0 = sc(G[0], me)
    if s0 < -150 or s0 > 700: return None
    good = [b.san(i['pv'][0]) for i in G if s0 - sc(i, me) <= 60]; gl = sans(b, G[0]['pv'], 7); pv = L[0]['pv']; line = sans(n, pv, 7)
    mate = L[0]['score'].pov(opp).mate()
    if want == 'n':
        if s0 - s_null > 40 or mate or s0 < -100 or s0 > 400: return None
        if settled(n, pv[:9], me)[0] <= -1: return None
        if not any(n.is_capture(m) or n.gives_check(m) for m in n.legal_moves): return None
        return [fen, prev, last, 'n', [], line, good, gl, 0, his, 0, date, '', {'f': fk} if fk else {}]
    if s0 - s_null < 180: return None
    T = pv[0]; k = cls(n, T, lm)
    thr = [n.san(i['pv'][0]) for i in L if sc(i, opp) >= sc(L[0], opp) - 80 and s0 + sc(i, opp) >= 150]
    if len(thr) > 4: return None
    also = [n.san(i['pv'][0]) for i in L if s0 + sc(i, opp) >= 150 and n.san(i['pv'][0]) not in thr]
    # the demo: the threat, the natural reply (taking back; else the engine's) and what follows
    a = n.copy(stack=False); a.push(T); demo, idea = None, []
    if not a.is_checkmate():
        rec = sorted([m for m in a.legal_moves if m.to_square == T.to_square and a.is_capture(m)], key=lambda m: V[a.piece_type_at(m.from_square)]) if n.is_capture(T) else []
        for R in rec[:3] + ([pv[1]] if len(pv) > 1 else []):
            x = a.copy(stack=False); x.push(R)
            if x.is_game_over(): continue
            i = an(x, 13)[0]; F = [T, R] + i['pv'][:6]; v, q = settled(n, F, me)
            if v <= -2:
                idea.append(x.san(i['pv'][0]))
                if demo is None and q <= 7: demo = sans(n, F, q)
    else: demo = [n.san(T)]
    if demo is None:
        v, q = settled(n, pv[:9], me)
        if v > -2: return None
        demo = sans(n, pv, q)
    d1 = settled(n, [T], me)[0]
    lv = 1 if a.is_checkmate() or k in ('direct', 'plain') else 2 if len(demo) <= 3 or (mate and mate <= 2) else 3
    missed = 1 if a0 - a1 >= 150 else 0
    return [fen, prev, last, 'y', thr, line, good, gl, missed, his, lv, date, 'mate' if demo[-1].endswith('#') else 'mat',
            {'c': k, 'd': demo, 'i': sorted(set(idea) - set(thr) - set(also)), 'a': also}]
if __name__ == '__main__':
    if sys.argv[1] == 'quick':
        C = []
        for r in json.load(open(sys.argv[2])):
            me = 0 if r['me'] == 'w' else 1; b = chess.Board(); fens = [b.fen()]; cap = []
            for s in r['sans']: m = b.parse_san(s); cap.append(b.is_capture(m)); b.push(m); fens.append(b.fen())
            for i in range(12, min(100, len(r['sans']))):
                if i % 2 != me or cap[i - 1]: continue
                a0, a1 = r['ev'][i], r['ev'][i + 1]
                if a0 is None or a1 is None or a0 < -150 or a0 > 700: continue
                bb = chess.Board(fens[i])
                if bb.is_check() or bb.legal_moves.count() < 5: continue
                C.append([fens[i], fens[i - 1], r['sans'][i - 1], r['sans'][i], a0, a1, D.datetime.fromtimestamp(r['end']).strftime('%Y-%m-%d')])
        with Pool(7, init) as p: Q = [x for x in p.imap_unordered(quick, C, 16) if x]
        json.dump(Q, open(sys.argv[3], 'w'))
        print(len(C), 'positions', collections.Counter((q[8]) for q in Q if q[7] >= 160), 'fakes', sum(1 for q in Q if q[7] <= 40 and q[9]))
    else:
        Q = json.load(open(sys.argv[2])); random.seed(7); random.shuffle(Q)
        hid = [q + ['y'] for q in Q if q[7] >= 160 and q[8] not in ('direct', 'plain')]
        pl = [q + ['y'] for q in Q if q[7] >= 160 and q[8] == 'plain' and q[4] - q[5] >= 150][:90]
        dr = [q + ['y'] for q in Q if q[7] >= 160 and q[8] == 'direct' and q[4] - q[5] >= 150][:60]
        fk = [q + ['n'] for q in Q if q[7] <= 40 and q[9]][:420]; no = [q + ['n'] for q in Q if q[7] <= 40 and not q[9]][:160]
        L = hid + pl + dr + fk + no; random.shuffle(L); print('to check', len(hid), len(pl), len(dr), len(fk), len(no), flush=True)
        o = []
        with Pool(7, init) as p:
            for j, x in enumerate(p.imap_unordered(deep, L, 2)):
                if x: o.append(x)
                if j % 100 == 99: print(j + 1, len(o), flush=True)
        key = lambda x: (x[8], x[11])
        y = sorted([x for x in o if x[3] == 'y'], key=key, reverse=True); n = sorted([x for x in o if x[3] == 'n'], key=lambda x: (1 if x[13] else 0, x[11]), reverse=True)
        n = [x for x in n if x[13]][:260] + [x for x in n if not x[13]][:100]
        print('threats', collections.Counter((x[13]['c'], 'missed' if x[8] else 'seen') for x in y), 'levels', collections.Counter(x[10] for x in y), 'calm', len(n), 'fake', sum(1 for x in n if x[13]))
        open(sys.argv[3], 'w').write('/* Generated by tools/want.py from his rapid games (Stockfish depth 15). Row: see that file. */\nwindow.WANT=' + json.dumps(y + n, separators=(',', ':'), ensure_ascii=False) + ';\n')
