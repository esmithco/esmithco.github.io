# «¿Y tu rey?» (Dec 20, his words: "I need to defend better… an exercise like 'is it secure?'… it doesn't need to be only my games").
# Same drill as «¿Qué te responde?» (app.js loadThreat), with a king bank: before his move he says whether his KING stays safe.
# Source: Lichess puzzle database (lichess_db_puzzle.csv.zst, CC0), read with `zstd -dc`. A mate puzzle starts BEFORE the defender's
# mistake: Moves[0] = the move that lets the mate in, the rest = the mate. Level = how far the mate is: 1 = mate in 1, 2 = mate in 2,
# 3 = mate in 3. Kept only when the defender was NOT already lost (Stockfish depth 14 at the position before the mistake: best ≥ −1.5,
# no mate against him) and the position after the mistake is a real choice for the attacker (not check, ≥ 3 legal moves).
# Accepted punishments = every first move that mates in ≤ N (Stockfish multipv). Safe rows come from OTHER puzzles of the same pool
# (no position is shown twice): a quiet move of the defender within 0.5 of the best, ≥ −1.0 for him, no mate against him after it.
# Output: kingsafe.js → window.KSAFE = {bad: [THREATS-format rows], safe: [[fenB, san, fenA], ...]}
# Usage: python3 kingsafe.py <lichess_db_puzzle.csv.zst> <out kingsafe.js>
import sys, json, csv, io, subprocess, random, chess, chess.engine
from multiprocessing import Pool
def build():
    global SRC, OUT
    SRC, OUT = sys.argv[1], sys.argv[2]
    LEV = {'mateIn1': 1, 'mateIn2': 2, 'mateIn3': 3}
    BANDS = list(range(800, 1800, 100))
    PER_BAND = 60
    pool = {1: {}, 2: {}, 3: {}}
    proc = subprocess.Popen(['zstd', '-dc', SRC], stdout=subprocess.PIPE)
    rd = csv.reader(io.TextIOWrapper(proc.stdout, encoding='utf-8'))
    next(rd)
    for row in rd:
        pid, fen, moves, rating, _, pop, plays, themes = row[:8]
        rating, pop, plays = int(rating), int(pop), int(plays)
        if not (800 <= rating < 1800 and pop >= 85 and plays >= 800): continue
        th = themes.split()
        lv = next((LEV[t] for t in th if t in LEV), None)
        if not lv: continue
        mv = moves.split()
        if len(mv) != 2 * lv: continue
        b = chess.Board(fen)
        try:
            bad = b.san(chess.Move.from_uci(mv[0])); b.push_uci(mv[0])
        except Exception: continue
        if b.is_check() or b.legal_moves.count() < 3: continue
        fenA = b.fen(); line = []
        try:
            for u in mv[1:]: line.append(b.san(chess.Move.from_uci(u))); b.push_uci(u)
        except Exception: continue
        if not b.is_checkmate(): continue
        slot = pool[lv].setdefault((rating // 100) * 100, [])
        if len(slot) < 400: slot.append((pop * plays, fen, bad, fenA, line, lv))
    proc.kill()
    random.seed(20)
    cands = []
    for lv in (1, 2, 3):
        for band in BANDS:
            c = sorted(pool[lv].get(band, []), key=lambda x: -x[0])[:PER_BAND]
            cands += c
    random.shuffle(cands)
    print('candidates', len(cands), flush=True)
    return cands

def work(c):
    _, fenB, bad, fenA, line, lv = c
    eng = chess.engine.SimpleEngine.popen_uci('stockfish')
    try:
        b = chess.Board(fenB); me = b.turn
        info = eng.analyse(b, chess.engine.Limit(depth=14), multipv=5)
        best = info[0]['score'].pov(me)
        if best.is_mate() or best.score() < -150: return None   # already lost: not a fair question
        bs = best.score()
        # a safe alternative: quiet (no capture, no check), within 50 cp of the best, >= -100, not the mistake
        safe = None
        for i in info:
            m = i['pv'][0]; s = i['score'].pov(me)
            if s.is_mate() or s.score() < max(-100, bs - 50): continue
            san = b.san(m)
            if san == bad or b.is_capture(m) or b.gives_check(m): continue
            bb = b.copy(); bb.push(m)
            if bb.is_check() or bb.legal_moves.count() < 3: continue
            safe = [fenB, san, bb.fen()]; break
        # accepted punishments after the mistake: every first move mating in <= lv
        a = chess.Board(fenA); them = a.turn
        reps = [[line[0], 500]]
        ia = eng.analyse(a, chess.engine.Limit(depth=14), multipv=6)
        for i in ia:
            s = i['score'].pov(them)
            if s.is_mate() and 0 < s.mate() <= lv:
                san = a.san(i['pv'][0])
                if san not in [r[0] for r in reps]: reps.append([san, 500])
        if lv == 1:
            for m in a.legal_moves:
                san = a.san(m)
                if san.endswith('#') and san not in [r[0] for r in reps]: reps.append([san, 500])
        bad_row = [fenA, bad, fenB, reps, line, None, None, '', lv, 'lichess']
        return (bad_row, safe)
    finally:
        eng.quit()

if __name__ == '__main__':
    cands = build()
    with Pool(4) as p: res = [r for r in p.map(work, cands, chunksize=8) if r]
    bad, safe = [], []
    for i, (br, sf) in enumerate(res):   # alternate: one puzzle gives a bad row, the next a safe row (no board shown twice)
        if i % 2 == 0: bad.append(br)
        elif sf: safe.append(sf)
    bad.sort(key=lambda r: r[8])
    print({l: sum(1 for r in bad if r[8] == l) for l in (1, 2, 3)}, 'safe', len(safe))
    hdr = ('/* «¿Y tu rey?» bank (tools/kingsafe.py, Lichess puzzle database, CC0). bad = rows like window.THREATS: '
           '[fenA after the mistake, mistake, fenB, accepted mates, mate line, null, null, "", level = mate in N, "lichess"]; '
           'safe = [fenB, quiet safe move, fenA]. */\n')
    open(OUT, 'w').write(hdr + 'window.KSAFE=' + json.dumps({'bad': bad, 'safe': safe}, ensure_ascii=False, separators=(',', ':')) + ';\n')
