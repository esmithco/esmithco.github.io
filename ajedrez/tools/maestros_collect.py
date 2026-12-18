# Collect master games (Lichess masters explorer, OTB 2200+) that follow Esmith's repertoire.
# Output: games.json = [{op, side, id, white, black, wr, br, year, winner, pgn}]
import json, time, urllib.request, urllib.parse, chess, chess.pgn, io, sys

rep = json.load(open('rep.json'))
UA = {'User-Agent': 'chess-trainer-script'}

import subprocess
def get(url):
    for k in range(4):
        r = subprocess.run(['curl', '-s', '-m', '25', '-A', 'chess-trainer-script', '-w', '\n%{http_code}', url], capture_output=True, text=True)
        body, _, code = r.stdout.rpartition('\n')
        if code == '200': return body
        time.sleep(60 if code == '429' else 3)
    return None

games = {}
for op, R in rep.items():
    side = R['side']
    core = R['core'] or [l['i'] for l in R['lines'] if not l['off']][:10]
    order = core + [l['i'] for l in R['lines'] if not l['off'] and l['i'] not in core]
    seen_pos = set(); per = 0
    for li in order:
        if per >= 70: break
        moves = R['lines'][li]['moves']
        b = chess.Board(); ucis = []
        for ply, san in enumerate(moves):
            try: m = b.parse_san(san)
            except Exception: break
            ucis.append(m.uci()); b.push(m)
            if ply + 1 < 8 or (ply + 1) % 2: continue
            key = b.board_fen() + b.turn.__str__()
            if key in seen_pos: continue
            seen_pos.add(key)
            q = get('https://explorer.lichess.ovh/masters?' + urllib.parse.urlencode({'play': ','.join(ucis), 'topGames': 15, 'moves': 0}))
            time.sleep(1.1)
            if not q: continue
            d = json.loads(q)
            for g in d.get('topGames', []):
                if g['id'] in games: continue
                me = g['white'] if side == 'w' else g['black']
                win = g.get('winner')
                if win and win != ('white' if side == 'w' else 'black'): continue   # his side won or drew
                games[g['id']] = {'op': op, 'side': side, 'id': g['id'], 'white': g['white']['name'], 'black': g['black']['name'],
                                  'wr': g['white'].get('rating'), 'br': g['black'].get('rating'), 'year': g.get('year'), 'winner': win, 'line': li}
                per += 1
        print(op, li, per, file=sys.stderr, flush=True)
json.dump(list(games.values()), open('ids.json', 'w'))
print('ids', len(games), file=sys.stderr)
out = []
for g in games.values():
    p = get('https://explorer.lichess.ovh/masters/pgn/' + g['id']); time.sleep(1.1)
    if p: g['pgn'] = p; out.append(g)
json.dump(out, open('games.json', 'w'))
print('pgns', len(out), file=sys.stderr)
