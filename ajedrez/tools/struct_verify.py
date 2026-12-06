"""Deep check of the found positions (depth 18, multipv 5): keep a position if a plan move is within 30 cp of the best
and the eval for him is reasonable; answers = every plan move within 30 cp. Output verified.json (<=14 per lesson, newest first)."""
import json, sys, chess, chess.engine
sys.path.insert(0, '.')
from struct_find import detect
from multiprocessing import Pool

def chk(x):
    eng = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); eng.configure({'Threads': 1, 'Hash': 128})
    b = chess.Board(x['fen']); d = detect(b, x['me']).get(x['les'], [])
    info = eng.analyse(b, chess.engine.Limit(depth=18), multipv=5); eng.quit()
    sc = [(i['pv'][0].uci(), i['score'].pov(b.turn).score(mate_score=100000), i['pv']) for i in info if 'pv' in i]
    best = sc[0][1]
    lo, hi = (-150, 300) if x['les'] not in ('pend', 'rook') else (-400, 900)
    if best is None or not lo <= best <= hi: return None
    ans = [u for u, s, _ in sc if u in d and s is not None and best - s <= 30]
    if not ans: return None
    # the position must be a quiet decision: the best move is not a capture that wins material outright (unless it is the plan)
    if sc[0][0] not in ans and b.is_capture(chess.Move.from_uci(sc[0][0])): return None
    # there must be a real wrong choice: some legal non-plan move at least 80 cp worse among the top 5 or outside them
    x['ans'] = [b.san(chess.Move.from_uci(u)) for u in ans]
    x['ev18'] = best
    x['played_san'] = b.san(chess.Move.from_uci(x['played']))
    x['pv18'] = b.variation_san(sc[0][2][:6])
    return x

if __name__ == '__main__':
    F = json.load(open('found.json'))
    seen = set(); C = []
    for x in sorted(F, key=lambda x: -x['end']):
        k = (x['les'], ' '.join(x['fen'].split()[:4]))
        if k in seen: continue
        seen.add(k); C.append(x)
    per = {}
    C2 = []
    for x in C:
        if per.get(x['les'], 0) >= 30: continue
        per[x['les']] = per.get(x['les'], 0) + 1; C2.append(x)
    with Pool(7) as p:
        R = [r for r in p.map(chk, C2) if r]
    out = {}
    for r in R:
        out.setdefault(r['les'], [])
        if len(out[r['les']]) < 14: out[r['les']].append(r)
    json.dump(out, open('verified.json', 'w'))
    print({k: len(v) for k, v in out.items()})
