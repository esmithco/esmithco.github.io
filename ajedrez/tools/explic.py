"""Hand-written, engine-checked explanations for the Aprende planes positions (Dec 10: "the why must be calculated and well explained,
or well chosen"). Every line below was checked with Stockfish depth 20 (scratch expl/). Writes explic.js.
Scene = (moves played from the exercise position, marks, es, en). Marks: 'SAN:c' arrow of a legal move, 'e4f6:c' arrow between squares,
'@e6:c' ring. c = g (good) r (bad) b (the option being asked about)."""
import json, chess, sys
DROP_LESSONS=['badb']   # its 'now' positions were tactics (forks, free pawns) or already lost; Alfil bueno y malo is taught in Cambios
DROP=[ # badly chosen: a tactic, a free piece, both options lost, or no clear reason
 '1r2r2k/pp5p/4Bqp1/4R3/2P3b1/PP1P4/6PP/R3Q1K1 w', 'r3kb1r/1p3pp1/4p2p/1p1p1b2/n1pP4/P1P1PP1P/1P1N2PB/2R1KB1R w',
 '2k1r3/1bp4p/pp1p2pB/3P3n/6P1/2N2q2/PPPQ4/2K4R w', '8/3Bk3/8/3p4/3P4/KPP5/P4r2/8 b', '8/3k3p/1p2p1p1/3pPn2/p2N3P/P3PP2/1P1K4/8 w',
 '5r2/6K1/3k4/1p6/8/p7/4R3/8 w', 'r2qk2r/p1ppbpp1/bp2p1p1/n5N1/Q2P3P/2P1PNB1/PP1K1PP1/R6R w', 'r1b2rk1/pp2bppp/2n1pn2/qB1p4/3P1B2/1RP1PN2/P1QN1PPP/4K2R w',
 '6nr/2p2kpp/2q1pp2/3p1b2/3P4/Q1P1P1B1/P1rN1PPP/1R2K2R w', '4kb1r/pp3ppp/1qn1p3/3pPnB1/3P2P1/1N3N2/PP1Q1P1P/2R3K1 b',
 '2b3r1/8/2nk2N1/pBNp1pbP/3p2p1/2P3P1/P4KP1/7R w', '8/pp1k2p1/2p1p3/3pP3/3P2P1/2KQq2P/PPP5/8 b']
DROP_IN=[('rook','8/5k1p/5p2/P2p2p1/1p1P2P1/r6P/4KP2/R7 w')]   # the same position is in 'pend'
S={}
def sc(fen,*scenes): S[fen]=scenes
# ---------- pyramid: e4 ----------
sc('2r1kb1r/pp6/1qn1pp2/2pp1npp/3P4/2P1PN1P/PPQN1PPB/R3K2R w',
 ('','e4:g','e4 ataca su caballo de f5 y abre el centro mientras su rey sigue en e8.','e4 hits the f5 knight and opens the centre while their king is still on e8.'),
 ('e4 dxe4','Nxe4:g Qxe4:r','Si …dxe4, recupera con el caballo, no con la dama.','If …dxe4, take back with the knight, not the queen.'),
 ('e4 dxe4 Nxe4','e4f6:g @f6:r','Nxe4 amenaza Nxf6+: un peón con jaque y su rey ya no podrá enrocar. Con Qxe4 no amenazas nada y la ventaja casi se va.','Nxe4 threatens Nxf6+: a pawn with check, and their king can no longer castle. Qxe4 threatens nothing and the edge almost disappears.'),
 ('','O-O:b','¿Y si enrocas primero? Parece lo prudente…','And castling first? It looks careful…'),
 ('O-O','g4:r','…pero …g4 echa tu caballo de f3 y sus peones de g y h van contra TU rey. Ahora el que está peor eres tú.','…but …g4 kicks your f3 knight and their g- and h-pawns go for YOUR king. Now you are the worse side.'),
 ('','Qb3:b','En tu partida, Qb3: ofrece cambiar damas (…Qxb3), el centro sigue cerrado y se pierde el momento.','In your game, Qb3: it offers a queen trade (…Qxb3), the centre stays closed and the moment is gone.'))
sc('r1bqk2r/1pp2pp1/p1nbpn1p/3p4/3P1B2/2PBPN2/PP1N1PPP/R2QK2R w',
 ('','e4:r @f4:r @e3:g','¿e4 ahora? Mira tu alfil de f4: solo lo defiende el peón de e3.','e4 now? Look at your f4 bishop: only the e3 pawn guards it.'),
 ('e4','Bxf4:r','Con e4 se queda solo: …Bxf4 y pierdes el alfil.','After e4 it is alone: …Bxf4 and you lose the bishop.'),
 ('','Bg3:g O-O:g','Primero pon el alfil a salvo (Bg3) o enroca (O-O). La ruptura, después.','First put the bishop safe (Bg3) or castle (O-O). The break comes later.'))
sc('r2qk2r/pp1nbpp1/4pn1p/2pp1b2/3P1B2/2P1PN1P/PP1NBPP1/R2QK2R w',
 ('','e4:r @f5:r','¿e4 ahora? Su alfil de f5 vigila e4.','e4 now? Their f5 bishop watches e4.'),
 ('e4 dxe4','e4f3:r','Si …dxe4 no puedes recuperar (el alfil cubre e4) y su peón echa tu caballo de f3: pierdes material.','After …dxe4 you cannot take back (the bishop covers e4) and the pawn kicks your f3 knight: you lose material.'),
 ('','O-O:g','Primero O-O: tu rey a salvo y tus piezas listas. e4, más adelante.','First O-O: your king safe and your pieces ready. e4 later.'))
