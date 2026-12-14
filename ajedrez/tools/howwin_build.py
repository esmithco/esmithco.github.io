import json,sys,collections
import chess
R=[]
for f in sys.argv[1:-1]:R+=json.load(open(f))
def refine(r):
  if r[6]!='other':return r
  b=chess.Board(r[0]);me=b.turn;m=b.parse_san(r[3][0] if r[3] else r[4][0]);b.push(m)
  if b.is_check():r[6]='chk';return r
  for s in b.attacks(m.to_square):
    p=b.piece_at(s)
    if p and p.color!=me and p.piece_type==chess.QUEEN:r[6]='q';return r
  return r
R=[refine(r) for r in R]
def target(r):
  # what falls: the first piece/pawn of theirs I capture in the line, and how many of mine attack it / theirs defend it right after my move
  b=chess.Board(r[0]);me=b.turn;c=b.copy();sq=None
  for x in r[4]:
    m=c.parse_san(x)
    if c.turn==me and c.is_capture(m) and c.piece_at(m.to_square):sq=m.to_square;tp=c.piece_at(m.to_square).symbol().lower();break
    c.push(m)
  r=r[:11]
  if sq is None:return r+[None,None,0,0]
  m=b.parse_san(r[3][0] if r[3] else r[4][0]);b.push(m)
  p=b.piece_at(sq)
  if not p or p.color==me or p.symbol().lower()!=tp:return r+[chess.square_name(sq),tp,0,0]
  return r+[chess.square_name(sq),tp,len(b.attackers(me,sq)),len(b.attackers(not me,sq))]
R=[target(r) for r in R]
# dedupe by board
seen=set();out=[]
for r in sorted(R,key=lambda r:(-r[7],-int(r[8]))):
  k=' '.join(r[0].split()[:4])
  if k in seen:continue
  seen.add(k);out.append(r)
print(len(out),'rows; missed',sum(r[7] for r in out),collections.Counter(r[6] for r in out),collections.Counter(r[5] for r in out))
hdr='/* ¿Cómo lo ganas? — tools/howwin.py over his rapid games (Stockfish depth 16). Rows: [fen, prevFen, lastSan, answers, pv, gain, tag, missed, date, eval, hisSan, target square, target piece, my attackers, their defenders (right after the move)] */\n'
open(sys.argv[-1],'w').write(hdr+'window.HOWWIN='+json.dumps(out,separators=(',',':'),ensure_ascii=False)+';\n')
