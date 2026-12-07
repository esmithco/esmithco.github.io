"""Dec 7 ("it forces me to break; sometimes I'd rather prepare it first — I need to understand WHY now, or why not yet"):
for every now/not row of estructuras.js, measure the other option with Stockfish (depth 18):
  now : the best move that is NOT the break (the 'prepare first' move): how much worse, its line, and whether
        after it (and their best reply) the break still works.
  not : after the preparing move and their best reply, does the break work then?
Writes a JSON list (one dict per row) for struct_wait_apply.py.  usage: struct_wait.py <estructuras.js> <out.json> [procs]"""
import json, sys, chess, chess.engine
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'
D = 18

def sc(i, b): return i['score'].pov(b.turn).score(mate_score=10000)

def one(a):
    li, k, r = a
    kind = r[2]
    if kind not in ('now', 'not'): return None
    E = chess.engine.SimpleEngine.popen_uci(SF); E.configure({'Threads': 1, 'Hash': 128})
    try:
        b = chess.Board(r[0]); me = b.turn
        plan = [b.parse_san(s) for s in (r[3] if kind == 'now' else [r[5]]) if s]
        info = E.analyse(b, chess.engine.Limit(depth=D), multipv=6)
        top = [(i['pv'][0], sc(i, b), i['pv']) for i in info if 'pv' in i and sc(i, b) is not None]
        def ev(bb, m):
            for u, s, pv in (top if bb is b else []):
                if u == m: return s, pv
            i2 = E.analyse(bb, chess.engine.Limit(depth=D), root_moves=[m]); return sc(i2, bb), i2.get('pv', [])
        pm = plan[0]; pb, ppv = ev(b, pm)
        if kind == 'now':
            others = [(u, s, pv) for u, s, pv in top if u not in plan]
            if not others: return None
            prep, sp, pv = others[0]
        else:
            prep, sp, pv = top[0]
        out = {'li': li, 'k': k, 'kind': kind, 'best': top[0][1], 'plan': b.san(pm), 'pb': pb, 'prep': b.san(prep), 'sp': sp,
               'prepLine': b.variation_san(pv[:8]), 'planLine': b.variation_san(ppv[:8])}
        # after the preparing move and their best reply
        if len(pv) >= 2:
            q = b.copy(); q.push(pv[0]); rep = q.san(pv[1]); q.push(pv[1]); out['reply'] = rep
            if not q.is_game_over():
                iq = E.analyse(q, chess.engine.Limit(depth=D), multipv=3)
                out['bq'] = sc(iq[0], q); out['bqSan'] = q.san(iq[0]['pv'][0])
                # the same break (same piece to the same square) in the new position
                same = [m for m in q.legal_moves if m.from_square == pm.from_square and m.to_square == pm.to_square]
                if same:
                    s2, pv2 = ev(q, same[0]); out['pq'] = s2; out['pqLine'] = q.variation_san(pv2[:8])
                else:
                    out['pq'] = None
        return out
    finally:
        E.quit()

if __name__ == '__main__':
    s = open(sys.argv[1]).read(); i = s.index('SPLAN=') + 6; S = json.loads(s[i:].rstrip().rstrip(';'))
    jobs = [(li, k, r) for li, L in enumerate(S) for k, r in enumerate(L['ex'])]
    with Pool(int(sys.argv[3]) if len(sys.argv) > 3 else 3) as p:
        R = [x for x in p.map(one, jobs) if x]
    json.dump(R, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
    print(len(R))