sc('r2qkb1r/pp1n1ppp/2p1p1n1/3p1b2/3P1B2/2P1PN1P/PP1N1PP1/R2QKB1R w',
 ('','e4:r @f4:r @f3:r','¿e4 ahora? Mira tus piezas de f4 y f3.','e4 now? Look at your pieces on f4 and f3.'),
 ('e4 dxe4','e4f3:r g6f4:r','…dxe4 ataca tu caballo de f3, y tu alfil de f4 ya no tiene el peón de e3 (lo ataca su caballo de g6). No puedes salvar las dos piezas.','…dxe4 hits your f3 knight, and your f4 bishop has lost the e3 pawn (their g6 knight hits it). You cannot save both pieces.'),
 ('','g4:g','Primero g4: echa su alfil de f5.','First g4: kick their f5 bishop.'))
# ---------- chain: hit the base ----------
sc('r2qkb1r/p2b1ppp/2p1p3/3pPn2/3P1P2/5N2/PP4PP/RNBQ1RK1 b',
 ('','c5:g @d4:r','…c5 ataca d4, la base de su cadena. Ya lo ataca tu caballo de f5, y su caballo de b1 y su alfil de c1 siguen en casa.','…c5 hits d4, the base of their chain. Your f5 knight already hits it, and their b1 knight and c1 bishop are still at home.'),
 ('c5 dxc5','Bxc5+:g','Si dxc5, …Bxc5+ con jaque: tu alfil sale con tiempo y el centro es tuyo.','If dxc5, …Bxc5+ with check: your bishop comes out with tempo and the centre is yours.'),
 ('c5 a4 cxd4','Nxd4:r','Si no hace nada, …cxd4 y ganas el peón: si Nxd4, …Qb6 clava su caballo contra su rey.','If they do nothing, …cxd4 wins the pawn: if Nxd4, …Qb6 pins the knight to their king.'),
 ('','Rc8:b','¿Y esperar con …Rc8?','And waiting with …Rc8?'),
 ('Rc8','g4:r','g4 echa tu caballo de f5: d4 ya no está atacado y tu presión se va.','g4 kicks your f5 knight: d4 is no longer attacked and your pressure is gone.'),
 ('Qb6 Nc3','c3a4:r','En tu partida, …Qb6 primero: Nc3 saca su caballo y Na4 controla c5. Tu ruptura llega tarde.','In your game, …Qb6 first: Nc3 develops and Na4 controls c5. Your break comes too late.'))
sc('2rqkbnr/pp1n1ppp/4p3/3pP3/3P1P2/2NQ4/PP2N1PP/R1B1K2R b',
 ('','f6:r @g8:r @f8:r','¿…f6 ahora? Tu caballo de g8 y tu alfil de f8 aún no han salido.','…f6 now? Your g8 knight and f8 bishop are still at home.'),
 ('f6','f5:r','f5 ataca e6 y abre el centro contra tu rey.','f5 hits e6 and opens the centre against your king.'),
 ('','g6:g','Primero …g6: frena f5 y prepara tu desarrollo.','First …g6: it stops f5 and prepares your development.'))
sc('2r2rk1/pp1nbppp/1q2p1n1/3pP3/3P1PP1/7P/PP2N1B1/R1BQ1RK1 b',
 ('','f6:r','¿…f6 ahora?','…f6 now?'),
 ('f6','f5:r','f5 echa tu caballo de g6 y rompe en e6.','f5 kicks your g6 knight and breaks on e6.'),
 ('','Nh4:g','Primero …Nh4: ataca su alfil de g2. Después sí, …f6.','First …Nh4: it hits their g2 bishop. Then …f6.'))
sc('r2qkb1r/pp1n1p1p/4p1p1/3pPnN1/3P2Q1/8/PP3PPP/RNB2RK1 b',
 ('','f6:r @e6:r','¿…f6 ahora? Tu peón de f7 es el que defiende e6.','…f6 now? Your f7 pawn is what guards e6.'),
 ('f6','Nxe6:r','Nxe6 ataca tu dama y tu alfil.','Nxe6 hits your queen and your bishop.'),
 ('','Qb6:g','Primero …Qb6: presiona d4.','First …Qb6: pressure on d4.'))
sc('r3kb1r/pp3ppp/1q2p3/3pPnB1/1n1P4/1N3N2/PP1Q1PPP/R4RK1 b',
 ('','f6:r','¿…f6 ahora? Ataca su alfil de g5…','…f6 now? It hits their g5 bishop…'),
 ('f6 exf6','g7f6:r @h8:r','…pero exf6, y si …gxf6, Bxf6 ataca tu torre de h8. Pierdes un peón.','…but exf6, and if …gxf6, Bxf6 hits your h8 rook. You lose a pawn.'),
 ('','h6:g','Primero …h6: echa su alfil de g5.','First …h6: kick their g5 bishop.'))
sc('r3k2r/ppq1bppp/2n1p3/3pP3/P2P4/1N1QPB2/6PP/RR4K1 b',
 ('','f6:r @e8:r','¿…f6 ahora? Tu rey sigue en e8.','…f6 now? Your king is still on e8.'),
 ('f6 exf6 gxf6','e4:r','exf6 y luego e4: pierdes un peón y el centro se abre contra tu rey.','exf6 and then e4: you lose a pawn and the centre opens against your king.'),
 ('','O-O:g','Primero O-O.','First O-O.'))
