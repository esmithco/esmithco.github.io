import json,chess,sys
s=open(sys.argv[1]).read();i=s.index('window.TRADES=')+14;T=json.loads(s[i:].rstrip().rstrip(';'))
def mate1(b):
    for m in b.legal_moves:
        b.push(m);ok=b.is_checkmate();b.pop()
        if ok:return m
bad_sign=0;mate_after=0;out=[]
for row in T:
    fen,opts=row[0],row[1];me=chess.Board(fen).turn;new=[];flag=False
    for san,cv,line in opts:
        b=chess.Board(fen)
        for x in line.split():b.push_san(x)
        if b.is_checkmate():
            v=99 if b.turn!=me else -99
            if v!=cv:bad_sign+=1;flag=True
            cv=v
        elif cv!=99 and b.turn!=me and mate1(b):   # after the line the opponent mates in one
            cv=-99;mate_after+=1;flag=True
        new.append([san,cv,line])
    new.sort(key=lambda o:-o[1])
    best=new[0][1];sec=new[1][1] if len(new)>1 else -100
    ok=best>=2 and (best==99 or best-sec>=2) and sec!=99
    if flag:print('FIX',fen,[(o[0],o[1]) for o in new],'keep' if ok else 'DROP')
    if ok:out.append([fen,new]+row[2:])
print('rows',len(T),'kept',len(out),'bad sign',bad_sign,'mate after',mate_after)
open(sys.argv[2],'w').write(s[:i]+json.dumps(out,separators=(',',':'))+';\n')
