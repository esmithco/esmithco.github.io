/* Opening plans shown ON THE BOARD (Nov 19, "it's still a lot of text; make it like for a kid: fast and easy").
   OVIS[op][groupKey] = steps on the end position of the group's first line. Step = [es, en, arrows, rings]:
   arrows "from to color" separated by commas (g = good for you, r = danger for you); rings "square color". One short sentence each. */
window.OVIS={
london:{
 classic:[
  ['Tu pirámide c3-d4-e3: fuerte y segura.','Your c3-d4-e3 pyramid: strong and safe.','','c3 g,d4 g,e3 g'],
  ['Bg3: tu alfil se aparta con calma.','Bg3: your bishop steps aside calmly.','f4 g3 g','g3 g'],
  ['Nbd2 cuida e4; Bd3 mira h7.','Nbd2 guards e4; Bd3 aims at h7.','d3 h7 g','e4 g,h7 g'],
  ['Enroca: todo desarrollado.','Castle: everything developed.','e1 g1 g','g1 g']],
 qb6:[
  ['Su dama ataca b2.','Their queen attacks b2.','b6 b2 r','b2 r'],
  ['Tu dama defiende y no pierde tiempo.','Your queen defends without losing time.','c2 b2 g','b2 g'],
  ['Prepara e4 para abrir el centro.','Get ready for e4 to open the center.','e3 e4 g','d5 g'],
  ['Saca piezas y enroca.','Bring out pieces and castle.','g1 f3 g,f1 e2 g','']],
 bf5:[
  ['Su alfil salió a f5. Mira su peón de e: sigue en casa y encierra a su otro alfil.','Their bishop came out to f5. Look at their e-pawn: it is still home and shuts their other bishop in.','','e7 g,f8 g','rn1qkb1r/ppp1pppp/5n2/3p1b2/3P1B2/4P3/PPP2PPP/RN1QKBNR w KQkq - 1 4'],
  ['Entonces c4: golpeas d5 y no hay jaque en b4.','Then c4: you hit d5 and there is no check on b4.','c2 c4 g','d5 g,b4 g','rn1qkb1r/ppp1pppp/5n2/3p1b2/3P1B2/4P3/PPP2PPP/RN1QKBNR w KQkq - 1 4'],
  ['Cuando juegue …e6, ese alfil ya puede salir. Nc3: tu caballo deja b1 a tiempo.','When …e6 comes, that bishop can get out. Nc3: your knight leaves b1 in time.','b1 c3 g,f8 b4 r','b1 g','rn1qkb1r/ppp2ppp/4pn2/3p1b2/2PP1B2/4P3/PP3PPP/RN1QKBNR w KQkq - 0 5'],
  ['Si come en b1, Rxb1: te quedas con los dos alfiles, y b7 está solo para tu Qb3.','If they take on b1, Rxb1: you keep both bishops, and b7 is alone for your Qb3.','d1 b3 g','b7 g','rn1qkb1r/ppp2ppp/4pn2/3p4/2PP1B2/4P3/PP3PPP/1R1QKBNR w Kkq - 0 6'],
  ['¿Ya jugó …e6? c4 espera: primero Nf3 y Nbd2, y después c4.','Already …e6? c4 waits: first Nf3 and Nbd2, and then c4.','g1 f3 g,b1 d2 g,f8 b4 r','f8 r','rn1qkbnr/ppp2ppp/4p3/3p1b2/3P1B2/4P3/PPP2PPP/RN1QKBNR w KQkq - 0 4']],
 nc6:[
  ['El caballo quiere Nc2+ (doble ataque).','The knight wants Nc2+ (double attack).','b4 c2 r','c2 r,e1 r,a1 r'],
  ['Sin su alfil en f5, a3 lo echa. Con el alfil ahí, primero Rc1 (o Bb5+).','Without their bishop on f5, a3 kicks it. With the bishop there, first Rc1 (or Bb5+).','a3 b4 g','c2 g'],
  ['Si …Nh5 ataca el alfil: Be5. Nunca g4.','If …Nh5 hits the bishop: Be5. Never g4.','f4 e5 g','g4 r'],
  ['Luego: c3, Bd3, O-O y Ne5.','Then: c3, Bd3, O-O and Ne5.','c2 c3 g,f1 d3 g','']],
 kid:[
  ['Enroque largo: tu rey a c1, tu torre a d1.','Long castling: your king to c1, your rook to d1.','','c1 g,d1 g'],
  ['Bh6 cambia su alfil de g7: su rey pierde al defensor.','Bh6 trades their g7 bishop: their king loses its defender.','h6 g7 g','g7 g'],
  ['h4 y h5: abre la columna h hacia su rey.','h4 then h5: open the h-file toward their king.','h4 h5 g,h1 h7 g','g8 g'],
  ['f3 sostiene e4.','f3 holds e4.','','e4 g,f3 g'],
  ['Cuidado: él ataca tu rey con …b4 y …Qa5.','Watch out: they attack your king with …b4 and …Qa5.','b5 b4 r,a5 a2 r','c3 r,a2 r']],
 englund:[
  ['Cuidado: …Qb4+ ataca rey y b2.','Watch out: …Qb4+ hits king and b2.','e7 b4 r','b2 r,e1 r'],
  ['Saca piezas rápido y enroca.','Bring out pieces fast and castle.','f1 e2 g,e1 g1 g',''],
  ['Cambia su caballo: menos trucos.','Trade their knight: fewer tricks.','f3 e5 g','e5 g']],
 c5:[
  ['Tus peones d5 y e4 le quitan espacio.','Your d5 and e4 pawns take their space.','','d5 g,e4 g'],
  ['Saca piezas y enroca.','Bring out pieces and castle.','g1 f3 g,f1 e2 g',''],
  ['a4 frena …b5.','a4 stops …b5.','a2 a4 g','b5 g']]},
caro:{
 adv:[
  ['Su cadena de peones: e5–d4. La base es d4.','Their pawn chain: e5–d4. The base is d4.','','d4 r,e5 r'],
  ['Tu alfil salió antes de …e6: no está encerrado.','Your bishop came out before …e6: it is not shut in.','','f5 g'],
  ['Con las piezas listas, …c5 golpea la base.','With your pieces ready, …c5 hits the base.','c5 d4 g','d4 g']],
 exch:[
  ['…b5 y …b4: ataca su c3.','…b5 and …b4: attack their c3.','b7 b4 g','c3 g'],
  ['Torre a c8: la columna c es tuya.','Rook to c8: the c-file is yours.','a8 c8 g',''],
  ['Cuidado: Qb3 ataca b7.','Watch out: Qb3 hits b7.','d1 b3 r','b7 r'],
  ['No dejes un caballo en e5.','Do not allow a knight on e5.','f3 e5 r','e5 r']],
 panov:[
  ['Su peón d4 se quedará solo: es tu blanco.','Their d4 pawn will be alone: your target.','','d4 g'],
  ['Tu caballo a d5, delante del peón.','Your knight to d5, in front of the pawn.','f6 d5 g','d5 g'],
  ['Cambia piezas: el peón se debilita.','Trade pieces: the pawn gets weaker.','','d4 g'],
  ['Cuida tu rey de Ne5 y Bd3.','Guard your king from Ne5 and Bd3.','f3 e5 r','h7 r']],
 classical:[
  ['Tu alfil en g6: fuera y feliz.','Your bishop on g6: out and happy.','','g6 g'],
  ['…Ngf6 y …e6. Saca todo.','…Ngf6 and …e6. Develop everything.','g8 f6 g,e7 e6 g',''],
  ['Luego …c5 rompe su centro.','Then …c5 breaks their center.','c6 c5 g','d4 g'],
  ['Cuidado con f7.','Watch f7.','f3 g5 r','f7 r']],
 fantasy:[
  ['Con …e6 tu centro aguanta.','With …e6 your center holds.','','d5 g,e6 g'],
  ['…Bxc3+: sus peones de c quedan doblados.','…Bxc3+: their c-pawns end up doubled.','','c2 r,c3 r'],
  ['…c5 y …Qa5 atacan esos peones.','…c5 and …Qa5 hit those pawns.','a5 c3 g,a5 a4 g','c5 g']],
 other:[
  ['Tu peón d5 echa al alfil: ganas tiempo.','Your d5 pawn kicks the bishop: you gain time.','','d5 g'],
  ['Saca piezas: …Nc6 y …Nf6.','Develop: …Nc6 and …Nf6.','b8 c6 g,g8 f6 g',''],
  ['Cuida f7.','Guard f7.','','f7 r']]},
slav:{
 qg:[
  ['Tu alfil ya salió. Ahora …e6.','Your bishop is out. Now …e6.','e7 e6 g','f5 g'],
  ['…Bb4 clava su caballo.','…Bb4 pins their knight.','f8 b4 g','c3 g'],
  ['Cuidado: Qb3 ataca b7.','Watch out: Qb3 hits b7.','d1 b3 r','b7 r'],
  ['No les dejes e4 gratis.','Do not give them e4 for free.','e2 e4 r','e4 r']],
 exch:[
  ['Torre a c8: la columna c es tuya.','Rook to c8: the c-file is yours.','a8 c8 g',''],
  ['Cuida b7 de Qb3.','Guard b7 from Qb3.','d1 b3 r','b7 r'],
  ['…e6, …Bd6 y enroca.','…e6, …Bd6 and castle.','e7 e6 g,f8 d6 g','']],
 london:[
  ['Su pirámide: c3–d4–e3. La base es d4.','Their pyramid: c3–d4–e3. The base is d4.','','c3 r,d4 r,e3 r'],
  ['Primero …Nf6 y …e6: tu alfil de f8 ya ve c5.','First …Nf6 and …e6: your f8 bishop already sees c5.','','f6 g,e6 g'],
  ['Luego …c5 y …Nc6 presionan d4. Si comen en c5, el alfil recaptura al momento.','Then …c5 and …Nc6 press d4. If they take on c5, the bishop recaptures at once.','','c5 g,c6 g,d4 r'],
  ['…Bd6, enroque y …Nd7 contra su caballo de e5.','…Bd6, castle and …Nd7 against their e5 knight.','','d6 g,g8 g,d7 g']],
 other:[
  ['Si atacan tu alfil, retíralo sin miedo.','If they hit your bishop, step back calmly.','','h4 r'],
  ['Luego sácalo otra vez.','Then bring it out again.','c8 f5 g','f5 g'],
  ['Rompe con …c5 o …e5.','Break with …c5 or …e5.','c6 c5 g,e7 e5 g','']]}};

/* Dec 11: the Queen's Gambit section is the solid …e6 setup now (end of slav:26) */
if(window.OVIS&&window.OVIS.slav)window.OVIS.slav.qg=[
  ['Todo fuera: …Nbd7, …Be7, enroque y el alfil en b7.','Everything out: …Nbd7, …Be7, castled and the bishop on b7.','','b7 g,e7 g,d7 g'],
  ['d5 sostenido por dos peones: no comas en c4 al principio.','d5 held by two pawns: do not take on c4 early.','','d5 g,c6 g,e6 g'],
  ['El plan: …c5 contra d4, la base de su cadena.','The plan: …c5 against d4, the base of their chain.','c6 c5 g','d4 r'],
  ['Si te falta espacio: …dxc4 y cambia piezas.','If you are cramped: …dxc4 and trade pieces.','d5 c4 g','']];