# ---------- open file ----------
sc('r1b2rk1/pp3p1p/4pBpP/4P1R1/2pq4/8/PPP1Q1P1/1R2K3 w',
 ('','Rd1:g','Rd1 ataca su dama y tu torre se queda con la columna abierta.','Rd1 hits their queen and your rook takes the open file.'),
 ('Rd1 Qc5','@d1:g','Su dama tiene que irse y tu ataque sigue con las damas en el tablero.','Their queen has to move and your attack goes on with queens on the board.'),
 ('','Rg3:b','¿Y Rg3, sin atacar su dama?','And Rg3, without hitting their queen?'),
 ('Rg3','Qg1+:r','…Qg1+ y cambia damas (Qf1 Qxf1+). Sin damas tu ataque se acaba: tablas.','…Qg1+ and the queens come off (Qf1 Qxf1+). Without queens your attack is over: a draw.'),
 ('','Rxg6+:r','En tu partida, Rxg6+: …fxg6 y regalas la torre.','In your game, Rxg6+: …fxg6 and the rook is gone for nothing.'))
sc('r3r1k1/p4pp1/2p1p2p/7n/3QN2R/P4qP1/1P3P2/3RK3 b',
 ('','Red8:g','…Rd8 ataca su dama en la columna abierta.','…Rd8 hits their queen on the open file.'),
 ('Red8 Qc4','Rxd1#:g','No puede apartarla: si Qc4, …Rxd1 es mate.','It cannot step away: if Qc4, …Rxd1 is mate.'),
 ('Red8 Qxd8+ Rxd8','@e1:r','Dos torres suelen valer más que la dama. Aquí no: tienes dos peones más y su rey está solo en el centro.','Two rooks are usually worth more than the queen. Not here: you have two extra pawns and their king is alone in the center.'),
 ('Rab8','Rd3:r','Con …Rab8 no atacas nada: Rd3 tapa la columna y su dama se salva.','…Rab8 attacks nothing: Rd3 blocks the file and their queen is safe.'))
sc('r2qkb1r/pp3ppp/4p3/3n4/2Bn4/2NQ3P/PP3PP1/R1B1K2R b',
 ('','Rc8:r @d5:r @d4:r','¿…Rc8 a la columna abierta? Mira tus caballos de d5 y d4.','…Rc8 to the open file? Look at your knights on d5 and d4.'),
 ('Rc8','Bxd5:r','Bxd5: si …exd5, Qxd4 se lleva el otro caballo. Pierdes una pieza.','Bxd5: if …exd5, Qxd4 takes the other knight. You lose a piece.'),
 ('','Nb4:g','Primero …Nb4: ataca su dama con tiempo.','First …Nb4: it hits their queen with tempo.'))
sc('3r2k1/1pr2pp1/p3p1qp/4P3/2P5/P3QP2/6PP/2R1R1K1 w',
 ('','Rcd1:r @c4:r','¿Rcd1 a la columna abierta? Tu torre de c1 defiende c4.','Rcd1 to the open file? Your c1 rook guards c4.'),
 ('Rcd1 Rxd1 Rxd1','Rxc4:r','Tras los cambios, …Rxc4 y pierdes el peón.','After the trades, …Rxc4 and the pawn is gone.'),
 ('','Rc3:g','Mejor Rc3: c4 sigue defendido.','Better Rc3: c4 stays guarded.'))
sc('r2q1rk1/pp2n1pp/5p2/1Bbpn2Q/8/P5B1/1PP2PPP/RN3RK1 b',
 ('','Re8:r b5e8:r','¿…Re8 a la columna e? Mira la diagonal de su alfil de b5.','…Re8 to the e-file? Look at the diagonal of their b5 bishop.'),
 ('Re8 Bxe5 fxe5','Bxe8:r','Bxe5, …fxe5 y Bxe8: pierdes la torre por el alfil.','Bxe5, …fxe5 and Bxe8: you lose the rook for the bishop.'),
 ('','a6:g','Primero …a6: echa su alfil de b5.','First …a6: kick their b5 bishop.'))
sc('r2q1rk1/pp2n1pp/5pn1/1Bbp3Q/8/P1N3B1/1PP2PPP/R4RK1 b',
 ('','Re8:r b5e8:r','¿…Re8? e8 está en la diagonal de su alfil de b5.','…Re8? e8 is on the diagonal of their b5 bishop.'),
 ('Re8','Bxe8:r','Bxe8 y pierdes la torre por el alfil.','Bxe8 and you lose the rook for the bishop.'),
 ('','f5:g Bd4:g','Mejor …f5 o …Bd4: tu torre se queda segura.','Better …f5 or …Bd4: your rook stays safe.'))
sc('n2r2k1/1p2bppb/p1p1p2p/4P3/P1N1P3/2Pr1BB1/5PPP/R3R1K1 w',
 ('','Red1:r @e4:r','¿Red1 a la columna abierta? Tu torre de e1 defiende e4.','Red1 to the open file? Your e1 rook guards e4.'),
 ('Red1','Bxe4:r','…Bxe4 (su alfil de h7) y pierdes el peón.','…Bxe4 (their h7 bishop) and the pawn is gone.'),
 ('','Nd6:g','Mejor Nd6: tu caballo entra en la casilla fuerte.','Better Nd6: your knight goes to the strong square.'))
# ---------- pawn endings: count before the last trade ----------
sc('8/pp2k3/4pp2/4n3/6P1/5NP1/P4P2/6K1 w',
 ('','Nxe5:g','Nxe5 cambia la última pieza. Antes, cuenta el final de peones.','Nxe5 trades the last piece. Count the pawn ending first.'),
 ('Nxe5 fxe5','@e6:r @e5:r','Tras …fxe5 sus peones de e6 y e5 quedan doblados: valen como uno.','After …fxe5 their e6 and e5 pawns are doubled: they count as one.'),
 ('Nxe5 fxe5','@f2:g @g3:g @g4:g','En el flanco de rey tienes 3 peones contra esos 2 doblados: harás un peón pasado. El final es tuyo.','On the kingside you have 3 pawns against those 2 doubled ones: you will make a passed pawn. The ending is yours.'),
 ('','Nh2:b','Si no cambias (Nh2), su caballo sigue fuerte en e5 y es tablas.','If you don\'t trade (Nh2), their e5 knight stays strong and it is a draw.'))
