"""python3 tools/alien.py ~/ChessOUT-datos/alien alien.js — the Alien Gambit (5.Ng5 … Nxf7) against his Caro-Kann (Dec 26).
pos.json (pos.py there): 26 positions of his 5 games with it (2 won, 3 lost) and of its main tries, Stockfish depth 18, 6 lines.
Accepted = moves that keep the extra piece (>= +1.5, or within 5 win-%, whichever is wider); reasons written by hand and checked on the board."""
import json,chess,sys,math
D=sys.argv[1].rstrip('/')+'/';P=json.load(open(D+'pos.json'))
wp=lambda c:50+50*(2/(1+math.exp(-0.00368208*max(-1000,min(1000,c))))-1)
# index -> (first answer, threat shown as a red arrow or None, es, en)
R=[
 (0,'Kxf7','Nxd8','No es un descuido, es su gambito: da el caballo para sacar a tu rey. Tómalo: 3 puntos por 1. Ahora toca aguantar.','Not a slip, it is their gambit: they give the knight to drag your king out. Take it: 3 points for 1. Now you have to hold.'),
 (4,'e6','Ne5+','Mira e5: desde ahí su caballo da jaque. …Bg4 pierde el alfil por eso. …e6 abre paso a tu otro alfil, y tu rey irá a g8.','Look at e5: from there their knight gives check. That is why …Bg4 loses the bishop. …e6 frees your other bishop, and your king goes to g8.'),
 (2,'h6',None,'Tu alfil de e7 cuida g5. …Ngf6 lo tapa y entra Ng5+. Primero …h6: esa casilla ya no es suya.','Your e7 bishop guards g5. …Ngf6 blocks it and Ng5+ comes in. First …h6: that square is no longer theirs.'),
 (7,'Qe8',None,'Con una pieza de más no ataques: …Bxh2+ la devolvía por un peón. Cuida e6 y saca piezas: …Qe8, …Nbd7.','A piece up, do not attack: …Bxh2+ gave it back for a pawn. Guard e6 and bring pieces out: …Qe8, …Nbd7.'),
 (9,'Bh7','gxf5','g4 ataca tu alfil. Retíralo: …Bh7 o …Be4. Con …Nxg4 devuelves la pieza por un peón.','g4 hits your bishop. Move it back: …Bh7 or …Be4. With …Nxg4 you give the piece back for a pawn.'),
 (10,'Bxg4',None,'…Bxg4 se lleva el caballo. Si él come, …h5: su alfil de g4 no puede irse sin dejarte el de f4.','…Bxg4 takes the knight. If they take back, …h5: their g4 bishop cannot leave without giving you the f4 one.'),
 (3,'Kf7','Bxf6','Su torre de e6 clava tu alfil de e7 contra tu rey. …Kf7 saca al rey de esa columna y ataca la torre.','Their e6 rook pins your e7 bishop to your king. …Kf7 takes the king off that file and hits the rook.'),
 (6,'Qe8','Ng6','Su caballo quiere g6, contra tu torre de h8. …Qe8 cuida g6; …Nbd7 ataca al caballo.','Their knight wants g6, against your h8 rook. …Qe8 guards g6; …Nbd7 hits the knight.'),
 (1,'Nf6',None,'Su caballo puede saltar con jaque a e5 o a g5. …Nf6 saca una pieza; …h6 le quita g5; …Bd6 cuida e5.','Their knight can jump with check to e5 or g5. …Nf6 brings a piece out; …h6 takes g5 away; …Bd6 guards e5.'),
 (14,'Ke8',None,'Jaque desde e5. …Ke8 o …Kg8. A e7 no: ahí tu rey tapa a tu dama y a tu alfil.','Check from e5. …Ke8 or …Kg8. Not e7: there your king blocks your queen and your bishop.'),
 (15,'Kg8',None,'Jaque desde g5. …Kg8 y ya está. A g6 no: con g4 y Bd3 tu rey queda solo.','Check from g5. …Kg8 and that is it. Not g6: with g4 and Bd3 your king is left alone.'),
 (16,'Be4','gxf5','g4 ataca tu alfil. Retíralo: …Be4 o …Bg6. No lo des por peones con …Bxc2.','g4 hits your bishop. Move it: …Be4 or …Bg6. Do not give it for pawns with …Bxc2.'),
 (18,'Nbd7',None,'Su caballo de e5 es su mejor pieza. Atácalo con …Nbd7 o …Bd6: si se cambia, se acaba su ataque.','Their e5 knight is their best piece. Hit it with …Nbd7 or …Bd6: if it is traded, their attack is over.'),
 (19,'Qxd4',None,'Su alfil en d3 tapa a su dama: d4 quedó sin cuidar. …Qxd4, y atacas su caballo de e5.','Their bishop on d3 blocks their queen: d4 is unguarded. …Qxd4, and you hit their e5 knight.'),
 (20,'Nf6',None,'Su alfil mira e6, pero lo cuidan tu alfil y tu rey. No pasa nada: saca piezas, …Nf6 o …Bd6.','Their bishop looks at e6, but your bishop and your king guard it. Nothing happens: bring pieces out, …Nf6 or …Bd6.'),
 (21,'Be4','gxf5','g4 ataca tu alfil. …Be4 lo salva y ataca su torre de h1.','g4 hits your bishop. …Be4 saves it and hits their h1 rook.'),
 (22,'Qxd4',None,'Su dama se fue de d1 y dejó d4 sin cuidar: …Qxd4. También vale …Nf6, sacar una pieza.','Their queen left d1 and d4 is unguarded: …Qxd4. …Nf6, bringing a piece out, is good too.'),
 (25,'Kg8',None,'Con tu peón en h6, g6 quedó débil: en e8 te llega Qg6+. Tu rey va a g8.','With your pawn on h6, g6 is weak: on e8 you get Qg6+. Your king goes to g8.'),
 (11,'Bxe5',None,'Con una pieza de más, cambia: …Bxe5 quita al caballo que ataca, y después se van las damas. Así ganaste esta partida.','A piece up, trade: …Bxe5 removes the knight that attacks, and then the queens go. That is how you won this game.'),
 (12,'Qxd1+','Qxd8','Sin damas no hay ataque, y tú sigues con una pieza de más. Así ganaste esta partida.','Without queens there is no attack, and you are still a piece up. That is how you won this game.'),
]
EXTRA={9:['Be4']}
rows=[]
for i,first,thr,es,en in R:
    r=P[i];L=r['L'];b0=L[0][0];ok=[x for x in L if x[0]>=min(150,b0) and wp(x[0])>=wp(b0)-9 or wp(x[0])>=wp(b0)-5]
    ok+=[x for x in L if x not in ok and x[1][0] in EXTRA.get(i,[])]   # named in the reason, still clearly better for him
    f=next(x for x in ok if x[1][0]==first);ok=[f]+[x for x in ok if x is not f]
    b=chess.Board(r['fen'])
    for x in L+([r['H']] if r['H'] else []):
        c=b.copy()
        for m in x[1]:c.push_san(m)
    if thr:
        q=r['fen'].split(' ');q[1]='w';q[3]='-';chess.Board(' '.join(q)).parse_san(thr)
    his=r['his'];bad=1 if his and his not in[x[1][0] for x in ok] and wp(b0)-wp(r['H'][0])>=8 else 0
    rows.append([r['fen'],r['prev'],r['last'],[x[1][0] for x in ok],f[1],thr,his,r['H'][1] if r['H'] else None,b0,r['H'][0] if r['H'] else None,r['date'],'thr' if thr else 'calm',bad,dict(es=es,en=en),'alien'])
    print(i,r['last'],rows[-1][3],'his',his,bad,len(es),len(en))
