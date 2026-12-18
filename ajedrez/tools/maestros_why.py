# Adds a reason to every master move of ../maestros.js (Adivina la jugada). Dec 18: "it shows what the master played, but not why —
# why the trades, why not allow the trade, why not castle yet". Per move, Stockfish depth 12-14 + the board (explain() from mid2.py):
# what it stops (their threat before, gone after), what it threatens, a plan tag (pawn break, open file, outpost, better piece…);
# + captures: what happens if he does NOT take (the threat it removes / the trade the opponent wanted), castling: king safe + rook out;
# else the honest fallback: "no tactic: the next best move (X) is N worse". Writes st[i][3] = {es, en}.
# Usage: python3 maestros_why.py <maestros.js in> <maestros.js out>
import json, re, sys, chess, chess.engine
from multiprocessing import Pool
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mid2 import explain, PN, settle

def why(args):
    for _ in range(3):
        try: return why1(args)
        except Exception: pass
    return None

def why1(args):
    pre, seg, i = args
    b = chess.Board()
    for m in pre: b.push_san(m)
    for m in seg[:2 * i]: b.push_san(m)
    m = b.parse_san(seg[2 * i]); col = b.turn
    last = b.peek() if b.move_stack else None
    if last is not None and b.is_capture(m) and m.to_square == last.to_square:
        pc = b.piece_at(m.to_square)
        return {'es': f'Recaptura: recupera {"el" if pc and pc.piece_type in (2, 3, 6, 1) else "la"} {PN[pc.piece_type][0] if pc else "pieza"}; si no, quedas con material de menos.',
                'en': f'A recapture: it takes back the {PN[pc.piece_type][1] if pc else "piece"}; otherwise you are material down.'}
    eng = chess.engine.SimpleEngine.popen_uci('stockfish'); eng.configure({'Threads': 1, 'Hash': 32})
    try:
        es, en = explain(eng, b, m, 'op')
        info = eng.analyse(b, chess.engine.Limit(depth=14), multipv=2)
        s0 = info[0]['score'].pov(col).score(mate_score=10000)
        alt = next((x for x in info if x['pv'][0] != m), None)
        b1 = b.copy(); b1.push(m)
        sm = -eng.analyse(b1, chess.engine.Limit(depth=14))['score'].pov(not col).score(mate_score=10000)
        if b.is_capture(m) and not es:
            cap = b.piece_at(m.to_square); pc = b.piece_at(m.from_square)
            V = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
            if cap and pc and cap.piece_type != 1 and V[cap.piece_type] == V[pc.piece_type]:
                es.append(f'Cambia su {PN[cap.piece_type][0]} de {chess.square_name(m.to_square)}.')
                en.append(f'It trades off their {PN[cap.piece_type][1]} on {chess.square_name(m.to_square)}.')
        if b.is_castling(m) and not es:
            es.append('Enroca: el rey sale del centro y la torre se acerca al juego.'); en.append('Castles: the king leaves the centre and the rook comes into play.')
        if alt is not None:
            sa = alt['score'].pov(col).score(mate_score=10000); d = (max(s0, sm) - sa) / 100
            if d >= 0.5:
                es.append(f'La siguiente mejor, {b.san(alt["pv"][0])}, queda {str(round(d, 1)).replace(".", ",")} peor.')
                en.append(f'The next best, {b.san(alt["pv"][0])}, is {round(d,1)} worse.')
            elif not es:
                es.append('No hay táctica: es una jugada de plan; otras parecidas también sirven.'); en.append('No tactic: a plan move; similar moves work too.')
        es = [x.replace(': mejora tu pieza peor.', ': más activa.') for x in es]; en = [x.replace(': it improves your worst piece.', ': more active.') for x in en]
        return {'es': ' '.join(es[:2]), 'en': ' '.join(en[:2])}
    finally:
        try: eng.quit()
        except Exception: pass

if __name__ == '__main__':
    src = open(sys.argv[1]).read()
    head, body = src.split('window.MASTERS=', 1)
    M = json.loads(body.strip().rstrip(';'))
    jobs, where = [], []
    for op, rows in M.items():
        for k, r in enumerate(rows):
            for i in range(len(r['st'])):
                jobs.append((r['pre'], r['seg'], i)); where.append((op, k, i))
    # a cache next to the output, so a crash or a sleep never loses the work done
    cp = sys.argv[2] + '.cache'; C = {}
    try:
        for ln in open(cp): x = json.loads(ln); C[x[0]] = x[1]
    except FileNotFoundError: pass
    todo = [n for n in range(len(jobs)) if str(n) not in C]
    with open(cp, 'a') as f, Pool(6) as p:
        for n, w in zip(todo, p.imap(why, [jobs[n] for n in todo], chunksize=2)):
            C[str(n)] = w; f.write(json.dumps([str(n), w], ensure_ascii=False) + '\n'); f.flush()
    res = [C.get(str(n)) for n in range(len(jobs))]
    for (op, k, i), w in zip(where, res):
        if not w: continue
        st = M[op][k]['st'][i]
        if len(st) > 3: st[3] = w
        else: st.append(w)
    open(sys.argv[2], 'w').write(head + 'window.MASTERS=' + json.dumps(M, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(res), 'reasons')
