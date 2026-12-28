/* Opening plans (Nov 19, "I'm just memorizing; if I know the bigger plan I can move my pieces with it in mind").
   Per opening: the idea, and one block per setup the opponent chooses (g = which repertoire lines belong to it).
   Each block: goal (one sentence), plan (what to do after the moves you know), watch (their weak points / yours), avoid. Bilingual. */
window.OPLAN={
london:{
  idea:{es:'El Londres es un sistema: casi siempre pones las mismas piezas en las mismas casillas (d4, Bf4, e3, Nf3, c3, Bd3, Nbd2, O-O) y luego eliges el plan según lo que haga el rival. No necesitas memorizar jugadas sino saber a dónde va cada pieza y qué plan sigue.',
        en:'The London is a system: you almost always put the same pieces on the same squares (d4, Bf4, e3, Nf3, c3, Bd3, Nbd2, O-O) and then pick the plan from what your opponent does. You do not need to memorize moves, just where each piece goes and which plan follows.'},
  groups:[
  {k:'classic',g:[66,67,68,47,56,46,64,19,9,10,13,32,26,53,54,55],t:{es:'La Clásica (Ortodoxa)',en:'The Classical (Orthodox)'},
   goal:{es:'Lo tranquilo: pirámide c3-d4-e3, Bg3 contra …Bd6, desarrollo completo y enroque. Sin jugadas únicas.',en:'The calm way: c3-d4-e3 pyramid, Bg3 against …Bd6, full development and castling. No only-moves.'},
   plan:{es:['Si juegan …Bd6, apártate con Bg3: evitas …Bxf4 exf4 (peones doblados). Si cambian en g3, retoma con hxg3 (hacia el centro) y enroca corto: g3 protege a tu rey.','Bd3 (mira h7), c3, Nbd2 (cuida e4) y enroca.','Si cambian en d4 (…cxd4), recaptura con el peón e (exd4): c3 sigue defendiendo d4.','Después del enroque: Qe2 y e4, o Ne5 cuando ya no te lo puedan atacar con tantas piezas.'],
         en:['If they play …Bd6, step aside with Bg3: you avoid …Bxf4 exf4 (doubled pawns). If they trade on g3, recapture hxg3 (toward the center) and castle short: g3 shields your king.','Bd3 (aims at h7), c3, Nbd2 (guards e4) and castle.','If they trade on d4 (…cxd4), recapture with the e-pawn (exd4): c3 keeps defending d4.','After castling: Qe2 and e4, or Ne5 once it cannot be attacked by so many pieces.']},
   watch:{es:['Su punto débil: h7 (tu Bd3 lo mira).','Tu punto débil: b2 y d4 cuando sale …Qb6. Cuenta defensores antes de mover la dama.'],en:['Their weak point: h7 (your Bd3 aims at it).','Your weak point: b2 and d4 once …Qb6 comes. Count defenders before you move your queen.']},
   avoid:{es:'No pongas el caballo en e5 si lo atacan más piezas de las que lo defienden.',en:'Do not put your knight on e5 if more pieces attack it than defend it.'}},
  {k:'qb6',g:[1,6,58,59,60,62],t:{es:'Si su dama va a b6',en:'If their queen goes to b6'},
   goal:{es:'Proteger b2 sin perder tiempo y castigar si la dama se come el peón.',en:'Protect b2 without losing time, and punish the queen if it grabs the pawn.'},
   plan:{es:['Qb3: cambia damas o la obliga a decidir. Si …c4, Qc2 y luego e4 abre el centro.','Con Nc3 en vez de c3, …Qxb2 es veneno: Nxd5 o Nb5 amenazan Nc7+.','Tras …c4 Qc2, si su alfil llega a f5 sin ayuda: ¡Qxf5! Qxb2 Qxd5! Qxa1 Qb5 y su dama queda presa. Si el alfil está protegido (…g6) o tu alfil está en e5: Qc1.','Después de las damas, el plan normal: Nf3, Bd3/Be2, O-O.'],
         en:['Qb3: trades queens or makes it decide. If …c4, Qc2 and then e4 opens the center.','With Nc3 instead of c3, …Qxb2 is poison: Nxd5 or Nb5 threaten Nc7+.','After …c4 Qc2, if their bishop comes to f5 unprotected: Qxf5! Qxb2 Qxd5! Qxa1 Qb5 and their queen is trapped. If the bishop is protected (…g6) or your bishop is on e5: Qc1.','After the queens, the normal plan: Nf3, Bd3/Be2, O-O.']},
   watch:{es:['Tu b2 y tu Bf4, que ya no defiende b2.','Su dama lejos de su rey: cada jugada que le gana tiempo es buena.'],en:['Your b2 and your Bf4, which no longer guards b2.','Their queen far from their king: every move that gains time on it is good.']},
   avoid:{es:'Al principio no defiendas b2 con Qc1 (pasiva) ni con b3 (debilita c3). Y tras Qxf5 Qxb2, no defiendas la torre: Qxd5!',en:'Early on, do not defend b2 with Qc1 (passive) or b3 (weakens c3). And after Qxf5 Qxb2, do not defend the rook: Qxd5!'}},
  {k:'bf5',g:[72,81,82,71,61,69,70],t:{es:'Londres simétrico',en:'Symmetrical London'},
   goal:{es:'Mira su peón de e. ¿Sigue en casa? c4 y después Nc3. ¿Ya jugó …e6? Primero tus caballos.',en:'Look at their e-pawn. Still home? c4 and then Nc3. Already …e6? Knights first.'},
   plan:{es:['Peón de e en casa: c4. Su otro alfil está encerrado y no hay jaque en b4.','Luego Nc3: cuando salga …e6, tu caballo ya no está en b1.','Si come en b1, Rxb1 y luego Qb3: te quedas con los dos alfiles y b7 está solo.','Si come en c4, Bxc4: tu alfil sale gratis.','Con …e6 ya jugado: Nf3 y Nbd2 (o Bd3), enroque, y después c4.'],en:['E-pawn at home: c4. Their other bishop is shut in and there is no check on b4.','Then Nc3: when …e6 comes, your knight is no longer on b1.','If they take on b1, Rxb1 and then Qb3: you keep both bishops and b7 is alone.','If they take on c4, Bxc4: your bishop comes out for free.','With …e6 already played: Nf3 and Nbd2 (or Bd3), castle, and then c4.']},
   watch:{es:['Tras …Bxb1 y Rxb1, si su dama da jaque en a5: b4.','Si contesta …e5 a tu c4: Bxe5.','Su b7: sin su alfil, Qb3 lo ataca.'],en:['After …Bxb1 and Rxb1, if their queen checks on a5: b4.','If they answer your c4 with …e5: Bxe5.','Their b7: without their bishop, Qb3 hits it.']},
   avoid:{es:'No juegues c4 si ya jugó …e6 y tu caballo sigue en b1: …Bxb1, Rxb1 y …Bb4+ te mueve el rey.',en:'Do not play c4 if they already played …e6 and your knight is still on b1: …Bxb1, Rxb1 and …Bb4+ moves your king.'}},
  {k:'nc6',g:[3,7,14,28,29,63,80],vid:[{v:'3vCs60N9VJ4',t:50}],t:{es:'Contra el caballo en c6',en:'Against the knight on c6'},
   goal:{es:'No dejar que sus caballos hagan ruido: cuida c2 y tu alfil de f4.',en:'Do not let their knights make noise: guard c2 and your f4 bishop.'},
   plan:{es:['Si su alfil sale a f5 y su peón de e sigue en casa: c4 y Nc3, como en el Simétrico.','Contra …Nb4, mira su alfil. Si está en f5, c2 lo miran dos: Rc1 (con tu caballo en d2, primero Bb5+ y Ba4). Si no, a3 y listo.','Contra …Nh5: Be5 o Bg3, nunca g4 (te abre el rey).','Después, el plan clásico: c3, Bd3, Nbd2, O-O y Ne5.'],en:['If their bishop comes to f5 and their e-pawn is still home: c4 and Nc3, as in the Symmetrical.','Against …Nb4, look at their bishop. If it is on f5, two pieces look at c2: Rc1 (with your knight on d2, first Bb5+ and Ba4). If not, a3 and done.','Against …Nh5: Be5 or Bg3, never g4 (it opens your king).','Then the classical plan: c3, Bd3, Nbd2, O-O and Ne5.']},
   watch:{es:['Tu c2 (Nb4 + Nc2+ es un tenedor).','Su caballo en h5 está en el borde: si lo cambias por tu alfil, no pierdes nada.'],en:['Your c2 (Nb4 + Nc2+ is a fork).','Their h5 knight is on the edge: trading it for your bishop loses nothing.']},
   avoid:{es:'No persigas caballos con peones del enroque.',en:'Do not chase knights with your castling pawns.'}},
  {k:'kid',g:[20,25,27,21,22,23,24,11,18,33],vid:[{v:'nx10HUKONik',t:0},{v:'9_MpNmKYRdM',t:2518}],t:{es:'Ataque 150 (contra el fianchetto)',en:'150 Attack (against the fianchetto)'},
   goal:{es:'Siempre el mismo plan: e4, Qd2, enroque largo, Bh6 para cambiar su alfil de g7, y h4–h5 contra su rey.',en:'Always the same plan: e4, Qd2, long castling, Bh6 to trade their g7 bishop, and h4–h5 against their king.'},
   plan:{es:['Nc3 y e4 rápido: el centro es tuyo.','Qd2 y enroque largo (O-O-O): tu dama y tu alfil miran a h6.','Bh6: cambia su alfil de g7, el que defiende a su rey.','h4–h5 (con f3 si hace falta): abre la columna h y ataca.'],en:['Nc3 and e4 fast: the center is yours.','Qd2 and long castling (O-O-O): your queen and bishop look at h6.','Bh6: trade their g7 bishop, the one that defends their king.','h4–h5 (with f3 if needed): open the h-file and attack.']},
   watch:{es:['Reyes en lados opuestos: es una carrera. Él ataca tu rey con …b5–b4 y …Qa5.','Si juega …c5 o …e5 antes de tiempo, toma en c5/e5: gana un peón.'],en:['Kings on opposite sides: it is a race. They attack your king with …b5–b4 and …Qa5.','If they play …c5 or …e5 too early, take on c5/e5: you win a pawn.']},
   avoid:{es:'No retires el alfil de f4 si …Nh5 lo ataca: Bh6 y sigue el plan. Si juega …d5, no hay ataque largo: juega e3 y la clásica.',en:'Do not retreat the f4 bishop if …Nh5 hits it: Bh6 and keep the plan. If they play …d5, there is no long-castle attack: play e3 and the classical.'}},
  {k:'englund',g:[16,5,48,17,52,65,15,49,50,51],t:{es:'Gambito Englund',en:'Englund Gambit'},
   goal:{es:'Primero dxe5; después, tu Londres de siempre. Si te comen el peón, no pasa nada: sigues sacando piezas.',en:'First dxe5; then your usual London. If they win the pawn back, no problem: keep bringing pieces out.'},
   plan:{es:['Primero dxe5 (Bf4 en la jugada 2 pierde el alfil: …exf4). Después Nf3, Bf4, e3, Be2 y enroque.','Si su segunda jugada es …d6: ahí tu alfil va a g5 y ataca su dama, no a f4.','Si …Qb4+: Bd2, y si …Qxb2, ¡Nc3! (nunca Bc3: …Bb4 gana).','Enroca pronto; con piezas fuera, su compensación desaparece.'],en:['First dxe5 (Bf4 on move 2 loses the bishop: …exf4). Then Nf3, Bf4, e3, Be2 and castle.','If their second move is …d6: your bishop goes to g5 and hits their queen, not to f4.','If …Qb4+: Bd2, and if …Qxb2, Nc3! (never Bc3: …Bb4 wins).','Castle early; once your pieces are out, their compensation is gone.']},
   watch:{es:['Tu b2 y la diagonal e1–a5 (jaques de dama).','Su rey en el centro si abre con …f6.'],en:['Your b2 and the e1–a5 diagonal (queen checks).','Their king in the center if they open with …f6.']},
   avoid:{es:'Tras …Qxb2 no juegues Bc3 ni Rb1 sin mirar …Bb4 y …Nxc2+.',en:'After …Qxb2 don’t play Bc3 or Rb1 without checking …Bb4 and …Nxc2+.'}},
  {k:'c5',g:[12],t:{es:'Benoni',en:'Benoni'},
   goal:{es:'Ganar espacio con d5 y armar un centro grande con e4.',en:'Gain space with d5 and build a big center with e4.'},
   plan:{es:['d5, Nc3 y e4: tus peones quitan casillas a sus piezas.','Nf3, Be2, O-O, y luego a4 para frenar …b5.'],en:['d5, Nc3 and e4: your pawns take squares from their pieces.','Nf3, Be2, O-O, then a4 to stop …b5.']},
   watch:{es:['Tu peón de d5: defiéndelo con c4 o e4.','Su ruptura …e6 o …b5.'],en:['Your d5 pawn: support it with c4 or e4.','Their …e6 or …b5 breaks.']},
   avoid:{es:'No cambies en c5 sin motivo: le das el centro.',en:'Do not take on c5 without a reason: it gives them the center.'}}]},
caro:{
  idea:{es:'La Caro-Kann es sólida: …c6 y …d5 discuten el centro, y tu alfil de casillas claras sale ANTES de jugar …e6 (a f5 o g4). Luego atacas el centro de las blancas con …c5 y juegas con tus piezas, sin prisa.',
        en:'The Caro-Kann is solid: …c6 and …d5 fight for the center, and your light-squared bishop comes out BEFORE …e6 (to f5 or g4). Then you hit White\'s center with …c5 and play with your pieces, no hurry.'},
  groups:[
  {k:'adv',g:[32,33,34,36,37,35,1,15],t:{es:'Avance',en:'Advance'},
   goal:{es:'Su peón en e5 cierra el centro: saca tu alfil primero (…Bf5), luego …e6 y, con tus piezas listas, …c5 contra d4.',en:'Their e5 pawn closes the centre: get your bishop out first (…Bf5), then …e6 and, with your pieces ready, …c5 against d4.'},
   plan:{es:['…Bf5 antes de …e6: tu alfil no queda encerrado.','…e6, …Nd7 y …Ne7: el caballo de e7 va a f5 y presiona d4.','Con todo listo: …c5 contra la base de su cadena, …Be7 y enroque.','Si cambian alfiles con Bd3: retomas con gusto, ya no hay alfil que encerrar.'],en:['…Bf5 before …e6: your bishop is not shut in.','…e6, …Nd7 and …Ne7: the e7 knight goes to f5 and presses d4.','With everything ready: …c5 against the base of their chain, …Be7 and castle.','If they trade bishops with Bd3: fine, there is no bishop left to shut in.']},
   watch:{es:['Su punto débil: d4, la base de la cadena.','Tu b7 cuando tu alfil se va (Qb3).','Si avanzan h4–h5 contra tu alfil: …h5 o …h6 a tiempo.','Si cambian en c5 (dxc5), tu d5 solo lo cuida e6: no le des a e6 otro trabajo (un caballo en f5) y no dejes el alfil suelto en c5 (b4).'],en:['Their weak point: d4, the base of the chain.','Your b7 once your bishop leaves (Qb3).','If they push h4–h5 at your bishop: …h5 or …h6 in time.','If they take on c5 (dxc5), only e6 guards your d5: do not give e6 a second job (a knight on f5) and do not leave the bishop loose on c5 (b4).']},
   avoid:{es:'No juegues …c5 antes de sacar tus piezas: si comen en c5, tardas en recuperarlo.',en:'Do not play …c5 before developing: if they take on c5, it takes long to win it back.'}},
  {k:'exch',g:[0,2,11,14,26,27],t:{es:'Cambio',en:'Exchange'},
   goal:{es:'Posición simétrica: desarrolla bien y juega por el flanco de dama.',en:'Symmetrical position: develop well and play on the queenside.'},
   plan:{es:['…Nc6, …Nf6, …Bg4 o …Bf5, …e6, …Bd6 y enroque.','Ataque de minorías: …b5–b4 contra su c3 deja un peón débil.','Torre a c8: la columna c es tuya.'],en:['…Nc6, …Nf6, …Bg4 or …Bf5, …e6, …Bd6 and castle.','Minority attack: …b5–b4 against their c3 leaves a weak pawn.','Rook to c8: the c-file is yours.']},
   watch:{es:['Tu b7 contra Qb3 (defiéndelo con …Qd7, …Qc7 o …Qb6).','Su casilla e5: no dejes que un caballo se instale ahí.'],en:['Your b7 against Qb3 (guard it with …Qd7, …Qc7 or …Qb6).','Their e5 square: do not let a knight settle there.']},
   avoid:{es:'No dejes el alfil de c8 dentro con …e6 temprano.',en:'Do not lock in your c8 bishop with an early …e6.'}},
  {k:'panov',g:[3],t:{es:'Panov',en:'Panov'},
   goal:{es:'Las blancas quedan con peón aislado en d4: bloquéalo y cambia piezas.',en:'White gets an isolated d4 pawn: blockade it and trade pieces.'},
   plan:{es:['…e6, …Be7, O-O, …Nc6: desarrollo sólido.','Pon un caballo en d5 (delante del peón aislado).','Cambia piezas: cuantas menos haya, más débil es d4.'],en:['…e6, …Be7, O-O, …Nc6: solid development.','Put a knight on d5 (in front of the isolated pawn).','Trade pieces: the fewer there are, the weaker d4 is.']},
   watch:{es:['Su d4 aislado: ataca con …Nc6, …Rd8, …Qb6.','Tu rey: con peón aislado ellas atacan (Bd3, Qe2, Ne5).'],en:['Their isolated d4: attack it with …Nc6, …Rd8, …Qb6.','Your king: with the isolated pawn they attack (Bd3, Qe2, Ne5).']},
   avoid:{es:'No abras el centro con …dxc4 sin motivo: liberas su juego.',en:'Do not open the center with …dxc4 without a reason: it frees their game.'}},
  {k:'classical',g:[6,19,25],t:{es:'Clásica',en:'Classical'},
   goal:{es:'Alfil activo (…Bf5–g6), estructura sana, y luego …c5 o …e5.',en:'Active bishop (…Bf5–g6), healthy structure, then …c5 or …e5.'},
   plan:{es:['…Bf5, y si Ng3, …Bg6; contra h4, …h6.','…Nd7, …Ngf6, …e6, …Be7 o …Bd6.','Enroque largo a veces; si no, corto y …c5.'],en:['…Bf5, and against Ng3, …Bg6; against h4, …h6.','…Nd7, …Ngf6, …e6, …Be7 or …Bd6.','Sometimes castle long; otherwise short and …c5.']},
   watch:{es:['Tu f7: los sacrificios Ng5 / Nxf7 existen.','Su peón h si avanza mucho (h4–h5) puede quedar débil.'],en:['Your f7: Ng5 / Nxf7 sacrifices exist.','Their h-pawn, if it goes too far (h4–h5), can become weak.']},
   avoid:{es:'No juegues …h6 sin motivo antes de que salga su caballo a g5.',en:'Do not play …h6 for no reason before their knight comes to g5.'}},
  {k:'fantasy',g:[7],t:{es:'Fantasía',en:'Fantasy'},
   goal:{es:'Jugar sólido con …e6: tu centro aguanta, tus peones quedan sanos y luego atacas el suyo con …c5.',en:'Play solid with …e6: your center holds, your pawns stay healthy, then hit theirs with …c5.'},
   plan:{es:['…e6 y …Bb4: clava el caballo de c3.','Si cierran con e5: …Bxc3+, …Ne7, …c5 y …Qa5 contra sus peones doblados.'],en:['…e6 and …Bb4: pin the c3 knight.','If they close with e5: …Bxc3+, …Ne7, …c5 and …Qa5 against their doubled pawns.']},
   watch:{es:['No abras el juego con …dxe4: su rey débil no compensa tus problemas.','Tu …Bg4?: con f3 ya no sirve.'],en:['Do not open the game with …dxe4: their weak king does not make up for your problems.','Your …Bg4?: with f3 it no longer works.']},
   avoid:{es:'No cambies en e4 sin razón: deja que su centro se vuelva un blanco.',en:'Do not take on e4 without a reason: let their center become a target.'}},
  {k:'nf3',g:[20,21,22,23,12],t:{es:'Réti: siempre c6',en:'Réti: always c6'},
   goal:{es:'1…c6 y …d5: si juegan e4 es tu Caro-Kann; si juegan d4 o c4, tu esquema contra 1.d4; si g3 o b3, …d5 y …Bf5.',en:'1…c6 and …d5: if they play e4 it is your Caro-Kann; if d4 or c4, your 1.d4 setup; if g3 or b3, …d5 and …Bf5.'},
   plan:{es:['Juega siempre 1…c6 contra 1.Nf3.','Después …d5: mira qué peón central movió él.','e4 → Caro-Kann · d4/c4 → Eslava · g3/b3 → …Bf5 y …e6.'],en:['Always play 1…c6 against 1.Nf3.','Then …d5: look at which central pawn they moved.','e4 → Caro-Kann · d4/c4 → Slav · g3/b3 → …Bf5 and …e6.']},
   watch:{es:['No inventes otra jugada: así no tienes que aprender nada nuevo.'],en:['Do not improvise another move: that way you have nothing new to learn.']},
   avoid:{es:'Antes jugabas cinco cosas distintas contra 1.Nf3 (…d5, …c6, …Nc6, …Nf6, …e6). Con 1…c6 siempre llegas a algo que ya sabes.',en:'You used to play five different moves against 1.Nf3 (…d5, …c6, …Nc6, …Nf6, …e6). With 1…c6 you always reach something you already know.'}},
  {k:'other',g:[8,10,16,17,18],t:{es:'Jugadas raras',en:'Odd moves'},
   goal:{es:'Centro con …d5 (y …e5 si te dejan), desarrollo, y castigar su pieza adelantada ganando tiempo.',en:'Center with …d5 (and …e5 if allowed), develop, and punish their early piece by gaining time.'},
   plan:{es:['Contra Bc4: …d5 lo ataca; tras exd5 cxd5 el alfil debe moverse otra vez.','Contra la dama temprana: desarrolla piezas que la ataquen (…Nf6, …Bg4); no la persigas solo con peones.','Contra fianchettos: …d5 y …e5, centro grande.'],en:['Against Bc4: …d5 hits it; after exd5 cxd5 the bishop must move again.','Against an early queen: develop pieces that attack it (…Nf6, …Bg4); do not chase it with pawns only.','Against fianchettos: …d5 and …e5, a big center.']},
   watch:{es:['Tu f7 contra Bc4 + dama.','Su dama: si queda en la mitad, gana tiempo con tus piezas.'],en:['Your f7 against Bc4 + queen.','Their queen: if it sits in the middle, gain time with your pieces.']},
   avoid:{es:'No te asustes de la dama: no es peligrosa si cuidas f7.',en:'Do not fear the early queen: it is not dangerous if you guard f7.'}}]},
slav:{
  idea:{es:'La Eslava defiende d5 con …c6 en vez de …e6, así tu alfil de casillas claras puede salir a f5 o g4. Plan general: …Nf6, alfil fuera, luego …e6, …Nbd7, …Be7/…Bd6 y enroque; tu ruptura es …c5 o …e5.',
        en:'The Slav defends d5 with …c6 instead of …e6, so your light-squared bishop can come out to f5 or g4. General plan: …Nf6, bishop out, then …e6, …Nbd7, …Be7/…Bd6 and castle; your break is …c5 or …e5.'},
  groups:[
  {k:'qg',g:[0,1,4,8,11,12],vid:[{v:'u465Uxwdqto',t:0}],t:{es:'Eslava (Gambito de Dama)',en:'Slav (Queen\'s Gambit)'},
   goal:{es:'Tomar en c4 en el momento justo y sacar el alfil antes de …e6.',en:'Take on c4 at the right moment and get the bishop out before …e6.'},
   plan:{es:['Con Nc3 y Nf3: …dxc4, y tras a4, …Bf5. Luego …e6, …Bb4 y enroque.','Con e3 (tu alfil ya no sale bien): sistema …e6, …Nbd7, …Bd6 (Semi-Eslava) y …e5 o …c5.','Si juegan e4 pronto, …b5 defiende el peón de c4 y castiga.'],en:['With Nc3 and Nf3: …dxc4, and after a4, …Bf5. Then …e6, …Bb4 and castle.','With e3 (your bishop no longer gets out well): …e6, …Nbd7, …Bd6 (Semi-Slav) and …e5 or …c5.','If they play e4 early, …b5 holds the c4 pawn and punishes it.']},
   watch:{es:['Tu b7 contra Qb3.','Su e4–e5 si dejas que lo jueguen gratis.'],en:['Your b7 against Qb3.','Their e4–e5 if you let them play it for free.']},
   avoid:{es:'No intentes quedarte con el peón de c4 a toda costa con …b5 si no hay e4.',en:'Do not try to keep the c4 pawn at all costs with …b5 when there is no e4.'}},
  {k:'exch',g:[2],t:{es:'Eslava del Cambio',en:'Exchange Slav'},
   goal:{es:'Posición simétrica: copia el buen desarrollo y usa la columna c.',en:'Symmetrical position: mirror good development and use the c-file.'},
   plan:{es:['…Nc6, …Nf6, …Bf5, …e6, …Bd6 o …Be7 y enroque.','Torre a c8; …Qb6 o …Qa5 según dónde esté su dama.'],en:['…Nc6, …Nf6, …Bf5, …e6, …Bd6 or …Be7 and castle.','Rook to c8; …Qb6 or …Qa5 depending on their queen.']},
   watch:{es:['Tu b7 contra Qb3.','Su casilla b5 (Bb5 clava tu caballo).'],en:['Your b7 against Qb3.','Their b5 square (Bb5 pins your knight).']},
   avoid:{es:'No dejes tu alfil dentro con …e6 antes de …Bf5.',en:'Do not shut your bishop in with …e6 before …Bf5.'}},
  {k:'london',g:[20,21,22,23,24,25],t:{es:'Contra el Londres',en:'Against the London'},
   goal:{es:'Primero tus piezas (…Nf6, …e6), después …c5 contra d4. Si comen en c5, tu alfil recaptura al momento: nunca te queda un peón colgando.',en:'Pieces first (…Nf6, …e6), then …c5 against d4. If they take on c5, your bishop recaptures at once: no pawn is ever left hanging.'},
   plan:{es:['…Nf6 y …e6: el alfil de f8 queda listo para recapturar en c5.','…c5 y …Nc6 presionan d4; si comen en c5, …Bxc5 enseguida.','…Bd6 contra su alfil, enroca; luego …Qe7 y …Nd7 contra su caballo de e5, o …b6 y …Bb7.','Si juegan Nc3: …c6 y …Bf5, como en la Eslava.','Si juegan c4: …e6, …Be7, enroque y …Nbd7, como el Gambito de Dama rehusado.'],
         en:['…Nf6 and …e6: the f8 bishop is ready to recapture on c5.','…c5 and …Nc6 press d4; if they take on c5, …Bxc5 at once.','…Bd6 against their bishop, castle; then …Qe7 and …Nd7 against their e5 knight, or …b6 and …Bb7.','If they play Nc3: …c6 and …Bf5, as in the Slav.','If they play c4: …e6, …Be7, castle and …Nbd7, as in the Queen\'s Gambit Declined.']},
   watch:{es:['Su caballo en e5: desafíalo con …Nd7.','Tu b7 si su dama sale a b3.'],en:['Their knight on e5: challenge it with …Nd7.','Your b7 if their queen comes to b3.']},
   avoid:{es:'No juegues …c5 antes de …e6: si comen en c5, el peón queda colgando y recuperarlo cuesta jugadas.',en:'Do not play …c5 before …e6: if they take on c5, the pawn hangs and winning it back costs moves.'}},
  {k:'other',g:[6,7,9,10],t:{es:'Colle y Blackmar-Diemer',en:'Colle and Blackmar-Diemer'},
   goal:{es:'Alfil fuera, centro sólido, y juega …c5 o …e5 cuando estés desarrollado.',en:'Bishop out, solid center, and play …c5 or …e5 once developed.'},
   plan:{es:['…Bf5 (si te lo atacan con Nh4, retíralo a c8 o g6 sin miedo).','Contra Nc3 y e4: …dxe4 y desarrolla como en la Caro-Kann.'],en:['…Bf5 (if Nh4 attacks it, retreat to c8 or g6 without fear).','Against Nc3 and e4: …dxe4 and develop as in the Caro-Kann.']},
   watch:{es:['Tu alfil de f5 contra Nh4 o g4.'],en:['Your f5 bishop against Nh4 or g4.']},
   avoid:{es:'No te quedes pasivo: si no juegas …c5 o …e5, ellos ganan espacio.',en:'Do not stay passive: if you never play …c5 or …e5, they take space.'}}]}};
