# How often do people of his level blunder in ONE move, and punish it in one move? (Jan 1, 2027: "the bot plays much weaker, people at 1400 almost never
# blunder in one move"). Reads the analysed games (ev = evaluation from HIS side after each ply, sans) and prints the numbers humanPick (app.js) must match.
#   python3 tools/rival.py ~/ChessOUT-datos/transferencia/all.json
import json,os,sys,chess,collections
from multiprocessing import Pool
V={1:1,2:3,3:3,4:5,5:9,6:100}
def see(b,sq):
    p=b.piece_at(sq);A=[m for m in b.legal_moves if m.to_square==sq] if p else []
    if not A:return 0
    m=min(A,key=lambda m:V[b.piece_type_at(m.from_square)]);b.push(m);v=max(0,V[p.piece_type]-see(b,sq));b.pop();return v
def gain(b,m):
    g=V[b.piece_type_at(m.to_square)];b.push(m);g-=see(b,m.to_square);b.pop();return g
def free(b):return max([gain(b,m) for m in b.legal_moves if b.is_capture(m) and not b.is_en_passant(m)] or [0])
def one(g):
    R=collections.Counter();b=chess.Board();me=g['me']=='w';ev=g['ev']
    for i,s in enumerate(g['sans']):
        try:m=b.parse_san(s)
        except Exception:break
        w='him' if b.turn==me else 'rival'
        if i>=14 and i+1<len(ev) and None not in(ev[i],ev[i+1]) and abs(ev[i])<=400:   # level positions, from move 8 on
            drop=(1 if w=='him' else -1)*(ev[i]-ev[i+1]);R[w,'n']+=1
            if free(b)>=2:
                R[w,'chance']+=1;cap=b.is_capture(m) and not b.is_en_passant(m)
                if cap and gain(b,m)>=2:R[w,'took']+=1
                elif drop<100:R[w,'as good']+=1
            b.push(m);f=free(b);b.pop();R[w,'one move']+=f>=2 and drop>=150;R[w,'>=2']+=drop>=200;R[w,'>=1']+=drop>=100
        b.push(m)
    return R
if __name__=='__main__':
    A=json.load(open(os.path.expanduser(sys.argv[1])));A=A if isinstance(A,list) else list(A.values());A=[g for g in A if 1300<=int(g['oelo'])<=1550]
    with Pool(6) as p:T=sum(p.imap_unordered(one,A,chunksize=8),collections.Counter())
    print(len(A),'games')
    for w in('rival','him'):
        n=T[w,'n'];c=T[w,'chance'];print('%-6s mistakes >=1 %.1f%%  >=2 %.1f%%  gives away in one move %.1f%% | takes what is free %.0f%%, something as good %.0f%%'%(w,100*T[w,'>=1']/n,100*T[w,'>=2']/n,100*T[w,'one move']/n,100*T[w,'took']/c,100*T[w,'as good']/c))
