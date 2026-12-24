# Builds the "Ganar material" patterns of ../patrones.js (Dec 24, his words: "one saves a piece in danger with a check or a capture, and then
# takes with the piece that has just taken; discoveries; two of their pieces on one line — I forget them in a game").
# Source: Lichess puzzle database (CC0). Two steps:
#   zstd -dc lichess_db_puzzle.csv.zst | awk -F, 'NR>1 && $4>=700 && $4<=1900 && $6>=85 && $7>=500 && $8 !~ /mate/ && ($8 ~ /intermezzo|discoveredAttack|discoveredCheck|skewer/ || ($8 ~ /advantage|crushing/ && $8 !~ /endgame/ && $4<=1700))' > cand.csv
#   python3 patrones_gana.py cand.csv <ajedrez dir>      (~15 s, 6 processes; the pattern is recognised from the board, not from the tag)
import sys, os, json, re, random, chess, collections, multiprocessing as mp
V={1:1,2:3,3:3,4:5,5:9,6:99}
def see(b,sq,side,first=None):
    """material won by `side` starting the captures on sq (legal-ish, least valuable first)"""
    b=b.copy(stack=False);b.turn=side;t=b.piece_at(sq)
    if not t:return 0
    if first is None:
        L=[m for m in b.legal_moves if m.to_square==sq and b.is_capture(m)]
        if not L:return 0
        first=min(L,key=lambda m:V[b.piece_at(m.from_square).piece_type])
    g=V[t.piece_type];b.push(first)
    return g-max(0,see(b,sq,not side))
def hanging(b,me):
    """my pieces (3+) the opponent wins by capturing now, if it were their move"""
    n=b.copy(stack=False);n.turn=not me;n.ep_square=None
    if b.is_check():return {}
    o={}
    for s,p in b.piece_map().items():
        if p.color==me and p.piece_type not in(1,6):
            g=see(n,s,not me)
            if g>=2:o[s]=g
    return o
SL={chess.BISHOP:[(1,1),(1,-1),(-1,1),(-1,-1)],chess.ROOK:[(1,0),(-1,0),(0,1),(0,-1)]};SL[chess.QUEEN]=SL[3]+SL[4]
def ray(b,s,d):
    f,r=chess.square_file(s)+d[0],chess.square_rank(s)+d[1]
    while 0<=f<8 and 0<=r<8:
        q=chess.square(f,r);p=b.piece_at(q)
        if p:yield q,p
        f+=d[0];r+=d[1]
def classify(b,m,last):
    """tags of my move m in position b (last = opponent's last move, uci Move or None; lastcap = it captured)"""
    me=b.turn;pc=b.piece_at(m.from_square);T=set();chk=b.gives_check(m);cap=b.is_capture(m)
    if last and last[1]:   # they captured on X; I could take back, but I do something forcing first
        X=last[0].to_square
        rec=[q for q in b.legal_moves if q.to_square==X]
        if rec and m.to_square!=X and (chk or cap) and not b.is_check():T.add('inter')
    if not b.is_check():
        h=hanging(b,me)
        if m.from_square in h and (chk or cap):T.add('desp')
    a=b.copy(stack=False);a.push(m)
    # discovered: a slider of mine behind the piece that left now hits something
    for s,p in b.piece_map().items():
        if p.color==me and p.piece_type in SL and s!=m.from_square:
            before=b.attacks(s);after=a.attacks(s)
            for q in after&~before:
                t=a.piece_at(q)
                if t and t.color!=me and (t.piece_type==6 or V[t.piece_type]>V[p.piece_type] or (t.piece_type!=1 and not a.is_attacked_by(not me,q))):T.add('disc')
    pt=a.piece_at(m.to_square)
    if pt and pt.piece_type in SL:
        for d in SL[pt.piece_type]:
            L=[]
            for q,p in ray(a,m.to_square,d):
                L.append((q,p))
                if len(L)==2:break
            if len(L)==2 and all(p.color!=me for _,p in L):
                x,y=L[0][1].piece_type,L[1][1].piece_type
                if y!=1 and (x==6 or (V[x]>=V[y] and V[x]>V[pt.piece_type] )or (V[x]>V[y] and x!=1)):T.add('skew')
    return T
def bal(b,me):return sum((1 if p.color==me else -1)*V[p.piece_type] for p in b.piece_map().values() if p.piece_type!=6)
def between_ray(a,fr,mid,to):
    """to lies on the ray fr→mid, beyond mid"""
    return bool(chess.ray(fr,mid)&chess.BB_SQUARES[to]) and mid in chess.SquareSet(chess.between(fr,to))
