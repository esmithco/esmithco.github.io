"""Builds ajedrez/avance.js: the board plan against the Caro Advance + the positions of his games (gamb.json).
   python3 avance.py <ajedrez dir>/   (run where gamb.json is: ~/ChessOUT-datos/avance)"""
import sys
import json,chess
D=sys.argv[1].rstrip('/')+'/'
B='e4 c6 d4 d5 e5 '
def F(m):
    b=chess.Board()
    for s in (B+m).split(): b.push_san(s)
    return b.fen()
st=[]
def S(es,en,ar,ri,fen,mv='',ev=None):
    b=chess.Board(fen)
    for m in mv.split(): b.push_san(m)
    x=[es,en,ar,ri,fen,mv]
    if ev:x.append(ev)
    st.append(x)
S('El Avance (3.e5). Sus peones de d4 y e5 cierran el centro y le dan espacio. Saca primero tu alfil: …Bf5. Después, …e6.','The Advance (3.e5). Their d4 and e5 pawns close the center and take space. Your bishop comes out first: …Bf5. Then …e6.','c8 f5 g','d4 r,e5 r',F(''),'Bf5 Nf3 e6')
S('Con el centro cerrado no hay prisa por enrocar. Un caballo a d7 y el otro a e7. Todos miran a d4: es su punto débil.','With the center closed there is no hurry to castle. One knight to d7, the other to e7. They all look at d4: their weak point.','g8 e7 g','d4 r',F('Bf5 Nf3 e6 Be2 Nd7 O-O'),'Ne7 Nbd2 c5 c3 Nc6')
S('¿Cómo rompes? Con …c5. Golpea d4, el peón que sostiene a e5. En tus partidas salió bien 15 de 17 veces.','How do you break? With …c5. It hits d4, the pawn that holds e5. In your games it was fine 15 times out of 17.','c6 c5 g,c5 d4 g','d4 r',F('Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 a4'),'c5 c3 Nc6')
S('¿Cuándo no? Si él ya jugó c4 y tu rey sigue en e8. Las 2 veces que …c5 te salió mal fue así. Aquí, d5! abre todo el centro.','When not? If they already played c4 and your king is still on e8. The 2 times …c5 went wrong were like that. Here, d5! opens the whole center.','c6 c5 r,d4 d5 r','e8 r',F('Bf5 f4 e6 Nf3 Nd7 c4 dxc4 Bxc4'),'c5 d5 exd5 Qxd5 Be6 Qe4',[20,-144])
S('Contra c4: come en c4 y lleva un caballo a d5. Su peón c ya no está: ningún peón puede echarte de ahí.','Against c4: take on c4 and bring a knight to d5. Their c-pawn is gone: no pawn can kick you from there.','d5 c4 g','d5 g',F('Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 c4'),'dxc4 Bxc4 Nb6 Bb3 Ned5 Nc3 Be7')
S('Te pasó 10 veces: el caballo va a f5 y g4 lo echa. Antes de …Nf5, mira g4. Si puede jugarlo, enroca o frénalo con …h5.','It happened to you 10 times: the knight goes to f5 and g4 kicks it. Before …Nf5, look at g4. If they can play it, castle or stop it with …h5.','e7 f5 r,g2 g4 r','f5 r','2rqk2r/pp1nnppp/4p3/3pP3/1b1P1P2/2NQ4/PP1BN1PP/R4RK1 b k - 6 12','Nf5 g4 Nh4 Nb5 Be7 Nxa7',[-43,-229])
S('¿Dónde enrocas? Corto, casi siempre: …Be7 y …O-O, entre las jugadas 10 y 15. En 32 partidas de maestros: 12 corto, 2 largo.','Where do you castle? Short, almost always: …Be7 and …O-O, between moves 10 and 15. In 32 master games: 12 short, 2 long.','e8 g8 g','g8 g',F('Bf5 Nf3 e6 Nc3 Nd7 Bd3 Bxd3 Qxd3 Ne7 O-O c5 Re1 cxd4 Nb5 Nc6 Nbxd4 Be7 c3'),'O-O')
S('¿Y si avanza f4 y g4? Su rey se queda sin peones. No enroques delante de ellos: golpea ya con …c5. Si come, …Bxc5 no lo deja enrocar.','And if they push f4 and g4? Their king loses its pawns. Do not castle in front of them: hit now with …c5. If they take, …Bxc5 stops castling.','c6 c5 g,f8 c5 g','g1 r',F('Bf5 f4 e6 Nf3'),'c5 dxc5 Bxc5')
P={"avance":{"t":{"es":"Contra el Avance (3.e5)","en":"Against the Advance (3.e5)"},"flip":True,"tx":{
 "t":{"es":"Contra el Avance","en":"Against the Advance"},"btn":{"es":"Contra el Avance","en":"The Advance"},
 "gate":{"es":"Posiciones de tus partidas con el centro cerrado.|¿Rompes con …c5, enrocas o sacas otra pieza?|Antes de poner un caballo en f5, mira g4.","en":"Positions from your games with a closed center.|Break with …c5, castle, or bring out a piece?|Before a knight goes to f5, look at g4."}},"steps":st}}
G=json.load(open('gamb.json'))
h='''/* Against the Caro Advance (Dec 25; his words: "I start with a Caro-Kann and they don't take, they push the pawn; I bring my bishop out, then my pawn, and everything is closed… they have a lot of space, I don't know how to break or where to castle").
   GPLAN.avance = the plan on the board, GAMB.avance = positions from HIS games (row format of gambitos.js + r[13] = the reason in words, written by hand and checked on the board).
   Data: his 63 Advance games (28 with ...Bf5 since October: 9 won, 1 drawn, 18 lost), Stockfish depth 15 then 19; master games = maestros.js. */
'''
open(D+'avance.js','w').write(h+'Object.assign(window.GPLAN=window.GPLAN||{},'+json.dumps(P,ensure_ascii=False,separators=(',',':'))+');\nObject.assign(window.GAMB=window.GAMB||{},{"avance":'+json.dumps(G,ensure_ascii=False,separators=(',',':'))+'});\n')
print(len(st),len(G))
