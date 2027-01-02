"""python3 tools/rey.py ~/ChessOUT-datos/rival rey.js      (from ajedrez/; then tools/visible.py, tools/juicio.py, tools/notas.js)
«Tu rey en e8» (Jan 1, 2027): what opponents can do while his king is still at home in the Caro-Kann and the Slav, and when he really has time.
ver.json = the chosen moments of his Black games (ver.py there: depth 19, the 10 best moves, his move, and what the opponent wins if he passes).
Every reason is written by hand from the board and the engine line.  Rows = format of gambitos.js / avance.js."""
import json,sys,math,re,os,glob
wp=lambda c:100/(1+math.exp(-0.00368*max(-1000,min(1000,c))))
D=os.path.expanduser(sys.argv[1]);V={o['id']:o for o in json.load(open(D+'/ver.json'))}
U={g['url']:g for g in json.load(open(os.path.expanduser('~/ChessOUT-datos/transferencia/all.json')))}
import chess
W={ # (the good move: es, en, his game move and what went wrong: es, en).  First: nothing really threatened, he had time
'c3':("g5 no ataca nada: enroca ya.","g5 attacks nothing: castle now.","…f6 abre líneas junto a tu rey: gxf6, y la columna g queda abierta.","…f6 opens lines next to your king: gxf6, and the g-file is open."),
'c12':("No amenaza nada: enroca.","No threat: castle.","…Ne4 regala un peón: tras los cambios, Ng5 ataca e4 y no puedes cuidarlo.","…Ne4 gives a pawn away: after the trades, Ng5 hits e4 and you cannot guard it."),
'c13':("Nada cae: …e6 y sale tu alfil. Ya casi enrocas.","Nothing falls: …e6 and your bishop comes out. You are close to castling.","Tras …Nxe5, dxe5 ataca tu otro caballo. Si se va, cae d5.","After …Nxe5, dxe5 hits your other knight. If it leaves, d5 falls."),
'c29':("No amenaza nada: saca el caballo a f6.","No threat: bring the knight to f6.","…c5 deja libre b5: entra Nb5 y quiere Nc7+.","…c5 gives up b5: Nb5 comes in and wants Nc7+."),
'c30':("No amenaza nada: …e6 y saca el alfil.","No threat: …e6 and bring out the bishop.","Tu dama cuidaba d5. Sin ella, Nxd5 come y además la ataca.","Your queen guarded d5. Without it, Nxd5 takes and also hits the queen."),
'c34':("Nada urgente: enroca, o quita b5 con …a6.","Nothing urgent: castle, or cover b5 with …a6.","b4 echa tu alfil y Nb5 ataca tu dama: el caballo acaba en d6, con jaque.","b4 kicks your bishop and Nb5 hits your queen: the knight ends up on d6, with check."),
'c35':("No amenaza nada: saca el caballo a e7.","No threat: bring the knight to e7.","…c5 abre el centro antes de tiempo: c4, y su alfil de g2 mira a b7.","…c5 opens the center too soon: c4, and their g2 bishop looks at b7."),
'c1':("No amenaza nada: enroca.","No threat: castle.","…b5 echa el caballo justo a d6: da jaque y ataca tu alfil de f5.","…b5 pushes the knight right to d6: check, and it hits your f5 bishop."),
'c2':("Tus dos caballos siguen en casa: saca uno ya.","Your two knights are still at home: bring one out now.","…g5 no saca ninguna pieza y quita peones a tu rey.","…g5 brings no piece out and takes pawns away from your king."),
'c9':("Tu caballo de d7 cuida e5: déjalo ahí y saca el alfil.","Your d7 knight guards e5: leave it there and bring out the bishop.","Ese caballo cuidaba e5. Ahora Re1 lo ataca, delante de tu rey, y cae.","That knight guarded e5. Now Re1 attacks it, in front of your king, and it falls."),
'c22':("Saca el alfil de f8 y después enroca.","Bring out the f8 bishop, then castle.","Cambias damas, pero tu caballo queda en a5, lejos de e5: f4, y ese peón cae.","You trade queens, but your knight ends on a5, far from e5: f4, and that pawn falls."),
# a real threat: answer it with a move that brings a piece out
'c28':("Re1 clava tu peón de e6: quiere Nxd5. …Be7 tapa la columna e.","Re1 pins your e6 pawn: they want Nxd5. …Be7 closes the e-file.","Nxd5: tu peón de e6 está clavado por la torre y no puede comer.","Nxd5: your e6 pawn is pinned by the rook and cannot take."),
'c18':("Quería Nxc6 y Qxc6 con jaque. Con el rey enrocado, el jaque desaparece.","They wanted Nxc6 and Qxc6 with check. Once you castle, the check is gone.","Se cambian las damas y Bb5+ es jaque: tu rey sigue en el centro.","The queens come off and Bb5+ is check: your king is still in the center."),
'c20':("Quería Qxg7. Ahora, si come, …Rg8 echa su dama y cae d4.","They wanted Qxg7. Now, if they take, …Rg8 kicks the queen and d4 falls.","g7 queda cuidado, pero tu rey pierde las casillas oscuras y cuesta enrocar.","g7 is covered, but your king loses the dark squares and castling gets hard."),
'c26':("Su dama atacaba tu torre de h8: el caballo la tapa y ya está fuera.","Their queen hit your h8 rook: the knight blocks it and is already out.","Bd2 ataca tu dama: se mueve otra vez y tu torre de h8 sigue atacada.","Bd2 hits your queen: it moves again and your h8 rook is still attacked."),
'h38':("Quería Bxf6 y Nxd5. Con el rey enrocado, ya no hay jaques.","They wanted Bxf6 and Nxd5. Once you castle, there are no checks.","Bxf6, y cuando comes en c3, su dama llega a c6 con jaque.","Bxf6, and when you take on c3, their queen reaches c6 with check."),
'h41':("Su alfil clavaba tu caballo de c6, que cuida e5. Al enrocar se acaba la clavada.","Their bishop pinned your c6 knight, which guards e5. Castling ends the pin.","Qxe5: tu caballo de c6 está clavado contra tu rey y no puede comer.","Qxe5: your c6 knight is pinned to your king and cannot take."),
'h53':("Su torre miraba a tu dama detrás del caballo. Ahí ya no la alcanza.","Their rook looked at your queen behind the knight. It is out of reach there.","Nb5 abre la torre de c1 y quiere Nc7+, con tu rey en e8.","Nb5 opens the c1 rook and wants Nc7+, with your king on e8."),
'h60':("Tu dama estaba atacada: ahí está segura y nada toca e6.","Your queen was attacked: it is safe there and nothing touches e6.","Bf3 echa tu dama y Nxe6 rompe el escudo de tu rey: después, Qxe6+.","Bf3 kicks your queen and Nxe6 breaks your king’s shield: then Qxe6+."),
'h72':("Quería Nxf7. Con el rey enrocado, tu torre cuida f7.","They wanted Nxf7. Once you castle, your rook guards f7.","Nxg5: se abre su alfil de d3 contra f5, y f7 sigue atacado.","Nxg5: their d3 bishop opens up against f5, and f7 is still attacked."),
'h78':("Clavas el caballo de c5 contra su dama. Después sí puedes jugar …e6.","You pin the c5 knight to their queen. After that, …e6 works.","Nxe6: si comes, Qxe6+ entra por la columna e, delante de tu rey.","Nxe6: if you take, Qxe6+ comes down the e-file, in front of your king."),
'c32':("El caballo sale y solo te falta enrocar.","The knight comes out and only castling is left.","El caballo sigue en casa. Ne5 entra y ataca f7.","The knight stays at home. Ne5 comes in and hits f7."),
}
ORD=['c28','c12','h60','c34','c18','c29','h41','c13','h38','c30','c20','c1','h78','c9','c26','c22','h72','h53','c3','c32','c35','c2']
assert sorted(ORD)==sorted(W)
R=[]
for k in ORD:
    o=V[k];g=U[o['url']];b=chess.Board();prev=None
    for s in g['sans']:
        p=b.fen();b.push_san(s)
        if b.fen().split(' ')[:2]==o['fen'].split(' ')[:2]:prev,last=p,s;break
    assert prev,k
    thr=wp(o['top'])-wp(o['tv'])>=12 and k not in('h41','h78');n=chess.Board(o['fen'])
    for s in o['line']:n.push_san(s)
    d=g.get('date') or (__import__('datetime').datetime.fromtimestamp(g['end']).strftime('%Y-%m-%d') if g.get('end') else '')
    R.append([b.fen(),prev,last,[m for m,_ in o['good']],o['best'][:8],o['thr'][0] if thr else None,o['his'],o['line'][:8],o['top'],o['v'],d,'thr' if thr else 'calm',1,{'es':W[k][0],'en':W[k][1]},'rey',None,{'es':W[k][2],'en':W[k][3]}])
    print(k,'thr' if thr else '-',o['thr'][0],o['his'],[m for m,_ in o['good']][:4],d)
