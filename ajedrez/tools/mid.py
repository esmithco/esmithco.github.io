"""Phase 1 (depth 10, multipv 2): positions after HIS book ends in Lichess Elite games (his side to move) and rook-ending positions,
where the 2400+ player's move was the engine's best and clearly better than the 2nd (>= 70 cp). Quiet moves only for the opening
positions; recaptures never. Phase 2 (depth 16, multipv 3): confirm (gap >= 60), answers = moves within 25 cp."""
import json, sys, chess, chess.engine, random
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'
def sc(i, b): return i['score'].pov(b.turn).score(mate_score=100000)

def scan(job):
    kind, op, g = job
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 32})
    b = chess.Board(); out = []; prev = None; lastmv = None
    for ply, s in enumerate(g['sans']):
        try: m = b.parse_san(s)
        except Exception: break
        if kind == 'op':
            use = g['exit'] <= ply <= min(g['exit'] + 20, 52) and (b.turn == chess.WHITE) == (g['me'] == 'w')
        else:
            use = g['start'] <= ply <= g['start'] + 30
            if use:
                np = [p for p in b.piece_map().values() if p.piece_type not in (1, 6)]
                use = len(np) == 2 and all(p.piece_type == 4 for p in np)
        if use and not b.is_check() and b.legal_moves.count() >= 5:
            recap = lastmv is not None and b.is_capture(m) and m.to_square == lastmv.to_square and prev is not None and chess.Board(prev).is_capture(lastmv)
            quiet = not b.is_capture(m) and not b.gives_check(m) and not m.promotion
            if not recap and (quiet or kind == 'rk'):
                try:
                    info = eng.analyse(b, chess.engine.Limit(depth=10), multipv=2)
                    if len(info) == 2 and 'pv' in info[0]:
                        s0, s1 = sc(info[0], b), sc(info[1], b)
                        lo, hi = (-150, 250) if kind == 'op' else (-300, 400)
                        if info[0]['pv'][0] == m and s0 is not None and s1 is not None and lo <= s0 <= hi and s0 - s1 >= 70:
                            out.append({'kind': kind, 'op': op, 'fen': b.fen(), 'prev': prev, 'last': g['sans'][ply - 1] if ply else None,
                                        'mv': m.uci(), 'url': g['url'], 'date': g['date'], 'ply': ply})
                except Exception: pass
        prev = b.fen(); lastmv = m; b.push(m)
        if kind == 'op' and ply > g['exit'] + 21: break
        if kind == 'rk' and ply > g['start'] + 31: break
    eng.quit(); return out

if __name__ == '__main__':
    random.seed(3)
    d = json.load(open('sel.json')); jobs = []
    for op, gs in d['op'].items(): jobs += [('op', op, g) for g in gs[:1300]]
    jobs += [('rk', 'rk', g) for g in d['rk'][:1300]]
    random.shuffle(jobs)
    res = []
    with Pool(int(sys.argv[1]) if len(sys.argv) > 1 else 4) as p:
        for i, r in enumerate(p.imap_unordered(scan, jobs, chunksize=4)):
            res += r
            if i % 400 == 0: print(i, len(res), file=sys.stderr, flush=True)
    json.dump(res, open('cand.json', 'w'))
    from collections import Counter
    print(Counter(x['op'] for x in res))
