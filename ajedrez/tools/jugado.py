"""Dec 25 ("if you are going to explain it to me, let me SEE the explanation"): the theory of every pattern (Patrones) is PLAYED on the board.
Writes ../jugado.js = window.PATX[id] = {fen, flip, m:[SAN…], s:[[plies played, es, en, rings, arrows]…]}. fen = before THEIR last move (m[0]);
each step says how many plies are on the board; the moves in between slide. rings/arrows: 'sq g|r|…' / 'from to g|r'.
Checks: every move legal, '#' really mate, every ring/arrow square valid, and Stockfish (depth 18) agrees that the first move of ours is the best
(or equal). Run: python3 tools/jugado.py jugado.js && node tools/jugado_check.js
Sentences: one idea, no line in notation, few square names (the rings show where)."""
import sys,json,chess,chess.engine
P={}
def add(id,fen,m,steps):P[id]=dict(fen=fen,m=m.split(),s=steps)
add('pt_back','3r2k1/pp3ppp/1q6/8/8/8/PP2QPPP/4R1K1 b - - 0 24','Qxb2 Qe8+ Rxe8 Rxe8#',[
 [1,'Su rey no puede salir: sus propios peones lo encierran.','Their king cannot get out: its own pawns box it in.','g8 r,f7 r,g7 r,h7 r',''],
 [2,'Entregas la dama en su última fila. La torre está obligada a comer.','You give the queen on their back rank. The rook must take.','',''],
 [3,'Y su torre queda al alcance de la tuya.','And their rook is within reach of yours.','e8 r','e1 e8 g'],
 [4,'Tu torre entra: mate. No puede salir ni poner nada en medio.','Your rook comes in: mate. It cannot leave or block.','g8 r,f7 r,g7 r,h7 r','e8 g8 g'],
 [4,'En tu partida: ¿su rey tiene una salida? Si no, busca cómo entrar a su última fila.','In your game: does their king have a way out? If not, look for a way onto the back rank.','','']])
add('pt_rfork','5rk1/pp3ppp/4q3/3N4/8/8/PP3PPP/3Q2K1 b - - 0 22','Qc6 Ne7+ Kh8 Nxc6',[
 [1,'Su rey y su dama. ¿Desde qué casilla tu caballo toca a los dos?','Their king and their queen. From which square does your knight touch both?','g8 r,c6 r','' ],
 [2,'Desde aquí: jaque al rey y ataque a la dama, a la vez.','From here: check to the king and an attack on the queen, at once.','','e7 g8 g,e7 c6 g'],
 [3,'El rey tiene que moverse. La dama se queda donde está.','The king must move. The queen stays where it is.','c6 r',''],
 [4,'Y te la llevas.','And you take it.','c6 g',''],
 [4,'En tu partida: mira los saltos de tu caballo que dan jaque. ¿Alguno toca también otra pieza?','In your game: look at your knight jumps that give check. Does one also hit another piece?','','']])
add('pt_smoth','r4rk1/pp4pp/7N/8/2Q5/8/Pq3PPP/6K1 b - - 0 25','Kh8 Qg8+ Rxg8 Nf7#',[
 [1,'Su rey está en la esquina, casi sin aire.','Their king is in the corner, almost without air.','h8 r,g7 r,h7 r',''],
 [2,'Entregas la dama al lado del rey. El caballo la protege, así que el rey no puede comer.','You give the queen next to the king. The knight protects it, so the king cannot take.','','h6 g8 g'],
 [3,'Come con la torre… y ella misma le tapa la última salida.','The rook takes… and blocks the last way out itself.','g8 r,g7 r,h7 r',''],
 [4,'El caballo da mate: el rey está ahogado por sus propias piezas.','The knight mates: the king is smothered by its own pieces.','g8 r,g7 r,h7 r','f7 h8 g'],
 [4,'En tu partida: rey en la esquina rodeado de lo suyo, y tu caballo cerca. Busca el salto.','In your game: a king in the corner surrounded by its own men, and your knight nearby. Look for the jump.','','']])