/* Dec 1 ("the essential, the primordial — if I see many lines some confuse me; I need the general plan, the system: what to achieve, what to
   avoid… I reach the middlegame developed but cramped, I don't know what plan to make and I spend a lot of time"):
   core = the essential lines (the main line + the ones his games since May 2026 reach most), in learning order;
   sys = the general plan of the opening: setup, what to do after castling, what to avoid, and what to do when you don't know what to do. */
(function(){var O=window.OPLAN;if(!O)return;
O.london.core=[66,69,70,72,81,63,80,14,68,67,27,51];   /* Dec 28: against …Bf5 with their e-pawn at home, c4 (72, 81, 63, 80); 61, 71 and 82 follow the same rule and stay optional */
O.caro.core=[27,32,33,34,36,37,6,20,11,10];
O.slav.core=[20,21,22,23,24,11,8,7];   /* Dec 3: vs the London …Nf6, …e6 and only then …c5 (20-25); the 2…c5 lines 14-19 are retired */
var stuck={es:['¿Qué atacó su última jugada? ¿Mi jugada deja algo colgando?','Mejora tu pieza peor colocada (la que no hace nada).','Torres a la columna abierta o al centro (d1/e1).','Prepara tu ruptura de peón (está arriba). Si te falta espacio: cambia una pieza y rompe.'],
           en:['What did their last move attack? Does my move leave anything hanging?','Improve your worst-placed piece (the one doing nothing).','Rooks to the open file or to the centre (d1/e1).','Prepare your pawn break (above). If you are cramped: trade a piece and break.']};
O.london.sys={goal:{es:'Las mismas jugadas contra casi todo: una posición sólida que ya conoces, con tiempo en el reloj para el medio juego.',en:'The same moves against almost everything: a solid position you already know, with time left on the clock for the middlegame.'},
  setup:{es:['d4 y Bf4 (el alfil ANTES de e3).','e3, Nf3, c3: la pirámide c3–d4–e3.','Bd3 (mira h7), Nbd2 (cuida e4) y enroque corto.'],en:['d4 and Bf4 (the bishop BEFORE e3).','e3, Nf3, c3: the c3–d4–e3 pyramid.','Bd3 (aims at h7), Nbd2 (guards e4) and castle short.']},
  after:{es:['Si su alfil va a d6: Bg3. Si cambian, hxg3.','Tu ruptura: Qe2 y e4 (Nbd2 la apoya). Abre el juego cuando todo está desarrollado.','Ataque al rey: Ne5 solo si no lo atacan más piezas de las que lo defienden; luego f4, o la dama a f3–h3.','Si …c4 echa tu alfil: Bc2 (sigue mirando h7) y juega en el centro con e4.'],
         en:['If their bishop goes to d6: Bg3. If they trade, hxg3.','Your break: Qe2 and e4 (Nbd2 supports it). Open the game once everything is developed.','Attack the king: Ne5 only if it is not attacked by more pieces than defend it; then f4, or the queen to f3–h3.','If …c4 kicks your bishop: Bc2 (still aims at h7) and play in the centre with e4.']},
  avoid:{es:['e3 antes de Bf4: tu alfil queda encerrado.','Dejar b2 o d4 sin defensa cuando sale …Qb6: responde Qb3 o Qc2.','Cambiar en c5 sin motivo: c3 ya sostiene d4.'],en:['e3 before Bf4: your bishop gets shut in.','Leaving b2 or d4 undefended when …Qb6 comes: answer Qb3 or Qc2.','Taking on c5 for no reason: c3 already holds d4.']},
  stuck:stuck};
O.caro.sys={goal:{es:'Una estructura sólida (c6–d5), tu alfil fuera antes de …e6, desarrollo y enroque. Después, presión sobre su centro.',en:'A solid c6–d5 structure, your bishop out before …e6, development and castling. Then pressure on their centre.'},
  setup:{es:['…c6 y …d5.','Alfil a f5 o g4 ANTES de …e6.','…e6, …Nd7 o …Nc6, …Nf6, …Bd6 o …Be7 y enroque corto.'],en:['…c6 and …d5.','Bishop to f5 or g4 BEFORE …e6.','…e6, …Nd7 or …Nc6, …Nf6, …Bd6 or …Be7 and castle short.']},
  after:{es:['Contra el Avance (e5): …Bf5 primero, …e6, …Nd7, …Ne7–f5 y luego …c5 contra d4.','Contra el Cambio (exd5 cxd5): juega en el flanco de dama: …Rc8 y …b5–b4.','Contra la Clásica (Nc3 dxe4 Nxe4): …Bf5, …e6, …Nd7, …Ngf6, enroque; luego …c5.','Si te falta espacio: ruptura …c5 (o …e5).'],
         en:['Against the Advance (e5): …Bf5 first, …e6, …Nd7, …Ne7–f5, then …c5 against d4.','Against the Exchange (exd5 cxd5): play on the queenside: …Rc8 and …b5–b4.','Against the Classical (Nc3 dxe4 Nxe4): …Bf5, …e6, …Nd7, …Ngf6, castle; then …c5.','If you are cramped: break with …c5 (or …e5).']},
  avoid:{es:['…e6 antes de sacar el alfil de c8: queda encerrado.','Dejar b7 solo cuando su dama sale a b3.','Abrir tu rey con …g5 o …h5 sin necesidad.'],en:['…e6 before the c8 bishop is out: it gets shut in.','Leaving b7 alone when their queen comes to b3.','Opening your king with …g5 or …h5 for no reason.']},
  stuck:stuck};
O.slav.sys={goal:{es:'El mismo esquema que tu Caro-Kann: c6–d5 sólido, alfil fuera, desarrollo y enroque; luego tu ruptura.',en:'The same scheme as your Caro-Kann: solid c6–d5, bishop out, development and castling; then your break.'},
  setup:{es:['…d5 y …c6 (contra el Londres: …Nf6, …e6 y después …c5).','…Nf6, alfil a f5 o g4 antes de …e6.','…e6, …Nbd7 o …Nc6, …Bd6 o …Be7 y enroque.'],en:['…d5 and …c6 (against the London: …Nf6, …e6, then …c5).','…Nf6, bishop to f5 or g4 before …e6.','…e6, …Nbd7 or …Nc6, …Bd6 or …Be7 and castle.']},
  after:{es:['Si juegan c4: tus líneas dicen cuándo comer en c4 y cómo recuperarlo; si dudas, …e6 sólido.','Contra el Londres: …Nf6 y …e6 primero, luego …c5 y …Nc6 contra d4, …Bd6 y enroque.','Tu espacio llega con la ruptura …c5 o …e5 cuando tus piezas están listas.'],
         en:['If they play c4: your lines say when to take on c4 and how to win it back; if in doubt, solid …e6.','Against the London: …Nf6 and …e6 first, then …c5 and …Nc6 against d4, …Bd6 and castle.','Your space comes with the …c5 or …e5 break once your pieces are ready.']},
  avoid:{es:['Quedarte sin casillas: si tus piezas no tienen dónde ir, rompe con …c5 o …e5.','Dejar b7 solo cuando su dama sale a b3.','Sacar la dama a comer b2: se mete en problemas.'],en:['Running out of squares: if your pieces have nowhere to go, break with …c5 or …e5.','Leaving b7 alone when their queen comes to b3.','Sending your queen to grab b2: it gets into trouble.']},
  stuck:stuck};
})();
/* Dec 1: one plain sentence per section for the line intro (no notation) */
(function(){var O=window.OPLAN;if(!O)return;var G={
 london:{classic:['Tu Londres tranquilo: sacas las piezas, enrocas y luego buscas el centro.','Your calm London: develop, castle, then go for the centre.'],
  qb6:['Su dama ataca tu peón del lado de la dama: lo proteges y sigues desarrollando.','Their queen hits your queenside pawn: protect it and keep developing.'],
  bf5:['Copian tu alfil. Mira su peón de e: si sigue en casa, c4; si ya salió, primero tus caballos.','They copy your bishop. Look at their e-pawn: still home, c4; already moved, knights first.'],
  nc6:['Su caballo sale pronto: vigila c2. Si también sale su alfil y su peón de e sigue en casa, c4.','Their knight comes out early: watch c2. If their bishop comes out too and their e-pawn is still home, c4.'],
  kid:['Contra su fianchetto: enroca largo y ataca su rey con tus peones.','Against their fianchetto: castle long and attack their king with your pawns.'],
  englund:['Es tu Londres, una jugada más tarde: primero te comes su peón (si sacas antes el alfil, te lo come) y después juegas como siempre.','It is your London, one move later: first take their pawn (bring the bishop out sooner and it gets taken), then play as always.'],
  c5:['Te atacan el centro pronto: avanzas tu peón y ganas espacio.','They hit your centre early: push your pawn and gain space.']},
 caro:{adv:['Cierran el centro: sacas tu alfil primero, luego …e6 y, con todo listo, …c5 contra su cadena.','They close the centre: bishop out first, then …e6 and, with everything ready, …c5 against their chain.'],
  exch:['Cambian peones: posición tranquila; juegas por el lado de la dama. Si empujan g4 y h4, no enroques corto delante de sus peones.','They trade pawns: a calm position; you play on the queenside. If they push g4 and h4, don’t castle short in front of their pawns.'],
  panov:['Juegan rápido por el centro: desarrollas pronto y bloqueas su peón.','They rush the centre: develop quickly and block their pawn.'],
  classical:['Cambias en el centro y tu alfil sale antes de cerrar el camino.','Trade in the centre and get your bishop out before closing its path.'],
  fantasy:['Quieren un centro grande: juegas sólido y lo atacas después.','They want a big centre: play solid and attack it later.'],
  nf3:['Sacan el caballo primero: igual llegas a tu esquema de siempre.','They start with the knight: you still reach your usual setup.'],
  other:['Jugadas raras: sacas tus piezas y enrocas, sin complicarte.','Odd moves: develop and castle, keep it simple.']},
 slav:{qg:['Juegan el peón al lado: sostienes el centro y desarrollas con calma.','They push the side pawn: hold the centre and develop calmly.'],
  exch:['Cambian peones: posición simétrica y tranquila.','They trade pawns: a calm, symmetrical position.'],
  london:['Juegan el Londres: primero tus piezas, después golpeas su centro con …c5.','They play the London: pieces first, then hit their centre with …c5.'],
  other:['Sistemas tranquilos o gambitos: sacas piezas y enrocas.','Quiet systems or gambits: develop and castle.']}};
Object.keys(G).forEach(function(op){if(!O[op])return;O[op].groups.forEach(function(g){var x=G[op][g.k];if(x)g.gist={es:x[0],en:x[1]}})})})();

