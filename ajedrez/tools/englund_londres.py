# Dec 27: Englund lines 15, 17, 52 = his London (dxe5, Nf3, Bf4, e3, Be2, O-O). usage: python3 lineas.py <repertorio.js> <ms>
import json,sys,re,chess
f=sys.argv[1];nv=int(sys.argv[2]);s=open(f).read()
i=s.index('window.REP=')+11;R,end=json.JSONDecoder().raw_decode(s[i:]);L=R['london']['lines']
n=lambda es,en:dict(es=es,en=en)
def line(k,name,mv,notes):
    b=chess.Board();mv=mv.split()
    for m in mv:
        x=b.parse_san(m);assert b.san(x)==m,(m,b.san(x));b.push(x)
    for p in notes: assert p<len(mv)
    l=L[k];o=dict(name=name,moves=mv,kind='main',notes={str(p):n(*t) for p,t in sorted(notes.items())},nv=nv)
    if l.get('surprise'):o['surprise']=True
    L[k]=o
line(17,n('Englund con …f6','Englund with …f6'),'d4 e5 dxe5 f6 Nf3 fxe5 Nxe5 Nf6 Bf4 d5 e3 Bd6 Be2 O-O O-O c5 Nc3 Re8 Nf3 Bxf4 exf4 Nc6 Re1',{
 3:('…f6: su gambito. No hay que inventar nada: juegas tu Londres.','…f6: their gambit. No need to invent anything: play your London.'),
 6:('Nxe5: tienes un peón de más y tu caballo en el centro.','Nxe5: you are a pawn up, with your knight in the center.'),
 8:('Bf4: aquí vuelve tu Londres. En la jugada 2 no se podía: su peón de e5 se comía ese alfil. Por eso primero dxe5.','Bf4: here is your London again. On move 2 you could not play it: their e5 pawn would take that bishop. That is why dxe5 comes first.'),
 10:('e3: cuida tu alfil de f4 y abre paso al otro.','e3: guards your f4 bishop and lets the other one out.'),
 12:('Be2 y luego enroque, sin prisa: el peón de más ya es tuyo.','Be2 and then castle, no hurry: the extra pawn is already yours.'),
 16:('Nc3 ataca su peón de d5. Ya no le queda ningún peón que lo cuide.','Nc3 hits their d5 pawn. They have no pawn left to guard it.'),
 18:('Nf3: su torre y su alfil atacaban tu caballo de e5. Vuelve a casa y no pierdes nada.','Nf3: their rook and bishop were hitting your e5 knight. It goes home and you lose nothing.'),
 20:('exf4: tu peón ahora vigila e5 y su caballo no puede entrar ahí.','exf4: your pawn now watches e5, so their knight cannot land there.'),
 22:('Re1 pelea la columna abierta. Sigues con un peón de más.','Re1 fights for the open file. You are still a pawn up.')})
line(15,n('Englund con alfil a c5','Englund with the bishop on c5'),'d4 e5 dxe5 Bc5 Nf3 Nc6 Bf4 Nge7 e3 Ng6 Bg3 Qe7 Nc3 Bb4 Qd2 Ngxe5 Nxe5 Nxe5 a3 Bxc3 Qxc3 d6 Be2 O-O O-O',{
 3:('…Bc5 apunta a f2. Tú sigues con tu Londres: Nf3, Bf4 y e3.','…Bc5 aims at f2. You keep playing your London: Nf3, Bf4 and e3.'),
 6:('Bf4, como siempre, y cuida tu peón de e5.','Bf4, as always, and it guards your e5 pawn.'),
 8:('e3 le cierra a su alfil el camino a f2.','e3 closes their bishop’s road to f2.'),
 10:('…Ng6 atacó tu alfil. Bg3, igual que en tu Londres, y sigue cuidando e5.','…Ng6 hit your bishop. Bg3, just like in your London, and it still guards e5.'),
 12:('Atacan e5 tres veces y tú lo cuidas dos. No lo sujetes: saca otra pieza y deja que gasten jugadas en comerlo.','They attack e5 three times and you guard it twice. Do not hold on to it: bring out another piece and let them spend moves taking it.'),
 14:('Qd2: si comen en c3, retomas con la dama y no te doblan los peones.','Qd2: if they take on c3, your queen takes back and your pawns stay healthy.'),
 18:('a3 le pregunta a su alfil: o cambia o se va.','a3 asks their bishop: trade or leave.'),
 20:('Te quedas con los dos alfiles y atacas c7.','You keep both bishops and hit c7.'),
 24:('Igual en material, tu rey seguro y los dos alfiles: sales bien de la apertura.','Even material, your king safe and both bishops: you come out of the opening well.')})
line(52,n('Englund: alfil a c5 y …d6','Englund: …Bc5 and …d6'),'d4 e5 dxe5 Bc5 Nf3 d6 Bf4 Nc6 e3 Nge7 exd6 cxd6 c3 d5 Be2 O-O O-O Bf5 Nbd2 Re8 Nb3 Bb6 h3',{
 5:('…d6 regala otro peón para abrir líneas hacia f2. En tus partidas esta jugada te hizo perder rápido.','…d6 offers another pawn to open lines towards f2. In your games this move beat you quickly.'),
 6:('No tomes d6 todavía: Bf4 y sigues con tu Londres. (En tu partida: exd6 Ne7, dxe7?? Bxf2+ y …Qxd1.)','Do not take d6 yet: Bf4, and you are in your London. (In your game: exd6 Ne7, dxe7?? Bxf2+ and …Qxd1.)'),
 8:('e3: su alfil de c5 ya no llega a f2. Ese truco se acabó.','e3: their c5 bishop no longer reaches f2. That trick is gone.'),
 10:('Ahora sí: come en d6. Con el peón en e3 ya no existe …Bxf2+.','Now it is fine: take on d6. With the pawn on e3 there is no …Bxf2+ any more.'),
 12:('c3 le quita b4 y d4 a sus piezas.','c3 takes b4 and d4 away from their pieces.'),
 16:('Un peón de más, tu rey seguro y todo en su sitio: es tu Londres.','A pawn up, your king safe and everything in place: it is your London.'),
 20:('Nb3 ataca su alfil y cuida d4.','Nb3 hits their bishop and guards d4.'),
 22:('h3: si …Ng6 ataca tu alfil, tiene h2 para esconderse.','h3: if …Ng6 hits your bishop, it has h2 to hide.')})
# one position = one move of his, in every London line
pos={}
for k,l in enumerate(L):
    if l.get('off'):continue
    b=chess.Board()
    for p,m in enumerate(l['moves']):
        if p%2==0:
            e=' '.join(b.fen().split()[:4])
            if e in pos and pos[e][0]!=m:print('CONFLICTO',k,p,m,pos[e])
            pos.setdefault(e,(m,k,p))
        b.push_san(m)
open(f,'w').write(s[:i]+json.dumps(R,ensure_ascii=False,separators=(',',':'))+s[i+end:]);print('ok',len(L))
