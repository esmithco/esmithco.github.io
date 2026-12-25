#!/usr/bin/env python3
"""Dec 25 2026 — keeps only FAIR rows of quiere.js (window.WANT), his words: "there are positions where if he moves again they win at least a pawn".
usage: want_clean.py <quiere.js> <out.js>      (run after want.py deep)
'y' (there is a threat): a good move must really save everything: at depth 16, once the captures stop, he is not even a pawn down. The clean
     move is the one shown as the answer; a row where every good move still loses a pawn is dropped.
'n' (nothing there): if he did nothing, no move of theirs may win even a pawn (depth 14, 10 best moves + every capture that wins a pawn by exchange)."""
import sys, json, chess, chess.engine, collections, logging
from multiprocessing import Pool
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from want import see, bal, nul, sans
logging.disable(logging.CRITICAL)
E = None
def init():
    global E
    E = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); E.configure({'Threads': 1, 'Hash': 48})
def an(b, d, k=1): return E.analyse(b, chess.engine.Limit(depth=d), multipv=min(k, b.legal_moves.count()))
def end(b, pv, me, k=8):
    c = b.copy(stack=False); m0 = bal(c, me)
    for j, m in enumerate(pv):
        if j >= k and not c.is_capture(m): break
        c.push(m)
    return -99 if c.is_checkmate() and c.turn == me else bal(c, me) - m0
def one(x):
    i, r = x; b = chess.Board(r[0]); me = b.turn
    if r[3] == 'y':
        ok = []
        for g in [r[7][0]] + [s for s in r[6] if s != r[7][0]]:
            m = b.parse_san(g); c = b.copy(stack=False); c.push(m); w = 0 if not b.is_capture(m) else bal(c, me) - bal(b, me)
            if c.is_game_over(): ok.append((g, [m])); continue
            a = an(c, 16)[0]
            if w + end(c, a['pv'], me) >= 0: ok.append((g, [m] + a['pv'][:6])); break
        if not ok: return i, None, 'still loses a pawn'
        g, pv = ok[0]
        if g == r[7][0]: return i, r, 'kept'
        r = list(r); r[7] = sans(b, pv, 7); return i, r, 'other answer shown'
    n = nul(r[0]); opp = not me
    if any(n.is_capture(m) and see(n, m) >= 1 for m in n.legal_moves):
        # a pawn (or more) is there for the taking: only fine when the engine shows it is really guarded by tactics; simpler to drop it
        return i, None, 'a pawn hangs'
    for a in an(n, 14, 10):
        if end(n, a['pv'], me, 6) <= -1 and a['score'].pov(me).score(mate_score=10000) < an(b, 12)[0]['score'].pov(me).score(mate_score=10000) - 40: return i, None, 'a pawn falls'
    return i, r, 'kept'
if __name__ == '__main__':
    t = open(sys.argv[1]).read(); a, z = t.index('['), t.rindex(']') + 1; W = json.loads(t[a:z])
    with Pool(8, init) as p: R = sorted(p.imap_unordered(one, list(enumerate(W)), 2), key=lambda x: x[0])
    K = [r for _, r, _ in R if r]
    print(len(W), '->', len(K), collections.Counter((W[i][3], why) for i, _, why in R))
    print('threats left', collections.Counter(((r[13] or {}).get('c'), r[10]) for r in K if r[3] == 'y'), 'nothing', sum(1 for r in K if r[3] == 'n'), 'fake', sum(1 for r in K if r[3] == 'n' and (r[13] or {}).get('f')))
    open(sys.argv[2], 'w').write(t[:a] + json.dumps(K, separators=(',', ':'), ensure_ascii=False) + t[z:])