sc('8/2K2p2/6p1/2NkP2p/4bP2/8/7P/8 w',
 ('','Nxe4:r','¿Cambiar la última pieza? Cuenta antes el final de peones.','Trade the last piece? Count the pawn ending first.'),
 ('Nxe4 Kxe4','e4f4:r @c7:r','Su rey come f4 y luego e5; el tuyo está lejos, en c7. Final perdido.','Their king takes f4 and then e5; yours is far away on c7. Lost ending.'),
 ('','Nb7:g','Con las piezas aguantas: Nb7.','With the pieces on you hold: Nb7.'))
sc('8/5k1p/5p2/P2p2p1/1p1P2P1/r6P/4KP2/R7 w',
 ('','Rxa3:r','¿Cambiar torres? Mira qué peón queda.','Trade rooks? Look at which pawn is left.'),
 ('Rxa3 bxa3','a3a1:r','Tras …bxa3, su peón de a3 es pasado y nadie lo para: corona.','After …bxa3, their a3 pawn is passed and nothing stops it: it queens.'),
 ('','Rb1:g','Mantén las torres: Rb1 ataca b4.','Keep the rooks: Rb1 hits b4.'))
sc('8/6p1/2p2p1p/2rk4/5P2/1PR4P/4K1P1/8 w',
 ('','Rxc5+:r','¿Cambiar torres? Cuenta el final de peones.','Trade rooks? Count the pawn ending.'),
 ('Rxc5+ Kxc5','c5b4:r @b3:r','Su rey entra por b4 y come b3. El tuyo no llega.','Their king walks in via b4 and takes b3. Yours is too late.'),
 ('','Re3:g','Mantén las torres: Re3.','Keep the rooks: Re3.'))
sc('8/8/4pk2/P1Q4p/1P1P2pP/2q5/6P1/6K1 b',
 ('','Qxc5:r @a5:r','¿Cambiar damas? Mira su peón de a5.','Trade queens? Look at their a5 pawn.'),
 ('Qxc5 dxc5','a5a8:r','Tras dxc5 su peón de a5 corre y corona: tu rey no llega.','After dxc5 their a5 pawn runs and queens: your king is too far.'),
 ('','Qe1+:g','Con jaques (…Qe1+) haces tablas.','With checks (…Qe1+) you draw.'))
sc('6k1/5pp1/4p2p/pR2r3/2P5/8/5PPP/2K5 b',
 ('','Rxb5:r','¿Cambiar torres?','Trade rooks?'),
 ('Rxb5 cxb5','b5b8:r','Tras cxb5 su peón b corre y corona: tu rey está lejos.','After cxb5 their b-pawn runs and queens: your king is far away.'),
 ('','Rg5:g','Mantén las torres: …Rg5.','Keep the rooks: …Rg5.'))
# ---------- rook endings: behind the passed pawn, active rook ----------
sc('8/5pkp/4p1p1/R7/P1p4P/5PK1/2r2P2/8 b',
 ('','@c2:r @c4:g','Tu torre está DELANTE de tu peón c4: le tapa el camino.','Your rook stands IN FRONT of your c4 pawn: it blocks its way.'),
 ('','Ra2:g','…Ra2 la pone DETRÁS de su peón a: lo frena desde atrás y tu peón c queda libre.','…Ra2 puts it BEHIND their a-pawn: it stops it from behind and frees your c-pawn.'),
 ('Ra2 Ra8','Kf6:g','Después tu rey va a frenar su peón a (…Kf6, …Ke7, …Kd7) y tu peón c corre.','Then your king goes to stop their a-pawn (…Kf6, …Ke7, …Kd7) and your c-pawn runs.'),
 ('c3','Rc5:r','En tu partida, …c3: Rc5 y su torre se pone detrás de TU peón. Tablas.','In your game, …c3: Rc5 and their rook gets behind YOUR pawn. A draw.'))
sc('8/6R1/1p1kr3/1p6/1P2p3/1P2KpP1/7P/8 w',
 ('','Rf7:g','Rf7: tu torre va detrás de su peón pasado f3 y lo ataca.','Rf7: your rook goes behind their passed f3 pawn and hits it.'),
 ('Rf7 Ke5','Rf4:g','Luego Rf4: frena el peón y ataca e4. Sus peones caen.','Then Rf4: it stops the pawn and hits e4. Their pawns fall.'),
 ('Rb7 Ke5','@e5:r @f3:r','En tu partida, Rb7 (a por b6): …Ke5 y su rey apoya sus peones e y f. Tablas.','In your game, Rb7 (going for b6): …Ke5 and their king supports the e- and f-pawns. A draw.'))
sc('8/3k4/R7/2Kp1p2/8/8/3r4/8 w',
 ('','Rf6:g','Tiene dos peones pasados. Rf6 se pone detrás del de f5 y lo ataca.','They have two passed pawns. Rf6 gets behind the f5 one and hits it.'),
 ('Rf6 Rf2','Kxd5:g','…Rf2 lo defiende, y tu rey come d5. Tablas.','…Rf2 guards it, and your king takes d5. A draw.'),
 ('','Ra1:b Rd6+:r','Si te alejas (Ra1) o das jaques (Rd6+, tu partida), su rey y sus dos peones avanzan juntos: pierdes.','If you step away (Ra1) or give checks (Rd6+, your game), their king and both pawns advance together: you lose.'))
