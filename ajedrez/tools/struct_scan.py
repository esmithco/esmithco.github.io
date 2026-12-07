"""Phase 1: candidate positions per lesson and kind.
now  = plan move within 30 cp of the best
not  = plan move legal but >= 90 cp worse than the best, and the best is not a plan move
after= his 1st-3rd move after he played the lesson's plan move in that game (answer = engine best)
quick look depth 10 multipv 4 + the plan moves searched on their own."""
import json, sys, chess, chess.engine
sys.path.insert(0, '.')
from find import detect
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'
MID = ('pyr', 'chain', 'badb', 'file')

def sc(info, b):
    return info['score'].pov(b.turn).score(mate_score=100000)

def castled(b, col):
    k = b.king(col)
    return k is not None and chess.square_name(k) in (('g1', 'h1', 'c1', 'b1') if col else ('g8', 'h8', 'c8', 'b8'))

def work(g):
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 64})
    me = g['me']; mycol = me == 'w'; b = chess.Board(); out = []; sans = g['sans'] if isinstance(g['sans'], list) else eval(g['sans'])
    after = {}  # lesson -> remaining his moves to sample after a plan move
    prev = None
    for ply, san in enumerate(sans):
        mine = (b.turn == chess.WHITE) == (me == 'w')
        if mine and 14 <= ply <= 120 and not b.is_check() and b.legal_moves.count() >= 4:
            d = detect(b, me)
            kinds = []
            for les, mv in d.items(): kinds.append((les, mv))
            for les, n in list(after.items()):
                if n > 0 and les not in d: kinds.append((les, None))
            if kinds:
                try:
                    info = eng.analyse(b, chess.engine.Limit(depth=10), multipv=4)
                    top = [(i['pv'][0].uci(), sc(i, b)) for i in info if 'pv' in i]
                except Exception:
                    top = []
                if top and top[0][1] is not None:
                    best = top[0][1]
                    for les, mv in kinds:
                        lo, hi = (-150, 300) if les in MID else (-400, 900)
                        if not lo <= best <= hi: continue
                        if mv is None:
                            out.append({'les': les, 'kind': 'after', 'fen': b.fen(), 'prev': prev, 'me': me, 'ply': ply, 'played': b.parse_san(san).uci(), 'url': g['url'], 'end': g['end'], 'cast': castled(b, mycol)})
                            continue
                        ps = {}
                        for m in mv:
                            hit = [s for u, s in top if u == m]
                            if hit: ps[m] = hit[0]
                            else:
                                try:
                                    i2 = eng.analyse(b, chess.engine.Limit(depth=10), root_moves=[chess.Move.from_uci(m)]); ps[m] = sc(i2, b)
                                except Exception: pass
                        if not ps: continue
                        pbest = max(v for v in ps.values() if v is not None) if any(v is not None for v in ps.values()) else None
                        if pbest is None: continue
                        kind = 'now' if best - pbest <= 30 else ('not' if best - pbest >= 90 and top[0][0] not in mv else None)
                        if kind:
                            out.append({'les': les, 'kind': kind, 'fen': b.fen(), 'prev': prev, 'me': me, 'ply': ply, 'plan': mv, 'played': b.parse_san(san).uci(), 'url': g['url'], 'end': g['end'], 'cast': castled(b, mycol)})
            # count down the 'after' window; start one when he plays a plan move
            pu = b.parse_san(san).uci()
            for les in list(after): after[les] -= 1
            for les, mv in d.items():
                if pu in mv: after[les] = 3
        prev = b.fen(); b.push_san(san)
    eng.quit(); return out

if __name__ == '__main__':
    games = json.load(open(sys.argv[1]))
    with Pool(7) as p:
        res = []
        for i, r in enumerate(p.imap_unordered(work, games)):
            res += r
            if i % 50 == 0: print(i, len(res), file=sys.stderr, flush=True)
    json.dump(res, open(sys.argv[2], 'w'))
    from collections import Counter
    print(Counter((x['les'], x['kind']) for x in res))
