#!/usr/bin/env python3
"""¿Qué quiere él? — what every legal move of his does (Dec 25).
His screenshot: after 17.Be3 (attacking the b6 queen) he played …Qd8, the app said "Qd8 no lo para" — but nothing is lost; only …d4 was
stronger. The phone judged by win-% against the best move; the question of this drill is "do you lose something?". Now every legal move of
every row is settled here with Stockfish and the app only reads the answer.
  python3 want_judge.py run  quiere.js out_dir part parts     (one process per part; depth 13, borderline moves again at 17)
  python3 want_judge.py join quiere.js out_dir quiere_new.js
Row field r[14]:
  y rows: {o:[moves that lose nothing], w:[those of them clearly weaker than the best], l:[punishing lines], b:{san: line index}}  (a move in no list = line 0)
          c:[good moves that let the threat come and are fine anyway: "bien jugada", not "lo para"]
  n rows: {b:{losing move: line index}, w:[…], l:[…]}                                                                          (a move in no list = fine)
A move is bad when, after it, the engine line leaves him a pawn or more down once the captures stop (8 plies), or mates; the base is
the material before the opponent's last move, or what the best line keeps if that is less."""
import sys,json,math,re,chess,chess.engine
SF='/opt/homebrew/bin/stockfish'
V={1:1,2:3,3:3,4:5,5:9,6:0}
def load(p):
    s=open(p).read();i=s.index('[',s.index('WANT'));d,e=json.JSONDecoder().raw_decode(s[i:]);return s[:i],d,s[i+e:]
def bal(b,me):return sum(V[p.piece_type]*(1 if p.color==me else -1) for p in b.piece_map().values())
def wp(c):c=max(-1500,min(1500,c));return 100/(1+math.exp(-.00368208*c))
def look(e,b,me,d):
    r=e.analyse(b,chess.engine.Limit(depth=d));return r['score'].pov(me).score(mate_score=100000),list(r.get('pv',[]))
def settle(e,b,pv,me,n=8):
    """material for him after n plies, then on while captures go on; also the balance after each ply"""
    c=b.copy(stack=False);tr=[bal(c,me)];k=0
    while k<len(pv) and (k<n or c.is_capture(pv[k])):
        c.push(pv[k]);tr.append(bal(c,me));k+=1
    if k and k==len(pv) and not c.is_game_over():
        p=c.copy(stack=False)
        # the line stops right after a capture: finish what is hanging
        for _ in range(4):
            r=e.analyse(p,chess.engine.Limit(depth=9)).get('pv',[])
            if not r or not p.is_capture(r[0]):break
            p.push(r[0]);tr.append(bal(p,me));pv=pv[:k]+[r[0]] if k==len(pv) else pv+[r[0]];k+=1
        c=p
    return tr[-1],tr,pv[:k],c
def judge(e,b,m,me,base,d):
    """-> [cp, material lost against the base once settled, the line, balance after each ply]"""
    a=b.copy(stack=False);a.push(m)
    if a.is_checkmate():return [100000,0,[],[]]
    if a.is_game_over():return [0,0,[],[]]
    cp,pv=look(e,a,me,d);mat,tr,pv,_=settle(e,a,pv,me);line=[];c=a.copy(stack=False)
    for x in pv:line.append(c.san(x));c.push(x)
    return [cp,base-mat,line,tr]
def run(src,out,part,parts):
    _,D,_=load(src);e=chess.engine.SimpleEngine.popen_uci(SF);e.configure({'Threads':1,'Hash':64});F=open(f'{out}/q{part}.jsonl','a')
    try:done={json.loads(l)['k'] for l in open(f'{out}/q{part}.jsonl')}
    except Exception:done=set()
    for k,r in enumerate(D):
        if k%parts!=part or k in done:continue
        b=chess.Board(r[0]);me=b.turn
        bcp,bpv=look(e,b,me,16);bw=wp(bcp);bm=settle(e,b,bpv,me,9)[0]
        before=bal(chess.Board(r[1]),me) if r[1] else bal(b,me);base=min(bm,before);R={}
        for m in list(b.legal_moves):
            K=judge(e,b,m,me,base,13);dr=bw-wp(K[0])
            # whatever is not obvious is looked at again, deeper
            if (K[1]<1 and dr>=4) or (K[1]>=1 and dr<25):K=judge(e,b,m,me,base,17)
            R[b.san(m)]=K
        F.write(json.dumps({'k':k,'best':b.san(bpv[0]),'cp':bcp,'base':base,'bm':bm,'R':R})+'\n');F.flush()
    e.quit()
