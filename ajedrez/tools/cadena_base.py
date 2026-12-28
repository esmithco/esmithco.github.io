"""Dec 28 (his screenshot of the chain lesson: "this would be the base of the chain"): with a pawn on c3 the chain is b2-c3-d4-e5 and its base
is b2, not d4; and after …cxd4 cxd4 e5 does NOT lose its support, as the lesson said. Rewrites the lesson and the wrong 'base' texts.
Run from ajedrez/:  python3 tools/cadena_base.py   (texts only: no move changes)"""
import json,re
def sub(f,L):
    s=open(f).read()
    for o,n in L:
        assert o in s,(f,o);s=s.replace(o,n)
    open(f,'w').write(s)
s=open('estructuras.js').read();i=s.index('{"id":"chain"');L,e=json.JSONDecoder().raw_decode(s[i:])
R='r2qkb1r/pp1nnppp/4p3/3pPb2/3P4/4BN2/PP2BPPP/RN1Q1RK1 b kq - 0 9'          # after …c5 Be3 cxd4 cxd4
K='r2q1rk1/pp1nbppp/2n1p3/3pPb2/3P1P2/2N1B3/PP2B1PP/R2QNRK1 b - - 0 12'       # castled: …f6 is the engine's first move (depth ~24)
L['t']={'es':'Cadena de peones: golpea su apoyo','en':'Pawn chain: hit its support'}
L['steps']=[
 ['Su cadena: b2, c3, d4 y e5. Cada peón cuida al de adelante.','Their chain: b2, c3, d4 and e5. Each pawn guards the next one.','','b2 r,c3 r,d4 r,e5 r'],
 ['La base es b2, pero está lejos. Golpea d4, el peón que sostiene e5: …c5.','The base is b2, but it is far away. Hit d4, the pawn that holds e5: …c5.','c6 c5 g','d4 r'],
 ['Cambias en d4 y el peón de c3 desaparece. Ahora la base es d4: ningún peón la cuida.','You trade on d4 and the c3 pawn is gone. Now the base is d4: no pawn guards it.','','d4 r'],
 ['Entonces atácala con piezas: …Nc6 ahora y …Qb6 después. Si d4 cae, e5 pierde su apoyo.','So attack it with pieces: …Nc6 now and …Qb6 later. If d4 falls, e5 loses its support.','','d4 r,e5 r',R],
 ['La otra ruptura es …f6, contra la punta, e5. Mejor con tu rey enrocado, como aquí.','The other break is …f6, against the head, e5. Better with your king castled, as here.','','e5 r',K],
 ['Regla: rompe con un peón contra el que sostiene la punta. Si no rompes, te ahogan.','Rule: break with a pawn against the one that holds the head. If you never break, you get squeezed.','c6 c5 g','d4 r']]
L['rule']={'es':'Contra una cadena de peones: rompe con …c5 (contra d4, que sostiene e5) o …f6 (contra la punta, e5). Sin ruptura te quedas sin espacio.','en':'Against a pawn chain: break with …c5 (against d4, which holds e5) or …f6 (against the head, e5). Without a break you run out of space.'}
L['qz'][0][1][0]={'es':'En el peón que sostiene la punta (…c5 contra d4)','en':'At the pawn that holds the head (…c5 against d4)'}
L['qz'][0][3]={'es':'d4 sostiene e5: si d4 cae, e5 queda débil.','en':'d4 holds e5: if d4 falls, e5 is weak.'}
L['dsteps']={'es':'1 · Saca piezas   2 · Rompe: …c5 (contra d4) o …f6 (contra e5)   3 · Ataca lo que queda débil','en':'1 · Develop   2 · Break: …c5 (against d4) or …f6 (against e5)   3 · Hit what is left weak'}
open('estructuras.js','w').write(s[:i]+json.dumps(L,ensure_ascii=False,separators=(',',':'))+s[i+e:])
sub('jugado.js',[('"chain":{"1":"c5","2":"c5 Be3 cxd4 cxd4","3":"f6"}','"chain":{"1":"c5","2":"c5 Be3 cxd4 cxd4","3":"Nc6","4":"f6"}')])
sub('tools/jugado.py',[("'chain':{1:'c5',2:'c5 Be3 cxd4 cxd4',3:'f6'}","'chain':{1:'c5',2:'c5 Be3 cxd4 cxd4',3:'Nc6',4:'f6'}")])
# his own pyramid (d4-e3-c3): d4 is its top, not its base; …c4 is the head of Black's d5-c4 chain
sub('repertorio.js',[('la base de su pirámide','la punta de su pirámide'),('the base of their pyramid','the top of their pyramid'),('b3: ataca la cadena por la base.','b3: golpea la punta de su cadena, c4.'),('b3: hit the chain at its base.','b3: hit the head of their chain, c4.')])
sub('planes_aperturas.js',[('…c5 contra la base de su cadena','…c5 contra d4, que sostiene e5'),('Su punto débil: d4, la base de la cadena.','Su punto débil: d4, el peón que sostiene e5.'),('…c5 against the base of their chain','…c5 against d4, which holds e5'),('Their weak point: d4, the base of the chain.','Their weak point: d4, the pawn that holds e5.')])
sub('planes_vis.js',[('Su pirámide: c3–d4–e3. La base es d4.','Su pirámide: c3–d4–e3. La punta es d4.'),('Their pyramid: c3–d4–e3. The base is d4.','Their pyramid: c3–d4–e3. The top is d4.'),('…c5 contra d4, la base de su cadena.','…c5 contra d4, su peón del centro.'),('…c5 against d4, the base of their chain.','…c5 against d4, their centre pawn.')])
sub('preguntas_aperturas.js',[('…c5, contra d4, la base de su cadena','…c5, contra d4, su peón del centro'),('…c5, against d4, the base of their chain','…c5, against d4, their centre pawn')])
sub('app.js',[("id==='castle'?'p8_':'p5_')+id","id==='castle'?'p8_':id==='chain'?'p6_':'p5_')+id"),('var APP_VER=502;','var APP_VER=503;')])
sub('sw.js',[('taller-v502','taller-v503')])