add('pt_greek','r1bq1rk1/pp2nppp/2n1p3/2ppP3/3P4/P1PB1N2/2PB1PPP/R2QK2R b KQ - 2 9','c4 Bxh7+ Kxh7 Ng5+ Kg8 Qh5 Re8 Qh7+ Kf8 Qh8+ Ng8 Nh7+ Ke7 Bg5+',[
 [1,'Tu alfil apunta a h7. El caballo puede saltar cerca del rey y la dama puede llegar detrás.','Your bishop aims at h7. The knight can jump near the king and the queen can follow.','h7 r','d3 h7 g,f3 g5 g,d1 h5 g'],
 [2,'Entregas el alfil para abrir la puerta del rey.','You give the bishop to open the king\'s door.','',''],
 [4,'Come, y el caballo llega con jaque.','It takes, and the knight arrives with check.','','g5 h7 g'],
 [6,'El rey vuelve, y la dama amenaza mate.','The king goes back, and the queen threatens mate.','h7 r','h5 h7 g'],
 [8,'Hace sitio para huir, pero la dama entra con jaque.','It makes room to run, but the queen comes in with check.','',''],
 [10,'El rey corre y lo sigues con jaques.','The king runs and you follow with checks.','',''],
 [10,'En tu partida, antes de dar el alfil: ¿llega el caballo?, ¿llega la dama?, ¿nadie defiende h7?','In your game, before giving the bishop: does the knight arrive? does the queen? does nobody guard h7?','','']])
add('pt_zwc','r3kb1r/1pp1ppp1/p1nq3p/8/3PB3/6P1/PPP2P1P/R1BQ1RK1 b kq - 0 11','Qxd4 Bxc6+ bxc6 Qxd4',[
 [1,'Se comió tu peón. Si tomas la dama ya, su caballo la recupera.','It took your pawn. If you take the queen now, the knight takes back.','d4 r','c6 d4 r'],
 [2,'Primero un jaque: tu alfil se come ese caballo.','First a check: your bishop takes that knight.','','c6 e8 g'],
 [3,'Tiene que atender el jaque.','They must deal with the check.','','d1 d4 g'],
 [4,'Y ahora tomas la dama: ya nadie la defiende.','And now you take the queen: nobody guards it any more.','d4 g',''],
 [4,'En tu partida: cuando te coman algo, antes de recapturar mira si tienes un jaque.','In your game: when they take something, look for a check before you take back.','','']])
add('pt_desp','3r1r1k/pp3p1p/1npN1p2/4p3/4P3/1P6/5PPP/3RR1K1 b - - 2 21','Nc8 Nxf7+ Rxf7 Rxd8+',[
 [1,'Su caballo ataca el tuyo. Lo normal sería retirarlo.','Their knight attacks yours. The normal thing would be to move it away.','d6 r','c8 d6 r'],
 [2,'Pero antes come algo: el peón, y con jaque.','But first it takes something: the pawn, with check.','','f7 h8 g'],
 [3,'Su torre lo captura… y deja sola a la otra torre.','Their rook captures it… and leaves the other rook alone.','d8 r','d1 d8 g'],
 [4,'Te la llevas: diste un caballo y ganaste una torre y un peón.','You take it: you gave a knight and won a rook and a pawn.','d8 g',''],
 [4,'En tu partida: si una pieza tuya está en peligro, mira primero qué puede comer.','In your game: if a piece of yours is in danger, look first at what it can take.','','']])
add('pt_disc','rnb2rk1/pp1p1ppp/2p4n/4P3/3q4/2NB4/PPP2PPP/R2Q1RK1 b - - 0 10','Re8 Bxh7+ Kxh7 Qxd4',[
 [1,'Tu alfil está justo en medio: detrás está tu dama y delante la suya.','Your bishop is right in between: your queen behind it, theirs in front.','d3 g,d4 r',''],
 [2,'El alfil se aparta con jaque y abre el camino.','The bishop steps aside with check and opens the way.','','d1 d4 g'],
 [3,'Tiene que atender el jaque: no puede salvar también la dama.','They must deal with the check: they cannot save the queen too.','d4 r',''],
 [4,'Y te la comes.','And you take it.','d4 g',''],
 [4,'En tu partida: ¿hay una pieza tuya delante de tu dama, tu torre o tu alfil? Mira qué atacan si se aparta.','In your game: is one of your pieces in front of your queen, rook or bishop? See what they hit if it steps aside.','','']])
