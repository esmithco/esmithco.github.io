"""Why is move A worse than the best move B?  Compares the engine lines of both moves.
Returns a short code + args; the app turns it into one sentence (ES/EN).
Rule: only say what the lines show; if nothing clear, code 'eval' (numbers + lines only)."""
import chess
V={chess.PAWN:1,chess.KNIGHT:3,chess.BISHOP:3,chess.ROOK:5,chess.QUEEN:9,chess.KING:0}
L={chess.PAWN:'p',chess.KNIGHT:'n',chess.BISHOP:'b',chess.ROOK:'r',chess.QUEEN:'q',chess.KING:'k'}

def mat(b,me):return sum(V[p.piece_type]*(1 if p.color==me else -1) for p in b.piece_map().values())

def play(fen,pv):
    b=chess.Board(fen);out=[b.copy()];mv=[]
    for s in pv:
        try:m=b.parse_san(s)
        except Exception:break
        mv.append(m);b.push(m);out.append(b.copy())
    return out,mv

def settle(boards,mvs,start=4):
    """index of the position to judge: the latest quiet point (no capture in progress) at or after ply `start`"""
    n=len(mvs)
    q=[k for k in range(n+1) if (k<n and not boards[k].is_capture(mvs[k])) or (k==n and (k==0 or not boards[k-1].is_capture(mvs[k-1])))]
    q=[k for k in q if k<=8] or q[:1]
    late=[k for k in q if k>=min(start,n)]
    return (late[-1] if late else (q[-1] if q else n))

def early(boards,mvs,start=4):
    """first quiet point at or after ply `start` (for position features)"""
    n=len(mvs)
    for k in range(min(start,n),n+1):
        if (k<n and not boards[k].is_capture(mvs[k])) or (k==n and (k==0 or not boards[k-1].is_capture(mvs[k-1]))):return k
    return n

def defenders(b,sq,col):return [s for s in b.attackers(col,sq)]

def name(p):return L[p.piece_type]

def loss_reason(fen,boards,mvs,me):
    b0=boards[0];A=mvs[0]
    for j in range(1,min(len(mvs),9),2):
        bb=boards[j];m=mvs[j]
        if not bb.is_capture(m):continue
        cap=bb.piece_at(m.to_square)
        if cap is None and bb.is_en_passant(m):cap=chess.Piece(chess.PAWN,me)
        if cap is None or cap.color!=me:continue
        sq=m.to_square;rep=boards[j].san(m)
        m0=mat(boards[0],me);bj=lambda k:mat(boards[min(k,len(boards)-1)],me)-m0
        def run(k):   # end index of the exchange on one square that starts with move k
            q=mvs[k].to_square;k+=1
            while k<len(mvs) and boards[k].is_capture(mvs[k]) and mvs[k].to_square==q:k+=1
            return k
        k=run(j)
        while k<len(mvs) and k%2==0 and boards[k].is_capture(mvs[k]):k=run(k)   # my own captures right after: count them
        after=bj(k)
        if not(after<0 and after<bj(j)):continue   # taken back / a trade: not where the material goes
        if run(j)-j>=3:return ['count',' '.join(boards[k].san(mvs[k]) for k in range(1,j)),chess.square_name(sq),after]
        if j==1:
            b1=boards[1]
            if sq==A.to_square:return ['moved',name(cap),chess.square_name(sq),rep]
            if not b0.is_capture(A) and sq in b0.attacks(A.from_square) and b0.piece_at(sq) and b0.piece_at(sq).color==me:
                return ['defender',name(cap),chess.square_name(sq),chess.square_name(A.from_square),rep]
            if b0.piece_at(sq) and b0.piece_at(sq).color==me and b0.is_attacked_by(not me,sq):
                return ['ignored',name(cap),chess.square_name(sq),rep]
            if not b1.attackers(me,sq):return ['hang',name(cap),chess.square_name(sq),rep]
            return ['take',name(cap),chess.square_name(sq),rep]
        # an earlier move of theirs set it up
        if j>3:return ['lose',after,rep]
        seq=' '.join(boards[k].san(mvs[k]) for k in range(1,j))
        bc=boards[j+1] if j+1<len(boards) else None
        if bc is not None:
            tg=[s2 for s2 in bc.attacks(sq) if bc.piece_at(s2) and bc.piece_at(s2).color==me and (V[bc.piece_at(s2).piece_type]>=3 or bc.piece_at(s2).piece_type==chess.KING)]
            if len(tg)>=2 or (bc.is_check() and tg):
                ot=[s2 for s2 in tg if bc.piece_at(s2).piece_type!=chess.KING]
                if ot:return ['forkc',seq,rep,name(bc.piece_at(ot[0])),chess.square_name(ot[0])]
        r1=mvs[1];b2=boards[2];r1s=boards[1].san(r1)
        tgt=[s for s in b2.attacks(r1.to_square) if b2.piece_at(s) and b2.piece_at(s).color==me and (V[b2.piece_at(s).piece_type]>=3 or b2.piece_at(s).piece_type==chess.KING)]
        if len(tgt)>=2:
            ps=sorted(tgt,key=lambda s:-(100 if b2.piece_at(s).piece_type==chess.KING else V[b2.piece_at(s).piece_type]))
            return ['fork',r1s,name(b2.piece_at(ps[0])),name(b2.piece_at(ps[1])),rep]
        for s,p in b2.piece_map().items():
            if p.color==me and p.piece_type!=chess.KING and b2.is_pinned(me,s) and s==sq:
                return ['pin',r1s,name(p),chess.square_name(s),rep]
        if not boards[j].attackers(me,sq):return ['nodef',seq,name(cap),chess.square_name(sq),rep]
        return ['setup',seq,name(cap),chess.square_name(sq),rep]
    return None

