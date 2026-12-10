"""Phase 3 (depth 17): recheck the trade T and the best non-trade move; lines in SAN; material after each line settles."""
import json, sys, chess, chess.engine
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'; D = 17
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
def mat(b, col): return sum(VAL[p.piece_type] * (1 if p.color == col else -1) for p in b.piece_map().values())
def sc(i, b): return i['score'].pov(b.turn).score(mate_score=100000)
def settle(b, pv, col, n=6):
    c = b.copy(); m0 = mat(c, col); k = 0
    for m in pv:
        if k >= n and not c.is_capture(m): break
        c.push(m); k += 1
        if k > 12: break
    return mat(c, col) - m0
eng = None
def init():
    global eng; eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 128})
def run(x):
    try:
        b = chess.Board(x['fen']); col = b.turn; tset = {u for u, _ in x['tr']}
        non = [m for m in b.legal_moves if m.uci() not in tset]
        a = eng.analyse(b, chess.engine.Limit(depth=D), root_moves=non); eA = sc(a, b)
        best = max(x['res'], key=lambda r: abs(r['eT'] - x['eA']))
        i = eng.analyse(b, chess.engine.Limit(depth=D), root_moves=[chess.Move.from_uci(best['t'])]); eT = sc(i, b)
        if eA is None or eT is None: return None
        x.update({'eA': eA, 'eT': eT, 't': best['t'], 'type': best['type'],
                  'pvA': b.variation_san(a['pv'][:8]), 'pvT': b.variation_san(i['pv'][:8]),
                  'lA': [m.uci() for m in a['pv'][:8]], 'lT': [m.uci() for m in i['pv'][:8]],
                  'mA': settle(b, a['pv'], col), 'mT': settle(b, i['pv'], col)})
        return x
    except Exception:
        return None
if __name__ == '__main__':
    C = json.load(open(sys.argv[1]))
    with Pool(8, initializer=init) as p:
        out = [r for r in p.imap_unordered(run, C, chunksize=4) if r]
    print(len(C), '->', len(out)); json.dump(out, open(sys.argv[2], 'w'))