/* Dec 11 ("I'm not ready for openings where the position gets weird — I can lose a knight, the position opens, doubled pawns; long lines,
   weird opponent moves"): against the Queen's Gambit one solid setup instead of the …dxc4 lines (slav 0, 1, 4, 8, 11 retired):
   …Nf6, …e6, …Nbd7, …Be7, castle, then …b6/…Bb7 and …c5 — the same idea as against the London. Lines 26-33. */
(function(){var O=window.OPLAN;if(!O||!O.slav)return;var g=O.slav.groups.filter(function(x){return x.k==='qg'})[0];if(!g)return;
  g.g=[26,27,28,29,30,31,32,33,12];g.vid=[];
  g.t={es:'Gambito de Dama: el esquema sólido',en:"Queen's Gambit: the solid setup"};
  g.goal={es:'Sostener d5 sin dar peones: …Nf6, …e6, …Nbd7, …Be7 y enroque; luego …b6, …Bb7 y …c5.',en:'Hold d5 without giving pawns: …Nf6, …e6, …Nbd7, …Be7 and castle; then …b6, …Bb7 and …c5.'};
  g.plan={es:['Contra todo lo mismo: …Nf6, …e6, …Nbd7, …Be7 y enroque.','Tu alfil de c8 sale por b7 (…b6 y …Bb7): e6 le tapa f5.','Con todo fuera, …c5 golpea d4, como contra el Londres.','Si su alfil va a g5, …Be7 deshace la clavada; si te falta espacio, cambia piezas (…dxc4 cuando su alfil ya está en d3, luego …Nd5).'],
    en:['Same against everything: …Nf6, …e6, …Nbd7, …Be7 and castle.','Your c8 bishop comes out via b7 (…b6 and …Bb7): e6 blocks f5.','With everything out, …c5 hits d4, as against the London.','If their bishop goes to g5, …Be7 breaks the pin; if you are cramped, trade pieces (…dxc4 once their bishop is on d3, then …Nd5).']};
  g.watch={es:['Su alfil en g5 clava tu caballo contra la dama: …Be7.','Si cambian en d5, retoma con el peón de e (…exd5) y saca …Bf5.'],en:['Their bishop on g5 pins your knight to the queen: …Be7.','If they take on d5, recapture with the e-pawn (…exd5) and play …Bf5.']};
  g.avoid={es:'No comas en c4 al principio ni intentes quedarte con ese peón: abre el centro con tu rey todavía en e8.',en:'Do not take on c4 early or try to keep that pawn: it opens the centre with your king still on e8.'};
  g.gist={es:'Sostienes d5 con peones y sacas todo sin prisa; luego …c5.',en:'Hold d5 with pawns and develop calmly; then …c5.'};
  O.slav.core=[20,21,22,23,24,26,28,27,31,29,7];
  if(O.slav.sys&&O.slav.sys.after){O.slav.sys.after.es[0]='Si juegan c4: …e6, …Nbd7, …Be7, enroque, …b6 y …Bb7; luego …c5. No comas en c4 al principio.';
    O.slav.sys.after.en[0]='If they play c4: …e6, …Nbd7, …Be7, castle, …b6 and …Bb7; then …c5. Do not take on c4 early.'}})();
