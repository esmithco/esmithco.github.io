"""Phase 1 (no engine): positions where the side to move has an EQUAL trade available (B for B, B for N / N for B, R for R, Q for Q, N for N),
the previous move was not a capture (no recapture pending) and the mover is not in check. From his games (his side) + Lichess Elite."""
import json, sys, random, chess, chess.pgn
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
def mat(b, col): return sum(VAL[p.piece_type] * (1 if p.color == col else -1) for p in b.piece_map().values())
def trades(b):
    o = []
    for m in b.legal_moves:
        if not b.is_capture(m) or m.promotion or b.is_en_passant(m): continue
        a = b.piece_at(m.from_square).piece_type; v = b.piece_at(m.to_square).piece_type
        if a == 1 or v == 1 or a == 6: continue
        if VAL[a] != VAL[v]: continue
        # their recapture exists and our piece is otherwise defended or not: equal trade = they take back
        c = b.copy(); c.push(m)
        if not any(x.to_square == m.to_square for x in c.legal_moves if c.is_capture(x)): continue
        # not a free piece: the captured piece was defended
        if not b.is_attacked_by(not b.turn, m.to_square): continue
        t = {(3, 3): 'bb', (3, 2): 'bn', (2, 3): 'bn', (2, 2): 'nn', (4, 4): 'rr', (5, 5): 'qq'}.get((a, v))
        if t: o.append((m.uci(), t))
    return o
def scan(sans, me, src, url, date, out, maxper):
    b = chess.Board(); got = 0; prevcap = False
    for i, s in enumerate(sans):
        if 16 <= i <= 100 and (me is None or b.turn == me) and not prevcap and not b.is_check():
            tr = trades(b)
            if tr and random.random() < .5:
                out.append({'fen': b.fen(), 'prev': prev, 'tr': tr, 'mat': mat(b, b.turn), 'src': src, 'url': url, 'date': date, 'played': None, 'ply': i})
                got += 1
                if got >= maxper: return
        try: m = b.parse_san(s)
        except Exception: return
        if out and out[-1]['fen'] == b.fen(): out[-1]['played'] = m.uci()
        prevcap = b.is_capture(m); prev = b.fen(); b.push(m)
random.seed(7); out = []
for g in json.load(open('../scan/rg.json')):
    scan(g['sans'], chess.WHITE if g['me'] == 'w' else chess.BLACK, 'me', g['url'], str(g['end']), out, 4)
n_me = len(out)
pgn = open('../lich/lichess_elite_2025-10.pgn'); n = 0
while n < 14000:
    gm = chess.pgn.read_game(pgn)
    if gm is None: break
    n += 1
    sans = []; b = gm.board()
    for mv in gm.mainline_moves(): sans.append(b.san(mv)); b.push(mv)
    scan(sans, None, 'lichess', gm.headers.get('Site', ''), gm.headers.get('Date', '').replace('.', ''), out, 3)
print('mine', n_me, 'lichess', len(out) - n_me)
from collections import Counter; print(Counter(t for x in out for _, t in x['tr']))
json.dump(out, open('cand.json', 'w'))