sc('3rk3/p1R3p1/5p2/4p2p/3p4/1P1K1P2/P5PP/8 b',
 ('','@a7:r @g7:r','Su torre en tu séptima fila ataca a7 y g7.','Their rook on your seventh rank hits a7 and g7.'),
 ('','Rd7:g','…Rd7 la desafía y defiende la fila.','…Rd7 challenges it and guards the rank.'),
 ('Rd7 Rxd7 Kxd7','@d4:g','Si cambia torres, el final de peones es tuyo: tu peón d4 es pasado y está protegido.','If they trade rooks, the pawn ending is yours: your d4 pawn is passed and protected.'),
 ('a5','Rxg7:r','Con …a5, Rxg7 y su torre come tus peones.','With …a5, Rxg7 and their rook eats your pawns.'))
sc('8/kpR5/7p/1P4p1/P7/8/1r6/5K2 w',
 ('','Rh7:g','Sus peones g y h son los peligrosos. Rh7 los ataca desde atrás.','Their g- and h-pawns are the dangerous ones. Rh7 attacks them from behind.'),
 ('Rh7 Rb4','Rxh6:g','h6 cae y su torre tiene que ir a por tus peones: tablas.','h6 falls and their rook has to go after your pawns: a draw.'),
 ('Rc5 Ra2','@g5:r @h6:r','Si defiendes con Rc5, tu torre queda pasiva: sus peones g y h avanzan y coronan.','If you defend with Rc5 your rook is passive: their g- and h-pawns advance and queen.'))
sc('3r4/8/1p6/1k3P2/3p2R1/6P1/7P/6K1 w',
 ('','Rf4:r @d4:r','¿Rf4 para apoyar tu peón f? Mira su peón d4.','Rf4 to support your f-pawn? Look at their d4 pawn.'),
 ('Rf4 d3','d3d1:r','…d3 y …d2: su peón corre y tu torre llega tarde.','…d3 and …d2: their pawn runs and your rook is too late.'),
 ('','Kf2:g','Tu rey a frenar el peón d: Kf2.','Your king goes to stop the d-pawn: Kf2.'))
sc('3r4/8/1p3P2/1k6/6R1/3p2P1/7P/6K1 w',
 ('','Rf4:r','¿Rf4 otra vez? Ya es tarde para frenar su peón de d3.','Rf4 again? It is too late to stop their d3 pawn.'),
 ('Rf4 d2','d2d1:r','…d2 y corona.','…d2 and it queens.'),
 ('','f7:g','Corre tú: f7. Tu peón también llega a coronar.','Race instead: f7. Your pawn gets there too.'))
sc('8/4Kpp1/1k2p3/3p3p/P4P2/1PR3PP/1r6/8 b',
 ('','Ra2:r','¿…Ra2 a por su peón a4?','…Ra2 going for the a4 pawn?'),
 ('Ra2','Kxf7:r','Kxf7 y su rey se come tus peones del flanco de rey.','Kxf7 and their king eats your kingside pawns.'),
 ('','d4:g','Mejor …d4: tu peón pasado corre y su torre tiene que frenarlo.','Better …d4: your passed pawn runs and their rook has to stop it.'))
sc('8/8/6p1/8/P5p1/1R6/1P4rk/2K5 w',
 ('','Ra3:r','¿Ra3 para defender? No frena nada.','Ra3 to defend? It stops nothing.'),
 ('Ra3','g3:r','…g3: su peón corre con el apoyo de su rey y su torre.','…g3: their pawn runs with their king and rook behind it.'),
 ('','Rb6:g a5:g','Juega activo: Rb6 ataca g6, o corre con a5.','Play actively: Rb6 hits g6, or run with a5.'))
sc('2k1r3/1p6/p1p5/P1P1p1pP/3P2K1/8/1P6/5R2 b',
 ('','Rg8:r','¿…Rg8 para defender g5?','…Rg8 to guard g5?'),
 ('Rg8','dxe5:r','dxe5 y pierdes tu peón e.','dxe5 and your e-pawn is gone.'),
 ('','e4:g','Mejor …e4: tu peón pasado avanza y tu torre lo empuja desde atrás (e8).','Better …e4: your passed pawn advances and your rook pushes it from behind (e8).'))