;(function(){var O=window.OPLAN&&window.OPLAN.london;if(!O)return;O.groups.forEach(function(g){if(g.k!=='qb6')return;
g.plan={es:['Qc2: cuida b2 y tu dama queda segura (no Qb3: …c4 te gana tiempos).','Con Nc3 en vez de c3, …Qxb2 es veneno: Nxd5 o Nb5 amenazan Nc7+.','Si su caballo va a h5, Bg3: si lo cambia, hxg3 te abre la columna h.','Luego lo de siempre: Nf3, Bd3, O-O.'],en:['Qc2: guards b2 and your queen is safe (not Qb3: …c4 gains time on it).','With Nc3 instead of c3, …Qxb2 is poison: Nxd5 or Nb5 threaten Nc7+.','If their knight goes to h5, Bg3: if it takes, hxg3 opens the h-file for you.','Then the usual: Nf3, Bd3, O-O.']};
g.avoid={es:'Contra …c5 y …Qb6 no juegues Qb3: …c4 te persigue la dama y pierdes tiempos.',en:'Against …c5 and …Qb6 do not play Qb3: …c4 chases your queen and you lose time.'};})})();
;(function(){var O=window.OPLAN;if(!O)return;function grp(op,k){return O[op].groups.filter(function(g){return g.k===k})[0]}
function add(op,k,ids){var g=grp(op,k);if(g)ids.forEach(function(i){if(g.g.indexOf(i)<0)g.g.push(i)})}
add('london','c5',[74,75]);add('caro','panov',[43,44]);add('slav','other',[38,39]);
O.london.groups.push({k:'rare',g:[73,76,77,78,79],t:{es:'Gambitos y aperturas raras',en:'Gambits and odd openings'},
 goal:{es:'Si te regalan un peón, cómelo con una pieza que ya querías sacar, y sigue con tu Londres.',en:'If they give you a pawn, take it with a piece you wanted to develop anyway, and keep playing your London.'},
 plan:{es:['Contra …e5 (Budapest, Englund, …Nc6 y …e5): dxe5 y te quedas con el peón.','Contra 1…g5: Bxg5, peón gratis.','Contra …f5 o …Nc6 sin …d5: Bf4, e3, Nf3 y enroque, como siempre.','Con el peón de más: desarrolla y enroca antes de buscar más.'],en:['Against …e5 (Budapest, Englund, …Nc6 and …e5): dxe5 and keep the pawn.','Against 1…g5: Bxg5, a free pawn.','Against …f5 or …Nc6 without …d5: Bf4, e3, Nf3 and castle, as always.','With the extra pawn: develop and castle before looking for more.']},
 watch:{es:['Su caballo o su alfil que vienen a cambiar tu alfil de f4.'],en:['Their knight or bishop coming to trade your f4 bishop.']},
 avoid:{es:'No devuelvas el peón por defenderlo con prisas: desarrolla y enroca.',en:'Do not hand the pawn back by defending it in a hurry: develop and castle.'},
 gist:{es:'Te regalan un peón: lo tomas, desarrollas y enrocas.',en:'They give you a pawn: take it, develop and castle.'}});
O.caro.groups.push({k:'gam',g:[38,39,40,41,42],t:{es:'Contra gambitos y ataques',en:'Against gambits and attacks'},
 goal:{es:'Contra el jugador agresivo: cambia damas si puedes y golpea su centro.',en:'Against the aggressive player: trade queens if you can and hit their center.'},
 plan:{es:['Gambito con f3: …Nf6 y …e5; si dxe5, …Qxd1+ y se acabó el ataque.','Contra g4: el alfil se aparta (…Bd7 o …Bg6) y sigues con …e6 y …c5.','Contra 2.Nc3 y 3.Nf3: …Bg4 y …Bxf3, luego …e6.'],en:['f3 gambit: …Nf6 and …e5; if dxe5, …Qxd1+ and the attack is over.','Against g4: the bishop steps aside (…Bd7 or …Bg6) and you go on with …e6 and …c5.','Against 2.Nc3 and 3.Nf3: …Bg4 and …Bxf3, then …e6.']},
 watch:{es:['Su peón de g4/h4 corriendo contra tu alfil.'],en:['Their g4/h4 pawns running at your bishop.']},
 avoid:{es:'No te quedes con el peón a cualquier precio: devolverlo para cambiar damas es lo más tranquilo.',en:'Do not keep the pawn at any cost: giving it back to trade queens is the calmest.'},
 gist:{es:'Contra los ataques: cambia damas o frena sus peones, y golpea el centro.',en:'Against attacks: trade queens or stop their pawns, and hit the center.'}});
O.slav.groups.push({k:'gam',g:[34,35,36,37],t:{es:'Contra gambitos con e4',en:'Against e4 gambits'},
 goal:{es:'Comes el peón de e4 y, cuando te ataquen el centro, …e5 o …Bf5 para quedar sólido.',en:'Take the e4 pawn and, when they hit your center, …e5 or …Bf5 to stay solid.'},
 plan:{es:['2.e4 (Blackmar-Diemer): …dxe4, …Nf6, …c6 y …e5: fuera damas.','3.e4: …dxe4 y …e5.','Con Nc3 y e4: …dxe4 y …Bf5 cuidando el peón.'],en:['2.e4 (Blackmar-Diemer): …dxe4, …Nf6, …c6 and …e5: queens off.','3.e4: …dxe4 and …e5.','With Nc3 and e4: …dxe4 and …Bf5 guarding the pawn.']},
 watch:{es:['Su f3 abriendo la columna f contra tu rey.'],en:['Their f3 opening the f-file against your king.']},
 avoid:{es:'No dejes tu rey en el centro con damas en el tablero: cambia damas o enroca rápido.',en:'Do not leave your king in the center with queens on: trade queens or castle quickly.'},
 gist:{es:'Te ofrecen un peón para atacar: lo tomas y cambias damas o enrocas rápido.',en:'They offer a pawn to attack: take it and trade queens or castle quickly.'}});
/* Dec 15: 5.Ng5 (the Martian/Alien family) answered with …e6, never …h6 (after …h6 the Nxf7 sacrifice is playable; after …e6 Kxf7 is just a piece up) */
(function(){var G=O.caro.groups.filter(function(g){return g.k==='classical'})[0];if(G){G.g=[6,45,46,47,48,49,50,25];
 G.watch={es:['Su Ng5 contra f7: responde …e6. Si sacrifican en f7 es el gambito Alien: …Kxf7, y mira e5 y g5, desde donde su caballo da jaque.','Después de …e6, no …Nf6? si su caballo puede ir a e5: primero …Be7.','Su peón h si avanza mucho (h4–h5) puede quedar débil.'],en:['Their Ng5 against f7: answer …e6. If they sacrifice on f7 it is the Alien Gambit: …Kxf7, and watch e5 and g5, where their knight gives check.','After …e6, not …Nf6? if their knight can reach e5: …Be7 first.','Their h-pawn, if it goes too far (h4–h5), can become weak.']};
 G.avoid={es:'Contra Ng5, no juegues …h6: el sacrificio en f7 llega igual y tu casilla g6 queda débil.',en:'Against Ng5, do not play …h6: the f7 sacrifice comes anyway and your g6 square gets weak.'}}
 var c=O.caro.core;if(c&&c.indexOf(45)<0){var i=c.indexOf(6);c.splice(i<0?c.length:i+1,0,45)}})();
/* Dec 24 (his losses of Dec 23-24: the Caro Exchange with Bd3 and a g4-h4-h5 storm, the Advance with c4 after his early …c5):
   three lines in the Caro core, right after the lines they branch from */
(function(){var G=function(k){return O.caro.groups.filter(function(g){return g.k===k})[0]},e=G('exch'),a=G('adv');
 if(e&&e.g.indexOf(51)<0)e.g.splice(0,0,51,52);if(a&&a.g.indexOf(53)<0)a.g.splice(1,0,53);
 var c=O.caro.core;if(c&&c.indexOf(51)<0){var i=c.indexOf(27);c.splice(i<0?0:i+1,0,51,52);i=c.indexOf(32);c.splice(i<0?c.length:i+1,0,53)}})();
/* Dec 25 (the Advance is his most played closed position: 28 games with …Bf5 since October, 9 won and 18 lost): four lines for 4.f4 and an early 4.c4,
   which he meets and had no line for; the plan on the board and his own positions are in avance.js */
(function(){var a=O.caro.groups.filter(function(g){return g.k==='adv'})[0];if(a){if(a.g.indexOf(54)<0)a.g.splice(a.g.indexOf(53)+1,0,54,55,56,57);
 a.watch.es.splice(1,0,'Antes de poner un caballo en f5, mira g4: si puede jugarlo, enroca o juega …h5.');a.watch.en.splice(1,0,'Before a knight goes to f5, look at g4: if they can play it, castle or play …h5.');
 a.goal={es:'Su e5 cierra el centro: …Bf5, …e6 y, con tus piezas listas, …c5 contra d4.',en:'Their e5 closes the center: …Bf5, …e6 and, with your pieces ready, …c5 against d4.'};
 a.avoid={es:'No rompas con …c5 si él ya jugó c4 y tu rey sigue en e8: el centro se abre contra ti. Contra c4, come en c4.',en:'Do not break with …c5 if they have played c4 and your king is still on e8: the center opens against you. Against c4, take on c4.'}}
 var c=O.caro.core;if(c&&c.indexOf(54)<0){var i=c.indexOf(53);c.splice(i<0?c.length:i+1,0,54,55,56,57)}})();
})();
