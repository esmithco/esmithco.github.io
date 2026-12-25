#!/usr/bin/env python3
"""Dec 25 2026 (night) - gives the threat drill its EASY rows back (his words: "most of the time I see nothing").
usage: want_easy.py <first quiere.js (874 rows)> <current quiere.js> <out.json>
The threats that were taken out as 'too easy' (the piece is simply taken, mate in 1) go through want.deep + want_clean.one again: a threat of 2+ points
that a good move stops completely (not even a pawn down)."""
import sys, json, chess, collections
from multiprocessing import Pool
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import want, want_clean
def L(f):
    s = open(f).read(); i = s.index('[['); return json.loads(s[i:s.rindex(']') + 1])
K = lambda r: ' '.join(r[0].split()[:4])
def init(): want.init(); want_clean.E = want.E
def go(c):
    try:
        r = want.deep(c)
        if not r: return None
        return want_clean.one((0, r))[1]
    except Exception as e: return 'ERR %r' % e
if __name__ == '__main__':
    cur = L(sys.argv[2]); have = {K(r) for r in cur}
    C = [[r[0], r[1], r[2], r[9], 200 if r[8] else 0, 0, r[11], 0, '', None, 'y'] for r in L(sys.argv[1]) if r[3] == 'y' and K(r) not in have]
    with Pool(7, init) as p: R = p.map(go, C, chunksize=3)
    err = [r for r in R if isinstance(r, str)]; R = [r for r in R if r and not isinstance(r, str)]
    print(len(C), 'candidates', len(R), 'kept', err[:3]); print(collections.Counter((r[13]['c'], len(r[13]['d'])) for r in R))
    json.dump(R, open(sys.argv[3], 'w'))
