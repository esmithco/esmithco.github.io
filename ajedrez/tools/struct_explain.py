"""Per-position explanations for estructuras.js (Dec 7: the generic lesson sentences were wrong for many positions —
'two guards against two attackers' when e4 had 1 guard and 2 attackers, 'king safe' with the king on e1).
Every row gets r[12] = {es, en} built only from facts checked on the board and with Stockfish (depth 18)."""
import json, sys, chess, chess.engine
V = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}
PN = {chess.PAWN: ('peón', 'pawn'), chess.KNIGHT: ('caballo', 'knight'), chess.BISHOP: ('alfil', 'bishop'),
      chess.ROOK: ('torre', 'rook'), chess.QUEEN: ('dama', 'queen'), chess.KING: ('rey', 'king')}
def bal(b, me): return sum(V[p.piece_type] * (1 if p.color == me else -1) for p in b.piece_map().values())
def mat(n, lang):
    es = {1: 'un peón', 2: 'dos peones', 3: 'una pieza', 4: 'una pieza y un peón', 5: 'una torre', 6: 'una torre y un peón', 9: 'la dama'}
    en = {1: 'a pawn', 2: 'two pawns', 3: 'a piece', 4: 'a piece and a pawn', 5: 'a rook', 6: 'a rook and a pawn', 9: 'the queen'}
    d = es if lang == 'es' else en
    return d.get(n, ('%d puntos de material' if lang == 'es' else '%d points of material') % n)
E = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); E.configure({'Threads': 6})
def an(b, d=18):
    r = E.analyse(b, chess.engine.Limit(depth=d)); return r['score'].pov(b.turn).score(mate_score=10000), r.get('pv', [])
def sans(b, mv):
    b = b.copy(); o = []
    for m in mv: o.append(b.san(m)); b.push(m)
    return o
def effects(b, m, me):
    """what a move does at once: check, capture, new attacks on pieces worth 3+ (or undefended)"""
    es, en = [], []
    if b.is_capture(m):
        p = b.piece_at(m.to_square) or chess.Piece(chess.PAWN, not me)
        es.append('se come su ' + PN[p.piece_type][0]); en.append('takes their ' + PN[p.piece_type][1])
    a = b.copy(); a.push(m)
    if a.is_check(): es.append('da jaque'); en.append('gives check')
    before = set(s for s in chess.SQUARES if b.piece_at(s) and b.piece_at(s).color != me and b.is_attacked_by(me, s))
    for s in a.attacks(m.to_square):
        p = a.piece_at(s)
        if p and p.color != me and p.piece_type != chess.KING and s not in before and (V[p.piece_type] >= 3 or not a.is_attacked_by(not me, s)):
            es.append('ataca su %s de %s' % (PN[p.piece_type][0], chess.square_name(s))); en.append('attacks their %s on %s' % (PN[p.piece_type][1], chess.square_name(s)))
    if b.piece_at(m.from_square).piece_type == chess.KING and b.is_castling(m):
        es.append('pone tu rey a salvo'); en.append('puts your king safe')
    return es[:2], en[:2]
def kingloses(b0, line, me):
    """in this line, does a check of mine make their king move (so it can no longer castle)?"""
    b = b0.copy(); opp = not me
    if not (b.has_kingside_castling_rights(opp) or b.has_queenside_castling_rights(opp)): return None
    for i, m in enumerate(line[:6]):
        was = b.is_check(); mover = b.turn
        if mover == opp and was and b.piece_at(m.from_square).piece_type == chess.KING and not b.is_castling(m): return i
        b.push(m)
    return None
def settle(b, pv, n=6, cap=10):
    """play the line n plies, then on while the last move was a capture (a trade is counted when it is over)"""
    b = b.copy(); last = False
    for i, m in enumerate(pv):
        if i >= cap or (i >= n and not last): break
        last = b.is_capture(m); b.push(m)
    return b
