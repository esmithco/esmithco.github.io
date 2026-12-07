"""Phase 2, depth 18: keep only positions where the decision matters.
now  : a plan move is within 25 cp of the best AND the best non-plan move is >= 45 cp worse than it
not  : every plan move is >= 100 cp worse than the best; the best is not a capture; answers = non-plan moves within 30 cp of the best
after: the best is >= 45 cp better than the 2nd best; answers = moves within 30 cp
Stores the best line and the plan line (8 plies) and material after the plan line settles."""
import json, sys, chess, chess.engine
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'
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

def chk(x):
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 128})
    b = chess.Board(x['fen']); col = b.turn
    try:
        info = eng.analyse(b, chess.engine.Limit(depth=18), multipv=5)
    except Exception:
        eng.quit(); return None
    top = [(i['pv'][0].uci(), sc(i, b), i['pv']) for i in info if 'pv' in i and sc(i, b) is not None]
    if not top: eng.quit(); return None
    best = top[0][1]; plan = x.get('plan') or []
    r = None
    if x['kind'] == 'after':
        if len(top) > 1 and best - top[1][1] >= 45:
            r = {'ans': [u for u, s, _ in top if best - s <= 30]}
    else:
        ps = {}
        for m in plan:
            hit = [(s, pv) for u, s, pv in top if u == m]
            if hit: ps[m] = hit[0]
            else:
                try:
                    i2 = eng.analyse(b, chess.engine.Limit(depth=18), root_moves=[chess.Move.from_uci(m)]); ps[m] = (sc(i2, b), i2['pv'])
                except Exception: pass
        ps = {m: v for m, v in ps.items() if v[0] is not None}
        if ps:
            pm = max(ps, key=lambda m: ps[m][0]); pb, ppv = ps[pm]
            nonplan = [s for u, s, _ in top if u not in plan]
            if x['kind'] == 'now' and best - pb <= 25 and (not nonplan or pb - max(nonplan) >= 45):
                r = {'ans': [m for m in ps if best - ps[m][0] <= 25]}
            if x['kind'] == 'not' and best - pb >= 100 and top[0][0] not in plan and not b.is_capture(chess.Move.from_uci(top[0][0])):
                r = {'ans': [u for u, s, _ in top if best - s <= 30 and u not in plan], 'planMove': pm, 'evPlan': pb,
                     'pvPlan': b.variation_san(ppv[:8]), 'matPlan': settle(b, ppv, col)}
    eng.quit()
    if not r: return None
    x.update(r); x['ev'] = best; x['pvBest'] = b.variation_san(top[0][2][:8])
    x['ansSan'] = [b.san(chess.Move.from_uci(u)) for u in x['ans']]
    x['playedSan'] = b.san(chess.Move.from_uci(x['played']))
    if 'planMove' in x: x['planSan'] = b.san(chess.Move.from_uci(x['planMove']))
    return x

if __name__ == '__main__':
    C = json.load(open('cand.json'))
    seen = set(); per = {}; L = []
    for x in sorted(C, key=lambda x: -int(x['end'])):
        k = (x['les'], ' '.join(x['fen'].split()[:4]))
        if k in seen: continue
        seen.add(k); kk = (x['les'], x['kind'])
        if per.get(kk, 0) >= 60: continue
        per[kk] = per.get(kk, 0) + 1; L.append(x)
    print(len(L), file=sys.stderr)
    with Pool(7) as p:
        R = [r for r in p.map(chk, L) if r]
    json.dump(R, open('deep.json', 'w'))
    from collections import Counter
    print(Counter((x['les'], x['kind']) for x in R))