def first_gain(boards,mvs,me):
    """largest of their pieces taken in the line (for 'the best won X')"""
    best=None
    for j in range(0,min(len(mvs),9),2):
        bb=boards[j];m=mvs[j]
        if bb.is_capture(m):
            p=bb.piece_at(m.to_square)
            if p and (best is None or V[p.piece_type]>V[best.piece_type]):best=p
    return best

# ---------- position features, from MY side ----------
def king_shield(b,me):
    k=b.king(me)
    if k is None:return 0
    f,r=chess.square_file(k),chess.square_rank(k);d=1 if me==chess.WHITE else -1;n=0
    for ff in (f-1,f,f+1):
        if 0<=ff<8:
            for rr in (r+d,r+2*d):
                if 0<=rr<8:
                    p=b.piece_at(chess.square(ff,rr))
                    if p and p.color==me and p.piece_type==chess.PAWN:n+=1;break
    return n

def open_files_at_king(b,me):
    k=b.king(me)
    if k is None:return []
    f=chess.square_file(k);out=[]
    for ff in (f-1,f,f+1):
        if not 0<=ff<8:continue
        mine=any(b.piece_at(chess.square(ff,r)) and b.piece_at(chess.square(ff,r)).color==me and b.piece_at(chess.square(ff,r)).piece_type==chess.PAWN for r in range(8))
        heavy=any(b.piece_at(chess.square(ff,r)) and b.piece_at(chess.square(ff,r)).color!=me and b.piece_at(chess.square(ff,r)).piece_type in (chess.ROOK,chess.QUEEN) for r in range(8))
        if not mine and heavy:out.append(ff)
    return out

def passed(b,col):
    out=[];d=1 if col==chess.WHITE else -1
    for s in b.pieces(chess.PAWN,col):
        f,r=chess.square_file(s),chess.square_rank(s);ok=True
        for ff in (f-1,f,f+1):
            if not 0<=ff<8:continue
            rr=r+d
            while 0<=rr<8:
                p=b.piece_at(chess.square(ff,rr))
                if p and p.piece_type==chess.PAWN and p.color!=col:ok=False;break
                rr+=d
            if not ok:break
        if ok:out.append(s)
    return out

def doubled_isolated(b,col):
    files=[chess.square_file(s) for s in b.pieces(chess.PAWN,col)]
    dbl=sorted({f for f in files if files.count(f)>1})
    iso=sorted({f for f in files if (f-1 not in files) and (f+1 not in files)})
    return dbl,iso

def outposts(b,me):
    """their minor pieces on my half, guarded by their pawn, never attackable by my pawns"""
    them=not me;out=[]
    for s,p in b.piece_map().items():
        if p.color!=them or p.piece_type not in (chess.KNIGHT,chess.BISHOP):continue
        r=chess.square_rank(s);f=chess.square_file(s)
        mine_half=(r<=3) if me==chess.WHITE else (r>=4)
        if not mine_half:continue
        if not any(b.piece_at(a) and b.piece_at(a).piece_type==chess.PAWN for a in b.attackers(them,s)):continue
        d=1 if me==chess.WHITE else -1;can=False
        for ff in (f-1,f+1):
            if not 0<=ff<8:continue
            for rr in range(8):
                q=b.piece_at(chess.square(ff,rr))
                if q and q.color==me and q.piece_type==chess.PAWN and ((rr<r) if me==chess.WHITE else (rr>r)):can=True
        if not can:out.append((s,p))
    return out

