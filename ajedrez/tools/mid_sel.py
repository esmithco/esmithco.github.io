"""Pick Lichess Elite games that follow HIS repertoire (deepest book position >= 8 plies from his side) and collect
the positions right after the book ends (his side to move, up to 10 of his moves later). Also rook endings (rooks+pawns only)."""
import json, re, sys, chess, random
random.seed(7)
REP = json.load(open('rep.json'))
def k4(b): return ' '.join(b.fen().split()[:4])
book = {}
for op, o in REP.items():
    for mv in o['lines']:
        b = chess.Board()
        for s in mv:
            try: b.push_san(s)
            except Exception: break
            book.setdefault(k4(b), set()).add(op)
        # positions before each move too
    b = chess.Board(); book.setdefault(k4(b), set())
PGN = sys.argv[1]
games = []; cur = {}; mt = []
def flush():
    if not mt: return
    t = ' '.join(mt); t = re.sub(r'\{[^}]*\}', '', t); t = re.sub(r'\d+\.(\.\.)?', ' ', t)
    sans = [x for x in t.split() if x not in ('1-0', '0-1', '1/2-1/2', '*')]
    games.append((cur.get('LichessURL', ''), cur.get('Date', ''), sans))
for line in open(PGN, encoding='utf8', errors='ignore'):
    if line.startswith('['):
        if mt: flush(); mt.clear(); cur = {}
        m = re.match(r'\[(\w+) "(.*)"\]', line)
        if m: cur[m.group(1)] = m.group(2)
    elif line.strip(): mt.append(line.strip())
flush()
print('games', len(games), file=sys.stderr)
pre = [g for g in games if len(g[2]) >= 30 and (g[2][:2] == ['d4', 'd5'] or g[2][:2] == ['e4', 'c6'] or (g[2][0] == 'd4' and 'Bf4' in g[2][:10:2]))]
random.shuffle(pre)
print('prefilter', len(pre), file=sys.stderr)
out = {'london': [], 'caro': [], 'slav': []}; rk = []
CAP = 2500
for url, date, sans in pre:
    b = chess.Board(); last = {}; ok = True
    for ply, s in enumerate(sans[:40]):
        try: b.push_san(s)
        except Exception: ok = False; break
        for op in book.get(k4(b), ()): last[op] = ply + 1
    if not ok or not last: continue
    op = max(last, key=lambda o: last[o]); depth = last[op]
    if depth < 8 or len(out[op]) >= CAP: continue
    out[op].append({'url': url, 'date': date, 'sans': sans, 'me': REP[op]['side'], 'exit': depth})
print({k: len(v) for k, v in out.items()}, file=sys.stderr)
# rook endings from any game (sample)
random.shuffle(games)
for url, date, sans in games[:30000]:
    if len(sans) < 50: continue
    b = chess.Board(); hit = None
    try:
        for ply, s in enumerate(sans):
            b.push_san(s)
            if ply >= 40 and ply % 2 == 1 or ply >= 40:
                pm = b.piece_map(); np = [p for p in pm.values() if p.piece_type not in (1, 6)]
                if np and all(p.piece_type == 4 for p in np) and sum(1 for p in np if p.color) == 1 and sum(1 for p in np if not p.color) == 1:
                    hit = ply + 1; break
                if len(np) <= 1: break
    except Exception: continue
    if hit: rk.append({'url': url, 'date': date, 'sans': sans, 'start': hit})
    if len(rk) >= 2500: break
print('rook', len(rk), file=sys.stderr)
json.dump({'op': out, 'rk': rk}, open('sel.json', 'w'))