def cl(x):return re.sub(r'[+#]','',x)
def cut(b,a,line,tr,base):
    """the punishing line up to the point where the material is gone for good and nobody is about to take back"""
    c=b.copy();c.push_san(a);cap=[]
    for z in line:m=c.parse_san(z);cap.append(c.is_capture(m));c.push(m)
    for j in range(1,len(line)+1):
        if all(base-t>=1 for t in tr[j:]) and not (j<len(line) and cap[j]):return line[:j]
    return line
def join(src,out,dst):
    import glob
    from collections import Counter
    head,D,tail=load(src);J={}
    for f in glob.glob(out+'/q*.jsonl'):
        for l in open(f):x=json.loads(l);J[x['k']]=x
    keep=[];C=Counter();why=[]
    for k,r in enumerate(D):
        x=J.get(k)
        if not x:C['no data']+=1;why.append((k,'no data'));continue
        B0=chess.Board(r[0]);bw=wp(x['cp']);R={};comp=set();n=len(x['R'])
        for a,(cp,lost,line,tr) in x['R'].items():
            a=cl(a);dr=bw-wp(cp);mate=cp<-90000
            if mate or (lost>=1 and dr>=8) or (lost>=2 and dr>=4):
                R[a]=('bad',cp,line[:9] if mate else cut(B0,a,line,tr,x['base']))
            else:
                R[a]=('w' if dr>=10 else 'ok',cp,line)
                if r[3]=='y' and (lost>=1 or (line and cl(line[0]) in map(cl,r[4]))):comp.add(a)     # he lets it come, or gives a pawn, and it is fine
        good=[a for a,v in R.items() if v[0]!='bad'];bad=[a for a,v in R.items() if v[0]=='bad'];y=r[3]=='y'
        # a threat is only a threat if doing nothing about it really costs; a quiet position must be one where most moves are fine
        if y and not good:C['no way out']+=1;why.append((k,'no way out'));continue
        if y and len(bad)<n*.5:C['threat too weak']+=1;why.append((k,'weak %d/%d'%(len(bad),n)));continue
        if not y and len(bad)>n*.6:C['quiet but dangerous']+=1;why.append((k,'danger %d/%d'%(len(bad),n)));continue
        if cl(r[7][0]) not in good or R[cl(r[7][0])][0]=='w':
            C['shown move not best']+=1;why.append((k,'shown %s %s'%(r[7][0],R[cl(r[7][0])][:2] if cl(r[7][0]) in R else '?')))
            if cl(r[7][0]) not in good:continue
        for a in r[6]:
            if cl(a) not in good:C['accepted but loses']+=1;why.append((k,'accepted %s %s'%(a,R.get(cl(a)))))
        # "in your game you played X and missed it" only if X really let THIS threat through
        g=cl(r[9]) if len(r)>9 and r[9] else ''
        if y and r[8] and g in R and not (R[g][0]=='bad' and R[g][2] and cl(R[g][2][0]) in map(cl,r[4])):r[8]=0;C['he had stopped it in his game']+=1
        L=[];ix={}
        def line(a):
            t=json.dumps(R[a][2][:9]);
            if t not in ix:ix[t]=len(L);L.append(R[a][2][:9])
            return ix[t]
        w=[a for a in good if R[a][0]=='w'];o=[a for a in good if R[a][0]=='ok']
        if y:
            top=Counter(json.dumps(R[a][2][:9]) for a in bad).most_common(1)
            if top:ix[top[0][0]]=0;L.append(json.loads(top[0][0]))
            b={a:line(a) for a in bad};b={a:i for a,i in b.items() if i};q={'o':o,'l':L}
        else:b={a:line(a) for a in bad};q={'l':L} if L else {}
        if b:q['b']=b
        if comp:q['c']=sorted(comp)
        if w:q['w']=w
        while len(r)<14:r.append(None)
        r=r[:14]+[q];keep.append(r);C['kept '+r[3]]+=1
    open(dst,'w').write(head+json.dumps(keep,ensure_ascii=False,separators=(',',':'))+tail)
    print(C);return why
if __name__=='__main__':
    if sys.argv[1]=='run':run(sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]))
    else:
        for x in join(*sys.argv[2:5]):print(*x)