def kickcheck(p, me):
    """a check that leaves their king only king moves (so it loses castling), about as good as the best move"""
    opp = not me
    if not (p.has_kingside_castling_rights(opp) or p.has_queenside_castling_rights(opp)): return None
    sb, _ = an(p, 16)
    for m in list(p.legal_moves):
        if not p.gives_check(m): continue
        q = p.copy(); q.push(m)
        if all(q.piece_at(r.from_square).piece_type == chess.KING and not q.is_castling(r) for r in q.legal_moves):
            sc, _ = an(q, 16)
            if -sc >= sb - 40: return p.san(m)
    return None
def uncastled(b, me):
    k = b.king(me); return k in (chess.E1, chess.E8) and (b.has_kingside_castling_rights(me) or b.has_queenside_castling_rights(me))
def breakwhy(b0, m, me, lid):
    """a pawn break: who can take on that square, and what happens then"""
    sq = m.to_square; b = b0.copy(); b.push(m); n = chess.square_name(sq); es, en = [], []
    caps = [x for x in b.legal_moves if x.to_square == sq and b.is_capture(x)]
    atk, grd = len(b.attackers(not me, sq)), len(b.attackers(me, sq))
    if not caps:
        es.append('Nadie puede tomar en %s.' % n); en.append('Nothing can take on %s.' % n)
    else:
        scored = []
        for x in caps:
            c = b.copy(); c.push(x); s, pv = an(c, 22); scored.append((s, x, pv))
        scored.sort(key=lambda t: -t[0])   # my score after their capture: their most annoying capture first
        scored.sort(key=lambda t: t[0])
        if atk > grd:
            es.append('Lo atacan %d y lo cuida%s %d, pero va:' % (atk, 'n' if grd > 1 else '', grd)); en.append('%d attackers, %d guard%s, but it works:' % (atk, grd, 's' if grd > 1 else ''))
        for s, x, pv in scored[:2]:
            c = b.copy(); xs = c.san(x); c.push(x)
            if not pv: continue
            y = pv[0]; ln = sans(c, pv[:6]); kl = kingloses(c, pv, me)
            d = bal(settle(c, pv), me) - bal(b0, me)
            kc = None
            if d < 0 and kl is None and len(pv) >= 2:
                p = c.copy(); p.push(pv[0]); p.push(pv[1]); kc = kickcheck(p, me)
            if kc: show = ln[:2]
            else: show = ln[:kl + 1] if kl is not None else (ln[:3] if d < 0 else ln[:1])
            t_es = 'Si …%s, %s' % (xs, ' '.join(show)); t_en = 'If …%s, %s' % (xs, ' '.join(show))
            if kc: t_es += ' y %s: das %s, pero su rey pierde el enroque' % (kc, mat(-d, 'es')); t_en += ' and %s: you give %s, but their king loses castling' % (kc, mat(-d, 'en'))
            elif kl is not None:
                if d < 0: t_es += ': das %s, pero su rey ya no puede enrocar' % mat(-d, 'es'); t_en += ': you give %s, but their king can no longer castle' % mat(-d, 'en')
                else: t_es += ': su rey ya no puede enrocar'; t_en += ': their king can no longer castle'
            elif c.is_capture(y) and d >= 0: t_es += ' y recuperas el material'; t_en += ' and you win the material back'
            elif d >= 0: t_es += ' y el material queda igual'; t_en += ' and the material stays even'
            else: t_es += ': das %s, pero tu posición sigue bien' % mat(-d, 'es'); t_en += ': you give %s, but your position stays fine' % mat(-d, 'en')
            # the natural recapture on the same square, when it is a mistake
            for z in c.legal_moves:
                if z.to_square == sq and c.is_capture(z) and z != y:
                    c2 = c.copy(); zs = c2.san(z); c2.push(z); s2, pv2 = an(c2, 16)
                    if -s2 <= s - 150 and pv2:
                        dn = bal(settle(c2, pv2), me) - bal(b0, me)
                        if d - dn >= 2:
                            t_es += ' (no %s?: %s y pierdes %s)' % (zs, c2.san(pv2[0]), mat(d - dn, 'es')); t_en += ' (not %s?: %s and you lose %s)' % (zs, c2.san(pv2[0]), mat(d - dn, 'en'))
                        else:
                            t_es += ' (%s es peor: %+.1f en vez de %+.1f)' % (zs, -s2 / 100, s / 100); t_en += ' (%s is worse: %+.1f instead of %+.1f)' % (zs, -s2 / 100, s / 100)
                        break
            es.append(t_es + '.'); en.append(t_en + '.')
    return es, en
