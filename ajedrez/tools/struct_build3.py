"""Dec 7 (more 'yes, now' positions): replaces the rows of every lesson in estructuras.js with candidates from struct_deep.py's
deep.json (all his rapid games since 2024), keeping each lesson's texts, theory and questions. Only now/not rows (no 'after').
Picks generously (struct_wait_apply.py then keeps 'now' rows only when waiting costs >= 50 cp, and caps 6 per kind).
Order: his misses first, newest first; at most 2 positions per game; fair positions (|eval| <= 2.5); a 'not' must not be an
unrelated big blunder (material after the plan line > -5).
usage: struct_build3.py <estructuras.js> <deep.json>  (then: struct_wait.py, struct_wait_apply.py, struct_explain.py, struct_dots.py)"""
import json, re, sys, datetime
WANT = {'now': 40, 'not': 16}   # Dec 7 (later): more 'now' candidates, struct_wait_apply.py keeps only the clear ones (waiting costs >= 1.5)
def pv(x): return ' '.join(t for t in re.sub(r'\d+\.(\.\.)?', ' ', x or '').split())
def day(e):
    e = str(e)
    return '%s-%s-%s' % (e[:4], e[4:6], e[6:8]) if len(e) == 8 else datetime.date.fromtimestamp(int(e)).isoformat()

if __name__ == '__main__':
    path = sys.argv[1]; s = open(path).read(); i = s.index('SPLAN=') + 6; S = json.loads(s[i:].rstrip().rstrip(';'))
    D = [x for a in sys.argv[2:] for x in json.load(open(a))]   # several deep files (e.g. the London break seen from his opponents' games: x['opp'])
    for L in S:
        rows = [x for x in D if x['les'] == L['id'] and x['kind'] in WANT and abs(x['ev']) <= 250
                and not (x['kind'] == 'not' and (x.get('matPlan') or 0) <= -5)]
        key = lambda x: (bool(x.get('opp')) or x['playedSan'] in x['ansSan'], -int(str(x['end']).replace('-', '')))
        pick = []; games = {}; seen = set()
        for kind in WANT:
            n = 0
            for x in sorted([r for r in rows if r['kind'] == kind], key=key):
                fk = ' '.join(x['fen'].split()[:4])
                if n >= WANT[kind] or games.get(x['url'], 0) >= 2 or fk in seen: continue
                games[x['url']] = games.get(x['url'], 0) + 1; seen.add(fk); pick.append(x); n += 1
        L['ex'] = [[x['fen'], x['prev'], x['kind'], x['ansSan'], None if x.get('opp') else x['playedSan'], x.get('planSan'), pv(x['pvBest']), pv(x.get('pvPlan')),
                    x['ev'], x.get('evPlan'), x.get('matPlan'), x.get('src') or day(x['end'])] for x in pick]   # r[11] = 'lichess' for Lichess Elite games
        print(L['id'], sum(1 for r in L['ex'] if r[2] == 'now'), 'now', sum(1 for r in L['ex'] if r[2] == 'not'), 'not')
    open(path, 'w').write(s[:i] + json.dumps(S, ensure_ascii=False, separators=(',', ':')) + ';\n')