def tag(line):
    r=line.rstrip('\n').split(',');th=r[7].split();mv=r[2].split();fen=r[1];rat=int(r[3])
    if not 4<=len(mv)<=8:return None
    p=chess.Board(fen);m0=chess.Move.from_uci(mv[0]);cap0=p.is_capture(m0);p.push(m0);b=p;me=b.turn;sol=[chess.Move.from_uci(x) for x in mv[1:]]
    T=[];s0=sol[0];pc=b.piece_at(s0.from_square);cap=b.is_capture(s0);X=m0.to_square
    e=b.copy(stack=False);g0=bal(e,me);boards=[b]
    for m in sol:e=e.copy(stack=False);e.push(m);boards.append(e)
    gain=bal(e,me)-g0-max(0,see(e,sol[-1].to_square,not me))
    if gain<2 or any(m.promotion for m in sol):return None
    a=boards[1];chk=a.is_check();inchk=b.is_check()
    if 'intermezzo' in th and cap0 and not inchk and s0.to_square!=X and chk and any(q.to_square==X for q in b.legal_moves) and any(m.to_square==X for m in sol[2::2]):T.append('zwc')
    if not inchk and cap and pc.piece_type!=1 and len(sol)>=3:
        h=hanging(b,me)
        if s0.from_square in h and see(b,s0.to_square,me,s0)<2 and gain>=3 and b.piece_at(s0.to_square):T.append('desp')
    if chk and 'discovered' in r[7]:
        ck=a.checkers()
        if s0.to_square not in ck and len(sol)>=3 and gain>=3 and (cap or sol[2].from_square==s0.to_square):T.append('dchk')
    if len(sol)>=3 and gain>=3 and pc.piece_type not in SL or (len(sol)>=3 and gain>=3 and pc.piece_type in SL and 'discovered' in r[7]):
        q=sol[2].from_square;t=sol[2].to_square;w=b.piece_at(q)
        if w and w.color==me and w.piece_type in SL and q!=s0.from_square and a.piece_at(t) and a.piece_at(t).color!=me and boards[2].piece_at(t) and boards[2].piece_at(t).color!=me and t in a.attacks(q) and t not in b.attacks(q) and (not chk or s0.to_square in a.checkers()) and (chk or cap):T.append('disc')
    if 'skewer' in th and pc.piece_type in SL and len(sol)>=3 and sol[2].from_square==s0.to_square and gain>=3:
        fr=s0.to_square;t=sol[2].to_square
        for mid in a.attacks(fr):
            z=a.piece_at(mid)
            if z and z.color!=me and (z.piece_type==6 or V[z.piece_type]>V[pc.piece_type]) and boards[1].piece_at(t) and between_ray(a,fr,mid,t):T.append('skw');break
    if not T:return None
    return T,rat,r[0],fen,mv

