# Builds ../patrones.js (window.PATT): concrete chess patterns for the "Patrones" session.
# Source: Lichess puzzle database (lichess_db_puzzle.csv.zst, database.lichess.org, CC0), read with `zstd -dc`.
# Usage: python3 patrones.py <lichess_db_puzzle.csv.zst> <out patrones.js>
# A pattern = one concrete setup that repeats (a named mate, the Greek gift, the royal knight fork…), not a category like "mate in 1".
# Lichess theme tags give the named mates; the attack patterns are recognised here from the board.
import csv, io, json, subprocess, sys, chess

SRC, OUT = sys.argv[1], sys.argv[2]
PER = 70            # puzzles kept per pattern (the first one is the theory example)

# id, category, Lichess tag or detector, rating band, ES/EN title, ES/EN body (1st line = the drawing, 2nd = what to look for in a game)
P = [
 ('back', 'mate', 'backRankMate', 600, 1700, 'Mate del pasillo', 'Back-rank mate',
  ['El rey en su primera fila, encerrado por sus propios peones (f7, g7, h7). Una torre o la dama llega a esa fila: mate.',
   'En tus partidas: si su rey no tiene «ventana» (un peón adelantado), mira si puedes entrar a su primera fila.'],
  ['The king on its back rank, boxed in by its own pawns (f7, g7, h7). A rook or the queen reaches that rank: mate.',
   'In your games: if their king has no "window" (an advanced pawn), look for a way onto their back rank.']),
 ('smoth', 'mate', 'smotheredMate', 700, 1900, 'Mate de la coz', 'Smothered mate',
  ['El rey en la esquina (h8), rodeado por sus propias piezas. Un caballo salta a f7 (o g6): mate, nadie puede taparlo.',
   'A menudo llega tras un jaque de dama en g8: la torre come y el caballo da mate en f7.'],
  ['The king in the corner (h8), surrounded by its own pieces. A knight jumps to f7 (or g6): mate, nothing can block it.',
   'It often comes after a queen check on g8: the rook takes and the knight mates on f7.']),
 ('arab', 'mate', 'arabianMate', 700, 1800, 'Mate árabe', 'Arabian mate',
  ['El rey en la esquina (h8). Tu caballo en f6 cuida g8 y h7; tu torre da mate en h7 (o en g8), protegida por el caballo.',
   'Caballo en f6 contra un rey en h8: busca la torre en la columna h o en la séptima.'],
  ['The king in the corner (h8). Your knight on f6 covers g8 and h7; your rook mates on h7 (or g8), protected by the knight.',
   'Knight on f6 against a king on h8: look for the rook on the h-file or the 7th rank.']),
 ('anast', 'mate', 'anastasiaMate', 800, 1900, 'Mate de Anastasia', 'Anastasia\'s mate',
  ['El rey en el borde (h7), con un peón suyo al lado (g7). Tu caballo en e7 le quita g8 y g6; la torre o la dama da mate en la columna h.',
   'Caballo en e7 y la columna h abierta: casi siempre hay mate.'],
  ['The king on the edge (h7), with its own pawn beside it (g7). Your knight on e7 takes g8 and g6; the rook or queen mates on the h-file.',
   'Knight on e7 and an open h-file: there is almost always a mate.']),
 ('dbish', 'mate', 'doubleBishopMate', 800, 1900, 'Mate de los dos alfiles', 'Double bishop mate',
  ['Dos alfiles en diagonales vecinas: uno da jaque y el otro le quita la casilla de escape.',
   'Cuando tus dos alfiles apuntan al rey, cuenta sus casillas: cada diagonal tapa una fila de escape.'],
  ['Two bishops on neighbouring diagonals: one gives check, the other takes the escape square.',
   'When both your bishops aim at the king, count its squares: each diagonal shuts an escape.']),
 ('boden', 'mate', 'bodenMate', 900, 1900, 'Mate de Boden', 'Boden\'s mate',
  ['El rey enrocado largo (c8), encerrado por sus piezas en d7 y b8. Dos alfiles se cruzan en X: uno en a6, otro en f4: mate.',
   'Contra un enroque largo con la diagonal a6–c8 abierta: busca el sacrificio que la abre y los dos alfiles.'],
  ['The king castled long (c8), boxed in by its pieces on d7 and b8. Two bishops cross in an X, on a6 and f4: mate.',
   'Against a long-castled king with the a6–c8 diagonal open: look for the sacrifice that opens it and the two bishops.']),
 ('hook', 'mate', 'hookMate', 900, 1900, 'Mate del gancho', 'Hook mate',
  ['Torre, caballo y peón en cadena: la torre da mate al lado del rey, el caballo la protege y un peón protege al caballo.',
   'Cuando tu torre llega junto al rey, mira si un caballo puede protegerla.'],
  ['Rook, knight and pawn in a chain: the rook mates next to the king, the knight protects it and a pawn protects the knight.',
   'When your rook lands next to the king, check whether a knight can protect it.']),
 ('dove', 'mate', 'dovetailMate', 900, 1900, 'Mate de la cola de golondrina', 'Dovetail mate',
  ['La dama da mate pegada al rey, en diagonal, protegida. Las dos casillas de escape de atrás las tapan sus propias piezas.',
   'Dama pegada en diagonal al rey: mira si sus propias piezas le tapan la salida.'],
  ['The queen mates right next to the king, diagonally, protected. The two escape squares behind are blocked by its own pieces.',
   'Queen diagonally next to the king: check whether its own pieces block the way out.']),
 ('epau', 'mate', 'epauletteMate', 900, 1900, 'Mate de las charreteras', 'Epaulette mate',
  ['El rey con una torre suya a cada lado, como charreteras. La dama da jaque de frente: las torres le tapan las salidas.',
   'Rey entre sus dos torres en la misma fila: un jaque de frente con la dama puede ser mate.'],
  ['The king with one of its rooks on each side, like epaulettes. The queen checks from the front: the rooks block the escapes.',
   'King between its two rooks on the same rank: a frontal queen check can be mate.']),
 ('greek', 'atk', 'det_greek', 900, 1900, 'Sacrificio griego (Bxh7+)', 'Greek gift (Bxh7+)',
  ['Rey enrocado corto en g8. Tu alfil sacrifica en h7 con jaque; luego el caballo salta a g5 y la dama llega a h5.',
   'Antes de Bxh7+: ¿llega el caballo a g5 y la dama a h5? ¿No hay un caballo suyo en f6 que defienda h7?'],
  ['King castled short on g8. Your bishop sacrifices on h7 with check; then the knight jumps to g5 and the queen reaches h5.',
   'Before Bxh7+: can the knight reach g5 and the queen h5? Is there no knight of theirs on f6 defending h7?']),
 ('rfork', 'atk', 'det_royalfork', 700, 1700, 'Tenedor real de caballo', 'Royal knight fork',
  ['Tu caballo da jaque y a la vez ataca su dama (o una torre). El rey tiene que moverse y la dama cae.',
   'Mira las casillas a «salto de caballo» de su rey: ¿alguna también toca su dama?'],
  ['Your knight gives check and attacks their queen (or a rook) at the same time. The king must move and the queen falls.',
   'Look at the squares a knight\'s jump from their king: does any of them also hit their queen?']),
 ('qh7', 'atk', 'det_qh7', 700, 1800, 'Dama y alfil contra h7', 'Queen and bishop on h7',
  ['Tu alfil en la diagonal b1–h7 y tu dama llegan juntos a h7 (o h2): la dama da mate apoyada por el alfil.',
   'Alfil en d3 apuntando a h7 y un camino para la dama: si su caballo de f6 se va, h7 cae.'],
  ['Your bishop on the b1–h7 diagonal and your queen arrive together on h7 (or h2): the queen mates, backed by the bishop.',
   'Bishop on d3 aiming at h7 and a route for the queen: if their f6 knight leaves, h7 falls.']),
]
CATS = [('mate', 'Mates con nombre', 'Named mates'), ('atk', 'Ataques al rey', 'King attacks')]

