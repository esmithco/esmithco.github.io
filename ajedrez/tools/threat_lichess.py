# More bad moves for «¿Qué te responde?» (Dec 18, "not everything has to be my positions — a bigger database is okay").
# Source: Lichess puzzle database (lichess_db_puzzle.csv.zst, database.lichess.org, CC0), read with `zstd -dc`.
# A Lichess puzzle starts BEFORE the opponent's mistake: Moves[0] is the mistake, the rest is the punishment. That is exactly one row of
# the drill: the candidate move = Moves[0], the punishment = Moves[1:]. Level is measured like amenazas.js (tools: the Dec 18 re-measure):
# 1 = right after the punishing reply the mistaken side is 2+ points down vs before its move and stays so (or mated in 1), 2 = from ply 3,
# 3 = from ply 5-6. Only clear puzzles (themes crushing or mate, rating 800-1800, popularity >= 85, >= 1000 plays), the position after the
# mistake is not check and has >= 3 legal moves (a real choice). 300 per level, spread over rating bands.
# Rows (same as THREATS): [fenA after the mistake, mistake SAN, fenB before it, [[reply, 500]...], punishment line, null, null, '', level, 'lichess']
# Usage: python3 threat_lichess.py <lichess_db_puzzle.csv.zst> <amenazas.js>   (appends window.THREATS rows; his own rows stay first)
import sys, json, csv, io, subprocess, random, chess
SRC, OUT = sys.argv[1], sys.argv[2]
V = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
def mat(b, col): return sum(V[p.piece_type] * (1 if p.color == col else -1) for p in b.piece_map().values())
PER, BANDS = 300, list(range(800, 1800, 100))
pool = {1: {}, 2: {}, 3: {}}
proc = subprocess.Popen(['zstd', '-dc', SRC], stdout=subprocess.PIPE)
rd = csv.reader(io.TextIOWrapper(proc.stdout, encoding='utf-8'))
next(rd)
random.seed(18)
for row in rd:
    pid, fen, moves, rating, _, pop, plays, themes = row[:8]
    rating, pop, plays = int(rating), int(pop), int(plays)
    if not (800 <= rating < 1800 and pop >= 85 and plays >= 1000): continue
    th = themes.split()
    if 'crushing' not in th and 'mate' not in th: continue
    mv = moves.split()
    if len(mv) < 2 or len(mv) > 7: continue
    band = (rating // 100) * 100
    b = chess.Board(fen); col = b.turn; m0 = mat(b, col)
    try:
        mistake = b.san(chess.Move.from_uci(mv[0])); b.push_uci(mv[0])
    except Exception: continue
    fenA = b.fen()
    if b.is_check() or b.legal_moves.count() < 3: continue
    line, ds = [], []
    ok = True
    for u in mv[1:]:
        try: line.append(b.san(chess.Move.from_uci(u))); b.push_uci(u)
        except Exception: ok = False; break
        ds.append(mat(b, col) - m0)
    if not ok: continue
    lvl = None
    if b.is_checkmate(): lvl = 1 if len(ds) <= 1 else 2 if len(ds) <= 3 else 3
    elif ds and ds[-1] <= -2:
        first = next(i for i in range(len(ds)) if all(x <= -2 for x in ds[i:]))
        lvl = 1 if first == 0 else 2 if first <= 2 else 3 if first <= 5 else None
    if lvl is None: continue
    slot = pool[lvl].setdefault(band, [])
    if len(slot) < 200: slot.append((pop * plays, fenA, mistake, fen, line))
proc.kill()
rows = []
for lvl in (1, 2, 3):
    per = PER // len(BANDS)
    for band in BANDS:
        cand = sorted(pool[lvl].get(band, []), key=lambda x: -x[0])[:per]
        for _, fenA, mistake, fenB, line in cand:
            reps = [[line[0], 500]]
            if len(line) == 1 and line[0].endswith('#'):   # mate in 1: any mate counts
                bb = chess.Board(fenA)
                for m in bb.legal_moves:
                    s = bb.san(m)
                    if s.endswith('#') and s != line[0]: reps.append([s, 500])
            rows.append([fenA, mistake, fenB, reps, line, None, None, '', lvl, 'lichess'])
print({l: sum(1 for r in rows if r[8] == l) for l in (1, 2, 3)})
src = open(OUT).read()
head, rest = src.split('window.THREATS=', 1)
body, tail = rest.split(';\n', 1)
T = [r for r in json.loads(body) if not (len(r) > 9 and r[9] == 'lichess')]
T += rows
head = head.replace('WINPOOL:', 'Lichess rows (r[9]=\'lichess\', tools/threat_lichess.py, CC0) come after his own. WINPOOL:', 1) if "r[9]='lichess'" not in head else head
open(OUT, 'w').write(head + 'window.THREATS=' + json.dumps(T, ensure_ascii=False, separators=(',', ':')) + ';\n' + tail)
print(len(T), 'rows')