HOY='r3kb1r/1p2nppp/p1n1p3/2Np4/1q1P4/3BBQ2/P1P2PPP/R3R1K1 b kq - 3 13'
ST=[
["En la jugada 12 ya enrocaste en 2 de cada 10 partidas con negras; ellos, en 6. Mientras tanto, tu peón de e6 es el escudo del rey.","By move 12 you have castled in 2 of 10 games with Black; your opponents, in 6. Until then, your e6 pawn is the king’s shield.","e1 e8 r","e6 g,e8 r",HOY],
["Tu partida del 1 de enero: …Nf5, contra su alfil. Pero Bxf5 quita el escudo: tras …exf5, Bd2+ es jaque de la torre y cae tu dama.","Your game of January 1: …Nf5, against their bishop. But Bxf5 removes the shield: after …exf5, Bd2+ is a rook check and your queen falls.","d3 f5 r","e6 g,b4 r",HOY,"Nf5 Bxf5 exf5 Bd2+ Be7 Bxb4 Nxb4",[-17,-867]],
["Con la torre en e1, el peón de e6 está clavado: no puede comer. En esa partida, …Qb6 permitía Qxd5, gratis. Él no lo vio.","With the rook on e1, the e6 pawn is pinned: it cannot take. In that game, …Qb6 allowed Qxd5, for free. They missed it.","e1 e8 r,f3 d5 r","e6 r,d5 r","r2qkbnr/pp3ppp/2n1p3/1B1p4/3P4/5Q2/PPP2PPP/RNB1R1K1 b kq - 1 8","Qb6 Qxd5",[-13,-194]],
["El otro hueco es d6: un caballo ahí da jaque y ningún peón lo echa. …Be7 no lo cuida: el alfil está clavado contra tu dama.","The other hole is d6: a knight there gives check and no pawn can kick it. …Be7 does not guard it: the bishop is pinned to your queen.","b5 d6 r,g5 d8 r","d6 r","r2qkbnr/1p1n1ppp/p3p3/1N1pP1B1/3p4/3Q1N2/PPP2PPP/R4RK1 b kq - 1 10","Be7 Nd6+ Bxd6 Bxd8 Rxd8 exd6",[43,-266]],
["Más de la mitad de las veces que dejaste el flanco de rey para después, nada te amenazaba. Ahí: caballo, …e6, alfil y enroque.","More than half the times you left the kingside for later, nothing was threatened. Then: knight, …e6, bishop, castle.","g8 f6 g","e8 g","r2qkbnr/pp1npppp/8/3p4/8/5N2/PPPP1PPP/RNBQ1RK1 b kq - 1 6","Ngf6 d4 e6 Bf4 Be7 Nbd2 O-O"],
["¿Y si amenaza de verdad? Busca la jugada que lo para y saca una pieza. Re1 quiere Bxd5: …Be7 tapa la columna e.","And if the threat is real? Find the move that stops it and brings out a piece. Re1 wants Bxd5: …Be7 closes the e-file.","f8 e7 g,g2 d5 r","e6 r","r2qkb1r/pp1n1ppp/4p3/3p1n2/3B1P2/2P3P1/PP3PBP/RN1QR1K1 b kq - 4 11","Be7 Nd2 Nxd4 cxd4"]]
for s in ST:
    b=chess.Board(s[4])
    for m in (s[5].split() if len(s)>5 else []):b.push_san(m)