# ---------- Cambios (Dec 10): only positions whose why fits in one or two concrete sentences; every other trade row is turned off ----------
# (lesson, row index in cambios.js, es, en, rings 'sq c,...')  — indexes resolved to board+side keys below
TD=[
 ('tb',1,'Tu alfil de f4 es el malo: tus peones de d4, e3 y f2 están en casillas oscuras. Su alfil lo ataca: cámbialo. Si te retiras a g3, …f4 lo encierra todavía más y abre la columna f contra tu peón de f2.',
  'Your f4 bishop is the bad one: your d4, e3 and f2 pawns are on dark squares. Their bishop attacks it: trade. If you retreat to g3, …f4 shuts it in even more and opens the f-file against your f2 pawn.','d4 r,e3 r,f2 r'),
 ('tb',7,'Bxd1 obliga a retomar con el rey: la torre de a1 no llega, su caballo de b1 la tapa. Su rey pierde el enroque y tu …O-O-O llega con jaque.',
  'Bxd1 forces the king to take back: the a1 rook cannot, its b1 knight is in the way. Their king loses castling and your …O-O-O comes with check.','e1 r,b1 r'),
 ('tb',8,'Su alfil de f8 ataca el tuyo. Si te retiras (Be3), …Ncxe5 y pierdes el peón de e5. Bxf8: retome como retome, pierde el enroque corto y tú ganas tiempo para Re1, que cuida e5.',
  'Their f8 bishop attacks yours. If you retreat (Be3), …Ncxe5 and your e5 pawn is gone. Bxf8: whatever takes back, they lose short castling and you gain time for Re1, guarding e5.','e5 r,c6 r,g6 r'),
 ('tb',11,'Su alfil de d7 es el malo: sus peones de d5, e6 y f7 están en casillas claras. El tuyo es el bueno: no lo cambies. Bd3 apunta a su rey (h7) y su alfil sigue tapado.',
  'Their d7 bishop is the bad one: their d5, e6 and f7 pawns are on light squares. Yours is the good one: keep it. Bd3 aims at their king (h7) and their bishop stays blocked.','d5 g,e6 g,f7 g,h7 g'),
 ('tb',12,'Su alfil de g7 defiende el enroque, pero está bloqueado: tu alfil de f6 le tapa el peón de f7 y no puede jugar …f5. Si cambias, …Kxg7 y luego …f5 le liberan el juego: pasas de +1.2 a +0.3. Además ese alfil es su pieza mala, porque sus peones de c7, d6 y e5 están en casillas oscuras. No le quites su peor pieza. g4 le quita también la casilla f5 a su caballo.',
  'Their g7 bishop defends the castle, but it is blocked: your f6 bishop covers their f7 pawn, so no …f5. If you trade, …Kxg7 and then …f5 free their game: you go from +1.2 to +0.3. Also that bishop is their bad piece, because their c7, d6 and e5 pawns are on dark squares. Do not take their worst piece off. g4 also takes f5 away from their knight.','f7 r,f5 r,c7 g,d6 g,e5 g'),
 ('tb',13,'Su alfil de c3 es el malo: sus peones de d4, e3 y f2 están en casillas oscuras. El tuyo es el bueno: retíralo (…Be7) y que se quede con su alfil malo. Si cambias, su caballo de b5 vuelve a c3 y presiona d5.',
  'Their c3 bishop is the bad one: their d4, e3 and f2 pawns are on dark squares. Yours is the good one: retreat it (…Be7) and leave them their bad bishop. If you trade, their b5 knight comes back to c3 and hits d5.','d4 g,e3 g,f2 g'),
 ('tn',7,'…Bxc3: retome con el peón o con la dama, después …Bxf3 gxf3 le rompe los peones de su enroque. Ese daño vale más que tu alfil.',
  '…Bxc3: whether they take back with the pawn or the queen, then …Bxf3 gxf3 breaks the pawns in front of their king. That damage is worth more than your bishop.','f3 g,g2 g'),
# Dec 12: 'Alfil o caballo' rebuilt — his complaint: the reasons said "trade" while their knight was attacking him, and the closed-centre rule
# did not match the examples. Rows 3, 4, 9, 10 (forced answers to an attack) are out; 11, 13, 14 and the new 18-21 are quiet positions
# (null-move: nothing of his is attacked), checked at depth 20.
 ('tn',11,'Tu alfil de c5 ata su caballo de e7: lo tienen que cuidar su rey y su alfil de f8. Si cambias (Bxe7 Bxe7), lo desatas todo y te quedas sin tus dos alfiles. Mejor Nc3: sacas tu última pieza y sigue atado.',
  'Your c5 bishop ties down their e7 knight: their king and their f8 bishop must guard it. If you trade (Bxe7 Bxe7), everything is untied and your bishop pair is gone. Better Nc3: your last piece comes out and it stays tied.','e7 r,c5 g'),
 ('tn',13,'Tu alfil de e4 está en el centro y le tapa la diagonal a su alfil de g2. Si cambias (…Bxf3 Bxf3), su alfil queda libre y ataca tu peón de d5. Mejor …h6: tu alfil se queda en e4.',
  'Your e4 bishop sits in the centre and blocks the diagonal of their g2 bishop. If you trade (…Bxf3 Bxf3), their bishop is free and hits your d5 pawn. Better …h6: your bishop stays on e4.','e4 g,g2 r,d5 r'),
 ('tn',14,'Su caballo de a3 está en el borde, sin casillas: es su peor pieza. No le des tu alfil por él: si …Bxa3 Bxa3, su alfil apunta a f8 y ya no puedes enrocar corto. Mejor …Nh6 y enroca.',
  'Their a3 knight is on the edge with no squares: it is their worst piece. Don\u2019t give your bishop for it: after …Bxa3 Bxa3 their bishop aims at f8 and you can no longer castle short. Better …Nh6 and castle.','a3 r,f8 r'),
 ('tn',18,'Tu alfil de b2 manda en la diagonal larga y él ya no tiene alfil de casillas oscuras para pelearla. Si cambias (Bxf6 Qxf6), la diagonal pasa a su dama y ataca tu torre de a1. Mejor enroca (O-O): tu alfil sigue mandando.',
  'Your b2 bishop rules the long diagonal and they have no dark-squared bishop left to fight it. If you trade (Bxf6 Qxf6), the diagonal goes to their queen and it hits your a1 rook. Better castle (O-O): your bishop keeps ruling.','b2 g,a1 r'),
 ('tn',19,'Tu alfil de g2 cuida las casillas blancas de tu enroque (f3, h3) y mira toda la diagonal. Si lo das (Bxd5 Nxd5), su alfil de c8 se queda sin rival en esas casillas. Mejor c4: echa su caballo de d5 y tu alfil sigue en g2.',
  'Your g2 bishop guards the light squares around your king (f3, h3) and sees the whole diagonal. If you give it (Bxd5 Nxd5), their c8 bishop has no rival on those squares. Better c4: it kicks the d5 knight and your bishop stays on g2.','g2 g,f3 r,h3 r'),
 ('tn',20,'Si retoma con el alfil (…Bxf6), Qxd6 gana su peón de d6. Si retoma con el peón (…gxf6), sus peones de f quedan doblados y su enroque corto, roto. Si esperas (Na4), …O-O y …Nh5: es él quien te cambia tu alfil, y sin daño.',
  'If they take back with the bishop (…Bxf6), Qxd6 wins the d6 pawn. If they take back with the pawn (…gxf6), their f-pawns are doubled and their short castle is broken. If you wait (Na4), …O-O and …Nh5: they trade your bishop, and with no damage.','d6 r,f7 r'),
 ('tn',21,'Su caballo de e4 está plantado en el centro y ningún peón tuyo lo puede echar. Bxe4 fxe4: se lo quitas, sus peones de e quedan doblados y tu otro alfil va a c5, desde donde no le deja enrocar. Si esperas (c4), …O-O y ya enrocó.',
  'Their e4 knight is planted in the centre and none of your pawns can kick it. Bxe4 fxe4: it is gone, their e-pawns are doubled and your other bishop goes to c5, where it stops them castling. If you wait (c4), …O-O and they have castled.','e4 r,c5 g'),
 ('ta',3,'Vas dos peones arriba. Su alfil ataca el tuyo: cámbialo, una pieza menos para que él te ataque. Si te retiras (Bb2), …f5 abre el juego contra tu rey, todavía en e1.',
  'You are two pawns up. Their bishop attacks yours: trade it, one piece fewer to attack you. If you retreat (Bb2), …f5 opens the game against your king, still on e1.','e1 r,f8 g'),
 ('ta',4,'Vas una calidad arriba y su caballo ataca tu torre de h1 y tu peón de f5. Rxg8+ Kxg8 Rg1: cambias una torre y la otra clava su caballo contra su rey. Si mueves la torre (R1h3), …Nxf5.',
  'You are an exchange up and their knight attacks your h1 rook and your f5 pawn. Rxg8+ Kxg8 Rg1: one pair of rooks goes and your other rook pins the knight to their king. If you move the rook (R1h3), …Nxf5.','h1 r,f5 r,g3 g'),
 ('ta',7,'Vas una calidad arriba y sus dos caballos (d4, g4) te atacan. Nxd4 exd4 Bxg4: se cambian dos piezas cada uno. Ya no queda nadie cerca de tu rey y sigues con la calidad de más.',
  'You are an exchange up and their two knights (d4, g4) are attacking. Nxd4 exd4 Bxg4: two pieces each come off. Nothing is left near your king and you keep the extra exchange.','d4 r,g4 r'),
 ('ta',8,'Vas dos peones arriba. Rxb7 Bxb7: cambias torres y su peón de b3 se queda sin defensa; tu dama lo gana.',
  'You are two pawns up. Rxb7 Bxb7: the rooks come off and their b3 pawn is left without a defender; your queen wins it.','b3 r'),
 ('ta',11,'Vas abajo: una pieza por un peón. No cambies tu caballo por su alfil (…Nxc2): te quedas sin ataque. …Nf3: tu caballo y tu dama apuntan a su rey (h2) y él tiene que defenderse.',
  'You are behind: a piece for a pawn. Do not trade your knight for their bishop (…Nxc2): your attack is gone. …Nf3: your knight and queen aim at their king (h2) and they must defend.','h2 r,c2 g'),
 ('ta',17,'Vas dos peones abajo. Si cambias (Bxe4 fxe4), su peón de e4 queda fuerte, protegido por d5, y con menos piezas sus peones de más deciden. Bf3: guarda tu alfil y sigue luchando.',
  'You are two pawns down. If you trade (Bxe4 fxe4), their e4 pawn is strong, protected by d5, and with fewer pieces their extra pawns decide. Bf3: keep your bishop and fight on.','e4 r,d5 r'),
 ('tp',1,'Su caballo de d5 es su mejor pieza: ataca tu alfil de e7 y la casilla c7. …Nxd5 exd5: se lo quitas. Si mueves el rey (…Kd8), Nxe7 y te quedas sin tu alfil.',
  'Their d5 knight is their best piece: it attacks your e7 bishop and c7. …Nxd5 exd5: it is gone. If you move the king (…Kd8), Nxe7 and your bishop is gone.','d5 r,e7 r,c7 r'),
 ('tp',11,'Tu alfil de d3 es tu mejor pieza. Si lo cambias (Bxg6 hxg6), le abres la columna h a su torre. h4: amenazas h5 y su caballo se va al rincón.',
  'Your d3 bishop is your best piece. If you trade it (Bxg6 hxg6), you open the h-file for their rook. h4: you threaten h5 and their knight goes to the corner.','d3 g,h8 r'),
 ('tp',12,'Tu caballo de f5 es tu mejor pieza: presiona d4 y e3. Si lo cambias (…Nxe3 fxe3), su peón de e3 cuida d4 y tu presión se acaba. …Bd6 sale atacando su dama.',
  'Your f5 knight is your best piece: it presses d4 and e3. If you trade it (…Nxe3 fxe3), their e3 pawn guards d4 and your pressure is over. …Bd6 develops hitting their queen.','f5 g,d4 r'),
 ('tp',13,'Tu alfil de g4 está fuera de tu cadena de peones: en f5 ningún peón lo puede echar y mira toda su posición. Bxd7+ lo cambia por un caballo que no hacía nada.',
  'Your g4 bishop is outside your pawn chain: on f5 no pawn can chase it and it sees their whole position. Bxd7+ trades it for a knight that was doing nothing.','f5 g,d7 r'),
]
# v535 ("being honest, I'm not reading that"): the FIRST thing he reads = one short sentence that stands alone; the long reason waits behind «Más ›»
SHORT={
 ('tb',1):('Tu alfil es el malo: tus peones de d4, e3 y f2 le tapan el camino.','Your bishop is the bad one: your pawns on d4, e3 and f2 block it.'),
 ('tb',7):('Su rey tiene que retomar y pierde el enroque.','Their king has to recapture and can no longer castle.'),
 ('tb',8):('Retome como retome, ya no podrá enrocar corto.','However they recapture, they can no longer castle short.'),
 ('tb',11):('Su alfil es el malo y el tuyo el bueno: no lo cambies.','Their bishop is the bad one and yours is the good one: keep it.'),
 ('tb',12):('Su alfil está encerrado: si lo cambias, le quitas su peor pieza.','Their bishop is shut in: if you trade it, you remove their worst piece.'),
 ('tb',13):('Su alfil es el malo: que se quede con él.','Their bishop is the bad one: let them keep it.'),
 ('tn',7):('Das los alfiles, pero le rompes los peones delante de su rey.','You give your bishops, but you break the pawns in front of their king.'),
 ('tn',11):('Tu alfil obliga a su rey y a su alfil a cuidar ese caballo. Si cambias, quedan libres.','Your bishop makes their king and bishop guard that knight. If you trade, they are free.'),
 ('tn',13):('Tu alfil le tapa la diagonal al suyo. Si cambias, se la abres.','Your bishop blocks their bishop. If you trade, you open its diagonal.'),
 ('tn',14):('Su caballo está en el borde: es su peor pieza. No des tu alfil por él.','Their knight is on the edge: it is their worst piece. Do not give your bishop for it.'),
 ('tn',18):('Tu alfil manda en la diagonal larga. Si cambias, pasa a ser de su dama.','Your bishop rules the long diagonal. If you trade, their queen takes it over.'),
 ('tn',19):('Tu alfil cuida las casillas blancas de tu rey. No lo des.','Your bishop guards the light squares around your king. Keep it.'),
 ('tn',20):('Retome como retome, pierde algo: el peón de d6 o los peones de su enroque.','However they recapture, they lose something: the d6 pawn or their king\'s pawn cover.'),
 ('tn',21):('Ningún peón tuyo puede echar su caballo del centro: quítaselo.','No pawn of yours can kick their central knight: take it off.'),
 ('ta',3):('Vas dos peones arriba: con menos piezas, él ataca menos.','You are two pawns up: with fewer pieces, they attack less.'),
 ('ta',4):('Vas ganando: cambias una torre y la otra clava su caballo.','You are winning: one rook comes off and the other pins their knight.'),
 ('ta',7):('Vas ganando: cambia los caballos que te atacan.','You are winning: trade off the knights that attack you.'),
 ('ta',8):('Vas dos peones arriba: se cambian las torres y además cae su peón de b3.','You are two pawns up: the rooks come off and their b3 pawn falls too.'),
 ('ta',11):('Vas perdiendo: ese caballo es tu ataque. Guárdalo.','You are behind: that knight is your attack. Keep it.'),
 ('ta',17):('Vas perdiendo: con menos piezas, sus peones de más deciden.','You are behind: with fewer pieces, their extra pawns decide.'),
 ('tp',1):('Su caballo de d5 es su mejor pieza: quítaselo.','Their d5 knight is their best piece: take it off.'),
 ('tp',11):('Tu alfil es tu mejor pieza, y el cambio le abre la columna h.','Your bishop is your best piece, and the trade opens the h-file for them.'),
 ('tp',12):('Tu caballo presiona d4 y e3. Si lo cambias, tu presión se acaba.','Your knight presses d4 and e3. If you trade it, the pressure is over.'),
 ('tp',13):('Tu alfil está libre y su caballo no hacía nada: no los cambies.','Your bishop is free and their knight did nothing: do not trade them.'),
}
# ---------- validate against the real rows (node dump of SPLAN: python3 tools/explic.py out.json rows.json) ----------
rows=json.load(open(sys.argv[2]))
real={}
for L in rows:
    for k,r in enumerate(L['ex']): real[' '.join(r[0].split(' ')[:2])]=(L['id'],k,r)
