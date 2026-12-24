/* Dec 15, 2026 — his map of plans ("a list of the plans and concepts that should be part of my thinking in every game, and lessons to
   acquire them; also defence, like when they are going to pass a pawn"). Each concept = the question to ask himself in a game + the
   lessons that teach it. r = existing lessons ('sp:' Aprende planes, 'st:' strategy from his games, 'tech:' endgame technique, 'l:' course
   lesson, 'f:' drill); n = place in the build order when no lesson exists yet (b = being built now). Keep the order the build order. */
window.PMAP = [
 {g: {es: 'Antes de cada jugada', en: 'Before every move'}, it: [
  {es: 'Su última jugada', en: 'Their last move', q: {es: '¿Qué atacó? ¿Qué amenaza?', en: 'What did it attack? What does it threaten?'}, r: ['f:defend', 'f:safe']},
  {es: 'Mi pieza, ¿segura?', en: 'Is my piece safe?', q: {es: 'Donde la pongo, ¿quién la ataca y quién la cuida?', en: 'Where I put it, who attacks it and who guards it?'}, r: ['f:safe']},
  {es: '¿Puedo ganar algo?', en: 'Can I win something?', q: {es: 'Jaques, capturas y amenazas: las mías primero.', en: 'Checks, captures and threats: mine first.'}, r: ['f:free', 'f:how', 'f:trade']},
  {es: '¿Hay mate?', en: 'Is there a mate?', q: {es: 'Las casillas alrededor de su rey: ¿quién las cubre?', en: 'The squares around their king: who covers them?'}, r: ['l:mate1', 'l:mate2']}]},
 {g: {es: 'Tu plan (sin táctica)', en: 'Your plan (no tactic)'}, it: [
  {es: 'Mejora tu peor pieza', en: 'Improve your worst piece', q: {es: '¿Qué pieza mía no hace nada? ¿Dónde estaría mejor?', en: 'Which piece of mine does nothing? Where would it be better?'}, r: ['st:improve']},
  {es: 'Rupturas de peones', en: 'Pawn breaks', q: {es: '¿Qué peón rompe su cadena? ¿Ya está preparado?', en: 'Which pawn breaks their chain? Is it ready?'}, r: ['sp:pyr', 'sp:chain', 'sp:lact', 'st:break']},
  {es: 'Torres a la columna abierta', en: 'Rooks to the open file', q: {es: '¿Hay una columna sin peones? Mi torre, ahí.', en: 'Is there a file with no pawns? My rook goes there.'}, r: ['sp:file', 'st:rook']},
  {es: 'Casillas fuertes', en: 'Strong squares', q: {es: '¿Una casilla que sus peones ya no pueden atacar? Un caballo, ahí.', en: 'A square their pawns can no longer attack? A knight goes there.'}, r: ['st:outpost']},
  {es: 'Poco espacio', en: 'Short of space', q: {es: '¿Su caballo se metió en mi campo, con un peón detrás? No le des tu alfil: casi nunca sirve.', en: 'Their knight sits in my half, backed by a pawn? Don\'t give your bishop for it: it almost never works.'}, r: ['sp:tn']},
  {es: 'El enroque', en: 'Castling', q: {es: '¿Enroco ya? ¿Qué jaque o captura tienen en cada lado?', en: 'Castle now? Which check or capture do they have on each side?'}, r: ['sp:castle']},
  {es: 'Atacar al rey', en: 'Attacking the king', q: {es: '¿Enroques opuestos? Mis peones van contra su rey.', en: 'Opposite castling? My pawns go at their king.'}, n: 3},
  {es: 'Debilidades', en: 'Weaknesses', q: {es: '¿Un peón aislado o doblado? Ataca lo que no se puede defender con peones.', en: 'An isolated or doubled pawn? Attack what pawns cannot defend.'}, n: 5}]},
 {g: {es: 'Cambiar o no', en: 'Trade or not'}, it: [
  {es: 'Alfil bueno y alfil malo', en: 'Good and bad bishop', q: {es: '¿Mis peones están en el color de mi alfil?', en: 'Are my pawns on my bishop\'s colour?'}, r: ['sp:tb']},
  {es: 'Alfil o caballo', en: 'Bishop or knight', q: {es: '¿Qué gano si doy mi alfil por su caballo?', en: 'What do I get if I give my bishop for their knight?'}, r: ['sp:tn']},
  {es: 'Con ventaja, cambia', en: 'Ahead? Trade', q: {es: 'Voy ganando material: cambio piezas, no peones.', en: 'I am ahead in material: trade pieces, not pawns.'}, r: ['sp:ta']},
  {es: 'No cambies tu mejor pieza', en: 'Keep your best piece', q: {es: '¿Cambio mi mejor pieza por su peor?', en: 'Am I trading my best piece for their worst?'}, r: ['sp:tp']}]},
 {g: {es: 'Defensa', en: 'Defence'}, it: [
  {es: '¿Qué quiere el rival?', en: 'What does the opponent want?', q: {es: 'Si fuera su turno, ¿qué jugaría?', en: 'If it were their turn, what would they play?'}, r: ['st:prophy']},
  {es: 'Frena su peón pasado', en: 'Stop their passed pawn', q: {es: '¿Un peón suyo sin peones míos delante? Pon una pieza delante: bloquéalo.', en: 'A pawn of theirs with none of mine in front? Put a piece in front: block it.'}, r: ['sp:ppb']},
  {es: 'Si atacan a tu rey', en: 'When your king is attacked', q: {es: '¿Qué pieza suya ataca? Cámbiala. No muevas los peones de tu enroque.', en: 'Which piece attacks? Trade it. Don\'t move the pawns in front of your king.'}, n: 2},
  {es: 'Vas perdiendo', en: 'You are losing', q: {es: 'No cambies piezas: busca contrajuego y complica.', en: 'Don\'t trade pieces: find counterplay, make it complicated.'}, n: 6},
  {es: 'Salvar tablas', en: 'Saving a draw', q: {es: '¿Hay jaque perpetuo o ahogado?', en: 'Is there a perpetual check or a stalemate?'}, n: 7}]},
 {g: {es: 'Finales', en: 'Endgames'}, it: [
  {es: 'Activa el rey', en: 'Activate the king', q: {es: 'Quedan pocas piezas: mi rey sale al centro.', en: 'Few pieces left: my king goes to the centre.'}, r: ['st:king']},
  {es: 'Peón pasado: cuándo empujarlo', en: 'Passed pawn: when to push', q: {es: '¿Mi peón corre solo? ¿Su rey llega? ¿Lo acompaño?', en: 'Does my pawn run alone? Does their king get there? Do I escort it?'}, r: ['sp:ppush']},
  {es: 'Torre detrás del peón pasado', en: 'Rook behind the passed pawn', q: {es: 'Mi torre, detrás de mi peón (o del suyo).', en: 'My rook behind my pawn (or theirs).'}, r: ['sp:rook']},
  {es: 'Antes del final de peones, cuenta', en: 'Count before the pawn ending', q: {es: '¿Qué rey llega primero? ¿Cuántos peones tiene cada uno?', en: 'Which king gets there first? How many pawns each?'}, r: ['sp:pend', 'l:pawnend', 'tech:kpwin', 'tech:kpdraw']},
  {es: 'Finales de torre', en: 'Rook endings', q: {es: 'Torre activa. Lucena para ganar, Philidor para hacer tablas.', en: 'Active rook. Lucena to win, Philidor to draw.'}, r: ['tech:lucena', 'tech:philidor', 'l:rookend']},
  {es: 'Final de damas: sus jaques', en: 'Queen endings: their checks', q: {es: 'Antes de cada jugada: ¿me puede dar jaque y ganar algo?', en: 'Before each move: can they check me and win something?'}, n: 1, b: 1},
  {es: 'Torre contra dos piezas', en: 'Rook against two pieces', q: {es: 'Dos piezas valen más: ¿las coordino o las cambio?', en: 'Two pieces are worth more: coordinate them or trade?'}, n: 4},
  {es: 'Mates con dama y con torre', en: 'Mates with queen and with rook', q: {es: 'Encierra al rey en una caja cada vez más pequeña.', en: 'Box the king in, smaller and smaller.'}, r: ['tech:kq', 'tech:kr']}]}
];