FIRST={'zwc':'ExzCw','desp':'qLDTn','disc':'3X5h3','skw':None,'dchk':'PZ8k2'}   # the example of the theory
TXT={
 'zwc':('Jaque antes de recapturar','Check before you take back',['Él te come algo. Antes de recapturar das un jaque que gana algo, y después recapturas igual.','En tu partida, cuando te coman: ¿tengo un jaque primero?'],['They take something. Before you take back you give a check that wins something, and then you take back anyway.','In your game, when they take: do I have a check first?']),
 'desp':('La pieza atacada come algo','The attacked piece takes something',['Te atacan una pieza. En vez de retirarla, come algo con jaque o con otra amenaza: en el cambio sales ganando.','Si una pieza tuya está en peligro, mira primero qué puede comer.'],['They attack a piece of yours. Instead of moving it away, it takes something with check or with another threat: you come out ahead.','If a piece of yours is in danger, look first at what it can take.']),
 'disc':('Se aparta y descubre','It steps aside and uncovers',['Tu pieza se aparta con jaque o comiendo, y la que estaba detrás ataca algo grande. Él no puede parar las dos cosas.','¿Hay una pieza tuya delante de tu torre, tu alfil o tu dama? Mira qué atacan si se aparta.'],['Your piece steps aside with check or a capture, and the one behind it attacks something big. They cannot stop both.','Is one of your pieces in front of your rook, bishop or queen? See what they attack if it steps aside.']),
 'skw':('Enfilada','Skewer',['Dos piezas suyas en la misma línea. Atacas la de delante, se aparta, y te comes la de atrás.','Busca sus piezas alineadas: rey y dama, rey y torre, dama y torre.'],['Two of their pieces on one line. You attack the front one, it steps aside, and you take the one behind.','Look for their pieces in a row: king and queen, king and rook, queen and rook.']),
 'dchk':('Jaque a la descubierta','Discovered check',['Tu pieza se aparta y la de atrás da jaque. Él salva el rey, y la pieza que se movió come lo que quiera.','Antes de darlo, mira dónde hace más daño la pieza que se aparta.'],['Your piece steps aside and the one behind gives check. They save the king, and the piece that moved takes what it wants.','Before you give it, see where the piece that steps aside does the most damage.']),
}
if __name__=='__main__':
    src,D=sys.argv[1],sys.argv[2];L=[];M={}
    for i,l in enumerate(open(src)):
        r=l.split(',');f=r[7]
        if int(r[5])<92 or int(r[6])<1500 or not 800<=int(r[3])<=1750 or len(r[2].split())>6:continue
        if any(k in f for k in('intermezzo','discovered','skewer')) or i%3==0:L.append(l)
    used=set()
    for fn in os.listdir(D):   # puzzles that any other bank of the app already uses
        if fn.endswith('.js') and fn not in('app.js','textos.js'):
            tx=open(os.path.join(D,fn),errors='ignore').read()
            if fn=='patrones.js':tx=' '.join('"%s"'%x['id'] for p in json.loads(tx[tx.index('window.PATT=')+12:].strip().rstrip(';'))['pats'] if p['cat']!='gana' for x in p['p'])
            used|=set(re.findall(r'["\'](\w{5})["\']',tx))
    W=collections.defaultdict(list);seen=set()
    with mp.Pool(6) as P:
        for x in P.imap_unordered(tag,L,chunksize=300):
            if x and x[2] not in used:
                n=len(re.findall('[a-zA-Z]',x[3].split()[0]))
                for t in x[0][:1]:
                    if n>=(12 if t!='skw' else 9):W[t].append(x[1:])
    random.seed(24);out=[]
    for t in TXT:
        A=sorted(W[t]);ex=[x for x in A if x[1]==FIRST[t]] or [x for x in A if len(re.findall('[a-zA-Z]',x[2].split()[0]))>=16][:1]
        # evenly over the ratings, a little more on the easy side
        # and varied (he: "you always show me the same one, I answer from memory"): the same first capture at most twice, never two alike in a row
        pick=[];lo,hi,N=800,1750,70;cnt=collections.Counter();at={}
        def key(x):
            b=chess.Board(x[2]);b.push(chess.Move.from_uci(x[3][0]));m=chess.Move.from_uci(x[3][1]);return (b.piece_type_at(m.from_square),x[3][1][2:4],x[3][3][2:4] if len(x[3])>3 else '')
        if ex:cnt[key(ex[0])]+=1;at[key(ex[0])]=0
        for k in range(N):
            r0=lo+(hi-lo)*(k/N)**1.25;c=[x for x in A if abs(x[0]-r0)<30 and x not in pick and x not in ex];random.shuffle(c)
            for x in c[:400]:
                q=key(x)
                if cnt[q]<2 and cnt[q[:2]]<4 and k-at.get(q,-99)>=15 and k-at.get(q[:2],-99)>=4:pick.append(x);cnt[q]+=1;cnt[q[:2]]+=1;at[q]=at[q[:2]]=k;break
        ps=[]
        for r,pid,fen,mv in ex+sorted(pick):
            b=chess.Board(fen);S=[]
            for u in mv:m=chess.Move.from_uci(u);S.append(b.san(m));b.push(m)
            ps.append({'id':pid,'fen':fen,'m':S,'r':r})
        a=TXT[t];out.append({'id':'pt_'+t,'cat':'gana','t':{'es':a[0],'en':a[1]},'body':{'es':a[2],'en':a[3]},'p':ps});print(t,len(A),'->',len(ps),ps[0]['m'])
    fn=os.path.join(D,'patrones.js');s=open(fn).read();i=s.index('window.PATT=')+12;J=json.loads(s[i:].strip().rstrip(';'))
    J['pats']=[p for p in J['pats'] if p['cat']!='gana'];J['cats']=[c for c in J['cats'] if c['id']!='gana']
    k=[p['id'] for p in J['pats']].index('pt_greek')+1   # right after the ones he has already closed
    J['pats'][k:k]=out;J['cats'].append({'id':'gana','t':{'es':'Ganar material','en':'Winning material'},'pats':[p['id'] for p in out]})
    open(fn,'w').write(s[:i]+json.dumps(J,ensure_ascii=False,separators=(',',':'))+';\n')
