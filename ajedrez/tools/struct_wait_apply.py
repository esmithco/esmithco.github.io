"""Applies struct_wait.py's measurements to estructuras.js (Dec 7, "yes now / not yet, and why"):
  - drops the 'after' rows (they were not a yes/no decision);
  - keeps a 'now' row only when preparing first costs >= GAP cp (the break is clearly the move);
  - 'not' rows stay (the break is already >= 1 pawn worse there);
  - adds r[13] = {g, w:{es,en}, p, pl, sp}: what happens with the other option, the preparing move and its line.
usage: struct_wait_apply.py <estructuras.js> <wait.json>"""
import json, sys, chess
GAP = 150   # Dec 7 (later, "if I don't follow the line it stays the same — how do I learn when to break?"): a 'now' row needs waiting to cost >= 1.5 pawns (was 0.5)
NOT_GAP = 150   # a 'not' row: the break costs >= 1.5 pawns or loses >= 2 points of material
MAXK = 6   # per lesson and kind, in the order the rows come (his misses first, newest first)

def ev(cp):
    if cp is None: return '?'
    if abs(cp) >= 9000: return 'mate' if cp > 0 else '-mate'
    return '%+.1f' % (cp / 100)

def opp(san, me_white):
    return san if not me_white else '…' + san

if __name__ == '__main__':
    path = sys.argv[1]; s = open(path).read(); i = s.index('SPLAN=') + 6; S = json.loads(s[i:].rstrip().rstrip(';'))
    W = {(x['li'], x['k']): x for x in json.load(open(sys.argv[2]))}
    for li, L in enumerate(S):
        keep = []
        nclear = sum(1 for k, r in enumerate(L['ex']) if r[2] == 'now' and (li, k) in W and W[(li, k)]['pb'] - W[(li, k)]['sp'] >= GAP)
        fb_ok = nclear < 2
        for k, r in enumerate(L['ex']):
            x = W.get((li, k))
            if r[2] == 'after' or not x: continue
            mew = ' w ' in r[0]
            r = r[:13] + [None] * (14 - len(r[:13]))
            rep = opp(x['reply'], mew) if x.get('reply') else ''
            plan, prep = (x['plan'], x['prep']) if mew else ('…' + x['plan'], '…' + x['prep'])
            if r[2] == 'now':
                gap = x['pb'] - x['sp']
                b0 = chess.Board(r[0]); pmv = b0.parse_san(x['plan']); qmv = b0.parse_san(x['prep'])
                if qmv.to_square == pmv.to_square: continue          # the 'other' move is the same plan with another piece (Rec1 vs Rac1)
                selfmade = qmv.from_square == pmv.from_square         # the break 'can no longer be played' only because he moved that piece
                gone = x.get('pq') is None and 'bq' in x and not selfmade
                concrete = 'bq' in x and (gone or (x.get('pq') is not None and x['bq'] - x['pq'] >= 80))   # waiting really kills the break
                if gap < GAP and not (gap >= 120 and fb_ok): continue   # a lesson with < 2 clear 'now' rows may take 1.2+ ones
                if gap > 400: continue          # waiting loses 3+ pawns: that is a tactic (take back the piece), not a plan decision
                if gone:
                    es = '¿Y si esperas y juegas %s? %s y %s ya no se puede jugar.' % (prep, rep, plan)
                    en = 'What if you wait and play %s? %s and %s is no longer possible.' % (prep, rep, plan)
                elif x.get('pq') is not None and x['bq'] - x['pq'] >= 80:
                    es = '¿Y si esperas y juegas %s? %s y %s ya no funciona.' % (prep, rep, plan)
                    en = 'What if you wait and play %s? %s and %s no longer works.' % (prep, rep, plan)
                else:
                    es = '¿Y si esperas y juegas %s? %s y pierdes tiempo.' % (prep, rep)
                    en = 'What if you wait and play %s? %s and you lose time.' % (prep, rep)
                es += ' Esperar te deja en %s; %s ya, en %s.' % (ev(x['sp']), plan, ev(x['pb']))
                en += ' Waiting leaves you at %s; %s now, at %s.' % (ev(x['sp']), plan, ev(x['pb']))
                r[13] = {'g': gap, 'w': {'es': es, 'en': en}, 'p': x['prep'], 'pl': x['prepLine'], 'sp': x['sp']}
            else:
                if x['best'] - x['pb'] < NOT_GAP and (r[10] if r[10] is not None else 0) > -2: continue
                es = en = ''
                if x.get('pq') is not None and x['bq'] - x['pq'] <= 30:
                    es = 'Después de %s %s, %s ya funciona.' % (prep, rep, plan)
                    en = 'After %s %s, %s works.' % (prep, rep, plan)
                r[13] = {'g': x['best'] - x['pb'], 'w': {'es': es, 'en': en} if es else None, 'p': x['prep'], 'pl': x['prepLine'], 'sp': x['best']}
            keep.append(r)
        kept = []
        for kind in ('now', 'not'):
            kept += [r for r in keep if r[2] == kind][:MAXK]
        L['ex'] = [r for r in keep if r in kept]
        keep = L['ex']
        print(L['id'], len(keep), sum(1 for r in keep if r[2] == 'now'), sum(1 for r in keep if r[2] == 'not'))
    open(path, 'w').write(s[:i] + json.dumps(S, ensure_ascii=False, separators=(',', ':')) + ';\n')
