# Dec 7: the pyramid review questions, rewritten ("¿qué pasa si NUNCA rompes con e4?" read as if 'gano espacio' described e4)
import json, sys
def E(es, en): return {'es': es, 'en': en}
PYR_QZ = [
 [E('¿Cuándo juegas e4 en el Londres?', 'When do you play e4 in the London?'),
  [E('Con mis piezas fuera, si e4 no pierde material', 'With my pieces out, if e4 does not lose material'), E('En la jugada 3, siempre', 'On move 3, always'), E('Nunca: la pirámide no se mueve', 'Never: the pyramid stays')], 0,
  E('Primero desarrolla (mejor con el rey enrocado). Antes de e4, mira qué pasa si lo toman: si recuperas el peón o ganas algo, va.', 'Develop first (better with your king castled). Before e4, look at what happens if they take: if you win the pawn back or win something, go.')],
 [E('¿Para qué sirve e4 en el Londres?', 'What is e4 for in the London?'),
  [E('Abre el centro y da espacio a mis piezas', 'It opens the center and gives my pieces room'), E('Defiende a mi rey', 'It defends my king'), E('Sirve para cambiar las damas', 'It is for trading queens')], 0,
  E('Sin e4, tus piezas se quedan apretadas detrás de la pirámide (c3-d4-e3). e4 les abre el centro.', 'Without e4, your pieces stay cramped behind the pyramid (c3-d4-e3). e4 opens the center for them.')],
]
if __name__ == '__main__':
    p = sys.argv[1]; s = open(p).read(); i = s.index('SPLAN=') + 6; D = json.loads(s[i:].rstrip().rstrip(';'))
    for L in D:
        if L['id'] == 'pyr': L['qz'] = PYR_QZ
    open(p, 'w').write(s[:i] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n')
# theory/rule texts: counting attackers vs guards is a first look, not the rule — what decides is what happens if they take
FIX = [
 ('Cuándo NO: con el rey en el centro, o si e4 tiene más atacantes que defensores. Entonces prepara: enroca, Nd2, Bd3, Qe2.',
  'Cuándo NO: si al tomar en e4 pierdes material, o si abrir el centro deja a tu rey (aún en e1) bajo ataque. Entonces prepara: enroca, Nd2, Bd3, Qe2.'),
 ('When NOT: with your king in the center, or if e4 has more attackers than guards. Then prepare: castle, Nd2, Bd3, Qe2.',
  'When NOT: if you lose material when they take on e4, or if opening the center leaves your king (still on e1) under attack. Then prepare: castle, Nd2, Bd3, Qe2.'),
 ('Plan del Londres: con las piezas fuera, rompe con e4 (cuenta antes quién ataca y quién cuida e4).',
  'Plan del Londres: con las piezas fuera, rompe con e4. Antes, mira qué pasa si lo toman.'),
 ('London plan: with your pieces out, break with e4 (first count who attacks and who guards e4).',
  'London plan: with your pieces out, break with e4. First, look at what happens if they take it.'),
 ('Dos contra dos: va.', 'Dos contra dos: si lo toman, retomas sin perder nada.'),
 ('Two against two: go.', 'Two against two: if they take, you take back and lose nothing.'),
]
if __name__ == '__main__':
    s = open(sys.argv[1]).read()
    for a, b in FIX:
        assert a in s, a[:40]; s = s.replace(a, b)
    open(sys.argv[1], 'w').write(s)
