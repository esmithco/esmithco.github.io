import json, chess, sys
V={chess.PAWN:1,chess.KNIGHT:3,chess.BISHOP:3,chess.ROOK:5,chess.QUEEN:9,chess.KING:100}
def forks(b, X):
  res={}
  for m in b.legal_moves:
    p=b.piece_at(m.from_square)
    if not p or p.piece_type!=chess.PAWN or m.promotion: continue
    b.push(m)
    t=[s for s in b.attacks(m.to_square) if b.piece_at(s) and b.piece_at(s).color==X and V[b.piece_at(s).piece_type]>=3]
    b.pop()
    if len(t)>=2: res[b.san(m)]=[chess.square_name(s) for s in t]
  return res
def scan(games, getme, minply=8):
  out=[]
  for gi,(sans,meta) in enumerate(games):
    b=chess.Board();me=getme(meta);pf=None
    for ply,san in enumerate(sans):
      try: m=b.parse_san(san)
      except Exception: break
      X=b.turn
      if ply>=minply and not b.is_check():
        nb=b.copy();nb.push(chess.Move.null()) if not nb.is_check() else None
        before=forks(nb,X) if nb.turn!=X else {}
        prev=b.fen();b.push(m)
        fs=forks(b,X);new={k:v for k,v in fs.items() if k not in before or chess.square_name(m.to_square) in v}
        if new:
          out.append({'gi':gi,'ply':ply,'fen':prev,'prev':pf,'move':san,'mine':X==me if me is not None else False,'meta':meta,'forks':[[k,v] for k,v in new.items()]})
        b.pop()
      pf=b.fen();b.push(m)
  return out
if __name__=='__main__':
  G=json.load(open('../scan/rg.json'))
  out=scan([(g['sans'],{'url':g['url'],'end':g['end'],'me':g['me']}) for g in G], lambda m: chess.WHITE if m['me']=='w' else chess.BLACK)
  print(len(out),sum(o['mine'] for o in out));json.dump(out,open('cand2.json','w'))