def detect(kind, b0, sol, me):
    # b0 = position with the solver to move; sol = solver's line (uci), alternating
    b = b0.copy()
    m = chess.Move.from_uci(sol[0]); pc = b.piece_at(m.from_square)
    if kind == 'det_greek':
        k = b.king(not me)
        if k is None or pc is None or pc.piece_type != chess.BISHOP: return False
        tgt = chess.H7 if me == chess.WHITE else chess.H2
        ksq = chess.G8 if me == chess.WHITE else chess.G1
        if m.to_square != tgt or k != ksq or not b.is_capture(m): return False
        b.push(m)
        if not b.is_check(): return False
        if len(sol) < 3: return False
        b.push(chess.Move.from_uci(sol[1])); m3 = chess.Move.from_uci(sol[2]); p3 = b.piece_at(m3.from_square)
        return p3 is not None and p3.piece_type in (chess.KNIGHT, chess.QUEEN)
    if kind == 'det_royalfork':
        if pc is None or pc.piece_type != chess.KNIGHT: return False
        b.push(m)
        if not b.is_check(): return False
        att = b.attacks(m.to_square)
        return any((b.piece_at(s) and b.piece_at(s).color != me and b.piece_at(s).piece_type in (chess.QUEEN, chess.ROOK)) for s in att)
    if kind == 'det_qh7':
        # the mating move is a queen landing on h7/h2 (g7/g2), backed by a bishop
        bb = b0.copy()
        for u in sol: bb.push(chess.Move.from_uci(u))
        if not bb.is_checkmate(): return False
        last = chess.Move.from_uci(sol[-1]); q = bb.piece_at(last.to_square)
        if q is None or q.piece_type != chess.QUEEN: return False
        if last.to_square not in ((chess.H7, chess.G7) if me == chess.WHITE else (chess.H2, chess.G2)): return False
        return any(bb.piece_at(s) and bb.piece_at(s).piece_type == chess.BISHOP and bb.piece_at(s).color == me for s in bb.attackers(me, last.to_square))
    return False

