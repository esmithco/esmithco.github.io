import json, chess, statistics as st
from collections import Counter
R = json.load(open('eng.json'))
V = {1:1,2:3,3:3,4:5,5:9,6:0}
def mat(fen, col):
    b = chess.Board(fen); return sum(V[p.piece_type]*(1 if p.color==col else -1) for p in b.piece_map().values())
def typ(fen):
    b = chess.Board(fen); ps = [p.piece_type for p in b.piece_map().values() if p.piece_type not in (1,6)]
    if not ps: return 'peones'
    if 5 in ps: return 'damas'
    if set(ps) == {4}: return 'torres'
    if set(ps) <= {2,3}: return 'menores'
    return 'torre+menor'
def sc(L): return round(100*sum(1 if r['res']=='W' else .5 if r['res']=='D' else 0 for r in L)/max(1,len(L)))
esc = []; stay = []; Ws = []
for g in R:
    col = g['me'] == 'w'; P = g['p']; me = lambda cp: cp if col else -cp
    e0 = me(P[0]['cp'])
    g['e0'] = e0
    if e0 < 200: continue
    Ws.append(g)
    if g['res'] == 'W': continue
    hit = None
    for i in range(len(P)-1):
        p = P[i]
        if p['w'] != col: continue
        bef, aft = me(p['cp']), me(P[i+1]['cp'])
        if bef >= 200 and aft < 100: hit = (i, bef, aft); break
    if not hit: stay.append(g); continue
    i, bef, aft = hit; p = P[i]
    m0 = mat(p['fen'], col); m2 = mat(P[min(i+2, len(P)-1)]['fen'], col); m4 = mat(P[min(i+4, len(P)-1)]['fen'], col)
    b = chess.Board(p['fen']); mv = b.parse_san(p['san']); pc = b.piece_at(mv.from_square).piece_type
    kind = 'mate' if aft <= -9000 else ('pieza' if min(m2, m4) - m0 <= -2 else ('peón' if min(m2, m4) - m0 <= -1 else 'sin material'))
    esc.append({'url': g['url'], 'res': g['res'], 'how': g['how'], 'kind': kind, 'bef': bef, 'aft': aft, 'clk': p['clk'], 'sp': p['sp'], 'san': p['san'],
                'pc': 'PNBRQK'[pc-1], 'typ': typ(p['fen']), 'mv': (i)//2, 'fen': p['fen']})
print('entered >= +2 (engine):', len(Ws), 'score', sc(Ws), 'W/D/L', Counter(g['res'] for g in Ws))
print('not won:', len(esc)+len(stay), '| stayed >= +1 to the end:', len(stay), Counter(g['how'] for g in stay))
print('escaped:', len(esc), Counter(e['kind'] for e in esc))
print('  result after escape', Counter((e['res'], e['how']) for e in esc).most_common(6))
print('  his clock at the escape move (s): median', round(st.median([e['clk'] for e in esc if e['clk'] is not None])), '| < 60 s:', sum(1 for e in esc if e['clk'] is not None and e['clk'] < 60), '| >= 180 s:', sum(1 for e in esc if e['clk'] and e['clk'] >= 180))
print('  time spent on that move: median', round(st.median([e['sp'] for e in esc if e['sp'] is not None])), '| < 5 s:', sum(1 for e in esc if e['sp'] is not None and e['sp'] < 5))
print('  piece moved', Counter(e['pc'] for e in esc), '| endgame type', Counter(e['typ'] for e in esc))
print('  moves after entry: median', st.median([e['mv'] for e in esc]))
# drift: how long until escape vs how much clock he used in the endgame
tw = []; to = []
for g in Ws:
    col = g['me']=='w'
    for p in g['p'][:-1]:
        if p['sp'] is None: continue
        (tw if p['w']==col else to).append(p['sp'])
print('seconds per move in these endgames: him', round(st.mean(tw),1), 'opp', round(st.mean(to),1), '| his moves > 20 s:', sum(1 for x in tw if x>20), 'of', len(tw))
# equal endgames
Eq = [g for g in R if -60 <= g.get('e0', 0) <= 60] if False else []
for g in R:
    col = g['me']=='w'; g['e0'] = (g['p'][0]['cp'] if col else -g['p'][0]['cp'])
Eq = [g for g in R if -60 <= g['e0'] <= 60]
print('\nequal endgames (±0.6):', len(Eq), 'score', sc(Eq), Counter(g['res'] for g in Eq))
bl = Counter()
for g in Eq:
    col = g['me']=='w'; P = g['p']; me = lambda cp: cp if col else -cp
    for i in range(len(P)-1):
        if P[i]['w'] != col: continue
        bef, aft = me(P[i]['cp']), me(P[i+1]['cp'])
        if bef >= -100 and bef - aft >= 200:
            m0 = mat(P[i]['fen'], col); m2 = mat(P[min(i+2,len(P)-1)]['fen'], col); m4 = mat(P[min(i+4,len(P)-1)]['fen'], col)
            bl['mate' if aft<=-9000 else 'pieza' if min(m2,m4)-m0<=-2 else 'peón' if min(m2,m4)-m0<=-1 else 'sin material'] += 1; break
print('  first big slip in equal endgames:', bl)
json.dump(esc, open('esc.json','w'), ensure_ascii=False)
