# Builds ../sistema.js (window.SYS): "Tu sistema" — play the opening by its SYSTEM (one setup, any order) and spot the EXCEPTIONS.
# Dec 18 ("I know the London structure, not the move orders; they fianchetto or play a5-b5 and I get lost").
# Stockfish: after 1.d4 d5 2.Bf4 Nf6, e3 +0.15 and Nf3 +0.12 — the order of system moves rarely matters; a few opponent moves do.
# Positions come from his own rapid games (Chess.com monthly archives saved as *.json in the working dir), plies 3-20, right after the
# opponent's move, his side to move. Depth 14 multipv 6:
#   'n' (normal)    : a system move is within 30 cp of the best → any system move within 40 cp counts (order is free)
#   'x' (exception) : every system move is ≥ 80 cp worse than the best → the answers are the moves within 30 cp of the best
# Skipped: |eval| > 3, positions in check, the best move a plain recapture, and exceptions that need a capture of a free piece only.
# Usage: python3 sistema.py <out sistema.js>   (run where the archives are)
import glob, io, json, sys, chess, chess.pgn, chess.engine
from multiprocessing import Pool

ME = 'esmithco'
SYSM = {   # system moves as from+to squares (his side)
 'london': ['d2d4', 'c1f4', 'e2e3', 'g1f3', 'c2c3', 'b1d2', 'f1d3', 'e1g1', 'h2h3', 'f1e2'],
 'caro':   ['c7c6', 'd7d5', 'c8f5', 'c8g4', 'e7e6', 'b8d7', 'g8f6', 'g8e7', 'f8d6', 'f8e7', 'e8g8', 'h7h6'],
 'slav':   ['d7d5', 'c7c6', 'g8f6', 'c8f5', 'c8g4', 'e7e6', 'b8d7', 'f8d6', 'f8e7', 'e8g8', 'h7h6'],
}

def which(sans, white):
    if white: return 'london' if sans[:1] == ['d4'] else None
    if sans[:1] == ['e4']: return 'caro' if len(sans) > 1 and sans[1] == 'c6' else None
    if sans[:1] in (['d4'], ['Nf3'], ['c4']): return 'slav' if any(x in sans[1:4] for x in ('d5', 'c6')) else None
    return None

def collect():
    pos = {}
    for f in sorted(glob.glob('*.json')):
        try: G = json.load(open(f)).get('games', [])
        except Exception: continue
        for x in G:
            if x.get('time_class') != 'rapid' or 'pgn' not in x: continue
            white = x['white']['username'].lower() == ME
            g = chess.pgn.read_game(io.StringIO(x['pgn']))
            b = g.board(); sans = []; moves = list(g.mainline_moves())
            for m in moves[:22]: sans.append(b.san(m)); b.push(m)
            op = which(sans, white)
            if not op: continue
            if op == 'london' and 'Bf4' not in sans[:8:2]: continue
            b = g.board()
            for i, m in enumerate(moves[:22]):
                his = b.turn == (chess.WHITE if white else chess.BLACK)
                if his and i >= 2:
                    key = b.board_fen() + (' w' if b.turn else ' b')
                    prev = moves[i - 1]
                    if key not in pos:
                        bb = b.copy(); bb.pop()
                        pos[key] = {'op': op, 'fen': b.fen(), 'prev': bb.fen(), 'last': bb.san(prev), 'his': b.san(m), 'n': 0, 'url': x['url'], 'ply': i}
                    pos[key]['n'] += 1
                b.push(m)
    return list(pos.values())

def work(p):
    b = chess.Board(p['fen'])
    if b.is_check(): return None
    eng = chess.engine.SimpleEngine.popen_uci('stockfish'); eng.configure({'Threads': 1, 'Hash': 32})
    me = b.turn
    info = eng.analyse(b, chess.engine.Limit(depth=13), multipv=6)
    sc = {x['pv'][0]: x['score'].pov(me).score(mate_score=10000) for x in info}
    best_m = info[0]['pv'][0]; best = sc[best_m]
    if abs(best) > 300: eng.quit(); return None
    sysm = [m for m in b.legal_moves if m.uci() in SYSM[p['op']]]
    for m in sysm:
        if m not in sc:
            bb = b.copy(); bb.push(m)
            sc[m] = -eng.analyse(bb, chess.engine.Limit(depth=13))['score'].pov(not me).score(mate_score=10000)
    eng.quit()
    bs = max([sc[m] for m in sysm], default=-99999)
    last = chess.Board(p['prev']).parse_san(p['last'])
    if b.is_capture(best_m) and best_m.to_square == last.to_square: return None   # plain recapture
    if sysm and best - bs <= 30:
        ok = [b.san(m) for m in sysm if best - sc[m] <= 40]
        alt = [b.san(m) for m in sc if m not in sysm and best - sc[m] <= 25]
        kind = 'n'
    elif not sysm or best - bs >= 80:
        ok = [b.san(m) for m in sc if best - sc[m] <= 30]
        alt = []
        kind = 'x'
    else: return None
    bad = None; lines = None
    if kind == 'x':
        eng = chess.engine.SimpleEngine.popen_uci('stockfish'); eng.configure({'Threads': 1, 'Hash': 64})
        d = eng.analyse(b, chess.engine.Limit(depth=18), multipv=4)
        bst = d[0]['score'].pov(me).score(mate_score=10000)
        ok = [b.san(x['pv'][0]) for x in d if bst - x['score'].pov(me).score(mate_score=10000) <= 30]
        bl = b.variation_san(d[0]['pv'][:6]).split()
        if sysm:
            wm = max(sysm, key=lambda m: sc[m]); bb = b.copy(); bb.push(wm)
            r = eng.analyse(bb, chess.engine.Limit(depth=18)); sv = -r['score'].pov(not me).score(mate_score=10000)
            if bst - sv < 80 or b.san(wm) in ok: eng.quit(); return None
            bad = [b.san(wm), round((bst - sv) / 100, 1)]
            lines = [bl, [b.san(wm)] + bb.variation_san(r['pv'][:5]).split()]
        else:
            lines = [bl, None]
        eng.quit()
    return dict(p, k=kind, ok=ok, alt=alt, ev=best, bad=bad, best=b.san(best_m), lines=lines)

if __name__ == '__main__':
    P = collect()
    print('positions', len(P), file=sys.stderr)
    with Pool(6) as pool: R = [r for r in pool.map(work, P, chunksize=8) if r]
    out = {}
    for op in SYSM:
        A = [r for r in R if r['op'] == op]
        X = sorted([r for r in A if r['k'] == 'x'], key=lambda r: (not (r['bad'] and r['his'] == r['bad'][0]), -r['n'], r['ply']))[:120]
        N = sorted([r for r in A if r['k'] == 'n'], key=lambda r: (-r['n'], r['ply']))[:120]
        out[op] = [[r['fen'], r['prev'], r['last'], r['k'], r['ok'], r['alt'], r['his'], r['bad'], r['url'].split('/')[-1], r['n'], r.get('lines')] for r in X + N]
        print(op, 'x', len(X), 'n', len(N), file=sys.stderr)
    js = '/* Generated by tools/sistema.py from his rapid games + Stockfish depth 14. Rows: [fen, prevFen, lastSan, kind n|x, accepted SANs, also-good SANs, his game move, [system move that fails, pawns lost] | null, game id, times reached, [best line, failing system line] | null]. */\nwindow.SYS=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(sys.argv[1], 'w').write(js)