def blocked_free(b0,BA,MA,BB,MB,me):
    """their pawns my piece blocks in the start position that advance in line A (first 7 plies) but not in line B"""
    them=not me;d=1 if them==chess.WHITE else -1;out=[]
    for s in b0.pieces(chess.PAWN,them):
        f,r=chess.square_file(s),chess.square_rank(s)
        if not 0<=r+d<8:continue
        blk=b0.piece_at(chess.square(f,r+d))
        if not blk or blk.color!=me or blk.piece_type==chess.PAWN:continue
        adv=lambda B,M:any(k%2==1 and M[k].from_square==s and chess.square_file(M[k].to_square)==f and B[k].piece_at(s) and B[k].piece_at(s).piece_type==chess.PAWN for k in range(min(len(M),8)))
        if adv(BA,MA) and not adv(BB,MB):out.append((s,blk))
    return out

def mobility(b,col):
    c=b.copy();c.turn=col
    try:return c.legal_moves.count()
    except Exception:return 0

def reason(fen,best,cpb,pvb,alt,cpa,pva):
    b0=chess.Board(fen);me=b0.turn;drop=cpb-cpa
    if cpa<=-9000:return ['mate',pva[1] if len(pva)>1 else '']
    if cpb>=9000 and cpa<9000:return ['missmate',best]
    if drop<50:return ['ok']
    BA,MA=play(fen,pva);BB,MB=play(fen,pvb)
    ka=settle(BA,MA,6);kb=settle(BB,MB,6)
    m0=mat(b0,me);la=mat(BA[ka],me)-m0;lb=mat(BB[kb],me)-m0
    if la<=-1 and lb-la>=1:
        r=loss_reason(fen,BA,MA,me)
        if r:return r
        return ['lose',la]
    fa0=BA[early(BA,MA,4)];fb0=BB[early(BB,MB,4)]
    noc=b0.has_castling_rights(not me) and fa0.has_castling_rights(not me) and not fb0.has_castling_rights(not me) and fb0.king(not me) in (chess.E1,chess.E8,chess.D1,chess.D8,chess.F1,chess.F8,chess.E2,chess.E7,chess.D2,chess.D7,chess.F2,chess.F7)
    if lb-la>=2 or (lb-la>=1 and not noc):return ['winmiss',best,lb-la]
    if drop<70:return ['eval']
    if noc:return ['nocastle',best]
    if drop>=300:return ['deep']
    r1=MA[1] if len(MA)>1 else None
    if r1 and BA[1].piece_at(r1.from_square) and BA[1].piece_at(r1.from_square).piece_type==chess.PAWN and not BA[1].is_capture(r1):
        hit=[x for x in BA[2].attacks(r1.to_square) if BA[2].piece_at(x) and BA[2].piece_at(x).color==me and BA[2].piece_at(x).piece_type==chess.PAWN]
        if hit and not any(m.from_square==r1.from_square and m.to_square==r1.to_square for m in MB[:5]):return ['break',BA[1].san(r1)]
    fa=BA[early(BA,MA,4)];fb=BB[early(BB,MB,4)]
    # king
    if b0.has_castling_rights(me) and not fa.has_castling_rights(me) and fa.king(me) in (chess.E1,chess.E8,chess.D1,chess.D8,chess.F1,chess.F8,chess.E2,chess.E7) and (fb.has_castling_rights(me) or fb.king(me) in (chess.G1,chess.G8,chess.C1,chess.C8,chess.B1,chess.B8,chess.H1,chess.H8)):
        return ['castle']
    ofa=open_files_at_king(fa,me);ofb=open_files_at_king(fb,me)
    nf=[f for f in ofa if f not in ofb]
    if nf:return ['file','abcdefgh'[nf[0]]]
    if fa.king(me)==fb.king(me) and king_shield(fb,me)-king_shield(fa,me)>=2:return ['shield']
    bf=blocked_free(b0,BA,MA,BB,MB,me)
    if bf:s,blk=bf[0];return ['unblock',chess.square_name(s),name(blk)]
    pa=passed(fa,not me);pb=passed(fb,not me)
    np_=[s for s in pa if s not in pb]
    if np_ and len(pa)>len(pb):return ['passed',chess.square_name(np_[0])]
    oa=outposts(fa,me);ob=[s for s,_ in outposts(fb,me)]
    no=[(s,p) for s,p in oa if s not in ob]
    if no:return ['outpost',name(no[0][1]),chess.square_name(no[0][0])]
    da,ia=doubled_isolated(fa,me);db,ib=doubled_isolated(fb,me)
    nd=[f for f in da if f not in db]
    if nd:return ['doubled','abcdefgh'[nd[0]]]
    ni=[f for f in ia if f not in ib]
    if ni:return ['isolated','abcdefgh'[ni[0]]]
    if len(fa.pieces(chess.BISHOP,me))<2<=len(fb.pieces(chess.BISHOP,me)) and len(fa.pieces(chess.BISHOP,not me))>=2:return ['bpair']
    ma,mb=mobility(fa,not me),mobility(fb,not me)
    if ma-mb>=8:return ['mob',ma,mb]
    na,nb=mobility(fa,me),mobility(fb,me)
    if nb-na>=8:return ['mymob',na,nb]
    return ['eval']
