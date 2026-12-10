"""Phase 2 (depth 11): for each candidate trade T, eval(T) vs eval(best move that is not an equal trade). Keep |gap| >= 60 cp."""
import json, sys, random, chess, chess.engine
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'; D = int(sys.argv[3]) if len(sys.argv) > 3 else 11
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
def sc(i, b): return i['score'].pov(b.turn).score(mate_score=100000)
eng = None
def init():
    global eng; eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 64})
def run(x):
    try:
        b = chess.Board(x['fen']); tset = {u for u, _ in x['tr']}
        non = [m for m in b.legal_moves if m.uci() not in tset]
        if len(non) < 4: return None
        a = eng.analyse(b, chess.engine.Limit(depth=D), root_moves=non); eA = sc(a, b)
        res = []
        for u, t in x['tr']:
            i = eng.analyse(b, chess.engine.Limit(depth=D), root_moves=[chess.Move.from_uci(u)]); eT = sc(i, b)
            if eA is None or eT is None: continue
            res.append({'t': u, 'type': t, 'eT': eT, 'pvT': [m.uci() for m in i['pv'][:10]]})
        if not res: return None
        x['eA'] = eA; x['pvA'] = [m.uci() for m in a['pv'][:10]]; x['res'] = res
        return x if any(abs(r['eT'] - eA) >= 60 for r in res) else None
    except Exception:
        return None
if __name__ == '__main__':
    C = json.load(open(sys.argv[1]))
    with Pool(8, initializer=init) as p:
        out = [r for r in p.imap_unordered(run, C, chunksize=8) if r]
    print(len(C), '->', len(out)); json.dump(out, open(sys.argv[2], 'w'))
