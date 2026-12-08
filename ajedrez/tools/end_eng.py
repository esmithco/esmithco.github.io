"""Every position of his endgames (from the first position with <= 6 pieces besides kings/pawns to the end), depth 12, his rapid games
since 2026-07-01. Per ply: White-pov cp, mover, san, mover's clock after the move, seconds spent."""
import json, re, io, sys, chess, chess.pgn, chess.engine
from multiprocessing import Pool
SF = '/opt/homebrew/bin/stockfish'; ME = 'esmithco'
def prep(g):
    w = g['white'] if isinstance(g['white'], dict) else eval(g['white']); bl = g['black'] if isinstance(g['black'], dict) else eval(g['black']); me = 'w' if ME in w['@id'].lower() else 'b'
    mine = w if me == 'w' else bl; opp = bl if me == 'w' else w
    res = 'W' if mine['result'] == 'win' else ('D' if mine['result'] in ('agreed','repetition','stalemate','insufficient','50move','timevsinsufficient') else 'L')
    return me, res, (mine['result'] if res != 'W' else opp['result'])
def work(g):
    me, res, how = prep(g)
    pg = chess.pgn.read_game(io.StringIO(g['pgn'])); b = pg.board(); plies = []; clk = {True: 600.0, False: 600.0}; ent = None
    for node in pg.mainline():
        m = node.move; mover = b.turn; san = b.san(m); mm = re.search(r'%clk (\d+):(\d+):([\d.]+)', node.comment)
        c = int(mm.group(1))*3600+int(mm.group(2))*60+float(mm.group(3)) if mm else None
        spent = (clk[mover]-c) if c is not None else None
        if c is not None: clk[mover] = c
        plies.append({'fen': b.fen(), 'san': san, 'w': mover, 'clk': c, 'sp': spent})
        b.push(m)
        if ent is None:
            ps = [p for p in b.piece_map().values() if p.piece_type not in (1, 6)]
            if len(ps) <= 6 and not b.is_check() and not any(b.is_capture(x) for x in b.legal_moves if x.to_square == m.to_square): ent = len(plies)
    if ent is None: return None
    plies.append({'fen': b.fen(), 'san': None, 'w': b.turn})
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 32})
    out = []
    for p in plies[ent:]:
        bb = chess.Board(p['fen'])
        if bb.is_game_over(): cp = 0 if not bb.is_checkmate() else (-10000 if bb.turn else 10000)
        else:
            i = eng.analyse(bb, chess.engine.Limit(depth=12)); cp = i['score'].white().score(mate_score=10000)
        out.append(dict(p, cp=cp, w=p['w']))
    eng.quit()
    return {'url': g['url'], 'me': me, 'res': res, 'how': how, 'ent': ent, 'end': int(g['end_time']), 'p': out}
if __name__ == '__main__':
    G = [g for g in json.load(open(sys.argv[1])) if g.get('time_class') == 'rapid' and int(g['end_time']) >= 1782864000]
    R = []
    with Pool(7) as pool:
        for i, r in enumerate(pool.imap_unordered(work, G, chunksize=2)):
            if r: R.append(r)
            if i % 60 == 0: print(i, len(R), file=sys.stderr, flush=True)
    json.dump(R, open(sys.argv[2], 'w')); print(len(R))
