# When does the material really go? (v529, Dec 30: "you say I lose a pawn, but it is 4, 5, 6 moves later, with moves all over the board; my opponents
# don't see that"). ~/ChessOUT-datos/castigo.py on his 603 games: a pawn that falls with their 4th move or later is really gone in 27 % of the games
# (46 % when it falls at once; 11 % is the base rate when nothing was wrong). Rule: a pawn counts only when it goes with their 1st or 2nd move,
# two points or more with their 1st, 2nd or 3rd; mate within 3 moves.
import chess
V={1:1,2:3,3:3,4:5,5:9,6:0}
def bal(b,me):return sum(V[p.piece_type]*(1 if p.color==me else -1) for p in b.piece_map().values())
def trace(b,line,me):
    """balance after each ply; a capture that is taken back at once counts with its answer (a queen trade in the middle of the line is not 'winning a queen')"""
    c=b.copy(stack=False);T=[bal(c,me)];Q=[None]
    def go(m):x=c.is_capture(m);c.push(m);T.append(bal(c,me));Q.append(m.to_square if x else None)
    for s in line:
        try:go(c.parse_san(s))
        except Exception:break
    # a stored line may stop right after a capture: finish what is simply taken back on that square (cheapest piece, only when it pays)
    for _ in range(4):
        if Q[-1] is None or c.is_game_over():break
        R=[m for m in c.legal_moves if m.to_square==Q[-1]]
        if not R:break
        own=lambda m:V[c.piece_type_at(m.from_square)] or 10;m=min(R,key=own);won=V[c.piece_type_at(Q[-1])];d=c.copy();d.push(m)
        if own(m)>won and any(z.to_square==Q[-1] for z in d.legal_moves):break
        go(m)
    for i in range(len(T)-2,0,-1):
        if Q[i] is not None and Q[i]==Q[i+1]:T[i]=T[i+1]
    return T,c
def loss(b,line,me,base=None):
    """b = after his move, they are to move. -> (points lost at the end, ply from which he is a pawn down for good, ply from which he is 2+ down for good, mated); 1 = their next move, 99 = never"""
    T,c=trace(b,line,me);base=T[0] if base is None else base;f=lambda k:next((i for i in range(len(T)) if all(x<=base-k for x in T[i:])),99)
    if c.is_checkmate() and c.turn==me:return 99,len(T)-1,len(T)-1,True
    return base-T[-1],f(1),f(2),False
def visible(b,line,me,base=None):
    n,p1,p2,m=loss(b,line,me,base);return p1<=5 if m else p1<=3 or p2<=5
def gain(b,line,me):
    """b = he is to move. -> (points won at the end, ply from which he is a pawn up for good, … 2+ up for good); 1 = his first move, 3 = his second"""
    T,c=trace(b,line,me);f=lambda k:next((i for i in range(len(T)) if all(x>=T[0]+k for x in T[i:])),99)
    if c.is_checkmate() and c.turn!=me:return 99,len(T)-1,len(T)-1
    return T[-1]-T[0],f(1),f(2)
def gvisible(b,line,me):
    n,p1,p2=gain(b,line,me);return p1<=5 if n==99 else p1<=3 or p2<=5

def bd(f):return chess.Board(f if len(f.split())>4 else f+' 0 1')
def after(f,m):b=bd(f);b.push_san(m);return b
def his(r,line):
    """is the punishment of his game move something he could have seen?"""
    b=bd(r[0]);me=b.turn;b0=bal(b,me);b.push_san(line[0]);return visible(b,line[1:],me,b0)
if __name__=='__main__':
    # python3 tools/visible.py   (from ajedrez/, after regenerating quiere.js, mios.js, comoganas.js, trades.js, gambitos.js, avance.js or ataques.js)
    import json,re,collections
    D=json.JSONDecoder();dump=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'));cl=lambda x:re.sub(r'[+#]','',x)
    def edit(p,name,fn):
        s=open(p,encoding='utf8').read();i=s.index('window.'+name+'=')+len('window.'+name+'=');o,e=D.raw_decode(s[i:]);n=len(o);o=fn(o);open(p,'w',encoding='utf8').write(s[:i]+dump(o)+s[i+e:]);print(name,n,'->',len(o))
    edit('mios.js','MIOS',lambda L:[r for r in L if his(r,r[7])])
    edit('mios.js','MIOSA',lambda L:[r for r in L if gvisible(bd(r[0]),r[4],bd(r[0]).turn)])
    edit('comoganas.js','HOWWIN',lambda L:[r for r in L if gvisible(bd(r[0]),r[4],bd(r[0]).turn)])
    edit('trades.js','TRADENO',lambda L:[r for r in L if his(r,r[7]) or loss(after(r[0],r[7][0]),r[7][1:],bd(r[0]).turn,bal(bd(r[0]),bd(r[0]).turn))[0]<=0])
    # attack / gambit positions: his game move is no longer 'wrong by itself' when what it loses is out of sight (r[12] = 2: judged like any other move, and never called good or bad by itself)
    for p in('gambitos.js','avance.js','ataques.js','alien.js','rey.js'):
        s=open(p,encoding='utf8').read();i=s.index('GAMB');n=0;pos=i
        while True:
            m=re.compile(r'\["[1-8pnbrqkPNBRQK]+/[^"]+ [wb] ').search(s,pos)
            if not m:break
            r,e=D.raw_decode(s[m.start():]);end=m.start()+e
            if len(r)>12 and r[12]==1 and r[7] and not his(r,r[7]) and loss(after(r[0],r[7][0]),r[7][1:],bd(r[0]).turn,bal(bd(r[0]),bd(r[0]).turn))[0]>0:r[12]=2;n+=1;t=dump(r);s=s[:m.start()]+t+s[end:];end=m.start()+len(t)
            pos=end
        open(p,'w',encoding='utf8').write(s);print(p,'game moves no longer called wrong:',n)
    C=collections.Counter()
    def want(L):
        K=[]
        for r in L:
            J=r[14] if len(r)>14 else None
            if not J or not J.get('l'):K.append(r);C['no lines']+=1;continue
            b=bd(r[0]);me=b.turn;y=r[3]=='y';pv=bal(bd(r[1]),me) if r[1] else bal(b,me)
            bt,_=trace(b,r[7] or [],me);base=min(pv,bt[-1]);allm=[cl(b.san(m)) for m in b.legal_moves];B=J.get('b') or {};o=J.get('o') or [];w=J.get('w') or []
            bad={a:B.get(a,0) for a in allm if ((a not in o and a not in w) if y else a in B)}
            for a,i in list(bad.items()):
                c=b.copy()
                try:c.push_san(a)
                except Exception:continue
                if not visible(c,J['l'][i],me,base):del bad[a];w.append(a);C['moves now fine']+=1
            if y and len(bad)<len(allm)*.4:C['threat too far or weak: row dropped']+=1;continue
            J['w']=w
            if y:J['b']={a:i for a,i in bad.items() if i}
            else:J['b']=bad
            K.append(r)
        return K
    edit('quiere.js','WANT',want);print(dict(C))
