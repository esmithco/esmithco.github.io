# Jan 1, 2027: two essential Caro Advance lines (32: 4.Nf3, 34: 4.c3) stopped before he castled; now they go on until he does (his moves within 0.3 of the best, depth 17-18).
# usage: python3 tools/caro_enroque.py repertorio.js <ms>
import json,sys,chess
f=sys.argv[1];nv=int(sys.argv[2]);s=open(f,encoding='utf8').read()
i=s.index('window.REP=')+11;R,end=json.JSONDecoder().raw_decode(s[i:]);L=R['caro']['lines']
def ext(k,base,add,notes):
    l=L[k];assert l['moves'][:len(base.split())]==base.split(),k
    l['moves']=base.split()+add.split();b=chess.Board()
    for m in l['moves']:
        y=b.parse_san(m);assert b.san(y)==m,(m,b.san(y));b.push(y)
    for p,(es,en) in notes.items():assert p<len(l['moves']);l['notes'][str(p)]=dict(es=es,en=en)
    l['nv']=nv;print(k,len(l['moves']),b.fen())
ext(32,'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 a4 c5','c4 dxc4 Nbd2 Nd5 Nxc4 Be7 Nd6+ Bxd6 exd6 O-O',{
 14:('c4 quiere abrir el centro mientras tu rey sigue en e8.','c4 wants to open the center while your king is still on e8.'),
 15:('…dxc4: comes y dejas d5 libre para tu caballo. Con …cxd4, él come en d5 y abre la columna e hacia tu rey.','…dxc4: you take and free d5 for your knight. After …cxd4 they take on d5 and open the e-file towards your king.'),
 17:('…Nd5: ningún peón puede echarlo de ahí, y deja e7 libre para tu alfil.','…Nd5: no pawn can kick it from there, and it leaves e7 free for your bishop.'),
 19:('…Be7 cuida d6, el hueco de siempre. Así su jaque en d6 solo cambia piezas.','…Be7 guards d6, the usual hole. So their check on d6 only trades pieces.'),
 21:('…Bxd6: cambias el caballo que entró. El peón que queda en d6 está lejos de los suyos.','…Bxd6: you trade the knight that came in. The pawn left on d6 is far from its friends.'),
 23:('Enrocas: tu rey ya no está en la columna e y …e6 deja de estar clavado.','You castle: your king is off the e-file and …e6 is no longer pinned.')})
ext(34,'e4 c6 d4 d5 e5 Bf5 c3 e6 Nf3 Nd7 Be2 Ne7','O-O c5 Be3 cxd4 cxd4 Nc6 Nc3 Be7 Rc1 O-O',{
 13:('…c5: tus dos caballos ya salieron. Ahora golpeas d4, el peón que sostiene a e5.','…c5: both your knights are out. Now you hit d4, the pawn that holds e5.'),
 15:('…cxd4: cambias ya, y d4 queda como blanco fijo.','…cxd4: you trade now, and d4 stays as a fixed target.'),
 17:('…Nc6 ataca d4 y deja e7 libre para tu alfil.','…Nc6 hits d4 and leaves e7 free for your bishop.'),
 19:('…Be7: la última pieza que te impedía enrocar.','…Be7: the last piece that kept you from castling.'),
 21:('Enrocas: él no amenaza nada y tu rey sale del centro.','You castle: they threaten nothing and your king leaves the center.')})
open(f,'w',encoding='utf8').write(s[:i]+json.dumps(R,ensure_ascii=False,separators=(',',':'))+s[i+end:])