def run(path):
    s = open(path).read(); i = s.index('SPLAN=') + 6; D = json.loads(s[i:].rstrip().rstrip(';'))
    for L in D:
        for r in L['ex']:
            if '--missing' in sys.argv and len(r) > 12 and r[12]: continue   # only rows without an explanation yet
            b = chess.Board(r[0]); me = b.turn; kind = r[2]
            m = b.parse_san(r[3][0]); ms = r[3][0]; es, en = [], []
            if kind in ('now', 'after'):
                if kind == 'now' and L['id'] in ('pyr', 'chain') and b.piece_at(m.from_square).piece_type == chess.PAWN:
                    e1, e2 = breakwhy(b, m, me, L['id']); es += e1; en += e2
                else:
                    fe, fn = effects(b, m, me)
                    if fe: es.append('%s %s.' % (ms, ' y '.join(fe))); en.append('%s %s.' % (ms, ' and '.join(fn)))
                    if not (fe and kind == 'after'): es.append(L['whyNow' if kind == 'now' else 'whyAfter']['es'])
                    if not (fe and kind == 'after'): en.append(L['whyNow' if kind == 'now' else 'whyAfter']['en'])
                if L['id'] in ('pyr', 'chain') and uncastled(b, me):
                    bl = r[6].split()
                    if any(x.startswith('O-O') for x in bl[:6:2]):
                        es.append('Tu rey sigue en el centro: enroca justo después.'); en.append('Your king is still in the center: castle right after.')
                    else:
                        es.append('Ojo: tu rey sigue en el centro.'); en.append('Careful: your king is still in the center.')
            else:   # not yet: what goes wrong with the plan move, then what to play instead
                p = b.parse_san(r[5]); pl = r[7].split()
                c = b.copy(); line = []
                for x in pl[:5]:
                    try: mm = c.parse_san(x)
                    except Exception: break
                    line.append(x); c.push(mm)
                if r[10] is not None and r[10] <= -1:
                    k = 3 if len(line) >= 3 else len(line)
                    es.append('Con %s: %s y pierdes %s.' % (r[5], ' '.join(line[1:k]), mat(-r[10], 'es'))); en.append('With %s: %s and you lose %s.' % (r[5], ' '.join(line[1:k]), mat(-r[10], 'en')))
                else:
                    es.append('Con %s, tras %s tu posición baja de %+.1f a %+.1f.' % (r[5], ' '.join(line[1:3]), r[8] / 100, r[9] / 100))
                    en.append('With %s, after %s your position drops from %+.1f to %+.1f.' % (r[5], ' '.join(line[1:3]), r[8] / 100, r[9] / 100))
                if b.is_castling(m): es.append('Primero enroca.'); en.append('Castle first.')
                else:
                    fe, fn = effects(b, m, me)
                    es.append('Primero %s%s.' % (ms, (': ' + ' y '.join(fe)) if fe else '')); en.append('First %s%s.' % (ms, (': ' + ' and '.join(fn)) if fn else ''))
            if len(r) < 13: r += [None] * (13 - len(r))
            r[12] = {'es': ' '.join(es), 'en': ' '.join(en)}   # keeps r[13] (struct_wait_apply.py)
            print(L['id'], kind, ms, '|', r[12]['es'], flush=True)
    open(path, 'w').write(s[:i] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n')
if __name__ == '__main__':
    run(sys.argv[1]); E.quit()
