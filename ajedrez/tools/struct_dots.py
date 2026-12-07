"""Dec 7: the per-position explanations (r[12]) put '…' on the wrong moves when he is Black ("Si …exf6, Qxf6" should be
"Si exf6, …Qxf6") and left Black's moves without '…' when he is White ("tras Nb4 cxb4"). This re-marks every move in r[12]:
who plays it is read from the sentence (Si/If X = theirs, Con/With/Primero/First/(X es peor = mine, a run of moves alternates),
then Black's moves get '…'. Square names after 'de'/'on'/'of' are left alone.  usage: struct_dots.py <estructuras.js>"""
import json, re, sys
SAN = re.compile(r'…?(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8](?:=[QRBN])?)[+#]?(?![\w])')
THEIRS = ('Si ', 'If ', 'tras ', 'after ', ': ')
MINE = ('Con ', 'With ', 'Primero ', 'First ', '(', 'no ', 'not ', 'y ', 'and ', 'then ', 'luego ')
SQ = ('de ', 'on ', 'of ', 'en ', 'in ')

def fix(text, me_black):
    out = []; last = 0; side = None; prev_end = None
    for m in SAN.finditer(text):
        pre = text[last:m.start()]
        before = text[max(0, m.start() - 8):m.start()]
        if re.search(r'(?:^|[^\w])(?:de|on|of|en|in) $', before):
            out.append(pre + m.group(0)); last = m.end(); prev_end = None; continue
        if prev_end is not None and text[prev_end:m.start()] in (' ', ', '):
            side = 'opp' if side == 'me' else 'me'          # a run of moves alternates
        elif any(before.endswith(w) for w in THEIRS): side = 'opp'
        else: side = 'me'
        if before.endswith('?: ') or before.endswith('?:'): side = 'opp'
        mv = m.group(0).lstrip('…')
        black = (side == 'me') == me_black
        out.append(pre + ('…' if black else '') + mv); last = m.end(); prev_end = m.end()
    out.append(text[last:])
    return ''.join(out)

if __name__ == '__main__':
    p = sys.argv[1]; s = open(p).read(); i = s.index('SPLAN=') + 6; S = json.loads(s[i:].rstrip().rstrip(';'))
    for L in S:
        for r in L['ex']:
            if len(r) > 12 and r[12]:
                mb = r[0].split()[1] == 'b'
                r[12] = {k: fix(v, mb) for k, v in r[12].items()}
                # 'that pawn ending is yours' only when it really is (eval of the trade >= +1.5); else it is just the best option
                if L['id'] == 'pend' and r[2] == 'now' and (r[8] or 0) < 150:
                    r[12]['es'] = r[12]['es'].replace('Ese final de peones es tuyo: cambia.', 'Cambia: es lo mejor que tienes aquí.')
                    r[12]['en'] = r[12]['en'].replace('That pawn ending is yours: trade.', 'Trade: it is the best you have here.')
    open(p, 'w').write(s[:i] + json.dumps(S, ensure_ascii=False, separators=(',', ':')) + ';\n')