P={'t':{'es':'Tu rey en e8','en':'Your king on e8'},'flip':True,'tx':{'t':{'es':'Tu rey en e8','en':'Your king on e8'},'btn':{'es':'Tu rey en e8','en':'Your king on e8'},'gate':{'es':'Partidas tuyas con negras: tu rey sigue en e8.|¿Amenaza algo de verdad? Páralo.|¿No? Saca el flanco de rey y enroca.','en':'Your games with Black: your king is still on e8.|A real threat? Stop it.|No threat? Bring out the kingside and castle.'}},'steps':ST}
H='''/* «Tu rey en e8» (Jan 1, 2027; his words: "the pawn on e is really weak", "I can't castle because maybe I'm being attacked, or trying to prevent something").
   Generated by tools/rey.py from his 250 Caro-Kann / Slav games since October (Stockfish depth 19-20). Castled by move 12: he 24 %, opponents 58 %. At the same move
   number his big mistakes are 5 per 100 moves more often with the king at home (95 %: 2.4 to 8.0). Of 1,254 moves that were not a kingside move, 44 % answered a real threat; 56 % did not. */
'''
dj=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
open(sys.argv[2],'w',encoding='utf8').write(H+'Object.assign(window.GPLAN=window.GPLAN||{},{"rey":'+dj(P)+'});\nObject.assign(window.GAMB=window.GAMB||{},{"rey":'+dj(R)+'});\n')
print(len(R),'posiciones')
