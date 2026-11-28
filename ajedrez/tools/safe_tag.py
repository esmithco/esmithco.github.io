"""Nov 28: finish seguras.js for the 'Tus errores repetidos' screen.
 - 'i' rows whose lost piece was NOT already attacked before his move become 'd' (he moved its defender / opened a line to it)
 - safe rows get r[9] = the mistake they LOOK like (decoys for a focused drill): 'm' lands on an attacked square, 'i' saves a piece their
   move attacked, 'd' the moved piece was guarding an attacked piece of his; else ''
 - forks.py rows ('f') are merged in; every row is padded to [fen, prev, move, kind, lostSq, captureSAN, lostValue, real, date, tag/line, dbl]
 - window.MYERR (tools/myerr.py output) is written in front
Usage: python safe_tag.py seguras.js forks.json myerr.json"""
import json,sys,chess,collections
sys.path.insert(0,__file__.rsplit('/',1)[0])
from safe import see,hangs
p=sys.argv[1];s=open(p).read();i=s.index('window.SAFE=');R=json.loads(s[i+12:].rstrip().rstrip(';'))
R=[r for r in R if r[3]!='f']   # rerun-safe
F=json.load(open(sys.argv[2]));ME=json.load(open(sys.argv[3]))
out=[];C=collections.Counter()
for r in R:
  r=(r+['',0])[:11] if len(r)<11 else r
  b=chess.Board(r[0]);me=b.turn;m=b.parse_san(r[2])
  if r[3]=='i':
    sq=chess.parse_square(r[4]);bo=b.copy();bo.turn=not me
    if bo.is_check() or see(bo,sq)<2:r[3]='d'
  if r[3]=='s':
    b2=b.copy();b2.push(m);tag=''
    bo=b.copy();bo.turn=not me;before=[] if bo.is_check() else [q for g,q in hangs(bo,me)]
    if b.piece_at(m.from_square).piece_type in(2,3,4,5) and b2.is_attacked_by(not me,m.to_square):tag='m'
    elif before and m.from_square in before:tag='i'
    elif any(b.is_attacked_by(not me,q) and m.from_square in b.attackers(me,q) for q,pc in b.piece_map().items() if pc.color==me and pc.piece_type in(2,3,4,5) and q!=m.from_square):tag='d'
    r[9]=tag
  C[(r[3],r[9] if r[3]=='s' else '')]+=1;out.append(r)
seen=set(x[0]+x[2] for x in out)
for r in F:
  if r[0]+r[2] in seen:continue
  seen.add(r[0]+r[2]);out.append(r);C[('f','')]+=1
print(C)
open(p,'w').write(s[:s.index('window.')].rstrip()+'\nwindow.MYERR='+json.dumps(ME,separators=(',',':'))+';\nwindow.SAFE='+json.dumps(out,separators=(',',':'))+';\n')
