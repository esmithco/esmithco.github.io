"""porque.js = for each position: best move, its eval and line, and every analysed move with eval, line and a reason code.
   python3 why_build.py ana.json ../porque.js   (ana.json from why_ana.py over why_export.js's positions)"""
import json,sys,collections
sys.path.insert(0,__import__('os').path.dirname(__file__))
from why_reason import reason
d=json.load(open(sys.argv[1]));W={};C=collections.Counter()
st=lambda p:[x.split('.')[-1] for x in p]
for o in d:
    if not o['m']:continue
    ms=sorted(o['m'].items(),key=lambda kv:-kv[1][0]);best,(cpb,pvb)=ms[0];pvb=st(pvb)
    M={}
    for san,(cp,pv) in ms:
        pv=st(pv)
        try:r=['best'] if san==best else reason(o['fen'],best,cpb,pvb,san,cp,pv)
        except Exception as e:r=['eval']
        C[r[0]]+=1;M[san]=[cp,' '.join(pv[:8])]+r
    W[' '.join(o['fen'].split(' ')[:4])]=[best,cpb,' '.join(pvb[:8]),M]
s=json.dumps(W,ensure_ascii=False,separators=(',',':'))
open(sys.argv[2],'w').write('/* porque.js: why each analysed move is worse than the best one (tools/why_build.py). Stockfish depth 18, 8 moves + the\n   exercise\'s own moves, for Solo una jugada, Aprende planes and Cambios. Row: [best, cp best (side to move), best line,\n   {move: [cp, line, reason code, args...]}]. */\nwindow.WHY='+s+';\n')
print(len(W),len(s)//1024,'KB',C)