def main():
    want = {p[0]: [] for p in P}
    proc = subprocess.Popen(['zstd', '-dc', SRC], stdout=subprocess.PIPE)
    rd = csv.reader(io.TextIOWrapper(proc.stdout, encoding='utf-8'))
    head = next(rd); ix = {h: i for i, h in enumerate(head)}
    for row in rd:
        th = row[ix['Themes']].split(); r = int(row[ix['Rating']])
        if int(row[ix['Popularity']]) < 80 or int(row[ix['NbPlays']]) < 300: continue
        mv = row[ix['Moves']].split()
        if len(mv) > 8: continue
        for p in P:
            if len(want[p[0]]) >= 2000 or not (p[3] <= r <= p[4]): continue
            tag = p[2]
            if tag.startswith('det_'):
                if tag == 'det_greek' and 'sacrifice' not in th: continue
                if tag == 'det_royalfork' and 'fork' not in th: continue
                if tag == 'det_qh7' and not any(x.startswith('mateIn') for x in th): continue
                b = chess.Board(row[ix['FEN']]); b.push(chess.Move.from_uci(mv[0])); me = b.turn
                try:
                    if not detect(tag, b, mv[1:], me): continue
                except Exception: continue
            elif tag not in th: continue
            want[p[0]].append((r, row[ix['PuzzleId']], row[ix['FEN']], mv))
    proc.kill()
    pats = []
    for p in P:
        L = want[p[0]]
        if len(L) < 15: print('skip', p[0], len(L), file=sys.stderr); continue
        L.sort()
        step = max(1, len(L) // PER); pick = L[::step][:PER]   # spread over the rating band, easiest first
        out = []
        for r, pid, fen, mv in pick:
            b = chess.Board(fen); sans = []
            for u in mv:
                m = chess.Move.from_uci(u); sans.append(b.san(m)); b.push(m)
            out.append({'id': pid, 'fen': fen, 'm': sans, 'r': r})
        pats.append({'id': 'pt_' + p[0], 'cat': p[1], 't': {'es': p[5], 'en': p[6]}, 'body': {'es': p[7], 'en': p[8]}, 'p': out})
        print(p[0], len(L), '->', len(out), file=sys.stderr)
    ORDER = ['back', 'rfork', 'smoth', 'greek', 'arab', 'qh7', 'anast', 'dbish', 'boden', 'hook', 'dove', 'epau']   # mates and attacks alternate
    pats.sort(key=lambda x: ORDER.index(x['id'][3:]) if x['id'][3:] in ORDER else 99)
    cats = [{'id': c[0], 't': {'es': c[1], 'en': c[2]}, 'pats': [x['id'] for x in pats if x['cat'] == c[0]]} for c in CATS]
    js = '/* Generated by tools/patrones.py from the Lichess puzzle database (CC0): concrete patterns for the Patrones session. */\nwindow.PATT=' + json.dumps({'cats': cats, 'pats': pats}, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w').write(js)

main()