add('pt_skw','6k1/7p/4p3/3pP3/b1pP1pP1/q1P2K2/3Q3P/5B2 w - - 3 39','Kxf4 Qf8+ Kg3 Qxf1',[
 [1,'Su rey y su alfil están en la misma línea.','Their king and their bishop are on the same line.','f4 r,f1 r',''],
 [2,'Atacas al de delante: jaque al rey.','You attack the one in front: check to the king.','','f8 f4 g'],
 [3,'El rey se aparta y deja solo al de atrás.','The king steps aside and leaves the one behind alone.','f1 r','f8 f1 g'],
 [4,'Y te lo comes.','And you take it.','f1 g',''],
 [4,'En tu partida: busca dos piezas suyas en la misma línea, sobre todo el rey y la dama.','In your game: look for two of their pieces on one line, above all the king and the queen.','','']])
add('pt_arab','6k1/1R6/p4N2/1p6/7P/6P1/3r1P2/6K1 b - - 0 34','Kh8 Rh7#',[
 [1,'Tu caballo ya le quita una casilla al rey y protege la de al lado.','Your knight already takes a square from the king and guards the one beside it.','h8 r,g8 g,h7 g','f6 g8 g,f6 h7 g'],
 [2,'La torre llega ahí: mate. El caballo la protege y el rey no tiene a dónde ir.','The rook lands there: mate. The knight protects it and the king has nowhere to go.','h8 r','f6 h7 g'],
 [2,'En tu partida: rey en la esquina y tu caballo a dos pasos. Busca cómo llega la torre.','In your game: a king in the corner and your knight two steps away. Look for the rook\'s way in.','','']])
add('pt_qh7','r2q1rk1/pb3ppp/1p2pn2/8/8/3B3Q/PPP2PPP/R4RK1 b - - 0 15','Nd5 Qxh7#',[
 [1,'Su caballo se fue: ahora solo el rey cuida h7.','Their knight left: now only the king guards h7.','h7 r','d3 h7 g,h3 h7 g'],
 [2,'Tu dama entra con el alfil detrás: el rey no puede comerla. Mate.','Your queen comes in with the bishop behind it: the king cannot take it. Mate.','h7 g','d3 h7 g'],
 [2,'En tu partida: alfil y dama apuntando a h7. ¿Quién la defiende? ¿Puedes quitarlo?','In your game: bishop and queen aiming at h7. Who guards it? Can you remove it?','','']])
add('pt_anast','1q3r1k/pp2Nppp/8/8/4Q3/4R3/5PPP/6K1 b - - 0 26','Qc7 Qxh7+ Kxh7 Rh3#',[
 [1,'Tu caballo ya le quita dos casillas al rey.','Your knight already takes two squares from the king.','g8 g,g6 g','e7 g8 g,e7 g6 g'],
 [2,'Entregas la dama para sacarlo al borde.','You give the queen to drag it to the edge.','',''],
 [3,'Come… y se queda en una columna abierta.','It takes… and stands on an open file.','h7 r','e3 h3 g'],
 [4,'La torre da mate: su propio peón le cierra la última salida.','The rook mates: its own pawn shuts the last way out.','g7 r,g8 g,g6 g','h3 h7 g'],
 [4,'En tu partida: caballo cerca de su rey y una columna abierta en el borde. Mira si la torre llega.','In your game: a knight near their king and an open file on the edge. See if the rook gets there.','','']])
add('pt_dbish','6k1/1b4p1/p1q1p2p/p1p1P3/2Pp2Q1/PP1P1rN1/R4bPP/7K w - - 0 28','gxf3 Qxf3+ Qxf3 Bxf3#',[
 [1,'Un alfil tuyo ya le quita una casilla. El otro está tapado por tu dama.','One bishop already takes a square from it. The other one is behind your queen.','g1 g','f2 g1 g,b7 f3 g'],
 [2,'La dama se entrega y abre la diagonal.','The queen gives itself up and opens the diagonal.','',''],
 [3,'La come…','It takes…','f3 r','b7 f3 g'],
 [4,'…y el segundo alfil da mate: entre los dos cubren todas las casillas.','…and the second bishop mates: between them they cover every square.','g1 g,g2 g,h2 r','f3 h1 g,f2 g1 g'],
 [4,'En tu partida: tus dos alfiles hacia su rey. Cuenta las casillas que le quedan.','In your game: both your bishops towards their king. Count the squares it has left.','','']])