bad=0
for fen in DROP+[f for _,f in DROP_IN]:
    if fen not in real: print('drop not found',fen);bad+=1
for fen,scenes in S.items():
    if fen not in real: print('scene fen not found',fen);bad+=1;continue
    for pre,marks,es,en in scenes:
        b=chess.Board(real[fen][2][0])
        try:
            for m in pre.split(): b.push_san(m)
        except Exception as e: print('pre bad',fen,pre,e);bad+=1;continue
        for mk in marks.split():
            x,c=mk.rsplit(':',1)
            if c not in 'grb': print('color',mk);bad+=1
            if x.startswith('@'):
                if len(x)!=3: print('ring',mk);bad+=1
            elif len(x)==4 and x[0] in 'abcdefgh' and x[1].isdigit() and x[2] in 'abcdefgh' and x[3].isdigit(): pass
            else:
                try: b.parse_san(x)
                except Exception as e: print('arrow bad',fen,pre,x,e);bad+=1

td={}
trows={}
for L in rows:
    if L.get('trade'):
        for k,r in enumerate(L['ex']): trows[(L['id'],k)]=r
for lid,k,es,en,rg in TD:
    r=trows.get((lid,k))
    if not r: print('trade row not found',lid,k);bad+=1;continue
    b=chess.Board(r[0])
    for x in rg.split(','):
        q,c=x.strip().split(' ')
        if c not in 'rg' or q not in chess.SQUARE_NAMES: print('ring',lid,k,x);bad+=1
    sh=SHORT.get((lid,k))
    if not sh or max(map(len,sh))>100: print('short reason missing or long',lid,k);bad+=1;continue
    td[' '.join(r[0].split(' ')[:2])]=[{'es':es,'en':en},rg,{'es':sh[0],'en':sh[1]}]
if bad: sys.exit('errors: %d'%bad)
json.dump({'dropL':DROP_LESSONS,'drop':DROP,'dropIn':DROP_IN,'sc':{k:[list(s) for s in v] for k,v in S.items()},'td':td},open(sys.argv[1],'w'),ensure_ascii=False)
print(len(S),'positions,',len(td),'trade positions')