F=lambda i:P[i]['fen'];prev=P[0]['prev'];st=[]
def S(es,en,ar,ri,fen,mv='',ev=None):
    b=chess.Board(fen)
    for m in mv.split():b.push_san(m)
    assert len(es)<=150 and len(en)<=150,(len(es),len(en),es)
    st.append([es,en,ar,ri,fen,mv]+([ev] if ev else []))
S('Nxf7 no es un descuido: es su apertura, el gambito Alien. Da el caballo para sacar a tu rey. Tómalo: …Kxf7.','Nxf7 is not a slip: it is their opening, the Alien Gambit. They give the knight to drag your king out. Take it: …Kxf7.','g5 f7 r','f7 r',prev,'Nxf7 Kxf7')
S('Tienes una pieza de más, pero falta aguantar. Su caballo da jaque desde e5 y desde g5. Mira esas dos casillas antes de cada jugada.','You are a piece up, but you still have to hold. Their knight gives check from e5 and from g5. Look at those two squares before every move.','f3 e5 r,f3 g5 r','e5 r,g5 r',F(1))
S('Así perdiste el 11 de noviembre: …Bg4, y Ne5+ dio jaque y atacó a tu alfil a la vez.','This is how you lost on November 11: …Bg4, and Ne5+ gave check and hit your bishop at once.','c8 g4 r','e5 r',F(4),'Bg4 Ne5+ Ke8 Nxg4',[P[4]['L'][0][0],P[4]['H'][0]])
S('Y así el 19 de diciembre: …Ngf6 tapó a tu alfil de e7, que cuidaba g5, y entró Ng5+. Antes tocaba …h6.','And this one on December 19: …Ngf6 blocked your e7 bishop, which was guarding g5, and Ng5+ came in. …h6 had to come first.','g8 f6 r','g5 r',F(2),'Ngf6 Ng5+ Kf8 Bxe6',[P[2]['L'][0][0],P[2]['H'][0]])
S('Tu defensa: el rey a e8 o a g8, el alfil a g6, y …Nbd7 para cambiar su caballo de e5, el que ataca.','Your defense: the king to e8 or g8, the bishop to g6, and …Nbd7 to trade their e5 knight, the attacker.','f7 e8 g','e8 g',F(14),'Ke8 g4 Be4 f3 Bg6 h4 Nbd7')
S('Con una pieza de más, cambia todo lo que puedas. Así ganaste el 20 de diciembre: sin damas no hay ataque.','A piece up, trade everything you can. That is how you won on December 20: without queens there is no attack.','d6 e5 g','',F(11),'Bxe5 dxe5 Qxd1+ Rxd1')
T=dict(es='El gambito Alien',en='The Alien Gambit')
G=dict(alien=dict(t=T,flip=True,steps=st,tx=dict(t=T,btn=dict(es='Gambito Alien',en='Alien Gambit'),gate=dict(es='Da un caballo para atacar a tu rey.|Tómalo y mira sus dos saltos: e5 y g5.|Después, cambia piezas.',en='They give a knight to attack your king.|Take it and watch its two jumps: e5 and g5.|Then trade pieces.'))))
j=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
open(sys.argv[2],'w').write('/* The Alien Gambit against his Caro-Kann (Dec 26: "it says the opponent made a mistake and that is wrong, he is just trying the Alien Gambit"): tools/alien.py. GPLAN.alien = the lesson, GAMB.alien = positions of his 5 games with it and its main tries (row format of gambitos.js, r[13] = the reason, by hand) */\nObject.assign(window.GPLAN=window.GPLAN||{},'+j(G)+');\nObject.assign(window.GAMB=window.GAMB||{},'+j(dict(alien=rows))+');\n')
print(len(rows),'positions,',sum(r[12] for r in rows),'his mistakes,',len(st),'steps')