add('pt_boden','2kr1b1r/pp1n1ppp/2N1pn2/3p3b/3P1B2/1PP1PN1P/1P3PP1/R3KB1R b KQ - 0 12','bxc6 Ba6#',[
 [1,'Comió tu caballo y abrió una diagonal hacia su rey. Tu otro alfil ya le quita dos casillas.','It took your knight and opened a diagonal to its king. Your other bishop already takes two squares.','c8 r,c7 g,b8 g','f4 b8 g'],
 [2,'El segundo alfil da jaque: los dos se cruzan en X y sus piezas tapan el resto. Mate.','The second bishop checks: they cross in an X and its own pieces block the rest. Mate.','c7 g,b8 g,b7 g,d7 r,d8 r','a6 c8 g,f4 b8 g'],
 [2,'En tu partida: si enrocó largo, busca abrir la diagonal de tu alfil hacia su rey.','In your game: if they castled long, look to open your bishop\'s diagonal to the king.','','']])
add('pt_hook','8/5b2/2KR3p/4pk2/4N3/5P2/r7/8 b - - 0 45','Ra7 Rf6#',[
 [1,'Mira la cadena: el peón protege al caballo, y el caballo puede proteger a la torre.','See the chain: the pawn guards the knight, and the knight can guard the rook.','e4 g,f3 g','f3 e4 g,e4 f6 g'],
 [2,'La torre llega pegada al rey, y no puede comerla: mate.','The rook lands next to the king, and it cannot take it: mate.','f6 g','e4 f6 g,f3 e4 g'],
 [2,'En tu partida: antes de dar jaque de torre pegada al rey, mira si tu caballo la protege.','In your game: before a rook check next to the king, see if your knight protects it.','','']])
add('pt_dove','6Q1/8/5pk1/4q3/7p/7P/3p2P1/6K1 b - - 1 76','Kf5 Qg4#',[
 [1,'Su dama y su peón le tapan dos casillas a su propio rey.','Their queen and pawn block two squares of their own king.','f5 r,e5 r,f6 r',''],
 [2,'Tu dama se pega en diagonal, protegida por el peón. Cubre todas las demás: mate.','Your queen lands diagonally next to it, guarded by the pawn. It covers all the rest: mate.','e5 r,f6 r','h3 g4 g'],
 [2,'En tu partida: dama pegada en diagonal a su rey y protegida. ¿Sus piezas le tapan la salida?','In your game: queen diagonally next to their king and protected. Do its own pieces block the way out?','','']])
add('pt_epau','3rk2r/p7/1p6/8/8/7Q/PP3PPP/6K1 b - - 0 30','Rf8 Qe6#',[
 [1,'Su rey tiene una torre a cada lado. No puede moverse hacia los lados.','Their king has a rook on each side. It cannot move sideways.','d8 r,f8 r,e8 r',''],
 [2,'La dama da jaque de frente y cubre las tres casillas de delante: mate.','The queen checks from the front and covers the three squares ahead: mate.','d7 g,e7 g,f7 g,d8 r,f8 r','e6 e8 g'],
 [2,'En tu partida: si las torres encierran a su rey, busca un jaque de dama por delante.','In your game: if the rooks box in their king, look for a queen check from the front.','','']])
# discovered check: hand position
add('pt_dchk','rn1qkb1r/pp3ppp/2p5/4N3/8/8/PP3PPP/4RQK1 b kq - 0 14','Qb6 Nc4+ Be7 Nxb6',[
 [1,'Su rey está frente a tu torre. En medio solo está tu caballo.','Their king faces your rook. Only your knight stands in between.','e8 r,e5 g','e1 e8 g'],
 [2,'El caballo salta y la torre da jaque. De paso, el caballo ataca la dama.','The knight jumps and the rook gives check. On the way, the knight attacks the queen.','','e1 e8 g,c4 b6 g'],
 [3,'Solo puede salvar al rey.','They can only save the king.','b6 r',''],
 [4,'Y te llevas la dama.','And you take the queen.','b6 g',''],
 [4,'En tu partida: antes de descubrir el jaque, busca dónde hace más daño la pieza que se aparta.','In your game: before uncovering the check, find where the piece that moves away does the most damage.','','']])
# lines for the steps of the other board theories (Planes, Contra gambitos, Tu sistema): the moves the sentence names are PLAYED.
# STEPL[lesson][step] = 'SAN SAN…' from the step's own position ('!' first = it goes wrong: red last move; 'fen|line' = from another position).
# If the first move belongs to the other side, the app passes the turn. Checked against the real lessons by tools/jugado_check.js
CF='r3k2r/1p1q2pp/p2bpp2/3p1n2/3P2B1/1QP5/PP1N1PPP/R3R1K1 b kq - 3 16'
STEPL={
 'tb':{1:'Bxd3 cxd3'},
 'tn':{1:'!Bxd5 Qxd5',2:'Bxc3 bxc3',3:'!Nf5',4:'Bxh6 gxh6'},
 'ta':{0:'Bxf6 Qxf6'},
 'lact':{0:'e4',1:'Qe2 Qe7 e4 dxe4 Nxe4',2:'e4',3:'f3'},
 'ppb':{0:'Kf2',1:'!Kg1 Ke3 Kf1 f2 Kg2 Ke2 Kh2 f1=Q',2:'Rd4',4:'Rd4'},
 'ppush':{0:'a5 Ke6 a6 Kd7 a7 Kc7 a8=Q',1:'!a5 Kb5 a6 Kxa6'},
 'castle':{2:'O-O',4:'!'+CF+'|O-O Bxf5 exf5 Qxd5+',5:CF+'|O-O-O Bxf5 exf5 Qxd5 Bxh2+ Kxh2 Qxd5',7:'!Rac1+'},
 'tp':{2:'Bxe6 Qxe6'},
 'pyr':{2:'O-O',3:'e4 dxe4 Nxe4 Nxe4 Bxe4'},
 'chain':{1:'c5',2:'c5 Be3 cxd4 cxd4',3:'f6'},
 'file':{1:'Rc1'},
 'pend':{1:'!Re6',2:'!Re6 Rxe6+ Kxe6 Kxh5'},
 'rook':{2:'Ra2'},
 'gp_englund':{0:'dxe5 Nc6 Nf3 Qe7',1:'Bf4 Qb4+ Bd2 Qxb2'},
 'sys_london':{1:'e3',2:'Bg3',3:'Bg3',4:'Bc2'},
 'sys_caro':{1:'Bxf3 Qxf3',2:'Bxe2 Qxe2'},
 'sys_slav':{1:'Bxf3 exf3',2:'Be6'}}
def main(out):
    e=chess.engine.SimpleEngine.popen_uci('stockfish');bad=0
    for id,x in P.items():
        b=chess.Board(x['fen']);assert b.is_valid(),(id,'fen',b.status());me=not b.turn;b.push_san(x['m'][0]);x['flip']=me==chess.BLACK
        r=e.analyse(b,chess.engine.Limit(depth=18),multipv=2);best=b.san(r[0]['pv'][0]);sc=[str(q['score'].pov(me)) for q in r]
        ks=[]
        ms=x['m'][:max(s[0] for s in x['s'])]
        c=b.copy()
        for i,m in enumerate(ms[1:],1):
            try:mv=c.parse_san(m)
            except Exception as ex:print(id,'ILEGAL',m,ex);bad+=1;break
            s=c.san(mv)
            if s!=m:print(id,'san',m,'->',s)
            if c.turn!=me:
                rr=e.analyse(c,chess.engine.Limit(depth=16));ks.append('%s(mejor %s %s)'%(s,c.san(rr['pv'][0]),rr['score'].pov(me)))
            c.push(mv)
        x['m']=ms
        last=x['m'][-1]
        if last.endswith('#') and not c.is_checkmate():print(id,'NO ES MATE');bad+=1
        fin='' if c.is_game_over() else str(e.analyse(c,chess.engine.Limit(depth=16))['score'].pov(me))
        ok=best==x['m'][1]
        print(id,'OK' if ok else 'MEJOR ES '+best,sc,'fin',fin or 'mate',' '.join(ks))
        for s in x['s']:
            for g in (s[3],s[4]):
                for q in [z for z in g.split(',') if z]:
                    for w in q.split()[:-1]:chess.parse_square(w)
    e.quit()
    json_=json.dumps({k:{'fen':v['fen'],'flip':v['flip'],'m':v['m'],'s':v['s']} for k,v in P.items()},ensure_ascii=False,separators=(',',':')).replace('"pt_','\n"pt_')
    open(out,'w').write('/* generated by tools/jugado.py: the explanations that are PLAYED on the board — PATX = each pattern, STEPL = the moves named by the steps of the other lessons */\nwindow.PATX='+json_+';\nwindow.STEPL='+json.dumps(STEPL,ensure_ascii=False,separators=(',',':'))+';\n');print('malos',bad)
main(sys.argv[1])
