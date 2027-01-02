/* Mi entrenador (was 'Taller de Aperturas') — all app logic. Static, no build: chess.js (0.10.3 API) + Stockfish in a Web Worker. */
(function(){
'use strict';
var KEY='taller-aperturas.v2', LKEY='taller-aperturas.lang';
var DAYS=[0,1,3,7,16,35,80];
var LOSS={checkmated:1,resigned:1,timeout:1,abandoned:1,lose:1};
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function now(){return Date.now()}
function fmt(s,a){return String(s).replace(/\{(\d)\}/g,function(_,i){return a[i]==null?'':a[i]})}

/* ---------- language ---------- */
var LANG='es';try{LANG=localStorage.getItem(LKEY)||'es'}catch(e){}
function t(k){var v=TXT[LANG][k];if(v==null)v=TXT.es[k];var o=fmt(v,[].slice.call(arguments,1));return LANG==='en'||typeof o!=='string'?o:o.replace(/(^|[\s(>¿¡«])([Dd])e el (?=\S)/g,'$1$2el ').replace(/(^|[\s(>¿¡«])([Aa]) el (?=\S)/g,'$1$2l ')}   /* Dec 1: 'a cambio de el alfil' → 'del alfil' */
function tt(o){return o?(o[LANG]||o.es):''}
function pcName(p){return TXT[LANG].pc[p]}
function applyStatic(){
  document.documentElement.lang=LANG;
  document.querySelectorAll('[data-t]').forEach(function(el){el.innerHTML=t(el.getAttribute('data-t'))});
  document.querySelectorAll('[data-ph]').forEach(function(el){el.placeholder=t(el.getAttribute('data-ph'))});
  $('bLang').textContent=t('langBtn');$('bLang').title=t('langName');
}
$('bLang').onclick=function(){LANG=LANG==='es'?'en':'es';try{localStorage.setItem(LKEY,LANG)}catch(e){}applyStatic();rerender()};

/* ---------- state ---------- */
function blank(){return {days:{},pend:{},rating:null,v:3,user:'Esmithco',games:{},cards:{},gambits:{},rep:{},ideas:{},puz:{},tech:{},drill:{},quiz:{},plan:{},seenLesson:{},log:[],daily:null,streak:{n:0,last:''},base:0,lastSync:0}}
var S=blank(),DATA={stats:{}};
function upgrade(){
  var noDays=!S.days;var b=blank();Object.keys(b).forEach(function(k){if(S[k]==null)S[k]=b[k]});
  Object.keys(S.cards).forEach(function(k){var c=S.cards[k];if(!c.kind)c.kind='mine';if(c.last==null&&(c.box||0)>=2)c.last=1});S.v=3;
  if(S.daily)S.daily.date=padKey(S.daily.date);
  if(noDays){S.days={};
    /* rebuild finished days: from the old streak record and from days with a real session in the log */
    var st=S.streak||{};if(st.last&&st.n){var p=padKey(st.last).split('-'),d=new Date(+p[0],+p[1]-1,+p[2]);for(var i=0;i<st.n;i++){S.days[dkey(d)]=1;d.setDate(d.getDate()-1)}}
    var per={};(S.log||[]).forEach(function(e){if(e[1]==='theory')return;var k=dkey(new Date(e[0]));per[k]=(per[k]||0)+1});
    Object.keys(per).forEach(function(k){if(per[k]>=6)S.days[k]=1});
    if(S.daily&&S.daily.done&&S.daily.date)S.days[S.daily.date]=1;
  }
  Object.keys(S.drill||{}).forEach(function(k){var d=S.drill[k];if(d&&d.tot==null)d.tot=d.best||0});
  syncStreak();
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}if(typeof cloudSoon==='function')cloudSoon()}
/* what counts as a mistake (his view, before -> after his move): not "a better move existed", but a move that leaves him clearly worse
   (≤ −1.5) or throws away a clear advantage (from ≥ +2 to ≤ 0), with a drop of ≥ 15 win-probability points. Same rule offline (tools/build.py). */
function isMistake(s0,s1){if(s0<-500)return false;var d=wp(s0)-wp(s1);return d>=15&&(s1<=-150||(s0>=200&&s1<=0))}
function isPunish(s0,s1){if(s0>400)return false;var g=wp(s1)-wp(s0);return g>=15&&(s1>=150||(s0<=-200&&s1>=0))}
function applyRule(){ /* one-time: drop old app-analysed cards that are only small slips, recount errors of app games */
  if(S.rule>=3)return;var per={};
  Object.keys(S.cards).forEach(function(k){var c=S.cards[k];if(c.src!=='app')return;
    if(c.kind==='mine'?!isMistake(c.s0,c.s1):!isPunish(c.s0,c.s1)){delete S.cards[k];return}
    if(c.kind==='mine'&&visOf(c)!=='deep')(c.games||[]).forEach(function(g){per[g]=(per[g]||0)+1})});
  Object.keys(S.games).forEach(function(k){var g=S.games[k];if(g.src==='app'&&g.op)g.errors=per[k]||0});
  S.rule=3;
}
function mergeBase(D){
  var nc={};
  Object.keys(D.cards||{}).forEach(function(k){var c=D.cards[k],o=S.cards[k];if(o){c.box=o.box||0;c.due=o.due||0;c.reps=o.reps||0;c.lapses=o.lapses||0;c.last=o.last!=null?o.last:((o.box||0)>=2?1:0)}nc[k]=c});
  Object.keys(S.cards).forEach(function(k){var o=S.cards[k];if(!nc[k]&&o.src==='app')nc[k]=o});
  S.cards=nc;
  Object.keys(D.games||{}).forEach(function(k){var g=S.games[k],d=D.games[k];if(!g)S.games[k]=d;else{g.op=1;g.tr=1;g.errors=d.errors;if(d.rt){g.rt=d.rt;g.tc=d.tc}}});
  if(D.gambits)S.gambits=D.gambits;S.base=D.base||0;
}
function connectFromLink(){var h=location.hash;if(h.indexOf('#connect=')!==0)return;var tok=decodeURIComponent(h.slice(9));
  try{history.replaceState(null,'',location.pathname+'#home')}catch(e){location.hash='home'}
  if(tok&&tok!==CL.token)setTimeout(function(){cloudConnect(tok)},300)}
/* Dec 17: the loading screen stays until the home has its final numbers (local data + the cloud copy, at most ~2.5 s after the data) */
var SPLASH_T=setTimeout(splashOff,7000);
function splashOff(){clearTimeout(SPLASH_T);var el=document.getElementById('splash');if(!el||el.classList.contains('off'))return;el.classList.add('off');setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el)},300)}
function boot(){connectFromLink();
  var raw=null;try{raw=localStorage.getItem(KEY)}catch(e){}
  if(raw){try{S=JSON.parse(raw)}catch(e){S=blank()}}
  upgrade();applyRule();
  /* Dec 2 ("today's practice says 2 of 7 but I didn't really do either — fix it; not '0 of 7', just start"): Terminar used to count; today's
     practice goes back to its start and today leaves the streak until it is really done. Once per device, only on that day. */
  try{if(today()==='2026-12-02'&&!localStorage.getItem('taller-aperturas.fix1202')&&S.daily&&padKey(S.daily.date)==='2026-12-02'&&!S.daily.rs){
    S.daily.idx=0;S.daily.ok=0;S.daily.done=false;S.daily.n=1;S.daily.rs=1;if(S.days)delete S.days['2026-12-02'];try{syncStreak()}catch(e){}}
    if(today()==='2026-12-02')localStorage.setItem('taller-aperturas.fix1202','1')}catch(e){}try{seedCdone();markAllDone();seedPos();seedBseen();save()}catch(e){}
  /* Dec 1: rounds of 5-7 positions could never level up (the rule wanted 8+); his last such round, if it met the rule, counts once now */
  try{if(!S.lvlFix5){Object.keys(S.drill||{}).forEach(function(k){if(!/^(safe|free)/.test(k))return;var st=S.drill[k],h=st&&st.h,l=h&&h[h.length-1];
    if(l&&l[2]>=5&&l[2]<8&&l[1]/l[2]>=.9&&l[3]<=SAFE_SEC[l[4]]*.6&&st.lvl===l[4]&&st.lvl<SAFE_SEC.length-1)st.lvl++});S.lvlFix5=1;save()}}catch(e){}
  fetch('datos.json?v=14',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(D){
    DATA.stats=D.stats||{};
    if(!S.base||S.base<(D.base||0)){mergeBase(D);save()}
  }).catch(function(){}).then(function(){route();clStatus();var cp=null;try{cp=cloudPull()}catch(e){}
    Promise.race([cp||Promise.resolve(),new Promise(function(ok){setTimeout(ok,2500)})]).then(function(){try{if(!$('s-home').hidden)renderHome()}catch(e){}splashOff()});
    setTimeout(function(){if(now()-(S.syncAt||0)>6e4)syncGames();else{trackNew(analyzePending);eloTick()}},2500);
    document.addEventListener('visibilitychange',function(){if(!document.hidden&&now()-(S.syncAt||0)>6e4)setTimeout(syncGames,1500)})});
}

/* ---------- chess helpers ---------- */
var VAL={p:1,n:3,b:3,r:5,q:9,k:0};
function fenOf(line){var c=new Chess();for(var i=0;i<line.length;i++)c.move(line[i],{sloppy:true});return c.fen()}
function posKey(fen){return fen.split(' ').slice(0,4).join(' ')}
function bal(c,col){var s=0;c.board().forEach(function(r){r.forEach(function(p){if(p)s+=(p.color===col?1:-1)*VAL[p.type]})});return s}
function wp(cp){cp=Math.max(-1000,Math.min(1000,cp));return 50+50*(2/(1+Math.exp(-0.00368208*cp))-1)}
function evalTxt(cpW){if(Math.abs(cpW)>=9000){var n=10000-Math.abs(cpW);return (cpW>0?'+M':'−M')+Math.max(1,n)}var v=Math.round(cpW/10)/10;return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1)}
function toW(s,side){return side==='w'?s:-s}
function mateN(s){return Math.max(1,10000-Math.abs(s))}
function pvText(fen,pv,n){var c=new Chess(fen),num=+fen.split(' ')[5],o='';n=Math.min(n||6,pv.length);
  for(var i=0;i<n;i++){var w=c.turn()==='w';if(w)o+=num+'.';else if(i===0)o+=num+'… ';var m=c.move(pv[i],{sloppy:true});if(!m)break;o+=m.san+' ';if(!w)num++}return '<span class="mono">'+esc(o.trim())+'</span>'}
function uciToSan(fen,u){if(!u)return null;var c=new Chess(fen);var m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});return m?m.san:null}
function uciPv(fen,list){var c=new Chess(fen),o=[];for(var i=0;i<list.length&&i<8;i++){var u=list[i];var m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});if(!m)break;o.push(m.san)}return o}
function flipTurn(fen,col){var p=fen.split(' ');p[1]=col;p[3]='-';return p.join(' ')}
/* material for `col` after playing the engine line from `fen` until the captures stop (4 plies, then while the last move was a capture, max 8) */
function settleBal(fen,pv,col){var c=new Chess(fen),i=0,last=null;pv=pv||[];
  while(i<pv.length&&i<8&&(i<4||(last&&last.captured))){var m=c.move(pv[i],{sloppy:true});if(!m)break;last=m;i++}return bal(c,col)}
/* Dec 6 (his screenshot: "after Re6 you lose a rook: Rxe6+" — but Kxe6 takes back; it was a rook trade into a lost pawn ending): the
   phone engine's line sometimes stops right after a capture; finish the obvious recaptures (cheapest piece first, up to 4 plies) */
function padPv(fen,pv){pv=(pv||[]).slice();var c=new Chess(fen),last=null;
  for(var i=0;i<pv.length;i++){var m=c.move(pv[i],{sloppy:true});if(!m){pv=pv.slice(0,i);break}last=m}
  for(var k=0;k<4&&last&&last.captured;k++){var to=last.to,best=null;c.moves({verbose:true}).forEach(function(m){if(m.to===to&&m.captured&&(!best||VAL[m.piece]<VAL[best.piece]))best=m});if(!best||seeJ(c,to)<=0)break;   /* Dec 25: a queen never 'recaptures' a guarded bishop (it said "you win a piece" 5 points down) */
    last=c.move(best);pv.push(last.san)}
  return pv}
/* Dec 7 ("my pawn goes first in the race, so I don't get it"): in a pawn ending, say which passed pawns queen and which get caught — the rule of the square.
   A king catches a passed pawn when its distance to the queening square, minus one if the king's side is to move, is not more than the pawn's moves to queen. */
function pawnRace(c,me){var B0=c.board(),P=[],K={};for(var r=0;r<8;r++)for(var f=0;f<8;f++){var p=B0[r][f];if(!p)continue;var sq={f:f,r:8-r,c:p.color};if(p.type==='k')K[p.color]=sq;else if(p.type==='p')P.push(sq)}
  if(!K.w||!K.b)return '';var out=[],stm=c.turn(),nm=function(x){return 'abcdefgh'[x.f]+x.r};
  P.forEach(function(x){var up=x.c==='w',passed=!P.some(function(y){return y.c!==x.c&&Math.abs(y.f-x.f)<=1&&(up?y.r>x.r:y.r<x.r)});if(!passed)return;
    var n=up?8-x.r:x.r-1;if(n>=6)n=5;var qr=up?8:1,k=K[up?'b':'w'],d=Math.max(Math.abs(k.f-x.f),Math.abs(k.r-qr))-((up?'b':'w')===stm?1:0),caught=d<=n,mine=x.c===me;
    if(mine&&caught)out.push(t('prMineCaught',nm(x)));else if(!mine&&!caught)out.push(t('prTheirFree',nm(x)));else if(mine&&!caught)out.push(t('prMineFree',nm(x)))});
  return out.length?' '+out.slice(0,3).join(' '):''}
function onlyPawns(c){var n=0;c.board().forEach(function(r){r.forEach(function(p){if(p&&p.type!=='p'&&p.type!=='k')n++})});return n===0}
var ALMS=1500,ALPRE=3000;   /* the alarm: 3 s on the position he is thinking about (runs while he thinks), 1.5 s after his move, 3 s to confirm (it was 0.7 s; at 1.5 s the phone engine still flagged an equal move, Bf2) */
function pcsBal(c,col){var s=0;c.board().forEach(function(r){r.forEach(function(p){if(p&&p.type!=='p')s+=(p.color===col?1:-1)*VAL[p.type]})});return s}
function settlePcs(fen,pv,col){var c=new Chess(fen),i=0,last=null;pv=pv||[];
  while(i<pv.length&&i<8&&(i<4||(last&&last.captured))){var m=c.move(pv[i],{sloppy:true});if(!m)break;last=m;i++}return pcsBal(c,col)}
/* the same, but only finishing a trade in progress (captures only): for counting the material at the end of a game */
function capBal(fen,pv,col){var c=new Chess(fen);pv=pv||[];for(var i=0;i<pv.length&&i<6;i++){var m=c.move(pv[i],{sloppy:true});if(!m)break;if(!m.captured){c.undo();break}}return bal(c,col)}
function matTxt(d){d=Math.abs(d);return d>=8?t('mat9'):d>=5?t('mat5'):d>=3?t('mat3'):d===2?t('mat2'):t('mat1')}
/* Dec 31: what is really gone n plies later: a trade in progress is finished first, and what his own move took counts (O-O "loses a piece" was one pawn) */
function outNet(fen0,fen1,pv,col,n){pv=padPv(fen1,pv);var c=new Chess(fen1),i=0,m=null;for(;i<pv.length&&(i<n||(m&&m.captured&&i<10));i++){m=c.move(pv[i],{sloppy:true});if(!m)break}return {delta:bal(c,col)-bal(new Chess(fen0),col),n:i,pv:pv}}
function outcome(fen,pv,col,n){var c=new Chess(fen),b0=bal(c,col);for(var i=0;i<Math.min(n||6,pv.length);i++){if(!c.move(pv[i],{sloppy:true}))break}return {delta:bal(c,col)-b0,mate:c.in_checkmate()}}

/* ---------- engine ---------- */
var Engine=(function(){
  var w=null,ready=null,listeners=[],busy=Promise.resolve(),curStale=null;
  function attach(worker){return new Promise(function(res,rej){var tm=setTimeout(function(){rej(new Error('timeout'))},20000);
    worker.onmessage=function(e){var l=String(e.data);if(l==='uciok'){clearTimeout(tm);res(worker)}listeners.slice().forEach(function(f){f(l)})};
    worker.onerror=function(){clearTimeout(tm);rej(new Error('worker'))};worker.postMessage('uci')})}
  function make(){var tries=[function(){return new Worker('stockfish.asm.js')},
      function(){return new Worker(URL.createObjectURL(new Blob(['importScripts("https://cdn.jsdelivr.net/npm/stockfish@10.0.2/src/stockfish.asm.js")'],{type:'text/javascript'})))}];
    var i=0;function next(){if(i>=tries.length)return Promise.reject(new Error('no engine'));var wk;try{wk=tries[i++]()}catch(e){return next()}
      return attach(wk).catch(function(){try{wk.terminate()}catch(e){}return next()})}return next()}
  function init(){if(!ready){ready=make().then(function(wk){w=wk;w.postMessage('setoption name Hash value 32');return true}).catch(function(){ready=null;return false})}return ready}
  /* Dec 11 (his screenshot: free analysis 94 moves back, the bar frozen on −58.7 — "the engine is very slow, it almost does not load"):
     the engine is one queue, and every ◀ step queued two 1.5 s looks, so stepping back through a game built minutes of backlog for
     positions he had already left. A job may carry stale(): if it is stale when its turn comes it is skipped, and kick() stops the
     running one once it goes stale — only the position on the board gets analysed. */
  function watch(on,ms,res){setTimeout(function(){if(listeners.indexOf(on)<0)return;setTimeout(function(){var i=listeners.indexOf(on);if(i<0)return;listeners.splice(i,1);curStale=null;try{w.terminate()}catch(e){}w=null;ready=null;res(null)},4000)},ms+8000)}
  function kick(){if(w&&curStale&&curStale())w.postMessage('stop')}
  function go(fen,ms,stale){
    var job=busy.then(init).then(function(ok){if(!ok)return null;if(stale&&stale())return null;curStale=stale||null;return new Promise(function(res){
      var last={score:0,pv:[]};
      function on(l){
        if(l.indexOf('info')===0&&l.indexOf(' pv ')>0){var m=l.match(/score (cp|mate) (-?\d+)/),p=l.match(/ pv (.+)$/);
          if(m){var v=parseInt(m[2],10);last.score=m[1]==='cp'?v:(v>0?10000-v:-10000-v)}if(p)last.pv=p[1].trim().split(/\s+/)}
        else if(l.indexOf('bestmove')===0){listeners.splice(listeners.indexOf(on),1);curStale=null;if(stale&&stale()){res(null);return}var b=l.split(' ')[1];
          if(b&&b!=='(none)'&&last.pv[0]!==b)last.pv=[b];res({score:last.score,pv:last.pv})}}
      listeners.push(on);w.postMessage('position fen '+fen);w.postMessage('go movetime '+ms);
      /* Dec 28, night: if iOS froze or killed the worker while he was in another app, its answer never came and every later look waited for ever.
         Two checks (the first can fire right after waking up, before the answer that was already on its way) */
      watch(on,ms,res)})});
    busy=job.catch(function(){});return job}
  /* Dec 21 (bot games): the n best moves of a position (MultiPV), set back to 1 right after so every other look is unchanged */
  function multi(fen,ms,n){
    var job=busy.then(init).then(function(ok){if(!ok)return null;curStale=null;return new Promise(function(res){var R={};
      function on(l){
        if(l.indexOf('info')===0&&l.indexOf(' pv ')>0){var k=l.match(/ multipv (\d+)/),m=l.match(/score (cp|mate) (-?\d+)/),p=l.match(/ pv (.+)$/),i=k?+k[1]:1;
          if(m&&p){var v=parseInt(m[2],10);R[i]={score:m[1]==='cp'?v:(v>0?10000-v:-10000-v),pv:p[1].trim().split(/\s+/)}}}
        else if(l.indexOf('bestmove')===0){listeners.splice(listeners.indexOf(on),1);w.postMessage('setoption name MultiPV value 1');
          res(Object.keys(R).sort(function(a,b){return a-b}).map(function(k){return R[k]}))}}
      listeners.push(on);w.postMessage('setoption name MultiPV value '+n);w.postMessage('position fen '+fen);w.postMessage('go movetime '+ms);watch(on,ms,res)})});
    busy=job.catch(function(){});return job}
  return {init:init,go:go,kick:kick,multi:multi};
})();
/* score from side to move + SAN pv */
function analyse(fen,ms,stale){var c=new Chess(fen);
  if(c.in_checkmate())return Promise.resolve({s:-10000,pv:[]});
  if(c.in_draw()||c.in_stalemate())return Promise.resolve({s:0,pv:[]});
  return Engine.go(fen,ms||800,stale).then(function(r){return r?{s:r.score,pv:uciPv(fen,r.pv||[])}:null})}

/* Nov 29 ("for this app I need everything to be the same: an easy way to see that a move is good or bad, and the bar needs to show it"):
   ONE source for every number he sees — the phone's engine, the same 1.5 s look for every position (LV cache) — used by the bar, the
   move labels and the live judging (before AND after the move measured the same way; it used to compare a deep stored number with a
   quick look, so the bar dropped even after good moves). One label scale on the moved piece's square and next to the bar number:
   ✓ Mejor / ✓ Buena (< 5 win-% points lost) · ?! Imprecisión (5-10) · ? Error (10-20) · ?? Error grave (>= 20). */
var LIVEMS=1500,LV={},LVN=[];
function lv(fen,stale){if(LV[fen])return Promise.resolve(LV[fen]);if(typeof LVMP!=='undefined'&&LVMP[fen])return LVMP[fen].then(function(){return LV[fen]||lv(fen,stale)});if(LVQ[fen])return LVQ[fen].then(function(r){return r||(stale&&stale()?null:lv(fen,stale))});   /* Dec 25: the same position is never looked at twice in a row */
  var pr=LVQ[fen]=analyse(fen,LIVEMS,stale).then(function(r){if(LVQ[fen]===pr)delete LVQ[fen];if(r){if(JFIX[fen]!=null){r.s=JFIX[fen];r.sd=1}LV[fen]=r;LVN.push(fen);if(LVN.length>400)delete LV[LVN.shift()]}return r});return pr}
var LVQ={};
/* before and after a move, same look: {b: before (mover's view), a: after (mover's view), pv: their best line after} */
/* Dec 23 (his words: "at the last move it stays loading, thinking, and then it says good or bad — that part is a bit slow"): judging a
   move took two 1.5 s looks in a row AFTER he moved (before + after). Now an exercise asks for lvm(fen) as soon as the position is on the
   board: ONE look with the 8 best moves (MultiPV), while he thinks. If his move is one of them, before and after come from that same look
   and the verdict is instant; only a move outside the 8 needs the usual look after it. */
var LVM={},LVMP={},LVMN=[];
/* the look starts a moment after the position is on the board (after their move has slid in), only while it is still unanswered */
function warmLook(fen){var c0=cur;setTimeout(function(){if(cur===c0&&!cur.answered&&B.chess&&B.chess.fen()===fen)lvm(fen).then(function(){var f=cur===c0&&!cur.answered&&B.chess&&B.chess.fen()===fen&&afterBest(fen);if(f)deepLook(f)})},800)}
function lvmKey(f){return String(f).split(' ').slice(0,4).join(' ')}
function lvm(fen){if(LVM[fen])return Promise.resolve(LVM[fen]);if(LVMP[fen])return LVMP[fen];
  var c0=new Chess(fen);if(c0.game_over())return Promise.resolve(null);
  var p=Engine.multi(fen,LIVEMS,8).then(function(R){delete LVMP[fen];if(!R||!R.length)return null;var M={best:R[0].score,after:{}};
    R.forEach(function(r){try{var c=new Chess(fen),pv=uciPv(fen,r.pv||[]);if(!pv.length)return;var m=c.move(pv[0],{sloppy:true});if(!m)return;
      M.after[lvmKey(c.fen())]={s:r.score,pv:pv.slice(1)}}catch(e){}});
    if(!LV[fen])LV[fen]={s:R[0].score,pv:uciPv(fen,R[0].pv||[])};
    LVM[fen]=M;LVMN.push(fen);if(LVMN.length>200)delete LVM[LVMN.shift()];return M}).catch(function(){delete LVMP[fen];return null});
  LVMP[fen]=p;return p}
/* v527 ("it seems there is only one possible move in the exercises now"): the quick look alone called good moves mistakes (its numbers are ±1 pawn), so
   every «✗» that is not blatant is checked again before it is said: his move and the engine's move, both looked at for 2.5 s from the same side.
   The one after the engine's move is usually ready already (warmLook does it while he thinks) */
var DEEP={},DEEPN=[],DEEPMS=2500;
function deepLook(f){if(DEEP[f])return DEEP[f];var p=DEEP[f]=analyse(f,DEEPMS).then(function(r){if(!r)delete DEEP[f];return r}).catch(function(){delete DEEP[f];return null});DEEPN.push(f);if(DEEPN.length>200)delete DEEP[DEEPN.shift()];return p}
function afterBest(fenB){var b=LV[fenB]&&LV[fenB].pv&&LV[fenB].pv[0];if(!b)return null;var c=new Chess(fenB);return c.move(b,{sloppy:true})?c.fen():null}
/* the stored positions need no quick look at all: juicio.js (window.JUZ, tools/juicio.py) has what EVERY legal move is worth there (Stockfish, 2.5 s each).
   JFIX = the numbers the bar, the badge and the texts must use for those positions; the phone only adds the line to show */
var JZ={},JFIX={};
function juz(fen){var k=hkey(lvmKey(fen)),v=window.JUZ&&JUZ[k];if(!v)return null;if(JZ[k])return JZ[k];var p=v.split('|'),m={};p[1].split(' ').forEach(function(x){var i=x.lastIndexOf(':');m[x.slice(0,i)]=+x.slice(i+1)});return JZ[k]={b:+p[0],m:m,cut:p[2]===''?null:+p[2]}}
function jSet(f,v){JFIX[f]=v;if(LV[f]){LV[f].s=v;LV[f].sd=1}}
/* the bar and the badges of a stored position use the same numbers as its verdict */
function juzSeed(fen,ms){var J=juz(fen);if(!J)return;try{jSet(fen,J.b);ms.forEach(function(m){var a=m&&J.m[cl0(m)];if(typeof a!=='number')return;var c=new Chess(fen);if(c.move(m,{sloppy:true}))jSet(c.fen(),-a)})}catch(e){}}
function juzBA(fenB,fenA){var J=juz(fenB);if(!J)return null;var san=null,kA=lvmKey(fenA);new Chess(fenB).moves().some(function(m){var c=new Chess(fenB);c.move(m);if(lvmKey(c.fen())===kA){san=cl0(m);return true}});if(!san)return null;
  jSet(fenB,J.b);var a=J.m[san],M=LVM[fenB]&&LVM[fenB].after[kA];if(LVM[fenB])LVM[fenB].best=J.b;
  if(a!=null){jSet(fenA,-a);if(wp(J.b)-wp(a)<=5)return Promise.resolve({a:a,b:J.b,pv:M?M.pv:[]});return lv(fenA).then(function(r){return {a:a,b:J.b,pv:r&&r.pv?r.pv:[]}})}
  return lv(fenA).then(function(r){var x=r?-r.s:J.cut;if(x==null)return {a:null,b:J.b,pv:[]};if(J.cut!=null)x=Math.min(x,J.cut);jSet(fenA,-x);return {a:x,b:J.b,pv:r&&r.pv?r.pv:[]}})}
function liveBA(fenB,fenA){var J0=juzBA(fenB,fenA);if(J0)return J0;return liveBA1(fenB,fenA).then(function(e){if(!e||e.a==null||e.b==null)return e;var d=wp(e.b)-wp(e.a),fb=afterBest(fenB);
  if(d<=4||d>40||!fb||fb===fenA||Math.abs(e.a)>=9000||Math.abs(e.b)>=9000)return e;
  return Promise.all([deepLook(fb),deepLook(fenA)]).then(function(R){var y=R[0],x=R[1];if(!x||!y)return e;var a=-x.s,b=Math.max(-y.s,a);
    if(!(LV[fenA]&&LV[fenA].sd))LV[fenA]={s:x.s,pv:x.pv};if(!(LV[fb]&&LV[fb].sd))LV[fb]={s:y.s,pv:y.pv};
    if(LVM[fenB])LVM[fenB].best=b;if(!LV[fenB].sd)LV[fenB]={s:b,pv:-y.s>=a?LV[fenB].pv:[(function(){var h=null;new Chess(fenB).moves().some(function(m){var c=new Chess(fenB);c.move(m);if(c.fen()===fenA){h=m;return true}});return h})()].concat(x.pv).filter(Boolean)};
    return {a:a,b:b,pv:x.pv}})})}
function liveBA1(fenB,fenA){
  var slow=function(){return lv(fenB).then(function(b){return lv(fenA).then(function(a){return {b:b?b.s:null,a:a?-a.s:null,pv:a&&a.pv?a.pv:[]}})})};
  if(!LVM[fenB]&&!LVMP[fenB])return slow();
  return lvm(fenB).then(function(M){var h=M&&M.after[lvmKey(fenA)];if(!h)return slow();
    if(!LV[fenA])LV[fenA]={s:-h.s,pv:h.pv};   /* the bar after his move agrees with the verdict */
    return {b:M.best,a:h.s,pv:h.pv}})}
function qOf(d,best){return best||d<2?'best':d<5?'good':d<10?'inac':d<20?'mist':'blun'}
/* Dec 14 ("I like Chess.com's icons more"): round coloured badges in the usual game-review style (generic annotation symbols, own drawing) */
var QSV=function(p){return '<svg viewBox="0 0 24 24" width="12" height="12" fill="#fff" aria-hidden="true">'+p+'</svg>'};
var QSYM={brill:'!!',best:QSV('<path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.100L12 17.900l-6.400 3.500L7 14.300 1.700 9.300l7.200-.900z"/>'),exc:QSV('<path d="M2 10h4v11H2zM8 21h9.2a2 2 0 0 0 2-1.6l1.6-7.4A2 2 0 0 0 18.8 9.6H14l.8-4.1A2 2 0 0 0 12.8 3L8 9.5z"/>'),good:QSV('<path d="M4.500 12.800l5 5L19.800 6.800" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),inac:'?!',mist:'?',miss:'✕',blun:'??',book:QSV('<path d="M3 5.5C5.5 4 8.5 4 11 5.8V20c-2.5-1.6-5.5-1.6-8 0zM13 5.8C15.5 4 18.5 4 21 5.5V20c-2.5-1.6-5.5-1.6-8 0z"/>')};
/* Dec 1 ("I'm doing the first London line and Stockfish says the castling is an inaccuracy — the lines must be approved by Stockfish"):
   every move of his repertoire was checked at depth 20; the phone's 1.5 s look is noisier, so a move that IS his repertoire move for that
   position is labelled "Libro" (book), never by the quick look */
var RBK=null;function repBook(fen,san){if(!RBK){RBK={};Object.keys(REP).forEach(function(op){var sd=REP[op].side;REP[op].lines.forEach(function(l){if(l.off)return;var c=new Chess();
  l.moves.forEach(function(m){if(c.turn()===sd){var k=posKey(c.fen());(RBK[k]=RBK[k]||{})[m.replace(/[+#]/g,'')]=1}c.move(m,{sloppy:true})})})})}
  var o=RBK[posKey(fen)];return !!(o&&san&&o[String(san).replace(/[+#]/g,'')])}
/* ---------- board ---------- */
var APP_VER=537;
var HINTS=(function(){try{return localStorage.getItem('taller-aperturas.hints')==='1'}catch(e){return false}})();
var B={chess:null,flip:false,sel:null,targets:[],marks:{},onMove:null,onTap:null,locked:true,drag:null,arrows:[]};
/* Dec 23 (his words: "I've tried to pre-move and it really doesn't work, it doesn't let me in several exercises"): pre-moves were only in
   bot games. Now in every exercise where the opponent answers on the board (puzzles, lines, Cuenta el cambio, the 10-move games): while
   it is their move, tap/drag one of your pieces and a square (red); the moment the board is yours again it is played if it is legal, else
   dropped. Every exercise unlocks the board in its own place, so the hook is the board's lock itself. */
/* Dec 24, night ("I think the pre-move still doesn't work"): reproduced with iPhone-style touches — only tap + tap worked. (1) DRAGGING was
   lost: the board is redrawn under the finger and iPhone keeps sending the touch to the removed piece (a normal move captures the pointer
   first; the pre-move did not). (2) A piece picked just before their move landed was dropped. Now a pre-move is handled like a normal move:
   the piece follows the finger, it is SHOWN on its new square (both squares red) until it is played, and a piece already picked or still
   in his finger when their move lands simply becomes a normal selection / drag. A square the piece can never reach is not accepted. Also in
   Contrarreloj, Adivina la jugada and the endgames against the engine; in one-move exercises, while their move slides in. */
(function(){var lk=true;Object.defineProperty(B,'locked',{configurable:true,enumerable:true,get:function(){return lk},
  set:function(v){var was=lk;lk=!!v;if(was&&!lk&&HOLD.pc)holdHint();if(was&&!lk&&HOLD.ask)holdAsk();if(was&&!lk&&HOLD.say)holdSay();if(was&&!lk&&(B.pre||B.preSel||(B.drag&&B.drag.pre)))preFire()}})})();
function preDead(){return typeof cur==='undefined'||!cur||!!EXP||!B.chess||!!cur.answered||!!cur.demo||!!cur.lintro||!!(cur.bot&&cur.bot.over)||!!(cur.alarm&&cur.alarm.over)}
function preCol(){if(preDead()||B.onTap||!(cur.bot||cur.pre||B.sliding))return null;return cur.bot?cur.bot.me:B.flip?'b':'w'}
function preDrop(){B.pre=null;B.preSel=null;if(B.drag&&B.drag.pre)B.drag=null}
/* can this piece ever go from a to b? (pieces in the way may move; his own piece on b only counts if they can take it: a recapture) */
function preCan(a,b,col){var p=B.chess.get(a),q=B.chess.get(b);if(!p||p.color!==col||a===b)return false;
  if(q&&q.color===col&&!B.chess.moves({verbose:true}).some(function(m){return m.to===b&&m.color!==col}))return false;
  var dx=Math.abs(a.charCodeAt(0)-b.charCodeAt(0)),dy=+b[1]-+a[1],ay=Math.abs(dy),f=col==='w'?1:-1;
  return p.type==='n'?dx*ay===2:p.type==='b'?dx===ay:p.type==='r'?!dx||!ay:p.type==='q'?dx===ay||!dx||!ay:
    p.type==='k'?Math.max(dx,ay)===1||(!ay&&dx===2&&a===(col==='w'?'e1':'e8')):(dy===f&&dx<=1)||(!dx&&dy===2*f&&a[1]===(col==='w'?'2':'7'))}
/* the board is his again: play the pre-move if it is legal; a piece picked (or in his finger) goes on as a normal move */
function preFire(){var c0=cur,pm=B.pre;setTimeout(function(){if(cur!==c0||B.locked||B.pre!==pm)return;
  var d=B.drag&&B.drag.pre?B.drag:null,s=d?d.from:B.preSel;B.pre=null;B.preSel=null;
  if(preDead()||B.onTap||!B.onMove){if(d)B.drag=null;drawBoard();return}
  if(pm){if(d)B.drag=null;if(B.chess.moves({verbose:true}).some(function(m){return m.from===pm.from&&m.to===pm.to}))tryMove(pm.from,pm.to);else drawBoard();return}
  var p=s&&B.chess.get(s);if(p&&p.color===B.chess.turn()){select(s);if(d)d.pre=false}else if(d)B.drag=null;drawBoard()},pm?60:0)}
var boardEl=$('board'),arrowEl=$('arrows');
/* small static board picture (thumbnails / previews) */
function miniBoard(fen,flip,last,cls){var c=new Chess(fen),bd=c.board(),h='<svg class="'+(cls||'mini')+'" viewBox="0 0 8 8" aria-hidden="true">';
  for(var r=0;r<8;r++)for(var f=0;f<8;f++){var x=flip?7-f:f,y=flip?7-r:r,sq='abcdefgh'[f]+(8-r),p=bd[r][f];
    var col=last&&(last.from===sq||last.to===sq)?((r+f)%2?'#D9974A':'#F4D98C'):((r+f)%2?'#C06937':'#EFCBA2');
    h+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+col+'"/>';
    if(p)h+='<svg x="'+x+'" y="'+y+'" width="1" height="1" viewBox="0 0 40 40"><use href="#'+p.color+p.type+'"/></svg>'}
  return h+'</svg>'}
function lineEnd(l){var c=new Chess();var last=null;l.moves.forEach(function(m){var x=c.move(m,{sloppy:true});if(x)last=x});return {fen:c.fen(),last:last}}
function piece(p){return '<svg class="pc" viewBox="0 0 40 40"><use href="#'+p.color+p.type+'"/></svg>'}
/* Nov 28 ("when I play I see the opponent make the move… do it with the sound, like Chess.com"): the opponent's move slides in and
   makes a sound, so the drills look like a game and the eye learns to look at THEIR move. Own synthesized wood-click sounds (WebAudio,
   no files); a capture is a double, louder knock, a check a higher one. "Sonido" on the data screen turns it off. */
var SOUND=true;try{SOUND=localStorage.getItem('taller-aperturas.sound')!=='0'}catch(e){}
var ACX=null;
/* Dec 1 ("the moves don't make any sound in the app"): on an iPhone, Web Audio is silenced by the ring/silent switch and the context can be
   left 'interrupted' after the app was in the background. audioSession 'playback' (Safari 16.4+) lets the moves sound with the switch on
   silent, like a game; any non-running context is resumed, a closed one is recreated. */
/* Dec 11 ("why can't I play Spotify while I'm in my app? it pauses"): 'playback' takes the audio for itself, so iOS paused Spotify (and every tap
   resumed the context and took it again). 'ambient' mixes the move sounds with his music; the price is that the silent switch mutes them. */
try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}
function sndCtx(){if(ACX&&ACX.state==='closed')ACX=null;if(!ACX){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{ACX=new C()}catch(e){return null}}if(ACX.state!=='running'){try{ACX.resume()}catch(e){}}return ACX}
document.addEventListener('pointerdown',function(){if(SOUND)golpesLoad(sndCtx())},{passive:true});document.addEventListener('touchend',function(){if(SOUND)sndCtx()},{passive:true});   /* iPhone: audio unlocks on a tap */
/* Nov 28 ("it sounds double and a little light"): ONE fuller hit per move — a short pitched "thock" (triangle, falling pitch) plus a tiny
   click on top; capture = lower and louder, check = higher. No double knocks. */
function thock(ac,t0,f0,f1,g){var o=ac.createOscillator(),gn=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(f1,t0+.07);
  gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(g,t0+.004);gn.gain.exponentialRampToValueAtTime(0.0001,t0+.11);o.connect(gn);gn.connect(ac.destination);o.start(t0);o.stop(t0+.13);
  var n=Math.floor(ac.sampleRate*.012),buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
  var src=ac.createBufferSource();src.buffer=buf;var hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=1800;var cg=ac.createGain();cg.gain.value=g*.35;src.connect(hp);hp.connect(cg);cg.connect(ac.destination);src.start(t0)}
/* Dec 17 ("Ahí grabé varios"): his own recording of real wooden pieces — 4 moves (soft, ~750 Hz) and 3 captures (piece on piece, louder,
   with a high click) cut into golpes.wav, one knock per 0.25-s slot (0-3 moves, 4-6 captures). Loaded once the audio is unlocked; a random
   knock of the kind plays each time. Check = a move knock. Until the file loads (or if it fails) the old synthesized thock plays. */
var GOLPES=null,GOLPES_ASK=false;
function golpesLoad(ac){if(GOLPES||GOLPES_ASK||!ac||!window.fetch)return;GOLPES_ASK=true;
  fetch('golpes.wav?v=1').then(function(r){return r.arrayBuffer()}).then(function(a){return new Promise(function(ok,ko){ac.decodeAudioData(a,ok,ko)})}).then(function(b){GOLPES=b}).catch(function(){GOLPES_ASK=false})}
function golpe(ac,kind){if(!GOLPES)return false;var slots=kind==='capture'?[4,5,6]:[0,1,2,3],i=slots[Math.floor(Math.random()*slots.length)];
  var src=ac.createBufferSource(),g=ac.createGain();src.buffer=GOLPES;g.gain.value=kind==='capture'?1:.9;src.connect(g);g.connect(ac.destination);src.start(ac.currentTime+.003,i*.25,.24);return true}
function snd(kind){if(!SOUND)return;var ac=sndCtx();if(!ac)return;golpesLoad(ac);if(golpe(ac,kind))return;var t0=ac.currentTime+.005;
  try{if(kind==='capture')thock(ac,t0,190,85,.9);else if(kind==='check')thock(ac,t0,420,260,.7);else thock(ac,t0,260,120,.65)}catch(e){}}
function sndFor(m){return !m?'move':/[+#]/.test(m.san||'')?'check':m.captured?'capture':'move'}
/* slide the piece on `from` to `to` (DOM only), then cb() — the caller applies the move and redraws */
/* Dec 24, later (his idea: "to see the punishment, the board a little duller, greyish, and the pieces move and I quickly see how the
   mistake is punished"): while the board plays what goes WRONG (his mistake and its punishment) it turns grey; his own position and the good
   line keep their colour. So the colour says 'this is an example of what happens', without a word */
/* Dec 25, later ("can we make the board green whenever I'm analysing, or it's a new line?"): two boards, one rule. Terracotta = the position he
   has to play (and the moves he played himself). Green = analysis or a line the board shows: free analysis, his moves after answering, the good
   line, the punishment, a line being watched, a game review. tone('line') = green; tone(true) = green + coral last move: that line goes wrong */
function tone(v){if(boardEl){boardEl.classList.toggle('replay',!!v);boardEl.classList.toggle('pun',v===true)}}
function toneNow(){return isTone()?true:boardEl&&boardEl.classList.contains('replay')?'line':false}
function isTone(){return !!(boardEl&&boardEl.classList.contains('pun'))}   /* the line that goes wrong */
/* the analysis path: up to AN.own it is what was really played in the exercise; after that, a line */
function anTone(){return !AN.on?false:AN.i_moved?'line':AN.i<=(AN.own==null?AN.base:AN.own)?false:anBad()?true:'line'}
function lineBad(fen,moves,me,ev){if(ev&&ev.before!=null&&ev.after!=null&&ev.before-ev.after>=150)return true;try{var c=new Chess(fen),b0=bal(c,me);for(var i=0;i<moves.length;i++)if(!c.move(moves[i],{sloppy:true}))break;return c.in_checkmate()?c.turn()===me:bal(c,me)-b0<=-1}catch(e){return false}}
/* Dec 25 (his words: "when the opponent or the machine moves, don't make it so fast: my piece moves at a certain speed, I'd like to see theirs
   animated at that speed"; "I noticed it in the openings"): one speed for every piece that moves by itself — like a hand, a bit longer for a
   long move. In the openings, Contrarreloj, the endgames and the shown solution of a puzzle their piece JUMPED (no slide, no sound): oppGo().
   His own piece also glides when he taps piece + square (B.glide, drawn by drawBoard) instead of jumping. ms = 0 → this speed */
function opMs(a,b){return 330+45*Math.max(Math.abs(a.charCodeAt(0)-b.charCodeAt(0)),Math.abs(a[1]-b[1]))}
function oppGo(san,alive,cb){var ch=B.chess,mm=null;try{mm=new Chess(ch.fen()).move(san,{sloppy:true})}catch(e){}if(!mm){cb(null);return}
  B.arrows=[];if(B.sel){B.sel=null;B.targets=[]}drawBoard();
  animSq(mm.from,mm.to,0,function go(){if(!alive())return;if(EXP||B.chess!==ch){setTimeout(go,300);return}   /* he is looking at the analysis: the move waits */
    var m=ch.move(san,{sloppy:true});if(!m){cb(null);return}B.marks={};B.marks[m.from]='last';B.marks[m.to]='last';B.arrows=[];drawBoard();snd(sndFor(m));cb(m)})}
function animSq(from,to,ms,cb){ms=ms||opMs(from,to);
  var a=boardEl.querySelector('[data-sq="'+from+'"]'),b=boardEl.querySelector('[data-sq="'+to+'"]'),pc=a&&a.querySelector('svg.pc:not(.prepc)');
  if(!a||!b||!pc||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){cb();return}
  var ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect(),g=pc.cloneNode(true);
  g.style.cssText='position:fixed;left:'+ra.left+'px;top:'+ra.top+'px;width:'+ra.width+'px;height:'+ra.height+'px;z-index:60;pointer-events:none;transition:transform '+ms+'ms cubic-bezier(.35,.05,.25,1);';
  g.classList.remove('undp');document.body.appendChild(g);pc.style.visibility='hidden';var hd=B.hid={sq:from,t:Date.now()+ms+20};
  requestAnimationFrame(function(){requestAnimationFrame(function(){g.style.transform='translate('+(rb.left-ra.left)+'px,'+(rb.top-ra.top)+'px)'})});
  setTimeout(function(){if(g.parentNode)g.parentNode.removeChild(g);if(B.hid===hd)B.hid=null;cb()},ms+20);
}
/* show the position BEFORE the opponent's move, then play it in (slide + sound) and land on `fen` with the last move marked */
function oppMoveIn(prevFen,san,fen,flip,done,tn){   /* tn = the board's colour while it plays a line (tone) */
  var m=prevFen&&san?new Chess(prevFen).move(san,{sloppy:true}):null;
  if(!m){B.preKeep=1;B.tk=tn;setBoard(fen,flip,san,prevFen);B.tk=null;B.preKeep=0;done();return}
  B.preKeep=1;B.tk=tn;setBoard(prevFen,flip);B.tk=null;B.preKeep=0;B.locked=true;B.sliding=!!(cur&&cur.it&&(cur.it.t==='gam'||cur.it.t==='sys'||(cur.it.t==='drill'&&(cur.it.f==='how'||cur.it.f==='want'))));var tok=(B.animTok=(B.animTok||0)+1);
  setTimeout(function(){if(B.animTok!==tok)return;animSq(m.from,m.to,0,function(){if(B.animTok!==tok)return;B.preKeep=1;B.tk=tn;setBoard(fen,flip,san,prevFen);B.tk=null;B.preKeep=0;B.sliding=false;snd(sndFor(m));done()})},380);
}
/* Dec 21 (his words: "'what does their move attack' should not be a lonely exercise of 10 positions in one section — it should be
   everywhere"): every exercise that starts right after the opponent's move shows that move SLIDING IN with its sound, like a real game
   (cards, Castiga, puzzles, opening positions and punishments, Mejor jugada, Planes, Sin tiempo). Call it right after setBoard(fen, flip,
   lastSan, prevFen); it starts once the loader has set the lock/handlers, keeps the board's own chess object (with its history), and
   gives the board back exactly as the loader left it. */
function slideIn(){var pf=B.prevFen,ps=B.prevSan;if(!pf||!ps)return;var tok0=B.animTok;
  setTimeout(function(){if(B.animTok!==tok0||B.prevFen!==pf)return;var m=new Chess(pf).move(ps,{sloppy:true});if(!m)return;
    var orig=B.chess,marks=B.marks,arrows=B.arrows,wasLocked=B.locked,tok=(B.animTok=B.animTok+1);
    B.chess=new Chess(pf);B.marks={};B.arrows=[];B.locked=true;B.sliding=!wasLocked;drawBoard();
    setTimeout(function(){if(B.animTok!==tok){return}animSq(m.from,m.to,0,function(){if(B.animTok!==tok)return;B.chess=orig;B.marks=marks;B.arrows=arrows;B.sliding=false;B.locked=wasLocked;drawBoard();snd(sndFor(m))})},300)},0)}
function hintFlash(sqs,ms){ms=ms||1000;var t0=Date.now(),F={sqs:sqs.filter(Boolean),fade:t0+ms,end:t0+ms+600};B.flash=F;
  var cls=function(){if(B.flash!==F)return;var n=Date.now();F.sqs.forEach(function(q){var e=boardEl.querySelector('[data-sq="'+q+'"]');if(!e)return;
    e.classList.toggle('hflash',n<F.end);e.classList.toggle('hfade',n>=F.fade)});if(n>=F.end)B.flash=null};
  cls();setTimeout(cls,ms);setTimeout(cls,ms+620)}   /* B.flash keeps it through board redraws (drawBoard re-applies it) */
function drawBoard(){if(MATC)try{matUpd(B.chess)}catch(e){}
  if((B.pre||B.preSel)&&preDead())preDrop();var h='',pv=B.pre,pvp=pv&&B.chess?B.chess.get(pv.from):null;
  for(var vr=0;vr<8;vr++)for(var vf=0;vf<8;vf++){
    var f=B.flip?7-vf:vf,r=B.flip?vr:7-vr,n='abcdefgh'[f]+(r+1);var pc=B.chess?B.chess.get(n):null;if(pvp&&n===pv.from)pc=null;
    var cls='sq '+((f+r)%2?'l':'d')+(B.marks[n]?' '+B.marks[n]:'')+(B.sel===n?' sel':'')+(B.drag&&B.drag.from===n?' drag-from':'')+((B.pre&&(B.pre.from===n||B.pre.to===n))||B.preSel===n?' premv':'');
    var inner=pc?piece(pc):'';if(pc&&B.hid&&B.hid.sq===n&&Date.now()<B.hid.t)inner=inner.replace('class="pc"','class="pc" style="visibility:hidden"');if(pvp&&n===pv.to)inner=inner.replace('class="pc"','class="pc undp"')+piece(pvp).replace('class="pc"','class="pc prepc"');if(B.q&&B.q.sq===n)inner+='<span class="qbadge q-'+B.q.c+'">'+QSYM[B.q.c]+'</span>';if(B.rings&&B.rings[n]){cls+=' gring-'+B.rings[n];if(!(B.rgK&&B.rgK[n]===B.rings[n]))cls+=' gpulse'}if(B.badges&&B.badges[n]&&!(B.q&&B.q.sq===n))inner+='<span class="gbadge">'+B.badges[n]+'</span>';   /* Nov 30 ("two icons on one pawn"): the move's ✓/?! badge wins */
    if(HINTS&&B.targets.indexOf(n)>=0)inner+=pc?'<span class="ring"></span>':'<span class="dot"></span>';
    if(vr===7)inner+='<span class="cf">'+'abcdefgh'[f]+'</span>';if(vf===0)inner+='<span class="cr">'+(r+1)+'</span>';
    h+='<div class="'+cls+'" data-sq="'+n+'">'+inner+'</div>';
  }
  if(B.flash){var fn=Date.now();if(fn<B.flash.end)h=h.replace(/data-sq="(\w\d)"/g,function(m0,q){return B.flash.sqs.indexOf(q)>=0?m0+' data-hf':m0});else B.flash=null}
  B.rgK=Object.assign({},B.rings||{});boardEl.innerHTML=h;if(B.flash)boardEl.querySelectorAll('[data-hf]').forEach(function(e){e.classList.add('hflash');if(Date.now()>=B.flash.fade)e.classList.add('hfade')});if(B.drag&&B.drag.ghost)boardEl.appendChild(B.drag.ghost);if(B.glide)glideDraw();drawArrows();
  /* coordinates outside the board (they no longer cover the pieces) and a clear "you play white/black" badge */
  var fl=B.flip?'hgfedcba':'abcdefgh',rk=B.flip?'12345678':'87654321';
  $('files').innerHTML=fl.split('').map(function(x){return '<span>'+x+'</span>'}).join('');$('ranks').innerHTML=rk.split('').map(function(x){return '<span>'+x+'</span>'}).join('');
  var sb=$('sideBadge'),side=B.flip?'b':'w';sb.className='sidebadge '+side+(boardEl.classList.contains('nocoords')||boardEl.classList.contains('nopieces')||!B.chess||B.chess.board().every(function(r){return r.every(function(q){return !q})})?' must':'');
  sb.innerHTML=boardEl.classList.contains('nocoords')?t(side==='w'?'whiteBottom':'blackBottom'):t('youPlayBig',t(side==='w'?'White':'Black').toUpperCase());
}
function sqXY(n){var f='abcdefgh'.indexOf(n[0]),r=+n[1]-1;return B.flip?[7-f+.5,r+.5]:[f+.5,7-r+.5]}
/* Nov 29 (his Chess.com video): thick, clear arrows with a big head; a knight move is drawn as an L (long leg first), like there */
function drawArrows(){
  var K0=B.arK||{},K1={};
  arrowEl.innerHTML=B.arrows.map(function(a){var ak=a.from+a.to+a.c+(B.flip?1:0),nw=!K0[ak];K1[ak]=1;var p=sqXY(a.from),q=sqXY(a.to),dx=q[0]-p[0],dy=q[1]-p[1],W=.2,H=.42,O=.78;
    var pts=[p];if(Math.abs(dx)>0&&Math.abs(dy)>0&&Math.abs(dx)+Math.abs(dy)===3)pts.push(Math.abs(dy)>Math.abs(dx)?[p[0],q[1]]:[q[0],p[1]]);
    var s=pts[pts.length-1],ux=q[0]-s[0],uy=q[1]-s[1],L=Math.hypot(ux,uy)||1;ux/=L;uy/=L;var ex=q[0]-ux*H,ey=q[1]-uy*H;
    var d='M'+pts.map(function(z){return z[0]+' '+z[1]}).join(' L')+' L'+ex+' '+ey;
    return '<path'+(nw?' class="arw" pathLength="1"':'')+' d="'+d+'" stroke="'+a.c+'" stroke-width="'+W+'" stroke-linecap="butt" stroke-linejoin="miter" fill="none" opacity="'+O+'"/>'+
      '<polygon'+(nw?' class="arh"':'')+' points="'+(q[0]-ux*.08)+','+(q[1]-uy*.08)+' '+(ex-uy*H*.62)+','+(ey+ux*H*.62)+' '+(ex+uy*H*.62)+','+(ey-ux*H*.62)+'" fill="'+a.c+'" opacity="'+O+'"/>'}).join('');B.arK=K1;
}
function arrowFor(fen,san,c){var x=new Chess(fen);var m=x.move(san,{sloppy:true});return m?{from:m.from,to:m.to,c:c}:null}
function sqAt(x,y){var r=boardEl.getBoundingClientRect();if(x<r.left||y<r.top||x>=r.right||y>=r.bottom)return null;
  var vf=Math.floor((x-r.left)/r.width*8),vr=Math.floor((y-r.top)/r.height*8);var f=B.flip?7-vf:vf,rk=B.flip?vr:7-vr;return 'abcdefgh'[f]+(rk+1)}
/* his tapped piece: drawn on its new square, it glides there from the old one (the game does not wait for it) */
function glideDraw(){var G=B.glide,e=Date.now()-G.t,q=e<G.ms&&B.chess&&B.chess.get(G.to),sq=boardEl.querySelector('[data-sq="'+G.to+'"]'),pc=sq&&sq.querySelector('svg.pc:not(.prepc)');
  if(!q||q.color!==G.c||!pc||!pc.animate||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){B.glide=null;return}
  var a=sqXY(G.from),b=sqXY(G.to),w=boardEl.getBoundingClientRect().width/8;sq.style.zIndex=4;
  var an=pc.animate([{transform:'translate('+(a[0]-b[0])*w+'px,'+(a[1]-b[1])*w+'px)'},{transform:'none'}],{duration:G.ms,easing:'cubic-bezier(.35,.05,.25,1)'});an.currentTime=e;var end=function(){sq.style.zIndex='';if(B.glide===G)B.glide=null};an.onfinish=end;setTimeout(function(){try{an.cancel()}catch(e){}end()},G.ms-e+60)}
/* ---------- v531 (Dec 31): solve it yourself before you see it ----------
   "It gave me the answer and it says try again. But if I try again, I just know the answer… something really important is to resolve things by
   ourselves." He was right: most exercises showed the good move at once and «Otra vez» only tested his memory. Now a miss shows only what is wrong with
   HIS move (it plays on the board, one sentence) and two buttons: «Otra vez» (same position, no clock, nothing counted again) and «Respuesta». The good
   move is never named, drawn or hinted before he finds it or asks for it; from the 2nd miss the piece to move is marked. When the answer has been
   shown there is no «Otra vez» any more. Out of time = the same: he goes on without the clock.
   holdMiss(o): o = {fen, prev, last, me, flip, his, line, why, head, best, ea, eb, again(), reveal()}. reveal() runs the normal review (HOLD.rev on);
   the result was already counted at the miss. A new exercise calls canHold(his) where it would show its review after a miss. */
var HOLD={k:'',n:0,rev:0,tm:0,pc:null,mv:null,ask:null};
/* v535 (Jan 1: "I like that you don't show me the answer the first time, the second time, but maybe a third time you can make a button appear that says show
   me… the answer button was at the first mistake, I don't want it that easy"): ONE rule in every exercise. Misses 1 and 2: only «Otra vez» (the piece to move
   is marked from the 2nd). From the 3rd: «Muéstrame». Nothing shows the answer by itself before that, and there is no answer button while he has not missed
   3 times. Running out of time counts as a miss. Opening lines and endgame play-outs keep their button: there he learns the moves. */
var SHOW_N=3;
function holdBump(fen){var k=posKey(fen);if(HOLD.k!==k){HOLD.k=k;HOLD.n=0}return ++HOLD.n}
function shOk(){return !cur||!!cur.rep||!!cur.play||Math.max(cur.miss||0,HOLD.n)>=SHOW_N}
/* a retry that stays on the board (opening positions, after the book): the same rule, with the piece marked from the 2nd miss */
function missAgain(fen,want,san,tx){cur.miss=(cur.miss||0)+1;cur.first=false;var fb=$('fb'),a=cur.miss>=2?arrowFor(fen,want,'#F0B429'):null;B.rings={};if(a)B.rings[a.from]='g';drawBoard();
  fb.className='feedback bad';fb.innerHTML=san==null?'⏱ '+t('hdTime'):a?'✗ '+t('hdPc2','<b class="mono">'+esc(san)+'</b>'):esc(tx);if(san==null)cur.tSaid=1;setBtns({show:true})}
function canHold(his){return !HOLD.rev&&!!(HOLD.tm||(his&&his!=='—'))}
function hisMove(fen){return HOLD.mv&&HOLD.mv.k===posKey(fen)?HOLD.mv.san:null}
function holdHint(){var k=HOLD.k,p=HOLD.pc,C0=cur;later(function(){if(cur!==C0||!cur||cur.answered||B.locked||!B.chess||HOLD.pc!==p||posKey(B.chess.fen())!==k)return;B.rings={};B.rings[p]='g';drawBoard();var fb=$('fb');if(fb&&!fb.textContent.trim()){fb.className='feedback';fb.textContent=t('hdPc')}},60)}
/* out of time (seen on the iPhone: he touches a piece to go on and the analysis board opened): nothing stops, the same position goes on without the clock.
   The drills have no «Respuesta» of their own while he thinks, so the second look brings one. */
function holdOn(o){cur.held=0;$('guide').hidden=true;$('choices').hidden=true;$('choices').innerHTML='';HOLD.say=1;if(o.drill)HOLD.ask=o;o.again()}
function holdAsk(){if(HOLD.n<SHOW_N)return;var k=HOLD.k,o=HOLD.ask,C0=cur;later(function(){var ch=$('choices');if(cur!==C0||!cur||cur.answered||B.locked||!B.chess||HOLD.ask!==o||!o||posKey(B.chess.fen())!==k||(!ch.hidden&&ch.innerHTML.trim()))return;
  ch.hidden=false;ch.className='choices';ch.innerHTML='<button class="btn" id="bHdShow" type="button">'+t('bShow')+'</button>';$('bHdShow').onclick=function(){dclkPause();holdReveal(o)()}},80)}
function holdSay(){if(!HOLD.say)return;var C0=cur,k=HOLD.k;later(function(){if(cur!==C0||!cur||cur.answered||posKey(B.chess.fen())!==k)return;HOLD.say=0;var fb=$('fb');fb.className='feedback';fb.textContent='⏱ '+t('hdTime')},120)}
function holdReveal(o){return function(){cur.held=0;HOLD.pc=null;HOLD.ask=null;$('choices').innerHTML='';$('guide').hidden=true;if(EXP)expClose();setBoard(o.fen,o.flip!=null?o.flip:B.flip,o.last,o.prev);B.locked=true;B.arrows=[];   /* a line still playing stops here */
  HOLD.rev=1;try{o.reveal()}finally{HOLD.rev=0}if(o.best){$('fb').className='feedback';$('fb').innerHTML='<b>'+t('gamShow','<b class="mono">'+esc(o.best)+'</b>')+'</b>'}}}
function holdBar(o){var ch=$('choices');setBtns({});ch.hidden=false;ch.className='choices';
  ch.innerHTML=(HOLD.n>=SHOW_N?'<button class="btn" id="bHdShow" type="button">'+t('bShow')+'</button>':'')+'<button class="btn primary" id="bHdAgain" type="button">'+t('wqAgain')+'</button>';
  tapLock($('bHdAgain'),400);if($('bHdShow')){tapLock($('bHdShow'));$('bHdShow').onclick=holdReveal(o)}
  $('bHdAgain').onclick=function(){if(EXP)expClose();cur.held=0;ch.hidden=true;ch.innerHTML='';$('guide').hidden=true;$('fb').innerHTML='';$('fb').className='feedback';B.arrows=[];B.marks={};B.rings={};B.badges={};B.q=null;$('trBody').classList.remove('drillrev','sfwatch');if(o.drill)HOLD.ask=o;o.again()}}
function holdSet(o){holdBump(o.fen);var bf=o.best&&HOLD.n>=2?new Chess(o.fen).move(o.best,{sloppy:true}):null;HOLD.pc=bf?bf.from:null;
  dclkPause();anOff();cur.answered=true;cur.held=1;cur.retryFn=null;cur.rvL=null;cur.lnWhy=null;cur.rvTok=null;cur.rvWait=null;$('trBody').classList.add('answered','drillrev');B.onMove=null;B.onTap=null;$('why').hidden=true;$('why').innerHTML=''}
/* the drills answered with a tap (¿Está segura?, ¿Algo gratis?): the board stays still */
function holdTap(o){HOLD.tm=0;holdSet(o);if(o.tm){$('trBody').classList.remove('drillrev');holdOn(o);return}$('fb').className='feedback bad';$('fb').innerHTML=o.tm?'⏱ '+t('hdTime'):'✗ '+o.head;B.locked=true;B.arrows=[];B.rings={};B.marks={};if(o.sq)B.marks[o.sq]='bad';drawBoard();holdBar(o);
  var w=o.why||(o.tm?t('hdTimeT'):t('hdLook'));$('guide').innerHTML=whyHTML(w);$('guide').hidden=false;try{fitGuide()}catch(e){}}
function holdMiss(o){var his=o.his&&o.his!=='—'?o.his:null,C0=cur,M='<b class="mono">'+esc(his||'')+'</b>';HOLD.tm=0;holdSet(o);if(!his&&o.hd){setBoard(o.fen,o.flip,o.last,o.prev);B.locked=true;$('fb').className='feedback bad';$('fb').innerHTML=o.hd;$('guide').hidden=true;holdBar(o);return}
  if(!his){$('trBody').classList.remove('drillrev');holdOn(o);return}
  $('fb').className='feedback bad';$('fb').innerHTML=his?(o.head||'✗ '+t('hdNo',M)):'⏱ '+t('hdTime');
  cur.expH={fen0:o.prev||o.fen,moves:o.prev&&o.last?[o.last]:[]};holdBar(o);

  var a0=arrowFor(o.fen,his,'#8D857D'),put=function(pv,a,b){var w=o.why||null;pv=pv||[];if(!w){try{var tb=lnW(teachBad(o.fen,his,pv,o.me));w=tb&&tb.h}catch(e){}}
      if(!w)w=a!=null&&b!=null&&wp(b)-wp(a)>=5?t('hdEv',M,onlyEv(b),onlyEv(a)):t('hdSoft',M);
      explain({fen:o.fen,me:o.me,flip:o.flip,i:0,auto:2,lines:[{lab:his,c:'bad',fen:o.fen,moves:[his].concat(pv.slice(0,7)),why:w,ev:a!=null&&b!=null?{before:b,after:a}:null,arrows:a0?[a0]:[]}]})};
  if(o.line&&o.line.length){put(o.line,o.ea,o.eb);return}
  var c=new Chess(o.fen);setBoard(o.fen,o.flip,o.last,o.prev);B.locked=true;B.arrows=a0?[a0]:[];drawBoard();$('guide').hidden=true;if(!c.move(his,{sloppy:true}))return;
  $('guide').innerHTML=whyHTML('…');$('guide').hidden=false;
  (juzBA(o.fen,c.fen())||liveBA1(o.fen,c.fen())).then(function(e){if(cur!==C0||!cur.held||EXP)return;if(e&&e.pv&&e.pv.length){put(e.pv,e.a,e.b);return}
    return lv(c.fen(),function(){return cur!==C0||!cur.held}).then(function(q){if(cur!==C0||!cur.held||EXP)return;put(q&&q.pv,e?e.a:null,e?e.b:null)})}).catch(function(){if(cur===C0&&cur.held)put([],null,null)})}
/* single exercises: the miss is counted here once; the review comes later, uncounted */
function holdItem(o){var ap=cur.anPath;cur.anPath=null;if(cur.re){$('trBody').classList.add('answered');cur.answered=true}else itemDone(false);cur.anPath=ap;var rv=o.reveal;o.reveal=function(){cur.re=cur.re||{};rv()};if(!o.again)o.again=itemAgain;holdMiss(o)}
function tryMove(from,to,tap){
  var kf=posKey(B.chess.fen()),mv=B.chess.move({from:from,to:to,promotion:'q'});if(mv)HOLD.mv={k:kf,san:mv.san};B.sel=null;B.targets=[];
  if(mv){B.marks={};B.marks[from]='last';B.marks[to]='last';B.arrows=[];if(tap)B.glide={from:from,to:to,c:mv.color,t:Date.now(),ms:Math.round(opMs(from,to)*.6)};drawBoard();snd(sndFor(mv));if(B.onMove)B.onMove(mv);return true}
  drawBoard();return false;
}
function select(n){rhHand(n,now());B.sel=n;B.targets=B.chess.moves({square:n,verbose:true}).map(function(m){return m.to})}
/* the piece under the finger; the pointer is captured BEFORE the redraw, or iPhone loses the rest of the touch */
function grab(e,n,pc,wasSel,pre){var g=document.createElement('div');g.className='ghost';g.innerHTML=piece(pc);var r=boardEl.getBoundingClientRect();
  g.style.left=(e.clientX-r.left)+'px';g.style.top=(e.clientY-r.top)+'px';B.drag={from:n,ghost:g,moved:false,wasSel:wasSel,pre:pre};try{boardEl.setPointerCapture(e.pointerId)}catch(_){}}
boardEl.addEventListener('pointerdown',function(e){
  if(B.onTap&&!B.locked){var s=sqAt(e.clientX,e.clientY);if(s){e.preventDefault();B.onTap(s)}return}
  /* Nov 30 (his screenshot: "I wanted to move the pieces, but the board is blocked; it only moves with the arrows"): once an exercise is
     answered, touching a piece on a locked board opens the free analysis right there, and the touch goes on as a normal move */
  if(B.locked&&B.chess&&!EXP&&cur&&cur.answered&&!$('boardwrap').hidden&&!(cur.alarm&&!cur.alarm.over)&&!(cur.bot&&!cur.bot.over)){var n0=sqAt(e.clientX,e.clientY),p0=n0&&B.chess.get(n0);if(p0){try{expOpen()}catch(_){}}}
  /* Dec 22 (his words: "I'd also like to make pre-moves"): in a bot game, while the bot is thinking, tap (or drag) one of your pieces and
     then a square: the pre-move is marked red and played the instant the bot's move lands, if it is legal then; tap again to cancel */
  var pc0=B.locked?preCol():null;
  if(pc0){var n1=sqAt(e.clientX,e.clientY);if(!n1)return;e.preventDefault();
    if(B.pre){var w0=B.pre;B.pre=null;B.preSel=null;if(n1===w0.to||n1===w0.from){drawBoard();return}}   /* tap the pre-moved piece = cancel; another piece = a new one */
    if(B.preSel&&n1!==B.preSel){var a1=B.preSel;B.preSel=null;if(preCan(a1,n1,pc0)){B.pre={from:a1,to:n1};drawBoard();return}}
    var p1=B.chess.get(n1);if(p1&&p1.color===pc0){var ws=B.preSel===n1;B.preSel=n1;grab(e,n1,p1,ws,true)}else B.preSel=null;drawBoard();return}
  if(B.locked||!B.chess)return;var n=sqAt(e.clientX,e.clientY);if(!n)return;e.preventDefault();
  if(B.sel&&B.targets.indexOf(n)>=0){tryMove(B.sel,n,1);return}
  var pc=B.chess.get(n);
  if(pc&&pc.color===B.chess.turn()){
    var wasSel=B.sel===n;select(n);
    grab(e,n,pc,wasSel,false);drawBoard();
  }else{B.sel=null;B.targets=[];drawBoard()}
});
boardEl.addEventListener('pointermove',function(e){if(e.pointerType==='mouse'&&cur&&cur.alarm&&cur.alarm.rh){var hq=sqAt(e.clientX,e.clientY);if(!B.hv||B.hv.sq!==hq)B.hv={sq:hq,t:now()}}if(!B.drag)return;var r=boardEl.getBoundingClientRect();B.drag.moved=true;B.drag.ghost.style.left=(e.clientX-r.left)+'px';B.drag.ghost.style.top=(e.clientY-r.top)+'px'});
function endDrag(e){if(!B.drag)return;var d=B.drag;B.drag=null;var to=e&&e.type==='pointerup'?sqAt(e.clientX,e.clientY):null;
  if(d.pre){var c1=preCol();if(to&&to!==d.from){B.preSel=null;if(c1&&preCan(d.from,to,c1))B.pre={from:d.from,to:to}}else if(to&&d.wasSel&&!d.moved)B.preSel=null;
    drawBoard();if(!B.locked)preFire();return}
  if(to&&to!==d.from&&B.targets.indexOf(to)>=0){tryMove(d.from,to);return}
  if(to===d.from&&d.wasSel&&!d.moved){B.sel=null;B.targets=[]}drawBoard()}
boardEl.addEventListener('pointerup',endDrag);
boardEl.addEventListener('pointercancel',endDrag);
function setBoard(fen,flip,lastSan,prevFen){
  if(!B.preKeep){preDrop();B.sliding=false}
  B.animTok=(B.animTok||0)+1;   /* a new board cancels any slide still running */
  B.chess=new Chess(fen);B.flip=flip;B.sel=null;B.targets=[];B.marks={};B.flash=null;B.arrows=[];if(!(B.drag&&B.drag.pre))B.drag=null;B.onTap=null;B.badges={};B.rings={};B.q=null;
  B.prevFen=prevFen||null;B.prevSan=lastSan||null;   /* free analysis can step back to it */
  tone(B.tk||false);   /* B.tk: this board belongs to a line being shown (set only around the call) */
  if(lastSan&&prevFen){var m=new Chess(prevFen).move(lastSan,{sloppy:true});if(m){B.marks[m.from]='last';B.marks[m.to]='last'}}
  drawBoard();
}
/* eval bar: cp from White's point of view */
var barCp=null;
function setBar(cpW,on){
  var el=$('evalbar');el.hidden=on===false;if(on===false)return;
  var p=cpW==null?50:wp(cpW);el.classList.toggle('flip',B.flip);
  $('evfill').style.height=p+'%';el.style.setProperty('--p',p+'%');$('evtxt').textContent=cpW==null?'…':evalTxt(cpW);el.classList.toggle('bwin',cpW!=null&&cpW<0);   /* Dec 3 ("like Chess.com"): the number is White's view: + White is better, − Black is better */
  el.classList.remove('pulse');if(barCp!=null&&cpW!=null&&Math.abs(wp(cpW)-wp(barCp))>=10){void el.offsetWidth;el.classList.add('pulse')}
  barCp=cpW;
}
function classOf(drop){return drop<=2?['best','cBest']:drop<=5?['good','cGood']:drop<=10?['inacc','cInacc']:drop<=20?['mist','cMist']:['blun','cBlun']}
function chip(san,drop,cpW){var c=classOf(drop);return '<span class="chip '+c[0]+'"><b class="mono">'+esc(san)+'</b> '+t(c[1])+'</span>'}

/* ---------- explanations ---------- */
/* step by step: what each move of a line does, in words (checks, captures, double attacks, only moves, mate threats) */
function pcA(p){return TXT[LANG].pcA[p]}
function canTake(c,sq){return c.moves({verbose:true}).some(function(x){return x.to===sq})}
function describe(before,m,c,mine,legal,prevTo){
  if(c.in_checkmate())return t('stMateMv');
  var parts=[];
  if(m.captured){if(prevTo===m.to)parts.push(t('stRecap',pcA(m.captured)));else parts.push(canTake(c,m.to)?t('stTakes',pcA(m.captured)):t('stTakesFree',pcA(m.captured)))}
  if(m.promotion)parts.push(t('stPromo'));
  var chk=c.in_check();if(chk)parts.push(t('stCheck'));
  /* what the moved piece attacks now */
  var tg=[];try{var x=new Chess(flipTurn(c.fen(),m.color));x.moves({square:m.to,verbose:true}).forEach(function(a){if(!a.captured||a.captured==='k')return;
    x.move(a.san);var def=canTake(x,a.to);x.undo();if(VAL[a.captured]>VAL[m.piece]||(!def&&VAL[a.captured]>=1))tg.push(pcA(a.captured)+' ('+a.to+')')})}catch(e){}
  if(tg.length+(chk?1:0)>=2&&tg.length)parts.push(t('stFork',chk?pcA('k'):tg[0],chk?tg[0]:tg[1]));else if(tg.length===1&&!chk)parts.push(t('stAttacks',tg[0]));
  if(!mine&&legal===1)parts.push(t('stOnly'));
  if(mine&&!chk&&!m.captured){try{var y=new Chess(flipTurn(c.fen(),m.color));if(y.moves().some(function(z){y.move(z);var mt=y.in_checkmate();y.undo();return mt}))parts.push(t('stThreatMate'))}catch(e){}}
  var o=parts.join(', ');if(LANG==='es')o=esFix(o);return o?o.charAt(0).toUpperCase()+o.slice(1)+'.':'';
}
function story(fen,moves,col,n){
  var c=new Chess(fen),num=+fen.split(' ')[5]||1,items=[],prevTo=null,any=false,b0=bal(c,col);n=Math.min(n||6,moves.length);
  for(var i=0;i<n;i++){var w=c.turn()==='w',mine=c.turn()===col,legal=c.moves().length,before=c.fen(),m=c.move(moves[i],{sloppy:true});if(!m)break;
    var d=describe(before,m,c,mine,legal,prevTo);prevTo=m.captured?m.to:null;if(d)any=true;
    items.push('<li class="'+(mine?'me':'op')+'"><b class="mono">'+(w?num+'.':num+'…')+' '+esc(m.san)+'</b>'+(mine?'':' <span class="small">('+t('stOpp')+')</span>')+(d?' — '+d:'')+'</li>');
    if(!w)num++;if(c.game_over())break}
  var r=bal(c,col)-b0,res=c.in_checkmate()?(c.turn()===col?t('stMated'):t('stMate')):r>=1?t('stWin',matTxt(r)):r<=-1?t('stLose',matTxt(r)):t('stEven');
  if(!any&&!r&&!c.in_checkmate())return '<p class="small">'+pvText(fen,moves,n)+' — '+t('stQuiet')+'</p>';
  return '<ol class="story">'+items.join('')+'</ol><p class="small"><b>'+res+'</b></p>';
}
function attacked(c,sq,col){ /* pieces of col attacked by the piece on sq */
  var p=c.get(sq);if(!p)return[];var x;try{x=new Chess(flipTurn(c.fen(),p.color))}catch(e){return[]}
  var out=[];x.moves({square:sq,verbose:true}).forEach(function(m){if(m.captured){var v=x.get(m.to);if(v&&v.color===col&&(VAL[v.type]>=3||v.type==='k'))out.push({sq:m.to,type:v.type})}});
  if(c.in_check()&&c.turn()===col&&!out.some(function(o){return o.type==='k'}))out.push({sq:'',type:'k'});
  return out;
}
/* why the move `san` from fen0 is bad: pv = opponent's best line after it; s1 = eval after it (mover's view) */
function explainBad(fen0,san,pv,s1,col,ply){
  var o=[],c1=new Chess(fen0);var mv=c1.move(san,{sloppy:true});if(!mv)return o;var fen1=c1.fen();
  if(s1<=-9000&&pv.length){o.push(t('mate','<span class="mono">'+esc(pv[0])+'</span>',mateN(s1)));return o}
  if(!pv.length)return o;
  var res=outcome(fen1,pv,col,6),c2=new Chess(fen1),r=c2.move(pv[0],{sloppy:true});
  if(res.delta<=-1&&r){
    var hang=false;
    if(r.captured&&VAL[r.captured]>=1){var recap=c2.moves({verbose:true}).some(function(m){return m.to===r.to});
      if(!recap&&-res.delta>=VAL[r.captured]-0.5){o.push(t('hanging',pcName(r.captured),r.to,'<span class="mono">'+esc(r.san)+'</span>'));hang=true}}
    if(!hang){var at=attacked(c2,r.to,col);
      if(at.length>=2||(c2.in_check()&&at.length>=1&&at.some(function(a){return a.type!=='k'}))){
        var nk=at.filter(function(a){return a.type!=='k'});
        o.push(c2.in_check()?t('forkCheck','<span class="mono">'+esc(r.san)+'</span>',pcName(nk[0].type)+(nk[0].sq?' ('+nk[0].sq+')':'')):
          t('fork','<span class="mono">'+esc(r.san)+'</span>',pcName(at[0].type)+(at[0].sq?' ('+at[0].sq+')':''),pcName(at[1].type)+(at[1].sq?' ('+at[1].sq+')':'')))}
      o.push(t('loses',esc(pv[0]),matTxt(res.delta))+' '+pvText(fen1,pv,6))}
  }else{
    o.push(t('noMat',esc(pv[0]),evalTxt(s1))+' '+pvText(fen1,pv,6));
    var h=heuristic(fen0,mv,col,ply);if(h)o.push(t(h));
  }
  return o;
}
function heuristic(fen0,mv,col,ply){
  var c=new Chess(fen0),king=null;c.board().forEach(function(r,ri){r.forEach(function(p,fi){if(p&&p.type==='k'&&p.color===col)king='abcdefgh'[fi]})});
  if(mv.piece==='p'&&'fgh'.indexOf(mv.from[0])>=0&&king&&'efgh'.indexOf(king)>=0)return 'hKing';
  if(mv.piece==='q'&&ply<16)return 'hQueen';
  if(mv.captured==='p'&&ply<20)return 'hGrab';
  if(ply<16&&'nb'.indexOf(mv.piece)>=0){var home=col==='w'?'1':'8';if(mv.from[1]!==home)return 'hTwice'}
  return null;
}
function explainBest(fen0,best,pv,sBest,col,threat,s0){
  var o=[];
  if(threat&&threat.pv&&threat.pv.length&&wp(threat.s)-wp(-s0)>=10){
    var opp=col==='w'?'b':'w',desc;
    if(threat.s>=9000)desc=t('threatMate');else{var r=outcome(flipTurn(fen0,opp),threat.pv,opp,4);desc=r.delta>=1?t('threatWins',matTxt(r.delta)):t('threatPos')}
    o.push(t('threat',esc(threat.pv[0]),desc,'<span class="mono">'+esc(best)+'</span>'));
  }
  if(sBest>=9000){o.push(t('mateFor','<span class="mono">'+esc(best)+'</span>',mateN(sBest)));return o}
  var line=pv&&pv.length?pv:[best];var r2=outcome(fen0,line,col,6);
  o.push(r2.delta>=1?t('bestWins',esc(best),matTxt(r2.delta),pvText(fen0,line,6)):t('bestKeeps',esc(best),evalTxt(sBest),pvText(fen0,line,6)));
  return o;
}


/* ---------- teacher: name the idea behind a mistake or a good move (fork, pin, undefended piece…), the rule, and the habit ---------- */
var DIRS={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIRS.q=DIRS.b.concat(DIRS.r);
function sqFR(f,r){return f>=0&&f<8&&r>=0&&r<8?'abcdefgh'[f]+(r+1):null}
function sanH(x){return '<b class="mono">'+esc(x)+'</b>'}
function defendedBy(c,sq,col){try{var x=new Chess(flipTurn(c.fen(),col));x.remove(sq);x.put({type:'n',color:col==='w'?'b':'w'},sq);return x.moves({verbose:true}).some(function(m){return m.to===sq})}catch(e){return false}}
function lineTactic(c,sq){
  var p=c.get(sq);if(!p||!DIRS[p.type])return null;var f0='abcdefgh'.indexOf(sq[0]),r0=+sq[1]-1,V=function(q){return q.type==='k'?100:VAL[q.type]};
  for(var i=0;i<DIRS[p.type].length;i++){var d=DIRS[p.type][i],a=null,b=null,f=f0,r=r0;
    while(true){f+=d[0];r+=d[1];var s=sqFR(f,r);if(!s)break;var q=c.get(s);if(!q)continue;
      if(!a){if(q.color===p.color)break;a={sq:s,p:q};continue}
      if(q.color===p.color)break;b={sq:s,p:q};break}
    if(!a||!b)continue;
    if(V(b.p)>V(a.p)&&V(a.p)>=3&&(b.p.type==='k'||V(b.p)>=5))return {k:'pin',a:a,b:b};
    if(V(a.p)>V(b.p)&&V(a.p)>=9&&V(b.p)>=3&&!(b.p.type==='p'))return {k:'skewer',a:a,b:b};
  }
  return null;
}
function capsBy(c,col,exceptSq){var x,o={};try{x=new Chess(flipTurn(c.fen(),col))}catch(e){return o}
  x.moves({verbose:true}).forEach(function(m){if(m.captured&&m.from!==exceptSq&&VAL[m.captured]>=3)o[m.to]=m.from});return o}
function discovered(cB,cA,m){var b=capsBy(cB,m.color,m.from),a=capsBy(cA,m.color,m.to);for(var k in a){if(!b[k])return {sq:k,p:cA.get(k)}}return null}
function joinY(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+(LANG==='es'?' y ':' and ')+a[a.length-1]}
function tgtName(o){return o.type==='k'?pcA('k'):pcA(o.type)+' ('+o.sq+')'}
function mateIn(fen,pv,n,who){var x=new Chess(fen);for(var i=0;i<Math.min(n,pv.length);i++){var m=x.move(pv[i],{sloppy:true});if(!m)return null;if(x.in_checkmate())return m.color===who?{i:i,m:m,c:x}:null}return null}
function isBackRank(x,m){var k=null,col=x.turn();x.board().forEach(function(r,ri){r.forEach(function(p,fi){if(p&&p.type==='k'&&p.color===col)k='abcdefgh'[fi]+(8-ri)})});
  return k&&(k[1]==='1'||k[1]==='8')&&(m.piece==='r'||m.piece==='q')&&m.to[1]===k[1]}
/* Jan 1 (his screenshot: 13.Qb3?, "the recommendations are so weird: leave the pawn, he takes my bishop. Why?"): after …f4 his g3 bishop has no square, the
   engine gives it up and takes b7 on the way, and the app said "in a few moves you lose a pawn" (3 points minus 2 pawns) with the moves in notation. Now
   (1) the loss is named with its pieces ("un alfil a cambio de 2 peones"), (2) a piece that falls where it stands is the reason (trapIn), (3) the capture he
   would play himself is answered ("¿Y exf4? Nxd4 ataca a la vez…", natWhy), (4) the engine's move that lets the piece go says so (dropTx) */
function pcUn(p,n){var es=LANG==='es';if(n>1)return n+' '+(es?{p:'peones',n:'caballos',b:'alfiles',r:'torres',q:'damas'}:{p:'pawns',n:'knights',b:'bishops',r:'rooks',q:'queens'})[p];
  return (es?{p:'un peón',n:'un caballo',b:'un alfil',r:'una torre',q:'la dama'}:{p:'a pawn',n:'a knight',b:'a bishop',r:'a rook',q:'the queen'})[p]}
function netPc(fa,fb,col){var cnt=function(f){var o={w:{p:0,n:0,b:0,r:0,q:0},b:{p:0,n:0,b:0,r:0,q:0}};f.split(' ')[0].split('').forEach(function(x){var l=x.toLowerCase();if(l!==x.toUpperCase()&&l!=='k')o[x===l?'b':'w'][l]++});return o},
    A=cnt(fa),Z=cnt(fb),op=col==='w'?'b':'w',L={},G={},K=['q','r','b','n','p'],m,one='',big=0;K.forEach(function(k){L[k]=A[col][k]-Z[col][k];G[k]=A[op][k]-Z[op][k];if(k!=='p'&&L[k]>0){big+=L[k];one=k}m=Math.min(L[k],G[k]);if(m>0){L[k]-=m;G[k]-=m}});
  [['b','n'],['n','b']].forEach(function(q){m=Math.min(L[q[0]],G[q[1]]);if(m>0){L[q[0]]-=m;G[q[1]]-=m}});   /* a bishop for a knight is an even trade */
  if(K.some(function(k){return L[k]<0||G[k]<0}))return null;   /* somebody promoted: only the points are safe to say */
  var w=function(o){return joinY(K.filter(function(k){return o[k]>0}).map(function(k){return pcUn(k,o[k])}))};return {lost:w(L),got:w(G),one:big===1?one:''}}   /* one = the only piece of his that left the board */
function lossTx(fa,fb,col,d){var n=null;try{n=netPc(fa,fb,col)}catch(e){}return n&&n.lost&&n.got?t('forX',n.lost,n.got):matTxt(d)}
function lineEnd1(fen1,pv,n){var c=new Chess(fen1);for(var i=0;i<n;i++)if(!c.move(pv[i],{sloppy:true}))break;return c.fen()}
/* after his move (fen1) their reply pv[0] attacks a piece of his that falls right there with their next move, in the engine's own best line: {sq, type, rep, his (what he does instead), out (a safe square to go to, if there is one)} */
function trapIn(fen1,pv,col){try{if(!pv||pv.length<3)return null;var c=new Chess(fen1),r=c.move(pv[0],{sloppy:true});if(!r||r.captured||c.in_check())return null;
  var f=c.fen(),d=new Chess(f),h=d.move(pv[1],{sloppy:true}),k=h&&d.move(pv[2],{sloppy:true});if(!k||!k.captured||VAL[k.captured]<3)return null;
  var q=k.to;if(k.to===h.to){if(h.to!==r.to||!h.captured||VAL[h.piece]<3)return null;q=h.from}   /* or it takes the attacker on its way out */
  var p=c.get(q);if(!p||p.color!==col||p.type!==k.captured||seeJ(new Chess(nullFen(f)),q)<2)return null;
  if(seeJ(new Chess(flipTurn(fen1,r.color)),q)>=2)return null;   /* it was hanging before their reply: another reason */
  var out=null;c.moves({square:q,verbose:true}).forEach(function(m){if(out||m.captured)return;var x=new Chess(f);x.move(m.san);if(seeJ(x,m.to)<=0)out=m.san});
  var nat=null;c.moves({verbose:true}).forEach(function(m){if(m.to===r.to&&m.captured&&(!nat||VAL[m.piece]<VAL[nat.piece]))nat=m});
  return {sq:q,type:p.type,rep:r.san,his:h.san,hisCap:h.captured||'',out:out,nat:nat&&nat.san!==h.san?nat.san:'',f:f}}catch(e){return null}}
/* the same seen on the board only, when the engine's line trades the piece evenly and loses later: attacked by their answer, no square to go to */
function trapGeo(fen1,pv,col){try{var c=new Chess(fen1),r=pv&&pv[0]&&c.move(pv[0],{sloppy:true});if(!r||r.captured||c.in_check())return null;var f=c.fen(),n=new Chess(nullFen(f)),z=new Chess(fen1),T=null;
  attacked(c,r.to,col).forEach(function(a){if(!a.sq||a.type==='k'||T&&VAL[T.type]>=VAL[a.type]||seeJ(n,a.sq)<2||seeJ(z,a.sq)>=2)return;
    if(c.moves({square:a.sq,verbose:true}).some(function(m){if(m.captured)return false;var x=new Chess(f);x.move(m.san);return seeJ(x,m.to)<=0}))return;T={sq:a.sq,type:a.type,rep:r.san,f:f,out:null}});
  if(!T)return null;var nat=null;c.moves({verbose:true}).forEach(function(m){if(m.to===r.to&&m.captured&&(!nat||VAL[m.piece]<VAL[nat.piece]))nat=m});T.nat=nat&&nat.san!==pv[1]?nat.san:'';return T}catch(e){return null}}
/* the capture he would play himself: what they answer (one look, asked for while the game goes on). w = the alarm */
function natWhy(w,me){var T=w.tr,L=[];if(!T)return;
  if(T.nat)L.push(analyse(T.f,900).then(function(a){var c=new Chess(T.f);if(!c.move(T.nat,{sloppy:true}))return;return analyse(c.fen(),900).then(function(r){if(!a||!r||!r.pv||!r.pv[0]||a.s+r.s<60)return;
    var y=new Chess(c.fen()),z=y.move(r.pv[0],{sloppy:true}),two=z?attacked(y,z.to,me).filter(function(q,i,L){return L.findIndex(function(v){return v.sq===q.sq})===i}):[],o=two.length>=2?{k:'fork',txt:t('tFork',sanH(z.san),joinY(two.map(tgtName)))}:teachBad(T.f,T.nat,r.pv,me);if(!o||o.k==='material'||o.k==='king'||o.k==='trapped')return;var x=lnW(o).h;w.natTx=t('natQ',sanH(T.nat),x)})}));
  var b=w.pre&&w.pre.pv&&w.pre.pv[0];if(b&&cl0(b)!==cl0(w.san))L.push((function(){var c=new Chess(w.fen);if(!c.move(b,{sloppy:true})||!c.move(T.rep,{sloppy:true}))return null;return analyse(c.fen(),900).then(function(r){if(!r||!r.pv||!r.pv[0])return;
    var m=new Chess(c.fen()).move(r.pv[0],{sloppy:true});if(m&&m.from===T.sq&&!m.captured&&r.s>=w.sb-120)w.exTx=t('exitTx',sanH(T.rep),gPc(T.type,true),sanH(m.san))})})());
  w.pend=Promise.all(L.filter(Boolean)).catch(function(){}).then(function(){w.pend=null})}
/* no reason with their first answer: a double attack a move or two later in the same line ("f4, and then Nxd4 hits your queen and your bishop") */
function forkLater(fen1,san,pv,me){try{var c=new Chess(fen1);for(var i=0;i<Math.min(5,pv.length);i++){var m=c.move(pv[i],{sloppy:true});if(!m)return '';if(i<2||m.color===me)continue;
  var n=new Chess(nullFen(c.fen())),L=attacked(c,m.to,me).filter(function(q,k,A){return q.sq&&A.findIndex(function(v){return v.sq===q.sq})===k&&(VAL[q.type]>VAL[m.piece]||seeJ(n,q.sq)>=2)});
  if(L.length>=2&&seeJ(c,m.to)<=0)return t('alFork2',sanH(san),sanH(pv[0]),sanH(m.san),joinY(L.map(function(q){return gPc(q.type,true)+' ('+q.sq+')'})))}}catch(e){}return ''}
/* in a line that loses: his move m leaves a piece that was already falling, and they take it next */
function dropTx(before,m,next,me){try{if(!m||m.color!==me||!next)return '';var c=new Chess(before.fen());c.move(m.san);var k=c.move(next,{sloppy:true});if(!k||!k.captured||VAL[k.captured]<3||(k.to===m.to&&(!m.captured||VAL[m.captured]>=VAL[m.piece])))return '';var q=k.to===m.to?m.from:k.to;   /* the piece itself takes something on its way out */
  if(seeJ(new Chess(nullFen(before.fen())),q)<2)return '';var P=gPc(k.captured,true);P=P.charAt(0).toUpperCase()+P.slice(1);return m.captured?t('gDropT',P,q,pcUn(m.captured,1)):t('gDropN',P,q)}catch(e){return ''}}
/* why `san` (by col, from fen0) is bad; pv = the opponent's best answer line */
function teachBad(fen0,san,pv,col){
  var c0=new Chess(fen0),opp=col==='w'?'b':'w',mv=c0.move(san,{sloppy:true});if(!mv)return null;var fen1=c0.fen();pv=pv||[];
  var mt=mateIn(fen1,pv,5,opp);if(mt)return {k:isBackRank(mt.c,mt.m)?'backrank':'mate',txt:t('tMate',sanH(san),pvText(fen1,pv,mt.i+1))};
  if(!pv.length)return null;
  var c1=new Chess(fen1),r=c1.move(pv[0],{sloppy:true});if(!r)return null;
  if(mv.captured&&r.to===mv.to&&VAL[mv.piece]>VAL[mv.captured])return {k:'badtrade',txt:t('tBadTrade',sanH(san),pcA(mv.captured),pcA(mv.piece),sanH(r.san))};
  /* Dec 2 (his screenshot: "Rxd8+ — the rook was left on d8 with no defence, Rxd8 wins it for free" — it was a rook trade): a move that
     captured something worth at least as much as itself and is simply taken back is a trade, not a gift; the reason is looked for elsewhere */
  var trade=!!(mv.captured&&r.to===mv.to&&VAL[mv.captured]>=VAL[mv.piece]);
  if(r.captured&&VAL[r.captured]>=1&&!trade){var re=canTake(c1,r.to);
    if(!re){
      if(r.to!==mv.to&&defendedBy(new Chess(fen0),r.to,col)&&!defendedBy(new Chess(fen1),r.to,col)){
        var wasDef=false;try{var y=new Chess(flipTurn(fen0,col));y.remove(r.to);y.put({type:'n',color:opp},r.to);wasDef=y.moves({square:mv.from,verbose:true}).some(function(z){return z.to===r.to})}catch(e){}
        return {k:'leftdef',txt:wasDef?t('tLeftDef',pcA(mv.piece),mv.from,pcA(r.captured),r.to,sanH(r.san)):t('tBlocked',sanH(san),pcA(r.captured),r.to,sanH(r.san))}}
      if(r.to===mv.to)return {k:'hanging',txt:t('tHangMoved',sanH(san),pcA(mv.piece),mv.to,sanH(r.san))};
      return {k:'hanging',txt:t('tHang',pcA(r.captured),r.to,sanH(r.san))}}
    if(VAL[r.captured]-VAL[r.piece]>=2)return {k:'material',txt:t('tTakesBig',sanH(r.san),pcA(r.captured),pcA(r.piece))};
  }
  var atS={},at=attacked(c1,r.to,col).filter(function(x){var k=x.sq||x.to||JSON.stringify(x);if(atS[k])return false;atS[k]=1;return true});   /* Dec 28: a pawn that captures and promotes named the same rook four times */
  if(at.length>=2)return {k:'fork',txt:t('tFork',sanH(r.san),joinY(at.map(tgtName)))};
  var lt=lineTactic(c1,r.to);if(lt&&lt.a.p.color===col)return {k:lt.k,txt:t(lt.k==='pin'?'tPin':'tSkewer',sanH(r.san),pcA(lt.a.p.type),lt.a.sq,pcA(lt.b.p.type))};
  var dc=discovered(new Chess(fen1),c1,r);if(dc&&dc.p&&dc.p.color===col)return {k:'discovered',txt:t('tDisc',sanH(r.san),pcA(dc.p.type),dc.sq)};
  var tr=trapIn(fen1,pv,col);if(tr){var on=outNet(fen0,fen1,pv,col,4),np=null;if(on.delta<=-1){try{np=netPc(fen0,lineEnd1(fen1,on.pv,on.n),col)}catch(e){}
    if(np&&np.one===tr.type&&np.lost===pcUn(tr.type,1))return {k:'trapped',tr:tr,txt:t(tr.out?'tTrapF':'tTrapN',sanH(tr.rep),gPc(tr.type,true),tr.sq,np&&np.got?t('trFor',np.got):t('trAll'))}}}
  if(mv.piece==='p'&&'fgh'.indexOf(mv.from[0])>=0){var kc=new Chess(fen0),ks=null;kc.board().forEach(function(rw,ri){rw.forEach(function(p,fi){if(p&&p.type==='k'&&p.color===col)ks='abcdefgh'[fi]})});
    if(ks&&'fgh'.indexOf(ks)>=0)return {k:'king',txt:t('tKing',sanH(san),pvText(fen1,pv,4))}}
  var o=outNet(fen0,fen1,pv,col,4);if(o.delta<=-1)return {k:'material',txt:t('tMaterial',sanH(san),lossTx(fen0,lineEnd1(fen1,o.pv,o.n),col,o.delta),pvText(fen1,o.pv,o.n))};
  return null;
}
/* why the line pv (starting with col's move from fen0) is good */
function teachWin(fen0,pv,col){
  if(!pv||!pv.length)return null;var opp=col==='w'?'b':'w';
  var mt=mateIn(fen0,pv,5,col);if(mt)return {k:isBackRank(mt.c,mt.m)?'backrank':'mate',txt:t('tWinMate',pvText(fen0,pv,mt.i+1))};
  var c0=new Chess(fen0),c1=new Chess(fen0),m=c1.move(pv[0],{sloppy:true});if(!m)return null;
  if(m.captured&&VAL[m.captured]>=1&&!canTake(c1,m.to))return {k:'free',txt:t('tWinFree',pcA(m.captured),m.to,sanH(m.san))};
  var at=attacked(c1,m.to,opp);if(at.length>=2)return {k:'fork',txt:t('tWinFork',sanH(m.san),joinY(at.map(tgtName)))};
  var lt=lineTactic(c1,m.to);if(lt&&lt.a.p.color===opp)return {k:lt.k,txt:t(lt.k==='pin'?'tWinPin':'tWinSkewer',sanH(m.san),pcA(lt.a.p.type),lt.a.sq,pcA(lt.b.p.type))};
  var dc=discovered(c0,c1,m);if(dc&&dc.p&&dc.p.color===opp)return {k:'discovered',txt:t('tWinDisc',sanH(m.san),pcA(dc.p.type),dc.sq)};
  if(m.captured&&VAL[m.captured]-VAL[m.piece]>=2)return {k:'free',txt:t('tWinFree',pcA(m.captured),m.to,sanH(m.san))};
  var o=outcome(fen0,pv,col,5);if(o.delta>=2)return {k:'material',txt:t('tWinMat',sanH(m.san),matTxt(o.delta),pvText(fen0,pv,5))};
  return null;
}
function esFix(x){return LANG==='es'?x.replace(/(^|[\s(>])([dD])e el /g,'$1$2el ').replace(/(^|[\s(>])([aA]) el /g,'$1$2l '):x}
function fold(title,html){return html?'<details class="fold"><summary>'+title+'</summary>'+html+'</details>':''}
function teachBox(o,lead){
  if(!o||!CONCEPT[o.k])return '';if(cur&&!cur.gk)cur.gk=o.k;var C=CONCEPT[o.k],x=esFix(o.txt.charAt(0).toUpperCase()+o.txt.slice(1));
  S.cseen=S.cseen||{};var n=S.cseen[o.k]=(S.cseen[o.k]||0)+1,rule='<b>'+t('tRule')+':</b> '+esc(tt(C.rule));
  return '<div class="teach"><div class="teachT">'+esc(tt(C.t))+'</div><p>'+(lead?lead+' ':'')+x+'</p>'+(n<=2?'<p class="small">'+rule+'</p>':'')+'<p class="small"><b>'+t('tHabit')+':</b> '+esc(tt(C.habit))+'</p>'+(n>2?'<details class="fold"><summary>'+t('tRule')+'</summary><p class="small">'+esc(tt(C.rule))+'</p></details>':'')+'</div>';
}
/* which mistakes can be seen within a move or two (lose: punished in ≤3 plies; win: the best move wins in ≤3 plies); the rest is "deep" and left out of practice */
function punishedJS(fen,moves,col,n){var c=new Chess(fen),b0=bal(c,col);for(var i=0;i<Math.min(n,moves.length);i++){var m=c.move(moves[i],{sloppy:true});if(!m)break;if(c.in_checkmate())return c.turn()===col;if(c.turn()===col&&attacked(c,m.to,col).length>=2)return true}return bal(c,col)-b0<=-2}
function winsJS(fen,moves,col,n){var c=new Chess(fen),b0=bal(c,col);for(var i=0;i<Math.min(n,moves.length);i++){var m=c.move(moves[i],{sloppy:true});if(!m)break;if(c.in_checkmate())return c.turn()!==col;if(c.turn()!==col&&attacked(c,m.to,c.turn()).length>=2)return true}return bal(c,col)-b0>=2}
function visOf(c){
  if(c.vis)return c.vis;
  try{var b=new Chess();(c.line||[]).forEach(function(m){b.move(m,{sloppy:true})});var f=b.fen(),col=c.side;
    if(c.kind==='mine'){var b1=new Chess(f);if(!b1.move(c.played,{sloppy:true}))return c.vis='deep';var f1=b1.fen();
      if(punishedJS(f1,c.pvBad||[],col,3))return c.vis='lose';
      var bb=new Chess(f1);(c.pvBad||[]).slice(0,3).forEach(function(m){bb.move(m,{sloppy:true})});if(bal(bb,col)-bal(new Chess(f),col)<=-2)return c.vis='lose';
      return c.vis=winsJS(f,c.pvBest||[],col,3)?'win':'deep'}
    return c.vis=winsJS(f,c.pvBest||[],col,3)?'win':'deep'}catch(e){return c.vis='deep'}
}

/* Nov 25 ("I don't like when the board or something moves"): on phones the question line above the board is replaced by the verdict
   once answered; the verdict keeps the question's height so the board stays exactly where it was */
(function(){var lastPH=0;function lock(){var tb=$('trBody'),fb=$('fb'),pr=$('prompt');if(!tb||!fb||!pr)return;
  if(innerWidth>979){fb.style.minHeight='';return}
  if(tb.classList.contains('answered'))fb.style.minHeight=lastPH?Math.min(140,lastPH)+'px':'';/* capped: a tall demo prompt once left a 215 px gap */else{fb.style.minHeight='';if(pr.offsetHeight)lastPH=pr.offsetHeight}}
  function init(){var tb=$('trBody'),pr=$('prompt');if(!tb||!pr)return setTimeout(init,200);
    new MutationObserver(lock).observe(tb,{attributes:true,attributeFilter:['class']});
    /* Dec 1 ("everything is moving"): the prompt's height is also taken whenever its content changes (the ResizeObserver alone could miss
       the last change before the answer hides it), so the verdict gets the question's real height */
    new MutationObserver(function(){if(!tb.classList.contains('answered')&&pr.offsetHeight)lastPH=pr.offsetHeight}).observe(pr,{childList:true,subtree:true,characterData:true});
    if(window.ResizeObserver)new ResizeObserver(function(){if(!tb.classList.contains('answered')&&pr.offsetHeight)lastPH=pr.offsetHeight}).observe(pr)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()})();
/* ---------- spaced repetition ---------- */
function gradeObj(o,ok){if(cur&&cur.re)return;   /* «Otra vez»: a repeat never changes what was counted the first time */
  if(ok){o.box=Math.min(6,(o.box||0)+1);o.due=now()+DAYS[o.box]*864e5-36e5}
  else{o.lapses=(o.lapses||0)+1;o.box=1;o.due=now()+20*36e5}   /* Nov 19: was 10 min — he remembered the answer instead of understanding it; now ~tomorrow */
  o.reps=(o.reps||0)+1;o.last=ok?1:0;save();
}
/* a card worth practising: visible within a move or two, and (own mistakes) from a position that was still playable —
   if the best move still leaves him clearly lost (below −1.0), there is nothing to learn there */
/* Nov 23 (he was asked to judge a forced move — the only legal reply to a check — and told it was 'a mistake'): a position is an
   exercise only if there is a real choice: not in check with 3+ legal moves (cached per FEN) */
/* Dec 26 (iPhone simulator: "Empezar" took 3 s): the drills check whole banks before the first position (¿Está segura? 2,700, ¿Qué quiere él? 850).
   tools/notas.js answers it ahead for every bank and base card → reales.js (REALES = {si, no}: 5-character hashes of the first 4 FEN fields); a
   position that is not there is computed as before */
var RC={},RB=null;function h30(k){var h=2166136261,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',o='';for(var i=0;i<k.length;i++)h=Math.imul(h^k.charCodeAt(i),16777619);h=h>>>2;for(i=0;i<5;i++){o+=A[h&63];h>>>=6}return o}
function realKnown(fen){if(!RB){RB=[new Set(),new Set()];[(window.REALES||{}).no,(window.REALES||{}).si].forEach(function(s,k){for(var i=0;s&&i<s.length;i+=5)RB[k].add(s.substr(i,5))})}
  var h=h30(fen.split(' ').slice(0,4).join(' '));return RB[1].has(h)?true:RB[0].has(h)?false:null}
function realChoice(fen){if(RC[fen]!=null)return RC[fen];var kn=realKnown(fen);if(kn!=null)return RC[fen]=kn;var ok=false;try{var c=new Chess(fen);if(!c.in_check()){
  /* Dec 26: piece by piece until 3 moves are found — chess.js writes the notation of every move, and that is the slow part ('¿Qué quiere él?' checks
     all its positions before the first one: 0.8 s on a Mac, seconds on a phone) */
  var n=0,bd=c.board(),us=c.turn();for(var i=0;i<8&&n<3;i++)for(var j=0;j<8&&n<3;j++){var q=bd[i][j];if(q&&q.color===us)n+=c.moves({square:'abcdefgh'[j]+(8-i)}).length}ok=n>=3}}catch(e){}return RC[fen]=ok}
/* real-choice check from the position stored in the card id (first 4 FEN fields; only the en-passant field can differ):
   replaying every card's game with chess.js on each call made the home screen take ~9 s to draw (Nov 27) */
/* Dec 26: the answer depends only on the position in the id, so it is kept between starts (it cost 0.3 s of every start) */
var UCC={},UCS=null,UCT=0;function cardChoice(c){var k=c.id||'';if(!k)return realChoice(fenOf(c.line));if(UCC[k]!=null)return UCC[k];
  if(!UCS){try{UCS=JSON.parse(localStorage.getItem('taller-aperturas.cc'))||{}}catch(e){UCS={}}}
  var hk=hkey(k);if(UCS[hk]!=null)return UCC[k]=!!UCS[hk];
  var f=k.indexOf('P|')===0?k.slice(2):k.split('|')[0],ok=f.split(' ').length===4?realChoice(f+' 0 1'):realChoice(fenOf(c.line));
  UCS[hk]=ok?1:0;if(!UCT)UCT=setTimeout(function(){UCT=0;try{localStorage.setItem('taller-aperturas.cc',JSON.stringify(UCS))}catch(e){}},1500);
  return UCC[k]=ok}
/* Dec 26: Nxf7 / Bxf7+ (or on f2) answered by the king in the opening is THEIR GAMBIT, not "your opponent made a mistake": out of Castiga */
function gambSac(c){var L=c.line||[],m=L[L.length-1]||c.oppMove||'';return c.kind==='punish'&&L.length<=18&&/^[NB]xf[27]/.test(m)&&/^Kxf[27]/.test(c.best||'')}
/* v528: two of his 'mistakes' that were not (checked 12 s per move: he was still more than 6 points up) */
/* v529 ("you say I lose a pawn, but it is 4, 5, 6 moves later, all over the board; my opponents don't see that"): cards whose punishment is not there
   within two of their moves (a pawn) or three (two points or more) are out too — the rule of tools/visible.py */
var NOTERR={'8/3k1p1P/4pb2/8/2K5/7r/5R2/8 b - -|Rxh7':1,'r2qk2r/pp1n1ppp/8/1BpPPp2/1n3B2/4P3/PP3PPP/R2QK2R w KQkq -|a3':1,'r1bqr1k1/pp4pp/2pb4/3n1pN1/2QP4/6P1/PPP2P1P/RNB2RK1 b - -|b5':1,'4r1k1/6p1/R3p1Qp/3p3P/2pP1P2/p3P2q/P7/5K2 w - -|Qg2':1,'r1b1k2N/pp2b1pp/2n1p3/1B1p4/3Pnq2/2P5/PP3PPP/RN1QK2R w KQq -|Bxc6+':1,'2kr3r/1pq5/2b1p3/p2pPp2/2P2N2/1P2P1Q1/P5P1/2R2RK1 b - -|Qxe5':1,'r3k2r/pp3ppp/1qn1pn2/3p2B1/1b1P4/2N2Q1P/PPP2PP1/1R2KB1R b Kkq -|Bxc3+':1,'rnb2rk1/pppq1ppp/3p2n1/2b1P1B1/4P3/2N2N2/PPP1BPPP/R2QK2R w KQ -|Bb5':1,'2r1k2r/p1qnbppp/2p1p3/1p2PbN1/3PN3/1P1BP3/P1Q3PP/R4RK1 b k -|Bxg5':1,'2b3r1/8/2nk4/pBNpppbP/3P1Np1/2P3P1/P4KP1/7R w - -|Ng6':1};
function usable(c){if(c&&NOTERR[c.id])return false;return !c.hide&&!gambSac(c)&&visOf(c)!=='deep'&&!(c.kind==='mine'&&(c.s0||0)<-100)&&(!c.line||cardChoice(c))}
function cardsOf(kind){return Object.keys(S.cards).map(function(k){return S.cards[k]}).filter(function(c){return c.kind===kind&&usable(c)})}
function prio(c){return (c.rep?1e6:0)+(c.kind==='punish'?(c.mat>=1?2e5:0)+(c.missed?1e5:0):(c.trap?2e5:0)+(c.sev==='blunder'?1e5:0))+(c.count||1)*5e4+(c.date||0)/1e5}
function dueList(kind,onlyRep){var sn=seenView(),rec=now()-20*36e5;
  return cardsOf(kind).filter(function(c){return (c.due||0)<=now()&&(!onlyRep||c.rep)}).map(function(c){return {c:c,k:((sn[c.id]||0)>rec?100:0)+((c.reps||0)>0?0:10)-Math.min(9,prio(c)/10)+Math.random()*4}})
    .sort(function(a,b){return a.k-b.k}).map(function(x){return x.c})}
/* Nov 25 ("I do the same mistakes over and over instead of continuing; if I did it right, move on"): his 7 'Mis errores' cards today were
   all reviews of cards he had already solved, while 15 were never tried — due reviews used to come before new ones. Now the queue is:
   cards he got WRONG last time (back after ~20 h) -> cards never tried (most important first) -> only then reviews of solved cards.
   'todo' = not solved yet (never tried or wrong last time): solving one takes it off the count at once. */
/* Nov 30 ("I already did the mistakes and punish exercises and I keep getting the same exercises, the same games, over and over"): with
   his real progress, 'Castiga' offered 24 = 14 new + 10 he had missed (back every ~20 h), many from games he had already practised. Now:
   NEW cards first, then the ones he missed (back after 3 days, not 20 h), never more than 2 cards of one game per session, and reviews of
   cards he already solved only when he asks for them (a button on the 'nothing left' card). */
/* Nov 30, later ("I've been doing the same exercises over and over in Mis errores and Castiga. If I don't have more, okay, but stop it:
   I don't even analyse, I already know the answer"): every card is shown ONCE. S.cdone {cardId: time} = shown anywhere (the tiles, the
   daily, Game mode, Tus partidas, the judge drill), synced and merged as a union, so the installed app and the browser agree. The tiles
   and the daily only offer cards never shown; everything else waits in "Repasar los que ya hiciste", which he opens only if he wants. */
function cardShown(c){if(!c||!c.id)return;S.cdone=S.cdone||{};S.cdone[c.id]=now()}
function isDone(c){if((c.reps||0)>0||(S.cdone&&S.cdone[c.id]))return true;var p=posOf(c.id);return !!(p&&seenView()[p])}   /* Dec 10: a card whose position he already saw in a drill (¿Algo gratis?, ¿Qué responde él?…) counts as done */
function notDoneFirst(arr){var cd=S.cdone||{};return arr.map(function(c){var t=cd[c.id]||((c.reps||0)>0?1:0);return {c:c,k:t?1e13+t:Math.random()}}).sort(function(a,b){return a.k-b.k}).map(function(o){return o.c})}
/* Nov 30, third message ("how else can I tell you: you show me the same exercises over and over; look at my real data"): his synced data
   has 673 card answers for ~175 usable cards, and the same positions were also served by Game mode, Tus partidas and the judge drill
   without counting. So, once per device: every card that exists now counts as shown. Only cards from games analysed after this appear. */
function markAllDone(){if(S.cdoneAll||!S.cards||!Object.keys(S.cards).length)return;S.cdone=S.cdone||{};var t=now();['mine','punish'].forEach(function(k){cardsOf(k).forEach(function(c){if(!S.cdone[c.id]&&!c.rc)S.cdone[c.id]=t})});S.cdoneAll=1}   /* c.rc = checked/added on Nov 30 from his recent games: those stay new */
function seedCdone(){S.cdone=S.cdone||{};Object.keys(S.seen||{}).forEach(function(k){var id=k.indexOf('j:')===0?k.slice(2):k;if(S.cards[id]&&!S.cdone[id])S.cdone[id]=S.seen[k]})}
/* Dec 25 ("I have 1 or 2 mistakes, I do them, then 1 or 2 new ones appear, I do those, and then one again — it's weird"). Replayed with his
   real progress: Castiga 8 → 1 → 1 → 0. Three causes: (1) cards of the same game moment (≤ 5 plies apart) were hidden until the first one was
   done, then came back one by one → once one is done, its neighbours count as done; (2) the tile counted every card but a session took at
   most 2 per game → the session is the whole list; (3) while new games are being analysed, their cards trickled in → they wait (HOLDG, this
   visit only) until the last pending game is ready and show up together. So the number on the tile = the session, and after it, ✓ */
var HOLDG={};
function cardG(c){return (c.games||['?'])[0]}
function cardQueue(kind,withRev){var cs=cardsOf(kind),dn={},hold=Object.keys(S.pend||{}).length?HOLDG:{};
  cs.forEach(function(c){if(isDone(c)){var g=cardG(c);(dn[g]=dn[g]||[]).push((c.line||[]).length)}});
  var nw=cs.filter(function(c){var g=cardG(c),n=(c.line||[]).length;return !isDone(c)&&!hold[g]&&!(dn[g]||[]).some(function(m){return Math.abs(m-n)<=5})}).sort(function(a,b){return prio(b)-prio(a)+(Math.random()-.5)*5e4});
  var rev=withRev?cs.filter(isDone).sort(function(a,b){return (a.last===1?1:0)-(b.last===1?1:0)||Math.random()-.5}):[];   /* missed ones first */
  return nw.concat(rev)}
function counts(kind){var cs=cardsOf(kind),due=0,nw=0,todo=0;cs.forEach(function(c){if((c.reps||0)===0)nw++;else if((c.due||0)<=now())due++;if(c.last!==1)todo++});return {due:due,nw:nw,all:cs.length,todo:todo}}

/* repertoire */
function lineId(op,i){return op+':'+i}
function repState(id){return S.rep[id]||(S.rep[id]={box:0,due:0})}
function repLines(op){return REP[op].lines.map(function(l,i){return {op:op,i:i,l:l,id:lineId(op,i),st:S.rep[lineId(op,i)]}}).filter(function(x){return !x.l.off})}   /* off = retired line (Nov 23: line london:4 replaced by the O-O-O attack) */
function allLines(){var o=[];Object.keys(REP).forEach(function(k){o=o.concat(repLines(k))});return o}
function lineDue(x){return !x.st||(x.st.due||0)<=now()}

/* ---------- daily ---------- */
/* dates are local 'YYYY-MM-DD' (zero-padded, so they sort as text). Old builds wrote '2026-11-9', which compared as later than '2026-11-10'. */
function dkey(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function padKey(s){if(!s)return '';var p=String(s).split('-');return p.length===3?p[0]+'-'+('0'+p[1]).slice(-2)+'-'+('0'+p[2]).slice(-2):s}
function today(){return dkey(new Date())}
function yesterday(){var d=new Date();d.setDate(d.getDate()-1);return dkey(d)}
/* streak = consecutive days with the daily session finished, counted back from today (or yesterday if today is not done yet) */
/* Dec 1 ("maybe a card with the streak of the weak spots too"): days a 'Arregla tus errores' session was finished, synced */
function runN(D){D=D||{};var d=new Date();if(!D[dkey(d)])d.setDate(d.getDate()-1);var n=0;while(D[dkey(d)]){n++;d.setDate(d.getDate()-1)}return n}
/* Dec 6 ("a streak in Aprende planes too"): days a plans session was finished to the end (Terminar never counts), synced */
function pstreakN(){return runN(S.pdays)}
function wstreakN(){var D=S.wdays||{},d=new Date();if(!D[dkey(d)])d.setDate(d.getDate()-1);var n=0;while(D[dkey(d)]){n++;d.setDate(d.getDate()-1)}return n}
function streakN(){var D=S.days||{},d=new Date();if(!D[dkey(d)])d.setDate(d.getDate()-1);var n=0;while(D[dkey(d)]){n++;d.setDate(d.getDate()-1)}return n}
function syncStreak(){S.streak={n:streakN(),last:Object.keys(S.days||{}).sort().pop()||''}}
function buildToday(n){
  n=n||1;
  var lines=allLines().filter(lineDue).sort(function(a,b){
    var ak=a.l.kind!=='main'?1:0,bk=b.l.kind!=='main'?1:0;var an=a.st?1:0,bn=b.st?1:0;
    return (an-bn)||((a.st&&a.st.box||0)-(b.st&&b.st.box||0))||(bk-ak)});
  var trapL=lines.filter(function(x){return x.l.kind!=='main'})[0];
  var pickL=[];if(trapL)pickL.push(trapL);lines.forEach(function(x){if(pickL.length<2&&pickL.indexOf(x)<0)pickL.push(x)});
  var mine=dueList('mine',true).filter(function(c){return !isDone(c)});if(mine.length<4)mine=mine.concat(cardQueue('mine').filter(function(c){return mine.indexOf(c)<0}));
  /* weak-spot themes are trained on their own screen: keep the daily different */
  var wtop=weakRank().filter(function(x){return x.k!=='calc'}).slice(0,2).map(function(x){return x.k});mine=mine.filter(function(c){return wtop.indexOf(cardWk(c))<0});
  var pun=dueList('punish',true).filter(function(c){return c.mat>=1&&!isDone(c)});if(pun.length<2)pun=pun.concat(cardQueue('punish').filter(function(c){return pun.indexOf(c)<0}));
  var idea=IDEAS.filter(function(x){var s=S.ideas[x.id];return !s})[0]||IDEAS.filter(function(x){var s=S.ideas[x.id];return s&&(s.due||0)<=now()})[0];
  var L=function(x){return x?{t:'line',op:x.op,i:x.i}:null},C=function(c){return c?{t:'card',id:c.id}:null};
  var seen=seenLines(),nq=seen.length>=3?seen[Math.floor(Math.random()*seen.length)]:null;
  var cl=curLesson(),pz=lessonItems(cl,3),rv=reviewPuz(1);pz=pz.concat(rv);
  /* second front: the current lesson of another unit (mates, combinations, endgames…), rotating by day */
  var ou=CURSO.units.filter(function(u){return u.id!==cl.unit}),u2=ou[(new Date().getDate()+(n||1))%ou.length],ls2=CURSO.lessons.filter(function(l){return l.unit===u2.id}),
      cl2=ls2.filter(function(l){return lessonProg(l).pct<.6})[0]||ls2[0],pz2=lessonItems(cl2,1);
  var grab=function(arr){var x=arr.shift();if(x&&x.t==='theory'){var y=arr.shift();return y?[x,y]:[x]}return x?[x]:[]};
  var P=function(i){return pz[i]||null};
  var vis=['game','flash','defend','rush'],basics=['coord','nota','sqname'],dd=new Date().getDate(),dr=vis[(dd+n-1)%4];
  var weak=coachStats().weak,wk=weak?weak.k:'',extra=wk==='aMine'?C(mine[3]):wk==='aPuz'?(reviewPuz(2)[1]?reviewPuz(2)[1]:null):wk==='aLine'?L(pickL[1]):wk==='aDrill'?{t:'drill',f:vis[(dd+n+1)%4]}:null;
  var qz=QUIZ.filter(function(q){var s=S.quiz[q.id];return !s||(s.due||0)<=now()})[0];
  var cs=curStrat(),pl=cs?stratItems(cs.id,1):[];var vq=VOCAB.filter(function(q){var s=S.quiz[q.id];return !s||(s.due||0)<=now()})[0];
  /* a bit of everything, never more than ~10 minutes: mini-drills of 2-5 positions + openings + his mistakes + punish + one concept.
     Trimmed from the end (least important last) using his own timings. */
  var o=(n-1)*2,rot=[qz?{t:'quiz',id:qz.id}:null,pl[0],vq?{t:'quiz',id:vq.id}:null,nq?{t:'name',op:nq.op,i:nq.i}:null,idea?{t:'idea',id:idea.id}:null].filter(Boolean),r1=rot[(dd+n)%Math.max(1,rot.length)]||null;
  var speed=(dd+n)%2?{t:'drill',f:'flash',n:3}:{t:'drill',f:'rush',n:3};
  var pzA=pz.slice(),g1=grab(pzA),g2=grab(pz2);
  /* Nov 19 review of his games (341 since Oct 1): simple one-move blunders went down (25% -> 17% of blunders), but 70% of what is left
     are 2-3-move tactics, mostly with checks, made with 5+ minutes on the clock, and 1/3 of losses are on time. His opening scores are fine
     and he gets 100% of lines and 90% of puzzles right. So the daily is now: calculation first, the opponent's checks (Defense),
     punish cards (forcing lines for him; the biggest backlog), Game mode, his own mistakes; openings and concepts only every other day.
     Coordinates/notation/flash are dropped from the daily (he has them; still in Aprender). Weak themes stay on the weak-spots screen. */
  var po=(n-1)*2;
  /* Nov 19: he wants the notation drill back in the daily ("it's good for me, I like it"): notation every day + coordinates or square names
     rotating; the course lesson puzzle moved to its own home button (courseItems) */
  var bas=dd%2?'coord':'sqname';
  /* Nov 25 ("the daily and the weak spots have the same exercises, calculation and all that — it's doing the same thing twice"):
     one simple rule. DAILY = only YOUR chess: your games (mistakes, punish, good moves, winning positions) and your openings.
     WEAK SPOTS = only NEW positions from the puzzle bank (calculation, Game mode, Defense, counting, judging, pins, sacrifices, themes). */
  if(wk==='aDrill')extra=null;
  var cvf=dd%2?'convfast':'conv',cvi=window.CONV?[{t:'drill',f:cvf,n:2}]:[];
  var sfi=window.SAFE?[{t:'drill',f:'safe',n:12}]:[];   /* Nov 28: the safety check opens every daily */
  /* Nov 28 ("should we do fewer different things and concentrate on the basics — the vast majority of my mistakes?"): yes. For now the
     daily is ONE habit: the safety check, twice (12 + 12 positions from his games), with 2 of his own mistakes in between and an opening
     line every other day. Everything else stays in Aprender / weak spots for when he wants it. (Old mix: git history, daily v:23.) */
  /* later the same day ("those concepts go out of my mind when I'm playing… they need to become automatic"): the second safety round
     became a game with the alarm — the habit drilled, then used for 10 moves in a row */
  var mq=spreadCards(cardQueue('mine').filter(function(c){return c.last!==1})),al=window.SAFE?[{t:'alarm',n:15}]:[],cvw=window.CONV?[{t:'keep'}]:[];   /* + his #1 mistake: a won game slipping away */
  var frd=window.FREE?[{t:'drill',f:'free',n:6}]:[];   /* + his pieces' control: a free piece he could take */
  /* Dec 1 ("the daily session and practising the weak spots are basically the same — what's the point of both?"): they were (safety check,
     free pieces, keep-the-advantage, the alarm game in both). One rule again, with NO shared exercise type:
       DAILY      = YOUR chess: the new mistakes and punish moments of your games, positions where you found the only good move, your openings
                    (opening exercises, punish in the opening, a line), notation. Short, different every day.
       ERRORES    = the habits against what you repeat most: ¿Está segura?, ¿Algo gratis?, Mantén la ventaja, the alarm game. */
  /* later the same day ("the daily should really be the weak spots… but I think I should train more the openings in the daily, Black and
     White, because I play both every day; notation is general knowledge, it won't make me stronger; less is more"): the weak spots stay
     on their own button (his #1, every day); the DAILY becomes his openings, both colours every day: the next line of his White path
     (London) + 3 position exercises from it, the next line of a Black opening (Caro-Kann / Slav by day) + 3 exercises, 2 'punish in the
     opening' moments and 1 opening question. No notation, no cards (they stay on the home chips). */
  /* later ("one White and TWO Black: with Black they choose which of my two defences I get, so I need both"): London + Caro-Kann + Slav every day */
  /* Dec 10 ("another session of the openings shows the same opening I did the first time today; a new session should bring new ones"):
     the lines of today's earlier sessions (S.daily.used, kept across sessions of the same day) are skipped — for the line to play and for
     the position exercises — while other lines exist */
  var D0=S.daily&&S.daily.date===today()?S.daily:null,used=(D0&&D0.used||[]).slice();
  if(D0)(D0.items||[]).forEach(function(x){if(x&&(x.t==='line'||x.t==='lpos')&&x.op!=null&&x.i!=null){var k=x.op+':'+x.i;if(used.indexOf(k)<0)used.push(k)}});
  var ux=function(op){return used.filter(function(k){return k.indexOf(op+':')===0}).map(function(k){return +k.split(':')[1]})};
  var ln=function(op){var i=pathNow(op,ux(op),n);return i==null?null:{t:'line',op:op,i:i}};
  /* Dec 7: one of the two position exercises per opening is now 'after the book' (a 2400 game that followed his line: what to do next) */
  /* Dec 7 (later): the win ladder lives in Arregla tus errores only — he wants the daily for openings ("I still fail sometimes, I haven't memorized them"); a game here pushed opening exercises out of the time budget */
  /* Dec 7 (later): the position exercise of each opening comes from the line he knows least (weakLine), not a random learned one */
  var wk=function(op,l){if(l){var r0=lposItems(op,l.i,2);if(r0.length)return r0}var w=weakLine(op,ux(op)),r=w!=null?lposItems(op,w,1):[];return r.length?r:lposItems(op,null,1)};   /* Dec 21: right after a line, 3 positions of THAT line at different moments (start, middle, end); the weakest line only when no line was played */   /* Dec 10: nothing learned yet → a position from the line just played */
  /* Dec 28: ONE new line a day (the essential ones first; the openings take turns); the other two openings play a line he already knows.
     It could bring three new lines and three lessons on the same day */
  var ops3=['london','caro','slav'],LN={},d3=Math.floor(Date.now()/864e5)+n;ops3.forEach(function(op){LN[op]=ln(op)});
  var nw=ops3.map(function(_,j){return ops3[(d3+j)%3]}).filter(function(op){return LN[op]&&!pathDone(op,LN[op].i)}).sort(function(a,b){var e=function(op){return linePath(op).indexOf(LN[op].i)>=0?0:1};return e(a)-e(b)});
  nw.slice(1).forEach(function(op){var i=pathOld(op,ux(op));if(i!=null)LN[op]={t:'line',op:op,i:i}});
  var lL=LN.london,lC=LN.caro,lS=LN.slav,foc=ops3[d3%3];
  /* Dec 18: + 2 'Tu sistema' positions per opening (keep the system or respond?) right after each line */
  var sy=function(op){return window.SYS?sysItems(op,2):[]};
  /* Dec 22 (his Englund: 8 wins, 9 losses since 2024, 3 losses in two weeks): the gambit's plan on the board the first time, then 2 positions from his own Englund games every day */
  /* Dec 25: the same for the Caro Advance (9 wins, 18 losses with …Bf5 since October): its plan the first time, then 2 positions from his own Advance games */
  var gb=function(op){var Lg=(GAMOP[op]||[]).filter(function(x){return gamRows(x).length}),g=Lg.slice().reverse().filter(function(x){return !S.seenLesson[gpKey(x)]})[0]||Lg[(Math.floor(Date.now()/864e5)+n)%(Lg.length||1)];if(!g)return [];var a=gamItems(g,2);if(!S.seenLesson[gpKey(g)]&&window.GPLAN&&GPLAN[g])a.unshift({t:'gplan',g:g});return a};
  /* Dec 26 ("against gambits, against aggressive openings, against all of them"): 3 real attacks per opening take the place of the 2 'Tu
     sistema' positions (that exercise stays on each opening's page); one theory a day (the first opening whose attacks he has not walked) */
  /* Dec 28: one lesson a day in all (a gambit's lesson did not count, so today had three), positions only from lessons he has already
     seen, 2 attacks for the day's opening and 1 for the others, one gambit position in all */
  var aqT=0,aq=function(op){var a=atqItems(op,op===foc?2:1),g=ATQOP[op];if(a.length&&!S.seenLesson[gpKey(g)]&&window.GPLAN&&GPLAN[g]){if(aqT)return [];aqT=1;a.unshift({t:'gplan',g:g})}return a.length?a:sy(op)},
      gbN=0,gb1=function(op){if(gbN)return [];var a=gb(op);if(!a.length)return a;if(a[0].t==='gplan'){if(aqT)return [];aqT=1}else if(op!==['london','caro'][d3%2])return [];gbN=1;return a.slice(0,a[0].t==='gplan'?2:1)};
  var it=[lL].concat(aq('london'),gb1('london'),wk('london',lL),opunPick(1),[lC],aq('caro'),gb1('caro'),wk('caro',lC),[lS],aq('slav'),wk('slav',lS)).filter(Boolean);   /* Dec 21 (his results: 55 % on 42 positions, and it trained the same moment as Tu sistema; he said "do what I need"): no 'after the book' (2400) item; Tu sistema covers leaving the book with positions from his own games */   /* Dec 15: the trap moment before the 'after the book' items, so the trim never drops it */
  /* Dec 25: over 14 minutes, one position goes from the opening that has the most — cutting from the end always emptied the last one (1.d4) */
  while(it.length>5&&estSec(it)>840){var by={},mx=null;it.forEach(function(x,j){if(x.t==='lpos'||x.t==='sys')(by[x.op]=by[x.op]||[]).push(j)});
    Object.keys(by).forEach(function(o){if(by[o].length>1&&(!mx||by[o].length>by[mx].length))mx=o});it.splice(mx?by[mx][by[mx].length-1]:it.length-1,1)}
  while(it.length&&it[it.length-1].t==='theory')it.pop();
  S.daily={v:43,date:today(),items:it,idx:0,ok:0,done:false,n:n,used:used};save();
}
/* how long things take him: median of his last logged times per type, defaults otherwise */
var EST={mist:45,gam:25,gplan:60,sys:20,systh:60,mid:50,keep:240,alarm:200,lpos:20,opun:30,drill:75,line:80,puz:60,card:90,plan:60,quiz:25,idea:60,name:25,theory:40,ftheory:40,stheory:40,play:150};
function estOne(it){
  var med=function(a){a=a.slice(-15).map(function(e){return Math.min(240,e[3])}).sort(function(x,y){return x-y});return a[Math.floor(a.length/2)]};
  var full=(S.log||[]).filter(function(e){return e[4]===1});
  if(it.t==='drill'){var key=it.f+':'+(it.n||0),d=full.filter(function(e){return e[5]===key});if(d.length>=2)return med(d);
    var per={free:9,safe:9,trade:40,convfast:20,conv:30,judge:40,calc:55,game:25,defend:22,flash:15,rush:12,coord:5,sqname:5,nota:10}[it.f]||8;return 10+per*(it.n||8)}
  var a=full.filter(function(e){return e[1]===it.t});
  return a.length>=4?med(a):(EST[it.t]||60);
}
function estSec(items){return items.reduce(function(a,x){return a+estOne(x)},0)}
/* Dec 28: a session of the old size he is in the middle of: from where he is on, one lesson and the positions of lessons he has seen */
function lightDaily(d){var les=null,c={};d.v=43;d.items=d.items.filter(function(x,j){var k=x.t==='gam'?x.g:x.t==='lpos'?'l'+x.op:null;if(k)c[k]=(c[k]||0)+1;if(j<d.idx){if(x.t==='gplan')les=x.g;return true}
    if(x.t==='gplan'){if(les)return false;les=x.g;return true}if(x.t==='gam'&&window.GPLAN&&GPLAN[x.g]&&x.g!==les&&!S.seenLesson[gpKey(x.g)])return false;return !k||c[k]<=2});save()}
function dailyNow(){if(S.daily&&S.daily.date===today()&&S.daily.v===42&&S.daily.idx&&!S.daily.done&&(!cur||$('s-train').hidden))lightDaily(S.daily);if(!S.daily||S.daily.date!==today()||((S.daily.v||0)<43&&!S.daily.idx&&!S.daily.done))buildToday();   /* Dec 15: an untouched session from before is rebuilt (his had the Moderna again) */return S.daily}

/* ---------- routing / screens ---------- */
var SCREENS=['home','train','rep','learn','progress','data','weak'],LISTS={mine:1,punish:1},TABS={weak:'weakScrT',home:'navToday',rep:'navRep',learn:'navLearn',progress:'navProg',data:'tData'};
function route(){
  var h=(location.hash||'#home').slice(1).split('/');var s=h[0];if(SCREENS.indexOf(s)<0)s='home';
  if(s==='train'&&!X.items.length)s='home';
  if(s!=='train')stopTimers();
  if(LISTS[s]){quickSession(s);return}
  /* Dec 26 (his screenshot: the London page showed under the exercise): a CSS rule with display:…!important beat [hidden]. The inline
     !important wins over any rule, so two screens can never be on at the same time */
  SCREENS.forEach(function(x){var e=$('s-'+x);e.hidden=x!==s;if(x!==s)e.style.setProperty('display','none','important');else e.style.removeProperty('display')});
  $('tabbar').hidden=s==='train';$('bClose').hidden=s!=='train'&&s!=='data'&&s!=='weak';
  if(s==='home')$('topTitle').innerHTML='Chess<span class="tout">OUT</span>';else $('topTitle').textContent=s==='train'?'':t(TABS[s]);   /* Dec 17: the app is ChessOUT */
  document.querySelectorAll('#tabbar button').forEach(function(b){if(b.getAttribute('data-tab')===s)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  if(s==='home'||s==='learn'||(s==='rep'&&!h[1]))renderHome();if(s==='rep')renderRep(h[1]);if(s==='learn')renderLearn();if(s==='progress')renderProgress();
  if(s==='data')renderData();if(s==='weak')renderWeakScr();if(s==='train')renderItem();
  window.scrollTo(0,0);
}
function go(s){if(location.hash==='#'+s)route();else location.hash=s}
window.addEventListener('hashchange',route);
$('bClose').onclick=function(){if(location.hash==='#data'){go('progress');return}if(location.hash==='#weak'){go('learn');return}closeItemTime();stopTimers();go(X.back||'home')};
document.querySelectorAll('#tabbar button').forEach(function(b){b.onclick=function(){go(b.getAttribute('data-tab'))}});
function rerender(){route()}

/* ---------- critical fixes: the few kinds of mistakes that cost him the most games lately ---------- */
/* each own-mistake card gets the idea behind it (same teacher logic as the explanations), grouped into themes */
var THEMES={hang:{k:['hanging','leftdef','material','badtrade','trapped'],ls:['hanging','defender']},forkd:{k:['fork'],ls:['fork']},lines:{k:['pin','skewer','discovered'],ls:['pin','skewer','discovered']},
  matek:{k:['mate','backrank','king'],ls:['backrank','mate1']},missfree:{k:['w:free'],ls:['hanging']},misstac:{k:['w:fork','w:pin','w:skewer','w:discovered','w:material'],ls:['fork','pin']},missmate:{k:['w:mate','w:backrank'],ls:['mate1','mate2']}};
function cardTheme(c){
  if(c.th!==undefined)return c.th;var th=null;
  try{var b=new Chess();(c.line||[]).forEach(function(m){b.move(m,{sloppy:true})});var f=b.fen(),o=null;
    if(visOf(c)==='win'){o=teachWin(f,c.pvBest&&c.pvBest.length?c.pvBest:[c.best],c.side);if(o)o='w:'+o.k}
    else{o=teachBad(f,c.played,c.pvBad,c.side);if(o)o=o.k}
    Object.keys(THEMES).forEach(function(k){if(o&&THEMES[k].k.indexOf(o)>=0)th=k})}catch(e){}
  return c.th=th;
}
function gameDate(id){var g=S.games[id];return g&&g.date||0}
function criticalThemes(){
  /* only mistakes from the last 30 days of games; a theme shows while some of those are still unsolved (last try wrong or never tried) */
  var t30=now()/1000-30*86400,by={};
  cardsOf('mine').forEach(function(c){var th=cardTheme(c);if(!th)return;var n=0,seen={};(c.games||[]).forEach(function(g){if(!g||seen[g])return;seen[g]=1;if((gameDate(g)||c.date||0)>=t30)n++});if(!n)return;
    var o=by[th]||(by[th]={id:th,pool:[],recent:0});o.pool.push(c);o.recent+=n});
  return Object.keys(by).map(function(k){var o=by[k];o.todo=o.pool.filter(function(c){return c.last!==1}).length;return o})
    .filter(function(o){return o.todo>0}).sort(function(a,b){return b.recent-a.recent||b.todo-a.todo}).slice(0,3);
}
function critSession(o){
  var cs=o.pool.filter(function(c){return c.last!==1}).sort(function(a,b){return ((a.due||0)<=now()?0:1)-((b.due||0)<=now()?0:1)||(b.date||0)-(a.date||0)}).slice(0,8);
  if(cs.length<8)cs=cs.concat(o.pool.filter(function(c){return cs.indexOf(c)<0}).slice(0,8-cs.length));
  var it=cs.map(function(c){return {t:'card',id:c.id}});
  S.crit=S.crit||{};S.crit[o.id]=Object.assign(S.crit[o.id]||{},{lastRun:now()});save();
  startSession(it,'mine');X.back='home';
}
/* ---------- Weak spots (Nov 17): its own screen and its own big bank (debiles.js, ~2,400 Lichess puzzles in his weak themes,
   none of them in the course). Daily practice = keep sharp (openings, reviews, course, Game mode); weak spots = calculation + the themes
   his own mistakes show, ranked. Everything shares state: a card or puzzle solved anywhere (S.cards / S.puz by id) counts everywhere. ---------- */
var WK=['calc','hang','forkd','lines','matek'],WALIAS={missfree:'hang',misstac:'forkd',missmate:'matek'},WEAKL={};
(function(){if(!window.WEAKDB)return;Object.keys(WEAKDB).forEach(function(k){WEAKL[k]={id:'w_'+k,weak:k,t:{es:'',en:''},body:{es:[],en:[]},
  p:WEAKDB[k].map(function(r){return {id:r[0],fen:r[1],m:r[2].split(' '),r:r[3]}})}})})();
function weakL(k){var l=WEAKL[k];if(!l)return null;if(/^d_/.test(k)){var src={d_mate1:'mate1',d_hang:'hanging',d_fork:'fork',d_back:'backrank',d_mate2:'mate2'}[k],cl=CURSO.lessons.filter(function(x){return x.id===src})[0];if(cl){l.t=cl.t;l.body=cl.body}return l}l.t={es:TXT.es['wt_'+k],en:TXT.en['wt_'+k]};l.body={es:String(TXT.es['wb_'+k]||'').split('|'),en:String(TXT.en['wb_'+k]||'').split('|')};return l}
function cardWk(c){var th=cardTheme(c);return th?(WALIAS[th]||th):null}
function weakCards(k){return cardsOf('mine').filter(function(c){return cardWk(c)===k})}
function weakAll(k){return judgeCards().filter(function(c){return cardWk(c)===k})}
function weakRank(){
  var t30=now()/1000-30*86400,sc={};WK.forEach(function(k){sc[k]=0});
  judgeCards().forEach(function(c){var k=cardWk(c);if(!k||sc[k]==null)return;sc[k]+=((c.date||0)>=t30?3:1)});
  var to=Object.keys(S.games).map(function(k){return S.games[k]}).filter(function(g){return (g.date||0)>=t30&&g.r==='L'&&g.how==='timeout'}).length;
  sc.calc=Math.max(sc.calc,to*3+1);   /* slow calculation shows up as losses on time */
  return WK.slice().sort(function(a,b){return sc[b]-sc[a]}).map(function(k){return {k:k,score:sc[k],timeouts:k==='calc'?to:0}});
}
function weakProg(k){var l=WEAKL[k],n=l?l.p.length:0,ok=l?l.p.filter(function(p){var s=S.puz[p.id];return s&&s.box>=1}).length:0,cs=k==='calc'?[]:weakAll(k),cf=cs.filter(function(c){return c.last===1}).length;
  return {n:n,ok:ok,cards:cs.length,cfix:cf}}
/* bank puzzles for a theme: due reviews first, then new ones near his level (target rating rises as he solves more of the theme) */
/* Dec 15: puzzles too easy (≥ 95 % of the last 20) → bank targets 150 higher; struggling (< 70 %) → 100 lower */
function puzBoost(){var lp=(S.log||[]).filter(function(e){return e[1]==='puz'}).slice(-20);if(lp.length<10)return 0;var r=lp.filter(function(e){return e[2]}).length/lp.length;return r>=.95?150:r<.7?-100:0}
function weakPuz(k,max){var l=WEAKL[k];if(!l)return [];var pr=weakProg(k),tgt=1050+Math.min(400,pr.ok*4)+puzBoost(),cap=1550+Math.min(150,pr.ok)+puzBoost();
  /* Nov 23 ("the same exercise over and over, I already know the answer"): bank puzzles are never repeated — only ones he has never seen */
  var sn=seenView(),due=[],fresh=l.p.filter(function(p){return !S.puz[p.id]&&!sn[p.id]&&p.r<=cap}).sort(function(a,b){return Math.abs(a.r-tgt)-Math.abs(b.r-tgt)+(Math.random()-.5)*120});
  return due.slice(0,Math.ceil(max/2)).concat(fresh).slice(0,max).sort(function(a,b){return a.r-b.r}).map(function(p){return {t:'puz',l:'w_'+k,id:p.id}})}
function weakCardItems(k,max){var sn=seenView(),rec=now()-20*36e5;return weakCards(k).filter(function(c){return (c.last!==1||(c.due||0)<=now())&&(c.due||0)<=now()+6*36e5&&(sn[c.id]||0)<rec}).sort(function(a,b){return (a.last===1?1:0)-(b.last===1?1:0)||Math.random()-.5}).slice(0,max).map(function(c){return {t:'card',id:c.id}})}
function weakTheme(k){
  if(k==='calc')return [{t:'drill',f:'calc',n:6}].filter(Boolean);
  var c=[],p=weakPuz(k,10),o=[],i=0,j=0;while(i<c.length||j<p.length){if(j<p.length)o.push(p[j++]);if(j<p.length)o.push(p[j++]);if(i<c.length)o.push(c[i++])}return o}
/* Nov 22 ("similar exercises in the daily and in weak spots"): trade / Remata / Remata fast rotate in the daily (one per day);
   the weak-spots screen takes the other two, so the two screens never run the same drill on the same day */
function dayDrill(dd){var o=['trade','convfast'].filter(function(f){return f==='trade'?window.TRADES:window.CONV});return o.length?o[dd%o.length]:null}
function todayDrill(){return S.daily&&padKey(S.daily.date)===today()?(S.daily.items||[]).filter(function(x){return x.t==='drill'&&/^(trade|conv|convfast)$/.test(x.f)}).map(function(x){return x.f}):[]}
/* Nov 23 ("I don't take a pawn with my queen because it looks defended… but the defender is pinned to the king"):
   clavados.js = Lichess puzzles whose first move captures something whose defender cannot recapture because it is pinned */
function pindItems(n){return bankItems('pind',n)}
/* theory the first time, then never-seen puzzles of a bank (pind = pinned defender, sac = sacrifices) */
function bankItems(k,n){var o=[];if(!WEAKL[k])return o;if(!S.seenLesson['w_'+k])o.push({t:'theory',l:'w_'+k});return o.concat(weakPuz(k,n))}
function weakItems(){
  var R=weakRank().filter(function(x){return x.k!=='calc'}),a=R[0]&&R[0].k,b=R[1]&&R[1].k;
  /* Nov 24 ("the daily and the weak spots are basically the same routine"): two different jobs. DAILY = your games and openings
     (calc, notation, opening punish, your cards, Tus partidas, Defense, Game mode, a line). WEAK SPOTS = the special banks only:
     counting trades, finishing won games (with time and the no-time ladder), judging a move, pinned defenders, sacrifices, the top theme. */
  var it=[],dd=new Date().getDate(),ft=function(f){if(!S.seenLesson['f_'+f])it.push({t:'ftheory',f:f})};
  /* Nov 28 ("improving my weak spots — that is where I have to practice it, because it's the weakest of my spots"): the safety check
     comes FIRST here too, then unlabeled game positions (does it hold up without being told?), a little calculation and the top theme.
     Trades / judge / pins / sacrifices / Remata stay as rows on this screen. */
  /* later the same day ("build the app on my most recurrent mistakes"): Empezar = his top two mistakes from his own games, then a game
     with the alarm to use them; the bank drills (calc, Game mode, themes…) moved under "Más ejercicios" */
  /* Dec 1 ("I only practise 2 or 3 of them; I prefer to do ALL the subcategories in the session — all of them are my weak spots"):
     Empezar = every repeated mistake, from the one he repeats most: 6 positions of each (a 'keep the advantage' game for w), then the
     alarm game that uses them all. Nothing is trimmed. */
  var dn=wDone(),ks=wKinds().filter(function(k){return !dn[k]}),more=!ks.length;if(more)ks=wKinds();   /* Dec 3 (he got 'Una ronda más' and only 2 exercises): a new round is the WHOLE routine */   /* Dec 1: continue with what is not ticked today; all ticked = one more round */
  ks.forEach(function(k){if(k==='look'){it=it.concat(lookItems(!more));return}if(k==='calc'){it=it.concat(calcItems(!more));return}if(k==='safe'){ft('safe');it.push({t:'drill',f:'safe',n:10});return}if(k==='play'){it.push(playItem());return}if(k==='mnet'){it=it.concat(bankItems('mnet',6));return}if(k==='trd'){ft('trade');it.push({t:'drill',f:'trade',n:5});return}if(k==='blg')it.push({t:'alarm',n:12,src:'bl'});else if(k==='alarm')it.push({t:'alarm',n:15});else if(k==='g'){ft('free');it.push({t:'drill',f:'free',n:6})}else if(k==='w'){ft('keep');it.push({t:'keep'})}else{ft('safe');it.push({t:'drill',f:'safe',n:6,k:k})}});
  it=it.concat(rvItems());   /* Dec 10: what he learned comes back here, spaced */
  it=it.filter(Boolean);
  return {items:it.filter(Boolean)};
}
/* Dec 10 ("learning it once, then the next lesson and the next, and maybe I never see it again — remember and ask again, things I have
   already seen, varying day by day, so it becomes a habit"): every weak-spots round ends with 2 reminders from the Aprende planes
   lessons whose theory he has seen: a position he answered before and is due again (spaced like everything else: right = it comes back
   later and later, wrong = soon), else a new position of a learned lesson; and a concept question that is due (never-asked first). */
function rvItems(){var Ls=(window.SPLAN||[]).filter(function(L){return S.seenLesson[sSeen(L.id)]});if(!Ls.length)return [];
  var due=[];Ls.forEach(function(L){L.ex.forEach(function(_,k){var st=S.ideas[sKey(L.id,k)];if(!L.ex[k].off&&st&&st.last!=null&&(st.due||0)<=now())due.push({it:{t:'sex',id:L.id,k:k},d:st.due||0})})});
  due.sort(function(a,b){return a.d-b.d});
  var o=due.length?[due[0].it]:sPick(Ls[Math.floor(Math.random()*Ls.length)],1),q=sQuestion();if(q)o.push(q);return o}
function renderWeak(){
  var b=$('bWeak');if(!b)return;var R=weakRank();
  /* Nov 30 ("it says 1º: Ibas ganando, as if I'd only do the first one"): the button opens all of them, so it says how many */
  try{seedWdays()}catch(e){}var ko=mkOrder(),wn=wstreakN();var dn0=wDone(),wk0=wKinds(),nd0=wk0.filter(function(k){return dn0[k]}).length;$('weakSub').textContent=(wn?'🔥 '+t(wn===1?'streak1':'streak',wn)+' · ':'')+(nd0?t('weakToday',nd0,wk0.length):ko.length?t(wn?'weakJob5':'weakJob4',ko.length):t('weakJob'));
  var ks=mkOrder(),pc=ks.length?Math.round(ks.reduce(function(a,k){return a+mkMastery(k)},0)/ks.length*100):0;$('weakBar').style.width=pc+'%';
  b.onclick=function(){go('weak')};
}
/* ---------- Course (Nov 19, "something like weak spots, but to go through Aprender, which I don't usually open") ----------
   One button on home: ~10 items that walk through Aprender in order — the current course lesson (theory the first time + puzzles),
   one strategy position, every other day an endgame technique, and a concept (key idea or commentator word). Same S.puz / S.plan /
   S.tech / S.quiz state as everywhere, so what he solves here counts in Aprender and the other way round. */
/* Nov 20 ("the title says mate in 1 but I got other things"): ONE topic per course session. The course is a single ordered path —
   the course lessons in order, a strategy lesson after every 4 of them, the endgame techniques after the endgame lessons, and a key idea
   now and then — and each session is only the first unfinished step, named exactly on the button. */
function coursePath(){
  var out=[],st=STRAT.filter(function(x){return plansOf(x.id).length}),si=0,ii=0,k=0;
  CURSO.lessons.forEach(function(l){out.push({k:'l',l:l});k++;
    if(l.unit==='end'&&CURSO.lessons.filter(function(x){return x.unit==='end'}).slice(-1)[0]===l)CURSO.tech.forEach(function(x){out.push({k:'tech',x:x})});
    if(k%4===0&&si<st.length)out.push({k:'s',s:st[si++]});
    if(k%3===0&&ii<IDEAS.length)out.push({k:'idea',x:IDEAS[ii++]})});
  while(si<st.length)out.push({k:'s',s:st[si++]});while(ii<IDEAS.length)out.push({k:'idea',x:IDEAS[ii++]});
  return out}
function stepDone(p){if(p.k==='l')return lessonProg(p.l).pct>=.6;if(p.k==='s')return planProg(p.s.id).pct>=.6;if(p.k==='tech'){var s=S.tech[p.x.id];return !!(s&&(s.box>=2||s.last===1))}var q=S.ideas[p.x.id];return !!(q&&(q.box>=2||q.last===1))}   /* solved once = the course moves on */
function curStep(){var P=coursePath();return P.filter(function(p){return !stepDone(p)})[0]||P[0]}
function stepName(p){return p.k==='l'?tt(p.l.t):p.k==='s'?tt(p.s.t):p.k==='tech'?tt(p.x.t):tt(p.x.t)}
function stepProg(p){if(p.k==='l'){var q=lessonProg(p.l);return [q.ok,q.n]}if(p.k==='s'){var r=planProg(p.s.id);return [r.ok,r.n]}return [stepDone(p)?1:0,1]}
function courseProg(){var P=coursePath();return {ok:P.filter(stepDone).length,n:P.length}}
function courseItems(){var p=curStep();
  if(p.k==='l')return lessonItems(p.l,6);
  if(p.k==='s'){var it=stratItems(p.s.id,5);return it.length?it:plansOf(p.s.id).slice(0,5).map(function(_,k){return {t:'plan',s:p.s.id,k:k}})}
  if(p.k==='tech')return [{t:'play',id:p.x.id}];
  return [{t:'idea',id:p.x.id}];
}
function renderCourse(){try{renderPlans()}catch(e){}var b=$('bCourse');if(!b)return;var p=curStep(),pr=stepProg(p),cp=courseProg(),kind=t('ck_'+p.k);
  $('courseSub').textContent=t('courseSub2',kind,stepName(p),pr[0],pr[1],cp.ok,cp.n);$('courseBar').style.width=Math.round(cp.ok/Math.max(1,cp.n)*100)+'%';
  b.onclick=function(){startSession(courseItems(),'learn');X.back='learn'};
}
function renderWeakScr(){
  var el=$('weakList');if(!el)return;var R=weakRank();
  var dn=wDone(),wk=wKinds(),nd=wk.filter(function(k){return dn[k]}).length;
  $('bWeakGo').textContent=nd===0?t('weakGo'):nd>=wk.length?t('weakMore'):t('weakCont',nd,wk.length);
  $('bWeakGo').onclick=function(){startSession(weakItems().items,'weak')};
  var js=S.drill.judge,cs=S.drill.conv,thrown=(window.CONV||[]).filter(function(r){return r[4]}).length,ts=S.drill.trade,me=window.MYERR;
  var mkRows=mkOrder().map(function(k,i){if(k==='g'){var fs=freeSt();return '<button class="crow critrow mkrow" data-mk="g" type="button"><span class="ci">💰</span><span class="ct"><b>'+(i+1)+'. '+esc(t('mk_g'))+'</b><small>'+(me&&me.n.g?t('mkCount',me.n.g)+' · ':'')+trendShort('g')+'</small><span class="bar2"><span style="width:'+Math.round((fs.lvl-1)/(SAFE_SEC.length-2)*100)+'%"></span></span></span><span class="go">›</span></button>'}
    if(k==='w'){var cv=S.drill.conv||{};return '<button class="crow critrow mkrow" data-mk="w" type="button"><span class="ci">🏁</span><span class="ct"><b>'+(i+1)+'. '+esc(t('mk_w'))+'</b><small>'+(me&&me.n.w?t('mkCount',me.n.w)+' · ':'')+trendShort('w')+'</small><span class="bar2"><span style="width:'+Math.round(mkMastery('w')*100)+'%"></span></span></span><span class="go">›</span></button>'}
    var st=safeSt(k);return '<button class="crow critrow mkrow" data-mk="'+k+'" type="button"><span class="ci">'+MKI[k]+'</span><span class="ct"><b>'+(i+1)+'. '+esc(t('mk_'+k))+'</b><small>'+(me&&me.n[k]?t('mkCount',me.n[k])+' · ':'')+trendShort(k)+'</small><span class="bar2"><span style="width:'+Math.round((st.lvl-1)/(SAFE_SEC.length-2)*100)+'%"></span></span></span><span class="go">›</span></button>'}).join('');
  mkRows+='<button class="crow critrow mkrow" data-mk="alarm" type="button"><span class="ci">·</span><span class="ct"><b>'+(mkOrder().length+1)+'. '+esc(t('alT'))+'</b><small>'+esc(t('alarmS'))+'</small></span><span class="go">›</span></button>';
  if(window.BLPOOL&&BLPOOL.length)mkRows+='<button class="crow critrow mkrow" data-mk="blg" type="button"><span class="ci">·</span><span class="ct"><b>'+(mkOrder().length+2)+'. '+esc(t('blT'))+'</b><small>'+esc(t('blS'))+'</small></span><span class="go">›</span></button>';
  /* Dec 2 ("I don't see mates when the king seems to have squares; long exchanges where they take the other piece first"): two rows */
  var nx0=mkOrder().length+3;if(WEAKL.mnet)mkRows+='<button class="crow critrow mkrow" data-mk="mnet" type="button"><span class="ci">·</span><span class="ct"><b>'+(nx0++)+'. '+esc(t('wt_mnet'))+'</b><small>'+esc(t('mnetS'))+'</small></span><span class="go">›</span></button>';
  if(window.TRADES)mkRows+='<button class="crow critrow mkrow" data-mk="trd" type="button"><span class="ci">·</span><span class="ct"><b>'+(nx0++)+'. '+esc(t('trT'))+'</b><small>'+esc(t('trdS'))+'</small></span><span class="go">›</span></button>';
  var oldRows=mkRows.replace(/<b>\d+\. /g,'<b>');
  var row=function(k,title,sub,i){return '<button class="crow critrow mkrow" data-mk="'+k+'" type="button"><span class="ci">'+icoChip({look:'eye',calc:'fork',play:'watch'}[k],'hab')+'</span><span class="ct"><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span><span class="go">›</span></button>'};
  var ss=safeSt(''),fs=window.FREE?freeSt():null,ii=1;mkRows='';
  var lft=function(k,tx){var L=wLeft(k,dn);return L.length&&(W3P[k]||[]).some(function(p){return dn[p]})?t('wLeft',L.map(function(p){return itemName({t:'drill',f:W3D[p]})}).join(' · ')):tx};   /* half done: say what is left */
  if(window.SAFE)mkRows+=row('look',t('w3Look'),lft('look',t('w3LookS',window.WANT?wantSt().lvl:ss.lvl)),ii++);
  if(WEAKL.mnet||window.TRADES)mkRows+=row('calc',t('w3Calc'),lft('calc',t(bankNew('g')?'w3CalcS':'w3CalcS2')),ii++);
  if(window.SAFE)mkRows+=row('play',t('w3Play'),t('w5Play'),ii++);
  mkRows=mkRows.replace(/<button class="crow critrow mkrow" data-mk="([a-z]+)"/g,function(m0,k){return dn[k]?m0.replace('mkrow','mkrow wdone'):m0});
  el.innerHTML='<h3 class="mkh">'+t('mkTitle')+'</h3>'+(me?'<p class="small">'+t('mkFrom',me.games)+'</p>':'')+'<p class="small mkwk">'+t('mkTrk',Object.keys(S.games).filter(function(u){return S.games[u].mk&&S.games[u].date>((window.MYERR&&MYERR.to)||0)&&monKey(S.games[u].date)===monKey(now()/1000)}).length,Object.keys(S.tq||{}).length)+'</p>'+mkRows+'<div class="take"><b>'+t('takeT')+'</b><p>'+t('take1')+'</p><p>'+t('take2')+'</p></div><details class="mkmore"><summary>'+t('mkMore')+'</summary>'+oldRows+(0&&window.TRADES?'<button class="crow critrow" id="bTrade" type="button"><span class="ci">⚖</span><span class="ct"><b>'+t('trT')+'</b><small>'+t('trRow')+(ts&&ts.tot?' · '+t('jTot',ts.tot):'')+'</small></span><span class="go">›</span></button>':'')+'<button class="crow critrow" id="bJudge" type="button"><span class="ci">·</span><span class="ct"><b>'+t('jT')+'</b><small>'+t('jRow')+(js&&js.tot?' · '+t('jTot',js.tot):'')+'</small></span><span class="go">›</span></button>'+(WEAKL.sac?(function(){var pr=weakProg('sac');return '<button class="crow critrow" id="bSac" type="button"><span class="ci">·</span><span class="ct"><b>'+t('wt_sac')+'</b><small>'+t('sacRow',pr.ok,pr.n)+'</small></span><span class="go">›</span></button>'})():'')+(WEAKL.pind?(function(){var pr=weakProg('pind');return '<button class="crow critrow" id="bPind" type="button"><span class="ci">📌</span><span class="ct"><b>'+t('wt_pind')+'</b><small>'+t('pindRow',pr.ok,pr.n)+'</small></span><span class="go">›</span></button>'})():'')+R.map(function(o,i){var k=o.k,pr=weakProg(k),sub,pct;
    if(k==='calc'){var ct=calcTrend();sub=t('calcLvl',calcLvl())+(ct?' · '+t('calcAvg',ct.last):'')+(o.timeouts?' · '+t('wTimeouts',o.timeouts):'');pct=(calcLvl()-1)/4*100}
    else{sub=t('wSub',pr.cards,pr.ok,pr.n);pct=Math.round(pr.ok/Math.max(1,pr.n)*100)}
    return '<button class="crow critrow" data-wk="'+k+'" type="button"><span class="ci">'+(i+1)+'</span><span class="ct"><b>'+esc(t('wt_'+k))+'</b><small>'+sub+'</small><span class="bar2"><span style="width:'+pct+'%"></span></span></span><span class="go">›</span></button>'}).join('')+'</details>';
  el.querySelectorAll('[data-mk]').forEach(function(b){b.onclick=function(){var k=b.getAttribute('data-mk');if(k==='look'){startSession(lookItems(!wDone().look),'weak');return}if(k==='calc'){startSession(calcItems(!wDone().calc),'weak');return}if(k==='safe'){startSession([{t:'drill',f:'safe',n:12}].filter(Boolean),'weak');return}if(k==='play'){startSession([playItem()],'weak');return}if(k==='mnet'){startSession(bankItems('mnet',10),'weak');return}if(k==='trd'){startSession([{t:'drill',f:'trade',n:8}].filter(Boolean),'weak');return}if(k==='blg'){startSession([{t:'alarm',n:12,src:'bl'}],'weak');return}if(k==='alarm'){startSession([{t:'alarm',n:15}],'weak');return}if(k==='g'){startSession([{t:'drill',f:'free',n:12}].filter(Boolean),'weak');return}if(k==='w'){startSession([{t:'keep'},{t:'keep'}].filter(Boolean),'weak');return}startSession([{t:'drill',f:'safe',n:12,k:k}].filter(Boolean),'weak')}});
  if($('bSafeRow'))$('bSafeRow').onclick=function(){startSession([{t:'drill',f:'safe',n:12}].filter(Boolean),'weak')};
  if($('bTrade'))$('bTrade').onclick=function(){startSession([{t:'drill',f:'trade',n:8}].filter(Boolean),'weak')};
  if($('bConvF'))$('bConvF').onclick=function(){startSession([{t:'drill',f:'convfast',n:8}],'weak')};
  if($('bConv'))$('bConv').onclick=function(){startSession([{t:'keep'},{t:'keep'}].filter(Boolean),'weak')};
  if($('bMyG'))$('bMyG').onclick=function(){startSession([{t:'drill',f:'mygames',n:8}],'weak')};
  if($('bSac'))$('bSac').onclick=function(){startSession(bankItems('sac',10),'weak')};
  if($('bPind'))$('bPind').onclick=function(){startSession(pindItems(10),'weak')};
  $('bJudge').onclick=function(){startSession([{t:'drill',f:'judge',n:8}].filter(Boolean),'weak')};
  el.querySelectorAll('[data-wk]').forEach(function(x){x.onclick=function(){var k=x.getAttribute('data-wk');startSession(weakTheme(k),'weak')}});
}
function renderCrit(){
  var el=$('crit');if(!el)return;var L=criticalThemes();if(!L.length){el.innerHTML='';el.hidden=true;return}el.hidden=false;
  el.innerHTML='<div class="chead"><b>🚨 '+t('critT')+'</b><span class="small">'+t('critSub')+'</span></div>'+L.map(function(o,i){var n=o.pool.length,f=o.pool.filter(function(c){return c.last===1}).length,pct=Math.round(f/Math.max(1,n)*100);
    return '<button class="crow critrow" data-ci="'+i+'" type="button"><span class="ci">'+['1','2','3'][i]+'</span><span class="ct"><b>'+esc(t('th_'+o.id))+'</b><small>'+t('critStat',o.recent,f,n)+'</small><span class="bar2"><span style="width:'+pct+'%"></span></span></span><span class="go">›</span></button>'}).join('');
  el.querySelectorAll('[data-ci]').forEach(function(b){b.onclick=function(){critSession(L[+b.getAttribute('data-ci')])}});
}
/* Dec 14 ("centre it; maybe my Elo or the streak"): two numbers on top of the home — his Chess.com rapid rating and the days in a row
   he trained anything in the app (openings, plans, habits or any logged exercise) */
function anyStreakN(){return runN(anyDays())}
function anyDays(){var D={};[S.days,S.wdays,S.pdays,S.patdays].forEach(function(x){for(var k in (x||{}))D[k]=1});(S.log||[]).forEach(function(r){if(r&&r[0])D[dkey(new Date(r[0]))]=1});(S.dlog||[]).forEach(function(r){if(r&&r[0])D[dkey(new Date(r[0]))]=1});return D}
var HSCH=[],HSI=0,HST=null;
function hsNext(){var e=$('hsChip');if(!e||HSCH.length<2)return;HSI=(HSI+1)%HSCH.length;e.style.opacity=0;setTimeout(function(){var c=HSCH[HSI];if(!c)return;e.className=c[0];e.textContent=c[1];e.style.opacity=1},220)}
/* under the number: when it was last checked, so he can see that it is fresh */
function eloLab(t0){var a=S.rating&&S.rating.at;if(SYN.on&&now()-SYN.on<3e4)return t('hsEloWait');if(SYN.err)return t('hsEloErr');if(!a)return t('hsElo');
  return a/1000>=t0?t('hsEloAt',new Date(a).toLocaleTimeString(LANG,{hour:'2-digit',minute:'2-digit',hour12:false})):t('hsEloDay',new Date(a).toLocaleDateString(LANG,{day:'numeric',month:'short'}))}
function renderHStats(){var el=$('hStats');if(!el)return;var gs=Object.values(S.games||{}).filter(function(g){return g.rt&&(!g.tc||g.tc==='rapid'||/^600/.test(g.tc))}).sort(function(a,b){return a.date-b.date});
  var EN=eloNow(),elo=EN.v,n=fullStreakN();
  /* Dec 17: change in 30 days under the Elo (green up, red down), no graph */
  /* Dec 21, later (his words: "I don't want 'you won or lost X points compared to a month'… maybe compare with yesterday"): the chip is
     today's change — the rating now against the last rapid game before today (how he ended yesterday or his last day); no game today = no chip */
  var d0=new Date();d0.setHours(0,0,0,0);var t0=d0.getTime()/1000,before=gs.filter(function(g){return g.date<t0}).pop(),
    dl=EN.d>=t0&&before?elo-before.rt:null,
    chips=[];if(dl!=null)chips.push(['hdl '+(dl>0?'up':dl<0?'dn':'eq'),(dl>0?'▲ +'+dl:dl<0?'▼ −'+Math.abs(dl):'= 0')+' '+t('hs30')]);
  /* Dec 22 (his words: "mix it a little: sometimes yesterday, sometimes the difference with my best; if I'm already at my best, something
     different"): the chip alternates every 6 s (tap = next) between today vs yesterday and the gap to his best rapid rating ever
     (Chess.com's best or his highest game); at or above his best it says so */
  var best=Math.max(gs.reduce(function(m,g){return Math.max(m,g.rt||0)},0),S.rating&&S.rating.best||0);
  if(elo&&best){if(elo>=best)chips.push(['hdl up',t('hsBestNow')]);else chips.push(['hdl eq',t('hsToBest',best-elo,best)])}
  try{var mg=myStats(myGames().slice(-40));if(mg.gap!=null&&mg.gap>45)chips.push(['hdl eq',t('hsClk',mmss(mg.gap))])}catch(e){}   /* Dec 24: what counts in his real games, in front of him every day */
  var chip=chips.length?'<em class="'+chips[0][0]+'" id="hsChip">'+chips[0][1]+'</em>':'';HSCH=chips;
  /* Dec 17: this week's days in the streak box — full = all 4 done, half = trained a bit, ring = nothing yet */
  var FD=S.fdays||{},AD=anyDays(),td0=new Date(),dow=(td0.getDay()+6)%7,wk='';
  for(var i=0;i<7;i++){var dd=new Date(td0);dd.setDate(td0.getDate()-dow+i);var k=dkey(dd),c=i>dow?'fut':FD[k]?'full':AD[k]?'half':'none';wk+='<span class="wd '+c+(i===dow?' tod':'')+'"><i></i><small>'+t('wkD').split(',')[i]+'</small></span>'}
  /* Dec 17 ("if the streak is done today, fire; if not, grey or frozen"): a lit flame once he trained today, a frozen one until then */
  var lit=!!FD[today()],
    big=icoSvg(lit?'flame':'flake');
  el.innerHTML='<div class="hst"><b>'+(elo||'—')+'</b><span>'+eloLab(t0)+'</span>'+chip+'</div><div class="hst'+(lit?' lit':' cold')+'"><b>'+big+n+'</b><span>'+(lit?t(n===1?'hsDay1':'hsDays'):(function(){hoyNow();var q=hoySteps();return t('hsColdN',q[0],q[1])})())+'</span><div class="wkd">'+wk+'</div></div>';
  var he=el.querySelector('.hst');if(he){he.style.cursor='pointer';he.onclick=function(){SYN.on=0;syncGames();renderHStats()}}   /* tap on the Elo = look at Chess.com now */
  HSI=0;var hc=$('hsChip');if(hc){hc.onclick=function(ev){ev.stopPropagation();hsNext()};hc.style.transition='opacity .22s'}if(!HST)HST=setInterval(function(){if(!$('s-home').hidden)hsNext()},6000)}
/* Dec 14 ("a way to know which ones I already did today, or if I have to continue one"): each home row gets a mark on the right —
   a green ✓ when today's part is done, "Seguir" when it is half done, nothing when not started */
/* Dec 17 ("the streak should count only when I complete all the actions, at least the 4 main ones"): the 4 home rows' state today */
function main4(){var td=today(),r={open:'',plans:'',weak:'',best:'',pat:''};
  try{var d=dailyNow(),dd=d.done||!!((S.days||{})[td]&&!(d.idx>0));r.open=dd?'done':d.idx>0?'part':''}catch(e){}
  try{r.plans=(S.pdays||{})[td]?'done':''}catch(e){}
  try{var wd=wDone(),wk=wKinds(),n=wk.filter(function(k){return wd[k]}).length;r.weak=n&&n>=wk.length?'done':n?'part':''}catch(e){}
  try{var bh=((S.drill||{}).best||{}).h||[];r.best=bh.some(function(x){return x[0]===td&&x[2]>=5})?'done':''}catch(e){}
  try{r.pat=(S.patdays||{})[td]?'done':''}catch(e){}
  return r}
function fullStamp(){if(today()>'2026-12-28')return;   /* from Dec 29 only the session of Hoy is the day (its parts are checked one by one: hoyFill) */
  var m=main4();S.fdays=S.fdays||{};if(m.open==='done'&&m.plans==='done'&&m.weak==='done'&&(today()<'2026-12-18'?m.best:m.pat)==='done'&&!S.fdays[today()])   /* Dec 18: Patrones replaces Mejor jugada in the streak; Mejor jugada stays as a free button */{S.fdays[today()]=1;save()}}
/* past days before this rule: a day counts if today's-practice, plans, habits and a Mejor jugada round of 5+ were all done that day */
function seedFdays(){if(S.fdaysSeed)return;S.fdays=S.fdays||{};var bd={};(((S.drill||{}).best||{}).h||[]).forEach(function(x){if(x[2]>=5)bd[x[0]]=1});
  Object.keys(S.days||{}).forEach(function(k){if((k<'2026-12-06'||(S.pdays||{})[k])&&(S.wdays||{})[k]&&(k<'2026-12-14'||bd[k]))S.fdays[k]=1});   /* only the sections that existed that day (Planes from Dec 6, Mejor jugada from Dec 14) */S.fdaysSeed=1;save()}
function fullStreakN(){return runN(S.fdays||{})}
/* Dec 17: one short line under each home tile — what is left today, or ✓ */
function homeSubs(){var m=main4(),put=function(id,done,txt,go){var e=$(id);if(!e)return;e.className='hsub'+(done?' ok':go?' go':'');e.textContent=done?t('hsDone'):txt};
  try{var d=dailyNow(),n=d.items.length;put('hsOpen',m.open==='done',m.open==='part'?t('hsCont',d.idx,n):t('hsOpenS',n,Math.max(3,Math.round(estSec(d.items.slice(d.idx||0))/60))),m.open==='part')}catch(e){}
  try{var P=sPath(),p=P.filter(function(x){return !x.done})[0]||P[0];put('hsPlans',m.plans==='done',p?t('hsLesson',P.indexOf(p)+1,P.length):'')}catch(e){}
  try{var wd=wDone(),wk=wKinds();var lf=wk.filter(function(k){return !wd[k]});put('hsWeak',m.weak==='done',lf.length===1?t('wLeft',t({look:'w3Look',calc:'w3Calc',play:'w3Play'}[lf[0]]||'w3Look')):t(m.weak==='part'?'hsCont':'hsParts',wk.length-lf.length,wk.length),m.weak==='part')}catch(e){}
  try{var st=bestSt();put('hsBest',m.best==='done',t('hsLvl',st.lvl,BEST_SEC[st.lvl]))}catch(e){}
  try{var pl=patCur();put('hsPat',m.pat==='done',pl?t('hsPatS',patList().indexOf(pl)+1,patList().length,patProg(pl).ok,patProg(pl).goal):t('patAll'))}catch(e){}}
function homeMarks(){var td=today(),mk=function(id,st){var b=$(id);if(!b)return;var m=b.querySelector('.hm');if(!m){m=document.createElement('span');m.className='hm';(b.querySelector('.wi')||b).appendChild(m)}
    b.classList.toggle('rdone',st==='done');m.className='hm'+(st?' '+st:'');m.innerHTML=st==='done'?'✓':st==='part'?t('hmCont'):''};
  var m=main4();mk('bOpen',m.open);mk('bPlans',m.plans);mk('bWeak',m.weak);mk('bBest',m.best);mk('bPat',m.pat)}
function renderHome(){try{seedFdays();fullStamp()}catch(e){}try{renderHoy()}catch(e){}try{renderHStats()}catch(e){}try{homeMarks()}catch(e){}try{renderRG()}catch(e){}try{renderPlans()}catch(e){}try{renderBest()}catch(e){}try{renderPat()}catch(e){}
  try{renderWeak()}catch(e){}
  try{$('bWarm').onclick=startWarm;$('bAlarm').onclick=function(){startSession([{t:'alarm',n:15}],'alarm');X.back='home'}}catch(e){}
  var d=dailyNow(),n=d.items.length;
  var sn=d.n||1;$('hToday').textContent=sn>1?t('todayExtra'):t('today');
  /* Dec 1 ("I already did today's daily — it counted for the streak — but it says Empezar"): another device rebuilt today's daily after the
     update; if today is already in the streak, the card says so and offers another session */
  var dDone=d.done||!!((S.days||{})[today()]&&!(d.idx>0));
  $('hTodaySub').textContent=dDone?t(sn>1?'todayDone2':'todayDone'):(sn>1?t('todayExtraSub')+' ':'')+t('todaySub',n,Math.max(3,Math.round(estSec(d.items.slice(d.idx||0))/60)));
  $('hTodayBar').style.width=(d.idx/n*100)+'%';
  $('bToday').textContent=dDone?t('todaySecond'):d.idx>0?t('todayCont',d.idx,n):t('todayStart');
  syncStreak();$('hStreak').textContent=S.streak.n>0?'🔥 '+t(S.streak.n===1?'streak1':'streak',S.streak.n):'';
  var cm=counts('mine'),cp=counts('punish');
  /* small home buttons: just the number (or ✓) */
  var chipN=function(k){var st=tileState(k);return st.now.length?'<strong>'+st.now.length+'</strong>':'<strong>✓</strong>'};
  $('tMineN').innerHTML=chipN('mine');$('tPunN').innerHTML=chipN('punish');
  /* Dec 2 ("the alarm chip is in the exercises already; the Errores/Castiga cards are empty"): no alarm chip; the two chips only when new cards exist */
  try{var hm=tileState('mine').now.length,hp=tileState('punish').now.length;$('bAlarm').hidden=true;$('tMineN').parentNode.hidden=!hm;$('tPunN').parentNode.hidden=!hp}catch(e){}
  try{homeSubs()}catch(e){}
  if(!running&&!$('syncStatus').textContent)$('syncStatus').textContent=S.lastSync?t('lastSync',new Date(S.lastSync).toLocaleDateString(LANG)):t('syncHint');
}
function soundUI(){var c=$('optSound');if(!c)return;c.checked=SOUND;c.onchange=function(){SOUND=c.checked;try{localStorage.setItem('taller-aperturas.sound',SOUND?'1':'0')}catch(e){}if(SOUND)snd('move')}}
function hintsUI(){soundUI();var c=$('optHints');if(!c)return;c.checked=HINTS;c.onchange=function(){HINTS=c.checked;try{localStorage.setItem('taller-aperturas.hints',HINTS?'1':'0')}catch(e){}}}
/* coach: last-game review, weekly rhythm, weakest area */
function lastGameCards(){
  var gs=Object.keys(S.games).map(function(k){return S.games[k]}).sort(function(a,b){return (b.date||0)-(a.date||0)}).slice(0,8),by={};
  Object.keys(S.cards).forEach(function(k){var c=S.cards[k];if(!usable(c)||((c.reps||0)>0&&(c.due||0)>now()))return;(c.games||[]).forEach(function(g){(by[g]=by[g]||[]).push(c)})});
  for(var i=0;i<gs.length;i++){var cs=by[gs[i].id];if(cs&&cs.length)return {g:gs[i],cards:cs.sort(function(a,b){return (a.kind==='mine'?0:1)-(b.kind==='mine'?0:1)||a.line.length-b.line.length})}}
  return null;
}
var AREA={card:['mine','aMine'],line:['rep','aLine'],puz:['learn','aPuz'],plan:['learn','aPlan'],quiz:['learn','aQuiz'],idea:['learn','aIdea'],drill:['learn','aDrill'],name:['rep','aLine'],play:['learn','aPlay']};
function coachStats(){
  var lg=S.log||[],t0=now()-14*864e5,days={},by={},wk=now()-7*864e5;
  lg.forEach(function(e){if(e[0]>=wk)days[new Date(e[0]).toDateString()]=1;if(e[0]<t0||!AREA[e[1]])return;var k=AREA[e[1]][1];by[k]=by[k]||{n:0,ok:0,go:AREA[e[1]][0]};by[k].n++;by[k].ok+=e[2]});
  var weak=null;Object.keys(by).forEach(function(k){var x=by[k];if(x.n<6)return;x.p=Math.round(x.ok/x.n*100);x.k=k;if(!weak||x.p<weak.p)weak=x});
  var tO=[],tB=[];lg.forEach(function(e){if(e[0]>=t0&&e[3]!=null&&(e[1]==='puz'||e[1]==='card'))(e[2]?tO:tB).push(e[3])});
  var avg=function(a){return a.reduce(function(x,y){return x+y},0)/a.length},fast=null;
  if(tO.length>=5&&tB.length>=5&&avg(tB)<avg(tO)*.7)fast={bad:Math.round(avg(tB)),ok:Math.round(avg(tO))};
  return {days:Object.keys(days).length,weak:weak&&weak.p<75?weak:null,fast:fast};
}
function renderCoach(){
  var el=$('coach');if(!el)return;var cs=coachStats(),lg=lastGameCards(),trained={};
  (S.log||[]).forEach(function(e){trained[dkey(new Date(e[0]))]=1});
  var L=LANG==='es'?'DLMXJVS':'SMTWTFS',dots='',n=0;
  for(var k=6;k>=0;k--){var d=new Date();d.setDate(d.getDate()-k);var on=trained[dkey(d)];if(on)n++;
    dots+='<span class="wd'+(on?' on':'')+(k===0?' today':'')+'"><i></i>'+L[d.getDay()]+'</span>'}
  var h='<div class="chead"><b>'+t('coachT')+'</b><span class="small">'+t('coachWeek',n)+'</span></div><div class="week">'+dots+'</div>';
  if(lg){var g=lg.g,opp=g.side==='w'?g.black:g.white,res=t(g.r==='W'?'resW':g.r==='L'?'resL':'resD');
    h+='<button class="crow" id="bCoachLast" type="button"><span class="ci">♟</span><span class="ct"><b>'+t('coachLastT')+'</b><small>'+t('coachLastS',esc(opp),res,lg.cards.length)+'</small></span><span class="go">›</span></button>'}
  var g0=Object.keys(S.games).map(function(k){return S.games[k]}).sort(function(a,b){return (b.date||0)-(a.date||0)})[0];
  if(g0&&(!lg||lg.g.id!==g0.id)){var o0=g0.side==='w'?g0.black:g0.white,r0=t(g0.r==='W'?'resW':g0.r==='L'?'resL':'resD');
    if(S.pend&&S.pend[g0.id])h+='<div class="crow"><span class="ci">⏳</span><span class="ct"><b>'+t('coachPendT')+'</b><small>'+t('coachLastS0',esc(o0),r0)+'</small></span></div>';
    else if(g0.r==='L')h+='<a class="crow" href="'+esc(g0.id)+'" target="_blank" rel="noopener"><span class="ci">♟</span><span class="ct"><b>'+t('coachNoErrT')+'</b><small>'+t('coachLastS0',esc(o0),r0)+' · '+t('coachNoErrS')+'</small></span><span class="go">›</span></a>'}
  var rpt=cardsOf('mine').filter(function(c){return (c.count||1)>=2&&(c.due||0)<=now()}).sort(function(a,b){return (b.again||b.date||0)-(a.again||a.date||0)});
  if(rpt.length)h+='<button class="crow" id="bCoachRep" type="button"><span class="ci">🔁</span><span class="ct"><b>'+t('coachRepT',rpt.length)+'</b><small>'+t('coachRepS')+'</small></span><span class="go">›</span></button>';
  if(cs.weak)h+='<button class="crow" id="bCoachWeak" type="button"><span class="ci">🎯</span><span class="ct"><b>'+t('coachWeakT',t(cs.weak.k))+'</b><small>'+t('coachWeakS',cs.weak.ok,cs.weak.n)+'</small></span><span class="go">›</span></button>';
  var ct=calcTrend();h+='<button class="crow" id="bCoachCalc" type="button"><span class="ci">🧮</span><span class="ct"><b>'+t('calcT')+' · '+t('calcLvl',calcLvl())+'</b><small>'+(ct?(ct.days>1&&ct.first!==ct.last?t('coachCalc',ct.lvl,ct.last,ct.first):t('coachCalc1',ct.lvl,ct.last)).replace(/^🧮 /,''):t('calcFrozen'))+'</small></span><span class="go">›</span></button>';
  if(cs.fast)h+='<div class="ctip">⏱ '+t('coachFastS',cs.fast.bad,cs.fast.ok)+'</div>';
  el.innerHTML=h;
  if($('bCoachWeak'))$('bCoachWeak').onclick=function(){var g=cs.weak.go;if(LISTS[g])quickSession(g);else go(g)};
  if($('bCoachCalc'))$('bCoachCalc').onclick=function(){startSession([{t:'drill',f:'calc',n:5}].filter(Boolean),'calc');X.back='home'};
  if($('bCoachRep'))$('bCoachRep').onclick=function(){startSession(rpt.slice(0,10).map(function(c){return {t:'card',id:c.id}}),'mine');X.back='home'};
  if($('bCoachLast'))$('bCoachLast').onclick=function(){startSession(lg.cards.slice(0,10).map(function(c){return {t:'card',id:c.id}}),'mine');X.back='home'};
}
/* Nov 20: the tile shows what the session really contains — left to master out of the whole list (it used to show only today's due cards) */
/* Nov 25 ("it says 4 of 49 — do I have 4 or 49? then it says 1/48 and gives me problems that are not my mistakes"): the tile shows ONE number —
   his own cards to solve right now — and the session is exactly those cards (no bank puzzles after them). Cards he got wrong today come
   back tomorrow ("+N mañana"); when nothing is left to solve, due reviews of solved cards; else "al día". */
/* Nov 29 ("Mis errores / Castiga: a lot of repeated positions"): 98 of his 142 own-mistake cards come from games with 2+ cards, a median
   of 4 plies apart — almost the same position, often back to back. A session now takes ONE card per moment of a game (cards of the same
   game within 5 plies wait until that one is solved) and never two cards of the same game in a row; the button counts exactly that. */
function spreadCards(L){var by={},out=[];L.forEach(function(c){var g=(c.games||['?'])[0],n=(c.line||[]).length,arr=by[g]||(by[g]=[]);
    if(arr.some(function(m){return Math.abs(m-n)<=5}))return;arr.push(n);out.push(c)});
  var res=[],last=null;while(out.length){var i=out.findIndex(function(c){return (c.games||['?'])[0]!==last});if(i<0)i=0;var c=out.splice(i,1)[0];res.push(c);last=(c.games||['?'])[0]}
  return res}
function tileState(kind){var cs=cardsOf(kind),nowL=spreadCards(cardQueue(kind)),rev=cs.filter(isDone);
  return {now:nowL,nw:nowL.length,later:0,rev:spreadCards(notDoneFirst(rev).reverse())}}
function fmtCount(kind){var es=LANG==='es',st=tileState(kind);
  if(st.nw)return '<strong>'+st.nw+'</strong>'+(es?'nuevos':'new');
  return '<strong>✓</strong>'+(es?'al día':'all done')}
if($('bOpen'))$('bOpen').onclick=function(){$('bToday').click()};
/* Dec 28, night ("with this new button the others are left over; it's annoying to have to do so much"): the home is ONE card. Hábitos, Planes, Patrones,
   Mejor jugada, Jugar and his cards wait in Aprender as free practice (no obligation); a session started there comes back there */
if($('xMore'))$('xMore').addEventListener('click',function(){if(location.hash==='#train')X.back='learn'});
$('bToday').onclick=function(){
  var d=dailyNow();if(d.done){buildToday((d.n||1)+1);d=S.daily}
  startSession(d.items,'today',d.idx);
};
document.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){var g=b.getAttribute('data-go');if(LISTS[g])quickSession(g);else go(g)}});

/* ---------- session runner ---------- */
var X={items:[],i:0,src:'',ok:0,back:'home'};
var cur=null,timers=[];
function later(f,ms){var id=setTimeout(f,ms);timers.push(id);return id}
function stopTimers(){if(typeof stopBar==='function')stopBar();timers.forEach(clearTimeout);timers=[]}
function startSession(items,src,from){X.endless=false;X.started=now();X.snap=progSnap();X.items=items.slice();X.i=from||0;X.src=src;X.ok=0;X.back=src==='today'?'rep':src==='ideas'?'learn':src==='rep'?'rep/'+repTab:src.split(':')[0];cur=null;go('train')}
/* when he leaves an exercise, store the whole time spent on it (answer + reading), so the daily plan fits his real pace */
function closeItemTime(){if(cur&&cur.logI!=null&&S.log&&S.log[cur.logI]&&cur.t0){S.log[cur.logI][3]=Math.min(300,Math.round((now()-cur.t0)/1000));S.log[cur.logI][4]=1;cur.logI=null;save()}}
/* Nov 25 ("I don't want to scroll… use the space"): on theory screens (text + example board) the board shrinks so text, board,
   example caption and the Next button all fit on the phone screen. Exercises keep a fixed board size (no jumping). */
function barTop(){var pr=$('fixProbe');if(!pr){pr=document.createElement('div');pr.id='fixProbe';pr.setAttribute('aria-hidden','true');
    pr.style.cssText='position:fixed;left:0;width:1px;height:54px;bottom:calc(12px + env(safe-area-inset-bottom));visibility:hidden;pointer-events:none';document.body.appendChild(pr)}return pr.getBoundingClientRect().top}
function fitIntro(){var db=$('demoBar'),demo=db&&!db.hidden,intro=cur&&cur.lintro;if(innerWidth>0||!cur||!cur.it||!(/theory$/.test(cur.it.t)||demo||intro))return;var bw=$('boardwrap');if(!bw||bw.hidden)return;
  if(intro&&!demo){var av=Math.floor(barTop()-10-bw.getBoundingClientRect().top),w0=bw.getBoundingClientRect().width;if(av<w0)bw.style.setProperty('max-width',Math.max(200,av)+'px','important');return}   /* Nov 30: the line intro's board ends above the bottom bar */
  /* Nov 27: also on the line demo ("I can't see the board": the fixed ◀ ▶ bar covered it) — the board shrinks to end above that bar */
  var top=bw.getBoundingClientRect().top+scrollY,avail=demo?Math.floor(barTop()-22-96-bw.getBoundingClientRect().top):innerHeight-top-150,w=bw.getBoundingClientRect().width;
  if(avail<w)bw.style.setProperty('max-width',Math.max(200,Math.round(avail))+'px','important')}
/* Dec 26 ("it says the opponent made a mistake and that's wrong, he is just trying the Alien Gambit"): a gambit line has its own lesson and
   positions; a session saved before that still holds the old 'Punish in the opening' item, so it is swapped here, before its intro card */
function gamSwap(){var it=X.items[X.i];if(!it||it.t!=='opun')return;var l=REP[it.op]&&REP[it.op].lines[it.i];if(!l||!l.gam)return;var q=gamItems(l.gam,1)[0];if(q)X.items[X.i]=q}
function renderItem(){preDrop();B.sliding=false;$('trBody').classList.remove('botlive');var pbm=$('pbarMe');if(pbm)pbm.hidden=true;try{$('guide').classList.remove('dvs');matChip(null)}catch(e){}expDrop();var sdc=document.querySelector('.sdcard');if(sdc)sdc.remove();$('s-train').classList.remove('exploring');$('trBody').classList.remove('indemo');
  if(PEEK)peekOff();var ns0=$('noteSheet');if(ns0)ns0.remove();closeItemTime();stopTimers();dclkStop();window.scrollTo(0,0);anOff();$('s-train').classList.remove('thpg');$('trBody').classList.remove('drillrev','alwatch','canexp','sfwatch','gating');if($('slotNav'))$('slotNav').innerHTML='';$('prompt').style.minHeight='';$('choices').classList.remove('fixbar');var pin=$('bPlanIn');if(pin)pin.remove();$('choices').classList.remove('four');$('demoBar').hidden=true;boardEl.classList.remove('nopieces');
  if(X.i>=X.items.length){endSession();return}
  $('boardwrap').style.removeProperty('max-width');setTimeout(fitIntro,80);$('s-train').classList.remove('msgonly');
  $('trBody').classList.remove('answered');gamSwap();var it=X.items[X.i];cur={it:it,answered:false,first:true,t0:now()};if(X.re)cur.re={};else{HOLD.k='';HOLD.n=0;HOLD.pc=null;HOLD.ask=null;HOLD.say=0}   /* Dec 23: pre-moves wherever the opponent answers on the board */
  cur.pre=!!it&&(['puz','line','alarm','keep','win','play','guess'].indexOf(it.t)>=0||(it.t==='drill'&&['trade','conv','keep','rush'].indexOf(it.f)>=0));$('bPrevEx').disabled=X.i===0;
  /* Dec 6 ("when I enter it says 1/15 and it feels weird"): a 10-position drill counted as 1 and each 'Ver el mate' puzzle as 1. The counter
     now counts PARTS: a theory card joins the exercise after it, and puzzles of the same lesson in a row are one part */
  var same=function(a,q){return !!a&&(/theory$/.test(a.t)||(a.t==='mist'&&q.t==='mist')||(a.t==='puz'&&q.t==='puz'&&a.l===q.l)||a.t==='ptheory')},parts=0,pi=0;
  X.items.forEach(function(q,j){if(!same(X.items[j-1],q))parts++;if(j===X.i)pi=parts});
  var one=X.items.filter(function(q){return !/theory$/.test(q.t)}),oi=X.items.slice(0,X.i+1).filter(function(q){return !/theory$/.test(q.t)}).length;   /* Dec 26: a single part (Patrones: its card + 10 positions) said 'Parte 1 de 1' → the positions */
  $('trCount').textContent=(/^hoy/.test(X.src)?(function(){var K=hoyKeys(X.items),i=0;while(i<K.length-1&&K[i].to<X.i)i++;return (i+1)+'/'+Math.max(1,K.length)})():parts===1&&one.length>1?Math.max(1,oi)+'/'+one.length:parts<X.items.length?t('partOf',pi,parts):(X.i+1)+'/'+X.items.length);$('trProg').style.width=(X.i/X.items.length*100)+'%';
  ['fb','why','choices','note'].forEach(function(id){$(id).innerHTML='';$(id).className=id==='fb'?'feedback':id;$(id).hidden=id!=='fb'});
  $('line').textContent='';$('trEnd').hidden=true;$('trBody').hidden=false;$('boardwrap').hidden=false;$('choices').classList.remove('grid');boardEl.classList.remove('nocoords');B.onMove=null;
  if(X.past===X.i&&X.revs&&X.revs[X.i]&&X.revs[X.i].length){X.past=null;cur.revs=X.revs[X.i];cur.past=true;cur.answered=true;setBtns({});showRev(cur.revs.length-1);return}
  var gg=blockGate(it);if(gg){readyGate(gg[0],gg[1],null,function(){it._g=1;renderItem()});return}
  if(it.t==='card'){var c=S.cards[it.id];if(!c){skip();return}
    /* Nov 30: a daily built earlier may still hold a card he has seen since — skip it (only the review he asks for shows done cards) */
    if(!cur.re&&X.src==='today'&&isDone(c)&&(S.cdone&&S.cdone[c.id]||0)<(X.started||0)&&!(c.reps>0&&(c.at||0)>=(X.started||0))){skip();return}
    cur.card=c;loadCard(c);thinkStart('card')}
  else if(it.t==='review'){loadReview(it)}
  else if(it.t==='gr'){loadGR(it)}
  else if(it.t==='grend'){loadGREnd(it)}
  else if(it.t==='line'){if(!REP[it.op]||!REP[it.op].lines[it.i]||REP[it.op].lines[it.i].off){skip();return}if(it.watch)watchLine(it.op,it.i);else loadLine(it.op,it.i,!!it.again)}
  else if(it.t==='msg'&&(it.k==='noMine'||it.k==='noPun')){
    /* Nov 25 (his screenshot: a 'nothing left' notice dressed as a session, with an empty bar, 1/1, Anterior, Terminar and Siguiente):
       a plain card — the message, a button to the OTHER tile when it has cards to solve, and Volver */
    $('s-train').classList.add('msgonly');$('boardwrap').hidden=true;var me0=it.k==='noMine'?'mine':'punish',oth=it.k==='noMine'?'punish':'mine',os=tileState(oth),on=os.now.length,rv=tileState(me0).rev.length;
    $('prompt').innerHTML='<div class="bigq">'+t(it.k+'T')+'</div><p class="lend">'+t(it.k+'D',esc(it.n||''))+'</p><div class="row msgbtns">'+
      (on?'<button class="btn primary" id="bMsgOther" type="button">'+t(oth==='punish'?'tPun':'tMine')+': '+on+' '+t('toSolve')+' ▶</button>':'')+
      (rv?'<button class="btn" id="bMsgRev" type="button">'+t('revSolved',rv)+'</button>':'')+
      '<button class="btn" id="bMsgBack" type="button">'+t('backHome')+'</button></div>';
    cur.answered=true;setBtns({});
    if($('bMsgOther'))$('bMsgOther').onclick=function(){$('s-train').classList.remove('msgonly');quickSession(oth)};
    if($('bMsgRev'))$('bMsgRev').onclick=function(){$('s-train').classList.remove('msgonly');quickSession(me0,true)};
    $('bMsgBack').onclick=function(){$('s-train').classList.remove('msgonly');X.items=[];go(X.back||'home')}}
  else if(it.t==='msg'){$('boardwrap').hidden=true;$('prompt').innerHTML='<div class="bigq">'+t(it.k+'T')+'</div><p class="lend">'+t(it.k+'D',esc(it.n||''))+'</p>';cur.answered=true;setBtns({next:true})}
  else if(it.t==='lpos'){if(!REP[it.op]||!REP[it.op].lines[it.i]){skip();return}loadLPos(it.op,it.i,it.ply);if(lineKnown(it.op,it.i))thinkStart('open')}
  else if(it.t==='opun'){if(!REP[it.op]||!REP[it.op].lines[it.i]||typeof REP[it.op].lines[it.i].key!=='number'){skip();return}loadOPun(it.op,it.i);thinkStart('open')}
  else if(it.t==='name'){if(!REP[it.op]||!REP[it.op].lines[it.i]){skip();return}loadName(it.op,it.i)}
  else if(it.t==='theory'){var lt=lessonById(it.l);if(!lt){skip();return}loadTheory(lt)}
  else if(it.t==='puz'){var lp=lessonById(it.l),pp=lp&&lp.p.filter(function(x){return x.id===it.id})[0];if(!pp){skip();return}loadPuz(lp,pp);thinkStart('puz',Math.max(1,Math.floor(pp.m.length/2)))}
  else if(it.t==='ftheory'){var ff=fundById(it.f);if(!ff){skip();return}loadFTheory(ff)}
  else if(it.t==='quiz'){var qq=quizById(it.id);if(!qq){skip();return}loadQuiz(qq)}
  else if(it.t==='alarm'){loadAlarm()}
  else if(it.t==='bot'){loadBot()}
  else if(it.t==='win'){loadWin()}
  else if(it.t==='keep'||(it.t==='drill'&&it.f==='conv')){loadKeep()}
  else if(it.t==='drill'&&it.f==='threat'){loadThreat()}
  else if(it.t==='drill'&&it.f==='want'){loadWant()}
  else if(it.t==='drill'){if(it.f==='flash')loadFlash();else if(it.f==='rush')loadRush();else if(it.f==='defend')loadDefend();else if(it.f==='game'||it.f==='mygames'||it.f==='best')loadGame();else if(it.f==='calc')loadCalc();else if(it.f==='judge')loadJudge();else if(it.f==='conv'||it.f==='convfast')loadConv();else if(it.f==='trade')loadTrade();else if(it.f==='safe')loadSafe();else if(it.f==='free')loadFree();else if(it.f==='how')loadHow();else loadDrill(it.f)}
  else if(it.t==='stheory'){var sx=stratById(it.s);if(!sx){skip();return}loadSTheory(sx)}
  else if(it.t==='plan'){loadPlan(it.s,it.k)}
  else if(it.t==='play'){var tx=techById(it.id);if(!tx){skip();return}loadPlay(tx)}
  else if(it.t==='oplan'){if(!REP[it.op]||!window.OPLAN||!OPLAN[it.op]){skip();return}loadOPlan(it.op,it.k)}
  else if(it.t==='ptheory'){loadPTheory(it.id)}
  else if(it.t==='sex'){loadSEx(it.id,it.k);thinkStart('plan')}
  else if(it.t==='sq'){loadSQ(it.id,it.k)}
  else if(it.t==='mid'){loadMid(it.g,it.k);thinkStart('mid')}
  else if(it.t==='guess'){loadGuess(it.op,it.k)}
  else if(it.t==='sys'){loadSys(it.op,it.k)}
  else if(it.t==='gplan'){loadGPlan(it.g)}
  else if(it.t==='gam'){loadGam(it.g,it.k)}
  else if(it.t==='mist'){loadMist()}
  else if(it.t==='rit'){loadRit()}
  else if(it.t==='systh'){loadSysTh(it.op)}
  else if(it.t==='idea'){var idea=IDEAS.filter(function(x){return x.id===it.id})[0];if(!idea){skip();return}loadIdea(idea)}
}
function skip(){X.i++;saveDaily();renderItem()}
function saveDaily(){if(X.src==='hoy'){saveHoy();return}if(X.src==='today'&&S.daily){S.daily.idx=X.i;if(X.i>=S.daily.items.length&&!S.daily.done){S.daily.done=true;
  S.days=S.days||{};S.days[S.daily.date||today()]=1;syncStreak()}save()}}
function itemDone(ok){var re=!!cur.re;
  if(!re)try{thinkDone(ok)}catch(e){}
  $('trBody').classList.add('answered');cur.answered=true;B.locked=true;B.onTap=null;if(ok&&cur.first&&!re)X.ok++;
  cur.retryFn=null;
  if(cur.it.t!=='theory'&&!re){S.log=S.log||[];S.log.push([now(),cur.it.t,ok&&cur.first?1:0,Math.min(600,Math.round((now()-(cur.t0||now()))/1000)),0,cur.it.t==='drill'?cur.it.f+':'+(cur.it.n||0):'']);if(S.log.length>4000)S.log=S.log.slice(-4000);cur.logI=S.log.length-1;save()}
  if(!re&&X.src==='today'&&ok&&cur.first&&S.daily)S.daily.ok=(S.daily.ok||0)+1;
  if(!re&&cur.it.t==='puz'&&cur.it.l==='w_mnet'){X.mn=(X.mn||0)+1;if(X.mn>=3||(X.mn>=2&&!X.items.slice(X.i+1).some(function(q){return q.l==='w_mnet'})))markW('mnet')}   /* Dec 2: 3 mating-net puzzles = today's tick */
  if(!re&&X.endless&&ok&&cur.first&&X.ok>0&&X.ok%10===0)$('fb').insertAdjacentHTML('beforeend',' <span class="cheer">🎉 '+t('cheer10',X.ok)+'</span>');
  setBtns({next:true});
  if(cur.anPath){var p=cur.anPath();if(p){var arr=B.arrows;anSet(p.start,p.moves,p.i==null?p.moves.length:p.i,p.base,p.own);if(p.keepArrows){B.arrows=arr;drawBoard()}B.onMove=anMove}}
  $('bNext').focus({preventScroll:true});
}
/* Nov 23 ("I tap Next by mistake because the buttons move; and Previous shows a NEW set, not the position I just saw"):
   (1) every reviewed drill position is kept (cur.revs, X.revs per item) and ‹ Anterior steps back through them — same positions, with
   their solution — before going to the previous item; (2) a next-button ignores taps for 0.7 s after it appears (tapLock). */
function tapLock(el,ms){if(!el)return;el.disabled=true;setTimeout(function(){el.disabled=false},ms||700)}
/* Dec 1 ("I tapped Siguiente and it was as if I had answered the next exercise wrong"): a new question's answer buttons often appear exactly
   where Siguiente was; they ignore taps for 0.4 s, so a double tap on Siguiente cannot answer the next position */
(function(){var ch=$('choices');if(!ch||!window.MutationObserver)return;new MutationObserver(function(){if(!cur||cur.answered)return;
  [].slice.call(ch.querySelectorAll('button')).forEach(function(b){if(b.disabled||b.dataset.ql)return;b.dataset.ql='1';b.disabled=true;setTimeout(function(){b.disabled=false;delete b.dataset.ql},400)})}).observe(ch,{childList:true})})();
function keepRevs(){if(cur&&cur.revs&&cur.revs.length&&cur.it&&cur.it.t==='drill'&&!cur.past){X.revs=X.revs||{};X.revs[X.i]=cur.revs}}
function showRev(i){var r=cur.revs[i];if(!r)return;$('boardwrap').hidden=false;cur.rvL=null;cur.lnWhy=null;cur.rvTok=null;cur.revI=i;dclkPause();cur.answered=true;anOff();$('trBody').classList.add('answered');$('trBody').classList.add('drillrev');
  setBoard(r.fen,r.flip);anSet(r.fen,r.moves,Math.min(1,r.moves.length),0,r.ok?1:0);B.onMove=anMove;if(r.arrows&&r.arrows.length){B.arrows=r.arrows;drawBoard()}
  $('fb').className='feedback '+(r.ok?'good':'bad');$('fb').innerHTML='<span class="pill revp">'+t('revPast',i+1,cur.revs.length)+'</span> '+r.html;
  if(r.why){$('why').innerHTML='';showWhy([r.why])}else $('why').hidden=true;
  var last=i>=cur.revs.length-1,ch=$('choices');ch.hidden=false;ch.classList.remove('grid');
  ch.innerHTML='<button class="btn primary" id="bRevNext">'+(last&&!cur.past&&!cur.inPause?t('revBack'):t('flashNextR'))+'</button>';tapLock($('bRevNext'));
  $('bRevNext').onclick=function(){
    if(!last){showRev(i+1);return}
    if(cur.past){X.i++;saveDaily();renderItem();return}
    anOff();cur.answered=false;cur.revI=null;cur.inPause=false;$('trBody').classList.remove('answered');$('trBody').classList.remove('drillrev');B.onMove=null;B.arrows=[];$('why').hidden=true;
    if(cur.revNext)cur.revNext();dclkResume()};
}
$('bPrevEx').onclick=function(){
  if(cur&&cur.revs&&cur.revs.length){var i=cur.revI!=null?cur.revI-1:cur.inPause?cur.revs.length-2:cur.revs.length-1;if(i>=0){showRev(i);return}}
  if(X.i>0){keepRevs();X.i--;if(X.items[X.i].t==='drill'&&X.revs&&X.revs[X.i])X.past=X.i;saveDaily();renderItem()}};
$('bNext').onclick=function(){if(cur&&cur.thNext&&!EXP&&cur.thNext())return;keepRevs();X.i++;hoyFill();saveDaily();renderItem()};
function endSession(){closeItemTime();dclkStop();
  $('trBody').hidden=true;$('trEnd').hidden=false;$('trProg').style.width='100%';
  var L=[],n=X.items.length,stk=function(k){return k?t(k===1?'streak1':'streak',k):''},sk='';
  if(X.src==='weak'&&n){wStamp();sk=stk(wstreakN())}
  if(X.src==='plans'&&n){S.pdays=S.pdays||{};S.pdays[today()]=1;save();sk=stk(pstreakN());
    var L0=X.items[0]&&X.items[0].id&&sLesson(X.items[0].id),pg=L0&&sProg(L0);
    if(pg)L.push(pg.ok>=pg.goal?t('sLessDone',tt(L0.t)):(pg.goal-pg.ok===1?t('sLessMore1'):t('sLessMore',pg.goal-Math.min(pg.ok,pg.goal))))}
  if(X.src==='pat'&&n){S.patdays=S.patdays||{};S.patdays[today()]=1;save();var pl=patCur();L.push(pl?t('patLeft',tt(pl.t),patProg(pl).ok,patProg(pl).goal):t('patAll'))}
  if(X.src==='today'){saveDaily();sk=stk(S.streak.n)}if(X.src==='hoy'){saveHoy();sk='';L.push(t('hoyCnt',hoySteps()[1],stk(fullStreakN())),t('hoyTake'))}
  $('trEndT').textContent=n?t('sessDone'):t('sessEmpty');$('trEndS').textContent=n&&X.src!=='hoy'?t('sessSum',X.ok,n):'';if(X.src==='hoy'&&n)$('trCount').textContent=hoySteps().join('/');
  $('trEndA').innerHTML=L.map(function(x){return '<span class="eln">'+esc(x)+'</span>'}).join('')+(sk?'<span class="eln">'+esc(sk)+'</span>':'')+(advTxt()?'<span class="eln">'+advTxt()+'</span>':'');
}
$('bEndHome').onclick=function(){go(X.back||'home')};
function setBtns(o){if(o.next&&!('retry' in o)&&cur&&cur.answered&&cur.retryFn)o=Object.assign({retry:true},o);   /* «Otra vez» stays next to Siguiente after a miss */
  if(o.show&&!shOk())o=Object.assign({},o,{show:false});   /* v535: from the 3rd miss on */
  var map={hint:'bHint',show:'bShow',bad:'bBad',good:'bGood',next:'bNext',retry:'bRetry',scan:'bScan',yours:'bYours'};
  var wasHidden=$('bNext').hidden;Object.keys(map).forEach(function(k){$(map[k]).hidden=!o[k]});if(o.next&&wasHidden)tapLock($('bNext'));if(AN.on&&!$('guide').hidden)guideRender();
  rowFix();
}
/* Nov 30 ("leave the buttons in a single place; I don't want to be clicking all over the screen"): on phones the trainer's button row
   (Escanear · Pista · Ver respuesta · Otra vez · Siguiente) is the fixed bar at the bottom whenever one of its buttons shows — it used to
   sit under the board and slide down each time a message appeared */
function rowFix(){var row=document.querySelector('#s-train .tright>.row');if(!row)return;
  var any=[].some.call(row.querySelectorAll('.btn'),function(b){return !b.hidden&&getComputedStyle(b).display!=='none'});row.classList.toggle('rowfix',any)}
function kindPill(k,extra){var m={mine:['kMine','mist'],punish:['kPun','good'],rep:['kRep','rep'],name:['kName','rep'],puz:['kPuz','idea'],trap:['kTrap','blun'],idea:['kIdea','idea']}[k];
  return '<span class="pill '+m[1]+'">'+t(m[0])+'</span>'+(extra?' <span class="small">'+extra+'</span>':'')}
function sideTxt(side){return ''}  /* the big badge above the board already says it */

/* the analysis bar's quick engine (about a second) can disagree with the deep check (depth 18) behind each card;
   seed the deep numbers so the best move / equally good moves are never called mistakes and the bar matches the explanation */
function seedDeep(c,fen){try{
  var v=c.kind==='mine'?c.s0:c.s1;if(v==null||!c.best)return;var w=toW(v,c.side);
  AN.ev[fen]={w:w,pv:(c.pvBest&&c.pvBest.length?c.pvBest:[c.best]).slice()};
  var after=function(san){var b=new Chess(fen);return b.move(san,{sloppy:true})?b.fen():null};
  var f1=after(c.best);if(f1){AN.ev[f1]={w:w,pv:(c.pvBest||[]).slice(1)};AN.good[f1]=1}
  (c.alts||[]).forEach(function(a){var f=after(a);if(f){AN.good[f]=1;if(!AN.ev[f])AN.ev[f]={w:w,pv:[]}}});
  if(c.kind==='mine'&&c.played&&c.s1!=null){var fp=after(c.played);if(fp&&fp!==f1)AN.ev[fp]={w:toW(c.s1,c.side),pv:(c.pvBad||[]).slice()}}
}catch(e){}}
/* card: own mistake or punish */
function loadCard(c){
  seenPuz(c.id);cardShown(c);
  var fen=fenOf(c.line),prev=c.line.length?fenOf(c.line.slice(0,-1)):null;
  matChip(fen,c.side);setBoard(fen,c.side==='b',c.line[c.line.length-1],prev);slideIn();
  var ref=c.kind==='mine'?c.s0:c.s1;cur.fen=fen;cur.ref=ref;warmLook(fen);
  setBar(toW(ref,c.side),false);
  var head=kindPill(c.kind==='mine'?(c.trap?'trap':'mine'):'punish',sideTxt(c.side));
  if(c.kind==='punish'&&(c.s0||0)<=-150)head+=' <span class="pill come">'+t('kComeback')+'</span>';
  var p=c.kind==='mine'?(c.line.length?t('oppJust',esc(c.line[c.line.length-1]))+' ':'')+t('pMineFind'):t('pPun2',esc(c.oppMove));
  $('prompt').innerHTML='<div class="op">'+head+'</div>'+p;
  cur.anPath=function(){return {start:INIT,moves:c.line.concat(cur.okMove?[cur.okMove]:[]),i:c.line.length+(cur.okMove?1:0),base:c.line.length,keepArrows:true}};
  seedDeep(c,fen);
  anSet(INIT,c.line,c.line.length);B.onMove=onCardMove;
  setBtns({scan:true,hint:true,show:true});Engine.init();
}
function moveLine(line,n){var o='';n=n==null?line.length:n;for(var i=0;i<n;i++){if(i%2===0)o+=(i/2+1)+'. ';o+=esc(line[i])+' '}return o+(n%2===0?'':'…')}
function onCardMove(mv){
  var c=cur.card;if(cur.answered)return;B.locked=true;
  var col=c.side,fen0=cur.fen;
  if(mv.san===c.best){B.marks[mv.to]='ok';drawBoard();cardResult(true,mv.san,c.kind==='mine'?c.s0:c.s1,c.pvBest?c.pvBest.slice(1):null);return}
  if((c.alts||[]).indexOf(mv.san)>=0){B.marks[mv.to]='ok';drawBoard();cardResult(true,mv.san,cur.ref,null);return}
  if(c.kind==='mine'&&mv.san===c.played&&c.pvBad){B.marks[mv.to]='bad';drawBoard();cardResult(false,mv.san,c.s1,c.pvBad);return}
  $('fb').className='feedback';$('fb').textContent=t('checking',mv.san);
  dclkPause();   /* Dec 18 ("I make my move and the clock continues"): his time ends when he moves, not when the phone's engine finishes checking it */
  liveBA(fen0,B.chess.fen()).then(function(x){
    if(x.a==null||x.b==null){B.marks[mv.to]='bad';drawBoard();cardResult(false,mv.san,null,null);return}
    var drop=wp(x.b)-wp(x.a);cur.refLive=x.b;
    B.marks[mv.to]=drop<8?'ok':'bad';drawBoard();cardResult(drop<8,mv.san,x.a,x.pv);
  });
}
function cardResult(ok,san,sAfter,pvAfter){
  var c=cur.card,col=c.side,fen0=cur.fen,best=c.best;
  var first=!(c.reps>0);gradeObj(c,ok);if(!ok&&!cur.re){c.due=now()+3*864e5;save()}
  if(ok&&first&&!cur.re&&(c.box||0)<2){c.box=2;c.due=now()+DAYS[2]*864e5-36e5;save()}   /* Nov 25: right the first time = done for now (back in 3 days, after the new ones) */
  if(ok&&!cur.re){var g0=(c.games||['?'])[0],n0=(c.line||[]).length;cardsOf(c.kind).forEach(function(o){if(o!==c&&(o.games||['?'])[0]===g0&&Math.abs((o.line||[]).length-n0)<=5&&o.best===c.best&&o.last!==1){o.box=c.box;o.due=c.due;o.reps=(o.reps||0)+1;o.last=1;cardShown(o)}});save()}   /* Nov 30: the same exercise twice (same game moment, same answer) */
  if(!ok&&canHold(san)){holdItem({fen:fen0,prev:c.line.length?fenOf(c.line.slice(0,-1)):null,last:c.line[c.line.length-1]||null,me:col,flip:col==='b',his:san==='—'?null:san,line:pvAfter,ea:sAfter,eb:cur.refLive!=null?cur.refLive:cur.ref,best:best,
    head:c.kind==='mine'&&san===c.played?t('gamBadGame','<b class="mono">'+esc(san)+'</b>'):null,reveal:function(){cardResult(ok,san,sAfter,pvAfter)}});return}
  if(ok||HOLD.rev){HOLD.pc=null;HOLD.ask=null}
  var drop=sAfter==null?30:Math.max(0,wp(cur.refLive!=null?cur.refLive:cur.ref)-wp(sAfter));
  var msg=san==='—'?t('bestWas',esc(best)):ok?(san===best?t('correct','<span class="mono">'+esc(san)+'</span>'):t('alsoGood','<span class="mono">'+esc(san)+'</span>','<span class="mono">'+esc(best)+'</span>'))
    :(c.kind==='mine'&&san===c.played?t('wrongPlayed','<span class="mono">'+esc(san)+'</span>'):t('wrong','<span class="mono">'+esc(san)+'</span>'))+' '+t('bestWas',esc(best))+' '+t('again');
  $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=(ok?'✓ ':'✗ ')+msg;   /* Dec 24: one short line like every other verdict; how good the move was is the badge on the piece */
  if(ok&&san!=='—'){cur.okMove=san;cur.yourOk=san!==best}
  var ba=arrowFor(fen0,best,'#2C8A57');B.arrows=ba&&(!ok||san!==best)?[ba]:[];
  /* why */
  var w=[],ply=c.line.length,bestPv=c.pvBest&&c.pvBest.length?c.pvBest:[best];
  if(c.kind==='mine'){
    var tb=visOf(c)==='win'?teachWin(fen0,bestPv,col):teachBad(fen0,c.played,c.pvBad,col);
    var box=visOf(c)==='win'?teachBox(tb,t('tMissed',sanH(c.played))):teachBox(tb);if(!box&&visOf(c)!=='win')box=teachBox(teachWin(fen0,bestPv,col),t('tMissed',sanH(c.played)));
    w.push(box||t('tNoIdea'));
    if(!ok&&san!=='—'&&san!==c.played&&pvAfter){var t2=teachBad(fen0,san,pvAfter,col);if(t2)w.push('<b>'+t('tYours',sanH(san))+'</b>'+teachBox(t2))}
    var th=c.threat&&c.threat.pv&&c.threat.pv.length?explainBest(fen0,best,null,c.s0,col,c.threat,c.s0)[0]:null;if(th&&/threat|amenaza/i.test(th))w.push(th);
    if(c.pvBad&&visOf(c)!=='win')w.push(fold(t('stIf',esc(c.played)),story(fen0,[c.played].concat(c.pvBad),col,4)));
    w.push(fold(t('stBest',esc(best)),story(fen0,bestPv,col,5)));
  }else{
    w.push(teachBox(teachWin(fen0,bestPv,col),t('tPunLead',sanH(c.oppMove)))||t('tNoIdea'));
    if(!ok&&san!=='—'&&pvAfter){var t3=teachBad(fen0,san,pvAfter,col);if(t3)w.push('<b>'+t('tYours',sanH(san))+'</b>'+teachBox(t3))}
    if(c.oppBest&&c.oppBest!==c.oppMove)w.push(t('oppShould','<span class="mono">'+esc(c.oppBest)+'</span>'));
    w.push(fold(t('stBest',esc(best)),story(fen0,bestPv,col,5)));
  }
  showWhy(w);
  cur.badLine=c.kind==='mine'&&c.pvBad?[c.played].concat(c.pvBad.slice(0,6)):(!ok&&pvAfter?[san].concat(pvAfter.slice(0,6)):null);
  /* Nov 19: show only the start of the good line (3 plies) so the idea is clear; long engine lines confused him */
  cur.goodLine=c.pvBest?c.pvBest.slice(0,c.kind==='punish'?6:3):[best];   /* punish: show it until the material is actually won */
  /* your own idea (not the game move, not the best): its line too, so you can see why it is (or isn't) as good */
  cur.yourLine=san!=='—'&&san!==best&&san!==(cur.badLine&&cur.badLine[0])&&pvAfter&&pvAfter.length?[san].concat(pvAfter.slice(0,6)):null;
  ['badLine','yourLine'].forEach(function(z){if(cur[z])cur[z]=trimLine(fen0,cur[z],col,2)});cur.goodLine=trimLine(fen0,cur.goodLine,col,1);
  cur.lnWhy={};if(c.kind==='mine'&&c.pvBad)cur.lnWhy[cl0(c.played)]=lnW(teachBad(fen0,c.played,c.pvBad,col));
  if(san!=='—'&&san!==best&&san!==c.played&&pvAfter&&pvAfter.length)cur.lnWhy[cl0(san)]=ok?null:lnW(teachBad(fen0,san,pvAfter,col));
  var gw=lnW(teachWin(fen0,bestPv,col));if(gw){gw.n=1;if(c.kind==='mine')gw.hb='';cur.lnWhy[cl0(best)]=gw}
  itemDone(ok);
  setBtns({next:true,bad:!!cur.badLine,good:true,yours:!!cur.yourLine});
  $('bBad').textContent=t('bBadLine',cur.badLine?cur.badLine[0]:'');if(cur.yourLine)$('bYours').textContent=t('bYourLine',san);
  /* load the line he needs to see right away, so the coach bubble above the board can walk him through it with ▶ */
  /* Nov 19 fix: open the line AFTER his move so the board keeps what he played (it used to jump back to the position before it) */
  var auto=HOLD.rev?null:ok?(san!=='—'&&san!==best&&pvAfter&&pvAfter.length?[san].concat(pvAfter.slice(0,6)):cur.goodLine):(c.kind==='punish'?null:(san===c.played?cur.badLine:(cur.yourLine||cur.badLine)));
  if(auto&&auto.length>1&&san!=='—'&&auto[0]===san){try{showLine(auto);AN.i=Math.min(AN.moves.length,AN.base+1);anRender();if(!ok)autoStep(1,900)}catch(e){}}
  /* punish missed: the lesson is HOW to punish — walk him through the winning line from the exercise position */
  else if(!ok&&c.kind==='punish'&&cur.goodLine&&cur.goodLine.length>1){try{cur.punMiss=true;showLine(cur.goodLine);AN.i=AN.base;anRender();autoStep(1,900)}catch(e){}}
  else if(!ok&&(san==='—'||HOLD.rev)&&(cur.badLine||cur.goodLine)){try{showLine(cur.goodLine);AN.i=AN.base;anRender();autoStep(1,900)}catch(e){}}
}
function showWhy(list){if(!list.length)return;$('why').hidden=false;var body='<ul>'+list.map(function(x){return '<li>'+x+'</li>'}).join('')+'</ul>';
  /* phones: folded, the coach bubble above the board is the main explanation */
  $('why').innerHTML=window.innerWidth<980?'<details><summary>'+t('gReadAll')+'</summary>'+body+'</details>':'<h3>'+t('why')+'</h3>'+body;if(AN.on)guideRender()}
/* ---------- analysis board: step through any line yourself (◀ ▶), and after answering move freely with live engine ---------- */
var INIT=new Chess().fen();
var AN={on:false,start:INIT,moves:[],i:0,base:0,tok:0,ev:{},good:{}};
function anSet(start,moves,i,base,own){AN.busy=false;AN.au=0;AN.st=(AN.st||0)+1;AN.known=moves.length;AN.end0=moves.length;AN.i_moved=false;AN.on=true;AN.start=start;AN.moves=moves.slice();AN.i=Math.max(0,Math.min(i,AN.moves.length));AN.base=base==null?AN.i:base;AN.own=own==null?AN.i:own;$('anBar').hidden=false;$('line').hidden=true;anRender()}
/* Nov 20 ("the bar says mate in 1, so counting is easy"): the eval bar never shows before he answers — every new position starts hidden */
function anOff(){AN.on=false;AN.tok++;if($('navfix'))$('navfix').hidden=true;setBar(null,false);$('anBar').hidden=true;if($('guide'))$('guide').hidden=true;B.badges={};B.rings={};$('anStory').innerHTML='';$('line').hidden=false;$('anEval').innerHTML=''}
function anChess(n){var c=new Chess(AN.start);for(var k=0;k<n&&k<AN.moves.length;k++){if(!c.move(AN.moves[k],{sloppy:true}))break}return c}
/* ---------- Coach bubble (Nov 19, "too much text, square names and numbers; I don't see text that is elsewhere; show it on the board") ----------
   After he answers, a bubble right above the board explains the line one move at a time, in one short sentence with an icon,
   with no square names or move notation: rings and badges on the board show WHERE. Big ◀ ▶ in the bubble step through the line
   (it drives the analysis bar). The long written explanation stays below, folded on phones. */
var GN={es:{p:'peón',n:'caballo',b:'alfil',r:'torre',q:'dama',k:'rey'},en:{p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}};
function gPc(type,mine){var es=LANG==='es';return (mine?(es?'tu ':'your '):(es?'su ':'their '))+GN[es?'es':'en'][type]}
/* Dec 25: chess.js 0.10.3's board() has no square names, so this always gave undefined and the king never got its ring (check, mate) */
function kingSq(c,col){var o='';'abcdefgh'.split('').forEach(function(f){for(var k=1;k<9;k++){var p=c.get(f+k);if(p&&p.type==='k'&&p.color===col)o=f+k}});return o}
function guideStep(c0,m,c1,col,prevTo){
  var mine=m.color===col,me=mine,parts=[],ic='',badges={},rings={},bad=mine?'g':'r',good=mine?'g':'r';
  var ofMe=function(type){return gPc(type,!mine)};   /* the captured/attacked piece belongs to the other side */
  if(c1.in_checkmate()){var ks=kingSq(c1,c1.turn());if(ks){badges[ks]='#';rings[ks]=mine?'g':'r'}return {ic:'♚',txt:t(mine?'gMateMe':'gMateOpp'),badges:badges,rings:rings,who:mine?'me':'op'}}   /* Nov 23: 'who' was missing, so his own mates showed as RIVAL */
  if(m.captured){   /* Dec 25: no coin on captures any more — a coin with a star read as 'best move', and the piece coming off the board says it */
    if(prevTo===m.to){ic='↩';parts.push(t(mine?'gRecapMe':'gRecapOpp',ofMe(m.captured)))}
    else if(!canTake(c1,m.to)){ic='✓';parts.push(t(mine?'gFreeMe':'gFreeOpp',ofMe(m.captured)))}
    else{ic='⚖';parts.push(t(mine?'gTakeMe':'gTakeOpp',ofMe(m.captured)))}}
  if(m.promotion){ic=ic||'★';parts.push(t('gPromo'))}
  var chk=c1.in_check();
  var tg=[];try{var x=new Chess(flipTurn(c1.fen(),m.color));x.moves({square:m.to,verbose:true}).forEach(function(a){if(!a.captured||a.captured==='k')return;
    x.move(a.san);var def=canTake(x,a.to);x.undo();if(VAL[a.captured]>=3&&(VAL[a.captured]>VAL[m.piece]||!def))tg.push({sq:a.to,type:a.captured})})}catch(e){}
  if(chk){var ks2=kingSq(c1,c1.turn());if(ks2){rings[ks2]='r';badges[ks2]='+'}}
  if((tg.length>=2)||(chk&&tg.length>=1)){ic='⚔';var A=chk?'k':tg[0].type,Bt=chk?tg[0].type:tg[1].type;tg.forEach(function(o){rings[o.sq]=mine?'g':'r'});badges[m.to]='⚔';
    parts.push(t('gFork',gPc(m.piece,mine),ofMe(A),ofMe(Bt)))}
  else{if(chk){ic=ic||'✚';parts.push(t(mine?'gCheckMe':'gCheckOpp'))}
    if(tg.length===1){ic=ic||'👀';rings[tg[0].sq]=mine?'g':'r';parts.push(t('gAtt',gPc(m.piece,mine),ofMe(tg[0].type)))}}
  if(!parts.length||(parts.length===1&&m.captured)){var lt=lineTactic(c1,m.to);if(lt){ic=ic||'📌';rings[lt.a.sq]=mine?'g':'r';rings[lt.b.sq]=mine?'g':'r';badges[m.to]=lt.k==='pin'?'📌':'➶';
    parts.push(t(lt.k==='pin'?'gPin':'gSkewer',gPc(m.piece,mine),ofMe(lt.a.p.type),ofMe(lt.b.p.type)))}}
  if(!chk&&!m.captured){try{var y=new Chess(flipTurn(c1.fen(),m.color));if(y.moves().some(function(z){y.move(z);var mt=y.in_checkmate();y.undo();return mt})){ic=ic||'⚠';parts.push(t(mine?'gMateThrMe':'gMateThrOpp'))}}catch(e){}}
  if(!parts.length)return {ic:'·',txt:'',badges:badges,rings:rings,who:mine?'me':'op'};   /* Dec 24: 'Mueves tu peón' said nothing — the move slides on the board, that is enough */
  var s=parts.length>1&&/^[^ ]+:/.test(parts[1])?parts[0]+'. '+parts[1].charAt(0).toUpperCase()+parts[1].slice(1):parts.slice(0,2).join(LANG==='es'?' y ':' and ');s=s.charAt(0).toUpperCase()+s.slice(1)+'.';
  return {ic:ic,txt:s,badges:badges,rings:rings,who:mine?'me':'op'};
}
/* what the line wins or loses from the exercise position to here */
/* Dec 24 (his words: "animate the explanations better; it feels odd to follow: the content, the order, the place, everything"): ONE way to explain, everywhere —
   verdict above the board (✓/✗, one line) → the board shows it by itself (the move and the answer slide in, arrows draw themselves) →
   under the board ONE sentence with the why, which stays still while the board moves → ▶ goes on move by move → at the end the result and
   the question for next time. The lines to compare are chips under the verdict (green = the good one, red = the other). */
function coachHTML(st,tag,md,res,hb){return '<div class="gtxt '+st.who+'">'+(st.ic&&st.ic!=='·'?'<span class="gic">'+st.ic+'</span>':'')+'<span><small>'+t(st.who==='me'?'gYou':'gOpp')+' <b class="gsan mono">'+esc(tag)+'</b> <span class="gmat '+(md>0?'up':md<0?'down':'')+'">⚖ '+(md>0?'+'+md:md<0?String(md).replace('-','−'):'=')+'</span></small>'+esc(st.txt)+(res?'<b class="gres">'+res+'</b>':'')+(hb?'<span class="ghab">'+hb+'</span>':'')+'</span></div>'}
function whyHTML(h,res,hb){if(hb&&String(h).replace(/<[^>]+>/g,'').length>100)hb='';if(res&&/pierd|gana|mate|salva|lose|win|save/i.test(h.replace(/<[^>]*>/g,'')))res='';   /* the sentence already says it */
  return '<div class="gtxt gwhy"><span>'+h+(res?' <b class="gres">'+res+'</b>':'')+(hb?'<span class="ghab">'+hb+'</span>':'')+'</span></div>'}
/* a line stops where the story ends: once the material it wins or loses is settled, the engine's quiet moves after it are left out (min = plies always kept) */
function trimLine(fen,mv,col,min){try{mv=padPv(fen,mv);var c=new Chess(fen),b0=bal(c,col),L=[];for(var i=0;i<mv.length;i++){if(!c.move(mv[i],{sloppy:true}))break;L.push(bal(c,col)-b0);if(c.in_checkmate())return mv.slice(0,i+1)}
  var f=L[L.length-1];if(!f)return mv;var k=L.length;while(k>1&&L[k-2]===f)k--;return mv.slice(0,Math.max(k,min||1))}catch(e){return mv}}
function habit1(k){var C=CONCEPT[k];if(!C)return '';var h=tt(C.habit),i=h.indexOf('?');return esc(i>0?h.slice(0,i+1):h)}   /* one question, not two */
/* the teacher sentence without its move list (the board plays it) + the habit question of that idea */
function lnW(o){if(!o||!o.txt)return null;var x=esFix(o.txt.charAt(0).toUpperCase()+o.txt.slice(1)).replace(/:\s*<span class="mono">[^<]*<\/span>(?=\.|$)/g,'');
  return {h:x,hb:o.k?habit1(o.k):''}}
function guideResult(col){var a=anChess(AN.base),b=anChess(AN.i);if(b.in_checkmate())return '';
  /* Dec 21 (his screenshot: a line ending 33…Qxb1 said "you win a rook" — Rxb1 takes the queen back next): a line that stops in the
     middle of a trade is finished with the obvious recaptures (padPv) before the material is counted */
  try{var pm=AN.moves.slice(AN.base,AN.i),pp=padPv(a.fen(),pm);if(pp.length>pm.length){b=new Chess(a.fen());pp.forEach(function(x){b.move(x,{sloppy:true})})}}catch(e){}
  var d=bal(b,col)-bal(a,col);
  if(d>=1&&cur&&cur.trPre===d&&AN.base===0)return t('gResBack');
  return d>=1?t('gResWin',matTxt(d)):d<=-1?t(cur&&(cur.opun||cur.puz)&&ownLine()?'gResSac':'gResLose',lossTx(a.fen(),b.fen(),col,d)):''}
/* is the line on the board the one that goes wrong? (the red chip, or a line where he ends up losing) */
function anBad(){var m0=cl0(AN.moves[AN.base]||''),L=(cur.rvL||[]).filter(function(x){return AN.base===0&&cl0(x.moves[0])===m0})[0];if(L)return L.c==='bad';
  if(cur.goodLine&&cur.goodLine.length&&cl0(cur.goodLine[0])===m0)return false;var bl=[cur.badLine,cur.yourOk?null:cur.yourLine].filter(function(x){return x&&x.length&&cl0(x[0])===m0})[0];if(bl)return true;
  if(ownLine())return false;
  return lineBad(anChess(AN.base).fen(),AN.moves.slice(AN.base),B.flip?'b':'w')}
/* Dec 25 (his screenshot: "¡Eso! Bxh7+" on the green board of what goes wrong, material −5 and "you win a piece"): the line of the exercise itself is
   the good one even when it gives material (a sacrifice); its result then says so instead of "you lose" */
/* v527 (his screenshot: "✗ Qxd5 no era. Aquí tocaba hxg5" with a "?!" on hxg5: "but the icon says something else"): the badge came from two quick looks
   of the phone. A move an exercise calls right never gets a worse badge than ✓: okLn = the good line of a comparison is on the board (★ on his moves),
   OKM = every move of his that was accepted in this visit (at worst ✓, also in free analysis) */
var OKM={};function okKey(f,m){return String(f).split(' ').slice(0,4).join(' ')+'|'+cl0(m)}function okMv(f,m,best){if(f&&m){var k=okKey(f,m);OKM[k]=best||OKM[k]===2?2:1}}
function okLn(){if(!cur||!cur.rvL||AN.i_moved||AN.base!==0||!AN.moves.length)return false;var m0=cl0(AN.moves[0]);return cur.rvL.some(function(x){return x.c==='ok'&&cl0(x.moves[0])===m0})}
function ownLine(){return !!(cur&&!AN.i_moved&&(cur.opun||cur.puz||cur.lpos||cur.mid||cur.guess))}
function guideRender(){
  var el=$('guide');if(!el)return;if(cur&&(cur.rep||cur.oplan)&&!AN.i_moved){if(cur.oplan)return;if(cur.rep&&AN.i===AN.end0){tone(anTone());return}}
  if(!AN.on||!cur||!cur.answered||!AN.moves.length){tone(cur&&cur.answered?anTone():false);el.hidden=true;B.badges={};B.rings={};return}
  var col=B.flip?'b':'w',h='',st=null;B.badges={};B.rings={};
  if(AN.i>0&&AN.i>AN.base){var c0=anChess(AN.i-1),hist=anChess(AN.i).history({verbose:true}),m=hist[hist.length-1],prevTo=null;
    if(AN.i-2>=0){var hp=anChess(AN.i-1).history({verbose:true}),pm=hp[hp.length-1];if(pm&&pm.captured)prevTo=pm.to}
    if(m)st=guideStep(c0,m,anChess(AN.i),col,prevTo);if(st&&!AN.i_moved&&AN.i-AN.base>=2&&AN.moves[AN.i]&&bal(anChess(AN.moves.length),col)-bal(anChess(AN.base),col)<=-1){var dt=dropTx(c0,m,AN.moves[AN.i],col);if(dt)st=Object.assign({},st,{txt:dt,ic:''})}}
  var n=AN.moves.length-AN.base,k=AN.i-AN.base;
  var wy=cur.lnWhy&&!AN.i_moved&&AN.moves.length>AN.base?cur.lnWhy[cl0(AN.moves[AN.base])]:null,atE=AN.i_moved?AN.i>=AN.moves.length:AN.i===AN.end0,endL=atE&&AN.i>AN.base;
  if(wy&&k>=0&&k<=(wy.n||2)){if(st){B.badges=st.badges;B.rings=st.rings}if(wy.rings)B.rings=wy.rings;h=whyHTML(wy.h,endL&&!wy.nr?esc(guideResult(col)):'',endL?wy.hb:'')}
  else if(cur.g0&&AN.i<=AN.base+1){h='<div class="gtxt me"><span class="gic">💡</span><span>'+chessLinks(esc(cur.g0))+'</span></div>'}
  else if(st){B.badges=st.badges;B.rings=st.rings;var res=atE?guideResult(col):'';
    /* Nov 20: running material count from the exercise position ("I don't hold the pieces I'm taking") */
    var md=bal(anChess(AN.i),col)-bal(anChess(AN.base),col),mtag;
    var pf=anChess(AN.i-1).fen().split(' '),mvTag=(!AN.i_moved&&AN.i>AN.end0?t('lsEng')+' · ':'')+pf[5]+(pf[1]==='w'?'. ':'… ')+(m?m.san:'');
    h=coachHTML(st,mvTag,md,res?esc(res):'',endL&&wy?wy.hb:'')}
  else if(AN.i===AN.base&&cur.punMiss)h='<div class="gtxt"><span class="gic">⚔</span><span><b>'+esc(t('gHowPunish'))+'</b><small class="gsub">'+esc(t('gStart'))+'</small></span></div>';
  else if(AN.i>=AN.base&&cur.gk&&CONCEPT[cur.gk])h='<div class="gtxt"><span><b>'+esc(tt(CONCEPT[cur.gk].t))+'</b> — '+esc(tt(CONCEPT[cur.gk].habit))+'<small class="gsub">'+esc(t('gStart'))+'</small></span></div>';
  else h='';   /* Nov 30 ("I don't want so many things that aren't needed"): no "Tap ▶ to see…" sentence */
  /* Nov 24 ("the arrows move because of the text"): the ◀ ▶ row goes on TOP of the bubble, so the text below never pushes it */
  /* Nov 29 ("everything should stay without scrolling"): the line buttons ("Ver qué pasa tras X" / "Ver la línea buena") become small chips in this
     row (the one being shown is filled) and "Leer más" a round (i), so the bubble needs no extra rows under it */
  var cur0=AN.moves.slice(AN.base).join(' '),chips=[['bBad',cur&&cur.badLine,cur&&cur.badLine?cur.badLine[0]:''],['bYours',cur&&cur.yourLine,cur&&cur.yourLine?cur.yourLine[0]:''],['bGood',cur&&cur.goodLine,cur&&cur.goodLine?cur.goodLine[0]:'']]
    .filter(function(c){return c[1]&&c[1].length&&$(c[0])&&!$(c[0]).hidden}).map(function(c){var on=cur0.indexOf(c[1].join(' '))===0;return '<button class="gchip '+(c[0]==='bGood'||(c[0]==='bYours'&&cur.yourOk)?'ok':'bad')+(on?' on':'')+'" type="button" data-ln="'+c[0]+'">'+(c[0]==='bYours'?t('chYou',esc(c[2])):c[0]==='bGood'?t(HOLD.mv&&HOLD.mv.k===posKey(cur.fen)&&cl0(HOLD.mv.san)===cl0(c[2])?'chYou':cur.yourOk?'chAlso':'chBest',esc(c[2])):t(HOLD.mv&&HOLD.mv.k===posKey(cur.fen)&&cl0(HOLD.mv.san)===cl0(c[2])?'chYou':'chGame',esc(c[2])))+'</button>'}).join('');
  if((chips.match(/<button/g)||[]).length<2)chips='';   /* v535: one line alone needs no button */
  if(!chips&&cur.rvL&&cur.rvL.length>1&&!AN.i_moved)chips=cur.rvL.map(function(L,j){return '<button class="gchip '+L.c+(AN.base===0&&cl0(AN.moves[0])===cl0(L.moves[0])?' on':'')+'" type="button" data-rv="'+j+'">'+chRole(L.lab,L.c,cur.rvF,cur.rvL)+'</button>'}).join('');
  var nCh=(chips.match(/gchip/g)||[]).length;
  h='<div class="gnav"><button class="btn" id="gPrev" type="button"'+(AN.i<=0?' disabled':'')+'>◀</button>'+'<button class="btn primary" id="gNext" type="button"'+(AN.i>=AN.moves.length&&anChess(AN.i).game_over()?' disabled':'')+'>▶</button>'+
     (chips?'<span class="gchips">'+chips+'</span>':'')+
     (!(cur&&cur.inPause)&&$('why')&&!$('why').hidden&&$('why').innerHTML?'<button class="btn ginfo" id="gRead" type="button" aria-label="'+t('gRead')+'">i</button>':'')+'</div>'+h;
  el.innerHTML=h;el.hidden=false;el.querySelectorAll('[data-ln]').forEach(function(b){b.onclick=function(){$(b.getAttribute('data-ln')).click();autoStep(2)}});
  el.querySelectorAll('[data-rv]').forEach(function(b){b.onclick=function(){cmpShow(+b.getAttribute("data-rv"),2)}});
  $('gPrev').onclick=function(){$('anPrev').click()};$('gNext').onclick=function(){$('anNext').click()};
  tone(anTone());
  if($('gRead'))$('gRead').onclick=function(){var w=$('why'),d=w.querySelector('details');if(d)d.open=true;w.scrollIntoView({behavior:'smooth',block:'start'})};
  drawBoard();fitGuide();rowFix();
}
/* Nov 30 (his screenshot: the bubble's sentence was cut in half with empty space below it): on phones the bubble may grow down to the
   fixed Siguiente bar — measured, because the space differs between a 390×667 browser and the 390×844 installed app (home-indicator area) */
/* Nov 30 ("◀ ▶ can go on the same line as Siguiente and the magnifier — only 4 buttons"): on phones, once answered, the bubble's ◀ ▶
   move into a fixed strip between the magnifier and the bottom bar (#navfix); the bubble keeps only its text */
function navFix(){var nf=$('navfix');if(!nf){nf=document.createElement('div');nf.id='navfix';nf.hidden=true;$('s-train').appendChild(nf)}
  var g=$('guide'),p=g&&(g.querySelector('#gPrev')||g.querySelector('#lsPrev')),n=g&&(g.querySelector('#gNext')||g.querySelector('#lsNext'));
  if(g&&!g.hidden&&!p&&!n&&nf.children.length)return;   /* already moved (the observer fires after the move) */
  if(innerWidth>979||!g||g.hidden||!p||!n||!($('trBody').classList.contains('answered')||$('trBody').classList.contains('alwatch'))||$('s-train').classList.contains('exploring')){if(!p||!n||!g||g.hidden)nf.hidden=true;return}
  var ps=$('trBody').classList.contains('answered')&&!p.disabled?0:1;if(ps&&!n.disabled&&nf._n!==cur){n.classList.add('nudge');nf._n=cur}nf.innerHTML='';nf.appendChild(p);nf.appendChild(n);nf.hidden=false}
function slotNav(){var sn=$('slotNav'),el=$('guide');if(!sn)return;if(innerWidth>979||!el||el.hidden){sn.innerHTML='';return}var gn=el.querySelector('.gnav');if(!gn)return;sn.innerHTML='';
  if(gn.querySelector('button')&&($('trBody').classList.contains('answered')||$('trBody').classList.contains('alwatch')))sn.appendChild(gn);try{fitSlot()}catch(e){}}
function fitGuide(){var el=$('guide');if(!el||el.hidden){var nf0=$('navfix');if(nf0)nf0.hidden=true;var sn0=$('slotNav');if(sn0)sn0.innerHTML='';return}navFix();slotNav();if(innerWidth>979){el.style.maxHeight='';return}
  var tx0=el.textContent.trim(),g1=el.querySelector('.gtxt');if(g1&&tx0!==el._tx){g1.classList.add('fresh')}el._tx=tx0;
  var pr=$('fixProbe');if(!pr){pr=document.createElement('div');pr.id='fixProbe';pr.setAttribute('aria-hidden','true');
    pr.style.cssText='position:fixed;left:0;width:1px;height:54px;bottom:calc(12px + env(safe-area-inset-bottom));visibility:hidden;pointer-events:none';document.body.appendChild(pr)}
  var cs=getComputedStyle(el),ex=cs.boxSizing==='border-box'?0:(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0)+(parseFloat(cs.borderTopWidth)||0)+(parseFloat(cs.borderBottomWidth)||0);
  var avail=pr.getBoundingClientRect().top-8-el.getBoundingClientRect().top-ex;el.style.maxHeight=Math.max(36,Math.floor(avail))+'px';
  var hb0=el.querySelector('.ghab');if(hb0){hb0.style.display='';if(el.scrollHeight>el.clientHeight+1)hb0.style.display='none'}   /* Dec 24: the habit question only when it fits whole */
  shrinkFit(el,function(){return el.scrollHeight<=el.clientHeight+1},.7);el.classList.toggle('nofit',!$('trBody').classList.contains('answered')&&el.scrollHeight>el.clientHeight+2)}   /* Dec 2: a bit smaller text instead of a scroll bar (never below 80 %) */   /* tight screens: it scrolls inside rather than push the page */
window.addEventListener('resize',function(){try{fitGuide()}catch(e){}});
/* any change of the bubble's content (notes, lines, coach steps) or of what sits above it re-fits it to the space left */
(function(){var g=$('guide');if(!g)return;var f=function(){try{fitGuide()}catch(e){}};
  try{new MutationObserver(f).observe(g,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']})}catch(e){}
  if(window.ResizeObserver){var ro=new ResizeObserver(f);['fb','prompt','clkrow','evalbar','boardwrap'].forEach(function(id){if($(id))ro.observe($(id))})}})();
/* Nov 30 ("now the best move doesn't show"): in a drill review the green best-move arrow stays on the exercise position and right after
   his move; the engine's blue arrow (their best reply) used to replace it a moment later, and the exercise position had none */
function revKeep(){return !!(cur&&cur.answered&&cur.inPause&&cur.revArrows&&cur.revArrows.length&&AN.i===AN.base&&!AN.i_moved)}
/* Dec 25 (his screenshot: he went back, played …Qd3+ himself and the exercise's arrows — "mine" and "the good one" — stayed on the green
   board: "in an analysis it says the good move of each side, and it changes as I step — that is the idea"). One rule for every green board:
   the exercise's own arrows only on the exercise position; on any other position ONE green arrow = the best move of whoever is to move there.
   A line that comes from the engine already knows it (its next move): shown at once; otherwise the phone's look. Never while moves play by themselves. */
var BESTC='#2C8A57';
function lineKnows(){if(AN.i<=AN.base||AN.i_moved||AN.i>=AN.moves.length)return false;if(cur&&cur.it&&/^(line|lpos|opun|name|oplan)$/.test(cur.it.t))return anChess(AN.i).turn()===(B.flip?'b':'w');return true}   /* in an opening line HIS next move is the book's (checked with Stockfish); the opponent's may be the mistake of a trap line */
function bestArr(fen,san){var a=san?arrowFor(fen,san,BESTC):null;return a?[a]:[]}
function anRender(keepArrows){
  var c=anChess(AN.i),arr=keepArrows?B.arrows:revKeep()?cur.revArrows.slice():cur&&cur.answered&&!AN.au&&lineKnows()?bestArr(c.fen(),AN.moves[AN.i]):[];B.chess=c;B.sel=null;B.targets=[];B.marks={};B.arrows=arr;B.drag=null;B.q=null;
  var h=c.history({verbose:true}),last=h[h.length-1];if(last){B.marks[last.from]='last';B.marks[last.to]='last'}
  B.locked=cur&&!cur.answered?AN.i!==AN.base:false;$('anCont').hidden=!!(cur&&(!cur.answered||cur.noCont));
  drawBoard();anList();
  $('anFirst').disabled=$('anPrev').disabled=AN.i===0;$('anLast').disabled=AN.i>=AN.moves.length;$('anNext').disabled=AN.i>=AN.moves.length&&c.game_over();   /* Dec 28: at the end ▶ goes on with the engine's move */
  $('anBase').hidden=AN.i===AN.base||AN.base>AN.moves.length;
  if(cur&&cur.answered)anEval();else $('anEval').innerHTML=AN.i!==AN.base?t('anBack'):'';
  guideRender();
}
function anList(){
  var c=new Chess(AN.start),p=AN.start.split(' '),num=+p[5],o='';
  for(var k=0;k<AN.moves.length;k++){var w=c.turn()==='w';if(w)o+='<span class="mn">'+num+'.</span>';else if(k===0)o+='<span class="mn">'+num+'…</span>';
    var m=c.move(AN.moves[k],{sloppy:true});if(!m)break;
    o+='<button type="button" class="mv'+(k+1===AN.i?' cur':'')+(k>=AN.base&&AN.base>0?' new':'')+'" data-k="'+(k+1)+'">'+esc(m.san)+'</button>';if(!w)num++}
  $('anMoves').innerHTML=o||'<span class="small">'+t('anStart')+'</span>';
  var cu=$('anMoves').querySelector('.cur');if(cu&&cu.scrollIntoView&&cu.offsetParent)cu.scrollIntoView({block:'nearest',inline:'nearest'});
}
$('anMoves').onclick=function(e){var b=e.target.closest('[data-k]');if(!b)return;AN.i=+b.getAttribute('data-k');anRender()};
$('anFirst').onclick=function(){AN.i=0;anRender()};
/* Dec 24: ◀ ▶ slide the piece (with its sound going forward) instead of jumping; a second tap during the slide finishes it at once */
function anStep(d,au){AN.au=au||0;var n=AN.i+d;if(n<0||n>AN.moves.length)return;if(AN.busy){AN.busy=false;AN.st++;anRender()}
  var mv=null;try{if(d>0)mv=anChess(AN.i).move(AN.moves[AN.i],{sloppy:true});else mv=anChess(AN.i).history({verbose:true}).pop()}catch(e){}
  if(!mv){AN.i=n;anRender();return}
  AN.tok++;AN.st=(AN.st||0)+1;var tok=AN.st,at=B.animTok;AN.busy=true;AN.i=n;B.arrows=[];B.rings={};B.badges={};B.q=null;B.locked=true;if(cur&&cur.answered)tone(anTone());drawBoard();
  animSq(d>0?mv.from:mv.to,d>0?mv.to:mv.from,d>0?0:220,function(){if(AN.st!==tok)return;AN.busy=false;if(!AN.on||B.animTok!==at)return;if(EXP){EXP.re=1;return}anRender();if(d>0)snd(sndFor(mv))})}
/* the first moves of an explanation play by themselves (the move and its answer), then he goes on with ▶ */
function autoStep(n,ms){var c0=cur,i0=AN.i,st0=AN.st;later(function(){if(cur!==c0||!AN.on||AN.i!==i0||AN.st!==st0||EXP||AN.i_moved||AN.i>=AN.moves.length)return;anStep(1,n>1&&AN.i<AN.moves.length-1?1:0);if(n>1)autoStep(n-1,anBad()?430:700)},ms||(anBad()?550:750))}
$('anPrev').onclick=function(){anStep(-1)};
/* Dec 28: past the end of the line ▶ goes on with the phone's best move for whoever is to move */
function anMore(){var c=anChess(AN.i);if(AN.busy||c.game_over())return;var i0=AN.i,c0=cur,at=B.animTok,b=$('gNext'),ok=function(){return cur===c0&&AN.on&&AN.i===i0&&AN.i===AN.moves.length&&!EXP&&B.animTok===at};if(b){b.disabled=true;b.textContent='…'}
  lv(c.fen(),function(){return !ok()}).then(function(r){if(!ok())return;if(!r||!r.pv||!r.pv[0]){anRender();return}AN.moves.push(r.pv[0]);anStep(1)})}
$('anNext').onclick=function(){if(AN.i>=AN.moves.length)anMore();else anStep(1)};
$('anLast').onclick=function(){AN.i=AN.moves.length;anRender()};
$('anBase').onclick=function(){AN.i=AN.base;anRender()};
/* a move on the board while analysing (after the exercise is answered) */
function anMove(mv){AN.i_moved=true;$('anStory').innerHTML='';   /* Nov 30 ("I kept moving pieces after a line and can't go back"): the flag that brings ◀ ▶ back was never set */AN.known=Math.min(AN.known||0,AN.i);AN.moves=AN.moves.slice(0,AN.i).concat([mv.san]);AN.i++;anRender()}
function sameMove(f,a,b){try{var x=new Chess(f).move(a,{sloppy:true}),y=new Chess(f).move(b,{sloppy:true});return !!(x&&y&&x.from===y.from&&x.to===y.to&&(x.promotion||'')===(y.promotion||''))}catch(e){return false}}
function anEval(){
  var c=anChess(AN.i),fen=c.fen(),tok=++AN.tok,side=c.turn();
  var prevFen=AN.i>0?anChess(AN.i-1).fen():null,lastSan=AN.i>0?AN.moves[AN.i-1]:null;
  $('anEval').innerHTML=t('thinking');
  /* Dec 25 ("the icons load very slowly, e.g. the best move one"): the badge waited for two looks of the engine (3 s). A move the exercise already
     knows is good gets it at once; the engine looks at the next position of the line while he reads this one */
  var kn1=false,gone=function(){return tok!==AN.tok};Engine.kick();   /* stepping fast with ▶ no longer leaves a queue of looks behind */
  if(prevFen&&!(AN.i===AN.base&&cur&&cur.answered)){var lm0=c.history({verbose:true}).pop(),bk0=repBook(prevFen,lastSan),mine0=lm0&&lm0.color===(B.flip?'b':'w');
    var kn0=AN.good[fen]||OKM[okKey(prevFen,lastSan)]===2||(cur&&cur.it&&/^(lpos|line|opun|name|oplan)$/.test(cur.it.t)&&AN.i<=(AN.known||0))||(mine0&&(ownLine()||okLn())&&AN.i<=(AN.known||0));
    kn1=!AN.i_moved&&AN.i<=(AN.known||0)&&(!mine0||!!bk0||!!kn0);if(lm0&&mine0&&(bk0||kn0)){B.q={sq:lm0.to,c:bk0?'book':'best'};drawBoard()}}
  var get=function(f){return lv(f,gone).then(function(r){return r?{w:toW(r.s,new Chess(f).turn()),pv:r.pv}:null})};
  get(fen).then(function(e){
    if(tok!==AN.tok||!e)return;setBar(e.w);
    if(AN.i<AN.moves.length&&!AN.i_moved){var nx=anChess(AN.i+1).fen(),cn=cur;if(!LV[nx])later(function(){if(tok===AN.tok&&AN.on)lv(nx,function(){if(cur!==cn||!AN.on)return true;var j=AN.i;return anChess(j).fen()!==nx&&anChess(j+1).fen()!==nx})},60)}
    var h='';if(e.pv&&e.pv.length){h+=t('engineBest',pvText(fen,e.pv,4))}
    if(AN.i===AN.base&&cur&&cur.answered){$('anEval').innerHTML='';return}
    if(revKeep()){B.arrows=cur.revArrows.slice();drawBoard()}else if(!AN.au&&!lineKnows()&&e.pv&&e.pv.length){B.arrows=bestArr(fen,e.pv[0]);drawBoard()}
    if(!prevFen||kn1){$('anEval').innerHTML=h;return}
    get(prevFen).then(function(p){if(tok!==AN.tok||!p)return;var mover=side==='w'?'b':'w',ps=sameLook(prevFen,fen,mover==='w'?p.w:-p.w),d=wp(ps)-wp(mover==='w'?e.w:-e.w);
      var isBest=!!(AN.good[fen]||OKM[okKey(prevFen,lastSan)]===2||(mover===(B.flip?'b':'w')&&okLn()&&AN.i<=(AN.known||0))||(p.pv&&p.pv[0]&&sameMove(prevFen,p.pv[0],lastSan)));
      /* Nov 30 (his screenshot: "✓ ¡Eso! e3" with a "?! Imprecisión" badge): a move of the opening line itself is never labelled */
      if(!isBest&&cur&&cur.it&&/^(lpos|line|opun|name|oplan)$/.test(cur.it.t)&&AN.i<=(AN.known||0))isBest=true;if(isBest)d=0;else if(OKM[okKey(prevFen,lastSan)]||(!AN.i_moved&&AN.i>AN.base&&AN.i<=(AN.own||0)&&mover===(B.flip?'b':'w')))d=Math.min(d,4.9);
      var q=repBook(prevFen,lastSan)?'book':qOf(Math.max(0,d),isBest),lm=c.history({verbose:true}).pop();if(lm&&!((isTone()||(!AN.i_moved&&AN.i<=(AN.known||0)))&&mover!==(B.flip?'b':'w'))){B.q={sq:lm.to,c:q};drawBoard()}   /* no green star on the move that punishes him; in a line being explained, badges only on HIS moves (Dec 25) */
      /* Dec 17: the bar shows only the number (the badge on the piece says Libro/Buena…) */
      $('anEval').innerHTML=chip(lastSan,Math.max(0,d),mover==='w'?e.w:-e.w)+' '+h});
  });
}
/* show a line from the exercise position, then let the user step with ▶ */
function anLine(moves){var p=cur.anPath?cur.anPath():null;if(!p)return;anSet(p.start,p.moves.slice(0,p.base).concat(moves),p.base,p.base,p.base+(cur.okMove&&cl0(moves[0])===cl0(cur.okMove)?1:0));$('anEval').innerHTML=cur.answered?$('anEval').innerHTML:'';flashTip()}
function flashTip(){var el=$('anTip');el.hidden=false;clearTimeout(el._t);el._t=setTimeout(function(){el.hidden=true},3500)}

/* show a line on the board and explain it step by step underneath */
function showLine(moves){anLine(moves);var f=anChess(AN.base).fen();$('anStory').innerHTML=story(f,moves,B.flip?'b':'w',7)}
$('bBad').onclick=function(){if(cur&&cur.badLine)showLine(cur.badLine)};
$('bGood').onclick=function(){if(cur&&cur.goodLine)showLine(cur.goodLine)};
$('bYours').onclick=function(){if(cur&&cur.yourLine)showLine(cur.yourLine)};
/* "how does it go on?": the engine continues from wherever you are (your own idea included), then you step with ▶ */
$('anCont').onclick=function(){if(!AN.on||(cur&&!cur.answered))return;var i=AN.i,f=anChess(i).fen(),tok=AN.tok,b=$('anCont');b.disabled=true;$('anStory').innerHTML=t('thinking');
  analyse(f,1200).then(function(r){b.disabled=false;if(tok!==AN.tok||!r||!r.pv||!r.pv.length){$('anStory').innerHTML='';return}
    var pv=r.pv.slice(0,6);AN.moves=AN.moves.slice(0,i).concat(pv);AN.i=i;anRender();
    $('anStory').innerHTML='<b>'+t('contT')+'</b>'+story(f,pv,B.flip?'b':'w',6);flashTip()})};
$('bHint').onclick=function(){if(!cur||cur.answered)return;var a=null;
  if(cur.card)a=arrowFor(cur.fen,cur.card.best,'#F0B429');else if(cur.rep){repHint('#F0B429');cur.first=false;return}
  else if(cur.idea&&cur.idea.type==='move')a=arrowFor(cur.fen,cur.idea.answer[0],'#F0B429');
  else if(cur.puz){a=arrowFor(B.chess.fen(),cur.puz.p.m[cur.puz.ply],'#F0B429')}
  else if(cur.play){var pf=B.chess.fen();cur.first=false;analyse(pf,700).then(function(r){if(r&&r.pv[0]){var x=arrowFor(pf,r.pv[0],'#F0B429');if(x){B.arrows=[x];drawBoard()}}});return}
  if(a){B.marks[a.from]='hint';drawBoard();cur.first=false}};
$('bShow').onclick=function(){if(!HOLD.tm&&!HOLD.rev){HOLD.rev=1;try{$('bShow').onclick()}finally{HOLD.rev=0}return}   /* he asked for the answer: no «try again», and the good line first */
  if(!cur||cur.answered)return;cur.first=false;
  if(cur.card){B.locked=true;cardResult(false,'—',null,null)}
  else if(cur.idea)ideaResult(false);
  else if(cur.puz){var P=cur.puz;B.locked=true;if(P.sol||P.then)return;var go=function(){P.sol=1;P.shown=P.ply;tone('line');(function step(){if(P.ply>=P.p.m.length){puzSolved();return}oppGo(P.p.m[P.ply],function(){return cur&&cur.puz===P},function(m){P.ply++;if(m){B.marks={};B.marks[m.from]='hint';B.marks[m.to]='ok';drawBoard()}later(step,450)})})()};if(P.slid)P.then=go;else go()}
  else if(cur.show)cur.show();   /* Dec 26: it named the exercises one by one and missed Tu sistema and Contra gambitos — «Respuesta» (and the clock) did nothing there */
  else if(cur.rep)repHint('#2C8A57')};

/* repertoire line: follow the book, but any move the engine finds fine is accepted and the game goes on from there */
var REP_OK=7; /* max win-probability drop that still counts as "fine" */
function bookMap(op){var m={};REP[op].lines.forEach(function(l,i){if(l.off)return;var c=new Chess();for(var p=0;p<l.moves.length;p++){var k=posKey(c.fen());if(!m[k])m[k]={i:i,ply:p};c.move(l.moves[p],{sloppy:true})}});return m}
function lineFamily(op,i){var g=planOf(op,i);if(!g)return '';var sib=g.g.filter(function(j){return j!==i&&REP[op].lines[j]&&!REP[op].lines[j].off}),sa=sameAs(op,i);
  return '<div class="lfam"><p><b>'+esc(tt(g.t))+'</b></p><p class="og">'+esc(tt(g.goal))+'</p>'+
    (sa.length?'<p class="lsame">'+t('repSame',sa.slice(0,3).map(function(j){return '<b>'+esc(tt(REP[op].lines[j].name))+'</b>'}).join(', '))+'</p>':'')+
    (sib.length?'<p class="lsib">'+t('repSib',sib.length+1)+'</p>':'')+(REP[op].lines[i].video?'<p>'+vidBtn(REP[op].lines[i].video)+'</p>':(g.vid&&g.vid[0]?'<p>'+vidBtn(g.vid[0])+'</p>':''))+'</div>'}
/* Nov 23 ("at the start it says nothing, I play, and then you say something"): first the line, its plan and its connections; then he plays */
function lineIntro(op,i,fn){
  var o=REP[op],l=o.lines[i],e=lineEnd(l);anOff();$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('demoBar').hidden=true;
  setBoard(new Chess().fen(),o.side==='b');B.locked=true;B.onMove=null;   /* Nov 24: no spoiler — the end position used to be on the board before he played */
  var k=l.gam?'rep':l.kind==='trap'?'trap':l.kind==='punish'?'punish':'rep';
  /* Nov 30 (his screenshot: "the buttons are too low, I can't see them"): Ver la línea | Empezar sit in the fixed bottom bar, the board
     shrinks to end above it (fitIntro), the exercises are a small link in the card, and the plan box has no emojis */
  /* Dec 1, later (his screenshot: "too much text and notation, I get lost — something direct, general"): the intro is the line's name + ONE
     plain sentence about its section (OPLAN gist, no notation); no plan box, no "reaches the same position as" list */
  var g0=planOf(op,i),gist=REP[op].lines[i].gam?t('demoGamS'):g0&&g0.gist?tt(g0.gist):'';
  $('prompt').innerHTML='<div class="op">'+kindPill(k,esc(tt(o.name)))+'</div><div class="bigq">'+esc(tt(l.name))+'</div>'+'';   /* Dec 24: like every lesson — the name above the board, the sentence under it */
  var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');ch.innerHTML='<button class="btn" id="bWatch" type="button">'+t('watchBtnS')+'</button><button class="btn primary gatego" id="bGo" type="button">'+t('repStart')+'</button>';setBtns({});
  cur.lintro=true;setTimeout(fitIntro,60);
  var leave=function(){cur.lintro=false;$('boardwrap').style.removeProperty('max-width')};
  $('bGo').onclick=function(){leave();ch.innerHTML='';ch.hidden=true;fn()};$('bWatch').onclick=function(){leave();if(cur.it)cur.it.clk=0;watchLine(op,i)};
  var tm0=lineClk(op,i),gi=$('guide');gi.innerHTML='<div class="gtxt gth"><div class="lsbody">'+esc(gist)+'<span class="lmeta">'+(tm0?t('lineClkY',tclkSt('line').sec):t('lineClkN'))+'</span><button class="linkbtn" id="bLineEx" type="button">'+t('lposBtn')+' ›</button></div></div>';gi.hidden=false;
  $('bLineEx').onclick=function(){leave();X.items.splice(X.i+1,0,{t:'lineex'});var it=lposItems(op,i,6);X.items.splice.apply(X.items,[X.i+1,1].concat(it));X.i++;renderItem()};
  try{fitGuide()}catch(e){}   /* the rule, said before he starts */
}
/* Dec 21 (his words: "instead of a line from the start, a special punishment of the line: it starts already in the position, you show me
   the punishment and I repeat it"): a trap/punish line with a key move is watched and played from the opponent's mistake (key − 1),
   not from move 1 — the moves before are the ones every line shares */
function lineFrom(l){return (l&&(l.kind==='trap'||l.kind==='punish')&&typeof l.key==='number'&&l.key>=1)?l.key-1:0}
/* Dec 24 (his words: "you showed me the opening, then you put me on the clock, and when I repeat it there is no clock"): the clock looked only
   at the old box (london:51 had box 2 from Dec 5, before he started that section over → shown as new, then 4 s per move; he missed, the box
   fell to 1 → the repeat had no clock). ONE rule now, decided once per line and kept for its repeats (it.clk): clock only on a line he
   already knows (learned since the last start-over, box ≥ 2) and that was not shown to him just before. The position questions of a line follow it too */
/* Dec 24, later ("you still ask me the first, second and third move of the opening — that is too easy; it only makes sense when it is a
   really strange move"): a line starts on his 4th move; the first three play by themselves. One of them is still asked only when all three
   hold: the opponent's move is rare in his real games (< 10 %, window.EARLY from tools/revancha.py), the answer is not one of his system
   moves, and he doesn't already play it alone (≥ 80 %) — e.g. 1.d4 g5, 1.e4 c6 2.Qh5, 1.d4 d5 2.e4 */
var EARLYSYS={w:/^(d4|Bf4|e3|Nf3|c3|N[bd]*d2|Bd3)$/,b:/^(c6|d5|Nf6|e6)$/},LSTART={};
function lineStart(op,i){var id=op+':'+i;if(LSTART[id]!=null)return LSTART[id];var o=REP[op],l=o.lines[i],f=lineFrom(l);if(f)return LSTART[id]=f;
  var c=new Chess(),p=0,top=o.side==='w'?6:7;if(l.moves.length<top+4)return LSTART[id]=0;
  for(;p<top;p++){if((p%2===0)===(o.side==='w')){var m=botNorm(l.moves[p]),e=(window.EARLY||{})[hkey(c.fen().split(' ').slice(0,3).join(' '))];
      if((!e||e[1]<10)&&!EARLYSYS[o.side].test(m)&&!(e&&e[0]>=5&&(e[2][l.moves[p]]||0)/e[0]>=.8))return LSTART[id]=p}
    c.move(l.moves[p],{sloppy:true})}
  return LSTART[id]=top}
/* the opening moves he already knows, played quickly on the board (slide + sound) */
function runIn(mv,flip,done){var C=cur,c=new Chess(),k=0,st=function(){if(cur!==C)return;if(k>=mv.length){done();return}var f=c.fen(),m=c.move(mv[k],{sloppy:true});if(!m){done();return}
    setBoard(f,flip);B.locked=true;animSq(m.from,m.to,290,function(){if(cur!==C)return;setBoard(c.fen(),flip,m.san,f);B.locked=true;snd(sndFor(m));k++;setTimeout(st,90)})};st()}
function lineKnown(op,i){var st=S.rep[lineId(op,i)];return !!(st&&(st.box||0)>=2&&pathDone(op,i))}
function lineClk(op,i){var it=cur.it;if(!it||it.t!=='line')return lineKnown(op,i);if(it.clk==null)it.clk=lineKnown(op,i)?1:0;return !!it.clk}
function loadLine(op,i,played,stopAt){
  var o=REP[op],l=o.lines[i];
  if(!played&&!pathDone(op,i)&&!demoDone(op,i)){if(cur.it)cur.it.clk=0;loadDemo(op,i);return}   /* Nov 24: back to 'watch it once, then play it' — the learn-in-parts mode (learnChunk) tired him ('watching everything over and over') */
  if(!played){lineIntro(op,i,function(){loadLine(op,i,true)});return}
  $('demoBar').hidden=true;
  var ft=stopAt?0:lineFrom(l),f0=stopAt?0:lineStart(op,i);cur.rep={op:op,i:i,l:l,ply:f0,err:0,side:o.side,book:true,hist:l.moves.slice(0,f0),from:f0,end:Math.max(l.moves.length,16),map:bookMap(op),reply:null,replyFen:null,stopAt:stopAt||0,lerr:(cur.learnErr||0)};
  /* Dec 18 ("I move from memory so I don't lose on time in the app; I don't even look at what the opponent threatens"): the clock only
     on lines he already masters (box ≥ 2); while a line is being learned he plays it untimed, looking at the position */
  cur.rep.timed=!stopAt&&lineClk(op,i);
  setBoard(f0?fenOf(l.moves.slice(0,f0)):new Chess().fen(),o.side==='b',f0?l.moves[f0-1]:null,f0>1?fenOf(l.moves.slice(0,f0-1)):null);setBar(null,false);
  var k=l.gam?'rep':l.kind==='trap'?'trap':l.kind==='punish'?'punish':'rep'
  $('prompt').innerHTML='<div class="op">'+kindPill(k,esc(tt(o.name))+' · '+esc(tt(l.name)))+'</div>'+(l.gam?t('pRepGam'):l.kind==='trap'?t('pRepTrap'):l.kind==='punish'?t('pRepPunish'):t('pRep'))+' <span class="small">'+t('pRepExact')+'</span>';
  setBtns({hint:true,show:true});B.onMove=onRepMove;$('trBody').classList.add('canexp');
  var pg0=planOf(op,i);if(pg0){guideNote(chessLinks(esc(tt(pg0.goal))),'plan');   /* Nov 24: the plan is one tap away inside the practice (no separate screen) */
    var old0=$('bPlanIn');if(old0)old0.remove();var rowp=document.querySelector('#s-train .tright>.row');rowp.insertAdjacentHTML('afterbegin','<button class="btn" id="bPlanIn" type="button">'+t('planIn')+'</button>');rowFix();   /* Nov 30: in the bottom bar, no emoji */
    $('bPlanIn').onclick=function(){guideNote('<b>'+esc(tt(pg0.t))+'</b><br>'+chessLinks(esc(tt(pg0.goal)))+'<ul class="ideaB">'+tt(pg0.plan).map(function(x){return '<li>'+chessLinks(esc(x))+'</li>'}).join('')+'</ul>','plan')}}
  if(f0&&!ft){runIn(l.moves.slice(0,f0),o.side==='b',function(){B.onMove=onRepMove;repStep()});return}
  repStep();
}
/* Nov 24 ("learning a new line by watching it all and then playing it all is weird"): LEARN IN CHUNKS — watch only the next two of
   your moves (with their notes), then play the line FROM THE START up to there from memory; then two more… until the whole line. */
function learnChunks(l,side){var mine=[];l.moves.forEach(function(_,p){if((p%2===0)===(side==='w'))mine.push(p)});var ends=[];for(var k=1;k<mine.length;k+=2)ends.push(mine[k]+1);if(!ends.length||ends[ends.length-1]<l.moves.length)ends.push(l.moves.length);return ends}
function watchLine(op,i){var o=REP[op],l=o.lines[i];cur.rep=null;cur.demo={op:op,i:i,l:l,ply:0,side:o.side};$('trBody').classList.add('canexp');setBar(null,false);B.locked=true;B.onMove=null;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(tt(o.name))+' · '+esc(tt(l.name)))+'</div><div class="bigq">'+t('watchT')+'</div>';
  $('choices').innerHTML='';$('choices').hidden=true;$('demoBar').hidden=false;$('bDemoPlay').textContent=t('bDemoPlay');setBtns({});demoShow()}
function learnChunk(op,i,from){
  var o=REP[op],l=o.lines[i],ends=learnChunks(l,o.side),to=ends.filter(function(e){return e>from})[0]||l.moves.length,k=ends.indexOf(to)+1;
  if(from===0)cur.learnErr=0;
  cur.rep=null;cur.demo={op:op,i:i,l:l,ply:from,side:o.side,from:from,to:to,learn:true};setBar(null,false);B.locked=true;B.onMove=null;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(tt(o.name))+' · '+esc(tt(l.name)))+'</div><div class="bigq">'+t('lrnPart',k,ends.length)+'</div><p class="lend">'+t(from?'lrnHint2':'lrnHint')+'</p>'+(from===0?lineFamily(op,i):'');
  $('demoBar').hidden=false;$('bDemoPlay').textContent=t('lrnPlay');setBtns({});demoShow();
}
/* new line: watch it first, move by move with its notes, then play it */
function loadDemo(op,i){
  var o=REP[op],l=o.lines[i],f0=lineFrom(l);cur.demo={op:op,i:i,l:l,ply:lineStart(op,i),from0:f0,side:o.side};   /* starts after the moves he already knows; ◀ still goes back to them */$('trBody').classList.add('canexp');
  setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(tt(o.name))+' · '+esc(tt(l.name)))+'</div><div class="bigq">'+esc(tt(l.name))+'</div>'+(function(){var g0=planOf(op,i),x=f0?t(l.gam?'demoGamS':'demoTrapS'):g0&&g0.gist?esc(tt(g0.gist)):'';return x?'<p class="lgist">'+x+'</p>':''})();   /* Dec 24: which line + one idea; for a trap, what he is about to see */
  $('demoBar').hidden=false;$('bDemoPlay').textContent=t('bDemoPlay');setBtns({});demoShow();
}
function demoShow(){
  var D=cur.demo,l=D.l,mv=l.moves.slice(0,D.ply);if(D.op!=null&&D.ply>=l.moves.length){S.dseen=S.dseen||{};if(!S.dseen[lineId(D.op,D.i)]||demoDone(D.op,D.i)===false){S.dseen[lineId(D.op,D.i)]=now();save()}}$('demoBar').hidden=false;$('s-train').classList.remove('exploring','msgonly');   /* Nov 30 (his screenshot: a demo with no ◀ ▶ bar): never left hidden by a previous screen */
  B.tk='line';setBoard(fenOf(mv),D.side==='b',mv[mv.length-1],mv.length?fenOf(mv.slice(0,-1)):null);B.tk=null;B.locked=true;   /* watching a line = green; playing it = terracotta */
  $('line').innerHTML=moveLine(mv);
  var n=D.ply>0?l.notes[String(D.ply-1)]:null,who=D.ply>0?(((D.ply-1)%2===0)===(D.side==='w')?'me':'opp'):'';
  var nt0=n?tt(n):'',san0=D.ply>0?l.moves[D.ply-1]:'',dup=nt0&&nt0.replace(/^…/,'').indexOf(san0.replace(/[+#]/g,''))===0;   /* Dec 1: no "d4 — d4: …" */
  $('fb').className='feedback';$('fb').innerHTML=D.ply>0?(dup?'':'<span class="mono">'+esc(san0)+'</span>'+(n?' — ':''))+(n?'<span class="'+who+'n">'+chessLinks(esc(nt0))+'</span>':''):'';
  if(!D.learn&&!D.opened){D.opened=1;$('fb').innerHTML='';n=null}   /* Dec 24: the first screen says which line it is and its idea (the prompt); the move notes start with the first ▶ */
  var lo=D.learn?D.from:(D.from0||0),hi=D.learn?D.to:l.moves.length;$('bDemoPrev').disabled=D.ply<=lo;$('bDemoNext').disabled=D.ply>=hi;
  /* Dec 28 ("I want the next move of the opening and I hit «play it now», and I have not finished"): while the line goes on the only big button is
     the next move; «Ahora juégala» takes its place at the end (and ignores taps for a moment). A line he has already watched whole has a small link
     under the board, far from the arrows, to skip to playing it */
  var fin=D.ply>=hi,was=$('demoBar').classList.contains('dfin');$('demoBar').classList.toggle('dfin',fin);$('bDemoPlay').classList.add('primary');$('bDemoPlay').disabled=false;$('bDemoNext').textContent=t('demoNext')+' ▶';if(fin&&!was)tapLock($('bDemoPlay'),900);
  /* Nov 30 (his screenshot: at the end of a demo the move note + the plan bubble slid under the ◀ ▶ bar): one note block of fixed
     height (scrolls inside), the plan appended to it, the bubble hidden, the board sized to leave that block above the bar */
  var dg=planOf(D.op,D.i);$('guide').hidden=true;$('trBody').classList.add('indemo');
  if(D.ply>=l.moves.length&&dg)$('fb').insertAdjacentHTML('beforeend',($('fb').innerHTML?'<br>':'')+'<b>'+t('opNow')+'</b> '+esc(tt(dg.gist||dg.goal)));
  setTimeout(fitIntro,0);
  /* Dec 10 ("two explanations in some moves, above and below, and when I go back I see the lower one; I don't want the Entendido button,
     I prefer just next, next"): no card and no stop — the note is only in the box above the board; the pros/cons of a key move (vs), when
     there are any, sit as plain text under the board, for that move only, going forward or back */
  var oc=$('noteSheet');if(oc)oc.remove();var vh=D.ply>0?vsHtml(n):'';$('guide').classList.toggle('dvs',!!vh);
  if(vh){var g=$('guide');g.innerHTML='<div class="gtxt"><div class="lsbody">'+vh+'</div></div>';g.hidden=false;try{fitGuide()}catch(e){}}
  else if(!fin&&D.op!=null&&!D.learn&&(D.skip==null?(D.skip=pathDone(D.op,D.i)||demoDone(D.op,D.i)):D.skip)){var g2=$('guide');g2.innerHTML='<div class="gtxt demoskip"><button class="linkbtn" id="demoSkip" type="button">'+t('demoSkip')+'</button></div>';g2.classList.add('dvs');g2.hidden=false;$('demoSkip').onclick=function(){$('bDemoPlay').disabled=false;$('bDemoPlay').click()}}
}
$('bDemoPrev').onclick=function(){var D=cur&&cur.demo;if(D&&D.ply>(D.learn?D.from:0))demoGo(-1)};
$('bDemoNext').onclick=function(){var D=cur&&cur.demo;if(D&&D.ply<(D.learn?D.to:D.l.moves.length))demoGo(1)};
function demoGo(d){var D=cur.demo;if(D.busy){D.busy=0;demoShow()}var c=new Chess(fenOf(D.l.moves.slice(0,d>0?D.ply:D.ply-1))),mv=c.move(D.l.moves[d>0?D.ply:D.ply-1],{sloppy:true});D.ply+=d;if(!mv){demoShow();return}
  B.marks={};B.arrows=[];drawBoard();var k=D.busy=(D.k=(D.k||0)+1);animSq(d>0?mv.from:mv.to,d>0?mv.to:mv.from,d>0?0:220,function(){if(cur.demo!==D||D.busy!==k)return;D.busy=0;demoShow();if(d>0)snd(sndFor(mv))})}
$('bDemoPlay').onclick=function(){if(!cur||!cur.demo)return;var D=cur.demo;cur.demo=null;$('demoBar').hidden=true;$('trBody').classList.remove('indemo');$('fb').innerHTML='';$('note').innerHTML='';$('bDemoPlay').disabled=false;$('bDemoPlay').textContent=t('bDemoPlay');$('boardwrap').style.removeProperty('max-width');/* Nov 27: the demo's smaller board stayed small while playing */loadLine(D.op,D.i,true,D.learn?D.to:0)};

/* which variation is this? final position of a line, pick its name among lines of the same opening */
function loadName(op,i){
  var o=REP[op],l=o.lines[i];cur.name={op:op,i:i};
  setBoard(fenOf(l.moves),o.side==='b',l.moves[l.moves.length-1],fenOf(l.moves.slice(0,-1)));setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('name',esc(tt(o.name)))+'</div><b>'+t('nameQ')+'</b>';
  $('line').innerHTML=moveLine(l.moves);
  var others=o.lines.map(function(_,j){return j}).filter(function(j){return j!==i&&!o.lines[j].off}).sort(function(){return Math.random()-.5}).slice(0,3);
  var opts=others.concat([i]).sort(function(){return Math.random()-.5});
  var ch=$('choices');ch.hidden=false;
  ch.innerHTML=opts.map(function(j){return '<button class="btn opt" data-j="'+j+'">'+esc(tt(o.lines[j].name))+'</button>'}).join('');
  ch.querySelectorAll('button').forEach(function(b){b.onclick=function(){if(cur.answered)return;var j=+b.getAttribute('data-j'),ok=j===i;
    b.classList.add(ok?'okb':'badb');if(!ok)ch.querySelector('[data-j="'+i+'"]').classList.add('okb');
    $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=ok?t('correct',esc(tt(l.name))):t('nameWas',esc(tt(l.name)));
    var keys=Object.keys(l.notes).map(Number).sort(function(a,b){return b-a});var k=keys.filter(function(x){return (x%2===0)===(o.side==='w')})[0];
    if(k!=null)showWhy(['<span class="mono">'+esc(l.moves[k])+'</span>: '+esc(tt(l.notes[String(k)]))]);
    cur.anPath=function(){return {start:INIT,moves:l.moves,base:l.moves.length}};itemDone(ok);setBtns({next:true});
    ch.hidden=true}});   /* Nov 30: the verdict above already names it; the 4 options spilled under the Siguiente bar */
  setBtns({});
}
function seenLines(){return allLines().filter(function(x){return !!x.st})}

/* Dec 1 ("add comparisons — pros and cons — in the cards, and connect them with my other openings"): a note may carry `vs`
   (A favor / En contra / the alternative / the same idea elsewhere), shown under the move's explanation in the cards */
function vsHtml(n){var v=n&&n.vs?tt(n.vs):'';return v?'<span class="nvs">'+chessLinks(esc(v))+'</span>':''}
function repVs(ply){var R=cur&&cur.rep;if(!R||!R.book)return '';return vsHtml(R.l.notes[String(ply)])}
function repNote(ply){var R=cur.rep;if(!R.book)return '';var n=R.l.notes[String(ply)];return n?tt(n):''}
function repRejoin(){var R=cur.rep,k=R.map[posKey(B.chess.fen())];
  if(!R.book&&k){R.book=true;R.l=REP[R.op].lines[k.i];R.ply=k.ply;addNote(t('repBack'),'me')}}
function repStep(){
  var R=cur.rep;$('line').innerHTML=moveLine(R.hist);
  if(R.book&&R.stopAt&&R.stopAt<R.l.moves.length&&R.ply>=R.stopAt){B.locked=true;cur.learnErr=(R.lerr||0)+R.err;   /* learn mode: this chunk is done -> 2 new moves */
    setBtns({});$('fb').className='feedback good';$('fb').innerHTML='✓ '+t('lrnChunkOk');var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');
    ch.innerHTML='<button class="btn primary" id="bLrnNext" type="button">'+t('lrnNext')+'</button>';tapLock($('bLrnNext'));$('bLrnNext').onclick=function(){ch.innerHTML='';ch.hidden=true;learnChunk(R.op,R.i,R.stopAt)};return}
  if((R.book&&R.ply>=R.l.moves.length)||(!R.book&&R.hist.length>=R.end)||B.chess.game_over()){if(R.stopAt)R.err+=R.lerr;repFinish();return}
  if(B.chess.turn()===R.side){B.locked=false;drawBoard();R.t0=now();repClk(R);return}
  B.locked=true;if(R.timed&&R.book&&!R.stopAt&&R.ply+1<R.l.moves.length)dclkReady(tclkSt('line').sec);
  later(function(){pickOpp().then(function(san){
    if(!cur||cur.rep!==R)return;if(!san){repFinish();return}
    var fen=B.chess.fen();oppGo(san,function(){return cur&&cur.rep===R},function(m){if(!m){repFinish();return}
    var st=DATA.stats[posKey(fen)],fq='';if(st){var tot=0;Object.keys(st).forEach(function(k){tot+=st[k]});if(st[m.san]&&tot>=3&&st[m.san]/tot>=.05)fq=t('freq',Math.round(st[m.san]/tot*100))}
    var nt=repNote(R.ply);addNote('<b>'+t('oppPlays',esc(m.san))+'</b>'+fq+(nt?' '+chessLinks(esc(nt)):''),'opp');
    R.hist.push(m.san);if(R.book)R.ply++;else repRejoin();
    repStep()});
  })},R.hist.length===0?250:300);
}
/* opponent: book move, else what your real opponents played here, else the engine */
function pickOpp(){
  var R=cur.rep,fen=B.chess.fen();
  if(R.book)return Promise.resolve(R.l.moves[R.ply]);
  var st=DATA.stats[posKey(fen)],legal=B.chess.moves();
  if(st){var c=Object.keys(st).filter(function(s){return st[s]>=2&&legal.indexOf(s)>=0});
    if(c.length){var tot=0;c.forEach(function(s){tot+=st[s]});var x=Math.random()*tot;for(var i=0;i<c.length;i++){x-=st[c[i]];if(x<=0)return Promise.resolve(c[i])}return Promise.resolve(c[0])}}
  if(R.reply&&R.replyFen===fen)return Promise.resolve(R.reply);
  return analyse(fen,700).then(function(r){return r&&r.pv[0]});
}
function onRepMove(mv){
  var R=cur.rep;B.locked=true;if(R.timed)dclkPause();var want=R.book?R.l.moves[R.ply]:null;
  if(want&&mv.san===want){
    if(R.t0&&!(typeof EXP!=='undefined'&&EXP)){(R.ts=R.ts||[]).push((now()-R.t0)/1000)}R.t0=0;   /* Dec 15: seconds per book move */
    B.marks[mv.to]='ok';drawBoard();var nt=repNote(R.ply);addNote(t('repOk','<b class="mono">'+esc(mv.san)+'</b>')+(nt?' '+chessLinks(esc(nt)):''),'me');
    R.hist.push(mv.san);R.ply++;$('fb').innerHTML='';repStep();return}   /* Dec 1, later ("I'd rather read them when I learn, not when I test"): no card on a right move */
  var fenAfter=B.chess.fen();B.chess.undo();var fen0=B.chess.fen();B.chess.move(mv.san,{sloppy:true});
  $('fb').className='feedback';$('fb').textContent=t('checking',mv.san);
  analyse(fen0,700).then(function(b){return analyse(fenAfter,700).then(function(a){
    if(!cur||cur.rep!==R)return;
    if(!a||!b){repMistake(mv,fen0,want,null,null,null);return}
    var sBefore=b.s,sAfter=-a.s,drop=Math.max(0,wp(sBefore)-wp(sAfter));
    if(drop<REP_OK&&want){   /* Nov 23: "the point is to remember the exact line" — a good move that is not the line's: back and retry */
      R.err++;cur.first=false;R.miss=R.miss||{};R.miss[R.ply]=(R.miss[R.ply]||0)+1;B.marks[mv.to]='hint';drawBoard();
      /* Dec 1, later ("a message if I play a move that isn't the line's; if it's not bad — viable, from another line — say it's fine, but this
         line plays another, with the explanation, and take the move back"): a card under the board, then the move goes back with an arrow */
      var oth=repBook(fen0,mv.san);$('fb').className='feedback';$('fb').innerHTML=t('repNotLineA','<b class="mono">'+esc(mv.san)+'</b>',oth?t('repOther2'):'','<b class="mono">'+esc(want)+'</b>');
      noteCard(repWhy(R,''),function(){if(!cur||cur.rep!==R)return;$('fb').innerHTML='';
        B.pre=null;B.chess.undo();B.marks={};var ar=arrowFor(fen0,want,'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();B.locked=false;R.t0=now();repClk(R)});
      return}
    if(drop<REP_OK){
      B.marks[mv.to]='ok';drawBoard();R.hist.push(mv.san);
      var nt=repNote(R.ply);
      $('fb').className='feedback good';
      $('fb').innerHTML=chip(mv.san,drop,sAfter)+' '+(want?t('repOwn','<span class="mono">'+esc(mv.san)+'</span>','<span class="mono">'+esc(want)+'</span>')+(nt?' <span class="small">'+esc(nt)+'</span>':''):t('repFine','<span class="mono">'+esc(mv.san)+'</span>'));
      R.book=false;R.reply=a.pv[0]||null;R.replyFen=fenAfter;repRejoin();repStep();
    }else repMistake(mv,fen0,want||b.pv[0],a,sAfter,drop,sBefore);
  })});
}
/* why the line's move (its note, else its pros and cons) + why his move fails, when both fit in the space under the board */
function repWhy(R,bad){if(!R.book)return bad;var nt=repNote(R.ply),n=realNote(nt)?chessLinks(esc(nt)):'',len=function(h){return String(h).replace(/<[^>]+>/g,'').length};
  if(!n){var v=repVs(R.ply);if(v&&len(v)+len(bad)<=170)n=v}
  return bad&&n?(len(bad)+len(n)<=170?bad+'<br>'+n:len(n)>len(bad)?bad:n):bad||n}
/* the punishment of his move, played quickly on the grey board */
function punRun(fen,pv,flip,mv0,alive){var c=new Chess(fen),k=0,st=function(){if(!alive()||k>=pv.length)return;var f=c.fen(),m=c.move(pv[k],{sloppy:true});if(!m)return;
    animSq(m.from,m.to,0,function(){if(!alive())return;setBoard(c.fen(),flip,m.san,f);B.locked=true;tone(true);snd(sndFor(m));k++;setTimeout(st,380)})};
  tone(true);setTimeout(st,650)}
function repMistake(mv,fen0,good,a,sAfter,drop,sBefore){
  var R=cur.rep;R.err++;cur.first=false;B.marks[mv.to]='bad';drawBoard();R.miss=R.miss||{};R.miss[R.ply]=(R.miss[R.ply]||0)+1;var showIt=!R.book||R.miss[R.ply]>=2;
  /* Dec 24: this card stacked four texts (label + engine line, 'not good here', the note, pros and cons) and shrank them to 9 px. Same order
     as everywhere now: the verdict above the board, one short reason under it */
  var tb=null;try{tb=a?lnW(teachBad(fen0,mv.san,a.pv,R.side)):null}catch(e){}
  $('fb').className='feedback bad';$('fb').innerHTML='✗ '+t(R.book?'repMistA':'repMistB','<b class="mono">'+esc(mv.san)+'</b>','<b class="mono">'+esc(good||'')+'</b>');
  var last=R.hist[R.hist.length-1]||null,prevF=R.hist.length?fenOf(R.hist.slice(0,-1)):null,run=tb&&a&&a.pv&&a.pv.length?trimLine(B.chess.fen(),a.pv.slice(0,5),R.side,1).slice(0,4):[],tk=R.runTok={};
  noteCard(repWhy(R,tb?tb.h:'')||(a&&drop!=null?t('onlyCmp','<b class="mono">'+esc(mv.san)+'</b>',onlyEv(sAfter),'<b class="mono">'+esc(good||'')+'</b>',onlyEv(sBefore)):''),function(){if(!cur||cur.rep!==R)return;R.runTok=null;$('fb').innerHTML='';
    setBoard(fen0,R.side==='b',last,prevF);B.onMove=onRepMove;var ar=good?arrowFor(fen0,good,'#2C8A57'):null;B.arrows=ar?[ar]:[];drawBoard();B.locked=false;R.t0=now();repClk(R)});
  if(run.length){var ns=$('noteSheet');if(ns)ns.classList.add('run');punRun(B.chess.fen(),run,R.side==='b',mv,function(){return cur&&cur.rep===R&&R.runTok===tk})}
  void showIt;
}
function repHint(color){var R=cur.rep,f=B.chess.fen();
  if(R.book){var a=arrowFor(f,R.l.moves[R.ply],color);if(a){B.marks[a.from]='hint';B.arrows=color==='#2C8A57'?[a]:[];drawBoard()}return}
  analyse(f,700).then(function(r){if(r&&r.pv[0]&&cur&&cur.rep===R){var a=arrowFor(f,r.pv[0],color);if(a){B.marks[a.from]='hint';B.arrows=color==='#2C8A57'?[a]:[];drawBoard()}}})}
/* plan on the board (planes_vis.js): one short sentence per step, arrows and rings show it — like for a kid */
function visSteps(op,k){var v=window.OVIS&&OVIS[op]&&OVIS[op][k];return v||null}
function planGo(op,k){startSession([{t:'oplan',op:op,k:k}],'rep')}
function loadOPlan(op,k){
  var g=(OPLAN[op].groups.filter(function(x){return x.k===k})[0]),steps=visSteps(op,k);if(!g||!steps){skip();return}
  var e=lineEnd(REP[op].lines[g.g[0]]);cur.oplan={op:op,g:g,steps:steps,i:0,fen:e.fen};setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(tt(REP[op].name)))+'</div><div class="bigq">'+esc(tt(g.t))+'</div>';
  $('trBody').classList.add('answered');$('fb').className='feedback';$('fb').innerHTML='<b class="slotT">'+esc(tt(g.t))+'</b>';setBtns({next:true});oplanDraw();
}
function oplanDraw(){
  var P=cur.oplan,st=P.steps[P.i],es=LANG==='es';thWire(P,P.steps.length,oplanDraw);setBoard(st[4]||P.fen,REP[P.op].side==='b');B.locked=true;
  B.arrows=(st[2]?st[2].split(','):[]).map(function(a){var x=a.trim().split(' ');return {from:x[0],to:x[1],c:x[2]==='r'?'#B4202F':'#2C8A57'}});
  B.rings={};(st[3]?st[3].split(','):[]).forEach(function(r){var x=r.trim().split(' ');if(x[0])B.rings[x[0]]=x[1]==='r'?'r':'g'});drawBoard();
  var el=$('guide'),last=P.i>=P.steps.length-1;
  el.innerHTML='<div class="gtxt gth"><div class="lsbody">'+esc(es?st[0]:st[1])+'</div></div>'+
    '<div class="gnav"><button class="btn" id="gPrev" type="button"'+(P.i===0?' disabled':'')+'>◀</button><button class="btn" id="gNext" type="button"'+(last?' disabled':'')+'>▶</button>'+
    (last?'<button class="btn" id="gPlay" type="button">▶ '+t('opPlay')+'</button>':'')+'</div>';
  el.hidden=false;
  $('gPrev').onclick=function(){if(P.i>0){P.i--;oplanDraw()}};$('gNext').onclick=function(){if(P.i<P.steps.length-1){P.i++;oplanDraw()}};
  if($('gPlay'))$('gPlay').onclick=function(){startSession([{t:'line',op:P.op,i:P.g.g[0]}],'rep')};
  $('why').hidden=false;$('why').innerHTML='<details><summary>'+t('opWritten')+'</summary>'+planBox(P.g,true)+'</details>';
}
/* during line practice the notes go in the bubble above the board (they used to land below the buttons, out of sight on phones) */
/* Dec 1 ("what I have to learn should come up in front of the board and I tap OK / next; below it I keep playing and don't read it"):
   in line practice a move with a real explanation shows it in a card over the board; the line waits for "Entendido" */
/* Dec 10 ("explanations must be useful, period; if there is nothing more than the obvious, it's not needed"): opening notes that only
   say what the move is ('Saca el alfil.', '…Bxf3: cambias tu alfil por su caballo.', 'Enroca: rey seguro.') are removed at load, so the
   bubble, the learning cards and the demos show nothing there. Notes that give a reason (what it attacks, prevents, prepares) stay. */
(function(){var OBV=['Saca el alfil.','Saca el caballo hacia el centro.','Saca el caballo.','Desarrolla una pieza nueva.','La dama sale y deja libres a tus torres.',
  'Torre al centro, donde se abrirá el juego.','La jugada sólida según el motor.','La mejor según el motor.','Enroca: rey seguro.','Enroca: tu rey queda a salvo.',
  'Enroca: tu rey queda a salvo y tu torre entra en juego.','Captura y cambia: cuenta lo que ganas.','desarrollas y preparas el enroque.','recapturas hacia el centro.',
  'cambias caballos.','desarrollo normal.','desarrolla.','recapturas el alfil.','preparas el enroque.','desarrolla y prepara el enroque.','desarrollo tranquilo.',
  'recapturas con la dama.','desarrolla el último caballo.','cambias alfiles.','cambias tu alfil por su caballo.','el centro, como siempre.',
  'Peón al centro: más espacio y casillas para tus piezas.','avanzas en el flanco de dama.','el alfil se aparta de g4.'];
  var rx=/^…?(?:O-O(?:-O)?|[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?:\s*/,n=0;
  var R=window.REP||{},O=window.OPLAN||{};
  /* Dec 26 (seen in the iPhone simulator: the first tap after opening took seconds): finding the repeated notes below replays every line with
     chess.js — 1.2 s of every start. tools/notas.js does it once → notas.js (window.NOTE_DEL = {sig, d:{op:{line:[plies]}}}); sig = a hash of the
     repertoire + the core lists, so after an edit without rerunning the tool the app just computes it as before */
  var sg=JSON.stringify(R)+JSON.stringify(Object.keys(O).map(function(k){return [k,O[k].core||0]})),h=2166136261;for(var q=0;q<sg.length;q++)h=Math.imul(h^sg.charCodeAt(q),16777619);h=(h>>>0).toString(36);window.NOTE_SIG=h;
  Object.keys(R).forEach(function(op){(R[op].lines||[]).forEach(function(l){var N=l.notes;if(!N||typeof N!=='object')return;
    Object.keys(N).forEach(function(p){var x=N[p],e=String(x&&(x.es!=null?x.es:x)||'');if(x&&x.vs)return;if(OBV.indexOf(e.replace(rx,''))>=0){delete N[p];n++}})})});
  window.NOTE_DROPPED=n;
  /* Dec 10, later ("the first four, five moves are the same in every line — d4, I know d4 is the first move of the London; stop saying
     the same things with the same moves, I already know them"): inside one opening, a note on a position+move that an earlier line
     already explains, or with exactly the same text, is shown only in that first line (essential lines first, then the rest in order).
     The moment a line is about (its key move) always stays. */
  var d=0,ND=window.NOTE_DEL,LG=window.NOTE_LOG={};
  if(ND&&ND.sig===h){Object.keys(ND.d).forEach(function(op){Object.keys(ND.d[op]).forEach(function(i){var N=R[op].lines[i].notes;ND.d[op][i].forEach(function(p){delete N[p];d++})})});window.NOTE_DEDUP=d;return}
  Object.keys(R).forEach(function(op){var Ls=R[op].lines||[],core=(O[op]&&O[op].core)||[],ord=core.slice();
    Ls.forEach(function(_,i){if(ord.indexOf(i)<0)ord.push(i)});var seenP={},seenT={};
    ord.forEach(function(i){var l=Ls[i];if(!l||l.off||!l.notes||typeof l.notes!=='object')return;var c=new Chess(),N=l.notes;
      (l.moves||[]).forEach(function(mv,p){var k=c.fen().split(' ').slice(0,4).join(' ')+'|'+mv,x=N[p],e=x&&String(x.es!=null?x.es:x);
        if(x&&p!==l.key){if(seenP[k]||seenT[e]){delete N[p];d++;LG[op]=LG[op]||{};(LG[op][i]=LG[op][i]||[]).push(p)}else{seenP[k]=1;seenT[e]=1}}else if(x){seenP[k]=1}
        if(!c.move(mv,{sloppy:true}))return})})});
  window.NOTE_DEDUP=d})();
var NOTE_GEN=['La mejor según el motor.','Saca el caballo hacia el centro.','Saca el alfil.',"The engine's best move.",'Develop the knight toward the center.','Develop the bishop.'];
function realNote(nt){return !!nt&&NOTE_GEN.indexOf(String(nt))<0}
function noteCard(html,done){var old=$('noteSheet');if(old)old.remove();
  /* Dec 6 ("when I learn a new opening, Entendido makes the whole app feel slow"): the button used to ignore taps for 0.7 s every time it
     appeared, so a quick tap did nothing — now 0.25 s, just enough to stop a double tap */
  /* Dec 2 ("the Entendido card covers the buttons; it doesn't need to be so thick — what matters is that I have to tap Entendido; maybe the
     whole screen a little lighter so I know"): on phones no card — a light veil over the whole screen, the text as plain page text in the
     space under the board (shrinks to fit), and Entendido where Siguiente always is, at the bottom */
  var bw0=$('boardwrap');if(innerWidth<=979&&bw0&&!bw0.hidden){var d2=document.createElement('div');d2.id='noteSheet';d2.className='nsphone';
    d2.innerHTML=(html?'<div class="ntxtbox"><p class="ntxt">'+html+'</p></div>':'')+'<button class="btn primary nsok" id="bNoteOk" type="button">'+t('noteOk')+'</button>';
    document.body.appendChild(d2);var ok2=$('bNoteOk');tapLock(ok2,250);ok2.onclick=function(){d2.remove();done&&done()};
    var bx=d2.querySelector('.ntxtbox');if(bx){var top=bw0.getBoundingClientRect().bottom+6,bt=ok2.getBoundingClientRect().top-8;bx.style.top=top+'px';bx.style.height=Math.max(40,bt-top)+'px';
      shrinkFit(bx.querySelector('.ntxt'),function(){return bx.scrollHeight<=bx.clientHeight+1})}
    return}
  var d=document.createElement('div');d.id='noteSheet';d.className='finsheet notesheet';
  d.innerHTML='<div class="fincard" role="dialog" aria-modal="true"><p class="ntxt">'+html+'</p><button class="btn primary" id="bNoteOk" type="button">'+t('noteOk')+'</button></div>';
  document.body.appendChild(d);var ok=$('bNoteOk');tapLock(ok,250);ok.onclick=function(){d.remove();done&&done()};
  /* Dec 1, later ("the sign should be lower — I need to see the board"): the card sits right under the board (over the bubble and the
     bottom bar), the board stays fully visible and locked until Entendido; on a short screen it hugs the bottom edge */
  try{var bw=$('boardwrap'),cd=d.querySelector('.fincard'),bot=bw&&!bw.hidden?bw.getBoundingClientRect().bottom:0,h=cd.getBoundingClientRect().height;
    var room=innerHeight-8-(bot+8);
    if(bot&&h<=room){d.style.alignItems='flex-start';d.style.paddingTop=(bot+8)+'px'}
    else if(bot&&room>=100){d.style.alignItems='flex-start';d.style.paddingTop=(bot+8)+'px';cd.style.maxHeight=room+'px';shrinkFit(cd.querySelector('.ntxt'),function(){return cd.scrollHeight<=cd.clientHeight+1})}   /* Dec 2: smaller text instead of scrolling inside */   /* long text (with the comparison): it scrolls inside, the board stays visible */
    else{d.style.alignItems='flex-end';d.style.paddingBottom='calc(8px + env(safe-area-inset-bottom))'}}catch(e){}}
function guideNote(html,cls){var el=$('guide');if(!el)return;el.innerHTML='<div class="gtxt '+(cls==='me'?'me':'')+'"><span class="gic">'+(cls==='me'?'✓':cls==='plan'?'▶':'·')+'</span><span>'+html+'</span></div>';el.hidden=false}
/* opening plans (planes_aperturas.js): the idea behind each setup, shown in Repertorio, in the line prompt and when a line is finished */
/* Nov 23: his favourite teacher's videos (Ajedrez Guerrero) linked from the lines and plan groups, at the exact minute */
function vidUrl(v){return 'https://www.youtube.com/watch?v='+v.v+(v.t?'&t='+v.t+'s':'')}
function vidBtn(v){return '';/* Nov 24: he finds the video buttons unnecessary */return v?'<a class="btn vidb" href="'+vidUrl(v)+'" target="_blank" rel="noopener">▶ '+t('vidSee',mmss(v.t||0))+'</a>':''}
/* "Castiga en la apertura" (Nov 23, his idea): the moment an opponent goes wrong in one of his lines; he plays the punishing move */
function opunList(){var o=[];Object.keys(REP).forEach(function(op){REP[op].lines.forEach(function(l,i){if(!l.off&&!l.gam&&typeof l.key==='number')o.push({op:op,i:i,l:l,id:'op:'+op+':'+i})})});return o}
/* Dec 2 ("those punish exercises were from lines I hadn't seen yet — hard to punish; I like them, though"): lines he has practised come
   first; a line he has never seen is shown (and played) before its punish moment, so he punishes what he has learned */
function opunPick(n){var sn=seenView(),rec=now()-20*36e5;S.opun=S.opun||{};
  /* Dec 10 ("you ask me openings I don't know"): only lines he has learned since the last start-over (pathDone); no more inserting an unseen line */
  var picked=opunList().filter(function(x){return pathDone(x.op,x.i)}).map(function(x){var st=S.opun[x.id],known=true;return {x:x,known:known,k:(known?0:30)+(st&&(st.due||0)>now()?100:0)+((sn[x.id]||0)>rec?50:0)+(st?st.box||0:-1)+Math.random()}}).sort(function(a,b){return a.k-b.k}).slice(0,n);
  var out=[];picked.forEach(function(o){if(!o.known)out.push({t:'line',op:o.x.op,i:o.x.i});out.push({t:'opun',op:o.x.op,i:o.x.i})});return out}
function loadOPun(op,i){
  var o=REP[op],l=REP[op].lines[i],k=l.key,id='op:'+op+':'+i,pre=l.moves.slice(0,k),fen=fenOf(pre),want=l.moves[k];seenPuz(id);
  setBoard(fen,o.side==='b',pre[pre.length-1],fenOf(pre.slice(0,-1)));slideIn();setBar(null,false);B.locked=false;
  var og=planOf(op,i);   /* Dec 2: the section's name as context (not the line's, which often gives the answer away) */
  $('prompt').innerHTML='<div class="op">'+kindPill('punish',esc(tt(o.name))+(og?' · '+esc(tt(og.t)):''))+'</div><div class="bigq">'+t('opunQ','<b class="mono">'+esc(noMate(pre[pre.length-1]))+'</b>')+'</div>';
  setBtns({hint:false,show:true});cur.opun={op:op,i:i,want:want};
  var done=function(ok,html,alt,hs){S.opun=S.opun||{};var st=S.opun[id]||(S.opun[id]={box:0,due:0});gradeObj(st,ok);B.locked=true;B.onMove=null;
    if(!ok&&canHold(hs)){holdItem({fen:fen,prev:fenOf(pre.slice(0,-1)),last:pre[pre.length-1],me:o.side,flip:o.side==='b',his:hs||null,best:want,reveal:function(){done(false,html,alt,hs)}});return}HOLD.pc=null;
    var ar=arrowFor(fen,want,'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();
    var nt=l.notes[String(k)];$('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=html;cur.lnWhy=noteWhy(nt,want);
    cur.anPath=function(){return {start:INIT,moves:l.moves,i:alt?k:k+1,base:k,own:ok&&!alt?k+1:k}};itemDone(ok)};
  B.onMove=function(mv){var a=mv.san.replace(/[+#]/g,''),b=want.replace(/[+#]/g,'');
    if(a===b){done(cur.first,'✓ '+t('opunOk','<b class="mono">'+esc(want)+'</b>'));return}
    /* Nov 26 (his screenshot: Qxh5 took a free knight and was marked wrong because the line plays Bxb8): moves the engine rates as good as
       the line's punishment (depth 18, within 0.6 and ≥ +1.5; tools: opun alternatives, stored as l.ka) also count */
    if((l.ka||[]).some(function(x){return x.replace(/[+#]/g,'')===a})){done(cur.first,'✓ '+t('opunAlt','<b class="mono">'+esc(mv.san)+'</b>','<b class="mono">'+esc(want)+'</b>'),true);return}
    cur.first=false;B.chess.undo();done(false,'✗ '+t('opunBad','<b class="mono">'+esc(mv.san)+'</b>','<b class="mono">'+esc(want)+'</b>'),false,mv.san)};
  cur.show=function(){cur.first=false;done(false,t('opunShow','<b class="mono">'+esc(want)+'</b>'))};
}
/* Nov 23 ("I need connections: many lines are the same plan in another order"): lines that pass through the same position
   (from move 5 on) are the same thing by another road */
var SAMEC={};
function sameAs(op,i){var key=op+':'+i;if(SAMEC[key])return SAMEC[key];
  /* only a real transposition counts: same position reached by a DIFFERENT move order (lines that just share the first moves are siblings) */
  var pos=function(l){var c=new Chess(),o={};l.moves.forEach(function(m,p){c.move(m,{sloppy:true});if(p>=8)o[posKey(c.fen())]=l.moves.slice(0,p+1).join(' ')});return o};
  var L=REP[op].lines,mine=pos(L[i]),out=[];
  L.forEach(function(l,j){if(j===i||l.off)return;var c=new Chess(),hit=false;l.moves.forEach(function(m,p){c.move(m,{sloppy:true});var k=posKey(c.fen());if(p>=8&&mine[k]&&mine[k]!==l.moves.slice(0,p+1).join(' '))hit=true});if(hit)out.push(j)});
  return SAMEC[key]=out}
function planOf(op,i){var o=window.OPLAN&&OPLAN[op];if(!o)return null;return o.groups.filter(function(g){return g.g.indexOf(i)>=0})[0]||null}
function planBox(g,open){if(!g)return '';var li=function(a){return '<ul>'+tt(a).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'};
  return '<div class="oplan"><b>🧭 '+esc(tt(g.t))+'</b><p class="og">'+esc(tt(g.goal))+'</p><details'+(open?' open':'')+'><summary>'+t('opPlanS')+'</summary><p class="ol">'+t('opPlan')+'</p>'+li(g.plan)+'<p class="ol">'+t('opWatch')+'</p>'+li(g.watch)+'<p class="ol">'+t('opAvoid')+'</p><p>'+esc(tt(g.avoid))+'</p></details></div>'}
/* Nov 24 ("like Duolingo: you finished this line, a button, and I continue"): each opening is a PATH — its lines in plan-group order
   (OPLAN), then any others. 'Continuar' starts the first line never practised (else the first one due); finishing a line offers the next. */
/* Nov 24 ("how much I play each opening, wins/draws/losses, my best and my worst"): estadisticas.js (tools/ostats.py) */
/* Nov 24 ("yes, automatic"): every new game synced from Chess.com is put in its repertoire section right away (same rule as
   tools/ostats.py: the deepest repertoire position reached, >= 4 plies) and added on top of estadisticas.js (games newer than OSTATS_AT) */
var OSMAP={};
function osMap(op){if(OSMAP[op])return OSMAP[op];var m={};REP[op].lines.forEach(function(l,i){if(l.off)return;var c=new Chess();l.moves.forEach(function(mv,p){c.move(mv,{sloppy:true});var k=posKey(c.fen());if(!m[k]||m[k][1]<p+1)m[k]=[i,p+1]})});return OSMAP[op]=m}
function osClassify(sans,side){if(!sans||!sans.length)return null;var c=new Chess(),keys=[];for(var p=0;p<sans.length&&p<24;p++){if(!c.move(sans[p],{sloppy:true}))break;keys.push(posKey(c.fen()))}
  var best=null;Object.keys(REP).forEach(function(op){if(REP[op].side!==side)return;var m=osMap(op);keys.forEach(function(k){var x=m[k];if(x&&x[1]>=4&&(!best||x[1]>best.d))best={op:op,li:x[0],d:x[1]}})});
  if(!best)return null;var g=planOf(best.op,best.li);return {op:best.op,li:best.li,k:g?g.k:'other'}}
function osLive(op){var base=window.OSTATS&&OSTATS[op];var o=JSON.parse(JSON.stringify(base||{all:[0,0,0],rec:[0,0,0],groups:{},lines:{}})),at=window.OSTATS_AT||0,rec=now()/1000-60*86400;
  Object.keys(S.games).forEach(function(id){var g=S.games[id];if(!g.os||g.os.op!==op||(g.date||0)<=at||g.tc!=='rapid')return;var r=g.r==='W'?0:g.r==='L'?2:1,isRec=(g.date||0)>=rec;
    [o,(o.groups[g.os.k]=o.groups[g.os.k]||{all:[0,0,0],rec:[0,0,0]}),(o.lines[String(g.os.li)]=o.lines[String(g.os.li)]||{all:[0,0,0],rec:[0,0,0]})].forEach(function(x){x.all[r]++;if(isRec)x.rec[r]++})});
  return o}
function wdl(a){var n=a[0]+a[1]+a[2];return {n:n,w:a[0],d:a[1],l:a[2],pct:n?Math.round((a[0]+a[1]/2)/n*100):0}}
function wdlHtml(a,small){var x=wdl(a);if(!x.n)return '';var c=x.pct>=55?'good':x.pct<=45?'bad':'';
  return '<span class="wdl '+c+'">'+t(small?'stLine':'stSec',x.n,x.w,x.d,x.l,x.pct)+'</span>'}
/* Nov 24 ("I don't remember practising all those lines; a start-over button"): a line counts as done in its section's path only if it
   was finished after that section's last restart (S.pathReset['op:k'], synced). The practice history (SR) is never deleted. */
/* Dec 14 ("if I leave an opening line before seeing it move by move, it skips it as if I had seen it"): the first demo now counts as seen
   only when he reached its LAST move (S.dseen, synced), and a line is new again until it is finished WITHOUT mistakes after the section's
   last restart (pathDone) — a line he left half-way, or finished with mistakes, comes back with its demo */
/* Dec 27: a line whose MOVES were rewritten carries nv (ms): what he learned before that date was another line, so it starts new, with its demo */
function lineCut(op,i){var g=planOf(op,i);return Math.max((S.pathReset||{})[op+':'+(g?g.k:'other')]||0,(REP[op].lines[i]||{}).nv||0)}
function demoDone(op,i){var r=lineCut(op,i);return ((S.dseen||{})[lineId(op,i)]||0)>r}
function pathDone(op,i){var st=S.rep[lineId(op,i)];if(!st)return false;var r=lineCut(op,i);return r?(st.at||0)>r:true}
function sectionItems(op,L){var it=[];L.forEach(function(i){it.push({t:'line',op:op,i:i});it=it.concat(lposItems(op,i,2))});
  var g=planOf(op,L[0]),all=g?g.g.filter(function(i){return REP[op].lines[i]&&!REP[op].lines[i].off}):L,rev=[];
  all.forEach(function(i){var c=lposItems(op,i,6);if(c.length)rev.push(c[Math.floor(Math.random()*c.length)])});
  rev=rev.sort(function(){return Math.random()-.5}).slice(0,8);
  var oq=(window.OQUIZ||[]).filter(function(q){return q.op===op&&g&&q.g===g.k}).map(function(q){return {t:'quiz',id:q.id}});
  if(rev.length>1||oq.length)it=it.concat([{t:'msg',k:'secRev',n:g?tt(g.t):''}],rev,oq);return it}
/* Dec 1 ("the essential: if I see many lines some confuse me"): with OPLAN[op].core the path — learning, the daily, position exercises,
   'Siguiente línea', the hub's progress — is only the essential lines, in that order; the rest stays under "Más líneas (opcional)" */
function corePath(op){var o=window.OPLAN&&OPLAN[op],L=REP[op].lines;return o&&o.core?o.core.filter(function(i){return L[i]&&!L[i].off}):null}
function linePath(op){var cp=corePath(op);if(cp)return cp.slice();var seq=[],L=REP[op].lines,o=window.OPLAN&&OPLAN[op];(o?o.groups:[]).forEach(function(g){g.g.forEach(function(i){if(L[i]&&!L[i].off&&seq.indexOf(i)<0)seq.push(i)})});
  L.forEach(function(l,i){if(!l.off&&seq.indexOf(i)<0)seq.push(i)});return seq}
/* Dec 15 ("am I repeating the same openings again and again instead of going on to another?"): his London core was all learned, so the
   daily only reviewed, weakest first — the Moderna (27) had been played 11 times, lines 70 and 14 ten and nine, and it was due again
   that day. Now, once the core is learned: (1) reviews rotate — the due line practised longest ago, never one played in the last
   2 days while another is due; (2) the opening goes on: every other day (and whenever nothing is due) a NEW line beyond the core,
   the ones his games reach most first (OSTATS), then plan order. A line with mistakes is still replayed in the session (Otra vez). */
function lineLast(op,i){var st=S.rep[lineId(op,i)];if(!st)return 0;return st.t||((st.due||0)-(DAYS[st.box||0]||0)*864e5)}
/* Dec 15 (later, "they can still surprise me by taking me out of the London — those are the hardest — or with a gambit like the Budapest;
   and lines with a trap I can play: take the queen, or sacrifice a bishop and come in with the knight with check"): the new lines after
   the core come as SURPRISES (the sections where they leave your setup early or gambit: XSURP) alternating with TRAPS (kind trap/punish:
   Trampa de la dama a b6, Sacrificio griego, Castiga si come en b2, Englund …Qb4+…), then the rest by how often his games reach them.
   A trap line is learned whole from move 1 (in a game you reach it move by move); once learned, its moment comes back as 'Castiga en la
   apertura' (opunPick), which starts right at the trap. */
/* Dec 22: the Englund family (1.d4 e5) first — 18 of his games since October, 3 losses in two weeks with …d6/…f6 */
var XSURP={london:['englund','rare','c5'],caro:['gam','panov','other'],slav:['gam','other','exch']};
function extraPath(op){var L=REP[op].lines,core=linePath(op),seq=[],o=window.OPLAN&&OPLAN[op],os=window.OSTATS&&OSTATS[op]&&OSTATS[op].lines,
    gm=function(i){var x=os&&os[i];return x&&x.all?x.all[0]+x.all[1]+x.all[2]:0},sg=XSURP[op]||[],gs={},ok=function(i){return L[i]&&!L[i].off&&core.indexOf(i)<0};
  (o?o.groups:[]).forEach(function(g){g.g.forEach(function(i){if(ok(i)&&seq.indexOf(i)<0){seq.push(i);gs[i]=g.k}})});
  L.forEach(function(l,i){if(ok(i)&&seq.indexOf(i)<0)seq.push(i)});
  var trap=function(i){return L[i].kind==='trap'||L[i].kind==='punish'},
      T=seq.filter(trap),
      Sp=[];sg.forEach(function(k){seq.forEach(function(i){if(gs[i]===k&&!trap(i))Sp.push(i)})});
  var rest=seq.filter(function(i){return T.indexOf(i)<0&&Sp.indexOf(i)<0}).map(function(i,k){return [i,gm(i),k]}).sort(function(a,b){return b[1]-a[1]||a[2]-b[2]}).map(function(x){return x[0]});
  var out=[];for(var k=0;k<Math.max(T.length,Sp.length);k++){if(Sp[k]!=null)out.push(Sp[k]);if(T[k]!=null)out.push(T[k])}
  return agrFirst(op,out.concat(rest))}
/* Dec 24 ("from today the openings you show me should be the ones where the opponent is most aggressive — gambits or whatever"; that
   day he lost a Caro to a g4-h4-h5 storm, a Slav to the Queen's Gambit and a London where …Nb4 came in): agrS = how aggressive the
   OPPONENT is in a line, from its first 24 plies — a gambit section or name (+3), each check (+2), giving material (+2), an early
   queen sortie (+1), flank pawns marching f/g/h (+1 each, max 3); a hand flag `agr` = +3. Score ≥ 3 = aggressive. New lines, reviews
   and the weak-line exercise all take aggressive lines first. */
var AGRS={},AGRG=['gam','englund','panov'],AGRV={p:1,n:3,b:3,r:5,q:9,k:0};
function agrS(op,i){var id=op+':'+i;if(AGRS[id]!=null)return AGRS[id];var R=REP[op],l=R.lines[i];if(!l)return 0;
  var th=R.side==='w'?'b':'w',s=l.agr?3:0,fl=0,dn=0,gk=null,o=window.OPLAN&&OPLAN[op];
  (o?o.groups:[]).forEach(function(g){if(!gk&&g.g.indexOf(i)>=0)gk=g.k});if(AGRG.indexOf(gk)>=0)s+=3;
  if(/gambit/i.test(l.name?(l.name.es||'')+' '+(l.name.en||''):''))s+=3;
  try{var c=new Chess();for(var k=0;k<Math.min(24,l.moves.length);k++){var t=c.turn(),mv=c.move(l.moves[k],{sloppy:true});if(!mv)break;if(t!==th)continue;
    if(c.in_check())s+=2;if(mv.piece==='q'&&k<12)s+=1;
    if(mv.piece==='p'&&'fgh'.indexOf(mv.to[0])>=0&&(th==='w'?+mv.to[1]>=4:+mv.to[1]<=5)&&fl<3){fl++;s++}
    if(!dn){var b=0;c.board().forEach(function(r){r.forEach(function(x){if(x)b+=(x.color===th?1:-1)*AGRV[x.type]})});if(b<=-1){dn=1;s+=2}}}}catch(e){}
  return AGRS[id]=s}
function isAgr(op,i){return agrS(op,i)>=3}
function agrFirst(op,a){return a.filter(function(i){return isAgr(op,i)}).concat(a.filter(function(i){return !isAgr(op,i)}))}
function pathNow(op,ex,n){var seq=linePath(op);if(ex&&ex.length){var s0=seq;seq=seq.filter(function(i){return ex.indexOf(i)<0});if(!seq.length)seq=s0}var sa=agrFirst(op,seq);for(var k=0;k<sa.length;k++)if(!pathDone(op,sa[k]))return sa[k];
  var day=Math.floor((now()-new Date().getTimezoneOffset()*6e4)/864e5),old=function(a,b){return lineLast(op,a)-lineLast(op,b)},
      ag=function(a,b){return (isAgr(op,b)?1:0)-(isAgr(op,a)?1:0)||old(a,b)},
      due=seq.filter(function(i){return (S.rep[lineId(op,i)].due||0)<=now()}).sort(ag),
      fresh=due.filter(function(i){return now()-lineLast(op,i)>=2*864e5}),
      extra=extraPath(op).filter(function(i){return !pathDone(op,i)&&!(ex&&ex.indexOf(i)>=0)}),
      par=(day+(n||1)-1)%2===0,eA=extra.length&&isAgr(op,extra[0]),fA=fresh.length&&isAgr(op,fresh[0]);
  /* Dec 24, later: with that rule alone a quiet main line that was due waited for weeks — one practice in three is now the due line he
     played longest ago, whatever its kind (spaced review); the other two stay aggressive */
  if(fresh.length&&(day+(n||1)+Object.keys(REP).indexOf(op))%3===0)return fresh.slice().sort(old)[0];   /* Dec 26: a different opening each day (all three used to get their quiet review the same day: 2 of 3 lines that day were quiet) */
  if(eA&&(!fA||par))return extra[0];if(fA)return fresh[0];   /* Dec 24: an aggressive line (new or due) beats a quiet one */
  if(extra.length&&(!fresh.length||par))return extra[0];   /* a 2nd session the same day gets the other kind */
  if(fresh.length)return fresh[0];if(due.length)return due[0];
  return extra.length?extra[0]:seq.slice().sort(old)[0]}
/* the learned lines he knows least (misses capped at 3, low box, days since last played) — the daily's position exercise comes from one of
   the top 3, rotating by day (Dec 15: the same weak line used to give the position exercise several days in a row) */
/* Dec 28 ("you show me ways I lose, but I don't think I can memorize all of that"): a line he already knows (due first, played longest ago) */
function pathOld(op,ex){var a=linePath(op).filter(function(i){return pathDone(op,i)&&!(ex&&ex.indexOf(i)>=0)}),old=function(x,y){return lineLast(op,x)-lineLast(op,y)};if(!a.length)return null;
  var due=a.filter(function(i){return (S.rep[lineId(op,i)].due||0)<=now()});return (due.length?due:a).sort(old)[0]}
function weakLine(op,skip){var C=[];linePath(op).forEach(function(i){if(i===skip||(skip&&skip.indexOf&&skip.indexOf(i)>=0))return;var st=S.rep[lineId(op,i)];if(!st||!st.reps||!pathDone(op,i))return;   /* Dec 10: only lines learned since the last start-over */
  C.push([i,Math.min(3,st.lapses||0)*2+Math.max(0,4-(st.box||0))+(now()-lineLast(op,i))/864e5+(isAgr(op,i)?3:0)])});if(!C.length)return null;
  C.sort(function(a,b){return b[1]-a[1]});var day=Math.floor((now()-new Date().getTimezoneOffset()*6e4)/864e5);return C[day%Math.min(3,C.length)][0]}   /* Dec 15: misses capped at 3 + days since it was last played, so one weak line can't win every day */
function pathNext(op,i){var seq=linePath(op),k=seq.indexOf(i);return k>=0&&k<seq.length-1?seq[k+1]:null}
/* Nov 24 (his idea, like Lotus Chess): POSITION EXERCISES — a position from the middle of one of his lines, right after the
   opponent's move: "what do you play here?". No need to replay from move 1. */
function lposItems(op,li,n){var o=REP[op],side=o.side,c=[],sn=seenView();
  /* Dec 1 ("I don't know all the lines yet; the exercises where the opening is already far along I can't do yet — better the first moves,
     where I still understand what is going on"): only lines he has already practised; from a line he got right fewer than 2 times only
     its first 6 moves (12 plies); the pick leans to the early moments (40 % moves 2-4, 40 % moves 5-8, 20 % later). With fewer than 2
     practised lines: the first 5 moves of his path lines. */
  /* later the same day ("not only lines I have seen: lines I already practised WELL — answered everything right, the check in Aperturas"):
     only lines finished without errors (pathDone = the section's ✓, after any 'start over') and last answered right; none → no exercises */
  var lines=li!=null?[li]:linePath(op).filter(function(i){var st=S.rep[lineId(op,i)];return pathDone(op,i)&&st&&st.last!==0}),early=false;
  var maxP=function(i){if(li!=null)return 99;if(early)return 10;var st=S.rep[lineId(op,i)];return st&&(st.box||0)>=2?24:12};
  /* Nov 30 ("it always asks the second move, which is always the bishop — that makes no sense unless Bf4 would be wrong there"): a move
     that his repertoire plays at that move number in ≥ 70 % of the lines is routine and is not asked, unless it is the line's
     punishing move; where the line does something else than the routine move, it is asked (that is the thing to remember) */
  var rt=lposRoutine(op);
  /* Nov 30 ("not only the first moves — more exercises per opening, more varied, different moments; the first 2 moves are easy"):
     the early positions are shared by almost every line, so a random pick was mostly moves 2-4. Now each POSITION counts once
     (the line that reaches it first), and the pick is weighted to later moments: ~15 % moves 2-4, ~35 % moves 5-8, ~50 % move 9 on,
     with at most 2 positions from one line (when it is a mix of lines), shuffled */
  /* Dec 21 (his words: "you ask only once about the opening I just saw, and one of the first moments, which is very easy — 3 or 4 at
     different moments of the opening I already saw"): for ONE line and n ≥ 2, its own moves (not routine, from move 2) are split into
     n equal stretches, start to end, and one position is taken from each (unseen first) — never a cluster at the start */
  /* Dec 22 ("the first, second or third moves are the easiest; I need more variety"): his first 3 moves are never asked (P0 = ply 6), unless it is the line's punishing move */
  var P0=6;
  if(li!=null&&n>=2){var l0=o.lines[li],ch0=new Chess(),cand=[];l0.moves.forEach(function(m,p){if((p>=P0||l0.key===p)&&(p%2===0)===(side==='w')&&(l0.key===p||rt[p]!==m.replace(/[+#]/g,'')))cand.push({t:'lpos',op:op,i:li,ply:p});ch0.move(m,{sloppy:true})});
    if(cand.length>=n){var res=[],kq=function(x){return 'lp:'+x.op+':'+x.i+':'+x.ply};for(var q=0;q<n;q++){var part=cand.slice(Math.floor(q*cand.length/n),Math.floor((q+1)*cand.length/n));res.push(freshFirst(part,kq)[0])}return res}
    if(cand.length)return cand}
  var seenK={},B3=[[],[],[]];
  lines.forEach(function(i){var l=o.lines[i],ch=new Chess();l.moves.forEach(function(m,p){
    if((p>=P0||l.key===p)&&p<maxP(i)&&(p%2===0)===(side==='w')&&(l.key===p||rt[p]!==m.replace(/[+#]/g,''))){var k=posKey(ch.fen());
      if(!seenK[k]){seenK[k]=1;B3[p<8?0:p<16?1:2].push({t:'lpos',op:op,i:i,ply:p})}}
    ch.move(m,{sloppy:true})})});
  var kf=function(x){return 'lp:'+x.op+':'+x.i+':'+x.ply},per={},out=[],cap=li!=null?99:2;
  B3=B3.map(function(b){return freshFirst(b,kf)});
  var want=li!=null?[Math.round(n*.15),Math.round(n*.35)]:[Math.round(n*.2),Math.round(n*.4)];want.push(n-want[0]-want[1]);
  function take(b,k){for(var j=0;j<B3[b].length&&k>0;j++){var x=B3[b][j];if(x.used||(per[x.i]||0)>=cap)continue;x.used=1;per[x.i]=(per[x.i]||0)+1;out.push(x);k--}return k}
  var ord=li!=null?[2,1,0]:[0,1,2],left=0;ord.forEach(function(b){left+=take(b,want[b])});
  ord.forEach(function(b){if(left>0)left=take(b,left)});
  if(left>0){cap=99;ord.forEach(function(b){if(left>0)left=take(b,left)})}
  out.forEach(function(x){delete x.used});
  for(var j=out.length-1;j>0;j--){var r=Math.floor(Math.random()*(j+1)),t=out[j];out[j]=out[r];out[r]=t}
  return out}
var LPR={};function lposRoutine(op){if(LPR[op])return LPR[op];var cnt={},tot={},out={};
  REP[op].lines.forEach(function(l){if(l.off)return;l.moves.forEach(function(m,p){var k=m.replace(/[+#]/g,'');cnt[p]=cnt[p]||{};cnt[p][k]=(cnt[p][k]||0)+1;tot[p]=(tot[p]||0)+1})});
  Object.keys(cnt).forEach(function(p){var best=null,bn=0;Object.keys(cnt[p]).forEach(function(k){if(cnt[p][k]>bn){bn=cnt[p][k];best=k}});if(tot[p]>=4&&bn/tot[p]>=.7)out[p]=best});
  return LPR[op]=out}
/* Dec 24: the note of an opening move goes UNDER the board (the bubble), without repeating the move; the verdict above stays one line */
function noteWhy(nt,san){if(!nt)return null;var x=String(tt(nt)||'').trim(),p=String(san).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');x=x.replace(new RegExp('^[¡]?…?'+p+'[!?]*\\s*[:.!]\\s*'),'');if(!x)return null;
  var o={};o[cl0(san)]={h:chessLinks(esc(x.charAt(0).toUpperCase()+x.slice(1))),hb:'',n:1,nr:1};return o}
function loadLPos(op,i,ply){
  var o=REP[op],l=o.lines[i],pre=l.moves.slice(0,ply),fen=fenOf(pre),want=l.moves[ply],tries=0;seenPuz('lp:'+op+':'+i+':'+ply);
  setBoard(fen,o.side==='b',pre[pre.length-1],fenOf(pre.slice(0,-1)));slideIn();setBar(null,false);B.locked=false;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(tt(o.name)))+'</div><div class="bigq">'+t('lposQ','<b class="mono">'+esc(pre[pre.length-1])+'</b>')+'</div><p class="lend">'+esc(tt(l.name))+'</p>';
  setBtns({show:true});
  var fin=function(ok,html,right){B.locked=true;B.onMove=null;var ar=arrowFor(fen,want,'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();var nt=l.notes[String(ply)];
    $('fb').className='feedback '+(ok||right?'good':'bad');$('fb').innerHTML=html;cur.lnWhy=noteWhy(nt,want);
    cur.anPath=function(){return {start:INIT,moves:l.moves.slice(0,Math.min(l.moves.length,ply+3)),i:ply+1,base:ply,own:ok||right?ply+1:ply}};itemDone(ok)};
  B.onMove=function(mv){var a=mv.san.replace(/[+#]/g,''),b=want.replace(/[+#]/g,'');
    if(a===b){fin(tries===0,'✓ '+t('lposOk','<b class="mono">'+esc(want)+'</b>'),true);return}
    tries++;B.chess.undo();B.marks={};missAgain(fen,want,mv.san,t('lposRetry'))};
  cur.show=function(){if(HOLD.tm){tries++;missAgain(fen,want,null);return}cur.first=false;B.rings={};fin(false,t('lposWas','<b class="mono">'+esc(want)+'</b>'))};cur.lpos=true;
}
/* Nov 24 ("if you write 'pyramid c3-d4-e3', let me touch it and see it on the board"): squares and moves inside texts are tappable —
   a square gets a ring, a move an arrow (if legal on the board) or a ring on its target square. Applied to ESCAPED plain text only. */
/* Nov 24 ("when I touch 'pyramid' I want to see how the board would be"): CONCEPT words show a position on the board where you can see
   the idea (a 'peek': the board switches, marked squares, '👀 Así se ve · toca para volver', tap to go back); square CHAINS (c3-d4-e3,
   h4–h5) light up together; single squares get a ring and moves an arrow. Applied to ESCAPED plain text only. */
var GLOSS=[
 {re:/pir[áa]mides?|pyramid/i,op:'london',g:'classic',r:'c3 d4 e3'},
 {re:/cadenas? de peones|pawn chains?/i,op:'caro',g:'adv',r:'d4 e5'},
 {re:/fianchetto/i,op:'london',g:'kid',r:'g6 g7'},
 {re:/enroque largo|long castling/i,op:'london',g:'kid',r:'c1 d1'},
 {re:/pe[oó]n aislado|isolated (?:d4 |queen.?s )?pawn/i,op:'caro',g:'panov',r:'d4 d5'},
 {re:/sacrificio griego|greek gift/i,op:'london',li:32,ply:20,r:'h7',a:'d3 h7'},
 {re:/columna c\b|c-file/i,op:'caro',g:'exch',r:'c8 c3'},
 {re:/columna h\b|h-file/i,op:'london',g:'kid',r:'h1 h7'},
 {re:/Ataque 150|150 Attack/i,op:'london',g:'kid',r:'h6 g7'}];
function glossPos(x){var o=REP[x.op];if(!o)return null;var li=x.li;if(li==null){var g=(OPLAN[x.op]||{groups:[]}).groups.filter(function(y){return y.k===x.g})[0];li=g&&g.g.filter(function(i){return o.lines[i]&&!o.lines[i].off})[0]}
  if(li==null||!o.lines[li])return null;var mv=o.lines[li].moves.slice(0,x.ply!=null?x.ply:o.lines[li].moves.length);return {fen:fenOf(mv),flip:o.side==='b'}}
function chessLinks(h){
  return String(h).replace(/((?:\b[KQRBN]?[a-h][1-8])(?:\s?[-–]\s?(?:[KQRBN]?[a-h][1-8]))+)|(O-O-O|O-O|\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8][+#]?|\b[a-h]x[a-h][1-8][+#]?|\b[a-h][1-8]\b[+#]?)/g,function(m,chain){return '<span class="cl" data-c="'+m+'">'+m+'</span>'})
    .replace(/(^|>)([^<]+)(?=<|$)/g,function(all,pre,txt){GLOSS.forEach(function(x,gi){txt=txt.replace(x.re,function(w){return '<span class="cl clg" data-g="'+gi+'">'+w+'</span>'})});return pre+txt})}
var CL_T=0,PEEK=null;
function peekOff(){if(!PEEK)return;var p=PEEK;PEEK=null;B.chess=new Chess(p.fen);B.flip=p.flip;B.marks=p.marks;B.arrows=p.arrows;B.rings=p.rings;B.badges=p.badges;B.locked=p.locked;B.onMove=p.onMove;
  if(p.hidden)$('boardwrap').hidden=true;var pb=$('peekBar');if(pb)pb.remove();drawBoard()}
function peek(gi){var x=GLOSS[gi],pos=x&&glossPos(x);if(!pos)return;if(PEEK)peekOff();
  PEEK={fen:B.chess.fen(),flip:B.flip,marks:B.marks,arrows:B.arrows,rings:B.rings,badges:B.badges,locked:B.locked,onMove:B.onMove,hidden:$('boardwrap').hidden};
  $('boardwrap').hidden=false;B.chess=new Chess(pos.fen);B.flip=pos.flip;B.marks={};B.badges={};B.rings={};(x.r||'').split(' ').filter(Boolean).forEach(function(q){B.rings[q]='g'});
  B.arrows=[];if(x.a){var a=x.a.split(' ');B.arrows=[{from:a[0],to:a[1],c:'#3B7550'}]}B.locked=true;B.onMove=null;drawBoard();
  var pb=document.createElement('button');pb.id='peekBar';pb.type='button';pb.className='peekbar';pb.textContent='👀 '+t('peekT');pb.onclick=function(ev){ev.stopPropagation();peekOff()};$('boardwrap').appendChild(pb);
  $('boardwrap').scrollIntoView({block:'nearest',behavior:'smooth'})}
function chessTap(txt){if(PEEK)peekOff();if(!B||!B.chess||$('boardwrap').hidden)return;var rings={},arrows=[],m=null,sqs=txt.match(/[a-h][1-8]/g)||[];
  if(sqs.length>1){sqs.forEach(function(q){rings[q]='g'})}   /* a chain: all its squares at once */
  else{try{var c=new Chess(B.chess.fen());m=c.move(txt,{sloppy:true});if(!m){var f=B.chess.fen().split(' ');f[1]=f[1]==='w'?'b':'w';f[3]='-';var c2=new Chess();if(c2.load(f.join(' ')))m=c2.move(txt,{sloppy:true})}}catch(e){}
    if(m){arrows=[{from:m.from,to:m.to,c:'#3B7550'}];rings[m.to]='g'}else if(sqs[0])rings[sqs[0]]='g'}
  B.rings=Object.assign({},B.rings||{},rings);if(arrows.length)B.arrows=(B.arrows||[]).concat(arrows);drawBoard();
  clearTimeout(CL_T);CL_T=setTimeout(function(){if(PEEK)return;B.rings={};B.arrows=(B.arrows||[]).filter(function(a){return a.c!=='#3B7550'});drawBoard()},4000)}
document.addEventListener('click',function(ev){var el=ev.target.closest&&ev.target.closest('.cl');if(!el)return;ev.stopPropagation();ev.preventDefault();if(el.hasAttribute('data-g'))peek(+el.getAttribute('data-g'));else chessTap(el.getAttribute('data-c'))},true);
function repFinish(){
  /* Nov 30 ("lines where I made mistakes let me go on to the next one — that's wrong"): a line counts as done only when played without
     mistakes; with mistakes the only button is "Otra vez", which replays it right away (no intro) */
  var R=cur.rep,st=repState(lineId(R.op,R.i));gradeObj(st,R.err===0);st.t=now();if(R.err===0){st.at=now();if(hoyOn())hoyMark(hoyKeyAt(X.i))}   /* the session's line counts only when played without mistakes */

  /* Dec 15 (his review: at move 10 he is already 35 s behind the opponent, inside his own book): book moves must be automatic. Median > 5 s
     per move = right but slow → the line counts as learned but comes back tomorrow (box ≤ 1) until it is played fast */
  var ts=(R.ts||[]).slice().sort(function(a,b){return a-b}),med=ts.length>=3?ts[Math.floor(ts.length/2)]:null,slow=med!=null&&med>5;
  if(!R.err&&slow){st.box=Math.min(st.box||1,1);st.due=Math.min(st.due||now(),now()+20*36e5)}
  if(R.timed){dclkStop();var lc=tclkSt('line'),ld=TCLK.line;if(R.tout)lc.sec=Math.min(ld[2],lc.sec+2);else if(!R.err)lc.sec=Math.max(ld[1],lc.sec-(med!=null&&med<=lc.sec/3?2:1));lc.n=(lc.n||0)+1}
  if(med!=null){st.sp=Math.round(med*10)/10;try{dlog('linespd',lineId(R.op,R.i),!slow,Math.round(med),0,'')}catch(e){}}
  var pin0=$('bPlanIn');if(pin0)pin0.remove();try{rowFix()}catch(e){}   /* the plan is in the bubble now; its button sat on top of Otra vez / Siguiente línea */
  $('line').innerHTML=moveLine(R.hist);
  $('fb').className='feedback '+(R.err?'bad':'good');$('fb').innerHTML=R.err?t('repAgain',R.err):t('repDoneClean')+(med!=null?' '+t(slow?'repSlow':'repFast',String(Math.round(med*10)/10).replace('.',LANG==='es'?',':'.')):'')+(!R.err&&!R.timed&&lineKnown(R.op,R.i)?' '+t('lineClkNext'):'');
  var pg=planOf(R.op,R.i);if(pg){guideNote('<b>'+t('opNow')+'</b> '+esc(tt(pg.goal))+(R.l.video?' '+vidBtn(R.l.video):''),'plan');if($('gPlan'))$('gPlan').onclick=function(){planGo(R.op,pg.k)}}
  cur.fen=B.chess.fen();cur.anPath=function(){return {start:INIT,moves:R.hist,base:R.hist.length}};itemDone(R.err===0);
  if(R.err){var cha=$('choices');cha.hidden=false;cha.classList.remove('grid');cha.innerHTML='<button class="btn primary pathnext" id="bLineAgain" type="button">↺ '+t('repAgainBtn')+'</button>';
    tapLock($('bLineAgain'));$('bNext').hidden=true;cur.noCont=true;$('anCont').hidden=true;
    $('bLineAgain').onclick=function(){X.items.splice(X.i+1,0,{t:'line',op:R.op,i:R.i,again:1,clk:R.timed?1:0});X.i++;renderItem()};return}
  var gcur=planOf(R.op,R.i),nx=X.src==='rep'&&X.i>=X.items.length-1?pathNext(R.op,R.i):null;if(nx!=null&&gcur&&planOf(R.op,nx)!==gcur){var gl=gcur.g.filter(function(j){var L=REP[R.op].lines[j];return L&&!L.off&&!pathDone(R.op,j)});nx=gl.length?gl[0]:nx}
  if(nx!=null){var g0=planOf(R.op,R.i),g1=planOf(R.op,nx),ch=$('choices');ch.hidden=false;ch.classList.remove('grid');
    ch.innerHTML='<button class="btn primary pathnext" id="bPathNext" type="button">'+t('pathNext')+'<small>'+esc(tt(REP[R.op].lines[nx].name))+(g1&&g1!==g0?' · '+t('pathNewPlan'):'')+'</small></button>';tapLock($('bPathNext'));$('bNext').hidden=true;cur.noCont=true;$('anCont').hidden=true;/* Nov 27 (his screenshot: two big purple buttons, Siguiente línea + Siguiente): only one next button, in Siguiente's place */
    $('bPathNext').onclick=function(){X.items.splice(X.i+1,0,{t:'line',op:R.op,i:nx});X.i++;renderItem()}}
}

function addNote(html,cls){if(cur&&cur.rep&&!cur.answered){guideNote(html,cls);return}var n=$('note');n.hidden=false;n.insertAdjacentHTML('beforeend','<p class="'+(cls||'')+'">'+html+'</p>');
  var ps=n.querySelectorAll('p');if(ps.length>3)ps[0].remove()}

/* key idea */
function loadIdea(idea){
  cur.idea=idea;var fen=idea.fen||fenOf(idea.moves.split(' '));cur.fen=fen;
  var mv=idea.moves?idea.moves.split(' '):[];
  var flip=idea.orient?idea.orient==='b':new Chess(fen).turn()==='b';
  setBoard(fen,flip,mv.length?mv[mv.length-1]:null,mv.length?fenOf(mv.slice(0,-1)):null);slideIn();setBar(null,false);
  /* Dec 17 (his screenshot of «Clavadas»: title + 3 points + the exercise in the fixed box above the board — the exercise line was cut
     off behind the board): a lesson's points come first on their own card (no board, ¡Listo!), then only the exercise sits above the board */
  var bl=tt(idea.body)||[];
  if(bl.length&&!cur.ideaGated){cur.ideaGated=1;readyGate(tt(idea.t),'<ul class="ideaB gl">'+bl.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>',null,function(){loadIdea(idea)});return}
  $('prompt').innerHTML='<div class="bigq">'+esc(tt(idea.q))+'</div>';
  setBtns({hint:idea.type==='move',show:true});
  if(idea.type==='move'){B.locked=false;B.onMove=onIdeaMove}
  else if(idea.type==='square'){B.locked=false;B.onTap=function(sq){B.marks={};B.marks[sq]=idea.answer.indexOf(sq)>=0?'ok':'bad';drawBoard();ideaResult(idea.answer.indexOf(sq)>=0)}}
  else{B.locked=true;var ch=$('choices');ch.hidden=false;ch.innerHTML=tt(idea.opts).map(function(o,i){return '<button class="btn opt" data-i="'+i+'">'+esc(o)+'</button>'}).join('');
    ch.querySelectorAll('button').forEach(function(b){b.onclick=function(){if(cur.answered)return;var i=+b.getAttribute('data-i');b.classList.add(i===idea.answer?'okb':'badb');
      if(i!==idea.answer)ch.querySelector('[data-i="'+idea.answer+'"]').classList.add('okb');ideaResult(i===idea.answer)}})}
  drawBoard();
}
function onIdeaMove(mv){
  var idea=cur.idea;B.locked=true;
  if(idea.answer.indexOf(mv.san)>=0){B.marks[mv.to]='ok';drawBoard();ideaResult(true,mv.san);return}
  if(!idea.tol&&idea.splan){var C1=cur,f1=B.chess.fen(),me1=new Chess(cur.fen).turn();$('fb').className='feedback';$('fb').textContent=t('sysChk');dclkPause();   /* v531: a move outside the answers is judged by what it does, like everywhere else */
    liveBA(cur.fen,f1).then(function(e){if(cur!==C1||cur.answered)return;$('fb').textContent='';var W=e&&e.a!=null&&e.b!=null?badWhy(cur.fen,mv.san,[mv.san].concat((e.pv||[]).slice(0,7)),e,me1,idea.line||idea.answer):null,good=!!W&&(W.soft||wp(e.b)-wp(e.a)<5);
      B.marks[mv.to]=good?'ok':'bad';drawBoard();if(good&&W.soft)cur.iSoft=W;ideaResult(good,mv.san)});return}
  if(!idea.tol){B.marks[mv.to]='bad';drawBoard();ideaResult(false,mv.san);return}
  $('fb').textContent=t('checking',mv.san);var after=B.chess.fen(),c=new Chess(cur.fen);c.move(idea.answer[0],{sloppy:true});
  analyse(after,700).then(function(a){return analyse(c.fen(),700).then(function(b){var ok=a&&b&&(wp(-b.s)-wp(-a.s))<idea.tol;B.marks[mv.to]=ok?'ok':'bad';drawBoard();ideaResult(ok,mv.san)})});
}
function ideaResult(ok,san){
  var idea=cur.idea,s=S.ideas[idea.id]||(S.ideas[idea.id]={box:0,due:0});gradeObj(s,ok&&cur.first);
  if(!ok&&idea.type==='move'&&canHold(san)){var mv0=idea.moves?idea.moves.split(' '):[],me0=new Chess(cur.fen).turn();holdItem({fen:cur.fen,prev:mv0.length?fenOf(mv0.slice(0,-1)):null,last:mv0.length?mv0[mv0.length-1]:null,me:me0,flip:B.flip,his:san||null,best:idea.answer[0],reveal:function(){ideaResult(false,san)}});return}
  HOLD.pc=null;var soft=cur.iSoft;cur.iSoft=null;
  $('fb').className='feedback '+(ok?'good':'bad');
  $('fb').innerHTML=ok?t('correct','<span class="mono">'+esc(san||idea.answer[0]||'')+'</span>').replace(': .',' ✓'):(idea.type==='move'?t('bestWas',esc(idea.answer[0])):'');
  if(ok&&san&&idea.splan&&idea.answer.indexOf(san)<0)$('fb').innerHTML=t('sPlanAlt','<span class="mono">'+esc(san)+'</span>','<span class="mono">'+esc(idea.answer[0])+'</span>');
  if(ok&&soft)$('fb').innerHTML=soft.head;   /* v531: playable, not the strongest (his Nf3 in the castling lesson: it guards d4 too) */
  if(idea.gnote)$('fb').insertAdjacentHTML('beforeend',' <span class="small">'+esc(idea.gnote)+'</span>');
  if(idea.type==='move'&&!ok){later(function(){B.chess=new Chess(cur.fen);B.marks={};var a=arrowFor(cur.fen,idea.answer[0],'#2C8A57');B.arrows=a?[a]:[];drawBoard()},900)}
  if(idea.type==='square'&&!ok){idea.answer.forEach(function(q){B.marks[q]='ok'});drawBoard()}
  showWhy([esc(tt(idea.why))]);
  if(idea.type==='move'){cur.goodLine=idea.line&&idea.line.length?idea.line.slice(0,6):[idea.answer[0]]}
  /* Dec 26 (his screenshot: "Kh3: ¡bien!" — "I didn't move the king": he had played Rxf4, the second of three good moves, and the app wrote and
     put on the board the FIRST one). When his good move is not the first of the list, the verdict, the board and the line are HIS; the
     other one is a chip next to it */
  var his=ok&&san&&idea.type==='move'&&cl0(san)!==cl0(idea.answer[0])?san:null,fen0=cur.fen;if(ok&&san){cur.okMove=san;cur.yourOk=!!his}
  if(idea.line){var g1=ok&&soft?soft.tx.replace(/<[^>]*>/g,'').trim():'';cur.g0=!g1?tt(idea.why):g1.length+tt(idea.why).length>150?g1:g1+' '+tt(idea.why);var c0=cur;if(!ok)later(function(){if(cur!==c0)return;var gd=$('guide');gd.innerHTML='<div class="gtxt me"><span class="gic">💡</span><span>'+chessLinks(esc(c0.g0))+'</span></div>';gd.hidden=false;try{fitGuide()}catch(e){}},950)}   /* Dec 15: the reason goes in the coach bubble on the first step (the written block is folded on phones) */
  if(idea.type!=='choice'){var im=idea.moves?idea.moves.split(' '):[],gl=idea.type==='move'&&idea.line&&idea.line.length&&idea.line[0]===idea.answer[0]&&!his?idea.line.slice(0,8):null;   /* Dec 21: a Planes position with a stored engine line — after the answer, ◀ ▶ step the BEST line (he could only see an arrow, then explored his own losing move and thought the whole position was lost) */
    cur.anPath=function(){if(gl)return {start:idea.fen||INIT,moves:im.concat(gl),base:im.length,i:im.length+(ok?1:0)};return {start:idea.fen||INIT,moves:im.concat(ok&&idea.type==='move'?[his||idea.answer[0]]:[]),base:im.length,i:im.length+(ok&&idea.type==='move'?1:0)}}}
  if(idea.type==='move')idea.answer.forEach(function(a){try{var cg=new Chess(fen0);if(cg.move(a,{sloppy:true}))AN.good[cg.fen()]=1}catch(e){}});   /* a right answer never gets the phone's '?!' badge */
  itemDone(ok);setBtns({next:true,good:!!his,yours:!!his});if(his)$('bYours').textContent=t('bYourLine',san);
  if(his){cur.yourLine=[his];var cH=new Chess(fen0),mH=cH.move(his,{sloppy:true}),cc=cur;if(mH)lv(cH.fen(),function(){return cur!==cc}).then(function(r){if(cur!==cc||!r||!r.pv||!r.pv.length)return;cur.yourLine=[his].concat(r.pv.slice(0,6));
    if(AN.on&&!AN.i_moved&&!EXP&&AN.moves.length===AN.base+1&&cl0(AN.moves[AN.base])===cl0(his)){AN.moves=AN.moves.slice(0,AN.base).concat(cur.yourLine);AN.known=AN.moves.length;anRender()}});if(AN.on)guideRender()}
}

/* ---------- Aprende planes (Dec 6, "my app is mostly habits — should we add learning, like if you see this pawn structure do this?";
   "it could be its own session, besides the openings and the weak spots: concepts, because I also fail in the middlegame and endgame").
   estructuras.js (window.SPLAN, tools/struct in the scratch) = lessons for the structures of HIS openings and his endgames: a few board
   steps (one sentence each, arrows/rings) and exercises taken from HIS games where the plan move was (one of) the engine's best. */
function sLesson(id){return (window.SPLAN||[]).filter(function(l){return l.id===id})[0]||null}
function sKey(id,k){return 's6:'+id+':'+k}   /* s6 (Dec 7, later): only CLEAR positions — waiting / breaking early costs >= 1.5 pawns or material */   /* Dec 7: s5 = the yes/not-yet positions incl. Lichess Elite games (s3, s4 lived a few hours); every lesson starts over (he asked) */
function sSeen(id){return (id==='tn'?'p6_':id==='castle'?'p8_':id==='chain'?'p6_':'p5_')+id}   /* Dec 12: 'Alfil o caballo' rebuilt — its new theory shows again */
/* Dec 10 (his screenshot of the pyramid lesson: "e4 was right because they lose castling and my knight gets good squares — but I found
   that out after moving; I could also take back with the queen and nothing happens; I could also want to castle first. That subtlety is
   what the explanations need. Everything must be well calculated, well explained, or well chosen"): every 'now' position was re-checked
   with Stockfish depth 20 (and the 'not yet' ones): half were tactics, free pieces or lost either way, so they are switched off (r.off),
   the Alfil bueno y malo lesson is dropped (taught in Cambios), and each kept position gets hand-written scenes (explic.js, tools/explic.py):
   the move, THEIR best answer and YOUR right recapture, the natural alternative (castle first, wait) and what goes wrong, his game move. */
(function(){var X=window.SDX;if(!X||!window.SPLAN)return;var k2=function(f){return String(f).split(' ').slice(0,2).join(' ')};
  window.SPLAN=window.SPLAN.filter(function(L){return X.dropL.indexOf(L.id)<0});
  window.SPLAN.forEach(function(L){(L.ex||[]).forEach(function(r){var k=k2(r[0]);if(X.drop.indexOf(k)>=0||X.dropIn.some(function(d){return d[0]===L.id&&d[1]===k}))r.off=1;if(X.sc[k])r.sc=X.sc[k];if(L.trade&&X.td){var d=X.td[k];if(d){r[9]=d[0];r[10]=d[1];r.sh=d[2]}else r.off=1}})})})();   /* Cambios (Dec 10): only rows with a hand reason stay */
function sLive(L){return L.ex.map(function(_,k){return k}).filter(function(k){return !L.ex[k].off})}
function sProg(L){var ok=0,ks=sLive(L);ks.forEach(function(k){var s=S.ideas[sKey(L.id,k)];if(s&&s.last===1)ok++});return {ok:ok,n:ks.length,goal:Math.min(4,ks.length)}}
function sCur(){var Ls=window.SPLAN||[];return Ls.filter(function(L){var p=sProg(L);return p.ok<p.goal})[0]||null}
/* the path ("it's okay if you check what I already did, I don't need to do it twice — repeat, but not redo"): the structure lessons,
   then the strategy lessons from his own games, then the endgame techniques; anything already done is skipped */
function sPath(){var o=(window.SPLAN||[]).map(function(L){return {k:'s',L:L,t:L.t,done:sProg(L).ok>=sProg(L).goal}});
  STRAT.filter(function(x){return plansOf(x.id).length}).forEach(function(x){o.push({k:'strat',x:x,t:x.t,done:planProg(x.id).pct>=.6})});
  (CURSO.tech||[]).forEach(function(x){var st=S.tech[x.id];o.push({k:'tech',x:x,t:x.t,done:!!(st&&st.box>=2)})});return o}
function sStep(){var P=sPath();return P.filter(function(p){return !p.done})[0]||P[0]||null}
/* review questions of lessons already seen: never-asked first, then the ones due (spaced like the key ideas) */
function sQuestion(not){var o=[];(window.SPLAN||[]).forEach(function(L){if(!S.seenLesson[sSeen(L.id)])return;(L.qz||[]).forEach(function(_,k){var st=S.quiz['sq:'+L.id+':'+k];if(!st||(st.due||0)<=now())o.push({t:'sq',id:L.id,k:k,n:st?1:0})})});
  if(not){o=o.filter(function(x){return !(x.id===not.id&&x.k===not.k)});var o2=o.filter(function(x){return x.id!==not.id});if(o2.length)o=o2}   /* the 2nd question from another lesson when there is one */
  o.sort(function(a,b){return a.n-b.n||Math.random()-.5});return o[0]||null}
function sPick(L,n){var sn=seenView(),done=function(k){var s=S.ideas[sKey(L.id,k)];return s&&s.box>=2};
  var ks=sLive(L),fresh=ks.filter(function(k){return !done(k)}).sort(function(a,b){return (sn[sKey(L.id,a)]||0)-(sn[sKey(L.id,b)]||0)}),
      old=ks.filter(done).sort(function(a,b){return (sn[sKey(L.id,a)]||0)-(sn[sKey(L.id,b)]||0)});
  /* yes / not-yet mixed, so the answer can't be guessed from the lesson (most London positions are 'not yet') */
  var all=fresh.concat(old),yes=all.filter(function(k){return L.ex[k][2]==='now'}),no=all.filter(function(k){return L.ex[k][2]!=='now'}),mix=[],f=Math.random()<.5;
  while(yes.length||no.length){var a=f?yes:no,b=f?no:yes;mix.push(a.length?a.shift():b.shift());f=!f}
  return mix.slice(0,n).map(function(k){return {t:'sex',id:L.id,k:k}})}
function sItems(L,theory){if(!L)return [];var it=(theory||!S.seenLesson[sSeen(L.id)]?[{t:'ptheory',id:L.id}]:[]).concat(sPick(L,4));
  /* one position from a lesson already learned, so it is not forgotten */
  var prev=(window.SPLAN||[]).filter(function(x){return x!==L&&S.seenLesson[sSeen(x.id)]});if(!theory&&prev.length)it=it.concat(sPick(prev[Math.floor(Math.random()*prev.length)],1));
  return it}
/* Dec 15 ("a plan in 4 parts takes 4 days on the same topic; could they be spaced, varied across days — and if I don't practise the first
   sections they get harder"): while structure/trade lessons remain, a session no longer drills ONE lesson. The FOCUS rotates by day among
   the open lessons (theory seen, not finished) plus the next new one (only while fewer than 3 are open): theory the first time + 2 of its
   positions; then 2 positions from 2 OTHER lessons already seen (review due first, else the one practised longest ago), and the review
   question. Interleaving: in a game nobody says which plan it is, so mixing teaches him to tell them apart; spacing keeps the first
   lessons alive. A lesson still counts as learned at 4 different positions right. */
/* Dec 15 (later, "only one position from another plan and one question — too little; at least 2 or 3, and more as I learn more plans"):
   focus = theory the first time + 3 positions; review = 2 + lessons finished positions from OTHER seen lessons (min 3, max 6; at most 2
   from one lesson, due reviews first, then the lessons practised longest ago); 2 review questions. With 2 lessons done: 3 + 4 + 2. */
function sMixed(){var Ls=window.SPLAN||[],seen=function(L){return !!S.seenLesson[sSeen(L.id)]},done=function(L){var p=sProg(L);return p.ok>=p.goal};
  var open=Ls.filter(function(L){return seen(L)&&!done(L)}),nx=Ls.filter(function(L){return !seen(L)})[0],cand=open.slice();
  if(nx&&open.length<3)cand.push(nx);if(!cand.length)return null;
  var day=Math.floor((now()-new Date().getTimezoneOffset()*6e4)/864e5),F=cand[day%cand.length];
  var it=(seen(F)?[]:[{t:'ptheory',id:F.id}]).concat(sPick(F,3));
  var lastT=function(L){var m=0;sLive(L).forEach(function(k){var st=S.ideas[sKey(L.id,k)];if(st)m=Math.max(m,(st.due||0))});return m},
      dueN=function(L){return sLive(L).filter(function(k){var st=S.ideas[sKey(L.id,k)];return st&&st.last!=null&&(st.due||0)<=now()}).length};
  var oth=Ls.filter(function(L){return L!==F&&seen(L)&&sLive(L).length}).sort(function(a,b){return (dueN(b)>0)-(dueN(a)>0)||lastT(a)-lastT(b)});
  var R=Math.max(3,Math.min(6,2+Ls.filter(done).length)),rv=[];
  for(var round=0;round<2&&rv.length<R;round++)oth.forEach(function(L){if(rv.length>=R)return;var got=sPick(L,round+1).filter(function(x){return !rv.some(function(y){return y.id===x.id&&y.k===x.k})});if(got.length)rv.push(got[0])});
  if(rv.length<R)rv=rv.concat(sPick(F,3+R-rv.length).slice(3));   /* few other lessons yet: more of the focus */
  it=it.concat(rv.sort(function(){return Math.random()-.5}));
  /* Dec 21: Adivina la jugada left Planes (0 of 5 games; same moment as Tu sistema) */
  var q1=sQuestion();if(q1){it.push(q1);var q2=sQuestion(q1);if(q2)it.push(q2)}
  return {items:it}}
/* Dec 18 ("guess the master's move", phase 4 of the Al Paso video; Charness 2005: serious solo study of strong games is what separates
   masters): maestros.js = master games (Lichess masters database, OTB 2200+) in HIS openings, from where his book ends; he guesses 10
   moves of the master's side. Accepted = the master's move or any move within 0.4 of the best (depth 14). One per Planes session. */
function guessKey(op,k){var r=((window.MASTERS||{})[op]||[])[k];return r?'gs:'+op+':'+r.w+'|'+r.b+'|'+r.y:'gs:'+op+':'+k}
function guessItem(){var M=window.MASTERS;if(!M)return null;var ops=['london','caro','slav'].filter(function(o){return (M[o]||[]).length});if(!ops.length)return null;
  var day=Math.floor((now()-new Date().getTimezoneOffset()*6e4)/864e5),sn=seenView();
  for(var j=0;j<ops.length;j++){var op=ops[(day+j)%ops.length],A=M[op],fr=[];
    for(var k=0;k<A.length;k++)if(!sn[guessKey(op,k)])fr.push(k);
    if(fr.length)return {t:'guess',op:op,k:fr[0]}}
  var op2=ops[day%ops.length];return {t:'guess',op:op2,k:day%M[op2].length}}
function loadGuess(op,k){var r=((window.MASTERS||{})[op]||[])[k];if(!r){skip();return}var key=guessKey(op,k);seenPuz(key);
  var c=new Chess();r.pre.forEach(function(x){c.move(x,{sloppy:true})});var me=r.side,flip=me==='b',i=0,ex=0,gd=0,res=[];
  var hist=c.history(),prevFen=null;if(hist.length){var c0=new Chess();hist.slice(0,-1).forEach(function(x){c0.move(x)});prevFen=c0.fen()}
  var who=function(){return me==='w'?r.w:r.b},nm=function(x){return esc(String(x||'').split(',')[0])};
  var head='<div class="op">'+kindPill('idea',esc(t('gsT')))+'</div>';
  var lastV='';
  var ask=function(){var fb=$('fb');lastV=fb.innerHTML;fb.className='feedback';fb.textContent='';   /* the last verdict moves above the next question */
    $('prompt').innerHTML=head+(lastV?'<div class="gsv">'+lastV+'</div>':'')+'<div class="bigq">'+t('gsQ',i+1,r.st.length)+'</div><div class="small">'+nm(r.w)+' – '+nm(r.b)+(r.y?' · '+r.y:'')+'</div>';B.locked=false};
  var dots=function(){return '<div class="sfdots">'+res.map(function(x,j){return '<span class="'+(x===2?'ok':x===1?'ok gh':'no')+'">'+(j+1)+'</span>'}).join('')+'</div>'};
  var end=function(){B.locked=true;B.onMove=null;var ok=ex+gd>=Math.ceil(r.st.length/2);var st=S.ideas[key]||(S.ideas[key]={box:0,due:0});gradeObj(st,ok);
    $('prompt').innerHTML=head+'<div class="bigq">'+t('gsEnd',ex,gd,r.st.length)+'</div>';$('fb').className='feedback '+(ok?'good':'bad');
    $('fb').innerHTML='<b>'+t('gsEnd',ex,gd,r.st.length)+'</b>'+dots()+'<span class="small">'+t('gsWho',nm(who()),(me==='w'?r.wr:r.br)||'',r.y||'')+'</span>';itemDone(ok)};
  var step=function(myMv){var S0=r.st[i],ms=S0[0],fen0=c.fen(),mine=myMv?myMv.san:null,a=sdSan(mine),q=mine?(sdSan(ms)===a?2:S0[1].map(sdSan).indexOf(a)>=0?1:0):0;
    res.push(q);if(q===2)ex++;else if(q===1)gd++;if(!myMv||q<2)cur.first=false;
    $('fb').className='feedback '+(q?'good':'bad');
    $('fb').innerHTML=q===2?'✓ '+t('gsSame','<b class="mono">'+esc(ms)+'</b>'):q===1?'✓ '+t('gsGood','<b class="mono">'+esc(mine)+'</b>','<b class="mono">'+esc(ms)+'</b>'):(mine?'✗ ':'')+t('gsWas','<b class="mono">'+esc(ms)+'</b>');
    var mm=c.move(ms,{sloppy:true});var fen1=c.fen();i++;
    var reply=function(){var rs=r.seg[2*i-1];if(i>=r.st.length||!rs){end();return}var f1=c.fen(),m2=c.move(rs,{sloppy:true});if(!m2){end();return}
      setTimeout(function(){oppMoveIn(f1,m2.san,c.fen(),flip,function(){ask()})},700)};
    /* Dec 18 ("it shows what the master played but not why — why the trades, why not castle yet"): each master move carries its reason
       (tools/maestros_why.py: what it stops / threatens, the plan, how much worse the next best is), shown under the board; after a miss
       the board waits on it until he taps Seguir */
    var wy=S0[3]?tt(S0[3]):'',g=$('guide');
    var showWhy=function(btn){if(!g)return;if(!wy&&!btn){g.hidden=true;return}g.innerHTML='<div class="gtxt"><div class="lsbody">'+(wy?'<b>'+t('gsWhy','<span class="mono">'+esc(ms)+'</span>')+'</b> '+chessLinks(esc(wy)):'')+'</div></div>'+(btn?'<div class="gtxt sdbtns"><button class="btn primary" id="gsGo" type="button">'+t('gsGo')+'</button></div>':'');g.hidden=false;try{fitGuide()}catch(e){}};
    if(q===2){setBoard(fen1,flip,ms,fen0);showWhy(false);reply()}
    else{if(mine)setBoard(fen0,flip);B.locked=true;oppMoveIn(fen0,mm.san,fen1,flip,function(){var ar=arrowFor(fen0,ms,'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();
      setBtns({});showWhy(true);var go=$('gsGo');if(go)go.onclick=function(){go.disabled=true;B.arrows=[];drawBoard();showWhy(false);setBtns({show:true});reply()}})}};
  setBoard(c.fen(),flip,hist[hist.length-1],prevFen);setBar(null,false);
  $('fb').className='feedback';$('fb').textContent='';ask();setBtns({show:true});
  B.onMove=function(mv){B.locked=true;step(mv)};
  cur.guess=true;cur.show=function(){if(B.locked)return;B.locked=true;step(null)};
}
function startPlans(){var p=sStep();if(!p)return;var mx=p.k==='s'?sMixed():null;if(mx){startSession(mx.items,'plans');X.back='home';return}var it=p.k==='s'?sItems(p.L):p.k==='strat'?stratItems(p.x.id,5):[{t:'play',id:p.x.id}];
  var q=sQuestion();if(q&&p.k!=='s')it=it.concat(sPick((window.SPLAN||[]).filter(function(L){return S.seenLesson[sSeen(L.id)]})[0]||SPLAN[0],1));if(q)it.push(q);
  startSession(it,'plans');X.back='home'}
/* Dec 18 (his "build my chess from the roots: a base of patterns in my head", after the Al Paso video: one theme a day, solve without
   looking, misses back a week later): Patrones = the course's puzzle lessons as one path, ~15 puzzles of ONE theme per session.
   A lesson is closed with 75 % of its puzzles right the last time; a puzzle he missed comes back after 7 days, at the end (mixed). */
var PAT_N=10,PAT_GOAL=10;
/* Dec 18, later (his point: "mate in 1 can happen in many ways — a pattern is the SAME setup repeating, in another order, on another side
   of the board"; "once I've trained every pattern of a category, some days give me the category mixed"): patrones.js (window.PATT,
   tools/patrones.py over the Lichess puzzle database, CC0) = concrete patterns (named mates, Greek gift, royal fork…), each a lesson
   `pt_<id>` whose first puzzle is the theory example. A pattern is closed after PAT_GOAL different puzzles right at the first try; closed
   ones come back as spaced reviews; when every pattern of a category is closed, every 3rd session is that category mixed (no label). */
function patById(id){var P=window.PATT;if(!P)return null;return P.pats.filter(function(x){return x.id===id})[0]||null}
function patCat(id){var P=window.PATT;if(!P)return null;return P.cats.filter(function(c){return c.id===id})[0]||null}
function patPool(l){return l.p.slice(1)}   /* p[0] is the example the theory plays by itself */
function patProg(l){var ok=patPool(l).filter(function(p){var s=S.puz[p.id];return s&&s.first1}).length;return {ok:ok,n:patPool(l).length,goal:Math.min(PAT_GOAL,patPool(l).length)}}
function patDone(l){var g=patProg(l);return g.ok>=g.goal}
function patList(){return (window.PATT&&PATT.pats)||[]}
function patCur(){return patList().filter(function(l){return !patDone(l)})[0]||null}
function patMixCat(){var P=window.PATT;if(!P)return null;var done=P.cats.filter(function(c){return c.pats.every(function(id){var l=patById(id);return !l||patDone(l)})});
  if(!done.length)return null;var n=Object.keys(S.patdays||{}).length;if(patCur()&&n%3!==2)return null;return done[n%done.length]}
/* Dec 18 ("I must recognise it today, in a week, in a month, in a year: it can't be forgotten"): every closed pattern has its own spaced
   review (S.patsr, synced): it comes back after 1, 3, 7, 14, 30, 60, 120, 240 days with 2 positions of it he has NOT seen before (never the
   same puzzle twice, so it is recognition, not memory); both right at the first try = next interval, a miss = back to 1 day. */
var PAT_IV=[1,3,7,14,30,60,120,240];
function patGrade(id,ok){S.patsr=S.patsr||{};var s=S.patsr[id]||(S.patsr[id]={box:0,due:0,reps:0,lapses:0});s.reps=(s.reps||0)+1;
  if(ok)s.box=Math.min(PAT_IV.length-1,(s.box||0)+1);else{s.box=0;s.lapses=(s.lapses||0)+1}s.last=ok?1:0;s.due=now()+PAT_IV[s.box]*864e5-36e5;save()}
function patFresh(l,n,used){var sn=seenView(),old=now()-60*864e5,A=patPool(l).filter(function(p){return !used[p.id]});
  var fr=A.filter(function(p){return !S.puz[p.id]&&!sn[p.id]}),ol=A.filter(function(p){return fr.indexOf(p)<0&&(sn[p.id]||0)<old}).sort(function(a,b){return (sn[a.id]||0)-(sn[b.id]||0)});
  return fr.concat(ol).slice(0,n)}   /* the bank is ordered easy → hard: reviews climb slowly */
function patDue(){S.patsr=S.patsr||{};return patList().filter(function(l){var r=S.patsr[l.id];return patDone(l)&&r&&(r.due||0)<=now()}).sort(function(a,b){return S.patsr[a.id].due-S.patsr[b.id].due})}
function patItems(){var o=[],sn=seenView(),used={},mix=patMixCat(),rv=[];
  patDue().slice(0,3).forEach(function(l){patFresh(l,2,used).forEach(function(p,_,A){used[p.id]=1;rv.push({t:'puz',l:l.id,id:p.id,rv:1,rvp:l.id,rvn:A.length})})});
  rv.sort(function(){return Math.random()-.5});
  if(mix){var pool=[];mix.pats.forEach(function(id){var l=patById(id);if(l)patFresh(l,4,used).forEach(function(p){used[p.id]=1;pool.push({t:'puz',l:l.id,id:p.id,mix:mix.id,rvp:l.id,rvn:1})})});
    pool.sort(function(){return Math.random()-.5});if(pool.length>=6)return pool.slice(0,PAT_N+3).concat(rv.map(function(x){x.mix=mix.id;return x}))}
  var L=patCur();if(L){if(!S.seenLesson['xp_'+L.id])o.push({t:'theory',l:L.id});
    var fr=patPool(L).filter(function(p){var s=S.puz[p.id];return !s&&!used[p.id]});
    var miss=patPool(L).filter(function(p){var s=S.puz[p.id];return s&&!s.first1&&(sn[p.id]||0)<now()-864e5});   /* missed ones of this pattern: next day */
    fr.concat(miss).slice(0,PAT_N).forEach(function(p){o.push({t:'puz',l:L.id,id:p.id})})}
  return o.concat(rv)}
/* called after every puzzle: review grading, and the first review is set the day a pattern is closed */
function patAfter(ok){var it=cur.it;if(!it||!/^pt_/.test(it.l||''))return;S.patsr=S.patsr||{};
  if(it.rvp){X.prv=X.prv||{};var a=X.prv[it.rvp]=X.prv[it.rvp]||[];if(a.done)return;a.push(ok?1:0);if(a.length>=(it.rvn||1)){a.done=1;patGrade(it.rvp,a.every(Boolean))}return}
  var l=patById(it.l);if(l&&patDone(l)&&!S.patsr[l.id]){S.patsr[l.id]={box:0,due:now()+864e5-36e5,reps:0,lapses:0};save()}}
function renderPat(){var b=$('bPat');if(!b)return;b.onclick=function(){var it=patItems();if(!it.length){startSession([{t:'drill',f:'best',n:10}],'home');return}startSession(it,'pat');X.back='home'}}
function renderBest(){var bb=$('bBot');if(bb){bb.onclick=function(){startSession([{t:'bot'}],'home')};var bn=$('tBotN');if(bn)bn.textContent=t('botHn',botLvlOf(botCfg()))}var b=$('bBest');if(!b)return;var st=bestSt();$('bestSub').textContent=t('bestSub',st.lvl,BEST_SEC[st.lvl]);b.onclick=function(){startSession([{t:'drill',f:'best',n:10}],'home')}}
function renderPlans(){var b=$('bPlans');if(!b)return;var P=sPath(),p=P.filter(function(x){return !x.done})[0]||P[0];if(!p){b.hidden=true;return}
  var pn=pstreakN(),pg=p.k==='s'?sProg(p.L):null;
  $('plansSub').textContent=(pn?'🔥 '+t(pn===1?'streak1':'streak',pn)+' · ':'')+t('sSub',tt(p.t),P.indexOf(p)+1,P.length)+(pg?' · '+Math.min(pg.ok,pg.goal)+'/'+pg.goal:'');b.onclick=startPlans}
function loadSQ(id,k){var L=sLesson(id),q=L&&L.qz&&L.qz[k];if(!q){skip();return}
  seenPuz('sq:'+id+':'+k);loadQuiz({id:'sq:'+id+':'+k,sp:1,q:q[0],o:{es:q[1].map(function(x){return x.es}),en:q[1].map(function(x){return x.en})},a:q[2],w:q[3]})}
function loadPTheory(id){var L=sLesson(id);if(!L){skip();return}S.seenLesson[sSeen(id)]=1;
  cur.splan={L:L,i:0};setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',esc(t('sBtn')))+'</div><div class="bigq">'+esc(tt(L.t))+'</div>';
  $('trBody').classList.add('answered');$('fb').className='feedback';$('fb').innerHTML='<b class="slotT">'+esc(tt(L.t))+'</b>';setBtns({next:true});splanDraw()}
/* Dec 25: a step whose sentence names moves PLAYS them on the board (jugado.js, STEPL): the position first, a moment later the moves slide one
   by one while the sentence stays. ▶ / Siguiente skip ahead at any time; ◀ and back plays it again. '!' = what goes wrong (red last move) */
function thLine(P,fen,flip,x,go){var C=cur,tk=P.tk=(P.tk||0)+1;if(!x)return;var bad=x[0]==='!',y=bad?x.slice(1):x,q=y.split('|'),f=q.length>1?q[0]:fen,ms=q.pop().split(' '),k=0,c=new Chess(f);
  if(!c.move(ms[0],{sloppy:true})){var w=f.split(' ');w[1]=w[1]==='w'?'b':'w';w[3]='-';f=w.join(' ')}
  c=new Chess(f);var live=function(){return cur===C&&P.tk===tk&&!EXP};
  if(q.length){setBoard(f,flip);B.locked=true}
  var step=function(){if(!live()||k>=ms.length)return;var pf=c.fen(),m=c.move(ms[k],{sloppy:true});if(!m)return;B.rings={};B.arrows=[];B.marks={};tone(bad?true:'line');drawBoard();
    animSq(m.from,m.to,0,function(){if(!live())return;k++;B.tk=bad?true:'line';setBoard(c.fen(),flip,m.san,pf);B.tk=null;B.locked=true;snd(sndFor(m));later(step,650)})};
  later(step,k||go?500:1300)}
function thWire(P,n,draw){$('s-train').classList.add('thpg');cur.thNext=function(){if(P.i<n-1){P.i++;draw();return true}P.tk=(P.tk||0)+1;return false}}   /* «Siguiente» walks the explanation first; it leaves only from the last step */
function splanDraw(){var P=cur.splan,L=P.L,st=L.steps[P.i],es=LANG==='es';thWire(P,L.steps.length,splanDraw);setBoard(st[4]||L.fen,st[5]!=null?!!st[5]:!!L.flip,st[4]?null:(L.last||null),st[4]?null:(L.prev||null));B.locked=true;tone(!!st[6]);   /* st[5] = this step's side at the bottom, st[6] = green board (what goes wrong) */
  B.arrows=(st[2]?st[2].split(','):[]).map(function(a){var x=a.trim().split(' ');return {from:x[0],to:x[1],c:x[2]==='r'?'#B4202F':'#2C8A57'}});
  B.rings={};(st[3]?st[3].split(','):[]).forEach(function(r){var x=r.trim().split(' ');if(x[0])B.rings[x[0]]=x[1]==='r'?'r':'g'});drawBoard();
  var el=$('guide'),last=P.i>=L.steps.length-1;
  el.innerHTML='<div class="gtxt gth"><div class="lsbody">'+chessLinks(esc(es?st[0]:st[1]))+'</div></div>'+
    '<div class="gnav"><button class="btn" id="gPrev" type="button"'+(P.i===0?' disabled':'')+'>◀</button><button class="btn" id="gNext" type="button"'+(last?' disabled':'')+'>▶</button></div>';
  el.hidden=false;$('gPrev').onclick=function(){if(P.i>0){P.i--;splanDraw()}};$('gNext').onclick=function(){if(P.i<L.steps.length-1){P.i++;splanDraw()}};
  try{fitGuide()}catch(e){}
  var sl=window.STEPL&&STEPL[P.key||L.id];thLine(P,st[4]||L.fen,st[5]!=null?!!st[5]:!!L.flip,sl&&sl[P.i])}
function loadSEx(id,k){var L=sLesson(id),r=L&&L.ex[k];if(!r||r.off){skip();return}seenPuz(sKey(id,k));
  if(L.trade){loadTDec(id,k,L,r);return}
  if(typeof r[2]==='string'&&/^(now|not)$/.test(r[2])){loadSDec(id,k,L,r);return}
  var gn='',w=tt(L.rule);   /* v535: the title speaks only of the move he played here */
  /* Dec 15 (Frena su peón pasado): lessons with exact:1 have one good move per position, a hand reason (r[3]) and the engine line (r[4]) */
  var ex=!!L.exact,rw=ex&&r[3]&&r[3].es?r[3]:{es:w,en:w};
  loadIdea({id:sKey(id,k),type:'move',fen:r[0],answer:r[1],tol:ex?0:6,splan:1,gnote:gn,t:L.t,body:{es:[],en:[]},q:L.q||{es:t('sQ'),en:t('sQ')},why:rw,line:ex&&r[4]?r[4]:null})}
/* Dec 7 ("the first lesson just asks for e4 in different positions… what's the point? I don't see the plan, I don't see what I can learn"):
   every lesson position is now a DECISION from his games (tools/struct_deep.py, depth 18): r = [fen, prevFen, kind, answers[], his move,
   plan move, best line, plan line, eval best, eval plan, material after the plan line, date]. kind 'now' = the plan move is right and
   clearly better than anything else; 'not' = the plan move is a mistake here (≥ 1 pawn worse) — do the preparing move; 'after' = the
   plan move was just played: the follow-up. The prompt never says which (the 3 steps are shown), and the review shows both lines. */
function sdSan(x){return String(x||'').replace(/[+#]/g,'')}
/* Dec 7, later ("it forces me to break; sometimes I'd rather prepare first — positions where the break is good, positions where it is
   not yet, the yes and the why not"): the question is the decision itself, two buttons: "e4 ya" / "Todavía no: preparo". Only positions
   where the difference is clear are kept (tools/struct_wait.py + struct_wait_apply.py: the break vs the best preparing move, depth 18);
   r[13] = {g: gap in cp, w:{es,en} what happens with the other option, p: the preparing move, pl: its line}. After "todavía no" (right),
   he plays the preparing move on the board (not graded: "the one that helps most"). The card then explains both sides. */
function sdPlan(r){return r[2]==='now'?r[3][0]:r[5]}
/* the lesson position's right answers (depth 18) — never labelled '?! Imprecisión' by the phone's 1.5 s look in free analysis */
function sdGood(fen,san){var D=cur&&cur.sd;if(!D||!D.r||fen.split(' ').slice(0,4).join(' ')!==D.r[0].split(' ').slice(0,4).join(' '))return false;return (D.r[2]==='now'?D.r[3]:D.r[3]).map(sdSan).indexOf(sdSan(san))>=0}
/* Dec 18 ("in a trade question I have no time to count whether I'm 2 points ahead — in a game I'd know"): plans positions show the
   material balance next to the clock before he answers (like the captured-pieces count of a game app), so the clock measures the decision */
/* Dec 29, v517 ("it matters to know which pieces were traded, the count, like in a Chess.com game, who has more points"): one row under the board,
   as in his bot games: Tú + the pieces he took (+N if he is ahead) · Rival + the pieces they took. MATC = it is on: it follows the board
   (drawBoard), so in the played games it changes with every capture. Not in Cuenta el cambio: there he trains holding the count himself */
var MATC=null;
function matChip(fen,me0){var el=$('matchip');MATC=null;if(!el)return;if(!fen){el.hidden=true;return}var c=new Chess(fen);MATC={me:me0||c.turn(),k:''};matUpd(c)}
function matUpd(c){var el=$('matchip'),k;if(!el||!MATC||!c||(k=c.fen().split(' ')[0])===MATC.k)return;MATC.k=k;var me=MATC.me,op=me==='w'?'b':'w',G={c:c,me:me},d=botDiff(G),a=botCaps(G,op),b=botCaps(G,me),sm=Math.max(a.length,b.length)>10?' sm':'';
  el.className=(d>0?'up':d<0?'down':'')+sm;el.innerHTML=a.length||b.length?'<span class="mcs"><i>'+t('botYou')+'</i>'+capsHtml(a,op,d)+'</span><span class="mcs"><i>'+t('matRiv')+'</i>'+capsHtml(b,me,-d)+'</span>':t('matEq');el.hidden=false}
function loadSDec(id,k,L,r){matChip(r[0]);var key=sKey(id,k),fen=r[0],me=new Chess(fen).turn(),flip=me==='b';cur.sd={L:L,r:r,key:key,me:me,flip:flip};cur.fen=fen;
  setBar(null,false);setBtns({});var pm=sdPlan(r),ch=$('choices');ch.hidden=true;ch.innerHTML='';
  $('prompt').innerHTML='<div class="bigq">'+t('sdAsk','<span class="mono">'+esc(pm)+'</span>')+'</div>'+(L.dsteps?'<div class="sdsteps">'+esc(tt(L.dsteps))+'</div>':'');
  var san=r[1]?lastSanTo(r[1],fen):null;
  oppMoveIn(r[1]&&san?r[1]:null,san,fen,flip,function(){if(!cur.sd||cur.sd.key!==key||cur.answered)return;B.locked=true;
    var pa=arrowFor(fen,pm,'#2B6CA3');if(pa)hintFlash([pa.from,pa.to],1100);   /* Dec 8: the plan move's piece and square glow ~1 s */
    ch.hidden=false;ch.classList.add('grid');
    ch.innerHTML='<button class="btn" id="sdY" type="button">'+t('sdYes',esc(pm))+'</button><button class="btn" id="sdN" type="button">'+t('sdNo')+'</button>';
    $('sdY').onclick=function(){sdPick('now')};$('sdN').onclick=function(){sdPick('not')}})}
function sdPick(c){var D=cur.sd;if(!D||cur.answered||D.picked)return;D.picked=c;var r=D.r,ok=c===r[2],ch=$('choices');thinkDone(ok);ch.hidden=true;ch.innerHTML='';
  if(c==='not'&&ok){   /* right: now show what to prepare with, on the board */
    $('fb').className='feedback good';$('fb').innerHTML='<b>'+t('sdOkNot2','<span class="mono">'+esc(r[5])+'</span>')+'</b><br>'+t('sdPrep');
    B.locked=false;B.onMove=function(mv){B.locked=true;B.onMove=null;var good=r[3].map(sdSan).indexOf(sdSan(mv.san))>=0||sdSan(mv.san)===sdSan(r[3][0]);
      if(sdSan(mv.san)===sdSan(r[5]))good=false;ch.hidden=true;ch.innerHTML='';D.prep=mv.san;D.prepOk=good;var f1=B.chess.fen();if(good){sdResult(true);return}
      if(sdSan(mv.san)===sdSan(r[5])){sdPrepMiss(D,mv.san,pvOf(r[7]).slice(1),null);return}
      $('fb').className='feedback';$('fb').textContent=t('sysChk');
      liveBA(r[0],f1).then(function(e){if(cur.sd!==D||cur.answered)return;var L1=[mv.san].concat((e&&e.pv||[]).slice(0,7)),W=e&&e.a!=null&&e.b!=null?badWhy(r[0],mv.san,L1,e,D.me,[r[3][0]]):null;
        if(!W||W.soft||wp(e.b)-wp(e.a)<6){D.prepOk=true;D.prepL=L1;D.prepW=W&&W.soft?W.tx:null;sdResult(true)}else sdPrepMiss(D,mv.san,L1.slice(1),e)})};
    /* Dec 16 (his screenshot: "it got stuck" — the board waited for the preparing move with nothing else on screen): a button too */
    ch.hidden=false;ch.classList.remove('grid');ch.innerHTML='<button class="btn" id="sdShowPrep" type="button">'+t('sdShowPrep')+'</button>';tapLock($('sdShowPrep'),300);
    $('sdShowPrep').onclick=function(){if(cur.answered)return;B.locked=true;B.onMove=null;ch.hidden=true;ch.innerHTML='';sdResult(true)};return}
  sdResult(ok)}
function pvOf(x){return (Array.isArray(x)?x:String(x||'').replace(/\d+\.(\.\.)?\s*/g,'').split(/\s+/)).filter(Boolean)}
/* v531 ("I say prepare, I do the move, but it disappears, it says it's correct and that the other one was wrong. It's weird"): a preparing move that
   loses something is held like any other miss (he tries another one); a good one stays on the board and opens the explanation */
function sdPrepMiss(D,san,line,e){var r=D.r;holdMiss({fen:r[0],prev:r[1],last:r[1]?lastSanTo(r[1],r[0]):null,me:D.me,flip:D.flip,his:san,line:line,ea:e?e.a:r[9],eb:e?e.b:r[8],best:r[3][0],head:'✗ '+t('hdPrep','<b class="mono">'+esc(san)+'</b>'),
  again:function(){cur.answered=false;$('trBody').classList.remove('answered');setBoard(r[0],D.flip,r[1]?lastSanTo(r[1],r[0]):null,r[1]);D.picked=null;sdPick('not')},reveal:function(){D.prep=null;sdResult(true)}})}
function sdWhy(D){var r=D.r,L=D.L,pm='<span class="mono">'+esc(r[5]||'')+'</span>',br=function(h){return h.replace(/\. (?=[A-ZÁÉÍÓÚ¿])/g,'.<br>').replace(/: (?=(Si|If) )/g,':<br>')};
  var w=r[13]&&r[13].w?'<div class="sdwait">'+chessLinks(esc(tt(r[13].w)))+'</div>':'';
  if(r[12])return br(chessLinks(esc(tt(r[12]))))+w;   /* Dec 7: each position's own explanation (tools/struct_explain.py), checked with Stockfish */
  if(r[2]==='now')return tt(L.whyNow)+w;
  if(r[10]!=null&&r[10]<=-1)return t('sdNotLose',pm,matTxt(r[10]))+w;
  if(/^O-O/.test(r[3][0]||''))return t('sdNotCastle',pm)+w;
  return t('sdNotEval',pm,evalTxt(r[8]),evalTxt(r[9]))+w}
function sdResult(ok){var D=cur.sd,r=D.r,s=S.ideas[D.key]||(S.ideas[D.key]={box:0,due:0});gradeObj(s,ok&&cur.first);
  var pm='<span class="mono">'+esc(sdPlan(r))+'</span>',head;
  if(r[2]==='now')head=ok?t('sdOkNow',pm):t('sdBadNow',pm);
  else if(!ok)head=t('sdBadPlan2',pm);
  else head=D.prep&&D.prepOk?'✓ '+t(D.prepW?'sdPrepSoft':'sdPrepOk2','<span class="mono">'+esc(D.prep)+'</span>'):t('sdOkNot2',pm);
  $('prompt').innerHTML='<div class="bigq">'+t('sdAsk',pm)+'</div>';
  $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML='<b>'+head+'</b>';
  /* the board goes back to the exercise position: green = the right move, red = the break when it was too early */
  HOLD.pc=null;if(r[2]==='not'&&ok&&D.prep&&D.prepOk){later(function(){if(cur.sd===D)sdPrepShow(D)},300);cur.anPath=null;itemDone(ok);return}
  later(function(){if(cur.sd!==D)return;B.chess=new Chess(r[0]);B.marks={};var A=[],g=arrowFor(r[0],r[3][0],'#2C8A57');if(g)A.push(g);
    if(r[2]==='not'&&r[5]){var x=arrowFor(r[0],r[5],'#B4202F');if(x)A.push(x)}B.arrows=A;drawBoard();sdLines()},ok?300:700);
  cur.anPath=null;itemDone(ok)}
/* the two lines, stepped by hand in the bubble: the break, and the other option (preparing first / the preparing move) */
/* Dec 7 (later, his screenshot of the first London position: "what if they take? it looks the same, castling seems better, I don't see
   why it is good… so many letters and notation, I don't understand it, and less if I don't see the board"): the text card over the board
   is gone. The why is now 2-3 scenes ON THE BOARD, one short sentence each, stepped with ◀ ▶: the right move (arrow); for 'now' —
   what happens if you wait: their reply drawn as a red arrow (e.g. O-O? …Bd3: the bishop jumps into d3 and e4 no longer works); for
   'not' — what the break allows (their reply in red) and the preparing move in green. No evaluations, no long lines. */
/* hand-written scenes (explic.js): [moves from the exercise position, marks 'SAN:c' / 'e4f6:c' / '@e6:c', es, en] */
var SDC={g:'#2C8A57',r:'#B4202F',b:'#2B6CA3'};
function sdHand(r){return r.sc.map(function(s){var c=new Chess(r[0]),last=null;String(s[0]||'').split(' ').filter(Boolean).forEach(function(m){var mv=c.move(m,{sloppy:true});if(mv)last=mv});
  var fen=c.fen(),ar=[],rings={};String(s[1]||'').split(' ').filter(Boolean).forEach(function(mk){var i=mk.lastIndexOf(':'),x=mk.slice(0,i),col=mk.slice(i+1);
    if(x[0]==='@')rings[x.slice(1)]=col==='g'?'g':'r';else if(/^[a-h][1-8][a-h][1-8]$/.test(x))ar.push({sq:[x.slice(0,2),x.slice(2)],c:SDC[col]});else ar.push([fen,x,SDC[col]])});
  var tx=esc(LANG==='en'?s[3]:s[2]).replace(/(…?(?:O-O(?:-O)?|[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?)(?=[\s.,:;)]|$)/g,'<span class="mono">$1</span>');
  return {fen:fen,last:last,ar:ar,rings:rings,tx:tx,mv:String(s[0]||'').split(' ').filter(Boolean)}})}
function sdScenes(D){if(D.r.sc)return sdHand(D.r);var r=D.r,w=r[13]||{},pm=sdPlan(r),S0=r[0],o=[],m=function(x){return '<span class="mono">'+esc(x)+'</span>'},
    pv=function(x){return String(x||'').replace(/\d+\.(\.\.)?\s*/g,'').split(/\s+/).filter(Boolean)},
    aft=function(f,san){var c=new Chess(f),mv=c.move(san,{sloppy:true});return mv?{fen:c.fen(),mv:mv}:null},ww=String((w.w&&(w.w.es||w.w))||'');
  if(r[2]==='now'){o.push({fen:S0,mv:[],ar:[[S0,pm,'#2C8A57']],tx:t('sdS1now',m(pm))});
    var L=pv(w.pl);if(w.p&&L[0]&&L[1]&&sdSan(L[0])===sdSan(w.p)){var a1=aft(S0,L[0]);if(a1&&aft(a1.fen,L[1])){
      o.push({fen:S0,mv:[],ar:[[S0,L[0],'#2B6CA3']],tx:t('sdSw1',m(L[0]))});
      o.push({fen:a1.fen,mv:[a1.mv.san],last:a1.mv,ar:[[a1.fen,L[1],'#B4202F']],tx:t(/ya no/.test(ww)?'sdSw2k':'sdSw2',m(L[1]),m(pm))})}}}
  else{o.push({fen:S0,mv:[],ar:[[S0,pm,'#B4202F']],tx:t('sdS1not',m(pm))});
    var P=pv(r[7]);if(P[0]&&P[1]&&sdSan(P[0])===sdSan(pm)){var b1=aft(S0,P[0]);if(b1&&aft(b1.fen,P[1]))
      o.push({fen:b1.fen,mv:[b1.mv.san],last:b1.mv,ar:[[b1.fen,P[1],'#B4202F']],tx:r[10]!=null&&r[10]<=-1?t('sdSnL',m(P[1]),matTxt(r[10])):/^O-O/.test(r[3][0]||'')?t('sdSnK',m(P[1])):t('sdSnW',m(P[1]))})}
    if(r[3][0])o.push({fen:S0,mv:[],ar:[[S0,r[3][0],'#2C8A57']],tx:t(/ya funciona/.test(ww)?'sdSpOk':'sdSp',m(r[3][0]),m(pm))})}
  return o}
/* Dec 28: the scenes of one position belong to different lines («f6 now» / «first g6» / «what you played»). They used to be pages of ONE ◀ ▶
   walk, so ▶ jumped from one line to another. Now every line is a chip above the board and ▶ only plays the next move of the line on screen:
   the scene's sentence shows at its own ply, then the stored engine line, then the phone's best move. */
function sdGroups(D){var r=D.r,w=r[13]||{},sc=sdScenes(D),G=[],GR='#2C8A57',pv=function(x){return (Array.isArray(x)?x:String(x||'').replace(/\d+\.(\.\.)?\s*/g,'').split(/\s+/)).filter(Boolean)},
    pre=function(a,b){for(var q=0;q<a.length;q++)if(q>=b.length||sdSan(a[q])!==sdSan(b[q]))return false;return true},
    toA=function(s0){return s0.ar.map(function(a){return a.sq?{from:a.sq[0],to:a.sq[1],c:a.c}:arrowFor(a[0],a[1],a[2])}).filter(Boolean)},
    mvA=function(s0){return s0.ar.filter(function(a){return !a.sq})[0]};
  sc.forEach(function(s0){var g=G[G.length-1],mv=s0.mv||[],a=mvA(s0),same=g&&pre(g.path,mv)&&(mv.length||!g.lab||!a);
    if(!same){g={path:[],steps:{},lab:null,c:null};G.push(g)}
    if(!mv.length&&a&&!g.lab){g.lab=a[1];g.c=a[2]===GR?'ok':'bad'}
    g.path=mv;g.last=s0;var st=g.steps[mv.length],ar=toA(s0);if(st){if((st.tx+s0.tx).replace(/<[^>]*>/g,'').length>150)st.pages=(st.pages||[st.tx]).concat(s0.tx);else st.tx+=' '+s0.tx;st.arrows=st.arrows.concat(ar);Object.keys(s0.rings||{}).forEach(function(q){st.rings[q]=s0.rings[q]})}
    else g.steps[mv.length]={tx:s0.tx,arrows:ar,rings:Object.assign({},s0.rings||{})}});
  return G.map(function(g,j){var mv=g.path.length?g.path.slice():g.lab?[g.lab]:[],first=mv[0]||'',tw=G.slice(0,j).filter(function(h){return h.first&&sdSan(h.first)===sdSan(first)})[0],lab=first;
    if(tw){var d=1;while(d<mv.length&&d<tw.path.length&&sdSan(mv[d])===sdSan(tw.path[d]))d++;if(mv[d])lab=t('sdIf',(d%2?(D.me==='w'?'…':''):'')+mv[d]);g.c=tw.c}
    if(!g.c)g.c=r[3].map(sdSan).indexOf(sdSan(first))>=0?'ok':'bad';g.first=first;
    /* the stored engine line goes on from here; without one, the move the sentence itself names, and no material count (a trade may be half done) */
    var tail=[r[6],r[7],w.pl].some(function(x){x=pv(x);if(x.length>mv.length&&pre(mv,x)){mv=x;return true}return false});
    if(!tail){var ls=g.last&&mvA(g.last),cl=new Chess(r[0]);if(g.path.length&&ls&&mv.every(function(m){return !!cl.move(m,{sloppy:true})})&&cl.move(ls[1],{sloppy:true}))mv.push(ls[1])}
    var s1=g.steps[0],isP=sdSan(first)===sdSan(sdPlan(r)),ev=r[2]==='not'&&isP&&r[9]!=null?{before:r[8],after:r[9]}:r[2]==='now'&&w.p&&sdSan(w.p)===sdSan(first)&&w.sp!=null?{before:r[8],after:w.sp}:null;
    return {lab:lab,c:g.c,moves:mv,full:true,nores:!tail,why:s1?s1.tx:'',arrows:s1?s1.arrows:[],rings:s1?s1.rings:{},steps:g.steps,ev:ev,auto:s1?0:+Object.keys(g.steps)[0]}})}
function sdPrepShow(D){var r=D.r,G=D.gr||(D.gr=sdGroups(D)),S1=sdSan(D.prep),me=G.filter(function(g){return sdSan(g.moves[0])===S1&&g.c==='ok'})[0],ot=G.filter(function(g){return g!==me}),L;okMv(r[0],D.prep);
  if(me){L=Object.assign({},me,{at:1,auto:0});if(L.steps){L.steps=Object.assign({},L.steps);if(!L.steps[1]||!L.steps[1].tx)L.steps[1]={tx:L.why,arrows:[],rings:{}};else if(L.why)L.steps[1]=Object.assign({},L.steps[1],{tx:L.why+' '+L.steps[1].tx,arrows:L.steps[1].arrows||[]})}}
  else L={lab:D.prep,c:'ok',moves:D.prepL||(sdSan(pvOf(r[6])[0]||'')===S1?pvOf(r[6]):[D.prep]),at:1,why:D.prepW?D.prepW:S1===sdSan(r[3][0])?'':t('bwAlso','<b class="mono">'+esc(r[3][0])+'</b>')};
  sdRole(D,ot);explain({fen:r[0],me:D.me,flip:D.flip,i:0,lines:[L].concat(ot.filter(function(g){return g.c==='ok'}),ot.filter(function(g){return g.c!=='ok'}))})}
/* the break says «Rc8 ya»; on a 'now' position the other move is what happens if he waits */
function sdRole(D,G){G.forEach(function(g){if(g.c==='ok'||!/^[A-Za-h]/.test(g.lab)||/\s/.test(g.lab))return;g.role=t(D.r[2]==='now'?'chWait':'chNow',esc(g.lab))});return G}
function sdLines(){var D=cur.sd;if(!D)return;explain({fen:D.r[0],me:D.me,flip:D.flip,i:0,lines:sdRole(D,D.gr||(D.gr=sdGroups(D)))})}
/* Dec 10 ("start with much more basic lessons… the good and bad bishop, knight versus bishop, when not to trade, trading queens when
   ahead — things I can notice quickly in a game; small moves that improve or keep the position"): the first unit of Aprende planes is
   'Cambios: cuándo sí y cuándo no' (cambios.js, lessons with trade:1, put in front of SPLAN). Every position is ONE question he meets in
   every game: "¿Cambias?" — the trade move glows, Sí / No. Positions from his games and Lichess Elite where Stockfish (depth 18) says the
   difference is clear (≥ 7 win-% points), neither line loses material in the next moves (a plan, not a tactic), and the lesson's rule
   agrees with the engine (tools/fund_build.py). Row: [fen, prevFen, 'now'|'not', trade SAN, best other SAN, trade line[], other line[],
   eval trade, eval other (cp, his side), {es,en} reason, rings 'sq g|r,…', src, date, his game move]. */
/* Dec 12: say WHO gives WHAT ('¿Das tu alfil por su caballo?') — with a bare '¿Cambias?' he read some reasons as the opponent trading */
function tdQ(fen,r,tm){try{var m=new Chess(fen).move(r[3],{sloppy:true});if(m&&m.captured&&m.captured!==m.piece)return t('tdAsk2',pcName(m.piece),pcName(m.captured),tm)}catch(e){}return t('tdAsk',tm)}
function loadTDec(id,k,L,r){matChip(r[0]);var key=sKey(id,k),fen=r[0],me=new Chess(fen).turn(),flip=me==='b';cur.td={L:L,r:r,key:key,me:me,flip:flip};cur.fen=fen;
  setBar(null,false);setBtns({});var ch=$('choices');ch.hidden=true;ch.innerHTML='';var tm='<span class="mono">'+esc(r[3])+'</span>';
  $('prompt').innerHTML='<div class="bigq">'+tdQ(fen,r,tm)+'</div>';
  var san=r[1]?lastSanTo(r[1],fen):null;
  oppMoveIn(r[1]&&san?r[1]:null,san,fen,flip,function(){if(!cur.td||cur.td.key!==key||cur.answered)return;B.locked=true;
    var pa=arrowFor(fen,r[3],'#2B6CA3');if(pa)hintFlash([pa.from,pa.to],1100);
    ch.hidden=false;ch.classList.add('grid');
    ch.innerHTML='<button class="btn" id="tdY" type="button">'+t('tdYes')+'</button><button class="btn" id="tdN" type="button">'+t('tdNo')+'</button>';
    $('tdY').onclick=function(){tdPick('now')};$('tdN').onclick=function(){tdPick('not')}})}
function tdPick(c){var D=cur.td;if(!D||cur.answered||D.picked)return;D.picked=c;var r=D.r,ok=c===r[2],ch=$('choices');thinkDone(ok);ch.hidden=true;ch.innerHTML='';
  var s=S.ideas[D.key]||(S.ideas[D.key]={box:0,due:0});gradeObj(s,ok&&cur.first);
  var tm='<span class="mono">'+esc(r[3])+'</span>',am='<span class="mono">'+esc(r[4])+'</span>';
  var head=r[2]==='now'?(ok?t('tdOkNow',tm):t('tdBadNow',tm)):(ok?t('tdOkNot',am):t('tdBadNot',am));
  $('prompt').innerHTML='<div class="bigq">'+tdQ(r[0],r,tm)+'</div>';
  $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML='<b>'+head+'</b>';D.ok=ok;
  cur.anPath=null;itemDone(ok);later(function(){if(cur.td===D)tdWhy()},ok?250:600)}
/* the why ON the board: rings on what decides (the pawns that make a bishop bad, the locked center, the pieces compared), green = the right
   move, red = the other; one or two short sentences; both lines stepped by hand; free analysis */
function tdPages(x){var ps=[],cu='';String(x||'').split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿…(])/).reduce(function(a,z){return a.concat(z.length>150?z.split(/(?<=;)\s+/):[z])},[]).forEach(function(z){if(cu&&(cu+' '+z).length>130){ps.push(cu);cu=z}else cu=cu?cu+' '+z:z});if(cu)ps.push(cu);return ps.length?ps:['']}
/* Dec 10: the reason comes in short pages (◀ ▶ in the bottom bar) — a whole paragraph did not fit under the board at 390×667 */
function tdWhy(){var D=cur.td;if(!D)return;var r=D.r,now=r[2]==='now',good=now?r[3]:r[4],bad=now?r[4]:r[3],A=[],R={};var a1=arrowFor(r[0],good,'#2C8A57'),a2=arrowFor(r[0],bad,'#B4202F');if(a1)A.push(a1);if(a2&&!D.ok)A.push(a2);   /* v535 ("I said yes, trade, but why are you showing me the red move?"): he was right → only his decision on the board; the other one is a chip that says what it is */
  String(r[10]||'').split(',').forEach(function(x){x=x.trim().split(' ');if(x[0])R[x[0]]=x[1]==='r'?'r':'g'});
  /* Dec 28: ◀ ▶ step the moves of the line on screen (they used to turn the pages of the reason); «Más» shows the rest of the reason */
  var P=(r.sh?[tt(r.sh)]:[]).concat(tdPages(tt(r[9]))).map(function(x){return chessLinks(esc(x))}),sanT=esc(r[3]),sanO=esc(r[4]),eg=now?r[7]:r[8],eb=now?r[8]:r[7],L=function(m,c,mv){return {lab:m,role:sdSan(m)===sdSan(r[3])?(D.picked==='now'?t('chYou',sanT):now?t('chBest',sanT):t('chIfT',sanT)):c==='ok'?t('chBest',sanO):t('chIfN',sanO),c:c,moves:mv&&mv.length?mv.slice():[m],full:true,why:P[0],pages:P,steps:{0:{tx:P[0]}},auto:c==='bad'?2:0,arrows:A,rings:R,ev:c==='bad'?{before:eg,after:eb}:null}};
  explain({fen:r[0],me:D.me,flip:D.flip,i:0,auto:0,lines:[L(good,'ok',now?r[5]:r[6]),L(bad,'bad',now?r[6]:r[5])]})}
/* Dec 7: 'what I have to learn should come up in front of the board and I tap OK' — a card over the board; the arrows show after Entendido */
function sdCard(html){var w=$('boardwrap'),o=w.querySelector('.sdcard');if(o)o.remove();var d=document.createElement('div');d.className='sdcard';
  d.innerHTML='<div class="sdctxt">'+html+'</div><button class="btn primary" type="button">'+t('noteOk')+'</button>';w.appendChild(d);
  var b=d.querySelector('button');tapLock(b,250);b.onclick=function(ev){ev.stopPropagation();d.remove()}}

/* Dec 7 ("todo lo que puedas… y me sirva": he reaches the middlegame developed but with no plan and burns his clock there, and he wins only
   ~60 % of rook endings): medio.js (window.MIDP, tools/mid.py + mid2.py over the Lichess Elite Database, 2400+ games) = positions right
   after HIS repertoire ends (games that followed his London / Caro-Kann / Slav lines, his side to move, the next 10 moves) and rook
   endings, where the 2400 player's quiet move was Stockfish's best and clearly better than the 2nd (depth 16, ≥ 0.6 pawns).
   Row: [fen, prevFen, lastSan, answers, {es,en} why (what it stops / threatens / the plan idea + how much worse the next best is),
   best line, eval, url, date]. One retry, then the answer; the why in a card over the board, the line with ▶. */
function midKey(g,k){return 'mp:'+g+':'+k}
function midItems(g,n){var A=(window.MIDP||{})[g]||[],sn=seenView();
  /* Dec 10: r[9] = his repertoire lines that game followed; only games whose line he has learned since the last start-over */
  var ks=A.map(function(_,k){return k}).filter(function(k){var s=S.ideas[midKey(g,k)],L=A[k][9];return !(s&&s.last===1)&&(!L||L.some(function(i){var l=REP[g]&&REP[g].lines[i];return l&&!l.off&&pathDone(g,i)}))});
  ks.sort(function(a,b){return (sn[midKey(g,a)]||0)-(sn[midKey(g,b)]||0)||Math.random()-.5});
  return ks.slice(0,n).map(function(k){return {t:'mid',g:g,k:k}})}
/* Dec 11 (his screenshot of the card over the board: "this way I can't understand it — I don't see the board or the line; better to see the
   line step by step"): the why is split into scenes ON the board, one sentence each, stepped with ◀ ▶: the move (green arrow) → what it
   stops (their threat as a red arrow, from the position with them to move) → what it threatens next (green arrow after the move) → the plan
   idea (rings on the squares named) → the next best move (blue arrow). The last scene offers the line step by step and free analysis. */
function nullFen(f){var p=f.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';return p.join(' ')}
function midScenes(r){var fen=r[0],best=r[3][0],c=new Chess(fen),mv=c.move(best,{sloppy:true}),aft=mv?c.fen():fen,G='#2C8A57',RD='#B4202F',BL='#2B6CA3';
  var mono=function(x){return '<span class="mono">'+esc(x)+'</span>'},ag=arrowFor(fen,best,G),o=[{fen:fen,ar:ag?[ag]:[],tx:t('mdS0',mono(best))}];
  String(tt(r[4])||'').split(/(?<=\.)\s+/).filter(Boolean).forEach(function(x){
    var tk=(x.match(/…?(?:O-O(?:-O)?|[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?/g)||[]).map(function(z){return z.replace(/^…/,'')}),a=null,sc;
    try{if(/^(Frena|It stops)/.test(x)){if(tk[0])a=arrowFor(nullFen(fen),tk[0],RD);sc={fen:fen,ar:[a,ag].filter(Boolean)}}
    else if(/^(Amenaza|It threatens)/.test(x)&&mv){if(tk[0])a=arrowFor(nullFen(aft),tk[0],G);sc={fen:aft,last:mv,ar:a?[a]:[]}}
    else if(/^(La siguiente|The next best)/.test(x)){if(tk[0])a=arrowFor(fen,tk[0],BL);sc={fen:fen,ar:[ag,a].filter(Boolean)}}
    else{var rg={};(x.match(/\b[a-h][1-8]\b/g)||[]).forEach(function(q){rg[q]='g'});sc={fen:aft,last:mv,ar:[],rings:rg}}}catch(e){sc=null}
    if(sc){sc.tx=chessLinks(esc(x));o.push(sc)}});
  return o.length>1?o.slice(1):o}   /* Dec 24: straight to the first reason — the verdict already names the move */
function midWhy(k){var D=cur.md;if(!D)return;var g=$('guide'),sc=D.sc||(D.sc=midScenes(D.r)),i=Math.max(0,Math.min(sc.length-1,k||0)),s0=sc[i],last=i===sc.length-1;
  /* Dec 24: the move slides in when a scene goes from the position to the one after the move (it used to jump) */
  var tk=D.tk=(D.tk||0)+1,paint=function(){B.chess=new Chess(s0.fen);B.flip=D.flip;B.marks={};if(s0.last){B.marks[s0.last.from]='last';B.marks[s0.last.to]='last'}
    B.arrows=s0.ar;B.rings=s0.rings||{};B.locked=true;tone(s0.fen!==D.fen?'line':false);drawBoard()},was=D.at==null?D.fen:D.at;D.at=s0.fen;B.animTok=(B.animTok||0)+1;
  if(s0.last&&was===D.fen&&s0.fen!==D.fen)later(function(){if(D.tk===tk&&cur.md===D)oppMoveIn(D.fen,s0.last.san,s0.fen,D.flip,function(){if(D.tk===tk&&cur.md===D)paint()},'line')},D.sh?0:700);else paint();D.sh=1;
  var bt='<button class="btn" id="mdL" type="button">▶ '+t('mdSeeLine')+'</button><button class="btn" id="mdA" type="button">'+t('sdAnal')+'</button>';
  g.innerHTML='<div class="gnav"><button class="btn" id="lsPrev" type="button"'+(i?'':' disabled')+'>◀</button><button class="btn primary" id="lsNext" type="button"'+(last?' disabled':'')+'>▶</button></div>'+
    '<div class="gtxt"><div class="lsbody">'+s0.tx+'</div></div>'+(last?'<div class="gtxt sdbtns">'+bt+'</div>':'');g.hidden=false;
  $('lsPrev').onclick=function(){midWhy(i-1)};$('lsNext').onclick=function(){midWhy(i+1)};
  if(last){$('mdL').onclick=function(){B.rings={};D.at=D.fen;lineShow(D.fen,D.line,D.me,D.flip,function(){lsAdd('<button class="btn" id="mdW" type="button">↩ '+t('sdWhyB')+'</button>');var w=$('mdW');if(w)w.onclick=function(){midWhy(0)}},true)};
    $('mdA').onclick=function(){midWhy(0);try{expOpen()}catch(e){}}}
  try{fitGuide()}catch(e){}}
function loadMid(g,k){var r=((window.MIDP||{})[g]||[])[k];if(!r){skip();return}var key=midKey(g,k);seenPuz(key);
  var fen=r[0],me=new Chess(fen).turn(),flip=me==='b',ans=r[3].map(sdSan),tries=0;cur.fen=fen;
  var pv=function(x){return String(x||'').replace(/\d+\.(\.\.)?\s*/g,'').split(/\s+/).filter(Boolean)},line=pv(r[5]);
  var title=g==='rk'?t('midRk'):t('midOp',REP[g]?tt(REP[g].name):'');
  setBoard(fen,flip,r[2],r[1]);setBar(null,false);B.locked=false;slideIn();
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',esc(title))+'</div><div class="bigq">'+t(g==='rk'?'midQr':'midQ')+'</div>';
  setBtns({show:true});
  var why=function(){return chessLinks(esc(tt(r[4]))).replace(/\. /g,'.<br>')};
  var bt='<button class="btn" id="mdL" type="button">▶ '+t('midLine',esc(r[3][0]))+'</button><button class="btn" id="mdW" type="button">'+t('sdWhyB')+'</button>';
  var wire=function(){var a=$('mdL'),b=$('mdW');if(b)b.onclick=function(){sdCard(why())};if(a)a.onclick=function(){lineShow(fen,line,me,flip,function(){lsAdd(bt);wire()},true)}};
  var fin=function(ok,head){B.locked=true;B.onMove=null;setBoard(fen,flip,r[2],r[1]);B.locked=true;var ar=arrowFor(fen,r[3][0],'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();
    var s=S.ideas[key]||(S.ideas[key]={box:0,due:0});gradeObj(s,ok&&cur.first);
    $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=head;
    itemDone(ok);cur.md={r:r,fen:fen,me:me,flip:flip,line:line};midWhy(0)};
  B.onMove=function(mv){var a=sdSan(mv.san);
    if(ans.indexOf(a)>=0){fin(true,'✓ '+t(a===sdSan(r[3][0])?'midOk':'midOk2','<b class="mono">'+esc(mv.san)+'</b>','<b class="mono">'+esc(r[3][0])+'</b>'));return}
    tries++;B.chess.undo();B.marks={};missAgain(fen,r[3][0],mv.san,t('midRetry'))};
  cur.mid=true;cur.show=function(){if(HOLD.tm){tries++;missAgain(fen,r[3][0],null);return}cur.first=false;B.rings={};fin(false,'✗ '+t('midWas','<b class="mono">'+esc(r[3][0])+'</b>'))};
}

/* ---------- Tu sistema (Dec 18) ----------
   "I know the London structure — the pyramid, where the knights go, the bishops, castling — but not the move orders; when they fianchetto
   or play a5-b5, or take my plan away, I get lost". Stockfish: in his openings the ORDER of the system moves almost never matters
   (1.d4 d5 2.Bf4 Nf6: e3 +0.15, Nf3 +0.12); a few opponent moves do. tools/sistema.py → sistema.js (window.SYS[op]) = positions from his
   own games right after the opponent's move: 'n' = a system move is as good as the best (any system move within 0.4 counts — the order
   is free), 'x' = every system move is ≥ 0.8 worse (depth 18): their move changed something, answer it. Rows [fen, prevFen, lastSan,
   kind, ok[], alsoGood[], his game move, [failing system move, pawns], game id, times reached, [best line, failing line]].
   One question per position: "keep your system or respond?" — the habit he needs in a game, where he can't know if they left the book.
   Untimed: understanding first. Theory (systh) = window.SYSTH[op], a board walk of the setup and its exceptions (sistema_teoria.js). */
var SYSMV={london:['d2d4','c1f4','e2e3','g1f3','c2c3','b1d2','f1d3','e1g1','h2h3','f1e2'],
  caro:['c7c6','d7d5','c8f5','c8g4','e7e6','b8d7','g8f6','g8e7','f8d6','f8e7','e8g8','h7h6'],
  slav:['d7d5','c7c6','g8f6','c8f5','c8g4','e7e6','b8d7','f8d6','f8e7','e8g8','h7h6']};
function sysRows(op){return (window.SYS||{})[op]||[]}
function sysKey(op,k){return 'sy:'+op+':'+k}
function sysItems(op,n){var A=sysRows(op);
  /* Dec 24: never his first three moves when nothing strange happened (108 of 698 rows) */
  var early=function(r){return r[3]==='n'&&(+r[0].split(' ')[5]||9)<=3};
  var pick=function(kind){return A.map(function(r,k){return k}).filter(function(k){return A[k][3]===kind&&!early(A[k])}).map(function(k){var s=S.ideas[sysKey(op,k)],due=s&&s.last===0&&(s.due||0)<=now();
    return {k:k,o:due?0:seenAny(sysKey(op,k))?2:1}}).sort(function(a,b){return a.o-b.o||a.k-b.k}).map(function(x){return x.k})};
  var xs=pick('x'),ns=pick('n'),out=[];
  for(var j=0;j<n;j++){var from=j%2?ns:xs,k=from.shift();if(k==null)k=(from===xs?ns:xs).shift();if(k!=null)out.push({t:'sys',op:op,k:k})}
  return out.sort(function(){return Math.random()-.5})}
function sysSession(op){var a=sysItems(op,10);if(!a.length)return;if(window.SYSTH&&SYSTH[op]&&!S.seenLesson['sys_'+op])a.unshift({t:'systh',op:op});startSession(a,'rep')}
/* Contra gambitos (Dec 22, his words: "gambits hit me hard, I don't know how to play them"; "show me how people usually lose against the
   gambit and how to win it — say the plan first"). gambitos.js: GPLAN[g] = the plan walked on the board (their idea → how people lose, from
   his own losses, each one playable with ▶ → how to win), GAMB[g] = positions from his own games against that gambit, Stockfish depth 15.
   The exercise: their move slides in, he plays; right = a move within 40 cp of the best; his game move when it was wrong = "como en tu
   partida" + what it allowed; any other move = the phone's engine (< 5 win-% lost = fine). After answering, one sentence with the IDEA
   (answer their threat first / give the pawn back / develop / take it, it's free / trade queens) and both lines step by step. */
function gamRows(g){return (window.GAMB||{})[g]||[]}
/* Dec 25: the same walk + positions for any opening that beats him (first: the Caro Advance). Each GPLAN entry carries its own texts (tx: t title, btn, gate, I_<tag>); the Englund keeps the ones in textos.js */
function gamTx(g,k,d){var L=window.GPLAN&&GPLAN[g],x=L&&L.tx&&L.tx[k];return x?tt(x):t(d)}
var GAMOP={london:['englund'],caro:['rey','avance','alien'],slav:['rey']};   /* Jan 1: rey = «Tu rey en e8» (rey.js), his king still at home as Black */   /* Dec 26: + the Alien Gambit (alien.js): he lost 3 of 5 games to a sacrifice the engine calls bad, so "punish the mistake" was the wrong lesson */
function gamKey(g,k){return 'gb:'+g+':'+k}
function gamItems(g,n){var A=gamRows(g);
  var L=A.map(function(r,k){var st=S.ideas[gamKey(g,k)],due=st&&st.last===0&&(st.due||0)<=now();return {k:k,o:due?0:seenAny(gamKey(g,k))?3:r[12]?1:2}})
    .sort(function(a,b){return a.o-b.o||Math.random()-.5});
  /* mostly the moments where he went wrong, but 1 in 4 a quiet one (in a game nobody says there is something to find) */
  var bad=L.filter(function(x){return x.o<=1||(x.o===3&&A[x.k][12])}),calm=L.filter(function(x){return !A[x.k][12]}),out=[];
  for(var j=0;j<n;j++){var from=(j%4===3)?calm:bad,x=from.shift()||(from===calm?bad:calm).shift();if(!x)break;bad=bad.filter(function(y){return y!==x});calm=calm.filter(function(y){return y!==x});out.push({t:'gam',g:g,k:x.k})}
  return out}
/* Dec 26 ("my last game was aggressive and I didn't know how to react… I need to know how to act against gambits and aggressive openings:
   against my London, my Caro-Kann, my Slav, all of them — when they let me develop it is easier"). That game: 1.d4 d5 2.Bf4 Bf5 3.e3 Nc6
   4.Nd2 Nb4 5.c3?? Nc2+ (+0.5 → −3.8). Measured on his games since October: the early attacks he answers worst are not gambits or pawn
   storms but a KNIGHT that jumps into his half (London 27 % of his replies are mistakes, 9 % otherwise; …Nb4: 8 of 14). ataques.js =
   GPLAN.atq_<op> (what each attack wants and how it is stopped, walked on the board) + GAMB.atq_<op> (real attacks of his own games:
   something is really threatened and few moves answer it; 1 in 5 only looks like an attack). Row field r[14] = the kind of attack. */
var ATQOP={london:'atq_london',caro:'atq_caro',slav:'atq_slav'};
function atqItems(op,n){var g=ATQOP[op],A=gamRows(g),out=[],last={};if(!A.length)return out;
  var L=A.map(function(r,k){var st=S.ideas[gamKey(g,k)],due=st&&st.last===0&&(st.due||0)<=now();return {k:k,f:r[14]||'',o:due?0:seenAny(gamKey(g,k))?3:r[12]?1:2,z:Math.random()}})
    .sort(function(a,b){return a.o-b.o||a.z-b.z}),calm=L.filter(function(x){return x.f==='calm'}),bad=L.filter(function(x){return x.f!=='calm'});
  for(var j=0;j<n;j++){var from=(j%5===3)?calm:bad;if(!from.length)from=from===calm?bad:calm;if(!from.length)break;
    /* a different kind of attack each time, while there is one as fresh */
    var x=from.filter(function(y){return y.o<=from[0].o+1&&!last[y.f]})[0]||from[0];from.splice(from.indexOf(x),1);if(x.f!=='calm')last[x.f]=1;out.push({t:'gam',g:g,k:x.k})}
  return out}
/* where a played game can start: the same attacks, never from a position that is already bad */
function atqPool(op){var o=[];Object.keys(ATQOP).forEach(function(k){if(op&&k!==op)return;gamRows(ATQOP[k]).forEach(function(r){if(r[14]!=='calm'&&!r[15]&&r[8]>=-80&&r[8]<=250)o.push([r[0],r[1]])})});return o}
function atqSession(op){var g=ATQOP[op],a=atqItems(op,8);if(!a.length)return;if(window.GPLAN&&GPLAN[g])a.unshift({t:'gplan',g:g});a.push({t:'alarm',n:12,src:'atq',op:op});startSession(a,'rep')}
function gamSession(g){if(!g)return;var a=gamItems(g,10);if(!a.length)return;if(window.GPLAN&&GPLAN[g])a.unshift({t:'gplan',g:g});startSession(a,'rep')}
function gpKey(g){return 'gp_'+g+((window.GPLAN&&GPLAN[g]||{}).v||'')}   /* v = the lesson changed enough to be shown again */
function loadGPlan(g){var L=window.GPLAN&&GPLAN[g];if(!L){skip();return}S.seenLesson[gpKey(g)]=1;
  cur.splan={L:L,i:0,gp:1,key:'gp_'+g};setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(gamTx(g,'t','gamT')))+'</div><div class="bigq">'+esc(tt(L.t))+'</div>';
  $('trBody').classList.add('answered');$('fb').className='feedback';$('fb').innerHTML='<b class="slotT">'+esc(tt(L.t))+'</b>';setBtns({next:true});gplanDraw()}
function gplanDraw(){var P=cur.splan,L=P.L,st=L.steps[P.i],es=LANG==='es',flip=!!L.flip,me=flip?'b':'w';thWire(P,L.steps.length,gplanDraw);setBoard(st[4],flip,null,null);B.locked=true;
  B.arrows=(st[2]?st[2].split(','):[]).map(function(a){var x=a.trim().split(' ');return {from:x[0],to:x[1],c:x[2]==='r'?'#B4202F':x[2]==='b'?'#8D857D':'#2C8A57'}});
  B.rings={};(st[3]?st[3].split(','):[]).forEach(function(r){var x=r.trim().split(' ');if(x[0])B.rings[x[0]]=x[1]==='r'?'r':'g'});drawBoard();
  var el=$('guide'),last=P.i>=L.steps.length-1;
  el.innerHTML='<div class="gnav"><button class="btn" id="gPrev" type="button"'+(P.i===0?' disabled':'')+'>◀</button>'+(st[5]&&st[5].split(' ').length>2?'<button class="btn" id="gpW" type="button">'+t('gamWatch')+'</button>':'')+'<button class="btn" id="gNext" type="button"'+(last?' disabled':'')+'>▶</button></div>'+
    '<div class="gtxt gth"><div class="lsbody">'+chessLinks(esc(es?st[0]:st[1]))+'</div></div>';
  el.hidden=false;$('gPrev').onclick=function(){if(P.i>0){P.i--;gplanDraw()}};$('gNext').onclick=function(){if(P.i<L.steps.length-1){P.i++;gplanDraw()}};
  var gl=window.STEPL&&STEPL[P.key];thLine(P,st[4],flip,st[5]?(st[6]&&st[6][0]-st[6][1]>=150?'!':'')+st[5]:gl&&gl[P.i]);
  var w=$('gpW');if(w)w.onclick=function(){P.tk++;lineShow(st[4],st[5].split(' '),me,flip,function(){lsAdd('<button class="btn" id="gpBk" type="button">↩ '+t('gamBack')+'</button>');$('gpBk').onclick=function(){gplanDraw()}},true,st[6]?{before:st[6][0],after:st[6][1]}:null,{eng:1})};   /* these lines are how people LOSE: their next move is not the best one */
  try{fitGuide()}catch(e){}}
function gamIdea(r,g){var k=r[11]||'calm',L=g&&window.GPLAN&&GPLAN[g];if(r[13])return tt(r[13]);
  if(L&&L.tx&&L.tx['I_'+k])return tt(L.tx['I_'+k]).replace('{0}','<b class="mono">'+esc(r[5]||'')+'</b>');
  return k==='thr'?t('gamI_thr','<b class="mono">'+esc(r[5]||'')+'</b>'):t('gamI_'+k)}
function loadGam(g,k,re){var r=gamRows(g)[k];if(!r){skip();return}var key=gamKey(g,k);seenPuz(key);   /* re = «Otra vez» after a miss: the same position again, nothing counted */
  if(re){cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('guide').hidden=true;$('why').hidden=true;anOff()}
  var fen=r[0],me=new Chess(fen).turn(),flip=me==='b',ok=r[3].map(sdSan),tok={};cur.fen=fen;cur.gam=tok;cur.gmv=r[6];warmLook(fen);
  setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(gamTx(g,'t','gamT')))+'</div><div class="bigq">'+t('gamQ','<b class="mono">'+(me==='w'?'…':'')+esc(r[2]||'')+'</b>')+'</div>';
  setBtns({show:true});
  var best=r[4]||[r[3][0]],hisL=r[7]||[r[6]],BW=null;
  var why=function(mv,good,mvLine){var g=$('guide'),tx=[];
    var hs=sdSan(r[6]),hisBad=r[12]===1&&ok.indexOf(hs)<0,hisFar=r[12]===2;
    if(!good&&mv&&sdSan(mv)===hs&&hisBad){var tb=null;try{tb=teachBad(fen,r[6],hisL.slice(1),me)}catch(e){}if(tb&&tb.txt)tx.push('<b>'+t('sysCon','<span class="mono">'+esc(r[6])+'</span>')+':</b> '+tb.txt)}
    if(r[6]&&!(good&&mv&&sdSan(mv)===hs))tx.push(hisFar||r[13]&&(good||!mv)?(hisBad||hisFar?t('gamGameS','<b class="mono">'+esc(r[6])+'</b>'):''):hisBad?t('gamGameBad','<b class="mono">'+esc(r[6])+'</b>'):t('gamGameOk','<b class="mono">'+esc(r[6])+'</b>'));
    var bL=!good&&mv?(mvLine||(sdSan(mv)===hs?hisL:null)||[mv]):null;
    var LL=[{lab:best[0],c:'ok',moves:best,why:gamIdea(r,g)+(!good&&!bL?' '+tx.join(' '):''),why2:good&&BW&&BW.soft?BW.tx+' '+gamIdea(r,g):good&&mv&&sdSan(mv)!==sdSan(best[0])?t('bwAlso','<b class="mono">'+esc(best[0])+'</b>')+' '+gamIdea(r,g):null,arrows:cur.gmAr}];
    if(bL){var tb2=null;try{tb2=lnW(teachBad(fen,bL[0],bL.slice(1),me))}catch(e){}var isG=sdSan(bL[0])===hs;LL.push({lab:bL[0],c:'bad',moves:bL,why:isG&&r[16]?tt(r[16]):(BW&&BW.tx?BW.tx+(tx.length?' '+tx.join(' '):''):tb2?tb2.h:tx.join(' ')+(bL[1]?' '+t('gamSee','<b class="mono">'+esc(bL[1])+'</b>'):'')),habit:tb2&&!(BW&&BW.tx)&&!(isG&&r[16])?tb2.hb:'',arrows:cur.gmAr,ev:isG&&r[9]!=null?{before:r[8],after:r[9]}:null})}
    var all=function(k){explain({fen:fen,me:me,flip:flip,i:k,auto:k?2:0,lines:LL})};
    if(bL){$('fb').innerHTML='<b>'+t('gamShow','<b class="mono">'+esc(best[0])+'</b>')+'</b>';var a0=arrowFor(fen,best[0],'#2C8A57');LL[0].arrows=(cur.gmAr||[]).concat(a0?[a0]:[]);all(0)}
    else hisFirst(fen,good?mv:null,LL,function(){all(0)})};
  var fin=function(good,head,mv,mvLine){if(cur.gam!==tok)return;B.locked=true;B.onMove=null;setBoard(fen,flip,r[2],r[1]);B.locked=true;
    var ars=[],a1=!good&&mv?null:arrowFor(fen,good&&mv?mv:r[3][0],'#2C8A57');if(a1)ars.push(a1);
    if(!good&&mv&&sdSan(mv)!==sdSan(r[3][0])){var a3=arrowFor(fen,mv,'#8D857D');if(a3)ars.push(a3)}
    if(r[5]&&r[11]==='thr'){var f=fen.split(' ');f[1]=f[1]==='w'?'b':'w';f[3]='-';try{var a2=arrowFor(f.join(' '),r[5],'#B4202F');if(a2)ars.push(a2)}catch(e){}}
    B.arrows=ars;cur.gmAr=ars;drawBoard();cur.expH={fen0:r[1]||fen,moves:(r[1]?[r[2]]:[]).concat(good&&mv?[mv]:[])};
    if(!re){var st=S.ideas[key]||(S.ideas[key]={box:0,due:0});gradeObj(st,good&&cur.first);st.last=good&&cur.first?1:0;
      dlog('gam:'+g,fen,good&&cur.first,0,0,mv||'')}
    if(!good&&canHold(mv)){var smH=mv&&sdSan(mv)===sdSan(r[6]);holdItem({fen:fen,prev:r[1],last:r[2],me:me,flip:flip,his:mv||null,line:(mvLine||(smH?hisL:[])).slice(1),head:mv?'<b>'+head+'</b>':null,why:smH&&r[16]?tt(r[16]):null,ea:smH?r[9]:null,eb:smH?r[8]:null,best:r[3][0],again:function(){cur.re=cur.re||{};loadGam(g,k,true)},reveal:function(){fin(false,head,mv,mvLine)}});return}
    HOLD.pc=null;
    $('fb').className='feedback '+(good?'good':'bad');$('fb').innerHTML='<b>'+(good&&mv?head.replace(/^✓ /,'✓ <span class="mono">'+esc(mv)+'</span>. '):head)+'</b>';if(re){$('trBody').classList.add('answered');cur.answered=true}else itemDone(good&&cur.first);
    cur.retryFn=null;setBtns({next:true});why(mv,good,mvLine)};
  cur.show=function(){cur.first=false;fin(false,t('gamShow','<b class="mono">'+esc(r[3][0])+'</b>'),null)};
  /* Dec 28 ("you show me ways I lose… I can't memorize all of that"; 14 of 24 right): nothing to memorize — the question is what THEY want.
     A first miss does not show another defeat: the board goes back, their threat is drawn in red and he tries again (it still counts as a miss) */
  var two=0,again=function(mv){if(two||HOLD.n||!r[5]||r[11]!=='thr')return false;if(B.chess.moves().map(sdSan).indexOf(sdSan(r[5]))<0)return false;two=1;holdBump(fen);   /* v527: his move already stopped that threat: the verdict says what is wrong with it instead */
    cur.first=false;setBoard(fen,flip,r[2],r[1]);var f=fen.split(' ');f[1]=f[1]==='w'?'b':'w';f[3]='-';var a=null;try{a=arrowFor(f.join(' '),r[5],'#B4202F')}catch(e){}
    B.arrows=a?[a]:[];$('fb').className='feedback bad';$('fb').innerHTML=t('gamTry2','<b class="mono">'+esc(mv)+'</b>','<b class="mono">'+(me==='w'?'…':'')+esc(r[5])+'</b>');B.onMove=onMv;B.locked=false;drawBoard();return true};
  var onMv;oppMoveIn(r[1],r[2],fen,flip,function(){if(cur.gam!==tok)return;B.locked=false;
    B.onMove=onMv=function(mv){var a=sdSan(mv.san);
      if(ok.indexOf(a)>=0){fin(true,t('gamOk'),mv.san);return}
      if(r[12]===1&&a===sdSan(r[6])){if(again(mv.san))return;cur.first=false;fin(false,t('gamBadGame','<b class="mono">'+esc(mv.san)+'</b>'),mv.san);return}
      B.locked=true;B.onMove=null;var f1=B.chess.fen();$('fb').className='feedback';$('fb').textContent=t('sysChk');
      liveBA(fen,f1).then(function(e){if(cur.gam!==tok)return;var good=e&&e.a!=null&&e.b!=null&&wp(e.a)>=wp(e.b)-5,L1=e&&e.pv?[mv.san].concat(e.pv.slice(0,7)):null;BW=badWhy(fen,mv.san,L1,e,me,best);if(BW.soft&&e.b-e.a>=60)good=true;else if(good)BW=null;
        if(!good){$('fb').innerHTML='';if(again(mv.san))return;cur.first=false}
        fin(good,BW?BW.head:t('gamOkLive'),mv.san,L1)})}})}
function loadSysTh(op){var L=window.SYSTH&&SYSTH[op];if(!L){skip();return}S.seenLesson['sys_'+op]=1;
  cur.splan={L:L,i:0,key:'sys_'+op};setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(t('sysT')))+'</div><div class="bigq">'+esc(tt(L.t))+'</div>';
  $('trBody').classList.add('answered');$('fb').className='feedback';$('fb').innerHTML='<b class="slotT">'+esc(tt(L.t))+'</b>';setBtns({next:true});splanDraw()}
/* Dec 26: a right answer that is not the bank's first one is explained as HIS (its own chip and line first, the other one next to it), never replaced by it */
/* v527 (his screenshot: …Qa6 in a won position, "✗ Qa6 no es buena": "it says it is not good, but I don't see anything bad happening" — he was right: he
   kept +2.1 and lost nothing, …a5 was +4.7). A move outside the stored list is judged by what it really does: soft = nothing falls and he keeps a clear
   advantage (counts as right, and says which one was stronger); otherwise the verdict names what is lost, never a bare "no es buena" */
function badWhy(fen,mv,line,e,me,best){var M=function(x){return '<b class="mono">'+esc(x)+'</b>'},o={soft:false,head:t('gamBad',M(mv)),tx:''};if(!e||e.a==null||e.b==null)return o;
  var b0=bal(new Chess(fen),me),st=function(L){try{return settleBal(fen,padPv(fen,L||[]),me)-b0}catch(x){return 0}},lost=st(line&&line.length?line:[mv]),lb=st(best),B1=M(best[0]);
  if(e.a<=-9000){o.head='✗ '+t('wqLoseM',M(mv));return o}
  if(lost<=-1&&lost<lb){o.head='✗ '+t('wqLose',M(mv),ptsTxt(lost));return o}
  o.tx=t('onlyCmp',M(mv),onlyEv(e.a),B1,onlyEv(e.b));
  if(e.a>=150||(e.a>=80&&e.b-e.a<100)||(e.a>=-120&&e.b-e.a<130)){o.soft=true;if(cur)cur.soft=cl0(mv);   /* v529: nothing falls within their next two moves and it is about a pawn weaker: playable, with the stronger one named */
    if(e.a<80){o.head='✓\u00a0'+t('bwPlay',M(mv));o.tx=t('bwStr',B1,onlyEv(e.b),onlyEv(e.a));return o}
    o.head='✓\u00a0'+t(e.a>=300?'bwWin':'bwAdv',M(mv));o.tx=t('bwStr',B1,onlyEv(e.b),onlyEv(e.a));return o}
  o.head='✗ '+t(e.b>=100?(e.a>=50?'bwPart':'bwGone'):'bwWorse',M(mv));return o}
function hisFirst(fen,mv,LL,show){var b=LL[0],same=mv&&sdSan(mv)===sdSan(b.moves[0]),L=b;if(!mv)return show(LL);okMv(fen,mv);if(same)b.at=1;if(same&&b.moves.length>1)return show(LL);var c=new Chess(fen),C0=cur;if(!c.move(mv,{sloppy:true}))return show(LL);
  if(!same){L={lab:mv,c:'ok',moves:[mv],why:b.why2!=null?b.why2:b.why,arrows:b.arrows,at:1};LL.unshift(L)}show(LL);
  lv(c.fen(),function(){return cur!==C0}).then(function(r){if(cur!==C0||!r||!r.pv||!r.pv.length||EXP)return;L.moves=[mv].concat(r.pv.slice(0,6));var g=$('guide'),on=g&&document.querySelector('[data-xl].on');if((!on||on.getAttribute('data-xl')==='0')&&$('lsPrev')&&LSI.i<=LSI.own)show(LL)})}
/* Dec 28 (his rule): against …Bf5 with their e-pawn at home, c4 is a move of his London (the e7 pawn shuts the f8 bishop in: no check on b4) */
function sysC4(op,fen,san){if(op!=='london'||sdSan(san)!=='c4')return false;var c=new Chess(fen),a=c.get('f5'),b=c.get('e7');return !!(a&&a.type==='b'&&a.color==='b'&&b&&b.type==='p'&&b.color==='b')}
function sysIsSys(op,fen,san){if(sysC4(op,fen,san))return true;var m=new Chess(fen).move(san,{sloppy:true});return !!m&&(SYSMV[op]||[]).indexOf(m.from+m.to)>=0}
function sysPawns(x){x=Math.max(.5,Math.round(x*2)/2);return x<=1?t('sysPawn1'):t('sysPawnN',String(x).replace('.',LANG==='es'?',':'.'))}
function loadSys(op,k){var r=sysRows(op)[k],o=REP[op];if(!r||!o){skip();return}var key=sysKey(op,k);seenPuz(key);
  var fen=r[0],me=new Chess(fen).turn(),flip=me==='b',ok=r[4].map(sdSan),alt=(r[5]||[]).map(sdSan),x=r[3]==='x',tries=0,tok={};cur.fen=fen;cur.sys=tok;cur.gmv=r[6];warmLook(fen);
  setBar(null,false);B.locked=true;
  $('prompt').innerHTML='<div class="op">'+kindPill('rep',esc(t('sysT')+' · '+tt(o.name)))+'</div><div class="bigq">'+t('sysQ','<b class="mono">'+(me==='w'?'…':'')+esc(r[2])+'</b>')+'</div>';
  setBtns({show:true});
  var cl=function(L){return L?L.map(function(x){return String(x).replace(/^\d+\.+/,'')}).filter(Boolean):L},lines=r[10]||null,best=lines&&lines[0]?cl(lines[0]):[r[4][0]],badL=lines&&lines[1]?cl(lines[1]):null;
  var SW=null,why=function(mv,good){var g=$('guide'),tx=good&&SW?[SW.w.tx]:[];   /* v528: SW = his own move, outside the stored ones: what it does, first */
    if(x&&r[7]){var tb=null;try{tb=teachBad(fen,r[7][0],badL?badL.slice(1):[],me)}catch(e){}
      tx.push(tb&&tb.txt?'<b>'+t('sysCon','<span class="mono">'+esc(r[7][0])+'</span>')+':</b> '+tb.txt:t('sysLoss','<b class="mono">'+esc(r[7][0])+'</b>',sysPawns(r[7][1])))}
    var nb=tx.length,gw=null;try{gw=lnW(teachWin(fen,best,me))}catch(e){}
    if(!x){var oth=ok.filter(function(a){return a!==sdSan(mv||'')});if(oth.length)tx.push(t('sysAlsoN',oth.map(function(a){return '<b class="mono">'+esc(a)+'</b>'}).join(', ')))}
    if(r[6]){var hs=sdSan(r[6]);tx.push(ok.indexOf(hs)>=0||alt.indexOf(hs)>=0?t('sysGameOk','<b class="mono">'+esc(r[6])+'</b>'):t('sysGame','<b class="mono">'+esc(r[6])+'</b>'))}
    if(!x&&good){var sm=mv&&sdSan(mv)===sdSan(best[0]);hisFirst(fen,mv,[{lab:mv||best[0],c:'ok',moves:sm?best:[mv||best[0]],why:tx.join(' '),arrows:cur.syAr}],function(l){explain({fen:fen,me:me,flip:flip,i:0,auto:0,lines:l})});return}
    var LL=[{lab:best[0],c:'ok',moves:best,why:[gw?gw.h:''].concat(tx.slice(nb)).filter(Boolean).join(' '),why2:tx.slice(0,nb).concat(tx.slice(nb)).join(' '),arrows:cur.syAr}];if(badL)LL.push({lab:badL[0],c:'bad',moves:badL,why:tx.slice(0,nb).join(' '),arrows:cur.syAr});
    if(good){hisFirst(fen,mv,LL,function(l){explain({fen:fen,me:me,flip:flip,i:0,auto:0,lines:l})});return}
    if(SW&&mv){var tbw=null;try{tbw=SW.w.tx?null:lnW(teachBad(fen,mv,SW.l.slice(1),me))}catch(e){}LL.unshift({lab:mv,c:'bad',moves:SW.l,why:SW.w.tx||(tbw?tbw.h:''),arrows:[arrowFor(fen,mv,'#8D857D')].filter(Boolean)})}
    explain({fen:fen,me:me,flip:flip,i:badL&&mv&&sdSan(mv)===sdSan(badL[0])?1:0,auto:2,lines:LL})};
  var fin=function(good,head,mv){if(cur.sys!==tok)return;B.locked=true;B.onMove=null;
    if(!good&&canHold(mv)){var sg=S.ideas[key]||(S.ideas[key]={box:0,due:0});gradeObj(sg,false);if(!cur.re)sg.last=0;var sm0=mv&&badL&&sdSan(mv)===sdSan(badL[0]);
      holdItem({fen:fen,prev:r[1],last:r[2],me:me,flip:flip,his:mv||null,line:SW&&mv?SW.l.slice(1):sm0?badL.slice(1):null,head:mv&&x&&sysIsSys(op,fen,mv)?'✗ '+t('hdSys','<b class="mono">'+esc(mv)+'</b>'):null,why:sm0&&!teachBad(fen,mv,badL.slice(1),me)?t('sysLoss','<b class="mono">'+esc(mv)+'</b>',sysPawns(r[7][1])):null,ea:SW&&SW.e?SW.e.a:null,eb:SW&&SW.e?SW.e.b:null,best:r[4][0],reveal:function(){fin(false,head,mv)}});return}
    HOLD.pc=null;setBoard(fen,flip,r[2],r[1]);B.locked=true;
    var ars=[],a1=arrowFor(fen,good&&mv?mv:r[4][0],'#2C8A57');if(a1)ars.push(a1);
    if(!good&&mv&&sdSan(mv)!==sdSan(r[4][0])){var a3=arrowFor(fen,mv,'#8D857D');if(a3)ars.push(a3)}
    if(x&&r[7]&&(!good||!mv)){var a2=arrowFor(fen,r[7][0],'#B4202F');if(a2&&(!mv||sdSan(mv)===sdSan(r[7][0])))ars.push(a2)}
    B.arrows=ars;cur.syAr=ars;drawBoard();
    var st=S.ideas[key]||(S.ideas[key]={box:0,due:0});gradeObj(st,good&&cur.first);if(!cur.re)st.last=good&&cur.first?1:0;
    $('fb').className='feedback '+(good?'good':'bad');$('fb').innerHTML=good&&mv?head.replace(/^✓ /,'✓ <b class="mono">'+esc(mv)+'</b>. '):head;itemDone(good&&cur.first);why(mv,good)};
  oppMoveIn(r[1],r[2],fen,flip,function(){if(cur.sys!==tok)return;B.locked=false;
    B.onMove=function(mv){var a=sdSan(mv.san),isS=sysIsSys(op,fen,mv.san);
      if(ok.indexOf(a)>=0){fin(true,x?t('sysOkX'):sysC4(op,fen,mv.san)?t('sysOkC4'):(isS?t('sysOkN'):t('sysOkAlt')),mv.san);return}
      if(!x&&alt.indexOf(a)>=0){fin(true,t('sysOkAlt'),mv.san);return}
      if(x&&isS){cur.first=false;fin(false,t('sysBadX','<b class="mono">'+esc(mv.san)+'</b>','<b class="mono">'+esc(r[4][0])+'</b>'),mv.san);return}
      /* any other move: the phone's engine decides (same look before/after, < 5 win-% lost = fine) */
      B.locked=true;B.onMove=null;var f1=B.chess.fen();$('fb').className='feedback';$('fb').textContent=t('sysChk');
      liveBA(fen,f1).then(function(v){if(cur.sys!==tok)return;var d=v&&v.b!=null&&v.a!=null?wp(v.b)-wp(v.a):99;
        if(d<5){fin(true,isS?t('sysOkN'):t('sysOkAlt'),mv.san);return}
        if(v&&v.a!=null&&v.b!=null){var L1=[mv.san].concat((v.pv||[]).slice(0,7));SW={w:badWhy(fen,mv.san,L1,v,me,best),l:L1,e:v};if(SW.w.soft){fin(true,SW.w.head,mv.san);return}cur.first=false;fin(false,SW.w.head,mv.san);return}
        cur.first=false;fin(false,x?t('sysBad','<b class="mono">'+esc(r[4][0])+'</b>'):t('sysBadN','<b class="mono">'+esc(r[4][0])+'</b>'),mv.san)})}});
  cur.show=function(){cur.first=false;fin(false,t('sysWas','<b class="mono">'+esc(r[4][0])+'</b>'))};
}
/* ---------- repertoire screen ---------- */
var repTab='london';
/* folded sections (Repertorio sections, Aprender units): open state kept while the app is open */
var FOLD={};
function foldWire(root){root.querySelectorAll('[data-tg]').forEach(function(b){b.onclick=function(ev){ev.stopPropagation();var k=b.getAttribute('data-tg');FOLD[k]=!FOLD[k];
  var sec=b.closest('.pfam,.unit'),box=sec&&sec.querySelector('.plines');if(box)box.hidden=!FOLD[k];
  var c=b.querySelector('.chev');if(c)c.textContent=FOLD[k]?'▴':'▾';if(b.classList.contains('stog')){b.textContent=FOLD[k]?t('hideLines'):t('seeLines',box?box.querySelectorAll('.lrow').length:0);b.classList.toggle('open',!!FOLD[k])}}})}
/* Nov 29 ("openings like a real app: White / Black; tap London and see how it looks, and a button to learn it — this is not a web page
   anymore"): #rep = hub with a segmented White | Black and one card per opening (its typical position as a board, lines learned),
   #rep/<op> = that opening's page (big board, one line about it, Aprender la apertura, Repasar · Ejercicios · ¿Qué variante?, sections) */
var repSide=(function(){try{return localStorage.getItem('taller-aperturas.side')||'w'}catch(e){return 'w'}})();
var OPSIG={london:['d4','d5','Bf4','Nf6','e3','e6','Nf3','c5','c3','Nc6','Nbd2','Be7','Bd3'],caro:['e4','c6','d4','d5'],slav:['d4','d5','c4','c6']};
function opSig(op){var c=new Chess(),last=null;(OPSIG[op]||[]).forEach(function(m){var x=c.move(m);if(x)last=x});return {fen:c.fen(),last:last}}
function opSideOf(op){return REP[op].side==='b'?'b':'w'}
function opProg(op){var seq=linePath(op),d=seq.filter(function(i){return pathDone(op,i)}).length;return {d:d,n:seq.length}}
function opNextLearn(op){var seq=linePath(op),i=seq.filter(function(x){return !pathDone(op,x)})[0];if(i==null)return null;if(corePath(op))return agrFirst(op,seq.filter(function(x){return !pathDone(op,x)}));
  var g=planOf(op,i),grp=g?g.g.filter(function(x){return seq.indexOf(x)>=0}):seq.filter(function(x){return !planOf(op,x)});
  return grp.filter(function(x){return !pathDone(op,x)})}
function renderRepHub(){
  $('s-rep').classList.remove('isop');
  $('repTabs').innerHTML=['w','b'].map(function(sd){return '<button class="tab" role="tab" aria-selected="'+(sd===repSide)+'" data-side="'+sd+'">'+t(sd==='w'?'sideW':'sideB')+'</button>'}).join('');
  $('repTabs').querySelectorAll('button').forEach(function(b){b.onclick=function(){repSide=b.getAttribute('data-side');try{localStorage.setItem('taller-aperturas.side',repSide)}catch(e){}renderRepHub()}});
  var html=Object.keys(REP).filter(function(k){return opSideOf(k)===repSide}).map(function(k){var sg=opSig(k),pr=opProg(k);
    return '<button class="opcard" type="button" data-op="'+k+'">'+miniBoard(sg.fen,opSideOf(k)==='b',sg.last,'mini opb')+'<span class="optx"><b>'+esc(t('opT_'+k))+'</b><small>'+esc(t('opS_'+k))+'</small>'+
      '<span class="opbar"><span style="width:'+(pr.n?Math.round(pr.d/pr.n*100):0)+'%"></span></span><small>'+t('opLines',pr.d,pr.n)+'</small></span><span class="chev">›</span></button>'}).join('');
  html+='<details class="repmap"><summary>'+t('mapT')+'</summary><div class="mapg">'+['mapW','mapE4','mapD4','mapOther'].map(function(k){return '<p>'+t(k)+'</p>'}).join('')+'<p class="small">'+t('mapWhy')+'</p></div></details>';
  html+='<button class="link resetall" type="button" id="bRepResetAll">↺ '+t('repResetAll')+'</button>';   /* Dec 1 ("a button to start all the openings over") */
  $('repCards').innerHTML=html;
  $('repCards').querySelectorAll('[data-op]').forEach(function(b){b.onclick=function(){go('rep/'+b.getAttribute('data-op'))}});
  $('bRepResetAll').onclick=function(){if(!confirm(t('repResetQ')))return;var tn=now();S.pathReset=S.pathReset||{};
    Object.keys(REP).forEach(function(op){(window.OPLAN&&OPLAN[op]?OPLAN[op].groups:[]).forEach(function(g){S.pathReset[op+':'+g.k]=tn});S.pathReset[op+':other']=tn});save();renderRepHub()};
}
function renderRep(op){
  if(!op||!REP[op]){renderRepHub();return}
  repTab=op;repSide=opSideOf(op);$('s-rep').classList.add('isop');
  var sg=opSig(op),OS0=window.OSTATS?osLive(op):null,nl=opNextLearn(op);
  $('repHead').innerHTML='<button class="opback" type="button" aria-label="Volver">‹</button><h2>'+esc(t('opT_'+op))+'</h2><span></span>';
  $('repHead').querySelector('.opback').onclick=function(){go('rep')};
  $('repHero').innerHTML=miniBoard(sg.fen,opSideOf(op)==='b',sg.last,'mini opbig')+'<p class="opsub">'+esc(t('opS_'+op))+'</p><p class="opdesc">'+esc(t('opD_'+op))+'</p>'+(OS0&&wdl(OS0.all).n?'<p class="opst">'+wdlHtml(OS0.all)+'</p>':'');
  $('bRepLearn').textContent=t(nl?'opLearn':'opReview');
  $('bRepLearn').onclick=function(){if(nl)startSession(sectionItems(op,nl),'rep');else $('bRepGo').onclick()};
  $('bRepGo').hidden=!nl;
  var bs=$('bRepSys');if(bs){bs.hidden=!sysRows(op).length;bs.textContent=t('sysBtn');bs.onclick=function(){sysSession(op)}}
  var ba=$('bRepAtq');if(ba){ba.hidden=!gamRows(ATQOP[op]).length;ba.textContent=t('aqBtn');ba.onclick=function(){atqSession(op)}}
  ['bRepGam','bRepGam2','bRepGam3'].forEach(function(id,j){var bg=$(id),gk=(GAMOP[op]||[])[j];if(!bg)return;if(!gk||!gamRows(gk).length)gk=null;bg.hidden=!gk;bg.textContent=gk?gamTx(gk,'btn','gamBtn'):'';bg.onclick=function(){gamSession(gk)}});
  var ls=repLines(repTab);
  var row=function(x){var st=x.st,lab=!st?t('repNew'):st.box>=3?t('repOkS'):lineDue(x)?t('repDue'):'';
    var kind=x.l.gam?'<span class="pill mist">'+t('kindGam')+'</span> ':x.l.kind==='trap'?'<span class="pill blun">'+t('kindTrap')+'</span> ':x.l.kind==='punish'?'<span class="pill good">'+t('kindPunish')+'</span> ':x.l.surprise?'<span class="pill mist">'+t('kindSurprise')+'</span> ':'';
    var ls0=OS&&OS.lines[String(x.i)],sub=ls0&&wdl(ls0.all).n>=2?wdlHtml(ls0.all,1):x.l.kind==='game'&&x.l.stat?t('repStat',x.l.stat.n,Math.round(x.l.stat.score*x.l.stat.n)):'';
    var e=lineEnd(x.l);
    return '<button class="lrow rrow" data-i="'+x.i+'"><span class="dotst '+(!st?'new':st.box>=3?'ok':lineDue(x)?'due':'')+'"></span><span class="thumb" data-thumb="'+x.i+'">'+miniBoard(e.fen,REP[x.op].side==='b',e.last)+'</span><span class="lname">'+kind+esc(tt(x.l.name))+
      (sub?'<span class="small">'+sub+'</span>':'')+'</span><span class="small">'+lab+'</span></button>'};
  /* Nov 23 ("I don't want to feel I have to learn 20 openings… help me see the connection"): lines grouped by PLAN —
     one plan per family, every line under it is another road to it */
  var OP=window.OPLAN&&OPLAN[repTab],byI={},used={},html='';ls.forEach(function(x){byI[x.i]=x});
  var OS=window.OSTATS?osLive(repTab):null,best=null,worst=null;
  if(OS){
    Object.keys(OS.groups).forEach(function(k){var x=wdl(OS.groups[k].all);if(x.n<5)return;if(!best||x.pct>best.p)best={k:k,p:x.pct};if(!worst||x.pct<worst.p)worst={k:k,p:x.pct}})}
  (OP?OP.groups:[]).forEach(function(g){var xs=g.g.map(function(i){return byI[i]}).filter(Boolean);if(!xs.length)return;xs.forEach(function(x){used[x.i]=1});
    /* Nov 24 ("a path per section, not one big 2 of 36"): each plan group has its own dots and its own Continue */
    var gi=xs.map(function(x){return x.i}),gnow=gi.filter(function(i){return !pathDone(repTab,i)})[0];if(gnow==null)gnow=gi.filter(function(i){return (S.rep[lineId(repTab,i)].due||0)<=now()})[0];if(gnow==null)gnow=gi[0];
    var gdone=gi.filter(function(i){return pathDone(repTab,i)}).length;
    var gs=OS&&OS.groups[g.k];
    html+='<section class="pfam"><div class="pfh"><h3 class="rgroup">'+esc(tt(g.t))+'</h3>'+(gs?'<p>'+wdlHtml(gs.all)+(best&&best.k===g.k&&best!==worst?' <span class="pill good">'+t('secBest')+'</span>':'')+(worst&&worst.k===g.k&&best!==worst?' <span class="pill blun">'+t('secWorst')+'</span>':'')+'</p>':'')+'<p class="og">'+esc(tt(g.goal))+'</p>'+
      '<div class="pathdots">'+gi.map(function(i){return '<span class="pd '+(i===gnow?'now':pathDone(repTab,i)?'ok':'')+'"></span>'}).join('')+'<span class="small">'+gdone+'/'+gi.length+'</span></div>'+
      '<button class="btn primary sgo" type="button" data-sg="'+gnow+'" data-sgl="'+(function(){var k0=gi.indexOf(gnow),rest=gi.slice(k0).filter(function(i){return !pathDone(repTab,i)});return (rest.length?rest:gi.slice(k0)).join(',')})()+'">'+t(gdone?'pathGo':'pathStart')+'</button>'+(gdone?'<button class="btn sreset" type="button" data-sr="'+g.k+'" data-srl="'+gi.join(',')+'">↺ '+t('pathReset')+'</button>':'')+
      (g.vid||[]).map(vidBtn).join(' ')+'<button class="btn stog'+(FOLD[repTab+':'+g.k]?' open':'')+'" type="button" data-tg="'+repTab+':'+g.k+'">'+(FOLD[repTab+':'+g.k]?t('hideLines'):t('seeLines',xs.length))+'</button></div><div class="plines"'+(FOLD[repTab+':'+g.k]?'':' hidden')+'>'+xs.map(row).join('')+'</div></section>'});
  var rest=ls.filter(function(x){return !used[x.i]});if(rest.length)html+='<section class="pfam"><div class="pfh"><h3 class="rgroup">'+t('repOther')+'</h3><button class="btn stog" type="button" data-tg="'+repTab+':_rest">'+t('seeLines',rest.length)+'</button></div><div class="plines"'+(FOLD[repTab+':_rest']?'':' hidden')+'>'+rest.map(row).join('')+'</div></section>';
  /* Nov 24 ("I'm confused: which defense do I use against what?"): one small map on top, the same in every tab */
  /* Dec 1: the general plan of the opening, then the essential lines as one path; the sections (all lines) fold under "Más líneas" */
  var sys=OP&&OP.sys,L2=function(a){return '<ul>'+(a[LANG]||a.es).map(function(x){return '<li>'+chessLinks(esc(x))+'</li>'}).join('')+'</ul>'};
  var planH=sys?'<section class="pfam opsys"><h3 class="rgroup">'+t('sysT')+'</h3><p>'+chessLinks(esc(tt(sys.goal)))+'</p>'+
    '<details open><summary>'+t('sysSetup')+'</summary>'+L2(sys.setup)+'</details><details><summary>'+t('sysAfter')+'</summary>'+L2(sys.after)+'</details>'+
    '<details><summary>'+t('sysAvoid')+'</summary>'+L2(sys.avoid)+'</details><details><summary>'+t('sysStuck')+'</summary>'+L2(sys.stuck)+'</details></section>':'';
  var cp=corePath(repTab),coreH='';
  if(cp&&cp.length){var cnow=cp.filter(function(i){return !pathDone(repTab,i)})[0],cd=cp.filter(function(i){return pathDone(repTab,i)}).length,crest=cp.filter(function(i){return !pathDone(repTab,i)});
    coreH='<section class="pfam opcore"><div class="pfh"><h3 class="rgroup">'+t('coreT')+'</h3><p class="og">'+t('coreSub',cp.length)+'</p>'+
      '<div class="pathdots">'+cp.map(function(i){return '<span class="pd '+(i===cnow?'now':pathDone(repTab,i)?'ok':'')+'"></span>'}).join('')+'<span class="small">'+cd+'/'+cp.length+'</span></div>'+
      '<button class="btn primary sgo" type="button" data-sg="'+(cnow!=null?cnow:cp[0])+'" data-sgl="'+(crest.length?crest:cp).join(',')+'">'+t(cd?'pathGo':'pathStart')+'</button></div>'+
      '<div class="plines">'+cp.map(function(i){return byI[i]}).filter(Boolean).map(row).join('')+'</div></section>'}
  planH='';   /* later the same day ("too much notation on the opening page — explanations while I practise; the page should just show the openings"): the plan card is gone from the page; the plan lives in practice (line intro, 🧭 Plan, the cards under the board) */
  $('repList').innerHTML=planH+coreH+(cp?'<details class="moresecs"><summary>'+t('moreLines')+'</summary><p class="sect">'+t('opSects')+'</p>'+html+'</details>':'<p class="sect">'+t('opSects')+'</p>'+html);
  /* Nov 24 ("I finished the first line and it sent me home; the bar said 1 of 1"): Continue starts a session with ALL remaining lines of the section.
     Then ("before it counts as learned I need exercises on each line, and at the end a summary of all of them"): after each line come 2 position
     exercises from THAT line, and the section ends with a mixed review (one position per line + the section's concept questions). */
  $('repList').querySelectorAll('[data-sg]').forEach(function(b){b.onclick=function(ev){ev.stopPropagation();startSession(sectionItems(repTab,(b.getAttribute('data-sgl')||b.getAttribute('data-sg')).split(',').map(Number)),'rep')}});
  foldWire($('repList'));
  /* Nov 30 ("I wanted to start the opening over and it took me to the openings home"): renderRep() without the opening drew the hub.
     Start over = reset the section AND begin it from its first line now; ✕ / the end of the session comes back to this opening */
  $('repList').querySelectorAll('[data-sr]').forEach(function(b){b.onclick=function(ev){ev.stopPropagation();S.pathReset=S.pathReset||{};S.pathReset[repTab+':'+b.getAttribute('data-sr')]=now();save();
    var L=(b.getAttribute('data-srl')||'').split(',').filter(function(x){return x!==''}).map(Number);if(L.length){startSession(sectionItems(repTab,L),'rep')}else renderRep(repTab)}});
  $('repList').querySelectorAll('.lrow').forEach(function(b){b.onclick=function(ev){var i=+b.getAttribute('data-i');
    { /* tap a line: open a bigger preview right under it, with the moves and a button to practise it */
      var nx=b.nextElementSibling;if(nx&&nx.classList.contains('rprev')){nx.remove();return}
      $('repList').querySelectorAll('.rprev').forEach(function(x){x.remove()});
      var l=REP[repTab].lines[i],e=lineEnd(l),d=document.createElement('div');d.className='rprev';
      d.innerHTML=miniBoard(e.fen,REP[repTab].side==='b',e.last,'mini big')+'<p><button class="btn" type="button" data-w="1">👀 '+t('watchBtn')+'</button></p>'+(planOf(repTab,i)?'<p class="og">🧭 '+esc(tt(planOf(repTab,i).goal))+'</p>':'')+vidBtn(l.video)+' <button class="btn primary" type="button" data-pl="1">'+t('repPlayThis')+'</button>';
      d.querySelector('[data-pl]').onclick=function(){startSession([{t:'line',op:repTab,i:i}],'rep')};d.querySelector('[data-w]').onclick=function(){startSession([{t:'line',op:repTab,i:i,watch:1}],'rep')};if(d.querySelector('[data-pv]'))d.querySelector('[data-pv]').onclick=function(){planGo(repTab,planOf(repTab,i).k)};b.after(d);d.scrollIntoView({block:'nearest',behavior:'smooth'})}}});
  $('repList').querySelectorAll('[data-pk]').forEach(function(b){b.onclick=function(ev){ev.stopPropagation();planGo(repTab,b.getAttribute('data-pk'))}});
  $('bRepGo').textContent=t('repGo');$('bRepQuiz').textContent=t('repQuizS');
}
$('bRepEx')&&($('bRepEx').onclick=function(){var a=lposItems(repTab,null,12),q=oqPick(repTab,2);if(q[0])a.splice(4,0,q[0]);if(q[1])a.splice(9,0,q[1]);startSession(a,'rep')});
$('bRepQuiz').onclick=function(){
  var ls=repLines(repTab),s=ls.filter(function(x){return !!x.st});if(s.length<2)s=ls;
  startSession(s.sort(function(){return Math.random()-.5}).slice(0,5).map(function(x){return {t:'name',op:x.op,i:x.i}}),'rep');
};
$('bRepGo').onclick=function(){
  var ls=repLines(repTab).sort(function(a,b){var ad=lineDue(a)?0:1,bd=lineDue(b)?0:1;return ad-bd||((a.st&&a.st.box||0)-(b.st&&b.st.box||0))});
  startSession(ls.slice(0,5).map(function(x){return {t:'line',op:x.op,i:x.i}}),'rep');
};

/* ---------- mistakes / punish: straight into 10 exercises, no lists ---------- */
/* Nov 19: the tiles run through the WHOLE list — due cards first, then the rest (not seen in the last 20 h, shuffled), then the recent ones.
   He stops with ✕ whenever he wants; every 10 right answers a small 🎉 note. */
function quickSession(kind,rev){
  /* Nov 25: only HIS cards (the Nov 23 bank puzzles after them confused him: "these are not my mistakes"). Unsolved first; if none, due reviews. */
  var st=tileState(kind),L=rev?st.rev:st.now;
  if(!L.length){startSession([{t:'msg',k:kind==='punish'?'noPun':'noMine',kind:kind,n:''}],kind);X.back='learn';return}
  startSession(L.map(function(c){return {t:'card',id:c.id}}),kind);X.back='learn';X.endless=true;
}

/* ---------- fundamentals: coordinates, notation, concept quiz ---------- */
var FILES='abcdefgh';
function rndSq(){return FILES[Math.floor(Math.random()*8)]+(1+Math.floor(Math.random()*8))}
function fundById(id){return FUND.filter(function(f){return f.id===id})[0]}
function quizById(id){return QUIZ.concat(VOCAB,window.OQUIZ||[]).filter(function(q){return q.id===id})[0]}
/* Nov 24: one opening concept question (due first, then never seen) */
function oqPick(op,n){var L=(window.OQUIZ||[]).filter(function(q){return !op||q.op===op});return freshFirst(L.filter(function(q){var s=S.quiz[q.id];return !s||(s.due||0)<=now()}),function(q){return 'oq:'+q.id}).slice(0,n||1).map(function(q){return {t:'quiz',id:q.id}})}
function fundItems(id){
  var o=[];if(!S.seenLesson['f_'+id]&&/^(coord|sqname|nota|flash|judge|quiz)$/.test(id))o.push({t:'ftheory',f:id});   /* the others say it in their intro card */
  if(id==='quiz'){var qs=QUIZ.filter(function(q){var s=S.quiz[q.id];return !s||(s.due||0)<=now()});if(qs.length<3)qs=QUIZ.slice();
    return o.concat(qs.slice(0,8).map(function(q){return {t:'quiz',id:q.id}}))}
  if(id==='keep')return o.concat([{t:'keep'}]);
  if(id==='flash'||id==='rush'||id==='defend'||id==='game'||id==='calc'||id==='judge'||id==='convfast'||id==='trade'||id==='safe'||id==='free'||id==='how'||id==='want')return o.concat([{t:'drill',f:id,n:id==='safe'||id==='free'?12:id==='how'?8:id==='want'?10:undefined}]);
  return o.concat([{t:'drill',f:id},{t:'drill',f:id},{t:'drill',f:id}]);
}
function loadFTheory(f){
  S.seenLesson['f_'+f.id]=1;save();setBar(null,false);$('boardwrap').hidden=true;
  $('prompt').innerHTML=tpHTML(tt(f.t),[],theoryPoints(f.body),{ul:1});
  setBtns({next:true});cur.answered=true;
}
function loadQuiz(q){
  cur.quiz=q;setBar(null,false);$('boardwrap').hidden=true;
  if(q.op&&q.g&&window.OPLAN&&OPLAN[q.op]){var gq=OPLAN[q.op].groups.filter(function(x){return x.k===q.g})[0],li=gq&&gq.g.filter(function(i){return REP[q.op].lines[i]&&!REP[q.op].lines[i].off})[0];
    if(q.fen){$('boardwrap').hidden=false;setBoard(q.fen,REP[q.op].side==='b');B.locked=true;B.onMove=null;seenPuz('oq:'+q.id)}
    else if(li!=null){var le=lineEnd(REP[q.op].lines[li]);$('boardwrap').hidden=false;setBoard(le.fen,REP[q.op].side==='b',le.last?le.last.san:null,fenOf(REP[q.op].lines[li].moves.slice(0,-1)));B.locked=true;B.onMove=null}seenPuz('oq:'+q.id)}
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',q.sp?t('sBtn'):q.id.indexOf('v_')===0?t('vocabT'):q.op?t('oqT')+' · '+esc(tt(REP[q.op].name)):t('unitFund'))+'</div><h3 class="ideaT">'+chessLinks(esc(tt(q.q)))+'</h3>';
  var ch=$('choices');ch.hidden=false;var order=tt(q.o).map(function(_,i){return i}).sort(function(){return Math.random()-.5});
  ch.innerHTML=order.map(function(i){return '<button class="btn opt" data-i="'+i+'">'+esc(tt(q.o)[i])+'</button>'}).join('');
  ch.querySelectorAll('button').forEach(function(b){b.onclick=function(){if(cur.answered)return;var i=+b.getAttribute('data-i'),ok=i===q.a;
    b.classList.add(ok?'okb':'badb');if(!ok)ch.querySelector('[data-i="'+q.a+'"]').classList.add('okb');
    if($('boardwrap').hidden&&!ch.querySelector('.qagain')){var qa=document.createElement('p');qa.className='qagain';qa.textContent=tt(q.q);ch.insertBefore(qa,ch.firstChild)}   /* Dec 16: the question stays in view (the phone slot shows only the verdict) */
    var s=S.quiz[q.id]||(S.quiz[q.id]={box:0,due:0});gradeObj(s,ok);
    $('fb').className='feedback '+(ok?'good':'bad');if(q.op||q.sp){$('fb').innerHTML=(ok?'✓ ':'✗ ')+chessLinks(esc(tt(q.w)))}else{$('fb').textContent=ok?'✓':'✗';showWhy([esc(tt(q.w))])}itemDone(ok);setBtns({next:true});
    if(!$('boardwrap').hidden)ch.querySelectorAll('.opt').forEach(function(x){if(!x.classList.contains('okb')&&!x.classList.contains('badb'))x.hidden=true})}});   /* with a board: only the right (and his) answer stay, so nothing slides under the Siguiente bar */
  setBtns({});
}
/* a drill = one timed round */
function mmss(sec){sec=Math.max(0,Math.round(sec));return Math.floor(sec/60)+':'+('0'+sec%60).slice(-2)}
var DCLK={tok:0,left:0,onOut:null,run:false};
/* Dec 15 ("the clock is my big problem — the mate exercises have no clock, and many others don't"): puzzles (course, Ver el mate, bank),
   his mistake / punish cards, opening positions, opening punish and after-the-book positions now run the drill clock. Per kind a ladder
   S.tclk[k].sec: right on the first try using ≤ half the clock → −2 s (floor), time out → +3 s (cap); puzzles get +50 % per extra move of his.
   At 0:00 it counts as a miss (like a flag): the answer is shown (the Respuesta button's path) with "⏱ Tiempo". Plans stay untimed. */
/* Dec 16 ("when it's an exercise in the plans section, maybe I should have time too, I should think faster"): Aprende planes positions
   (now / not yet, trade yes / no, find the plan move) run the clock too; theory and the review questions stay untimed. */
/* Dec 16, later ("if I answer everything right, it can keep going down — some have 30 or 45 seconds"): lower starts (30 s), lower floors,
   and EVERY right first-try answer takes time off: −4 s if he used ≤ 1/3 of the clock, −2 s if ≤ 60 %, −1 s otherwise. Stored clocks
   above the new start are brought down once (st.v2). */
var TCLK={puz:[30,10,60],card:[30,12,60],open:[15,5,25],mid:[30,12,60],plan:[30,20,60],line:[10,4,15],mist:[30,20,45]};
/* Dec 16 (his screenshot of line practice: "No veo tiempo"): a line he has already practised runs a visible clock on EACH of his book
   moves (S.tclk.line, 10 s to start). 0:00 = it counts as a mistake (the line must be replayed clean) and the teal arrow shows the move.
   Line clean with a median ≤ half the clock → −1 s (floor 4); a timeout → +2 s (cap 15). New lines (first play after the demo) and the
   learn-in-parts mode stay untimed. */
function repClk(R){if(!R||!R.timed)return;if(!R.book||R.stopAt){dclkStop();return}
  var sec=tclkSt('line').sec;dclkStart(sec,function(){
    if(!cur||cur.rep!==R||!R.book||B.locked||B.chess.turn()!==R.side||(typeof EXP!=='undefined'&&EXP))return;
    R.tout=true;R.miss=R.miss||{};   /* Dec 18: a timeout shows the move but is not a mistake (the line is not replayed for it) */
    R.miss[R.ply]=(R.miss[R.ply]||0)+1;if(R.t0){(R.ts=R.ts||[]).push((now()-R.t0)/1000)}R.t0=0;
    var want=R.l.moves[R.ply],ar=arrowFor(B.chess.fen(),want,'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();
    $('fb').className='feedback bad';$('fb').innerHTML='<b class="tout">⏱ '+t('tclkOut')+'</b> '+t('repTimeOut','<b class="mono">'+esc(want)+'</b>')})}
function tclkSt(k){S.tclk=S.tclk||{};var d=TCLK[k];if(!S.tclk[k]||!S.tclk[k].sec)S.tclk[k]={sec:d[0],n:0};var st=S.tclk[k];if(!st.v2){st.v2=1;if(st.sec>d[0])st.sec=d[0]}if(st.sec<d[1])st.sec=d[1];return st}   /* Dec 18: a raised floor applies at once (plan 12 → 20 s) */
function thinkStart(k,moves){if(!TCLK[k]||!cur||cur.re||cur.answered||$('trBody').hidden)return;var st=tclkSt(k),sec=Math.round(st.sec*(1+.5*((moves||1)-1)));
  cur.tk={k:k,sec:sec,c0:cur};dclkStart(sec,function(){var T=cur&&cur.tk;if(!T||T.c0!==cur||cur.answered)return;T.out=true;cur.first=false;
    try{if(cur.sd&&!cur.sd.picked)sdPick(cur.sd.r[2]==='now'?'not':'now');else if(cur.td&&!cur.td.picked)tdPick(cur.td.r[2]==='now'?'not':'now');else if(cur.puz){$('fb').className='feedback bad';$('fb').innerHTML='⏱ '+t('hdTime');return}else{HOLD.tm=1;try{$('bShow').onclick()}finally{HOLD.tm=0}if(cur.held||HOLD.say||cur.tSaid)return}}catch(e){}later(function(){if(cur&&cur.tk===T){var fb=$('fb');if(fb&&fb.innerHTML.indexOf('⏱')<0)fb.innerHTML='<b class="tout">⏱ '+t('tclkOut')+'</b> '+fb.innerHTML}},60)})}
function thinkDone(ok){var T=cur&&cur.tk;if(!T||T.done)return;T.done=true;var st=tclkSt(T.k),d=TCLK[T.k],used=T.sec-DCLK.left/1000;
  if(T.out)st.sec=Math.min(d[2],st.sec+3);else if(ok&&cur.first)st.sec=Math.max(d[1],st.sec-(used<=T.sec/3?4:used<=T.sec*.6?2:1));st.n=(st.n||0)+1;dclkStop();
  if(T.out)later(function(){var fb=$('fb');if(fb&&cur&&cur.tk===T&&!cur.held&&!cur.puz&&!cur.tSaid&&!cur.re&&fb.innerHTML.indexOf('⏱')<0)fb.innerHTML='<b class="tout">⏱ '+t('tclkOut')+'</b> '+fb.innerHTML},80)}
/* Dec 26 (his voice call: "make the clock go orange when it has been more than 8 seconds… if I play 5 minutes maybe 6 seconds, if I play 10 minutes
   more time; with the bot and with the exercises, unless the exercise has less than that and turns red first"): the colour = the time spent on
   THIS move. Orange after DCLK.pace: 8 s in every exercise; in a game with one clock for the whole game, base / 37.5 (5 min → 8 s, 10 min → 16 s,
   3 min → 5 s: that pace lasts ~38 moves). Red = under 10 s left, or a really long think (DCLK.red, only the game exercises and the bot).
   It counts clock time, so pauses (free analysis, the opponent's reply) never count. dclkTurn() = a new move of his starts */
var PACE=8;
function movePace(base){return Math.max(2,Math.round(base/37.5))}   /* base = seconds, plus 40 × the increment in a bot game */
function dclkAdd(sec){if(!sec||!DCLK.onOut)return;DCLK.left+=sec*1000;var el=$('dclk'),l=DCLK.left/1000;el.textContent=l>=10?mmss(Math.ceil(l)):'0:0'+l.toFixed(1);el.classList.toggle('low',l<10)}
function dclkTurn(){DCLK.turn=DCLK.left;var el=$('dclk');if(el)el.classList.remove('slow','vslow')}
function dclkStart(sec,onOut,o){if(cur&&cur.re){dclkStop();return}   /* «Otra vez» has no clock */
  DCLK.run=false;DCLK.tok++;DCLK.left=sec*1000;DCLK.onOut=onOut;DCLK.pace=(o&&o.pace)||PACE;DCLK.red=(o&&o.red)||0;dclkTurn();$('dclk').classList.toggle('beat',DCLK.pace>=5);   /* no beats in 1-2 minute games: they would beat on every move */
  var h0=$('dclk').hidden;$('dclk').hidden=false;dclkResume();if(h0)try{fitGuide()}catch(e){}}   /* the clock's row pushes the coach text down: fit it again */
/* Dec 28 ("the next exercise starts with the previous time and resets once it has begun"): while the opponent's move slides in, the clock
   already shows the NEW position's full time, still; dclkStart() then sets it running. Call it when a position that waits for a slide opens */
function dclkReady(sec){var el=$('dclk');if(!el)return;if(!sec||(cur&&cur.re)){dclkStop();return}
  DCLK.run=false;DCLK.tok++;DCLK.onOut=null;DCLK.left=DCLK.turn=sec*1000;el.classList.remove('slow','vslow');el.classList.toggle('low',sec<10);el.textContent=sec>=10?mmss(Math.ceil(sec)):'0:0'+(+sec).toFixed(1);
  var h0=el.hidden;el.hidden=false;if(h0)try{fitGuide()}catch(e){}}
function dclkResume(){if(DCLK.run||!DCLK.onOut)return;DCLK.run=true;var my=++DCLK.tok,t0=now(),l0=DCLK.left,el=$('dclk');
  (function tick(){if(my!==DCLK.tok)return;var left=Math.max(0,(l0-(now()-t0))/1000);DCLK.left=left*1000;
    el.textContent=left>=10?mmss(Math.ceil(left)):'0:0'+left.toFixed(1);var th=DCLK.turn/1000-left,low=left<10,red=!low&&DCLK.red>0&&th>=DCLK.red;el.classList.toggle('low',low);el.classList.toggle('vslow',red);el.classList.toggle('slow',!low&&!red&&th>=DCLK.pace);
    if(left<=0){DCLK.run=false;DCLK.tok++;var f=DCLK.onOut;DCLK.onOut=null;f();return}setTimeout(tick,100)})()}
function dclkPause(){if(!DCLK.run)return;DCLK.run=false;DCLK.tok++;$('dclk').classList.remove('slow','vslow')}
function dclkStop(){DCLK.run=false;DCLK.tok++;DCLK.onOut=null;var el=$('dclk');if(el){el.hidden=true;el.classList.remove('low','slow','vslow')}}
function timeOut(){$('fb').className='feedback bad';$('fb').innerHTML='⏱ '+t('timeOut')}
function loadDrill(id){
  var D=cur.drill={id:id,n:0,ok:0,total:(cur.it&&cur.it.n)||(id==='nota'?6:id==='sqname'?8:10),t0:now()};
  setBar(null,false);boardEl.classList.toggle('nocoords',id!=='nota');
  D.flip=Math.random()<.5;setBtns({});readyGate(tt(fundById(id).t),t('gate_'+id),null,function(){drillNext();
  dclkStart(D.total*(id==='nota'?15:6),function(){if(!cur||cur.drill!==D||D.n>=D.total)return;D.total=D.n;B.onTap=null;B.onMove=null;drillEnd();$('fb').innerHTML='⏱ '+t('timeOut')+' '+$('fb').innerHTML});})
}
function drillHead(){var D=cur.drill,f=fundById(D.id);return '<div class="op">'+kindPill('idea',esc(tt(f.t)))+' <span class="counter">'+(D.n+1)+'/'+D.total+' · ✓ '+D.ok+'</span></div>'}
function drillStep(ok){var D=cur.drill;D.n++;if(ok)D.ok++;if(D.n>=D.total){drillEnd();return}later(drillNext,ok?350:1900)}
function drillNext(){
  var D=cur.drill;$('choices').hidden=true;$('choices').innerHTML='';$('fb').innerHTML='';dclkTurn();
  if(D.id==='coord'){
    if(D.n===5)D.flip=!D.flip;var sq=rndSq();D.sq=sq;
    setBoard('8/8/8/8/8/8/8/8 w - - 0 1',D.flip);
    $('prompt').innerHTML=drillHead()+'<div class="bigq">'+t('tapSq','<b class="mono">'+sq+'</b>')+'</div><p class="small">'+(D.flip?t('blackBottom'):t('whiteBottom'))+'</p>';
    B.locked=false;B.onTap=function(s){B.locked=true;B.marks={};B.marks[sq]='ok';if(s!==sq)B.marks[s]='bad';drawBoard();
      if(s!==sq)$('fb').innerHTML='<span class="mono">'+s+'</span> ≠ <span class="mono">'+sq+'</span>';drillStep(s===sq)};
  }else if(D.id==='sqname'){
    if(D.n===4)D.flip=!D.flip;var q=rndSq(),opts=[q];while(opts.length<4){var x=rndSq();if(opts.indexOf(x)<0)opts.push(x)}opts.sort();
    setBoard('8/8/8/8/8/8/8/8 w - - 0 1',D.flip);B.marks[q]='sel';drawBoard();B.locked=true;
    $('prompt').innerHTML=drillHead()+'<div class="bigq">'+t('nameSq')+'</div><p class="small">'+(D.flip?t('blackBottom'):t('whiteBottom'))+'</p>';
    choices(opts.map(function(o){return [o,o]}),q,function(ok,pick){B.marks={};B.marks[q]='ok';if(!ok)B.marks[pick]='bad';drawBoard();drillStep(ok)});
  }else{ /* nota: alternate "play this move" and "which move was played?" */
    var c=randomPos(),mv=pickMove(c);if(!mv){drillNext();return}var fen=c.fen();
    setBoard(fen,c.turn()==='b');
    if(D.n%2===0){
      $('prompt').innerHTML=drillHead()+'<div class="bigq">'+t('playMv','<b class="mono">'+esc(mv.san)+'</b>')+'</div>';
      B.locked=false;B.onMove=function(m){B.locked=true;var ok=m.san===mv.san;
        if(!ok){B.marks[m.to]='bad';var a=arrowFor(fen,mv.san,'#2C8A57');B.arrows=a?[a]:[];$('fb').innerHTML=t('wasMv','<span class="mono">'+esc(m.san)+'</span>','<span class="mono">'+esc(mv.san)+'</span>')}else B.marks[m.to]='ok';
        drawBoard();drillStep(ok)};
    }else{
      var others=c.moves().filter(function(s){return s!==mv.san}).sort(function(){return Math.random()-.5}).slice(0,3);
      c.move(mv.san);setBoard(c.fen(),c.turn()==='w',mv.san,fen);B.locked=true;
      $('prompt').innerHTML=drillHead()+'<div class="bigq">'+t('whichMv')+'</div><p class="small">'+t('markedMv')+'</p>';
      choices(others.concat([mv.san]).sort().map(function(o){return [o,o]}),mv.san,function(ok){drillStep(ok)});
    }
  }
}
function choices(opts,right,cb){var ch=$('choices');ch.hidden=false;ch.classList.add('grid');
  ch.innerHTML=opts.map(function(o){return '<button class="btn opt mono" data-v="'+esc(o[0])+'">'+esc(o[1])+'</button>'}).join('');
  ch.querySelectorAll('button').forEach(function(b){b.onclick=function(){if(ch.dataset.done)return;ch.dataset.done=1;var v=b.getAttribute('data-v'),ok=v===right;
    b.classList.add(ok?'okb':'badb');if(!ok){var r=ch.querySelector('[data-v="'+right+'"]');if(r)r.classList.add('okb')}cb(ok,v)}});delete ch.dataset.done}
function randomPos(){
  var cs=Object.keys(S.cards).map(function(k){return S.cards[k]}).filter(function(c){return c.line&&c.line.length>=6});
  var line=cs.length?cs[Math.floor(Math.random()*cs.length)].line:[];var c=new Chess();line.forEach(function(s){c.move(s,{sloppy:true})});return c;
}
function pickMove(c){var ms=c.moves({verbose:true});if(!ms.length)return null;
  var pieces=ms.filter(function(m){return m.piece!=='p'}),caps=ms.filter(function(m){return m.captured});
  var pool=Math.random()<.35&&caps.length?caps:Math.random()<.7&&pieces.length?pieces:ms;return pool[Math.floor(Math.random()*pool.length)]}
function drillEnd(){dclkStop();
  var D=cur.drill,sec=Math.round((now()-D.t0)/1000),s=S.drill[D.id]||(S.drill[D.id]={best:0,bestT:0,runs:0});s.runs++;
  var better=D.ok>s.best||(D.ok===s.best&&(!s.bestT||sec<s.bestT));if(better){s.best=D.ok;s.bestT=sec}addTot(D.id,D.ok);save();
  boardEl.classList.remove('nocoords');
  endPage({ok:D.ok,total:D.total,sec:sec,lines:[better&&D.ok>0?t('newBest'):t('bestWas2',s.best,mmss(s.bestT||0))]});
  itemDone(D.ok>=D.total*.8);setBtns({next:true});
}

/* ---------- strategy: "find the plan" (quiet moves from his own games) + commentator vocabulary ---------- */
VOCAB.forEach(function(q){if(q.id.indexOf('v_')!==0)q.id='v_'+q.id});
var OPTC=['#2B6CA3','#F0B429','#3B7550'];
/* progress that the daily also feeds: every solved position counts toward its drill / lesson in Aprender */
var GOAL={want:300,free:200,alarm:200,safe:300,coord:100,sqname:100,nota:40,flash:40,rush:60,defend:40,game:50,calc:100,judge:80,conv:60,convfast:60,keep:20,trade:60,how:80,best:200};
function addTot(id,n){var s=S.drill[id]||(S.drill[id]={best:0,bestT:0,runs:0});s.tot=(s.tot||0)+(n||0)}
function markPuz(p,ok){if(!ok||!p||(cur&&cur.re))return;var s=S.puz[p.id]||(S.puz[p.id]={box:0,due:0});if(!s.box||(s.due||0)<=now())gradeObj(s,true)}
function progSnap(){var o={};
  CURSO.lessons.forEach(function(l){o['l:'+l.id]=[tt(l.t),lessonProg(l).ok]});
  FUND.forEach(function(f){if(f.id!=='quiz')o['d:'+f.id]=[tt(f.t).split(':')[0],(S.drill[f.id]&&S.drill[f.id].tot)||0]});
  o.quiz=[tt(fundById('quiz').t).split('?')[0]+'?',QUIZ.filter(function(q){return S.quiz[q.id]&&S.quiz[q.id].box>=2}).length];
  o.vocab=[t('vocabT'),VOCAB.filter(function(q){return S.quiz[q.id]&&S.quiz[q.id].box>=2}).length];
  STRAT.forEach(function(x){o['s:'+x.id]=[tt(x.t),planProg(x.id).ok]});
  o.ideas=[t('unitIdeas'),IDEAS.filter(function(x){return S.ideas[x.id]&&S.ideas[x.id].box>=2}).length];
  return o}
function advTxt(){if(!X.snap)return '';var a=progSnap(),out=[];Object.keys(a).forEach(function(k){var d=a[k][1]-((X.snap[k]||[0,0])[1]);if(d>0)out.push('<b>'+esc(a[k][0])+'</b> +'+d)});
  return out.length?t('advanced')+' '+out.join(' · '):''}
function stratById(id){return STRAT.filter(function(x){return x.id===id})[0]}
function plansOf(tag){return (window.PLANS&&PLANS[tag])||[]}
function planProg(tag){var ps=plansOf(tag),ok=ps.filter(function(_,k){var s=S.plan[tag+':'+k];return s&&s.box>=1}).length;return {ok:ok,n:ps.length,pct:ps.length?ok/ps.length:0}}
function curStrat(){return STRAT.filter(function(x){return plansOf(x.id).length&&planProg(x.id).pct<.6})[0]||STRAT.filter(function(x){return plansOf(x.id).length})[0]}
function stratItems(id,max){
  var ps=plansOf(id).map(function(_,k){return k}).filter(function(k){var s=S.plan[id+':'+k];return !s||(s.due||0)<=now()});
  var o=[];if(!S.seenLesson['s_'+id])o.push({t:'stheory',s:id});
  return o.concat(ps.slice(0,max||6).map(function(k){return {t:'plan',s:id,k:k}}));
}
function loadSTheory(x){
  S.seenLesson['s_'+x.id]=1;save();setBar(null,false);var ex=plansOf(x.id)[0];if(ex){var me=new Chess(ex.fen).turn(),em=(ex.pv||[ex.best]).slice(0,4)}else $('boardwrap').hidden=true;
  if(ex)thPlay(tt(x.t),{fen:ex.fen,m:em,m0:0,flip:me==='b',s:thSteps(ex.fen,em,false,me,theoryPoints(x.body))});else{$('prompt').innerHTML=tpHTML(tt(x.t),[],theoryPoints(x.body),{ul:1});setBtns({next:true});cur.answered=true}
}
function loadPlan(tag,k){
  var p=plansOf(tag)[k];if(!p){skip();return}
  var me=new Chess(p.fen).turn(),opts=[{san:p.best,s:p.s,pv:p.pv,best:true}].concat(p.opts).sort(function(){return Math.random()-.5});
  cur.plan={tag:tag,k:k,p:p,me:me,opts:opts};
  setBoard(p.fen,me==='b');setBar(toW(p.s,me),false);B.locked=true;
  B.arrows=opts.map(function(o,i){var a=arrowFor(p.fen,o.san,OPTC[i]);return a}).filter(Boolean);drawBoard();
  var x=stratById(tag);
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',esc(tt(x.t)))+' <span class="small">'+sideTxt(me==='w'?'w':'b')+'</span></div>'+t('planQ');
  var ch=$('choices');ch.hidden=false;
  ch.innerHTML=opts.map(function(o,i){return '<button class="btn opt" data-i="'+i+'"><span class="odot" style="background:'+OPTC[i]+'"></span><b class="mono">'+esc(o.san)+'</b></button>'}).join('');
  ch.querySelectorAll('button').forEach(function(b){b.onclick=function(){if(!cur.answered)planAnswer(+b.getAttribute('data-i'))}});
  setBtns({});
}
function planWhy(P){
  var p=P.p,c=new Chess(p.fen),m=c.move(p.best,{sloppy:true}),pc=pcName(m.piece),w=[];
  var tpl={improve:t('pl_improve',pc,m.from,p.m0,m.to,p.m1),break:t('pl_break','<b class="mono">'+esc(p.best)+'</b>'),rook:t('pl_rook',m.to[0]),
    outpost:t('pl_outpost',m.to),prophy:t('pl_prophy','<b class="mono">'+esc(p.best)+'</b>'),king:t('pl_king',m.to),trade:t('pl_trade',pcName(m.captured||'n'),m.to)}[P.tag];
  w.push(tpl);
  w.push(t('planEvals',P.opts.map(function(o){return '<b class="mono">'+esc(o.san)+'</b> '+evalTxt(o.s)}).join(' · ')));
  w.push(t('planLine',pvText(p.fen,p.pv,6)));
  return w;
}
function planAnswer(i){
  var P=cur.plan,o=P.opts[i],ok=!!o.best,ch=$('choices');
  ch.querySelectorAll('button').forEach(function(b,j){if(P.opts[j].best)b.classList.add('okb');else if(j===i)b.classList.add('badb')});
  var s=S.plan[P.tag+':'+P.k]||(S.plan[P.tag+':'+P.k]={box:0,due:0});gradeObj(s,ok);
  var bi=P.opts.findIndex(function(x){return x.best});var a=arrowFor(P.p.fen,P.p.best,'#2C8A57');B.arrows=a?[a]:[];drawBoard();
  $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=ok?t('correct','<span class="mono">'+esc(o.san)+'</span>'):t('planNo','<span class="mono">'+esc(o.san)+'</span>',evalTxt(o.s),'<span class="mono">'+esc(P.p.best)+'</span>',evalTxt(P.p.s));
  showWhy(planWhy(P));cur.goodLine=P.p.pv;
  cur.anPath=function(){return {start:P.p.fen,moves:P.p.pv,base:0,i:0,keepArrows:true}};
  itemDone(ok);setBtns({next:true,good:true});if(innerWidth<980)ch.hidden=true;   /* the verdict names both moves; the options sat under the bottom bar */
}

/* ---------- speed & vision: Flash (see 3 s, then answer blind), Rush (timed puzzles, 3 lives), Scan (thinking routine on the board) ---------- */
/* drill pools: course puzzles + the drill banks in debiles.js (d_*), positions NOT seen in the last 7 days first (Nov 19: "you always show me the same mate") */
var DBANK={mate1:'d_mate1',hanging:'d_hang',fork:'d_fork',backrank:'d_back',mate2:'d_mate2'};
/* Nov 22 ("I'm seeing repeated exercises"): order any pool unseen-first; things seen in the last 7 days go last, oldest-seen first */
/* Dec 10 ("I keep repeating exercises in different sessions, I just know the answer"): banks share positions — 54 of 203 ¿Qué responde él?
   rows are the same move as a ¿Está segura? row, 212 ¿Está segura? positions are also ¿Algo gratis? positions, every alarm start is a
   ¿Está segura? position. Every id that holds a FEN also stamps 'pos:'+its first 4 fields, and the pools order by EITHER stamp, so a
   position seen in one drill counts as seen in all of them. */
function posOf(id){if(!id||String(id).indexOf('pos:')===0)return null;var m=/([pnbrqkPNBRQK1-8]+(?:\/[pnbrqkPNBRQK1-8]+){7} [wb] [KQkq-]+ [a-h1-8-]+)/.exec(String(id));return m?'pos:'+m[1]:null}
function seenAny(id){var sn=seenView(),p=posOf(id);return Math.max(sn[id]||0,p?sn[p]||0:0)}
function seedPos(){S.seen=S.seen||{};var st=function(p,t){if(p&&t&&(S.seen[p]||0)<t)S.seen[p]=t};
  Object.keys(S.seen).forEach(function(k){st(posOf(k),S.seen[k])});(S.dlog||[]).forEach(function(x){if(x&&x[2])st('pos:'+x[2],x[0])})}
function freshFirst(arr,key,pos2){var sn=seenView();return arr.map(function(x){var t=Math.max(seenAny(key(x)),pos2?sn['pos:'+String(pos2(x)).split(' ').slice(0,4).join(' ')]||0:0);return {x:x,k:t?1e13+t:Math.random()}}).sort(function(a,b){return a.k-b.k}).map(function(o){return o.x})}
/* Nov 23: every drill position he answers is kept (type, position, right?, seconds, timed out?, his move) so his practice can be reviewed */
function dlog(type,fen,ok,sec,to,san){if(cur&&cur.re)return;S.dlog=S.dlog||[];S.dlog.push([now(),type,fen.split(' ').slice(0,4).join(' '),ok?1:0,sec,to?1:0,san||'']);if(S.dlog.length>900)S.dlog=S.dlog.slice(-900)}
/* Nov 30 ("I still see exercises that repeat; I've said it many times"): what he has seen lived only on each device (S.seen, local,
   pruned at 4000) and Remata let a position back after 7 days — the installed app and the browser showed each other's positions again.
   S.bseen {hash: hour} is synced (union, max), every seenPuz stamps it, and seenView() answers lookups from both. */
function hkey(k){var h=2166136261;for(var i=0;i<k.length;i++){h^=k.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
var SVP=null;function seenView(){if(SVP)return SVP;SVP=new Proxy({},{get:function(_,k){if(typeof k!=='string')return undefined;var a=(S.seen||{})[k]||0,b=((S.bseen||{})[hkey(k)]||0)*36e5;return Math.max(a,b)||undefined}});return SVP}
function seedBseen(){S.bseen=S.bseen||{};Object.keys(S.seen||{}).forEach(function(k){var h=hkey(k),v=Math.floor(S.seen[k]/36e5);if((S.bseen[h]||0)<v)S.bseen[h]=v})}
function seenPuz(id){if(!id)return;S.seen=S.seen||{};S.seen[id]=now();S.bseen=S.bseen||{};S.bseen[hkey(id)]=Math.floor(now()/36e5);var ps=posOf(id);if(ps){S.seen[ps]=now();S.bseen[hkey(ps)]=Math.floor(now()/36e5)}
  var bk=Object.keys(S.bseen);if(bk.length>9000){bk.sort(function(a,b){return S.bseen[a]-S.bseen[b]}).slice(0,1500).forEach(function(x){delete S.bseen[x]})}var k=Object.keys(S.seen);if(k.length>4000){k.sort(function(a,b){return S.seen[a]-S.seen[b]}).slice(0,1000).forEach(function(x){delete S.seen[x]})}}
function puzPool(ids,maxR){var o=[];CURSO.lessons.forEach(function(l){if(ids.indexOf(l.id)>=0)l.p.forEach(function(p){if(p.r<=maxR)o.push({l:l,p:p})})});
  ids.forEach(function(id){var b=DBANK[id],L=b&&weakL(b);if(L)L.p.forEach(function(p){if(p.r<=maxR)o.push({l:L,p:p})})});
  /* Nov 23: anything already shown (ever) goes after every unseen puzzle, oldest-seen first */
  var sn=seenView();o.forEach(function(x){var t=sn[x.p.id];x.k=t?1+t/1e13:Math.random()});return o.sort(function(a,b){return a.k-b.k})}
function afterFirst(p){var c=new Chess(p.fen);var m=c.move(p.m[0],{sloppy:true});return {c:c,m:m}}
/* Flash */
function loadFlash(){
  var pool=puzPool(['hanging','mate1'],1400);var F=cur.flash={pool:pool,n:0,ok:0,total:(cur.it&&cur.it.n)||8,t0:now()};setBar(null,false);setBtns({});flashNext();
}
/* levels: 1-3 = read the question first, "I'm ready", look 5 / 3 / 2 s; 4-5 = game mode (no question beforehand), 3 / 2 s */
var FL=[null,{q:1,s:5},{q:1,s:3},{q:1,s:2},{q:0,s:3},{q:0,s:2}];
function flashLvl(){return Math.min(5,(S.drill.flash&&S.drill.flash.lvl)||1)}
function flashNext(){
  var F=cur.flash,lvl=flashLvl();
  if(F.n>=F.total){var sec=Math.round((now()-F.t0)/1000),s=S.drill.flash||(S.drill.flash={best:0,bestT:0,runs:0,lvl:1});s.runs++;addTot('flash',F.ok);var better=F.ok>s.best;if(better){s.best=F.ok;s.bestT=sec}
    var msg='';if(F.stopped){}else if(F.ok>=F.total*.75&&lvl<5){s.lvl=lvl+1;msg=' ▲ '+t('flashUp',s.lvl)}else if(F.ok<=F.total*.375&&lvl>1){s.lvl=lvl-1;msg=' ▼ '+t('flashDown',s.lvl)}save();
    boardEl.classList.remove('nopieces');$('choices').hidden=true;$('fb').className='feedback '+(F.ok>=F.total*.75?'good':'bad');$('fb').innerHTML=t('drillRes',F.ok,F.total,mmss(sec))+(better&&F.ok?' 🏆 '+t('newBest'):'')+msg;itemDone(F.ok>=F.total*.75);setBtns({next:true});return}
  $('trBody').classList.remove('answered');$('guide').hidden=true;
  /* Dec 26: the question follows the position (bank mates were asked as "which piece is free?"), and a free-piece one must be a capture */
  var it,a,c,me,sol,mt;for(var q0=0;q0<60;q0++){it=F.pool[F.n%F.pool.length];a=afterFirst(it.p);c=a.c;me=c.turn();sol=c.move(it.p.m[1],{sloppy:true});mt=c.in_checkmate();c.undo();if(mt||sol.captured||F.pool.length<3)break;F.pool.splice(F.n%F.pool.length,1)}
  seenPuz(it.p.id);var kind=mt?'mate':'hang',ans=sol.to,secs=FL[lvl].s,q=t(kind==='mate'?'flashQM':'flashQH');
  setBoard(c.fen(),me==='b',a.m.san,it.p.fen);B.locked=true;slideIn();$('fb').innerHTML='';
  var head='<div class="op">'+kindPill('idea',t('flashT'))+' <span class="counter">'+t('flashLvlN',lvl,secs)+' · '+(F.n+1)+'/'+F.total+' · ✓ '+F.ok+'</span></div>';
  function look(){
    $('choices').hidden=true;boardEl.classList.remove('nopieces');drawBoard();
    $('prompt').innerHTML=head+'<div class="bigq">'+(FL[lvl].q?t(kind==='mate'?'flashLookM':'flashLookH'):t('flashLookAll'))+'</div><div class="timer"><span id="tmr"></span></div><p class="small">'+sideTxt(me)+'</p>';
    timerBar(secs*1000,ask);
  }
  function ask(){
    boardEl.classList.add('nopieces');B.marks={};drawBoard();
    $('prompt').innerHTML=head+'<div class="bigq">'+q+'</div><p class="small">'+sideTxt(me)+'</p>';
    B.locked=false;B.onTap=function(sq){B.locked=true;B.onTap=null;boardEl.classList.remove('nopieces');
      var good=flashAnswers(c,kind,ans),ok=good.indexOf(sq)>=0;F.n++;if(ok){F.ok++;markPuz(it.p,true)}reBack();
      /* pause: review the position (pieces back, every valid answer marked), explore with ◀ ▶ or by moving pieces */
      cur.answered=true;$('trBody').classList.add('answered');anSet(c.fen(),it.p.m.slice(1),0,0);B.onMove=anMove;
      good.forEach(function(g){B.marks[g]='ok'});if(!ok)B.marks[sq]='bad';var ar=arrowFor(c.fen(),it.p.m[1],'#2C8A57');B.arrows=ar?[ar]:[];drawBoard();
      $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=(ok?'✓ ':'✗ ')+flashExplain(c,kind,good,sq,ok)+' <span class="small">'+t('flashReview')+'</span>';
      var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');ch.innerHTML=reBtn(ok)+'<button class="btn primary" id="bFlashNext">'+t('flashNextR')+'</button>';reWire(F,flashNext);
      $('bFlashNext').onclick=function(){anOff();$('trBody').classList.remove('answered');cur.answered=false;B.onMove=null;flashNext()}};
  }
  if(FL[lvl].q){ /* question first, board hidden until "I'm ready" */
    boardEl.classList.add('nopieces');drawBoard();
    $('prompt').innerHTML=head+'<div class="bigq">'+t(kind==='mate'?'flashLookM':'flashLookH')+'</div><p class="small">'+t('flashReadyHint',secs)+'</p>';
    var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');ch.innerHTML='<button class="btn primary" id="bReady">'+t('flashReady')+'</button>';
    $('bReady').onclick=look;
  }else look();
}
/* every square that answers the question, not only the puzzle's: any free piece / any mating move */
function flashAnswers(c,kind,ans){
  var out=[ans],ms=c.moves({verbose:true});
  ms.forEach(function(m){
    if(kind==='mate'){c.move(m.san);var x=c.in_checkmate();c.undo();if(x&&out.indexOf(m.to)<0)out.push(m.to)}
    else if(m.captured){c.move(m.san);var re=c.moves({verbose:true}).some(function(r){return r.to===m.to});c.undo();
      if((!re||VAL[m.captured]>VAL[m.piece])&&VAL[m.captured]>=1&&out.indexOf(m.to)<0)out.push(m.to)}
  });return out;
}
function flashExplain(c,kind,good,sq,ok){
  var ms=c.moves({verbose:true}),E=good.map(function(g){var m=ms.filter(function(x){return x.to===g&&(kind!=='mate'||(function(){c.move(x.san);var y=c.in_checkmate();c.undo();return y})())})[0];
    return {sq:g,m:m,v:m&&m.captured?VAL[m.captured]:0}}).filter(function(e){return e.m});
  var fmt=function(e){return kind==='mate'?'<b class="mono">'+esc(e.m.san)+'</b>':pcA(e.m.captured)+' '+e.sq+' (<span class="mono">'+esc(e.m.san)+'</span>)'};
  if(ok){ /* he saw one: that is the point. Others are a tip, not a mistake. */
    var mine=E.filter(function(e){return e.sq===sq})[0],rest=E.filter(function(e){return e.sq!==sq});
    var h=kind==='mate'?t('flashOkMate',mine?fmt(mine):sq):t('flashOkFree',mine?fmt(mine):sq);
    if(rest.length){var big=kind!=='mate'&&mine&&rest.some(function(e){return e.v>mine.v});
      h+=' '+(big?t('flashTipBig',rest.filter(function(e){return e.v>mine.v}).map(fmt).join(', ')):t('flashAlso',rest.map(fmt).join(', ')))}
    return h}
  var h2=kind==='mate'?t('flashMates',E.map(fmt).join(', ')):t('flashFree',E.map(fmt).join(', '));
  var p=c.get(sq);h2+=' · '+(!p?t('flashEmpty',sq):p.color===c.turn()?t('flashOwn',sq):t('flashDefended',pcName(p.type),sq));
  return h2;
}
var TBAR=0;function stopBar(){TBAR++}
function timerBar(ms,cb){var el=$('tmr');if(!el){later(cb,ms);return}var t0=now(),my=++TBAR;
  (function tick(){if(my!==TBAR)return;var left=Math.max(0,1-(now()-t0)/ms);el.style.width=(left*100)+'%';el.classList.toggle('low',left<.3);
    if(left<=0){cb();return}later(tick,100)})()}
/* Rush */
function loadRush(){
  var pool=puzPool(['hanging','mate1','fork','backrank','pin'],1350).concat(puzPool(['mate2'],1300)).sort(function(a,b){return a.k-b.k});
  if(cur.it&&cur.it.n)pool=pool.slice(0,cur.it.n+3);
  cur.rush={max:(cur.it&&cur.it.n)||99,pool:pool,n:0,ok:0,lives:3,sec:rushSec(),missed:[],times:[]};setBar(null,false);setBtns({});readyGate(t('rushT'),t('gateRush'),String((S.drill.rush&&S.drill.rush.sec)||20),rushNext);
}
function rushSec(){var s=S.drill.rush;return Math.max(8,Math.min(30,(s&&s.sec)||20))}
function rushHead(){var R=cur.rush;return '<div class="op">'+kindPill('idea',t('rushT'))+' <span class="counter">'+'❤'.repeat(R.lives)+'🤍'.repeat(3-R.lives)+' · ✓ '+R.ok+'</span></div>'}
function rushNext(){
  var R=cur.rush;if(R.lives<=0||R.n>=R.pool.length||R.ok>=R.max){rushEnd();return}
  $('trBody').classList.remove('answered');$('guide').hidden=true;var it=R.pool[R.n++],a=afterFirst(it.p),c=a.c,me=c.turn();R.cur={p:it.p,ply:1,me:me,done:false};seenPuz(it.p.id);
  setBoard(c.fen(),me==='b',a.m.san,it.p.fen);B.locked=false;slideIn();$('fb').innerHTML='';
  $('prompt').innerHTML=rushHead()+'<div class="bigq">'+t('rushQ')+'</div>';
  var tok=R.tok=(R.tok||0)+1;R.t0=now();
  dclkStart(R.sec,function(){if(cur&&cur.rush===R&&R.tok===tok&&!R.cur.done)rushFail(t('rushTime'))});
  B.onMove=function(mv){var P=R.cur;if(P.done)return;var want=P.p.m[P.ply];
    var ok=mv.san===want||(P.ply===P.p.m.length-1&&B.chess.in_checkmate());
    if(!ok){B.marks[mv.to]='bad';drawBoard();rushFail('',mv.san);return}
    P.ply++;B.marks[mv.to]='ok';drawBoard();
    if(P.ply>=P.p.m.length){P.done=true;dclkPause();R.ok++;markPuz(P.p,true);R.times.push((now()-R.t0)/1000);R.tok++;reBack();B.locked=true;$('fb').className='feedback good';$('fb').textContent='✓';later(rushNext,500);return}
    B.locked=true;later(function(){oppGo(P.p.m[P.ply],function(){return cur&&cur.rush===R&&R.cur===P&&!P.done},function(){P.ply++;B.locked=false;dclkTurn()})},200)};
}
function rushFail(msg,wrong){dclkPause();var R=cur.rush,P=R.cur;P.done=true;R.lives--;B.locked=true;R.tok++;R.missed.push({p:P.p,ply:P.ply,wrong:wrong||null,t:R.n});reBack();
  var f=B.chess.fen();try{B.chess.undo()}catch(e){}var ar=arrowFor(B.chess.fen(),P.p.m[P.ply],'#2C8A57');if(!ar){B.chess=new Chess(f)}B.arrows=ar?[ar]:[];drawBoard();
  $('fb').className='feedback bad';$('fb').innerHTML=(msg?msg+' ':'')+'✗ '+t('bestWas',esc(P.p.m[P.ply]))+' <span class="small">'+t('flashReview')+'</span>';$('prompt').querySelector('.counter').textContent='❤'.repeat(Math.max(0,R.lives))+'🤍'.repeat(3-Math.max(0,R.lives))+' · ✓ '+R.ok;
  /* pause: the clock is stopped; see the solution, step it with ▶, explained in words, then continue */
  cur.answered=true;$('trBody').classList.add('answered');anSet(P.p.fen,P.p.m,P.ply,P.ply);B.onMove=anMove;var a0=arrowFor(anChess(P.ply).fen(),P.p.m[P.ply],'#2C8A57');if(a0){B.arrows=[a0];drawBoard()}
  var f0=anChess(P.ply).fen();$('why').innerHTML='';showWhy([fold(t('stStep'),story(f0,P.p.m.slice(P.ply),new Chess(f0).turn(),8))]);
  var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');ch.innerHTML=reBtn(false)+'<button class="btn primary" id="bRushNext">'+t('flashNextR')+'</button>';reWire(R,rushNext);
  $('bRushNext').onclick=function(){anOff();$('trBody').classList.remove('answered');cur.answered=false;B.onMove=null;$('why').hidden=true;$('choices').hidden=true;rushNext()}}
function rushEnd(){dclkStop();var R=cur.rush;R.ended=true;var s=S.drill.rush||(S.drill.rush={best:0,bestT:0,runs:0});s.runs++;addTot('rush',R.ok);var better=R.ok>s.best;if(better)s.best=R.ok;
  /* the clock adapts: solving comfortably -> less time next run; struggling -> a bit more */
  var avg=R.times.length?R.times.reduce(function(a,b){return a+b},0)/R.times.length:0,sec=R.sec,msg='';s.sec=sec;
  if(R.ok>=Math.min(8,R.max)&&avg<sec*.5&&sec>8){s.sec=Math.max(8,sec-(avg<sec*.3?5:3));msg=t('rushFaster',s.sec)}
  else if(!R.stopped&&R.ok<Math.min(4,R.max*.6)&&sec<30){s.sec=Math.min(30,sec+3);msg=t('rushSlower',s.sec)}
  save();B.locked=true;B.onMove=null;
  endPage({ok:R.ok,total:R.ok+R.missed.length,avg:avg,lines:[better&&R.ok?t('newBest'):t('rushBest',s.best),msg]});itemDone(R.ok>=5);setBtns({next:true});
  if(R.missed.length){var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');
    ch.innerHTML='<p class="small">'+t('rushMissed')+'</p>'+R.missed.map(function(x,k){return '<button class="btn opt" data-k="'+k+'">'+t('rushRevBtn',k+1,x.wrong?esc(x.wrong):t('rushTime'),esc(x.p.m[x.ply]))+'</button>'}).join('');
    ch.querySelectorAll('[data-k]').forEach(function(b){b.onclick=function(){var x=R.missed[+b.getAttribute('data-k')];$('boardwrap').hidden=false;
      anSet(x.p.fen,x.p.m,x.ply,x.ply);B.onMove=anMove;var a=arrowFor(anChess(x.ply).fen(),x.p.m[x.ply],'#2C8A57');if(a){B.arrows=[a];drawBoard()}
      $('fb').className='feedback';$('fb').innerHTML=t('rushRev',x.wrong?'<span class="mono">'+esc(x.wrong)+'</span>':t('rushTime'),'<span class="mono">'+esc(x.p.m[x.ply])+'</span>')+' <span class="small">'+t('flashReview')+'</span>';var f0=anChess(x.ply).fen();$('why').innerHTML='';showWhy([fold(t('stStep'),story(f0,x.p.m.slice(x.ply),new Chess(f0).turn(),8))]);window.scrollTo(0,0)}})}
}
/* Defend: the opponent has a threat (mate in 1 or winning material). 1) name it, 2) play a move that stops it.
   Positions = course puzzles with the move handed to the victim (side to move swapped). */
function oppThreats(c){
  var mates=[],free=[],max=0;c.moves({verbose:true}).forEach(function(m){c.move(m.san);var mate=c.in_checkmate(),re=!mate&&m.captured&&c.moves({verbose:true}).some(function(r){return r.to===m.to});c.undo();
    if(mate){mates.push(m);return}if(!m.captured)return;var g=VAL[m.captured]-(re?VAL[m.piece]:0);m.gain=g;if(g>max)max=g;if(g>=2)free.push(m)});
  free.sort(function(a,b){return b.gain-a.gain});return {mates:mates,free:free,max:max};
}
function defMake(it){
  /* Dec 22 (his words: "always the last move should be the opponent's, so I get used to seeing what they did"): a REAL defence (it.real,
     defensas.js = Lichess defensiveMove puzzles): after their first move you face their threat and defend — no side swap, and their move
     slides in (x.prev/x.last). The old puzzles below swap the side to move, so they have no real previous move. */
  var a=afterFirst(it.p);if(!a.m||a.c.in_check())return null;var tc=a.c,d=new Chess();
  if(it.real){var f0=a.c.fen().split(' ');f0[1]=f0[1]==='w'?'b':'w';f0[3]='-';tc=new Chess();if(!tc.load(f0.join(' '))||tc.in_check())return null;d.load(a.c.fen())}
  var th=oppThreats(tc),kind=th.mates.length?'mate':th.free.length?'hang':null;if(!kind)return null;
  if(!it.real){var f=a.c.fen().split(' ');f[1]=f[1]==='w'?'b':'w';f[3]='-';if(!d.load(f.join(' ')))return null}if(d.game_over())return null;
  var ms=d.moves({verbose:true}),good=[];if(d.in_check()||ms.length<3)return null;
  ms.forEach(function(m){d.move(m.san);var ok=d.in_checkmate();if(!ok&&!d.game_over()){var t2=oppThreats(d);ok=!t2.mates.length&&t2.max-(m.captured?VAL[m.captured]:0)<2}d.undo();if(ok)good.push(m.san)});
  if(!good.length||good.length>ms.length*.6)return null;
  /* Dec 14 (his screenshot: Rh1+ was marked "✓ Lo viste" — "I hadn't seen the mate; taking the pawn was better"): a check that only
     postpones the threat (after their reply the same threat is back) does NOT count: the verdict says it only delays it and names the
     moves that really remove it (fix) — some delaying checks even give a piece away (…Qb1+ Qxb1). Stockfish d24 on his position: Rxh4 +4.1 (takes the pawn that guards g5), Rh1+ +2.7. */
  var fix=[],delay={};good.forEach(function(s){d.move(s);if(!d.in_check()){d.undo();fix.push(s);return}var back=null;
    d.moves().some(function(r){d.move(r);if(!d.in_check()){var f2=d.fen().split(' ');f2[1]=f2[1]==='w'?'b':'w';f2[3]='-';var e=new Chess();
      if(e.load(f2.join(' '))&&!e.in_check()){var t3=oppThreats(e);if(kind==='mate'?t3.mates.length:t3.max>=2)back=r}}d.undo();return !!back});
    d.undo();if(back)delay[s]=back;else fix.push(s)});
  if(!fix.length){fix=good.slice();delay={}}
  /* Dec 14 (his 2nd screenshot: …f6 stopped Qxg7# and was "✓ Lo viste", yet the badge said ??; Stockfish d24: …Qxc5! +8.5 — takes the
     rook AND pins their queen to the king, f6 only +1.1): each defending capture gets its net gain after the recaptures (SEE), fix is
     ordered by it, and a right answer that wins less than the best defence is told "there was something better" */
  var gain={};good.forEach(function(z){var m=d.move(z);if(m&&m.captured)gain[z]=(VAL[m.captured]||0)-seeJ(d,m.to);d.undo()});
  fix.sort(function(a,b){return (gain[b]||0)-(gain[a]||0)});
  return {d:d,kind:kind,th:kind==='mate'?th.mates:th.free,good:good,fix:fix,delay:delay,gain:gain,pid:it.p.id,prev:it.real?it.p.fen:null,last:it.real?a.m.san:null};
}
function defReal(){return freshFirst(((window.WEAKDB&&WEAKDB.d_def)||[]).map(function(r){return {p:{id:r[0],fen:r[1],m:r[2].split(' '),r:r[3]},real:1}}).sort(function(){return Math.random()-.5}),function(x){return x.p.id})
}
/* the ✓ line of a defence answer: honest when the move is only a check that postpones the threat */
function defOkTxt(x,san,base){var r=x.delay&&x.delay[san];return r?t('defDelay','<b class="mono">'+esc(san)+'</b>','<b class="mono">'+esc(r)+'</b>')+' '+t('defFix',sanList(x.fix)):base}
/* the best defence wins material his did not: name it (green arrow via defBetterArrow) */
/* Dec 16 (his screenshot: Qf7+ was "✗ solo la retrasa", yet it is mate in 3 — Qf7+ Kh6 Qf8+ Kh7 Re7#): the delay test only sees that SOME
   reply brings the threat back, not that the check goes on to win. So before calling a check a delay the phone engine looks (same
   1.5 s look as everywhere): if the check keeps almost all of the best evaluation (≤ 1 pawn less) or mates, it counts as right. */
function defDelayCheck(x,fen,san,fenA,cb){if(!(x.delay&&x.delay[san])){cb(false,null);return}
  $('fb').className='feedback';$('fb').textContent=t('thinking');
  liveBA(fen,fenA).then(function(r){var a=r.a,b=r.b,ok=a!=null&&b!=null&&(a>=9000||a>=b-100);if(ok)delete x.delay[san];cb(ok,a)}).catch(function(){cb(false,null)})}
function defMateTxt(a,san){return a!=null&&a>=9000?' '+t('defMateIn','<b class="mono">'+esc(san)+'</b>',10001-a):''}
function defBetterSan(x,san){var b=x.fix&&x.fix[0],g=x.gain||{};return b&&b!==san&&(g[b]||0)>=2&&(g[b]||0)-(g[san]||0)>=2?b:null}
function defBetterTxt(x,san){var b=defBetterSan(x,san);return b?' '+t('defBetter','<b class="mono">'+esc(b)+'</b>',x.gain[b]):''}
function defRun(fen,his,x){try{var c=new Chess(fen);if(!c.move(his,{sloppy:true}))return [his];var th=oppThreats(new Chess(c.fen())),z=(th.mates&&th.mates[0])||x.th[0],m=c.move(z.san,{sloppy:true});return m?[his,m.san]:[his]}catch(e){return [his]}}
function defFixArrow(x,fen,san){if(defBetterSan(x,san))return arrowFor(fen,defBetterSan(x,san),'#2C8A57');return x.delay&&x.delay[san]?arrowFor(fen,x.fix[0],'#2C8A57'):null
}
function loadDefend(){
  var pool=defReal().concat(puzPool(['mate1','hanging','backrank','fork'],1500)),list=[],cnt={mate:0,hang:0};
  var N=(cur.it&&cur.it.n)||8,cap=Math.ceil(N*.6);for(var i=0;i<pool.length&&list.length<N;i++){var x=defMake(pool[i]);if(x&&cnt[x.kind]<cap){cnt[x.kind]++;list.push(x)}}
  cur.def={list:list,n:0,ok:0,total:list.length,t0:now()};setBar(null,false);setBtns({});readyGate(t('defT'),t('gateDef'),'35',defNext);

}
function defHead(){var D=cur.def;return '<div class="op">'+kindPill('idea',t('defT'))+' <span class="counter">'+Math.min(D.n+1,D.total)+'/'+D.total+' · ✓ '+D.ok+'</span></div>'}
function sanList(ms){return ms.slice(0,4).map(function(m){return '<b class="mono">'+esc(m.san||m)+'</b>'}).join(', ')}
function defNext(){
  var D=cur.def;if(D.n>=D.total){defEnd();return}
  var x=D.list[D.n],me=x.d.turn();seenPuz(x.pid);anOff();cur.answered=false;$('choices').hidden=true;
  setBoard(x.d.fen(),me==='b',x.last||null,x.prev||null);slideIn();$('fb').innerHTML='';$('fb').className='feedback';
  $('prompt').innerHTML=defHead()+'<div class="bigq">'+t('defQ')+'</div><p class="small">'+sideTxt(me)+'</p>';
  B.locked=false;B.onMove=function(mv){B.locked=true;B.onMove=null;D.n++;dclkPause();
    defDelayCheck(x,x.d.fen(),mv.san,B.chess.fen(),function(chk,ca){
    var dl=!!(x.delay&&x.delay[mv.san]),ok=!dl&&(chk||x.good.indexOf(mv.san)>=0);if(ok)D.ok++;
    var th=t(x.kind==='mate'?'defIsMate':'defIsHang',sanList(x.th)),h;
    if(dl)h='✗ '+th+' '+defOkTxt(x,mv.san,'');else if(ok)h='✓ '+t('defGood')+' '+th+(chk?defMateTxt(ca,mv.san):defBetterTxt(x,mv.san));
    else{var t2=oppThreats(B.chess),bad=t2.mates[0]||t2.free[0];h='✗ '+th+' '+(bad?t(t2.mates.length?'defStillMate':'defStillHang','<b class="mono">'+esc(bad.san)+'</b>')+' ':'')+t('defGoodWere',sanList(x.fix||x.good))}
    var opp=me==='w'?'b':'w',fa=(dl||ok)?defFixArrow(x,x.d.fen(),mv.san):null;pauseReview(x.d.fen(),ok?[mv.san]:defRun(x.d.fen(),mv.san,x),ok,h,x.th.slice(0,2).map(function(m){return {from:m.from,to:m.to,c:'#B4202F'}}).concat(fa?[fa]:[]),defNext,fold(t('stThreat'),story(flipTurn(x.d.fen(),opp),[x.th[0].san],me,1)),undefined,ok?null:{auto:1});
    });
  };
  var myPos=D.n;dclkStart(35,function(){if(!cur||cur.def!==D||D.n!==myPos||cur.answered)return;B.locked=true;B.onMove=null;D.n++;
    var opp=me==='w'?'b':'w',th=t(x.kind==='mate'?'defIsMate':'defIsHang',sanList(x.th)),ga=arrowFor(x.d.fen(),x.good[0],'#2C8A57');
    pauseReview(x.d.fen(),[],false,'⏱ '+t('timeOut')+' '+th+' '+t('defGoodWere',sanList(x.fix||x.good)),x.th.slice(0,2).map(function(m){return {from:m.from,to:m.to,c:'#B4202F'}}).concat(ga?[ga]:[]),defNext,fold(t('stThreat'),story(flipTurn(x.d.fen(),opp),[x.th[0].san],me,1)))});
}
/* shared pause after an answer: pieces stay, analysis bar on, threat/answer arrows, "Next ▶" */
/* the two lines to compare after a drill position: the good one and his (his line comes from the engine a moment later if it is not stored) */
function cmpShow(j,auto){var L=cur.rvL&&cur.rvL[j];if(!L)return;var a0=arrowFor(cur.rvF,L.moves[0],L.c==='bad'?'#B4202F':BESTC);cur.revArrows=a0?[a0]:[];AN.i_moved=false;AN.st=(AN.st||0)+1;AN.busy=false;AN.start=cur.rvF;AN.base=0;AN.own=0;AN.moves=L.moves.slice();AN.known=AN.moves.length;AN.i=0;anRender();if(auto)autoStep(auto)}
/* Dec 24: after a miss the first thing the board shows is the punishment, when his move really loses something (2+ points or mate) */
function rvLoses(fen,mv,me){try{var c=new Chess(fen),b0=bal(c,me);mv.forEach(function(x){c.move(x,{sloppy:true})});return c.in_checkmate()?c.turn()===me:bal(c,me)-b0<=-2}catch(e){return false}}
function rvCompare(fen,me,x){var best=trimLine(fen,x.best.filter(Boolean),me,1),his=x.his,tk=cur.rvTok={};cur.rvF=fen;cur.lnWhy={};cur.rvL=[{lab:best[0],c:'ok',moves:best}];
  var g=x.why?{h:x.why}:(function(){try{return lnW(teachWin(fen,best,me))}catch(e){return null}})();if(g){g.n=1;g.hb='';if(x.rings)g.rings=x.rings;cur.lnWhy[cl0(best[0])]=g}
  if(his&&cl0(his)!==cl0(best[0])){var Jh=juz(fen),L={lab:his,c:Jh&&Jh.m[cl0(his)]>=150?'mid':'bad',moves:[his].concat(x.hisLine||[])};cur.rvL.push(L);
    var put=function(pv,a,b){L.moves=trimLine(fen,[his].concat((pv||[]).slice(0,5)),me,2);var w=x.hisWhy?{h:x.hisWhy}:null;if(!w)try{w=lnW(teachBad(fen,his,pv||[],me))}catch(e){}
      if(!w&&a!=null&&b!=null)w={h:t('onlyCmp','<b class="mono">'+esc(his)+'</b>',onlyEv(a),'<b class="mono">'+esc(best[0])+'</b>',onlyEv(b))};
      if(w){w.n=Math.max(w.n||2,Math.min(4,L.moves.length));cur.lnWhy[cl0(his)]=w}if(cur.rvWait){var rw=cur.rvWait;cur.rvWait=null;rw(rvLoses(fen,L.moves,me))}if(AN.on&&!AN.i_moved&&cl0(AN.moves[0])===cl0(his)){AN.moves=L.moves.slice();AN.known=AN.moves.length;if(EXP)EXP.re=1;else anRender()}};
    if(x.hisLine)put(x.hisLine,x.ea,x.eb);else{var c=new Chess(fen);if(c.move(his,{sloppy:true}))liveBA(fen,c.fen()).then(function(e){if(cur.rvTok!==tk)return;put(e&&e.pv,e&&e.a,e&&e.b)})}}
  guideRender()}
/* Dec 26 (his screenshot of ¿Cómo lo ganas? after a miss: "it doesn't let me go back to the start of the exercise, it forces me to go on"):
   after EVERY miss on the board there are two buttons, «Otra vez» and Siguiente. Otra vez = the same position from the start, no clock, and
   nothing counted again: cur.re is on while he repeats (gradeObj, markPuz, dlog, the clocks and the log do nothing), and the drill's own
   counters go back to what they were after the first answer (reBack). Drills: reGo(state, its next function); single exercises: itemAgain.
   A NEW DRILL that ends in pauseReview only needs its line in reD(). */
function reD(next){var k=next===defNext?'def':next===gameNext?'game':next===calcNext?'calc':next===judgeNext?'judge':next===convNext?'conv':next===thrNext?'thr':next===howNext?'how':next===tradeNext?'trade':null;return k?cur[k]:null}
function reBack(){var R=cur&&cur.re;if(!R||!R.D)return false;var D=R.D;Object.keys(D).forEach(function(k){if(k!=='tok'&&!(k in R.s))delete D[k]});Object.keys(R.s).forEach(function(k){if(k!=='tok')D[k]=R.s[k]});cur.re=null;return true}
function reGo(D,next){if(!D||!cur)return;var s={};Object.keys(D).forEach(function(k){s[k]=Array.isArray(D[k])?D[k].slice():D[k]});cur.re={D:D,s:s};D.n--;if(D.lives!=null)D.lives=Math.max(1,D.lives);
  if(EXP)expClose();dclkStop();anOff();cur.answered=false;cur.inPause=false;cur.revI=null;cur.rvTok=null;cur.rvWait=null;cur.expH=null;$('trBody').classList.remove('answered','drillrev','sfwatch');
  B.onMove=null;B.onTap=null;B.arrows=[];B.marks={};B.rings={};B.badges={};$('why').hidden=true;$('guide').hidden=true;$('choices').hidden=true;$('choices').innerHTML='';next()}
function reBtn(ok){return 1?'':'<button class="btn" id="bReAgain" type="button" aria-label="'+t('wqAgain')+'"><span class="agt">'+t('wqAgain')+'</span></button>'}
function reWire(D,next){var b=$('bReAgain');if(!b)return;tapLock(b);b.onclick=function(){reGo(D,next)}}
function itemAgain(){var it=X.items[X.i];if(!it)return;X.re=1;it._g=1;it.now=1;try{renderItem()}finally{X.re=0;delete it.now}}
var RE_T=['card','lpos','opun','mid','sys','sex','idea','puz','plan'];
/* the drills whose miss is held: the review of a miss first shows only his move */
function holdDrill(A){var fen=A[0],moves=A[1]||[],html=A[3],next=A[5],x=A[8]||{},rD=reD(next);if(A[2]||HOLD.rev||!rD||next===judgeNext||next===thrNext)return false;
  if(next===tradeNext&&!x.best)return false;   /* the play-out ended by itself (he was mated): nothing to hide */
  var me=B.flip?'b':'w',his=x.hd?null:hisMove(fen),ln=null;if(/^⏱/.test(html))his=null;if(his){if(x.his&&cl0(x.his)===cl0(his)&&x.hisLine)ln=x.hisLine;else if(moves.length>1&&cl0(moves[0])===cl0(his))ln=moves.slice(1)}
  var re=reBack(),best=x.best&&x.best[0]&&cl0(x.best[0])!==cl0(his||'')?x.best[0]:null;HOLD.tm=his?0:1;
  holdMiss({drill:1,hd:x.hd&&!/^⏱/.test(x.hd)?x.hd:null,fen:fen,me:me,flip:B.flip,his:his,line:ln,ea:x.ea,eb:x.eb,best:best,head:his?x.hdHead:null,why:his?x.hdWhy:null,again:function(){reGo(rD,next)},reveal:function(){var f=cur.onRev;pauseReview.apply(null,A);if(f)f()}});
  return true}
function pauseReview(fen,moves,ok,html,arrows,next,why,at,x){cur.onRev=null;if(!ok&&holdDrill([fen,moves,ok,html,arrows,next,why,at,x]))return;var re=reBack(),hk=HOLD.k===posKey(fen)&&HOLD.n>0;if(ok||HOLD.rev){HOLD.pc=null;HOLD.ask=null}if(ok&&moves&&moves[0])okMv(fen,moves[0]);if(x&&x.best&&x.best[0]){okMv(fen,x.best[0],true);juzSeed(fen,[x.best[0],x.his])}else if(moves&&moves[0])juzSeed(fen,[moves[0]]);
  cur.rvL=null;cur.lnWhy=null;cur.rvTok=null;
  dclkPause();cur.answered=true;cur.inPause=true;cur.revI=null;cur.revArrows=(arrows||[]).slice();$('trBody').classList.add('drillrev');cur.revs=cur.revs||[];if(!re||hk)cur.revs.push({fen:fen,moves:moves.slice(),ok:ok,html:html,arrows:(arrows||[]).slice(),why:why,flip:B.flip});cur.revNext=next;$('bPrevEx').disabled=false;
  $('trBody').classList.add('answered');if(why){$('why').innerHTML='';showWhy([why])}else{$('why').hidden=true}anSet(fen,moves,at!=null?Math.min(at,moves.length):Math.min(1,moves.length),0,ok?null:0);B.onMove=anMove;
  if(arrows&&arrows.length&&AN.i===AN.base){B.arrows=arrows;drawBoard()}
  $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=html+' <span class="small">'+t('flashReview')+'</span>';
  var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');var rD=reD(next);ch.innerHTML=(rD?reBtn(ok):'')+'<button class="btn primary" id="bPauseNext">'+t('flashNextR')+'</button>';
  tapLock($('bPauseNext'));reWire(rD,next);
  if(x&&x.best&&x.best[0]){try{var C0=cur,st1=null,go=function(bad){if(cur!==C0||!C0.inPause||!AN.on||AN.i_moved||AN.i!==0||AN.st!==st1||EXP)return;if(bad&&cur.rvL&&cur.rvL.length>1)cmpShow(1,Math.min(4,cur.rvL[1].moves.length));else autoStep(1,500)};
      cur.rvWait=!ok&&!HOLD.rev&&!x.show&&x.his?go:null;rvCompare(fen,B.flip?'b':'w',x);st1=AN.st;
      if(HOLD.rev)cmpShow(0,2);else if(!ok&&x.show&&cur.rvL.length>1)cmpShow(x.show,2);else if(!ok&&cur.rvWait){setTimeout(function(){if(cur===C0&&cur.rvWait===go){cur.rvWait=null;go(false)}},3200)}else if(!ok&&AN.i===0){if(x.his&&cur.rvL.length>1&&rvLoses(fen,cur.rvL[1].moves,B.flip?'b':'w'))go(true);else autoStep(1,900)}}catch(e){}}
  else if(x&&x.lnWhy){cur.lnWhy=x.lnWhy;guideRender()}
  if(x&&x.auto)autoStep(x.auto,900);
  $('bPauseNext').onclick=function(){anOff();cur.answered=false;cur.inPause=false;$('trBody').classList.remove('answered');$('trBody').classList.remove('drillrev');B.onMove=null;B.arrows=[];$('why').hidden=true;next();dclkResume()};
}
/* Game mode: no hints at all. A mix of positions — a threat against you, a tactic for you, or nothing special (a quiet move from his own games).
   He is told nothing; he has to find out what is going on, like in a real game. */
/* Dec 14 — MEJOR JUGADA ("a random button: you don't tell me what it is — a mate in one, winning a piece… only 1-2 move things, not the
   10-move games; afterwards yes/no and the best move; with a clock that starts at 30 s and goes down by levels — like in a real game").
   10 unlabeled positions mixed from the banks with a known answer: course/bank puzzles (mate, hanging piece, fork, back rank, pin, skewer…),
   ¿Cómo lo ganas? (HOWWIN), a free piece (FREE 'g'), a threat against him (defMake) and an unseen punish card. Runs on Game mode's
   gameNext; only the first move is judged; after it, the verdict names what it was. Speed ladder BEST_SEC; S.drill.best={lvl,runs,h}. */
var BEST_SEC=[0,30,25,20,16,13,10];
function allSeen(tk){$('boardwrap').hidden=true;$('fb').innerHTML='';$('prompt').innerHTML='<div class="bigq">'+t('allSeenT')+'</div><p class="lend">'+t('allSeenD',esc(t(tk)))+'</p>';cur.answered=true;setBtns({next:true})}
function bestSt(o){if(o){var q=S.drill.only;if(!q){var b0=bestSt();q=S.drill.only={best:0,bestT:0,runs:0,h:[],lvl:b0.lvl}}if(!q.lvl)q.lvl=1;return q}   /* Dec 17: Solo una jugada ×10 gets its own ladder (starts at Mejor jugada's level) */
  var s=S.drill.best||(S.drill.best={best:0,bestT:0,runs:0,h:[]});if(!s.lvl)s.lvl=1;return s}
function cl0(x){return String(x||'').replace(/[+#]/g,'')}
/* Dec 14 ("positions where I must find a precise move to keep the advantage, avoid a mate or avoid losing a piece — there I spend a lot of
   time and don't know what to do"): Solo una jugada. The why = what the other moves cost (kind) + what he did in his game and how long he thought */
/* Dec 14 (his screenshot: Qh4 vs axb6 — "I don't see why it was wrong, how do you lose? something is missing"): the verdict compares both
   moves with their numbers ("Con axb6 quedas en =; con Qh4, en +2,8") and ¿Por qué? walks both lines on the board, move by move, with
   the reason for the good one (teachWin) and the result of his (lineShow's ev: "tu ventaja se va: de +2.8 a 0.0"). Stockfish d22 on that
   one: Qh4 hits the h5 bishop twice and it cannot leave the h-file (Qxh2# would follow), so it falls. */
function onlyEv(cp){return Math.abs(cp)>=9000?(cp>0?'+M':'−M'):Math.abs(cp)<20?'=':(cp>0?'+':'−')+(Math.abs(cp)/100).toFixed(1).replace('.',LANG==='es'?',':'.')}
/* Dec 14 (his screenshot: Bf8 vs Bxd4 — "I don't see how it is lost, the bar doesn't show a loss either"): it is not lost — with
   Bxd4 he stays at +1.5, with Bf8 he wins material (+4.2). 'piece' rows only say the other move ends with less material than the best
   one, so the head now follows the real numbers: material lost / material won / still better but much less / advantage gone. */
function onlyMat(fen,line,me){try{var c=new Chess(fen),b0=bal(c,me);(line||[]).forEach(function(m){c.move(m,{sloppy:true})});return bal(c,me)-b0}catch(e){return 0}}
function onlyHead(r){var me=new Chess(r[0]).turn(),mo=onlyMat(r[0],r[7],me),mb=onlyMat(r[0],r[4],me);
  if(r[5]==='mate')return t('onlyHold_mate');if(mo<=-1&&mb>mo)return t('onlyHold_piece');if(mb>=mo+1)return t('onlyWins');if(r[9]>=100)return t('onlyMuch');return t('onlyHold_adv')}
/* Dec 14 ("a base behind the exercises: Stockfish says how much a move drops, and the program picks from a base of reasons the one
   that fits, in a simple sentence"): porque.js (window.WHY, tools/why_build.py) = for every Solo una jugada / Aprende planes / Cambios
   position, the 8 best moves + the stored ones at depth 18, each with its line and a reason code found by comparing its line with
   the best line (material: where it is lost and how — moved into a capture, stopped guarding, left in danger, fork, pin, more
   attackers than defenders; position: their castling / yours, a pawn break you allow, an open file at your king, a blocked pawn you
   free, an outpost, doubled or isolated pawns, the bishop pair). No clear reason = 'eval': only the numbers and both lines. */
function whyKey(f){return String(f).split(' ').slice(0,4).join(' ')}
function whyGet(fen){return window.WHY?WHY[whyKey(fen)]||null:null}
function whyMv(fen,san){var w=whyGet(fen);if(!w)return null;for(var k in w[3])if(cl0(k)===cl0(san))return {san:k,cp:w[3][k][0],pv:String(w[3][k][1]).split(' '),code:w[3][k].slice(2)};return null}
function whySeed(fen){var w=whyGet(fen);if(!w||w.seeded===fen)return w;w.seeded=fen;
  LV[fen]={s:w[1],pv:String(w[2]).split(' ')};
  for(var k in w[3]){try{var c=new Chess(fen);if(!c.move(k,{sloppy:true}))continue;var pv=String(w[3][k][1]).split(' ');LV[c.fen()]={s:-w[3][k][0],pv:pv.slice(1)}}catch(e){}}
  return w}
function whyAmt(n){n=Math.abs(n);return n<=1?t('wyP1'):t('wyMat',n)}
function whyTxt(fen,san){var w=whyGet(fen),m=whyMv(fen,san);if(!w||!m||!m.code||!m.code[0])return '';
  var M=function(x){return '<b class="mono">'+esc(x)+'</b>'},c=m.code,k=c[0],P=function(x){return pcName(x)},mm=M(m.san),bb=M(w[0]);
  switch(k){
    case 'best':return '';
    case 'ok':return t('wy_ok',mm,bb);
    case 'mate':return t('wy_mate',mm,M(c[1]));
    case 'missmate':return t('wy_missmate',bb,mm);
    case 'moved':return t('wy_moved',mm,P(c[1]),c[2],M(c[3]));
    case 'defender':return t('wy_defender',mm,c[3],P(c[1]),c[2],M(c[4]));
    case 'ignored':return t('wy_ignored',P(c[1]),c[2],mm,M(c[3]));
    case 'hang':return t('wy_hang',mm,P(c[1]),c[2],M(c[3]));
    case 'take':return t('wy_take',mm,P(c[1]),c[2],M(c[3]));
    case 'count':return t(c[1]?'wy_count2':'wy_count',mm,c[2],whyAmt(c[3]),M(c[1]));
    case 'forkc':return t('wy_forkc',mm,M(c[1]),M(c[2]),P(c[3]),c[4]);
    case 'fork':return t('wy_fork',mm,M(c[1]),P(c[2]),P(c[3]));
    case 'pin':return t('wy_pin',mm,M(c[1]),P(c[2]),c[3]);
    case 'nodef':return t('wy_nodef',mm,M(c[1]),P(c[2]),c[3],M(c[4]));
    case 'setup':return t('wy_setup',mm,M(c[1]),P(c[2]),c[3],M(c[4]));
    case 'lose':return t('wy_lose',mm,whyAmt(c[1]));
    case 'winmiss':return t('wy_winmiss',bb,whyAmt(c[2]),mm);
    case 'nocastle':return t('wy_nocastle',bb,mm);
    case 'castle':return t('wy_castle',mm);
    case 'deep':return t('wy_deep',mm);
    case 'break':return t('wy_break',mm,M(c[1]));
    case 'file':return t('wy_file',mm,c[1]);
    case 'shield':return t('wy_shield',mm);
    case 'unblock':return t('wy_unblock',mm,c[1],P(c[2]));
    case 'passed':return t('wy_passed',mm,c[1]);
    case 'outpost':return t('wy_outpost',mm,P(c[1]),c[2]);
    case 'doubled':return t('wy_doubled',mm,c[1]);
    case 'isolated':return t('wy_isolated',mm,c[1]);
    case 'bpair':return t('wy_bpair',mm);
    case 'mob':return t('wy_mob',mm);
    case 'mymob':return t('wy_mymob',mm);
    default:return t('wy_eval',mm)}}
function onlyWhy(x,san){var r=x.r,k=r[5],o=cl0(san||'')===cl0(r[6])||!san?r[6]:null,wm=!o&&san?whyMv(r[0],san):null;
  return onlyHead(r)+' '+(o?t('onlyCmp','<b class="mono">'+esc(o)+'</b>',onlyEv(r[9]),'<b class="mono">'+esc(r[3][0])+'</b>',onlyEv(r[8])):wm?t('onlyCmp','<b class="mono">'+esc(wm.san)+'</b>',onlyEv(wm.cp),'<b class="mono">'+esc(r[3][0])+'</b>',onlyEv(r[8])):'')+' '+(r[14]?t('onlyGameMiss',r[10],'<b class="mono">'+esc(r[11])+'</b>'):t('onlyGameOk',r[10]))}
function onlyGm(x){var r=x.r;return r[14]?t('onlyGameMiss',r[10],'<b class="mono">'+esc(r[11])+'</b>'):t('onlyGameOk',r[10])}
function onlyWhyBtn(x,fen,his,me){var r=x.r,ch=$('choices'),flip=me==='b',best=r[3][0],btn,isO=cl0(his)===cl0(r[6]),mine=isO&&r[7]?r[7].slice(0,8):null,ev=isO?r[9]:null,wm=whyMv(fen,his),wt=whyTxt(fen,his);
  if(wm&&!mine){mine=wm.pv.slice(0,8);ev=wm.cp}
  if(cl0(his)===cl0(best))return;
  var alive=function(){return btn&&document.body.contains(btn)};
  var bubble=function(html){var g=$('guide');g.innerHTML='<div class="gtxt"><div class="lsbody" id="lsTxt">'+html+'</div></div>';g.hidden=false;try{fitGuide()}catch(e){}};
  var tw=null;try{tw=teachWin(fen,r[4],me)}catch(e){}
  var both=function(){return '<div class="lsadd"><button class="btn" id="onB" type="button">▶ '+t('onlyWith','<span class="mono">'+esc(best)+'</span>')+'</button><button class="btn" id="onM" type="button">▶ '+t('onlyWith','<span class="mono">'+esc(his)+'</span>')+'</button></div>'};
  var wire=function(){var a=$('onB'),b=$('onM');
    if(a)a.onclick=function(){B.arrows=[];lineShow(fen,r[4].slice(0,8),me,flip,function(){if(alive())lsAdd(both().replace('lsadd','lsadd onagain'));wire()},true,{before:r[8],after:r[8]})};
    if(b)b.onclick=function(){B.arrows=[];lineShow(fen,mine,me,flip,function(){if(alive())lsAdd(both());wire()},true,{before:r[8],after:ev})}};
  var show=function(){anOff();var wc=wm&&wm.code&&wm.code[0],twT=tw&&tw.txt?tw.txt.charAt(0).toUpperCase()+tw.txt.slice(1):'';if(wt&&wc&&['eval','deep','ok'].indexOf(wc)<0)twT='';bubble((wt?wt+' ':'')+(twT?twT:(!isO&&ev!=null?t('onlyCmp','<b class="mono">'+esc(his)+'</b>',onlyEv(ev),'<b class="mono">'+esc(best)+'</b>',onlyEv(r[8])):t('onlySee')))+both());wire()};
  var go=function(){if(!alive())return;btn.disabled=true;
    if(mine){btn.disabled=false;show();return}
    var c=new Chess(fen);if(!c.move(his,{sloppy:true})){btn.disabled=false;return}
    bubble(t('cvWhySearch'));lv(c.fen()).then(function(post){if(!alive())return;btn.disabled=false;mine=[his].concat(post&&post.pv?post.pv.slice(0,7):[]);ev=post?-post.s:null;show()})};
  ch.insertAdjacentHTML('afterbegin','<button class="btn" id="bCvWhy" type="button">'+t('cvWhyBtnS')+'</button>');btn=$('bCvWhy');btn.onclick=go}
/* what the review of a Mejor jugada position compares: the good line with its reason, his move with its reply */
function bestCmp(x,fen,his,bx,ok){var o={best:bx.line&&bx.line.length?bx.line:[bx.san],his:ok?null:his},r=x.r,me=new Chess(fen).turn();
  if(x.type==='how')o.why=howTag(r)+' '+t('hwWin',howGain(r[5]));
  if(x.type==='free')o.why=/#/.test(bx.san||'')?t('stMate'):freeWhy(fen,r[3]);if(x.type==='pun'){var tp=null;try{tp=lnW(teachWin(fen,o.best,me))}catch(e){}o.why=tp?tp.h:t('bestKind',t(bx.k))}
  if(x.type==='only'){var tw=null;try{tw=lnW(teachWin(fen,r[4],me))}catch(e){}o.why=(tw?tw.h+' ':'')+onlyHead(r)+' <span class="gsm">'+onlyGm(x)+'</span>';
    if(his&&!ok){var isO=cl0(his)===cl0(r[6]),wm=whyMv(fen,his),wt=whyTxt(fen,his),wc=wm&&wm.code&&wm.code[0];if(isO&&r[7])o.hisLine=r[7].slice(1,7);else if(wm)o.hisLine=wm.pv.slice(1,7);
      var ev=isO?r[9]:wm?wm.cp:null;if(wt&&['eval','deep','ok'].indexOf(wc)<0)o.hisWhy=wt;else if(ev!=null)o.hisWhy=t('onlyCmp','<b class="mono">'+esc(his)+'</b>',onlyEv(ev),'<b class="mono">'+esc(r[3][0])+'</b>',onlyEv(r[8]))}}
  return o}
function bestOf(x,fen){
  if(x.type==='how')return {san:x.r[4][0],line:x.r[4],k:'bk_how'};
  if(x.type==='only')return {san:x.r[3][0],line:x.r[4].slice(0,6),k:'bk_only_'+x.r[5]};
  if(x.type==='free')return {san:x.r[4],line:[x.r[4]],k:'bk_free'};
  var c=x.c;return {san:c.best,line:c.pvBest&&c.pvBest.length?c.pvBest.slice(0,4):[c.best],k:'bk_pun'}}
function bestOk(x,fen,mv){var s=cl0(mv.san);
  if(x.type==='how')return x.r[3].map(cl0).indexOf(s)>=0;
  if(x.type==='only')return x.r[3].map(cl0).indexOf(s)>=0;
  if(x.type==='free')return s===cl0(x.r[4])||(!!mv.captured&&freeGain(fen,mv.to)>=2);
  return s===cl0(x.c.best)||(x.c.alts||[]).map(cl0).indexOf(s)>=0}
function loadBest(){var N=(cur.it&&cur.it.n)||10,st=bestSt(!!(cur.it&&cur.it.only)),L=[],shuf=function(a){return a.sort(function(){return Math.random()-.5})};
  var onlyM=!!(cur.it&&cur.it.only),nOnly=window.ONLY?(onlyM?N:3):0,nHow=onlyM?0:window.HOWWIN?2:0,nFree=onlyM?0:window.FREE?2:0,nDef=onlyM?0:1,nPun=onlyM?0:1,nCalm=onlyM?0:window.FREE?3:0;
  /* Dec 14 ("if I already did the exercise, don't put it here; if I do it here, don't use it in another section; one day tell me you finished
     everything"): only positions never shown in ANY section (seenPuz stamps the id and the board, shared by every drill and synced) */
  var sn=seenView(),fresh=function(a,k){return shuf(a.filter(function(r){return !seenAny(k+r[0])}))};
  /* Solo una jugada: his misses first (the file is ordered that way), then the rest; never a position seen anywhere */
  (window.ONLY||[]).filter(function(r){return !seenAny('on:'+r[0])}).slice(0,Math.max(nOnly*4,12)).sort(function(a,b){return (b[14]-a[14])||Math.random()-.5}).slice(0,nOnly).forEach(function(r){L.push({type:'only',r:r})});
  fresh(window.HOWWIN||[],'hw:').slice(0,nHow).forEach(function(r){L.push({type:'how',r:r})});
  fresh((window.FREE||[]).filter(function(r){return r[2]==='g'}),'fr:').slice(0,nFree).forEach(function(r){L.push({type:'free',r:r})});
  /* Dec 21 (his words: "in the exercise someone always tells you there is a mate or something in danger; in a game nobody tells you
     anything"): 3 of 10 positions have NOTHING to find (gratis.js 'n' rows: no capture wins material, checked with Stockfish; some hold a
     tempting capture that loses) — any sensible move that keeps the position is right, judged by the same quick look as everything else */
  fresh((window.FREE||[]).filter(function(r){return r[2]==='n'}),'fr:').slice(0,nCalm).forEach(function(r){L.push({type:'calm',r:r})});
  cardsOf('punish').filter(function(c){return !isDone(c)&&c.best}).sort(function(){return Math.random()-.5}).slice(0,nPun).forEach(function(c){L.push({type:'pun',c:c})});
  var dp=defReal().concat(puzPool(['mate1','hanging','backrank','fork'],1500)).filter(function(it){return !sn[it.p.id]}),nd=0,used={};for(var i=0;i<dp.length&&nd<nDef;i++){var d=defMake(dp[i]);if(d){d.type='def';L.push(d);nd++;used[dp[i].p.id]=1}}
  /* the rest: short puzzles (first move judged), never seen first */
  if(!onlyM)puzPool(['mate1','hanging','fork','backrank','pin','skewer','discovered','mate2','trapped','defender'],1500).filter(function(it){return it.p.m.length<=4&&!sn[it.p.id]&&!used[it.p.id]}).slice(0,Math.max(0,N-L.length)).forEach(function(it){L.push({type:'tac',it:it})});
  L=shuf(L).slice(0,N);if(!L.length){allSeen(onlyM?'onlyT':'bestT');return}
  cur.game={list:L,n:0,ok:0,total:L.length,t0:now(),best:1,sec:BEST_SEC[st.lvl],lvl:st.lvl,times:[]};setBar(null,false);setBtns({});
  readyGate((onlyM?t('onlyT'):t('bestT'))+' · '+t('sfLvl',st.lvl),onlyM?t('onlyGate'):t('bestGate'),String(cur.game.sec),gameNext)}
function bestEnd(){var G=cur.game,st=bestSt(!!(cur.it&&cur.it.only)),sec=Math.round((now()-G.t0)/1000),pct=G.total?G.ok/G.total:0,avg=G.times.length?G.times.reduce(function(a,b){return a+b},0)/G.times.length:99;
  st.runs++;addTot('best',G.ok);if(cur.it&&cur.it.only&&!cur.stopped&&G.total>=3)markW('only');if(G.ok>st.best){st.best=G.ok;st.bestT=sec}
  var up=!cur.stopped&&G.total>=5&&pct>=.9&&avg<=G.sec*.6&&st.lvl<BEST_SEC.length-1,down=!cur.stopped&&G.total>=5&&pct<=.6&&st.lvl>1;
  if(up)st.lvl++;else if(down)st.lvl--;st.h=(st.h||[]).concat([[today(),G.ok,G.total,Math.round(avg*10)/10,G.lvl]]).slice(-60);save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;G.done=true;
  var lim=Math.floor(BEST_SEC[st.lvl]*6)/10,stay=st.lvl>=BEST_SEC.length-1?t('bestTop',st.lvl,BEST_SEC[st.lvl]):t('bestStay',st.lvl,BEST_SEC[st.lvl],String(lim).replace('.',','));
  endPage({F:G,ok:G.ok,total:G.total,sec:sec,avg:G.times.length?avg:0,lines:[G.total<5?'':up?t('bestUp',st.lvl,BEST_SEC[st.lvl]):down?t('bestDown',st.lvl,BEST_SEC[st.lvl]):stay]});
  itemDone(pct>=.8);setBtns({next:true})}
function loadGame(){
  if(cur.it&&cur.it.f==='mygames'){   /* Nov 23 (his idea): positions from HIS games, unlabeled — the moments he found the only good move
     (buenas.js) mixed with his mistake positions. Repeating a good move proves it was not luck. */
    var N0=(cur.it&&cur.it.n)||8,sh0=function(a){return a.sort(function(){return Math.random()-.5})},M=[];
    var gAll=freshFirst((window.GOOD||[]).slice(),function(r){return 'gd:'+r[0]}),gSac=gAll.filter(function(r){return r[7]}),gOk=gAll.filter(function(r){return !r[7]});
    /* at least one sacrifice he missed per round (Nov 23: "a good sacrifice is really difficult to see") */
    var mines=cardsOf('mine').filter(function(c){return !isDone(c)&&c.pvBad&&c.line&&c.line.length}).sort(function(){return Math.random()-.5}).slice(0,Math.floor(N0/2)).map(function(c){return {type:'mine',c:c}});
    var goods=(gSac.length?[gSac[0]]:[]).concat(gOk).slice(0,N0-mines.length).map(function(r){return {type:'good',r:r}});
    M=sh0(goods.concat(mines));cur.game={list:M,n:0,ok:0,total:M.length,t0:now()};setBar(null,false);setBtns({});readyGate(t('mgT'),t('mgQ'),'45',gameNext);return}
  if(cur.it&&cur.it.f==='best'){loadBest();return}
  var L=[],shuf=function(a){return a.sort(function(){return Math.random()-.5})};
  var N=(cur.it&&cur.it.n)||10,ND=Math.round(N*.3),NT=Math.round(N*.4),NQ=Math.max(1,N-ND-NT);
  var dp=defReal().concat(puzPool(['mate1','hanging','backrank','fork'],1500)),nd=0;for(var i=0;i<dp.length&&nd<ND;i++){var x=defMake(dp[i]);if(x){x.type='def';L.push(x);nd++}}
  puzPool(['hanging','fork','pin','skewer','discovered','backrank','mate1','mate2','trapped','defender','smothered'],1450).slice(0,NT).forEach(function(it){L.push({type:'tac',it:it})});
  /* the moment in his own games right before it fell apart (he asked: "show me the 1-2 moves that destroy everything") */
  var mc=cardsOf('mine').filter(function(c){return !isDone(c)&&visOf(c)!=='win'&&c.pvBad&&c.line&&c.line.length}).sort(function(){return Math.random()-.5}).slice(0,Math.min(2,NQ-1));mc.forEach(function(c){L.push({type:'mine',c:c})});
  var qs=[];Object.keys(PLANS).forEach(function(k){PLANS[k].forEach(function(p){qs.push({type:'quiet',p:p,tag:k})})});freshFirst(qs,function(q){return 'pl:'+q.p.fen}).slice(0,NQ-mc.length).forEach(function(q){L.push(q)});
  cur.game={list:shuf(L),n:0,ok:0,total:L.length,t0:now()};setBar(null,false);setBtns({});readyGate(t('gameT'),t('gateGame'),'45',gameNext);

}
function gameHead(){var G=cur.game;return '<div class="op">'+(G.best?'':kindPill('idea',t('gameT'))+' ')+'<span class="counter">'+Math.min(G.n+1,G.total)+'/'+G.total+' · ✓ '+G.ok+'</span></div>'}
function gameNext(){
  var G=cur.game;if(G.n>=G.total){gameEnd();return}
  var x=G.list[G.n],fen,me,last=null,prev=null;anOff();cur.answered=false;$('choices').hidden=true;$('fb').innerHTML='';$('fb').className='feedback';
  seenPuz(x.type==='def'?x.pid:x.type==='tac'?x.it.p.id:x.type==='how'?'hw:'+x.r[0]:x.type==='only'?'on:'+x.r[0]:x.type==='free'||x.type==='calm'?'fr:'+x.r[0]:x.type==='pun'?x.c.id:x.type==='quiet'?'pl:'+x.p.fen:x.type==='mine'?x.c.id:x.type==='good'?'gd:'+x.r[0]:null);if(x.type==='mine')cardShown(x.c);  if(x.type==='def'){fen=x.d.fen();prev=x.prev||null;last=x.last||null}else if(x.type==='how'||x.type==='free'||x.type==='only'||x.type==='calm'){fen=x.r[0];prev=x.r[1];last=(x.type==='how'||x.type==='only')&&x.r[2]?x.r[2]:lastSanTo(prev,fen)}else if(x.type==='pun'){fen=x.c.id.slice(2)+' 0 1';last=x.c.oppMove||null;if(x.c.line&&x.c.line.length){prev=fenOf(x.c.line.slice(0,-1));last=x.c.line[x.c.line.length-1]}cardShown(x.c)}else if(x.type==='quiet'){fen=x.p.fen;prev=x.p.prev||null;last=prev?lastSanTo(prev,fen):null}else if(x.type==='good'){fen=x.r[0];prev=x.r[4]||null;last=prev?lastSanTo(prev,fen):null}else if(x.type==='mine'){fen=fenOf(x.c.line);last=x.c.line[x.c.line.length-1];prev=fenOf(x.c.line.slice(0,-1))}else{var a=afterFirst(x.it.p);fen=a.c.fen();last=a.m.san;prev=x.it.p.fen}
  me=new Chess(fen).turn();matChip(fen,me);setBoard(fen,me==='b',last,prev);slideIn();warmLook(fen);
  $('prompt').innerHTML=gameHead()+'<div class="bigq">'+t('gameQ')+'</div><p class="small">'+sideTxt(me)+'</p>';
  B.locked=false;B.onMove=function(mv){B.locked=true;B.onMove=null;G.n++;
    var done=function(ok,h,arr,moves,why,xr,at){if(ok)G.ok++;(G.res=G.res||[]).push(ok);if(G.best){var sec0=(now()-G.tq)/1000;if(ok)G.times.push(sec0);try{dlog('best:'+x.type,fen,ok,Math.round(sec0),0,mv.san)}catch(e){}}pauseReview(fen,moves||[mv.san],ok,h,arr,gameNext,why,at,xr)};
    if(x.type==='calm'){$('fb').className='feedback';$('fb').textContent=t('thinking');
      liveBA(fen,B.chess.fen()).then(function(e){var ok=e.a!=null&&e.b!=null&&wp(e.a)>=wp(e.b)-10;lv(fen).then(function(b){var bs=b&&b.pv&&b.pv[0],ar=!ok&&bs?arrowFor(fen,bs,'#2C8A57'):null;
        done(ok,(ok?'✓ '+t('calmOk'):'✗ '+t('calmBad','<b class="mono">'+esc(mv.san)+'</b>',evalTxt(e.b),evalTxt(e.a),bs?'<b class="mono">'+esc(bs)+'</b>':'…')),ar?[ar]:[],[mv.san].concat((e.pv||[]).slice(0,4)),'',ok?{lnWhy:(function(o){o[cl0(mv.san)]={h:t('calmWas'),nr:1};return o})({})}:{best:b&&b.pv&&b.pv.length?b.pv.slice(0,4):[mv.san],his:mv.san,hisLine:(e.pv||[]).slice(0,5),ea:e.a,eb:e.b,why:t('calmWas'),show:1})})});return}
    if(x.type==='how'||x.type==='free'||x.type==='pun'||x.type==='only'){var bx=bestOf(x,fen),okb=bestOk(x,fen,mv),ba=arrowFor(fen,okb?mv.san:bx.san,'#2C8A57');
      done(okb,(okb?'✓ '+t('bestOk','<b class="mono">'+esc(mv.san)+'</b>'):'✗ '+t('bestWas','<b class="mono">'+esc(bx.san)+'</b>')),ba?[ba]:[],okb&&cl0(mv.san)!==cl0(bx.san)?[mv.san]:bx.line,'',bestCmp(x,fen,mv.san,bx,okb),okb?undefined:0);return}
    if(x.type==='def'){defDelayCheck(x,fen,mv.san,B.chess.fen(),function(chk,ca){var dl=!!(x.delay&&x.delay[mv.san]),ok=!dl&&(chk||x.good.indexOf(mv.san)>=0),th=t(x.kind==='mate'?'defIsMate':'defIsHang',sanList(x.th));
      var fa=(dl||ok)?defFixArrow(x,fen,mv.san):null;done(ok,(dl?'✗ '+th+' '+defOkTxt(x,mv.san,''):ok?'✓ '+t('gameDefOk')+' '+th+(chk?defMateTxt(ca,mv.san):defBetterTxt(x,mv.san)):'✗ '+t('gameWasDef')+' '+th+' '+t('defGoodWere',sanList(x.fix||x.good))),x.th.slice(0,2).map(function(m){return {from:m.from,to:m.to,c:'#B4202F'}}).concat(fa?[fa]:[]),ok?null:defRun(fen,mv.san,x),fold(t('stThreat'),story(flipTurn(fen,me==='w'?'b':'w'),[x.th[0].san],me,1)),ok?null:{auto:1})});return}
    if(x.type==='tac'){var p=x.it.p,want=p.m[1],ok2=mv.san===want||(p.m.length===2&&B.chess.in_checkmate()),nm=esc(tt(x.it.l.t));
      var ar=arrowFor(fen,want,'#2C8A57');
      markPuz(p,ok2);done(ok2,ok2?'✓ '+t('gameTacOk',nm):'✗ '+t('gameWasTac',nm,'<b class="mono">'+esc(want)+'</b>'),ok2?[]:(ar?[ar]:[]),p.m.slice(1),fold(t('stStep'),story(fen,p.m.slice(1),me,8)),{best:p.m.slice(1),his:ok2?null:mv.san},ok2?undefined:0);return}
    if(x.type==='mine'){var c=x.c,tb=teachBad(fen,c.played,c.pvBad,me),box=tb?teachBox(tb):'',ba=arrowFor(fen,c.best,'#2C8A57'),bd=arrowFor(fen,c.played,'#B4202F'),
        why=box+fold(t('stIf',esc(c.played)),story(fen,[c.played].concat(c.pvBad),me,4))+fold(t('stBest',esc(c.best)),story(fen,c.pvBest&&c.pvBest.length?c.pvBest:[c.best],me,5)),
        P='<b class="mono">'+esc(c.played)+'</b>',Bm='<b class="mono">'+esc(c.best)+'</b>',fin=function(ok){if(!cur.re){c.last=ok?1:0;save()}done(ok,ok?'✓ '+t('gameMineOk',P):'✗ '+t(mv.san===c.played?'gameMineSame':'gameMineBad',P,Bm),ok?[bd]:[ba,bd],ok?[mv.san]:[c.played].concat(c.pvBad),why)};
      if(mv.san===c.best||(c.alts||[]).indexOf(mv.san)>=0){fin(true);return}
      if(mv.san===c.played){fin(false);return}
      $('fb').className='feedback';$('fb').textContent=t('thinking');
      liveBA(fen,B.chess.fen()).then(function(x){fin(x.a!=null&&x.b!=null&&wp(x.a)>=wp(x.b)-8)});return}
    if(x.type==='good'){var g=x.r,gm='<b class="mono">'+esc(g[2])+'</b>',ga=arrowFor(fen,g[2],'#2C8A57'),gwhy=fold(t('stBest',esc(g[2])),story(fen,g[3].split(' '),me,5)),
        gfin=function(ok,pv){done(ok,ok?'✓ '+(g[7]?t('gameSacOk',gm,'<b class="mono">'+esc(g[8])+'</b>'):t('gameGoodOk',gm)):'✗ '+(g[7]?t('gameSacBad',gm,'<b class="mono">'+esc(g[8])+'</b>'):t('gameGoodBad',gm)),ok?[]:(ga?[ga]:[]),ok?g[3].split(' '):[mv.san].concat(pv||[]),gwhy)};
      if(mv.san===g[2]||(g[6]||[]).indexOf(mv.san)>=0){gfin(true);return}
      $('fb').className='feedback';$('fb').textContent=t('thinking');
      liveBA(fen,B.chess.fen()).then(function(x){gfin(x.a!=null&&x.b!=null&&wp(x.a)>=wp(x.b)-6,x.pv.slice(0,4))});return}
    /* quiet: ask the engine whether his move keeps the position */
    var q=x.p,st=stratById(x.tag),bestA=arrowFor(fen,q.best,'#2C8A57');
    if(mv.san===q.best){done(true,'✓ '+t('gameQuietBest',esc(tt(st.t))),[],q.pv,fold(t('stPlan',esc(q.best)),story(fen,q.pv,me,4)));return}
    $('fb').className='feedback';$('fb').textContent=t('thinking');
    liveBA(fen,B.chess.fen()).then(function(x){var mine=x.a==null?q.s:x.a,bef=x.b==null?q.s:x.b,ok3=wp(mine)>=wp(bef)-7,ev=evalTxt(mine);   /* same quick look before and after (it compared a deep stored number with a quick look) */
      done(ok3,ok3?'✓ '+t('gameQuietOk2',ev,'<b class="mono">'+esc(q.best)+'</b>',esc(tt(st.t))):'✗ '+t('gameQuietBad',ev,evalTxt(bef),'<b class="mono">'+esc(q.best)+'</b>',esc(tt(st.t))),bestA?[bestA]:[],null,fold(t('stPlan',esc(q.best)),story(fen,q.pv,me,4)))});
  };
  var myPos=G.n;G.tq=now();dclkStart(G.sec||45,function(){if(!cur||cur.game!==G||G.n!==myPos||cur.answered)return;B.locked=true;B.onMove=null;G.n++;var T='⏱ '+t('timeOut')+' ';(G.res=G.res||[]).push(false);
    if(x.type==='calm'){try{dlog('best:calm',fen,false,G.sec,1,'')}catch(e){}pauseReview(fen,[],false,T+t('calmTime'),[],gameNext,'');return}
    if(x.type==='how'||x.type==='free'||x.type==='pun'||x.type==='only'){var bt=bestOf(x,fen),bta=arrowFor(fen,bt.san,'#2C8A57');try{dlog('best:'+x.type,fen,false,G.sec,1,'')}catch(e){}
      pauseReview(fen,bt.line,false,T+t('bestWas','<b class="mono">'+esc(bt.san)+'</b>'),bta?[bta]:[],gameNext,'',0,bestCmp(x,fen,null,bt,false));return}
    /* Nov 27 (his screenshot: the clock hit 0:00.0 on a 'Tus partidas' position and the screen stayed empty — no solution, no Next):
       'good' positions (moves he found in his own games) had no timeout branch and fell into the quiet one, which crashed */
    try{
    if(x.type==='good'){var g0=x.r,gm0='<b class="mono">'+esc(g0[2])+'</b>',ga0=arrowFor(fen,g0[2],'#2C8A57');
      pauseReview(fen,g0[3].split(' '),false,T+(g0[7]?t('gameSacBad',gm0,'<b class="mono">'+esc(g0[8])+'</b>'):t('gameGoodBad',gm0)),ga0?[ga0]:[],gameNext,fold(t('stBest',esc(g0[2])),story(fen,g0[3].split(' '),me,5)));return}
    if(x.type==='def'){var th=t(x.kind==='mate'?'defIsMate':'defIsHang',sanList(x.th)),ga=arrowFor(fen,x.good[0],'#2C8A57');
      pauseReview(fen,[],false,T+t('gameWasDef')+' '+th+' '+t('defGoodWere',sanList(x.fix||x.good)),x.th.slice(0,2).map(function(m){return {from:m.from,to:m.to,c:'#B4202F'}}).concat(ga?[ga]:[]),gameNext,fold(t('stThreat'),story(flipTurn(fen,me==='w'?'b':'w'),[x.th[0].san],me,1)));return}
    if(x.type==='tac'){var p=x.it.p,want=p.m[1],ar=arrowFor(fen,want,'#2C8A57');
      pauseReview(fen,p.m.slice(1),false,T+t('gameWasTac',esc(tt(x.it.l.t)),'<b class="mono">'+esc(want)+'</b>'),ar?[ar]:[],gameNext,fold(t('stStep'),story(fen,p.m.slice(1),me,8)),0,{best:p.m.slice(1)});return}
    if(x.type==='mine'){var c=x.c,ba2=arrowFor(fen,c.best,'#2C8A57'),bd2=arrowFor(fen,c.played,'#B4202F');c.last=0;save();
      pauseReview(fen,[c.played].concat(c.pvBad),false,T+t('gameMineBad','<b class="mono">'+esc(c.played)+'</b>','<b class="mono">'+esc(c.best)+'</b>'),[ba2,bd2].filter(Boolean),gameNext,fold(t('stIf',esc(c.played)),story(fen,[c.played].concat(c.pvBad),me,4)));return}
    var q=x.p,bA=arrowFor(fen,q.best,'#2C8A57');
    pauseReview(fen,q.pv||[q.best],false,T+t('gameQuietBest0','<b class="mono">'+esc(q.best)+'</b>'),bA?[bA]:[],gameNext,fold(t('stPlan',esc(q.best)),story(fen,q.pv,me,4)))
    }catch(e){pauseReview(fen,[],false,T,[],gameNext,'')}});
}
function gameEnd(){dclkStop();if(cur.game&&cur.game.best){bestEnd();return}
  var G=cur.game,gk=cur.it&&cur.it.f==='mygames'?'mygames':'game',sec=Math.round((now()-G.t0)/1000),s=S.drill[gk]||(S.drill[gk]={best:0,bestT:0,runs:0});s.runs++;addTot(gk,G.ok);var better=G.ok>s.best;if(better){s.best=G.ok;s.bestT=sec}save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;G.done=true;
  endPage({F:G,ok:G.ok,total:G.total,sec:sec,lines:[better&&G.ok?t('newBest'):'']});itemDone(G.total>0&&G.ok>=G.total*.7);setBtns({next:true});
}
function defEnd(){dclkStop();
  var D=cur.def,sec=Math.round((now()-D.t0)/1000),s=S.drill.defend||(S.drill.defend={best:0,bestT:0,runs:0});s.runs++;addTot('defend',D.ok);var better=D.ok>s.best;if(better){s.best=D.ok;s.bestT=sec}save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;D.done=true;
  endPage({F:D,ok:D.ok,total:D.total,sec:sec,lines:[better&&D.ok?t('newBest'):'']});itemDone(D.total>0&&D.ok>=D.total*.75);setBtns({next:true});
}
/* Calculation ladder (Nov 17, "I'm really bad at calculating, I need 3-4 tries for small calculations"): the board does NOT move.
   He picks his moves from 4 choices (the wrong ones are other checks/captures) and reads the replies as text, then checks it on the board.
   Level = how many of his moves (2-4) and puzzle rating; goes up at >=80%, down at <=40%. Every second position is an attack AGAINST him
   (his last move allowed it): he picks the ATTACKER's moves — mostly queen + another piece — so he learns to see them coming. */
/* Nov 19: he is ~1400 — puzzles stay near his level (at most ~+200) */
var CALC=[null,{len:4,r:1250,st:2},{len:4,r:1450,st:2},{len:6,r:1350,st:3},{len:6,r:1500,st:3},{len:8,r:1600,st:4}];
var CALC_ATT=['mate2','mate3','backrank','anastasia','arabian','smothered','doublecheck','attraction','deflection','fork','discovered'];
function calcLvl(){var s=S.drill.calc||(S.drill.calc={best:0,bestT:0,runs:0});return Math.max(1,Math.min(5,s.lvl||1))}
function calcPool(lvl,att){
  var out=[],LS=CURSO.lessons.concat(WEAKL.calc&&!att?[WEAKL.calc]:[]);for(var L=lvl;L>=1&&out.length<6;L--){var c=CALC[L];
    LS.forEach(function(l){if(att&&CALC_ATT.indexOf(l.id)<0)return;l.p.forEach(function(p){
      if(p.m.length!==c.len||p.r>c.r||(L<lvl&&p.r<CALC[L].r-400))return;
      if(att&&!p.m.slice(1).some(function(s,i){return i%2===0&&/^Q/.test(s)}))return;   /* attacker's queen takes part */
      out.push({l:l,p:p})})})}
  return freshFirst(out,function(x){return x.p.id});
}
/* Nov 20 ("I lose time reading what I have to do"): every timed drill starts with a ready screen — what to do in one line and the
   seconds per position, board hidden — and the clock starts only on "¡Listo!". */
/* Dec 2 ("before the exercise starts, say what it is about — clear, few words, centred — then Siguiente, so the exercise itself has
   little text"): the first item of a block (cards of one kind, puzzles of one lesson, opening punish, opening positions) gets the same
   centred intro card the timed drills already had (readyGate). A theory screen right before is already the intro. */
function blockGate(it){if(!it||it._g||it.rv||it.gr)return null;var key=function(q){if(!q)return '';if(q.t==='card'){var c=S.cards[q.id];return 'card:'+(c?c.kind:'')}if(q.t==='puz')return 'puz:'+q.l;return q.t+(q.rp?'r':'')};
  var k=key(it),prev=X.items[X.i-1];if(prev&&key(prev)===k)return null;if(prev&&prev.t==='theory'&&it.t==='puz'&&prev.l===it.l)return null;
  if(k==='card:mine')return [t('gMineT'),t('gMineL')];if(k==='card:punish')return [t('gPunT'),t('gPunL')];
  if(X.src==='pat'&&it.t==='puz'){if(it.mix)return prev&&prev.mix?null:[tt(patCat(it.mix).t),t('patMixL')];if(it.rv)return prev&&prev.rv?null:[t('patRevT'),t('patRevL')];var pl=lessonById(it.l);if(pl)return [tt(pl.t),(pl.body[LANG]||pl.body.es)[0]]}
  if(it.t==='puz')return it.l==='w_mnet'?[t('wt_mnet'),t('gMnetL')]:[t('gPuzT'),t('gPuzL')];
  if(it.t==='mid'){if(X.mg&&X.mg[it.g==='rk'?1:0])return null;X.mg=X.mg||[];X.mg[it.g==='rk'?1:0]=1;return it.g==='rk'?[t('gRkT'),t('gRkL')]:[t('gMidT'),t('gMidL')]}if(it.t==='mist')return it.rp?[t('miBackT'),t('miBackL')]:[t('miT'),t('miGate')];if(it.t==='guess')return [t('gsT'),t('gsGateL')];if(it.t==='sys'){if(prev&&prev.t==='systh')return null;return [t('sysT'),t('sysGateL')]}if(it.t==='gam'){if(prev&&(prev.t==='gplan'||prev.t==='gam'))return null;return [gamTx(it.g,'t','gamT'),gamTx(it.g,'gate','gamGateL')]}if(it.t==='opun')return [t('gOpunT'),t('gOpunL')];if(it.t==='lpos')return [t('gLposT'),t('gLposL')];return null}
/* text that does not fit its box gets smaller (never a scroll bar, never a taller box): every text element inside `root` is scaled down
   in steps until fits() is true (min 58 %); buttons keep their size */
function shrinkFit(root,fits,min){if(!root)return;var all=[root].concat([].slice.call(root.querySelectorAll('*'))).filter(function(e){return !(e.closest&&e.closest('button,svg'))});
  all.forEach(function(e){if(e.dataset&&e.dataset.fz0){e.style.removeProperty('font-size');delete e.dataset.fz0}});
  if(fits())return;var base=all.map(function(e){return parseFloat(getComputedStyle(e).fontSize)||16});
  for(var z=.94;z>=(min||.57);z-=.06){all.forEach(function(e,i){e.style.setProperty('font-size',(base[i]*z).toFixed(1)+'px','important');e.dataset.fz0='1'});if(fits())return}}
function fitSlot(){var tb=$('trBody'),fb=$('fb');if(!tb)return;tb.classList.toggle('fbon',!!(fb&&fb.textContent.trim()));if(innerWidth>979)return;
  if(tb.classList.contains('gating')||tb.classList.contains('page')){var pe=[fb,$('prompt')].filter(function(e){return e&&e.offsetHeight})[0];if(!pe)return;pe.style.removeProperty('padding-top');
    var tpx=pe.querySelector('.tp')||pe,av=innerHeight-$('slotbox').getBoundingClientRect().top-96;shrinkFit(tpx,function(){return tpx.scrollHeight<=av&&tpx.offsetHeight<=av},.7);return}
  var el=[$('expBar'),fb,$('prompt')].filter(function(e){return e&&e.offsetHeight})[0];if(!el)return;
  var H=el.offsetHeight;el.style.removeProperty('padding-top');
  var meas=function(){el.style.setProperty('height','auto','important');el.style.setProperty('max-height','none','important');el.style.setProperty('flex','none','important');var h=el.offsetHeight;el.style.removeProperty('height');el.style.removeProperty('max-height');el.style.removeProperty('flex');return h};
  shrinkFit(el,function(){return meas()<=H+1});
  if(el.id!=='expBar'){var h=meas();if(h<H-2)el.style.setProperty('padding-top',(4+Math.floor((H-h)/2))+'px','important')}}   /* centred vertically in the slot */
(function(){var q=0,f=function(){if(q)return;q=1;requestAnimationFrame(function(){q=0;try{fitSlot()}catch(e){}})};
  ['prompt','fb','expBar'].forEach(function(id){var e=$(id);if(e)new MutationObserver(f).observe(e,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']})});
  var tb=$('trBody');if(tb)new MutationObserver(f).observe(tb,{attributes:true,attributeFilter:['class']});window.addEventListener('resize',f)})();
/* ---------- Text screens (Dec 24, his screenshot of the theory card: "fix the texts, it looks horrible, not only here but everywhere") ----------
   Every screen WITHOUT a board had its text squeezed into the small box that sits above the board (tiny letters at the top, an empty page
   below), and each one had its own sizes. Now one design (`tp`): big title · one grey line (level, time) · short numbered steps, or ONE
   sentence; centred on the page. A text is written with | between steps. Rules: no emojis, no capitals to shout, ≤ 3 steps, ≤ 15 words each. */
function tpHTML(title,meta,text,o){o=o||{};var L=Array.isArray(text)?text:String(text||'').split('|').filter(Boolean),x;
  x=L.length>1?'<'+(o.ul?'ul':'ol')+' class="tpS">'+L.map(function(l){return '<li>'+l+'</li>'}).join('')+'</'+(o.ul?'ul':'ol')+'>':L.length?'<p class="tpL">'+L[0]+'</p>':'';
  meta=(meta||[]).filter(Boolean).join(' · ');return '<div class="tp"><h2 class="tpT">'+esc(title)+'</h2>'+(meta?'<p class="tpM">'+meta.charAt(0).toUpperCase()+meta.slice(1)+'</p>':'')+x+'</div>'}
function pageFix(){var bw=$('boardwrap'),tb=$('trBody');if(bw&&tb)tb.classList.toggle('page',!!bw.hidden&&!tb.classList.contains('gating'))}
(function(){var bw=$('boardwrap');if(bw)try{new MutationObserver(function(){pageFix();try{fitSlot()}catch(e){}}).observe(bw,{attributes:true,attributeFilter:['hidden']})}catch(e){}})();
function readyGate(title,line,secs,fn){
  if(cur&&cur.it&&cur.it.now){delete cur.it.now;setBtns({});anOff();$('trBody').classList.remove('answered','gating');$('fb').innerHTML='';$('fb').className='feedback';$('choices').hidden=true;$('boardwrap').hidden=false;fn();return}   /* ↺ during a game: straight in */
  setBtns({});   /* Dec 2 (his screenshot: the intro card showed the previous exercise's Escanear / Pista / Respuesta / Reintentar / Siguiente) */
  anOff();$('boardwrap').hidden=true;$('fb').innerHTML='';$('fb').className='feedback';$('trBody').classList.remove('answered');$('trBody').classList.add('gating');
  var tp=String(title).split(' · '),meta=tp.slice(1).map(esc);if(secs)meta.push(t('gateSecs',secs));
  var gi=window.icFor?icFor(cur&&cur.it,X&&X.src,S):null,gh=gi?'<div class="gicon'+(/bot|class="bot/.test(cur.it.t)?' tall':'')+'">'+icoChip(gi[0],gi[1],true)+'</div>':'';   /* Dec 24 (night): every exercise has its own drawing */
  $('prompt').innerHTML=gh+(/<(ul|ol|div|p|table)/.test(line)?'<div class="gtitle">'+esc(title)+'</div><div class="bigq gline">'+line+'</div>'+(secs?'<p class="gsecs">'+t('gateSecs',secs)+'</p>':''):tpHTML(tp[0],meta,line));
  var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');ch.innerHTML='<button class="btn primary gatego" id="bGo" type="button">'+t('gateGo')+'</button>';
  $('bGo').onclick=function(){ch.innerHTML='';ch.hidden=true;$('trBody').classList.remove('gating');$('boardwrap').hidden=false;fn()};
}
/* the end of an exercise: the score big, every answer in order, one or two short lines (phones: on a page of its own; desktop: beside the board) */
function endPage(o){B.animTok=(B.animTok||0)+1;cur.rvTok=null;anOff();if($('slotNav'))$('slotNav').innerHTML='';   /* a line still playing stops here */
  var h='<div class="tp endp"><div class="enum"><b>'+o.ok+'</b><i>/'+o.total+'</i></div><p class="tpM">'+[o.sec!=null?t('endIn',mmss(o.sec)):'',o.avg?t('sfAvg',Number(o.avg).toFixed(o.avg<10?1:0).replace('.',LANG==='es'?',':'.')):''].filter(Boolean).join(' · ')+'</p>'+
    (o.F?resDots(o.F):'')+(o.html||'')+(o.lines||[]).filter(Boolean).map(function(x,i){return '<p class="tpL'+(i?' sub':'')+'">'+x+'</p>'}).join('')+'</div>';
  $('fb').className='feedback endfb';$('fb').innerHTML=h;$('guide').hidden=true;$('why').hidden=true;if(innerWidth<980)$('boardwrap').hidden=true}
function loadCalc(){
  var N=(cur.it&&cur.it.n)||6,lvl=calcLvl(),A=calcPool(lvl,true),Nn=calcPool(lvl,false),list=[],used={};
  for(var i=0;i<N;i++){var att=i%2===1,src=att&&A.length?A:Nn,x=null;while(src.length&&!x){var y=src.shift();if(!used[y.p.id]){used[y.p.id]=1;x=y}}if(x)list.push({it:x,att:att&&src===A})}
  cur.calc={list:list,n:0,ok:0,total:list.length,t0:now(),secs:[],lvl:lvl};setBar(null,false);setBtns({});readyGate(t('calcT'),t('gateCalc'),'30',calcNext);
}
function calcHead(){var C=cur.calc;return '<div class="op">'+kindPill('idea',t('calcT'))+' <span class="pill">'+t('calcLvl',C.lvl)+'</span> <span class="counter">'+Math.min(C.n+1,C.total)+'/'+C.total+' · ✓ '+C.ok+'</span></div>'}
function calcOpts(ch,want,final){
  var ms=ch.moves({verbose:true}),o=[],mates=function(san){ch.move(san);var m=ch.in_checkmate();ch.undo();return m};
  var wm=final&&mates(want);
  var bad=ms.filter(function(m){return m.san!==want&&!(wm&&mates(m.san))});
  var forcing=bad.filter(function(m){return /[+#x]/.test(m.san)}).sort(function(){return Math.random()-.5}),rest=bad.filter(function(m){return forcing.indexOf(m)<0}).sort(function(){return Math.random()-.5});
  o=forcing.slice(0,3);if(o.length<3)o=o.concat(rest.slice(0,3-o.length));
  return o.map(function(m){return m.san}).concat([want]).sort(function(){return Math.random()-.5});
}
function calcNext(){
  var C=cur.calc;if(C.n>=C.total){calcEnd();return}
  var x=C.list[C.n],p=x.it.p,a=afterFirst(p),fen=a.c.fen(),mover=a.c.turn(),me=x.att?(mover==='w'?'b':'w'):mover;
  anOff();cur.answered=false;$('fb').innerHTML='';$('fb').className='feedback';$('why').hidden=true;
  setBoard(fen,me==='b',a.m.san,p.fen);B.locked=true;B.onMove=null;slideIn();
  var h=new Chess(fen),k=0,done=[],t0=now(),sol=p.m.slice(1);seenPuz(p.id);
  var who=function(i){return (i%2===0)!==!!x.att?t('calcYou'):t('calcOpp')};
  var draw=function(){
    var q=x.att?t('calcQAtt','<b class="mono">'+esc(a.m.san)+'</b>'):t('calcQ'),
        seq=done.map(function(s,i){return '<span class="cmv"><small>'+who(i)+'</small> <b class="mono">'+esc(noMate(s))+'</b></span>'}).join(' → ');
    seq+=(seq?' → ':'')+'<span class="cmv cq"><small>'+who(done.length)+'</small> <b>?</b></span>';
    $('prompt').innerHTML=calcHead()+'<div class="bigq">'+q+'</div><p class="small">'+t('calcFrozen')+'</p><div class="cseq">'+seq+'</div>';
    var ops=calcOpts(h,sol[2*k],2*k===sol.length-1),ch=$('choices');ch.hidden=false;ch.classList.add('grid');ch.classList.toggle('four',ops.length<=4);   /* Dec 2: one row, so the full-width board fits */
    ch.innerHTML=ops.map(function(s){return '<button class="btn mono" data-s="'+esc(s)+'">'+esc(noMate(s))+'</button>'}).join('');
    ch.querySelectorAll('[data-s]').forEach(function(b){b.onclick=function(){pick(b.getAttribute('data-s'))}});
    var hv=h.history({verbose:true}),lm=hv[hv.length-1];if(lm)hintFlash([lm.from,lm.to],1100);   /* Dec 8: the reply's squares glow ~1 s (the board stays still) */
  };
  var finish=function(ok,html,wrong){
    dclkPause();var sec=Math.round((now()-t0)/1000);C.secs.push(sec);C.n++;if(ok)C.ok++;markPuz(p,ok);$('choices').hidden=true;
    var mv=sol.slice(),arr=[],a1=arrowFor(fen,sol[0],x.att?'#B4202F':'#2C8A57');if(a1)arr.push(a1);
    pauseReview(fen,mv,ok,html+' <span class="small">('+sec+' s)</span>',arr,calcNext,
      fold(t('stStep'),story(fen,sol,me,8)),undefined,ok?undefined:{hd:wrong?'✗ '+t('hdNo','<b class="mono">'+esc(noMate(wrong))+'</b>'):'⏱ '+t('hdTime')});
  };
  var pick=function(s){
    var want=sol[2*k];
    if(s!==want&&!(2*k===sol.length-1&&(function(){h.move(s);var m=h.in_checkmate();h.undo();return m})())){
      finish(false,'✗ '+t(x.att?'calcBadAtt':'calcBad','<b class="mono">'+esc(s)+'</b>',sanSeq(sol)),s);return}
    h.move(s);done.push(s);
    if(2*k+1>=sol.length){finish(true,'✓ '+t(x.att?'calcOkAtt':'calcOk',sanSeq(sol)));return}
    h.move(sol[2*k+1]);done.push(sol[2*k+1]);k++;dclkTurn();draw();
  };
  draw();
  var steps=Math.ceil(sol.length/2),myPos=C.n;dclkStart(30*steps+15,function(){if(!cur||cur.calc!==C||C.n!==myPos||cur.answered)return;finish(false,'⏱ '+t('timeOut')+' '+t('calcSol',sanSeq(sol)))});
}
/* Nov 20: never show '#' before he answers — the mate symbol gave the answer away ("I see the symbol of mate, so I just chose it") */
function noMate(s){return String(s).replace(/#/g,'+')}
function sanSeq(ms){return ms.map(function(m){return '<b class="mono">'+esc(m)+'</b>'}).join(' ')}
function calcEnd(){dclkStop();
  var C=cur.calc,sec=Math.round((now()-C.t0)/1000),s=S.drill.calc||(S.drill.calc={best:0,bestT:0,runs:0});s.runs++;addTot('calc',C.ok);
  var avg=C.secs.length?Math.round(C.secs.reduce(function(a,b){return a+b},0)/C.secs.length):0,pct=C.total?C.ok/C.total:0,old=C.lvl,nl=old;
  if(C.total>=3&&pct>=.8)nl=Math.min(5,old+1);else if(C.total>=3&&pct<=.4)nl=Math.max(1,old-1);
  s.lvl=nl;s.at=now();s.h=(s.h||[]).concat([[today(),C.ok,C.total,avg,old]]).slice(-60);if(C.ok>s.best){s.best=C.ok;s.bestT=sec}save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;C.done=true;
  endPage({F:C,ok:C.ok,total:C.total,sec:sec,avg:avg,lines:[nl>old?t('calcUp',nl):nl<old?t('calcDown',nl):'']});
  itemDone(C.total>0&&pct>=.6);setBtns({next:true});
}
/* his calculation trend: today vs his first days, for the coach card */
function calcTrend(){var h=(S.drill.calc&&S.drill.calc.h)||[];if(!h.length)return null;var by={};h.forEach(function(r){var o=by[r[0]]||(by[r[0]]={ok:0,n:0,s:0,c:0});o.ok+=r[1];o.n+=r[2];o.s+=r[3]*r[2];o.c+=r[2]});
  var ds=Object.keys(by).sort(),f=by[ds[0]],l=by[ds[ds.length-1]];return {lvl:calcLvl(),days:ds.length,first:Math.round(f.s/Math.max(1,f.c)),last:Math.round(l.s/Math.max(1,l.c)),pct:Math.round(l.ok/Math.max(1,l.n)*100)}}
/* "¿Es un error? ¿Por qué?" (Nov 19, his idea: "think: is this move a mistake? why? so when I play I see I shouldn't do it").
   A move is drawn on the board; he says good or mistake, and if mistake, WHY (6 reasons). Sources: his own mistakes (his game move, and the
   engine's move as a good one), course/bank puzzles (the move that allowed the tactic), and quiet positions from his games (the plan move =
   good; a clearly worse move = "no tactic, but it makes the position worse" — the moments he just moves a piece). */
/* Nov 20: the old 6 reasons overlapped (a fork also loses material…). Now 5 distinct ones; 'mat' (you lose material) is always true
   when there is a tactic, so it counts as right, and the message names the concrete pattern. */
var JR=['mat','fork','lines','mate','pos'];
var JK={trapped:'mat',hanging:'mat',leftdef:'mat',material:'mat',badtrade:'mat',fork:'fork',pin:'lines',skewer:'lines',discovered:'lines',mate:'mate',backrank:'mate',king:'mate'};
var JL={hanging:'mat',fork:'fork',pin:'lines',skewer:'lines',discovered:'lines',backrank:'mate',mate2:'mate',mate3:'mate',anastasia:'mate',arabian:'mate',smothered:'mate',doublecheck:'mate',w_forkd:'fork',w_lines:'lines',w_matek:'mate'};
function judgeCards(){return Object.keys(S.cards).map(function(k){return S.cards[k]}).filter(function(c){return c.kind==='mine'&&(!c.hide||c.jo)&&visOf(c)!=='win'&&c.pvBad&&c.line&&c.line.length&&(c.s0||0)>=-100})}
function judgeList(N){
  var sh=function(a){return a.sort(function(){return Math.random()-.5})},out=[],cs=notDoneFirst(judgeCards()),i;
  var nBad=Math.round(N*.3),nGood=Math.max(1,Math.round(N*.15)),nPuz=Math.round(N*.25),nPos=Math.max(1,N-nBad-nGood-nPuz-1),nQG=N-nBad-nGood-nPuz-nPos;
  for(i=0;i<cs.length&&out.filter(function(x){return x.src==='card'}).length<nBad;i++){var c=cs[i],fen=fenOf(c.line),tb=teachBad(fen,c.played,c.pvBad,c.side),r=tb&&JK[tb.k];if(!r)continue;
    out.push({src:'card',fen:fen,san:c.played,bad:true,r:r,cont:c.pvBad,tb:tb,last:c.line[c.line.length-1],prev:fenOf(c.line.slice(0,-1)),me:c.side,c:c})}
  cs.slice(i,i+nGood).forEach(function(c){var fen=fenOf(c.line);out.push({src:'cardg',fen:fen,san:c.best,bad:false,cont:(c.pvBest||[]).slice(1),last:c.line[c.line.length-1],prev:fenOf(c.line.slice(0,-1)),me:c.side,c:c})});
  var ls=CURSO.lessons.filter(function(l){return JL[l.id]}).concat(['forkd','lines','matek'].map(function(k){return WEAKL[k]}).filter(Boolean)),pz=[];
  ls.forEach(function(l){var key=l.weak?'w_'+l.weak:l.id;l.p.forEach(function(p){if(p.r<=1500&&p.m.length>=2)pz.push({l:l,p:p,r:JL[key]})})});
  freshFirst(pz.filter(function(x){return realChoice(x.p.fen)}),function(x){return x.p.id}).slice(0,nPuz).forEach(function(x){var c0=new Chess(x.p.fen);out.push({src:'puz',p0:x.p.id,fen:x.p.fen,san:x.p.m[0],bad:true,r:x.r,cont:x.p.m.slice(1),me:c0.turn(),l:x.l})});
  var qs=[];Object.keys(PLANS).forEach(function(k){PLANS[k].forEach(function(p){qs.push({p:p,tag:k})})});qs=freshFirst(qs,function(q){return 'pl:'+q.p.fen});
  qs.filter(function(q){return q.p.opts&&q.p.opts.some(function(o){return q.p.s-o.s>=120})}).slice(0,nPos).forEach(function(q){var o=q.p.opts.filter(function(o){return q.p.s-o.s>=120})[0];
    out.push({src:'pos',fen:q.p.fen,san:o.san,bad:true,r:'pos',cont:o.pv.slice(1),me:new Chess(q.p.fen).turn(),q:q,o:o,prev:q.p.prev||null,last:q.p.prev?lastSanTo(q.p.prev,q.p.fen):null})});
  qs.slice(nPos,nPos+nQG).forEach(function(q){out.push({src:'posg',fen:q.p.fen,san:q.p.best,bad:false,cont:q.p.pv.slice(1),me:new Chess(q.p.fen).turn(),q:q,prev:q.p.prev||null,last:q.p.prev?lastSanTo(q.p.prev,q.p.fen):null})});
  return sh(out.filter(function(x){return realChoice(x.fen)})).slice(0,N);
}
function loadJudge(){var N=(cur.it&&cur.it.n)||8;cur.judge={list:judgeList(N),n:0,ok:0,t0:now()};cur.judge.total=cur.judge.list.length;setBar(null,false);setBtns({});judgeNext()}
function judgeHead(){var J=cur.judge;return '<div class="op">'+kindPill('idea',t('jT'))+' <span class="counter">'+Math.min(J.n+1,J.total)+'/'+J.total+' · ✓ '+J.ok+'</span></div>'}
function judgeNext(){
  var J=cur.judge;if(J.n>=J.total){judgeEnd();return}
  var x=J.list[J.n];if(x.c)cardShown(x.c);seenPuz(x.c?'j:'+x.c.id:x.src==='puz'?null:x.q?'pl:'+x.q.p.fen:null);if(x.src==='puz')seenPuz(x.p0);anOff();cur.answered=false;$('fb').innerHTML='';$('fb').className='feedback';$('why').hidden=true;
  setBoard(x.fen,x.me==='b',x.last||null,x.prev||null);B.locked=true;B.onMove=null;var ar=arrowFor(x.fen,x.san,'#2B6CA3');B.arrows=ar?[ar]:[];drawBoard();slideIn();
  var ctx=x.src==='card'||x.src==='cardg'?t('jFromGame'):'';
  $('prompt').innerHTML=judgeHead()+'<div class="bigq">'+t('jQ','<b class="mono">'+esc(x.san)+'</b>')+'</div><p class="small">'+ctx+t('jHow')+'</p>';
  var ch=$('choices');ch.hidden=false;ch.classList.remove('grid');
  ch.innerHTML='<div class="yn"><button class="btn" id="jGood">✓ '+t('jGood')+'</button><button class="btn" id="jBad">✗ '+t('jBad')+'</button></div>';
  $('jGood').onclick=function(){judgeAns(x,false,null)};
  $('jBad').onclick=function(){if(!x.bad){judgeAns(x,true,null);return}
    $('prompt').innerHTML=judgeHead()+'<div class="bigq">'+t('jWhy','<b class="mono">'+esc(x.san)+'</b>')+'</div>';
    ch.innerHTML='<div class="yn jrs">'+JR.map(function(r){return '<button class="btn" data-r="'+r+'">'+t('jr_'+r)+'</button>'}).join('')+'</div>';ch.classList.remove('grid');
    ch.querySelectorAll('[data-r]').forEach(function(b){b.onclick=function(){judgeAns(x,true,b.getAttribute('data-r'))}})};
}
function judgeAns(x,saidBad,r){
  var J=cur.judge,ok,h,mv=esc(x.san);$('choices').hidden=true;J.n++;
  var general=x.bad&&saidBad&&r==='mat'&&x.r!=='mat'&&x.r!=='pos';
  if(!x.bad)ok=!saidBad;else ok=saidBad&&(r===x.r||general);
  if(ok)J.ok++;
  var best=x.src==='card'?x.c.best:x.src==='pos'?x.q.p.best:null,why='';
  if(!x.bad)h=(ok?'✓ ':'✗ ')+t(ok?'jGoodOk':'jWasGood','<b class="mono">'+mv+'</b>');
  else if(ok&&general){var rn=t('jr_'+x.r);h='✓ '+t('jGeneral','<b class="mono">'+mv+'</b>',rn.charAt(0).toLowerCase()+rn.slice(1))}
  else if(ok)h='✓ '+t('jBadOk','<b class="mono">'+mv+'</b>',t('jr_'+x.r));
  else if(saidBad)h='✗ '+t('jRightWrongWhy','<b class="mono">'+mv+'</b>',t('jr_'+x.r));
  else h='✗ '+t('jWasBad','<b class="mono">'+mv+'</b>',t('jr_'+x.r));
  if(x.bad&&best)h+=' '+t('jBetter','<b class="mono">'+esc(best)+'</b>');
  if(x.src==='card'&&x.tb)why+=teachBox(x.tb);
  else if(x.bad&&x.r!=='pos')why+='<p class="small">'+esc(t({mat:'wb_hang',fork:'wb_forkd',lines:'wb_lines',mate:'wb_matek'}[x.r]))+'</p>';
  else if(x.r==='pos')why+='<p class="small">'+esc(t('jPosRule'))+(x.q?' '+t('jPlan','<b class="mono">'+esc(x.q.p.best)+'</b>',esc(tt(stratById(x.q.tag).t))):'')+'</p>';
  why+=fold(x.bad?t('stIf',mv):t('stStep'),story(x.fen,[x.san].concat(x.cont||[]).slice(0,7),x.me,6));
  var arr=[];var a1=arrowFor(x.fen,x.san,x.bad?'#B4202F':'#2C8A57');if(a1)arr.push(a1);if(best){var a2=arrowFor(x.fen,best,'#2C8A57');if(a2)arr.push(a2)}
  pauseReview(x.fen,[x.san].concat(x.cont||[]).slice(0,8),ok,h,arr,judgeNext,why);
}
function judgeEnd(){dclkStop();
  var J=cur.judge,sec=Math.round((now()-J.t0)/1000),s=S.drill.judge||(S.drill.judge={best:0,bestT:0,runs:0});s.runs++;addTot('judge',J.ok);var better=J.ok>s.best;if(better){s.best=J.ok;s.bestT=sec}save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;J.done=true;
  endPage({F:J,ok:J.ok,total:J.total,sec:sec,lines:[better&&J.ok?t('newBest'):'']});itemDone(J.total>0&&J.ok>=J.total*.7);setBtns({next:true});
}
/* "Remata" (Nov 19): of 225 games where he reached +5, he lost 55 and drew 21 (33 losses on time). Positions = winning moments from his own
   games (conv.js), the ones where he threw it away first. 25 s per position: any move that keeps him >= +3 is right (simple and safe beats
   brilliant). Positions not seen in the last 7 days first. */
/* Nov 23 (his idea, and the data agreed: 0 of 11 'sin tiempo' runs passed): the no-time drill is a LADDER —
   level 1 = the obvious move with seconds (free piece / mate / Lichess hanging + mate-in-1 banks), level 2 = winning positions from his games
   with several safe moves, level 3 = the real thing (moments he threw away). 2 perfect runs = up, half or more wrong = down. */
function convBasic(N){var sn=seenView(),o=[];['d_hang','d_mate1'].forEach(function(k){(window.WEAKDB&&WEAKDB[k]||[]).forEach(function(r){if(r[3]>1300)return;var mv=r[2].split(' ');o.push({r:r,mv:mv,mate:k==='d_mate1'})})});
  return o.map(function(x){return {x:x,k:((sn['cv:'+x.r[0]]||0)?1+(sn['cv:'+x.r[0]]/1e13):Math.random())}}).sort(function(a,b){return a.k-b.k}).slice(0,N).map(function(o){var x=o.x,c=new Chess(x.r[1]);c.move(x.mv[0],{sloppy:true});
    return [c.fen(),999,x.mv[1],x.mv.slice(1).join(' '),0,0,[x.mv[1]],null,x.r[1],null,1,x.mate?1:0]})}
function lastSanTo(prev,fen){try{var c=new Chess(prev),k=fen.split(' ')[0],ms=c.moves();for(var i=0;i<ms.length;i++){c.move(ms[i]);if(c.fen().split(' ')[0]===k)return ms[i];c.undo()}}catch(e){}return null}
function loadConv(){
  var fast=cur.it&&cur.it.f==='convfast',N=(cur.it&&cur.it.n)||6,sn=seenView(),wk=now()-7*864e5,dc0=S.drill.conv||{},lvl=fast?(dc0.flvl||1):0;
  var src=(window.CONV||[]).filter(function(r){return lvl===2?(r[6]||[]).length>=3&&!r[4]:lvl===3?(r[4]||(r[6]||[]).length<=2):true});
  var rows=lvl===1?convBasic(N):src.map(function(r){return {r:r,k:((sn['cv:'+r[0]]||0)?10+((sn['cv:'+r[0]]||0)/1e13):0)+(fast?(r[7]!=null&&r[7]<90?0:4):(r[4]?0:2))+Math.random()*3}}).sort(function(a,b){return a.k-b.k}).slice(0,N).map(function(x){return x.r});
  /* Nov 23 review (0 of 11 'Remata sin tiempo' runs passed, 1 of 8 Remata): the fast clock now adapts (starts 15 s, 8-20 s) */
  var dc=S.drill.conv||(S.drill.conv={best:0,bestT:0,runs:0}),sec=fast?(dc.fsec||15):25;
  cur.conv={list:rows,n:0,ok:0,total:rows.length,t0:now(),fast:fast,sec:sec,secs:[],lvl:lvl};setBar(null,false);setBtns({});
  readyGate(t(fast?'cvTfast':'cvT')+(lvl?' · '+t('cvLvl',lvl):''),t(lvl===1?'cvG1':lvl===2?'cvG2':fast?'cvG3':'cvG0'),String(sec),convNext);
}
function convNext(){
  var C=cur.conv;if(C.n>=C.total){convEnd();return}
  var r=C.list[C.n],fen=r[0],me=new Chess(fen).turn();seenPuz('cv:'+fen);anOff();cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('choices').hidden=true;
  setBoard(fen,me==='b',r[8]?lastSanTo(r[8],fen):null,r[8]||null);slideIn();setBar(null,false);
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',t('cvT'))+' <span class="counter">'+(C.n+1)+'/'+C.total+' · ✓ '+C.ok+'</span></div><div class="bigq">'+(r[10]?t('cvL1'):t(C.fast?'cvQfast':'cvQ'))+'</div>';
  var t1=now();
  B.locked=false;B.onMove=function(mv){B.locked=true;B.onMove=null;C.n++;dclkPause();var sec=Math.round((now()-t1)/1000);C.secs.push(sec);
    var fin=function(ok,after,pv,deep){if(ok)C.ok++;var ba=arrowFor(fen,r[2],'#2C8A57');dlog(C.fast?'convfast':'conv',fen,ok,sec,0,mv.san);
      /* what HIS move allowed (the engine reply line, explained), then the simple safe line */
      var why=ok?'':(pv&&pv.length?fold(t('cvWhy','<b class="mono">'+esc(mv.san)+'</b>'),story(fen,[mv.san].concat(pv).slice(0,5),me,5)):'')+fold(t('stBest',esc(r[2])),story(fen,r[3].split(' '),me,5));
      /* Nov 26 (his screenshot: "it says I'm still winning, but was that the best? I tried moves and don't know the good one"):
         a right-but-different move now also shows the best move (teal arrow + eval) */
      var isBest=mv.san.replace(/[+#]/g,'')===r[2].replace(/[+#]/g,'');
      /* Nov 26 ("before the move I'm +4, after the best move my advantage drops"): the bar used a quick 1.2 s browser look (+2.7) while the
         verdict used the deep offline eval (+4.0). Seed the deep numbers so the bar shows the same value as the verdict. */
      var bd=r[12]&&r[12][r[2]],bestEv=bd?bd[0]:r[1];
      try{var fa=B.chess.fen();AN.ev[fen]={w:toW(bestEv,me),pv:r[3].split(' ')};if(isBest)AN.ev[fa]={w:toW(bestEv,me),pv:bd&&bd[1]?bd[1].split(' '):r[3].split(' ').slice(1)};else if(after!=null&&after!==300)AN.ev[fa]={w:toW(after,me),pv:pv||[]}}catch(e){}
      var asGood=!isBest&&deep&&after!=null&&bestEv-after<=30,quick=!isBest&&!deep&&after!==300;
      var bestTxt=ok&&!r[10]?(isBest?' '+t('cvIsBest'):asGood?' '+t('cvAsGood','<b class="mono">'+esc(r[2])+'</b>',evalTxt(bestEv)):' '+t('cvBestWas','<b class="mono">'+esc(r[2])+'</b>',evalTxt(bestEv))):'';
      
      pauseReview(fen,[mv.san].concat(pv||[]).slice(0,6),ok,(ok?'✓ '+(r[10]?t('cvOkB'):t('cvOk',evalTxt(after)))+bestTxt:'✗ '+(r[10]?t('cvBadB','<b class="mono">'+esc(r[2])+'</b>'):t('cvBad',evalTxt(after),'<b class="mono">'+esc(r[2])+'</b>')))+(r[9]?' <span class="small">'+t('cvGame','<b class="mono">'+esc(r[9])+'</b>')+'</span>':''),(ok&&isBest)||!ba?[]:[ba],convNext,why);if(!ok&&!r[10]&&r[3]){var cwF=function(){try{convWhy(fen,mv.san,r,me)}catch(e){}};if(cur.held)cur.onRev=cwF;else cwF()}};
    /* Nov 29 (his screenshot: Nh4 — in the good-moves list — got a fixed "+3.0" while the bar showed the phone's quick +0.6; at depth 20
       it is +3.56): listed moves now use their stored depth-18 eval and line (r[12], tools/conv_evals.py), for the verdict AND the bar */
    var dv=r[12]&&r[12][mv.san];
    if(mv.san.replace(/[+#]/g,'')===r[2].replace(/[+#]/g,'')||(r[11]&&B.chess.in_checkmate())){fin(true,dv?dv[0]:r[1],dv&&dv[1]?dv[1].split(' '):r[3].split(' ').slice(1));return}
    if(dv){fin(dv[0]>=200,dv[0],dv[1]?dv[1].split(' '):null,true);return}
    if((r[6]||[]).indexOf(mv.san)>=0){fin(true,300,null);return}
    $('fb').className='feedback';$('fb').textContent=t('thinking');
    /* Nov 23: still clearly winning (>= +2) counts — it used to demand +3, so safe moves that kept +2.5 were marked wrong */
    liveBA(fen,B.chess.fen()).then(function(x){var mine=x.a==null?0:x.a;fin(mine>=200||(x.b!=null&&wp(x.b)-wp(mine)<6),mine,x.pv.slice(0,5))});
  };
  var myPos=C.n;dclkStart(C.sec||25,function(){if(!cur||cur.conv!==C||C.n!==myPos||cur.answered)return;B.locked=true;B.onMove=null;C.n++;C.secs.push(C.sec);dlog(C.fast?'convfast':'conv',fen,false,C.sec,1,'');var ba=arrowFor(fen,r[2],'#2C8A57');
    pauseReview(fen,r[3].split(' '),false,'⏱ '+t('cvTime','<b class="mono">'+esc(r[2])+'</b>'),ba?[ba]:[],convNext,'')});
}
/* Nov 29 (his screenshot in Remata: Kf8 vs the best Kd8 — "the engine makes the same moves either way, it's the same position over and
   over, what's the point?"): "🔍 ¿Por qué es peor?" finds the opponent's move that ONLY works because of his move. Both lines are played
   with the SAME moves — his plan taken from the stored best line, the opponent's replies from the engine in HIS line — and at each
   opponent move w we check the best-move line: if w is fine against his move but a mistake (>= 2 pawns) against the best move, w is the
   difference (Kf8 … Bxd4 axb7! — with Kd8 the king stops the pawn: Kc7). Up to 3 rounds, 1.6 s per engine look. */
var WHYMS=1600;   /* 0.8 s looks were too noisy here (Kf8 −1.1 / Kd8 +3.2 vs +0.6 / +7 at depth 22) */
function whyWorse(fen0,his,bestPv,me,cb,prog){
  var A=new Chess(fen0),Bb=new Chess(fen0);if(!A.move(his,{sloppy:true})||!Bb.move(bestPv[0],{sloppy:true})){cb(null);return}
  var mine=[his],best=[bestPv[0]],k=0,plan=bestPv.filter(function(x,i){return i>0&&i%2===0});
  (function round(){
    if(k>=3){cb(null);return}
    if(prog)prog(k+1);var wm,eMine;
    analyse(A.fen(),WHYMS).then(function(ra){if(!ra||!ra.pv||!ra.pv[0])throw 0;wm=ra.pv[0];eMine=-ra.s;return analyse(Bb.fen(),WHYMS)})
    .then(function(rb0){if(!rb0)throw 0;var eBest0=-rb0.s,same=rb0.pv&&rb0.pv[0]===wm,tb=new Chess(Bb.fen());if(!tb.move(wm,{sloppy:true}))throw 0;
      if(same)return {same:true};   /* the opponent's best move against the good move too: not the difference */
      return analyse(tb.fen(),WHYMS).then(function(rb){return {rb:rb,eBest0:eBest0}})})
    .then(function(o){
      /* wm is fine against his move but a mistake against the best move -> that is the difference */
      if(!o.same&&o.rb&&o.rb.s-o.eBest0>=200&&o.rb.s-eMine>=250){cb({w:wm,mine:mine.concat([wm]),best:best.concat([wm].concat(o.rb.pv&&o.rb.pv[0]?[o.rb.pv[0]]:[])),answer:o.rb.pv&&o.rb.pv[0]||''});return}
      var p=plan[k];if(!p||!A.move(wm,{sloppy:true})||!Bb.move(wm,{sloppy:true})||!A.move(p,{sloppy:true})||!Bb.move(p,{sloppy:true})){cb(null);return}
      mine.push(wm,p);best.push(wm,p);k++;round()})
    .catch(function(){cb(null)});
  })();
}
function convWhy(fen,his,r,me){
  /* Nov 30 ("I hit a button to watch a line and then I can't go to the next exercise"): the search, its two lines and the answer all
     stay in the bubble under the board; Siguiente never leaves the bottom bar, and ¿Por qué? turns into ↩ Volver in its own place */
  var ch=$('choices'),flip=me==='b',bestPv=r[3].split(' '),busy=false,btn;
  var alive=function(){return btn&&document.body.contains(btn)};
  var bubble=function(html){var g=$('guide');g.innerHTML='<div class="gtxt"><div class="lsbody" id="lsTxt">'+html+'</div></div>';g.hidden=false;try{fitGuide()}catch(e){}};
  var asWhy=function(){if(!alive())return;btn.textContent=t('cvWhyBtnS');btn.disabled=false;btn.onclick=go};
  var restore=function(){B.animTok=(B.animTok||0)+1;anOff();setBoard(fen,flip);var ba=arrowFor(fen,r[2],'#2C8A57');B.arrows=ba?[ba]:[];drawBoard();asWhy()};
  var asBack=function(){if(!alive())return;btn.textContent='↩ '+t('cvBackEx');btn.disabled=false;btn.onclick=restore};
  var go=function(){if(busy||!alive())return;busy=true;anOff();btn.disabled=true;bubble(t('cvWhySearch'));
    var prog=function(k){if(alive())bubble(t('cvWhySearch')+' <span class="small">('+t('cvStep',k)+')</span>')};
    whyWorse(fen,his,bestPv,me,function(res){busy=false;if(!alive())return;asBack();
      if(!res){bubble(t('cvWhyNone','<b class="mono">'+esc(his)+'</b>')+'<div class="lsadd"><button class="btn" id="cvL1" type="button">▶ '+t('cvMine')+'</button><button class="btn" id="cvL2" type="button">▶ '+t('cvBestL')+'</button></div>');
        $('cvL1').onclick=function(){lineShow(fen,[his],me,flip,function(){},true)};
        $('cvL2').onclick=function(){lineShow(fen,bestPv.slice(0,6),me,flip,function(){},true)};return}
      lineShow(fen,res.mine,me,flip,function(){if(!alive())return;
        lsAdd('<b>'+t('cvWhyFound','<span class="mono">'+esc(his)+'</span>','<span class="mono">'+esc(res.w)+'</span>')+'</b> <button class="btn" id="cvB2" type="button">▶ '+t('cvWhyBestBtn',esc(r[2]))+'</button>');
        $('cvB2').onclick=function(){lineShow(fen,res.best,me,flip,function(){if(!alive())return;
          lsAdd('<b>'+t('cvWhyBestEnd','<span class="mono">'+esc(r[2])+'</span>','<span class="mono">'+esc(res.w)+'</span>',res.answer?'<span class="mono">'+esc(res.answer)+'</span>':'—')+'</b>')},true)}},true)},prog)};
  ch.insertAdjacentHTML('afterbegin','<button class="btn" id="bCvWhy" type="button">'+t('cvWhyBtnS')+'</button>');btn=$('bCvWhy');asWhy();
}
function convEnd(){dclkStop();
  var C=cur.conv,sec=Math.round((now()-C.t0)/1000),s=S.drill.conv||(S.drill.conv={best:0,bestT:0,runs:0});s.runs++;addTot('conv',C.ok);if(C.ok>s.best){s.best=C.ok;s.bestT=sec}
  if(C.fast&&C.total){var fs=s.fsec||15,avg=C.secs.reduce(function(a,b){return a+b},0)/Math.max(1,C.secs.length);   /* adaptive clock: all right and quick -> -2 s; half or more wrong -> +2 s */
    if(C.ok===C.total&&avg<fs*.6)fs=Math.max(8,fs-2);else if(C.ok<C.total/2)fs=Math.min(20,fs+2);s.fsec=fs;
    var lv=s.flvl||1;if(C.ok===C.total){s.fup=(s.fup||0)+1;if(s.fup>=2&&lv<3){s.flvl=lv+1;s.fup=0;C.lvUp=1}}else{s.fup=0;if(C.ok*3<=C.total&&lv>1){s.flvl=lv-1;C.lvDown=1}}}
  save();
  anOff();B.locked=true;B.onMove=null;C.done=true;endPage({F:C,ok:C.ok,total:C.total,sec:sec,lines:[C.lvUp?t('cvUp',s.flvl):C.lvDown?t('cvDown',s.flvl):'']});itemDone(C.total>0&&C.ok>=C.total*.7);setBtns({next:true});
}
/* "Cuenta el cambio" (Nov 20, his words: "I choose the exchange where everything gets equal instead of the one where I get a better
   position… in my memory I don't hold the pieces I'm taking"). Several captures are possible (arrows); he picks one; then the bubble walks
   the right line with the running material count (⚖). Bank: trades.js (one capture wins >= 2 after the recaptures, another is only even). */
/* "Juega con alarma" (Nov 28: "I know the rules, but when I'm playing they go out of my mind; I need them to become automatic").
   Every other drill asks about ONE move; in a game he has to keep checking for 30-40 moves in a row, and that is where it breaks.
   Here he PLAYS: a position from his own games (seguras.js starts, him to move), 10 of his moves against Stockfish, a game-like clock
   (20 s per move, paused while the engine thinks). After each of his moves the engine looks 0.7 s; if the move gives away ≥ 1.5 pawns
   (and ≥ 10 win-probability points) or allows a mate, the ALARM goes off BEFORE the opponent plays it: the move is taken back, a red
   arrow shows what they would do, one sentence says why (teachBad), and he plays again. Clean games (0 alarms) are the goal. */
/* Dec 24 (his words: "when the game is level it gets long, I lose on time, it is hard to make progress and I am the one who errs… in the app
   I calculate better or faster, but not in the game — I need to improve in the GAME"). His 129 games level at move 25 (Oct-Dec): 39 % of the
   points; the first big mistake was the opponent's 62 times and his 57 — but his clock was 100 s behind at move 25 and 140 s at move 40, and
   32 of the 70 losses were on time. So this game is now the main one of the routine ("Partida igualada"): 15 moves in a row from a level
   middlegame at his opponents' pace (≤ 12 s a move, down to 8). After a clean game the alarm is SILENT the next time (nobody warns you in
   a game); everything is reviewed at the end. */
function alarmPool(){if(window.ALPOOL&&ALPOOL.length){var mid=ALPOOL.filter(function(r){return +String(r[0]).split(' ')[5]>=16});return mid.length>40?mid:ALPOOL}   /* Dec 1: calm, playable starts (tools/alarm_pool.py) */
  var seen={},o=[];(window.SAFE||[]).forEach(function(r){if(!seen[r[0]]){seen[r[0]]=1;o.push(r)}});return o}
function alSt(){return S.drill.alarm||(S.drill.alarm={best:0,bestT:0,runs:0,clean:0})}
/* Dec 26 (he failed the same level start five times in a row, then: "if you give me a level middlegame or endgame against a bot — I don't know
   how it is playing, say its Elo — I will never win it, I see no way: it will always move better than me"). He was right: it was the phone's
   Stockfish at full strength (6 clean level games of 24, 0 of 5 Mantén la ventaja), and nothing is learned by failing every time. The
   opponent of the played games is now a PERSON of a rating that is shown (oppElo): it starts at his own, +25 after a game he holds or
   wins, −50 after one he does not (so about two of three go well), 1000…2200. The alarm still judges HIS moves with Stockfish.
   humanPick is calibrated on his 569 real games (positions within ±2, from move 16): his opponents (~1400) lose ≥ 1 pawn on 19 % of their
   moves, ≥ 2 on 10 %, ≥ 3 on 6 % (he: 18 / 9 / 6 %) — the "1500" bot of Jugar loses ≥ 2 on only 2 %. */
var AL_N=12;
function oppElo(d){var st=alSt(),b=Math.max(1000,Math.round((eloNow().v||1400)/50)*50),e=Math.max(b,st.opp||b);e=Math.max(b,Math.min(2200,e+(d||0)));if(d)st.opp=e;return e}
/* max (Dec 28, night: "it's not playing seriously" — he hung a bishop with e4 and the answer was …Qd8, giving one back): the most this move may lose */
/* Jan 1, 2027 ("the bot plays much weaker; at 1400 we almost always don't blunder in one move, and we punish it in one move"). Measured on 586 of his games,
   his opponents (1300-1550, level positions, move 8 on) vs this function at the level it had sunk to (1225: every game he did not hold took 50 points off):
     mistakes >= 1: 20.4 % / 27.1 %   >= 2: 9.9 % / 11.4 %   gives something away in ONE move: 2.3 % / 4.3 %   takes what is free: 89 % (+7 % as good) / 73 %
   Now what is seen in one move is seen (a free piece, a recapture, mate in 1), and its mistakes are the ones people make: a tactic two or three moves deep
   (20.4 / 9.0 / 1.7 / 89 + 11). Measure it again with tools/rival.py before changing it. The level never goes under his own rating (oppElo) */
function hangs1(fen,san){try{var c=new Chess(fen);if(!c.move(san,{sloppy:true}))return true;if(mateIn1For(c.fen(),c.turn()))return true;var h={};return c.moves({verbose:true}).some(function(m){if(!m.captured||h[m.to])return false;h[m.to]=1;return seeJ(c,m.to)>=2})}catch(e){return false}}
function humanPick(fen,E,lastTo,max){return Engine.multi(fen,700,16).then(function(R){var cs=(R||[]).map(function(x){return {san:uciPv(fen,x.pv.slice(0,1))[0],s:x.score}}).filter(function(x){return x.san});if(!cs.length)return null;
  if(max)cs=cs.filter(function(x){return cs[0].s-x.s<=max});if(cs.length===1)return cs[0].san;
  var best=cs[0].s,k=Math.exp(-(E-1400)/550),rnd=Math.random,near=cs.filter(function(x){return best-x.s<60}),c0=new Chess(fen),gain=function(x){var c=new Chess(fen),m=c.move(x.san,{sloppy:true});return m&&m.captured?(VAL[m.captured]||0)-seeJ(c,m.to):0},bad1=function(x){return best-x.s>=150&&hangs1(fen,x.san)};
  var calm=function(){var w=near.map(function(x){return Math.exp(-(best-x.s)/22)}),z=rnd()*w.reduce(function(a,b){return a+b},0);for(var j=0;j<near.length;j++){z-=w[j];if(z<=0)return near[j].san}return cs[0].san};
  var h={},free=c0.moves({verbose:true}).some(function(m){if(!m.captured||h[m.to])return false;h[m.to]=1;return seeJ(c0,m.to)>=2}),m0=new Chess(fen).move(cs[0].san,{sloppy:true}),seen=best>=9999||free||(m0&&m0.captured&&m0.to===lastTo);
  if(seen&&rnd()<Math.min(.99,1-.06*k)){var f=near.filter(function(x){return gain(x)>=2});return (f[0]||near[0]).san}
  var u=rnd(),L=[[280,900,.14],[180,280,.10],[90,180,.13],[45,90,.12]];
  for(var i=0;i<4;i++){var q=L[i][2]*k;if(u<q){var own=rnd()<.45*k;for(var j=i;j<4;j++){var c=cs.filter(function(x){var d=best-x.s;return d>=L[j][0]&&d<=L[j][1]&&(own||!bad1(x))});if(c.length)return c[Math.floor(rnd()*c.length)].san}break}u-=q}
  if(best-cs[1].s>=200&&!seen){if(rnd()<Math.max(.4,Math.min(.95,1-.27*k)))return cs[0].san;var o=cs.slice(1,8).filter(function(x){return !bad1(x)})[0];return (o||cs[0]).san}
  return calm()})}
/* Dec 2 ("positions where the game was level, and ONE move of mine ruined it — play 10 moves from there and see if this time I keep it"):
   window.BLPOOL (alarmas.js, from his games): [fen before his blunder, prevFen, his game move, eval before, eval after, date]; the same
   alarm game, item {t:'alarm',n:12,src:'bl'} */
function loadAlarm(){
  var bl=!!(cur.it&&cur.it.src==='bl'&&window.BLPOOL&&BLPOOL.length),aq=!!(cur.it&&cur.it.src==='atq'),pool=bl?BLPOOL:aq?atqPool(cur.it.op):alarmPool(),kp=bl?'bl:':aq?'aq:':'al:';if(aq&&!pool.length){aq=false;pool=alarmPool()}
  var r=cur.it&&cur.it.fen?(cur.it.bl||[cur.it.fen,cur.it.prev]):freshFirst(pool,function(r){return kp+r[0]})[0];if(!r){skip();return}seenPuz(kp+r[0]);
  if(running)stopFlag=true;TRK.stop=true;   /* the background game analysis shares the engine: pause it (it resumes on the next start) */
  var N=cur.it&&(cur.it.again||cur.it.rh)&&cur.it.n||AL_N,sil=!bl&&!aq&&!(cur.it&&cur.it.again)&&(alSt().streak||0)>0;
  var lkL=cur.it&&cur.it.look?lkSt().lvl:0;if(lkL&&cur.it.rh)lkL=2;if(lkL){sil=lkL>1;if(lkL<2)cur.pre=false}   /* the short game of the day: 1 = a mistake stops it, 2 = nobody says anything */
  mdLoad();cur.alarm={look:lkL,rh:cur.it&&cur.it.rh?rhSt().lvl:0,mine:cur.it&&cur.it.mine||null,sil:sil,fen0:r[0],prev:r[1],me:new Chess(r[0]).turn(),n:0,N:N,alarms:0,list:[],hist:[],tm:[],t0:now(),over:false,bl:bl?r:null,aq:aq?(cur.it.op||'x'):null};
  setBar(null,false);setBtns({});if(cur.alarm.rh){readyGate(t('rhT')+' · '+t('oppN',oppElo())+rhFrom(r[0]),rhGate(cur.it,cur.alarm.rh),'',alarmStart);return}
  readyGate(t(lkL?'lkT':bl?'blT':aq?'aqT':'alT')+' · '+t('oppN',oppElo()),t(lkL?'lkGate'+lkL:bl?'blGate':aq?'aqGate':sil?'alGateSil':'alGate',N,mmss(N*alSecN(lkL))),'',alarmStart);
}
function alarmHead(){var A=cur.alarm;return '<div class="op"><span class="counter">'+t('oppN',oppElo())+' · '+t('alCount',A.n,A.N)+(A.keep&&!A.win?' · '+t('kpLvlS',A.keep)+(A.keep<3?' · 🚨 '+A.alarms:''):A.sil&&!A.over?'':' · 🚨 '+A.alarms)+'</span></div><div class="bigq">'+(A.lastOpp?'<span class="sfopp">'+t('sfOpp','<b class="mono">'+esc(A.lastOpp)+'</b>')+'</span> ':'')+t('alQ')+'</div>'}
function alarmStart(){
  var A=cur.alarm;anOff();cur.answered=false;$('trBody').classList.remove('answered');$('why').hidden=true;
  A.lastOpp=lastSanTo(A.prev,A.fen0);A.fenCur=A.fen0;matChip(A.prev||A.fen0,A.me);Engine.init();$('fb').className='feedback';$('fb').textContent='';
  /* their move slides in first; the board unlocks only when it has landed AND the engine has looked at the position */
  $('prompt').innerHTML=alarmHead().replace(/<div class="bigq">[\s\S]*<\/div>$/,'<div class="bigq">&nbsp;</div>');
  var look=analyse(A.fen0,ALPRE),landed=new Promise(function(res){oppMoveIn(A.prev,A.lastOpp,A.fen0,A.me==='b',function(){B.locked=true;B.onMove=onAlarmMove;$('prompt').innerHTML=alarmHead();res()})});
  A.pre={fen:A.fen0,p:look};look.then(function(r){if(r&&A.s0==null)A.s0=r.s;if(r&&A.mat0==null)A.mat0=capBal(A.fen0,r.pv,A.me)});
  Promise.all([Engine.init(),landed]).then(function(v){if(cur.alarm!==A||A.over)return;if(!v[0]){alarmEnd('noeng');return}
    B.locked=false;A.tTurn=now();A.swN=0;slowWatch(A);
    dclkStart(A.rh?RH_CLK:A.own?ownSec():A.win?winSec():A.N*(A.keep?keepSec():alSecN(A.look)),function(){if(cur.alarm===A&&!A.over)alarmEnd('time')},A.rh?{pace:A.rh>=3?1e6:A.rh===2?15:10}:{red:slowRed(A)})});
}
/* ---------- Dec 21: game against the bot (his words: "learn to play faster and practise the two questions without losing my rating…
   against a 1500 bot… if they are aggressive, a gambit, a closed position or a defence, I want to try that") ----------
   5 minutes, no increment. The bot's opening = his repertoire lines of the chosen style (the moves real opponents play against him:
   gambits = Englund / Budapest-style / Blackmar-Diemer / Caro gambits; aggressive = those + early …Qb6, Benoni, Caro Advance and Fantasy;
   closed = Classical London, fianchetto, symmetrical, Advance, Réti, Queen's Gambit setup; solid = the calm main lines). After the book:
   the phone's Stockfish with MultiPV 8, a human-like choice — moves weighted by how much they lose (temperature from the bot's rating),
   a style bonus (aggressive: checks and captures; closed: pawn moves; solid: quiet development) and, about once every 14 moves at 1500,
   a real mistake (a move 1.2–7 pawns worse). The bot's rating adapts (win +8, loss −8 like Chess.com, Terminar = nothing; reset once to 1500 via st.v8), so he wins about half. */
var BOT_GRP={gam:{london:['englund'],caro:['gam'],slav:['gam']},
  agg:{london:['englund','rare','qb6','c5'],caro:['adv','fantasy','gam','other'],slav:['gam','other']},
  closed:{london:['classic','kid','bf5'],caro:['adv','nf3'],slav:['qg','london']},
  solid:{london:['classic','bf5','nc6'],caro:['classical','exch','panov'],slav:['qg','exch','london']}},BOT_STY=['rnd','rev','agg','gam','solid','closed','mix'];
/* Dec 21, later ("can we make the rating of the bot editable?"): Auto = adapts (±50), or a fixed level that never changes */
var BOT_LV=[1000,1200,1400,1600,1800,2000];
function botLvlOf(cfg){return cfg&&cfg.lvl&&cfg.lvl!=='auto'?+cfg.lvl:botAutoElo(cfg&&cfg.tc)}
function botSt(){var s=S.drill.bot;if(!s||typeof s!=='object')s=S.drill.bot={elo:1500,runs:0,w:0,d:0,l:0,h:[],v8:1};if(!s.v8){s.elo=1500;s.v8=1}return s}
/* Dec 29, v526: 10 minutes by default (and once for the choice already saved): in 5-minute games he either flagged at 7.5 s a move or, playing at 6 s, made twice as many mistakes */
function botCfg(){try{var c=JSON.parse(localStorage.getItem('taller-aperturas.bot')||'{}');if(!localStorage.getItem('taller-aperturas.bot10')){c.tc='10';localStorage.setItem('taller-aperturas.bot',JSON.stringify(c));localStorage.setItem('taller-aperturas.bot10','1')}return {side:c.side||'r',op:botOpn(c.op)?c.op:'',sty:c.sty||'mix',lvl:c.lvl||'auto',tc:botTc(c.tc)[0]}}catch(e){return {side:'r',sty:'mix',lvl:'auto',tc:'10'}}}
/* Dec 26 ("add 10 minutes", then "you can add the different times Chess.com has"): [key, seconds, increment]. budget = seconds + 40 × increment
   (Chess.com's own rule): < 3 min bullet, < 10 min blitz, else rapid. Each kind has its own Auto rating (st.elo = blitz, the games until today;
   st.bul / st.rap start from it), so a lost 1-minute game does not make the bot of the 10-minute ones weaker. The orange limit follows the budget too */
var BOT_TC=[['1',60,0],['1|1',60,1],['2|1',120,1],['3',180,0],['3|2',180,2],['5',300,0],['10',600,0],['15|10',900,10],['30',1800,0]];
function botTc(k){return BOT_TC.filter(function(x){return x[0]===String(k)})[0]||BOT_TC[5]}
function tcSum(k){var x=botTc(k);return x[1]+40*x[2]}
function tcKind(k){var b=tcSum(k);return b<180?'bul':b<600?'elo':'rap'}
function botAutoElo(k){var st=botSt();return st[tcKind(k)]||st.elo}
function tcName(k){return /\|/.test(k)?k:t('botMin',k)}
function botLines(ops,sty){var out=[];ops.forEach(function(op){var L=(window.REP&&REP[op]&&REP[op].lines)||[],ix=null;
    if(sty==='agg'){ix={};L.forEach(function(l,i){if(isAgr(op,i))ix[i]=1})}   /* Dec 24: the lines where the opponent really attacks (agrS), not whole sections */
    else if(sty!=='mix'&&window.OPLAN&&OPLAN[op]){ix={};var keys=(BOT_GRP[sty]||{})[op]||[];(OPLAN[op].groups||[]).forEach(function(g){if(keys.indexOf(g.k)>=0)(g.g||[]).forEach(function(i){ix[i]=1})})}
    var gn=function(l){return /gambit|blackmar|englund|budapest|von hennig|bayoneta|bayonet/i.test(JSON.stringify(l.name||''))};   /* any line named as a gambit counts for 'gam' and 'agg' */
    L.forEach(function(l,i){if(!l.off&&l.moves&&(!ix||ix[i]||((sty==='gam'||sty==='agg')&&gn(l))))out.push({op:op,i:i,l:l})})});return out}
/* Dec 24 ("can the bot be really aggressive or defensive, or play the openings and moves they beat me with?"). Measured with
   simulated games (tools/botsim.js): the old 'aggressive' put as much pressure on the king as an average opponent of his (1.66 vs 1.60;
   the ones who mated him: 2.17) and 'solid' let its own king be attacked more than any other style — it only looked at the single move
   (a check, a piece landing near the king) among 8 candidates. Now every candidate is judged by the POSITION it leads to, right after the
   move and at the end of the engine's line: pieces aiming at the king's zone, pawn storm (aggressive); the same against its own king, pawns
   in front of it, trades (defensive); blocked centre pawns (closed). */
function botGrid(fen){var g=[],R=fen.split(' ')[0].split('/');for(var r=0;r<8;r++){var row=[],s=R[7-r];for(var i=0;i<s.length;i++){var ch=s[i];if(/\d/.test(ch))for(var k=0;k<+ch;k++)row.push(null);else row.push({t:ch.toLowerCase(),c:ch===ch.toLowerCase()?'b':'w'})}g.push(row)}return g}
function botPress(g,col){var kr=-1,kf=-1,r,f;for(r=0;r<8;r++)for(f=0;f<8;f++){var p=g[r][f];if(p&&p.t==='k'&&p.c!==col){kr=r;kf=f}}
  var zone=function(a,b){return Math.max(Math.abs(a-kr),Math.abs(b-kf))<=1},n=0,u=0,hits=0,st=0,W={n:2,b:2,r:3,q:4},
    D={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]},N=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];D.q=D.b.concat(D.r);
  for(r=0;r<8;r++)for(f=0;f<8;f++){var p=g[r][f];if(!p||p.c!==col||p.t==='k')continue;var h=0,adv=col==='w'?r:7-r;
    if(p.t==='p'){if(Math.abs(f-kf)<=1&&adv>=3)st+=adv-2;continue}
    if(p.t==='n')N.forEach(function(d){var a=r+d[0],b=f+d[1];if(a>=0&&a<8&&b>=0&&b<8&&zone(a,b))h++});
    else D[p.t].forEach(function(d){for(var a=r+d[0],b=f+d[1];a>=0&&a<8&&b>=0&&b<8;a+=d[0],b+=d[1]){if(zone(a,b))h++;var q=g[a][b];if(q){if(q.c===col&&(q.t==='q'||q.t==='r'||q.t===p.t)&&p.t!=='n')continue;break}}});
    if(h){n++;u+=W[p.t];hits+=h}}
  return {n:n,u:u,hits:hits,storm:st}}
function botStyle(fen,col,sty,mid){var g=botGrid(fen),o=col==='w'?'b':'w',v=0;
  if(sty==='agg'||sty==='gam'){var a=botPress(g,col);return 17*Math.min(a.u,12)+4*Math.min(a.hits,10)+(mid?11*Math.min(a.storm,7):0)}
  if(sty==='solid'){var d=botPress(g,o),kr=-1,kf=-1,r,f;for(r=0;r<8;r++)for(f=0;f<8;f++){var p=g[r][f];if(p&&p.t==='k'&&p.c===col){kr=r;kf=f}}
    v=-17*Math.min(d.u,12)-4*Math.min(d.hits,10)-8*Math.min(d.storm,7);var up=col==='w'?1:-1;if(kf<=2||kf>=5)for(f=kf-1;f<=kf+1;f++)[1,2].forEach(function(k){var q=g[kr+k*up]&&g[kr+k*up][f];if(q&&q.t==='p'&&q.c===col)v+=k===1?16:10});return v}
  if(sty==='closed'){for(var f2=0;f2<8;f2++){var w=0,b=0;for(var r2=1;r2<7;r2++){var x=g[r2][f2];if(x&&x.t==='p'){if(x.c==='w')w=r2;else if(!b)b=r2}}
      if(w&&b&&b===w+1)v+=f2>=2&&f2<=5?34:16;if(!w&&!b)v-=26;else if(!w||!b)v-=10}return v}
  return 0}
function botNorm(x){return String(x||'').replace(/[+#!?]/g,'')}
/* "Me ganaron así" (Dec 24): the bot repeats the moves of the opponents who really beat him. revancha.js (tools/revancha.py): 183 games of
   Oct–Dec lost on the board, not only on the clock; found by position, so another move order still leads there. New losses are added by the
   Chess.com sync (S.games[url].ls = first 44 plies). A line he has already beaten comes back last */
function revRows(){if(revRows.c&&revRows.k===Object.keys(S.games).length)return revRows.c;var L=(window.REVG||[]).map(function(r,i){return {i:i,side:r[0],d:r[1],p:r[2],m:r[3].split(' '),a:r[4],id:hkey(r[3].slice(0,160))}}),last=L.length?L[0].d:'';
  Object.keys(S.games).forEach(function(u){var g=S.games[u];if(!g.ls||g.r!=='L')return;var d=dkey(new Date((g.date||0)*1000));if(d<=last)return;L.push({i:-1,side:g.side,d:d,p:null,m:g.ls.split(' '),a:1,id:hkey(g.ls.slice(0,160))})});
  revRows.k=Object.keys(S.games).length;return revRows.c=L}
function revPrep(G){var rv=botSt().rv||{},L=revRows().filter(function(r){return r.side===G.me&&(r.p==null||r.p<=60)}).sort(function(a,b){var x=rv[a.id]||[0,0],y=rv[b.id]||[0,0];return x[1]-y[1]||x[0]-y[0]||(a.d<b.d?1:-1)});
  G.rv=L.length?L[Math.floor(Math.random()*Math.min(12,L.length))]:null;G.revHit={};G.revSty=G.rv&&!G.rv.a?'mix':'agg'}
function revBook(G){var h=G.hist,ply=h.length,rows=revRows(),same=function(r){if(r.m.length<=ply)return false;for(var i=0;i<ply;i++)if(botNorm(r.m[i])!==botNorm(h[i]))return false;return true};
  var hit=function(r,san){G.rv=r;G.revSty=r.a?'agg':'mix';G.revHit[ply]=r;return san};
  if(G.rv&&same(G.rv))return hit(G.rv,G.rv.m[ply]);
  var e=(window.REVB||{})[hkey(G.c.fen().split(' ').slice(0,3).join(' '))],o=[];if(e)for(var i=0;i<e.length;i+=2)if(rows[e[i]]&&rows[e[i]].i===e[i])o.push([rows[e[i]],e[i+1]]);
  rows.forEach(function(r){if(r.i<0&&r.side===G.me&&same(r))o.push([r,r.m[ply]])});if(!o.length)return null;
  var mine=o.filter(function(x){return x[0]===G.rv}),k=mine[0]||o[Math.floor(Math.random()*o.length)];return hit(k[0],k[1])}
/* the end: which defeat it was, how far he followed it, and what he did on the move that lost that game */
function revEnd(G){var ks=Object.keys(G.revHit||{}).map(Number).sort(function(a,b){return a-b});if(!ks.length)return '';var l=ks[ks.length-1],r=G.revHit[l];if(l<5)return '';
  var dt=new Date(r.d+'T12:00:00').toLocaleDateString(LANG==='es'?'es-ES':'en-US',{day:'numeric',month:'short'}).replace('.',''),q=r.p!=null&&G.revHit[r.p-1]===r&&G.hist.length>r.p,B1=function(x){return '<b class="mono">'+esc(x)+'</b>'};
  if(q&&botNorm(G.hist[r.p])!==botNorm(r.m[r.p]))return t('revNew',dt,B1(r.m[r.p]),B1(G.hist[r.p]),Math.floor(r.p/2)+1);
  if(q)return t('revSame',dt,B1(r.m[r.p]),Math.floor(r.p/2)+1);
  return t('revTo',dt,Math.floor(l/2)+1)}
function botBook(G){var h=G.hist,ply=h.length;if(/\*$/.test(G.op||'')){var br=botReal(G);if(br)return br;if(ply>=8)return null}if(G.sty==='rev'){var rb=revBook(G);if(rb)return rb;if(ply>=16)return null}if(ply>=24)return null;
  var match=function(x){var m=x.l.moves;if(m.length<=ply)return false;for(var i=0;i<ply;i++)if(botNorm(m[i])!==botNorm(h[i]))return false;return true};
  if(!(G.tl&&match(G.tl))){var pool=G.lines.filter(match);if(!pool.length)pool=G.all.filter(match);if(!pool.length){var tm=G.om&&G.om[posKey(G.c.fen()).split(' ').slice(0,3).join(' ')];return tm?tm[Math.floor(Math.random()*tm.length)]:null}G.tl=pool[Math.floor(Math.random()*pool.length)]}
  return G.tl.l.moves[ply]}
function botPick(G){var fen=G.c.fen();if(G.lost&&G.lost.m==='a'){var lp=lostPick(G);if(lp)return lp}var bk=G.lost&&G.lost.m==='a'?null:botBook(G);
  if(G.op==='caro:@alien'&&G.hist.length<16&&/^(Ng5|N[a-z0-9]*g5)$/.test(botNorm(G.hist[G.hist.length-2]))&&new Chess(fen).move('Nxf7',{sloppy:true}))return Promise.resolve({san:'Nxf7',book:1});   /* the sacrifice, whatever he answers */
  if(bk&&new Chess(fen).move(bk,{sloppy:true}))return Promise.resolve({san:bk,book:1});
  var stl=G.sty==='rev'?(G.revSty||'agg'):G.sty,wide=stl!=='mix';
  var lk=G.bsec<15?.25:G.f>=.85?1:G.f>=.5?.65:.4;   /* Dec 26: in bullet it must also move on time */
  return Engine.multi(fen,Math.round((wide?900:700)*lk),wide?14:8).then(function(R){var c=new Chess(fen),ms=c.moves();
    var cs=(R||[]).map(function(r){var pv=uciPv(fen,r.pv.slice(0,5));return {san:pv[0],s:r.score,pv:pv}}).filter(function(x){return x.san});
    if(!cs.length)return {san:ms[Math.floor(Math.random()*ms.length)]};
    var pl=botPlan(G,cs);if(pl)return {san:pl.san,book:1};
    var best=cs[0].s,E=G.elo,T=Math.max(25,(2300-E)/9)*(!wide?1:stl==='agg'||stl==='gam'?.55:.7),sty=stl,me=c.turn(),mid=G.hist.length>=14;   /* the style already costs strength, so it plays more precisely otherwise */
    var bon=function(x){var san=x.san,b=0;
      if(wide){var d=new Chess(fen),k=0;d.move(san,{sloppy:true});b=botStyle(d.fen(),me,sty,mid);for(k=1;k<x.pv.length&&k<5;k++)if(!d.move(x.pv[k],{sloppy:true}))break;if(k>=3)b=(b+botStyle(d.fen(),me,sty,mid))/2;
        var mv0=c.move(san,{sloppy:true});if(mv0){c.undo();var qq=mv0.piece==='q'&&mv0.captured==='q';
          if(sty==='agg'||sty==='gam'){if(/\+/.test(san))b+=35;if(qq)b-=70}
          else if(sty==='solid'){if(qq)b+=45;else if(mv0.captured&&mv0.piece!=='p')b+=12;if(/\+/.test(san))b-=10}
          else if(sty==='closed'&&mv0.piece==='p'&&mv0.captured)b-=30}}
      /* opening (first 12 moves each): play like a person — develop knights and bishops from home, castle, central pawns; not rim pawns,
         early king walks or the same piece twice for nothing (the engine at 0.45 s sees …h6 and …Nf6 as equal) */
      if(G.hist.length<24){var mv=c.move(san,{sloppy:true});if(mv){c.undo();var home=mv.color==='w'?'1':'8';
        if((mv.piece==='n'||mv.piece==='b')&&mv.from[1]===home)b+=45;if(/^O-O/.test(san))b+=70;if(mv.piece==='p'&&/[cde]/.test(mv.from[0])&&!mv.captured)b+=25;
        if(mv.piece==='p'&&/[abgh]/.test(mv.from[0])&&!mv.captured)b-=35;if(mv.piece==='k'&&!/^O-O/.test(san))b-=70;if(mv.piece==='q'&&G.hist.length<12&&!mv.captured)b-=25}}
      return b};
    /* Dec 22 (his words: "Chess.com's 1500 bots feel stronger; ours gives away many pieces and doesn't take advantage when I misplace one"):
       the 1500 bot made a deliberate 1.2–7-pawn blunder on 7 % of its moves (~3 a game) and, with the temperature, missed a free piece
       about 1 time in 6. Now: fewer and smaller blunders ((1900 − elo)/12000 per move, ≤ 3.5 pawns from 1400), a clear tactic (best ≥ 2
       pawns over the next move: a free piece, a fork, a mate) is taken 90 % of the time at 1500, moves losing more than 1.5 pawns are
       penalised twice as hard, and it looks 0.7 s instead of 0.45 s */
    if(best<9000&&Math.random()<Math.max(.005,(1900-E)/12000)){var bmax=E>=1400?350:600,bl=cs.filter(function(x){return best-x.s>=120&&best-x.s<=bmax});if(bl.length)return {san:bl[Math.floor(Math.random()*bl.length)].san,bl:1}}
    if(cs.length>1&&best-cs[1].s>=200&&Math.random()<Math.min(.97,.5+(E-800)/1400))return {san:cs[0].san};
    /* the style bonus is relative to the engine's own choice, and never pays for more than ~1.6 pawns: a brave attack, not a gift */
    var bs=cs.map(bon),b0=bs[0];
    var ws=cs.map(function(x,i){var ls=best-x.s,bb=Math.min(ls>160?40:170,bs[i]-b0);if(ls>150)ls+=ls-150;return Math.exp(-(Math.min(1500,ls)-bb)/T)}),tot=ws.reduce(function(a,b){return a+b},0),r=Math.random()*tot;
    for(var i=0;i<cs.length;i++){r-=ws[i];if(r<=0)return {san:cs[i].san}}return {san:cs[0].san}})}
/* ---------- the bot's opening (Jan 1, 2027: "I want to choose the opening that the bot will play, because that way I can see how they can play the things
   I want") ---------- two kinds: what his rivals play against him (a section of his repertoire) and his OWN openings played by the other side (own:w = his
   London, own:b = his Caro-Kann and Slav). [key, his colour, es, en]. The bot follows the section's lines, also by transposition (G.om: position → its
   moves); if he leaves them it still makes the opening's own moves while they cost less than 0.6 pawns (botPlan). */
/* v536 (his words: "when I say Caro-Kann I don't want to have to choose the line: play the Caro-Kann and let the game go as it goes"): the whole openings come first
   ('caro:*', 'slav:*', own:*). There the first moves of the bot are the ones his real opponents play, as often as they play them (DATA.stats), for 6 moves each at
   most; then it just plays. The lines are behind «Una línea concreta» */
var BOT_OPN=[['caro:*','b','Caro-Kann','Caro-Kann'],['slav:*','b','Eslava','Slav'],['own:b','w','Caro-Kann o Eslava','Caro-Kann or Slav'],['london:classic','w','Clásica','Classical'],['london:bf5','w','Simétrica','Symmetrical'],['london:kid','w','Fianchetto','Fianchetto'],['london:qb6','w','Dama a b6','Queen to b6'],['london:nc6','w','Caballo en c6','Knight on c6'],['london:c5','w','Benoni','Benoni'],['london:englund','w','Gambito Englund','Englund Gambit'],['london:rare','w','Budapest y raras','Budapest and odd ones'],
  ['own:w','b','Londres','London'],['caro:adv','b','Caro: Avance','Caro: Advance'],['caro:exch','b','Caro: Cambio','Caro: Exchange'],['caro:panov','b','Caro: Panov','Caro: Panov'],['caro:classical','b','Caro: Clásica','Caro: Classical'],['caro:@alien','b','Caro: Gambito Alien','Caro: Alien Gambit'],['caro:fantasy','b','Caro: Fantasía','Caro: Fantasy'],['caro:gam','b','Caro: otros gambitos','Caro: other gambits'],['caro:nf3','b','Réti (Nf3)','Réti (Nf3)'],['slav:qg','b','Gambito de Dama','Queen’s Gambit'],['slav:exch','b','Eslava del Cambio','Exchange Slav'],['slav:gam','b','Gambitos con d4 y e4','d4 and e4 gambits'],['slav:other','b','Colle y otras','Colle and others']];
/* v536 (his screenshot of Bot · Caro: Avance: "I think it wasn't understood. The idea is that I can also choose that the bot plays the opening I lost with, so I
   know how to play it") — «Donde perdí»: he picks one of his lost games (REVG + the ones the sync brings) and who plays what. key = 'lost:<id>:a|b'.
   a = the bot plays HIS side and he plays his rival's: the bot repeats his moves while they are fine (his repertoire move, or < 5 win-% below the best) and on
   the first one that is not it plays the good one and says so (lostPick); his rival's moves light up one by one until then. b = the bot repeats the rival and
   he plays his own side again (the 'rev' style with the game fixed). In a the bot plays the opening at full strength until move 12, and the rating stays still */
function lostRow(id){return revRows().filter(function(r){return r.id===id})[0]||null}
function lostKey(k){var p=String(k||'').split(':');return p[0]==='lost'&&lostRow(p[1])?{r:lostRow(p[1]),m:p[2]==='b'?'b':'a'}:null}
function lostName(r){if(r.nm==null){var o=osClassify(r.m,r.side),x=o&&BOT_OPN.filter(function(y){return y[0]===o.op+':'+o.k})[0],g=o&&!x&&planOf(o.op,o.li);r.nm=x?[x[2],x[3]]:g?[tt(g.t),tt(g.t)]:o?[tt(REP[o.op].name),tt(REP[o.op].name)]:[t('loOther'),t('loOther')]}return r.nm[LANG==='es'?0:1]}
function lostDate(r){return new Date(r.d+'T12:00:00').toLocaleDateString(LANG==='es'?'es-ES':'en-US',{day:'numeric',month:'short'}).replace('.','').replace(/ /g,'\u00a0')}
function lostList(n){var seen={};return revRows().slice().sort(function(a,b){return a.d<b.d?1:a.d>b.d?-1:b.i<0&&a.i<0?revRows().indexOf(b)-revRows().indexOf(a):a.i-b.i}).filter(function(r){var k=r.side+r.m.slice(0,12).join(' ');if(r.m.length<12||seen[k])return false;seen[k]=1;return true}).slice(0,n)}
function lostFen(r,n){var c=new Chess();r.m.slice(0,n).forEach(function(m){c.move(m,{sloppy:true})});return c.fen()}
var LOBK={};function lostBook(side,fen){var k=posKey(fen),o=null;Object.keys(REP).forEach(function(op){if(o||REP[op].side!==side)return;var m=LOBK[op]||(LOBK[op]=bookMap(op)),x=m[k];if(x)o=REP[op].lines[x.i].moves[x.ply]});return o}
/* his side: his own moves until his first REAL mistake, then the good one. Checked before shipping (Stockfish, depth 20): one quick look called a 'mistake' in
   6 of 6 normal opening moves (they cost 0.1-1.9 win-%), so a doubtful move is measured again — the position after his move and after the good one, the same
   1.5 s look — and both measures must say ≥ 8 win-% (r.p = the losing move found offline by tools/revancha.py: no doubt there) */
function lostPick(G){var P=G.lost,r=P.r,h=G.hist,ply=h.length,fen=G.c.fen(),me=r.side;
  if(!P.off&&r.m.slice(0,ply).some(function(x,i){return botNorm(x)!==botNorm(h[i])}))P.off=1;
  if(!P.off&&ply>=r.m.length){P.off=1;P.note={fine:1,ply:ply}}
  var his=P.off?null:r.m[ply],bk=lostBook(me,fen),c=new Chess(fen);if(his&&!new Chess(fen).move(his,{sloppy:true}))his=null;
  if(!his&&ply>=(P.note?P.note.ply+10:24))return null;
  if(his&&bk&&botNorm(his)===botNorm(bk))return Promise.resolve({san:his,book:1});
  var nat=function(q,best){var m=c.move(q.san,{sloppy:true}),v=0;if(!m)return -999;c.undo();var home=m.color==='w'?'1':'8';if(/^O-O/.test(m.san))v+=30;if(/[nb]/.test(m.piece)&&m.from[1]===home)v+=22;if(m.piece==='p'&&/[c-e]/.test(m.from[0]))v+=8;if(m.piece==='p'&&/[abgh]/.test(m.from[0])&&!m.captured)v-=15;if(m.piece==='k'&&!/^O-O/.test(m.san))v-=30;return v-(best-q.s)},
    look=function(san){var x=new Chess(fen);x.move(san,{sloppy:true});return analyse(x.fen(),1500)};
  return Engine.multi(fen,900,his?6:12).then(function(R){var cs=(R||[]).map(function(q){return {san:uciPv(fen,q.pv.slice(0,1))[0],s:q.score}}).filter(function(x){return x.san});if(!cs.length)return {san:his||bk||c.moves()[0],book:1};
    var best=cs[0].s,at=function(x){return x?cs.filter(function(q){return botNorm(q.san)===botNorm(x)})[0]:null},h0=at(his),d0=h0?wp(best)-wp(h0.s):99,sure=r.p===ply;if(his&&!sure&&d0<4)return {san:his,book:1};
    var b0=at(bk),g=b0&&wp(best)-wp(b0.s)<3?b0:cs.filter(function(q){return best-q.s<=30&&(!his||botNorm(q.san)!==botNorm(his))}).sort(function(a,b){return nat(b,best)-nat(a,best)})[0];
    if(!his)return {san:(g||cs[0]).san,book:1};if(!g)return {san:his,book:1};
    return look(his).then(function(x){return look(g.san).then(function(y){if(!x||!y||(!sure&&Math.min(d0,wp(-y.s)-wp(-x.s))<8))return {san:his,book:1};
      P.off=1;var N=P.note={ply:ply,his:his,good:g.san,why:''};try{var w=lnW(teachBad(fen,his,padPv(new Chess(fen).move(his,{sloppy:true})&&(function(){var z=new Chess(fen);z.move(his,{sloppy:true});return z.fen()})(),x.pv||[]),me));if(w)N.why=w.h}catch(e){}return {san:g.san,book:1}})})})}
function lostNote(N,end){if(N.fine)return t('loFine',Math.floor(N.ply/2));var d=N.ply%2?'…':'',B1=function(x){return '<b class="mono">'+d+esc(x)+'</b>'};return t(end?'loEnd':'loHere',B1(N.his),B1(N.good),Math.floor(N.ply/2)+1)+(N.why?' '+N.why:'')}
/* his rival's next move, while the game is still the same one */
function lostNext(G){var P=G.lost;if(!P||P.m!=='a')return null;var h=G.hist,m=P.r.m;if(P.off||h.length>=m.length||h.some(function(x,i){return botNorm(x)!==botNorm(m[i])}))return null;return m[h.length]}
function botOpn(k){var L=lostKey(k);if(L){var hc=L.m==='a'?(L.r.side==='w'?'b':'w'):L.r.side;return [k,hc,'Donde perdí · '+lostDate(L.r),'Where I lost · '+lostDate(L.r)]}return BOT_OPN.filter(function(x){return x[0]===k})[0]||null}
function botOpnName(k){var x=botOpn(k);return x?x[LANG==='es'?2:3]:t('botOpAny')}
function botOpnLines(k){var p=k.split(':'),out=[],add=function(op,i){var l=REP[op]&&REP[op].lines[i];if(l&&!l.off&&l.moves)out.push({op:op,i:i,l:l})};
  if(p[0]==='own'){(p[1]==='w'?['london']:['caro','slav']).forEach(function(op){REP[op].lines.forEach(function(l,i){add(op,i)})});return out}
  if(p[1]==='*'){REP[p[0]].lines.forEach(function(l,i){if(l.moves&&l.moves[0]===(p[0]==='caro'?'e4':'d4'))add(p[0],i)});return out}
  if(p[1].charAt(0)==='@'){REP[p[0]].lines.forEach(function(l,i){if(l.gam===p[1].slice(1))add(p[0],i)});return out}
  (OPLAN[p[0]].groups||[]).forEach(function(g){if(g.k===p[1])(g.g||[]).forEach(function(i){add(p[0],i)})});return out}
/* main lines first: in a trap or punish line the rival goes wrong on purpose (one game in four) */
function botWhole(k){return /^own:|:\*$/.test(k||'')}
function botReal(G){var ply=G.hist.length,k=posKey(G.c.fen()),st=DATA.stats[k]||DATA.stats[k.split(' ').slice(0,3).join(' ')+' -'],T=0,L=[];if(ply>=12)return null;
  if(!ply&&G.me==='b'&&/\*$/.test(G.op))return G.op.indexOf('caro')===0?'e4':'d4';
  if(st)Object.keys(st).forEach(function(m){if(new Chess(G.c.fen()).move(m,{sloppy:true})){T+=st[m];L.push([m,st[m]])}});if(T<4)return null;var r=Math.random()*T;for(var i=0;i<L.length;i++){r-=L[i][1];if(r<=0)return L[i][0]}return L[0][0]}
function botOpnSet(G,k){var L=botOpnLines(k),own=k.indexOf('own:')===0,M=L.filter(function(x){return own||!/trap|punish/.test(x.l.kind||'')||x.l.gam});if(!M.length||Math.random()<.25)M=L;G.lines=M;G.all=L;G.tl=M[Math.floor(Math.random()*M.length)];G.op=k;
  var bc=G.me==='w'?'b':'w',om=G.om={};L.forEach(function(x){var c=new Chess();for(var i=0;i<Math.min(24,x.l.moves.length);i++){if(c.turn()===bc){var q=posKey(c.fen()).split(' ').slice(0,3).join(' ');(om[q]=om[q]||[]).push(x.l.moves[i])}if(!c.move(x.l.moves[i],{sloppy:true}))break}})}
function botPlan(G,cs){if(!G.op||G.hist.length>=22||!G.tl||/\*$/.test(G.op))return null;var bw=G.me==='b',done={},c=new Chess();G.hist.forEach(function(m,i){if((i%2===0)===bw)done[botNorm(m)]=1});
  var P=G.tl.l.moves.filter(function(m,i){return i<20&&(i%2===0)===bw&&!done[botNorm(m)]&&!/x/.test(m)});for(var i=0;i<P.length;i++){var h=cs.filter(function(x){return botNorm(x.san)===botNorm(P[i])&&cs[0].s-x.s<=60})[0];if(h)return h}return null}
/* ---------- the setup screen (v536: "I want a better order and style when I choose to play against the bot: everything looks like messy buttons") ----------
   one page = the colour (three equal tiles) + ONE card with a row per choice and its value; a row opens its own page (‹ back), where every option has the same
   size. What is chosen is always readable at a glance, and the page never fills up when a choice gets more options */
function botSub(title,body,back,pick){$('choices').hidden=true;$('trBody').classList.add('opnpick');
  $('prompt').innerHTML='<div class="botsub"><div class="bothd"><button type="button" class="botbk" aria-label="‹">‹</button><b>'+esc(title)+'</b></div><div class="botbd">'+body+'</div></div>';$('prompt').scrollTop=0;
  $('prompt').onclick=function(e){var b=e.target.closest('button');if(!b)return;if(b.classList.contains('botbk')){$('trBody').classList.remove('opnpick');back();return}pick(b)}}
function botSave(cfg){try{localStorage.setItem('taller-aperturas.bot',JSON.stringify(cfg))}catch(_){}}
function bseg3(list,on){return '<div class="bseg3">'+list.map(function(x){return '<button type="button" data-s="'+x[0]+'"'+(x[0]===on?' class="on"':'')+'>'+x[1]+'</button>'}).join('')+'</div>'}
function botOpnPick(cfg,back){var L0=lostKey(cfg.op),side=L0?'l':cfg.op?botOpn(cfg.op)[1]:cfg.side==='b'?'b':'w',one=null,deep=!!cfg.op&&!L0&&!botWhole(cfg.op),draw=function(){
    var L=BOT_OPN.filter(function(x){return x[1]===side}),seg=bseg3([['w',t('botOpW')],['b',t('botOpB')],['l',t('loTab')]],side),body;
    if(one){var fl=one.side==='b';body=seg+'<div class="lostone">'+miniBoard(lostFen(one,14),fl,null)+'<p><b>'+esc(lostName(one))+'</b><br>'+t(fl?'loYouB':'loYouW',lostDate(one))+'</p></div>'+
      ['a','b'].map(function(m){return '<button type="button" class="lostm" data-m="'+m+'"><b>'+t('lo'+m.toUpperCase())+'</b><span>'+t('lo'+m.toUpperCase()+'s')+'</span></button>'}).join('')}
    else if(side==='l'){var A=lostList(12);body=seg+'<div class="bogrid">'+(A.length?A.map(function(r){return '<button type="button" data-l="'+r.id+'"'+(L0&&L0.r===r?' class="on"':'')+'>'+miniBoard(lostFen(r,14),r.side==='b',null)+'<span>'+esc(lostName(r))+'<small>'+lostDate(r)+'</small></span></button>'}).join(''):'<p class="any">'+t('loNone')+'</p>')+'</div>'}
    else{var cell=function(x){var y=x[0]?botOpnLines(x[0])[0]:null,f=new Chess(),last=null,n=x[0]==='caro:@alien'?17:11;var sig={'caro:*':'e4 c6 d4 d5','slav:*':'d4 d5 c4 c6','own:b':'e4 c6 d4 d5','own:w':'d4 d5 Bf4 Nf6 e3'}[x[0]];(sig?sig.split(' '):y?y.l.moves.slice(0,n):[]).forEach(function(m){last=f.move(m,{sloppy:true})||last});return '<button type="button" data-o="'+x[0]+'"'+((cfg.op||'')===x[0]?' class="on"':'')+'>'+miniBoard(f.fen(),side==='b',null)+'<span>'+esc(x[0]?botOpnName(x[0]):t('botOpAny'))+(x[4]?'<small>'+x[4]+'</small>':'')+'</span></button>'};
      var H=L.filter(function(x){return botWhole(x[0])}).map(function(x){return x.slice(0,4).concat(t('opW_'+x[0].replace(/[^a-z]/g,'')))}),D=L.filter(function(x){return !botWhole(x[0])});
      body=seg+(deep?'<div class="bogrid">'+D.map(cell).join('')+'</div>':'<div class="bogrid one">'+[['','','','',t('opW_any')]].concat(H).map(cell).join('')+'</div><div class="botcard botmore"><button type="button" class="botrow" data-deep="1"><span>'+t('botLine')+'</span><b></b><i>›</i></button></div>')}
    botSub(t(deep&&side!=='l'?'botLine':'botOp'),body,one?function(){one=null;draw()}:deep&&side!=='l'?function(){deep=false;draw()}:back,function(b){if(b.dataset.s){side=b.dataset.s;one=null;draw();return}if(b.dataset.deep){deep=true;draw();return}if(b.dataset.l){one=lostRow(b.dataset.l);draw();return}
      var end=function(){$('trBody').classList.remove('opnpick');back()};
      if(b.dataset.m&&one){cfg.op='lost:'+one.id+':'+b.dataset.m;cfg.side=botOpn(cfg.op)[1];end();return}if(b.dataset.o==null)return;cfg.op=b.dataset.o;if(cfg.op)cfg.side=side;end()})};
  draw()}
/* the other choices: [value, name, one line] */
function botPickOne(cfg,k,back){var row=function(v,n,d){return '<button type="button" data-v="'+v+'"'+(cfg[k]===v?' class="on"':'')+'><span><b>'+esc(n)+'</b>'+(d?'<small>'+d+'</small>':'')+'</span><i>✓</i></button>'},cell=function(v,n){return '<button type="button" data-v="'+v+'"'+(cfg[k]===v?' class="on"':'')+'>'+esc(n)+'</button>'},body;
  if(k==='sty')body='<div class="botlist">'+BOT_STY.map(function(v){return row(v,t('bst_'+v),t('bsd_'+v,revRows().length))}).join('')+'</div>';
  else if(k==='tc')body=[['tcBul',0,3],['tcBlz',3,6],['tcRap',6,9]].map(function(g){return '<p class="botgr">'+t(g[0])+'</p><div class="botcells">'+BOT_TC.slice(g[1],g[2]).map(function(x){return cell(x[0],tcName(x[0]))}).join('')+'</div>'}).join('');
  else body='<div class="botlist">'+row('auto',t('botAuto',botAutoElo(cfg.tc)),t('botAutoD'))+'</div><p class="botgr">'+t('botFix')+'</p><div class="botcells">'+BOT_LV.map(function(v){return cell(String(v),v)}).join('')+'</div>';
  botSub(t(k==='sty'?'botSty':k==='tc'?'botMinL':'botLvlL'),body,back,function(b){if(b.dataset.v==null)return;cfg[k]=b.dataset.v;$('trBody').classList.remove('opnpick');back()})}
function loadBot(){var it=cur.it||{},cfg=botCfg();if(it.from){botStart(Object.assign({},cfg,{op:'',side:it.from.side,sty:'mix'}),it.from);return}if(!cur.botIt){cur.botIt=1;if(it.side)cfg.side=it.side;if(it.sty)cfg.sty=it.sty;if(it.lvl)cfg.lvl=it.lvl;if(it.tc)cfg.tc=it.tc}
  var lo=lostKey(cfg.op),pc=function(k){return '<svg viewBox="0 0 40 40"><use href="#'+k+'"/></svg>'},
    row=function(k,n,v){return '<button type="button" class="botrow" data-r="'+k+'"><span>'+n+'</span><b>'+esc(v)+'</b><i>›</i></button>'};
  var html='<div class="botset"><div class="botcol">'+[['w','botW',pc('wk')],['r','botR',pc('wk')+pc('bk')],['b','botB',pc('bk')]].map(function(x){return '<button type="button" data-c="'+x[0]+'"'+(cfg.side===x[0]?' class="on"':'')+'><span class="'+x[0]+'">'+x[2]+'</span>'+t(x[1])+'</button>'}).join('')+'</div>'+
    '<div class="botcard">'+row('op',t('botOp'),lo?lostName(lo.r)+' · '+lostDate(lo.r):botOpnName(cfg.op))+(lo?'<p class="botlo">'+t('lo'+lo.m.toUpperCase()+'d')+'</p>':row('sty',t('botStyS'),t('bst_'+cfg.sty)))+row('tc',t('botMinL'),tcName(cfg.tc))+row('lvl',t('botLvlS'),cfg.lvl==='auto'||!cfg.lvl?t('botAuto',botAutoElo(cfg.tc)):cfg.lvl)+'</div></div>';
  readyGate(t('botT'),html,null,function(){botStart(cfg)});
  var back=function(){botSave(cfg);loadBot()};
  $('prompt').onclick=function(e){var b=e.target.closest('button');if(!b)return;if(b.dataset.c){cfg.side=b.dataset.c;if(cfg.op&&botOpn(cfg.op)[1]!==cfg.side)cfg.op='';back();return}var r=b.dataset.r;if(r==='op')botOpnPick(cfg,back);else if(r)botPickOne(cfg,r,back)}}
/* Dec 22 (his words: "I like how it looks in a Chess.com game: make it the same against the bot, and the resign flag"): a player bar above
   the board (bot: avatar, name, the pieces it has taken + its advantage, its clock) and one under it (you: the pieces you took + your
   advantage, your clock); the resign flag sits fixed at the bottom. Own drawings, generic layout — no Chess.com assets */
function botCaps(G,col){var st={p:8,n:2,b:2,r:2,q:1},h={p:0,n:0,b:0,r:0,q:0},o=[];G.c.board().forEach(function(r){r.forEach(function(x){if(x&&x.color===col&&h[x.type]!=null)h[x.type]++})});
  ['p','b','n','r','q'].forEach(function(k){for(var i=0;i<Math.max(0,st[k]-h[k]);i++)o.push(k)});return o}
function botDiff(G){var V={p:1,n:3,b:3,r:5,q:9,k:0},d=0;G.c.board().forEach(function(r){r.forEach(function(x){if(x)d+=(x.color===G.me?1:-1)*V[x.type]})});return d}
function capsHtml(list,col,adv){var h='',last='';list.forEach(function(k){h+='<svg class="cp'+(k!==last&&last?' gap':'')+'" viewBox="0 0 40 40"><use href="#'+col+k+'"/></svg>';last=k});return '<span class="pcaps">'+h+(adv>0?'<b>+'+adv+'</b>':'')+'</span>'}
var BOT_AV=icoSvg('robot');
function botBars(G){var el=$('pbarMe');if(!el)return;var d=botDiff(G),oc=G.me==='w'?'b':'w';el.hidden=false;
  el.innerHTML='<span class="pav me">'+esc((S.user||'Tú').charAt(0).toUpperCase())+'</span><span class="pnm">'+t('botYou')+'</span>'+capsHtml(botCaps(G,oc),oc,d>0?d:0)}
function botHead(G){var b=Math.max(0,G.bsec),d=botDiff(G),sk=G.cfg&&G.cfg.sty==='rnd'&&!G.over?'rnd':G.sty;return '<div class="bigq botq'+(G.pulse?' pulse':'')+'">'+(G.sug&&!G.over?t('loRiv','<b class="mono">'+(G.hist.length%2?'…':'')+esc(G.sug)+'</b>'):t('botQ'))+'</div><div class="pbar bot"><span class="pav">'+BOT_AV+'</span><span class="pnm">'+esc(t('botLvl',G.elo,G.from?t('botFrom',Math.floor((G.from+1)/2)):G.lost?t('lo'+G.lost.m.toUpperCase()+'h'):G.op?botOpnName(G.op):t('bst_'+sk)))+'</span>'+capsHtml(botCaps(G,G.me),G.me,d<0?-d:0)+'<span class="botclk pclk">'+mmss(Math.ceil(b))+'</span></div>'}
function botStart(cfg,from){$('prompt').onclick=null;preDrop();var me=cfg.op&&botOpn(cfg.op)?botOpn(cfg.op)[1]:cfg.side==='r'?(Math.random()<.5?'w':'b'):cfg.side,st=botSt();
  /* Dec 22 ('Al azar': he doesn't want to choose; like a real opponent, the style is a surprise, named at the end) */
  var sty=cfg.sty==='rnd'?['mix','agg','gam','closed','solid','rev'][Math.floor(Math.random()*6)]:cfg.sty;if(cfg.op&&sty==='rev')sty='mix';var LO=lostKey(cfg.op);if(LO)sty=LO.m==='b'?'rev':'mix';
  var ops=me==='w'?['london']:['caro','slav'],tc=botTc(cfg.tc),bud=tcSum(tc[0]),G=cur.bot={me:me,sty:sty,cfg:cfg,elo:botLvlOf(cfg),auto:!(cfg.lvl&&cfg.lvl!=='auto'),c:new Chess(),hist:[],fen0:new Chess().fen(),tc:tc[0],base:tc[1],inc:tc[2],f:Math.max(.2,Math.min(1,bud/300)),sl:bud<300?10:bud<900?30:60,bsec:tc[1],mine:0,mySec:0,slow:0,over:false,tTurn:0,clk:[]};
  G.all=botLines(ops,'mix');G.lines=sty==='rev'?[]:botLines(ops,sty);if(sty==='rev')revPrep(G);if(LO){G.lost={r:LO.r,m:LO.m,off:0,note:null};G.op=cfg.op;if(LO.m==='b'){G.rv=LO.r;G.revSty=LO.r.a?'agg':'mix'}else G.auto=false}if(G.lines.length)G.tl=G.lines[Math.floor(Math.random()*G.lines.length)];if(cfg.op&&!LO&&botOpn(cfg.op)&&botOpn(cfg.op)[1]===me)botOpnSet(G,cfg.op);
  if(from){from.sans.forEach(function(m){var q=G.c.move(m,{sloppy:true});if(q){G.hist.push(q.san);G.clk.push(G.base)}});G.from=G.hist.length;G.from0=from;G.auto=false}   /* from a position of a game (v536): the whole game is kept, so the analysis and the review still go back to move 1 */
  setBtns({});Engine.init();anOff();cur.answered=false;$('trBody').classList.remove('answered','gating');$('boardwrap').hidden=false;$('why').hidden=true;$('choices').hidden=true;$('guide').hidden=true;$('fb').className='feedback';$('fb').textContent='';
  setBoard(G.c.fen(),me==='b',G.hist[G.hist.length-1]);B.locked=true;B.onMove=onBotMove;$('prompt').innerHTML=botHead(G);
  /* Dec 22 ("a button to resign, not Terminar: if I resign it's because I made a mistake, and that must be saved"): Rendirse = a real loss
     (rating −8 on Auto, the game saved in bgames with why 'res' for the review); two taps within 3 s so a slip can't end the game */
  var fl=$('botFlag');if(!fl){fl=document.createElement('button');fl.type='button';fl.id='botFlag';fl.className='btn';$('s-train').appendChild(fl)}
  var flTxt=function(sure){fl.classList.toggle('sure',!!sure);fl.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg><span>'+t(sure?'botResSure':'botRes')+'</span>'};flTxt(false);
  fl.onclick=function(){if(cur.bot!==G||G.over)return;if(G.rq&&now()-G.rq<3000){botEnd(-1,'res');return}G.rq=now();flTxt(true);setTimeout(function(){if(cur.bot===G&&!G.over){G.rq=0;flTxt(false)}},3000)};
  $('trBody').classList.add('botlive');var cr=$('clkrow');if(cr&&!$('pbarMe')){var pm=document.createElement('div');pm.id='pbarMe';pm.className='pbar me';cr.insertBefore(pm,cr.firstChild)}
  dclkStart(G.base,function(){if(cur.bot===G&&!G.over)botEnd(-1,'time')},{pace:movePace(bud),red:5*movePace(bud)});dclkPause();botBars(G);
  if(G.c.turn()!==me)botMove(G);else botMyTurn(G)}
function botMyTurn(G){if(G.over)return;var sg=G.sug=lostNext(G),N=G.lost&&G.lost.note,say=N&&!N.said;B.locked=false;B.onMove=onBotMove;G.tTurn=now();dclkTurn();if(!say)dclkResume();$('prompt').innerHTML=botHead(G);G.pulse=false;botBars(G);
  if(sg){var sm=new Chess(G.c.fen()).move(sg,{sloppy:true});if(sm)hintFlash([sm.from,sm.to],1800)}
  if(say){N.said=1;var gd=$('guide');gd.innerHTML='<div class="gtxt"><span class="gwhy">'+lostNote(N)+'</span></div>';gd.hidden=false;try{fitGuide()}catch(e){}}   /* the clock waits while he reads */   /* Dec 22 ("I'd like to see who is ahead in material") */}
function botOver(G){var c=G.c;if(c.in_checkmate())return [c.turn()===G.me?-1:1,'mate'];if(c.in_stalemate())return [0,'stale'];if(c.in_threefold_repetition())return [0,'rep'];
  if(c.insufficient_material())return [0,'mat'];if(c.in_draw())return [0,'d50'];return null}
function onBotMove(mv){var G=cur.bot;if(!G||G.over)return;B.locked=true;dclkPause();var e=(now()-G.tTurn)/1000;G.mine++;G.mySec+=e;if(e>G.sl)G.slow++;dclkAdd(G.inc);
  G.sug=null;if(G.lost)$('guide').hidden=true;G.c.move(mv.san,{sloppy:true});G.hist.push(mv.san);G.clk.push(Math.round(DCLK.left/1000));botBars(G);
  var o=botOver(G);if(o){botEnd(o[0],o[1]);return}botMove(G)}
function botMove(G){var t0=now(),prev=G.c.fen();
  botPick(G).then(function(p){if(cur.bot!==G||G.over)return;var ply=G.hist.length,base=p.book?400+Math.random()*700:ply<20?900+Math.random()*1800:1200+Math.random()*3500;
    base*=G.f;if(G.bsec<60)base=Math.min(base,800);if(G.bsec<20)base=300;   /* Dec 26: shorter game, shorter thinking */var wait=Math.max(0,base-(now()-t0));
    setTimeout(function(){if(cur.bot!==G||G.over)return;var m=G.c.move(p.san,{sloppy:true});if(!m){botEnd(0,'stop');return}G.hist.push(m.san);G.bsec-=(now()-t0)/1000;var flag=G.bsec<=0;if(!flag)G.bsec+=G.inc;G.clk.push(Math.max(0,Math.round(G.bsec)));
      if(flag){botEnd(1,'btime');return}G.pulse=true;$('prompt').innerHTML=botHead(G);botBars(G);
      oppMoveIn(prev,m.san,G.c.fen(),G.me==='b',function(){if(cur.bot!==G||G.over)return;var o=botOver(G);if(o){botEnd(o[0],o[1]);return}botMyTurn(G);
        var q=document.querySelector('#prompt .botq');if(q){q.classList.add('pulse')}})},wait)})}
function botEnd(res,why){var G=cur.bot,bid='';if(!G||G.over)return;G.over=true;$('trBody').classList.remove('botlive');preDrop();clearInterval(G.sw);dclkStop();B.locked=true;B.onMove=null;var st=botSt(),ek=tcKind(G.tc),old=botAutoElo(G.tc);
  if(why!=='stop'){var fr=!!(G.from||(G.lost&&G.lost.m==='a'));if(!fr){st.runs++;if(res>0){st.w++;if(G.auto)st[ek]=Math.min(2300,old+8)}else if(res<0){st.l++;if(G.auto)st[ek]=Math.max(800,old-8)}else st.d++}
    if(!fr)st.h=(st.h||[]).concat([[today(),old,res,G.mine,Math.round(G.mySec),G.sty,G.me,G.tc]]).slice(-60);
    if(G.sty==='rev'&&G.revHit)Object.keys(G.revHit).map(function(k){return G.revHit[k].id}).filter(function(x,i,a){return a.lastIndexOf(x)===i}).slice(-1).forEach(function(id){st.rv=st.rv||{};var v=st.rv[id]||[0,0];st.rv[id]=[v[0]+1,Math.max(v[1],res>0?1:0)]});
    /* Dec 21, later ("are you saving my games with the bot? that can help to analyse me"): every finished game is kept whole — moves, both
       clocks after each ply, level, style, colour, result — synced (S.bgames, last 40) and listed with his Chess.com games in Progreso,
       where the same review (labels, accuracy, time per move) runs on it */
    bid='bot:'+now();var bn=t('botLvl',G.elo,G.lost&&G.lost.m==='a'?t('loAh'):t('bst_'+G.sty)),me0=S.user||'Esmithco';S.bgames=S.bgames||{};
    S.bgames[bid]={id:bid,bot:1,date:Math.round(now()/1000),side:G.me,r:res>0?'W':res<0?'L':'D',why:why,sty:G.sty,elo:G.elo,auto:G.auto,sans:G.hist.slice(),clk:G.clk.slice(),base:G.base,inc:G.inc,tc:G.tc,from:G.from||0,
      white:G.me==='w'?me0:bn,black:G.me==='b'?me0:bn};
    var bk=Object.keys(S.bgames).sort(function(a,b){return S.bgames[b].date-S.bgames[a].date});bk.slice(40).forEach(function(k){delete S.bgames[k]});try{dlog('bot',G.c.fen(),res>0,Math.round(G.mySec),why==='time'?1:0,G.sty+':'+G.me)}catch(e){}save()}
  cur.answered=true;cur.stopped=why==='stop';$('trBody').classList.add('answered');cur.expH={fen0:G.fen0,moves:G.hist.slice()};
  var head=why==='stop'?t('botStop'):(res>0?'✓ '+t('botWin'):res<0?'✗ '+t('botLoss'):'= '+t('botDraw'))+' '+t('bw_'+why);
  var avg=G.mine?(G.mySec/G.mine):0;
  $('fb').className='feedback '+(res>0?'good':res<0?'bad':'');$('fb').innerHTML='<b>'+head+'</b><br><span class="sfwhy">'+t('botStats',G.mine,avg.toFixed(1).replace('.',LANG==='es'?',':'.'))+(G.slow?' · '+t('botSlow',G.slow,G.sl):'')+(why!=='stop'&&G.auto&&st[ek]&&st[ek]!==old?' · '+t('botNew',st[ek]):'')+'</span>';
  var rvt=G.lost&&G.lost.note?lostNote(G.lost.note,1):G.sty==='rev'?revEnd(G):'';if(rvt){var gd=$('guide');gd.hidden=false;gd.innerHTML='<div class="gtxt"><span class="gwhy">'+rvt+'</span></div>'}
  $('prompt').innerHTML=botHead(G);gameAgain(G.from?{t:'bot',from:G.from0}:{t:'bot',side:G.cfg.side,sty:G.cfg.sty,lvl:G.cfg.lvl,tc:G.tc,_g:1});var a=$('bGmAgain');if(a)a.textContent='↺ '+t(G.from?'gmAgain':'botAgain');
  /* v536 (his screenshot of this page: "here is where I say it would be good to see where the game went wrong and correct it, even playing against the bot"):
     after a game he did not win the main button is the guided review of THIS game (he looks for the move, fixes it) and from there he plays on against the bot */
  var bn2=$('bGmNext');if(bn2&&why!=='stop'&&res<=0&&G.mine>=5&&bid&&!(G.lost&&G.lost.m==='a')){bn2.textContent=t('botWhere');bn2.onclick=function(){keepRevs();X.items.splice(X.i+1,0,{t:'gr',url:bid});X.i++;renderItem()}}}
/* Dec 4 ("I don't even notice the time going: I think a few seconds have passed and the minutes are gone"): in the game exercises, after
   30 s on one move the clock turns amber and knocks once; after 60 s it turns red and knocks again — so the feeling of time is trained */
function slowRed(A){return A.win||A.look?20:A.keep?60:30}
function slowWatch(A){if(A.sw)return;A.sw=setInterval(function(){if(cur.alarm!==A||A.over){clearInterval(A.sw);return}   /* the knocks; the colours are in dclkResume (Dec 26) */
  if(B.locked||!A.tTurn||!DCLK.run)return;if(A.rh&&!A.hd&&B.hv&&B.hv.sq&&now()-B.hv.t>1000)rhHand(B.hv.sq,B.hv.t);
  var e=(now()-A.tTurn)/1000,hd=A.rh&&A.rh<3&&A.hd&&(now()-A.hd.t)/1000>=RH_HAND,t1=A.rh?(A.rh>=3?1e9:A.rh===2?15:10):A.own?1e9:A.win?10:A.keep?30:15,t2=A.rh?1e9:slowRed(A);
  if((e>=t1||hd)&&A.swN<1){A.swN=1;try{snd('check')}catch(_){}if(A.rh===1){var qr=$('prompt').querySelector('.bigq');if(qr)qr.innerHTML='<span class="own20">'+t(hd?'rhHandT':'rhTip')+'</span>'}}if(e>=t2&&A.swN<2){A.swN=2;try{snd('check')}catch(_){}
    /* Dec 29 ("I don't watch the clock… I don't feel like it has been a lot of time"): at 20 s the game itself says so, where he is looking — a knock and one line instead of the question */
    if(A.own){var q=$('prompt').querySelector('.bigq');if(q)q.innerHTML='<span class="own20">'+t(calmPos(B.chess.fen())?'own20c':'own20')+'</span>'}}},300)}   /* Dec 7: in Gana la partida 10 s / 20 s — in his winning endgames moves thought > 20 s slipped 33 % of the time, < 5 s 11 % */
function onAlarmMove(mv){
  var A=cur.alarm;if(!A||A.over)return;B.locked=true;dclkPause();if((A.own&&A.swN>1)||(A.rh&&A.swN))$('prompt').innerHTML=alarmHead();if(A.rh){A.hs=(A.hs||[]).concat([A.hd?[(now()-A.hd.t)/1000,A.hd.sq===mv.from?1:0]:[0,1]]);A.hd=null;B.hv=null}A.swN=0;A.noteHtml='';var c=B.chess,san=mv.san,fenB=A.fenCur;A.noteIt=null;A.okNote='';B.rings={};B.arrows=[];if(A.look){$('choices').hidden=true;$('choices').className='choices'}else gameBar(A);$('guide').hidden=true;
  if(c.in_checkmate()){A.n++;A.hist.push(san);alarmEnd('mate');return}
  if(A.win&&c.in_stalemate()){A.alarms++;A.list.push({fen:fenB,san:san,rep:'',why:t('winStale'),sb:A.s,sa:0,prev:A.prevB||A.prev||null,k:A.n+1,line:[san]});A.n++;A.hist.push(san);alarmEnd('draw');return}   /* Dec 3: he stalemated a +18 game. Dec 11: no take-back any more — the game ends drawn and the review shows the move */
  if(c.in_stalemate()||c.in_draw()){A.n++;A.hist.push(san);alarmEnd('draw');return}
  $('fb').className='feedback';$('fb').textContent=t('thinking');
  /* Nov 30 (his screenshot: "0 alarms, but I lost two pawns easily"): it only rang for a drop of 1.5 pawns AND 10 win-% points, so a pawn
     given away (−1), then another, never rang — and when he is far ahead the win-% hardly moves. Now it also rings when the engine line
     after his move takes material for good (counted once the captures stop) and his move is clearly worse than the best (≥ 0.7). */
  /* Nov 30, later (his screenshot: a fork cost him a rook and nothing rang; his synced moves show why): Rd1 dropped him from +1.7 to 0
     (Stockfish depth 18) but the alarm compared a 0.7 s look AFTER his move with a 0.7 s look made one move EARLIER, on another position.
     Now the position he is thinking about is analysed while he thinks (1.5 s, A.pre), the position after his move the same way, and the
     two are compared; the engine's own move never rings. It also rings when the line costs him a more valuable piece (a rook for a
     bishop: -2 in pieces) even if pawns come back, as in cxb4 … Bb5+ Nxb5 Rxd1+. */
  var b0=bal(new Chess(fenB),A.me),p0=pcsBal(new Chess(fenB),A.me),afterFen=c.fen(),isBest=false;
  var lossOf=function(r){return settleBal(afterFen,r.pv,A.me)-b0},pcsLossOf=function(r){return settlePcs(afterFen,r.pv,A.me)-p0};
  /* Dec 11 ("I'm in a fork, wherever the king goes they take a piece, and it marks me as wrong"): material the best line ALSO loses is
     forced — only the loss beyond it counts (bestL / bestP, from the look at the position before his move) */
  var bestL=0,bestP=0,mL=function(r){return Math.min(0,lossOf(r)-Math.min(0,bestL))},pL=function(r){return Math.min(0,pcsLossOf(r)-Math.min(0,bestP))};
  /* Dec 26: the opponent errs like a person now, so what he does with it counts (his games: he takes the gift 64 % of the time). A.gf = their
     last move lost ≥ 1.5; if he does not use it, it is not an alarm (he gave nothing away) but a missed chance, shown at the end */
  var isBad=function(r){if(isBest)return false;var sa=-r.s,sb=A.s;if(A.gf&&sa>=A.sp-60&&sa>-9000)return false;if(A.keep)return (sa<=-9000&&sb>-9000)||(sb>=200&&sa<200&&sb-sa>=100)||(sb<200&&sb-sa>=150&&wp(sb)-wp(sa)>=10)||(sb-sa>=100&&mL(r)<=-1)||(sb-sa>=70&&(mL(r)<=-2||pL(r)<=-2));   /* Dec 2, his rule: a smaller edge (missed mate, they escaped an attack) is playable — no alarm while you stay above +2; giving material for nothing always rings, even when still winning; a loss the best line also has (forced) or a sound sacrifice costs little against the best move, so it does not ring */   /* Dec 2: a pawn given away for nothing rings too (it was where his advantage started to go) */return (sa<=-9000&&sb>-9000)||(sb-sa>=200&&wp(sb)-wp(sa)>=15)||(sb-sa>=100&&mL(r)<=-1)||(sb-sa>=70&&(mL(r)<=-2||pL(r)<=-2))};   /* Dec 1 ("I don't play like the machine"): rings for human blunders — mate allowed, a piece, a pawn given for nothing (1+ worse), or 2+ pawns of evaluation — not for small inaccuracies */
  var preP=(A.pre&&A.pre.fen===fenB)?A.pre.p:analyse(fenB,ALPRE);
  /* a good sacrifice must not ring: a bad verdict is confirmed with a 2.5 s look first */
  var padR=function(r){return r&&r.pv?Object.assign({},r,{pv:padPv(afterFen,r.pv)}):r};
  Promise.all([preP,analyse(afterFen,ALMS)]).then(function(v){var rb=v[0],r=padR(v[1]);
    A.gf=!A.keep&&rb&&A.sp!=null&&rb.s-A.sp>=150&&wp(rb.s)-wp(A.sp)>=8&&rb.pv&&rb.pv[0]?{k:A.n+1,fen:fenB,prev:A.prevB||null,san:san,best:rb.pv[0],bl:rb.pv.slice(0,6),d:rb.s-A.sp,sb:rb.s,his:lastSanTo(A.prevB,fenB)}:null;
    if(rb){A.s=rb.s;A.preR=rb;A.bestPre=rb.pv&&rb.pv[0]||'';isBest=!!(rb.pv&&rb.pv[0]&&sameMove(fenB,rb.pv[0],san));try{var bpv=padPv(fenB,rb.pv||[]);bestL=settleBal(fenB,bpv,A.me)-b0;bestP=settlePcs(fenB,bpv,A.me)-p0}catch(e){}}else if(A.s==null)A.s=0;
    if(!r||!isBad(r)||cur.alarm!==A||A.over)return r;return analyse(afterFen,ALPRE).then(function(r2){return padR(r2)||r})}).then(function(r){
    /* Jan 1: the phone's last look sometimes brings one move only ("f4") and there was nothing to explain with: the line is asked for from there */
    if(!r||!r.pv||!r.pv.length||r.pv.length>2||cur.alarm!==A||A.over||!isBad(r))return r;var cs=new Chess(afterFen);if(r.pv.some(function(x){return !cs.move(x,{sloppy:true})})||cs.game_over())return r;
    return analyse(cs.fen(),900).then(function(x){return x&&x.pv&&x.pv.length?padR(Object.assign({},r,{pv:r.pv.concat(x.pv)})):r})}).then(function(r){
    if(cur.alarm!==A||A.over)return;if(!r){alarmEnd('noeng');return}
    var sa=-r.s,bad=isBad(r);
    dlog('alarm',fenB,!bad,Math.round((now()-A.tTurn)/1000),0,san);var lkOn=A.look===1,why0='',baseIt={fen:fenB,san:san,prev:A.prevB||A.prev||null,sb:A.s,k:A.n+1,h:A.hist.length,pre:A.preR};
    if(bad){var tb=null;try{tb=teachBad(fenB,san,r.pv,A.me)}catch(e){}
      var rep=r.pv[0],ra=rep?arrowFor(c.fen(),rep,'#B4202F'):null,ma=arrowFor(fenB,san,'#5C5650');
      var why=tb&&tb.txt?tb.txt:'',lo=lossOf(r);
      /* a trade into a lost pawn ending: say so (the material is even; the king and pawns decide) */
      try{if(!onlyPawns(new Chess(fenB))&&lo>-1){var cpe=new Chess(afterFen),pvq=r.pv||[];for(var qi=0;qi<pvq.length&&qi<4;qi++){if(onlyPawns(cpe))break;if(!cpe.move(pvq[qi],{sloppy:true}))break}
        if(onlyPawns(cpe)&&sa<=-150)why=t('alPawnEnd',sanH(san),evalTxt(sa))+pawnRace(cpe,A.me)}}catch(e){}
      var gT=!why?trapGeo(afterFen,r.pv,A.me):null;if(gT)why=t('tTrapE',sanH(gT.rep),gPc(gT.type,true),gT.sq,evalTxt(A.s),evalTxt(sa));
      if(!why)why=forkLater(afterFen,san,r.pv||[],A.me);
      if(!why&&lo<=-1)why=t('alLose',sanH(san),matTxt(lo));
      if(!why&&pcsLossOf(r)<=-2)why=t('alLoseQ',sanH(san));
      if(!why){var cm=new Chess(fenB);cm.move(san,{sloppy:true});if(rep)cm.move(rep,{sloppy:true});var mt0=rep?mateIn1For(cm.fen(),A.me==='w'?'b':'w'):null;
        why=mt0?t('alMateThr',sanH(san),sanH(rep),sanH(mt0)):t('alEval',sanH(san),rep?sanH(rep):'',evalTxt(A.s),evalTxt(sa))}
      var kItem={fen:fenB,san:san,rep:rep||'',why:why,sb:A.s,sa:sa,prev:A.prevB||A.prev||null,k:A.n+1,line:[san].concat((r.pv||[]).slice(0,5)),h:A.hist.length,pre:A.preR};
      /* Dec 11 ("I'd rather it doesn't make me repeat moves: just keep playing, an alert, and at the end — obviously I'd lose, but it is the
         move I think"): the alarm no longer takes the move back. It rings (sound + the reason above the board), the move stands, the
         opponent answers, the game goes on; every alarm is reviewed at the end (alarmReview). Level 2 of Mantén la ventaja shows it only
         after their answer; level 3 stays silent. */
      if(gT||tb&&tb.tr&&why===tb.txt){kItem.tr=gT||tb.tr;later(function(){if(cur&&cur.alarm===A)natWhy(kItem,A.me)},30)}
      A.list.push(kItem);if(A.sil){A.alarms++;$('fb').className='feedback';$('fb').textContent=''}else if(A.keep!==3){A.alarms++;A.noteIt=kItem;var ws=tb&&tb.k==='material'&&why===tb.txt?t('alLose',sanH(san),matTxt(lo<=-1?lo:-1)):why;A.noteHtml='🚨 <b>'+t('alAlarm')+'</b> '+ws.charAt(0).toUpperCase()+ws.slice(1);
        if(lkOn){why0='<b>✗</b> '+ws.charAt(0).toUpperCase()+ws.slice(1);baseIt=kItem;A.noteHtml='';A.noteIt=null;$('prompt').innerHTML=alarmHead();try{snd('check')}catch(e){}}
        else if(A.keep!==2){$('prompt').innerHTML=alarmHead();$('fb').className='feedback bad';$('fb').innerHTML=A.noteHtml;try{snd('check')}catch(e){}}}
      else{$('fb').className='feedback';$('fb').textContent=''}}
    else{$('fb').className='feedback';$('fb').textContent=''}
    if(lkOn&&!bad){B.q={sq:mv.to,c:qOf(Math.max(0,wp(A.s)-wp(sa)),isBest)};drawBoard()}   /* how good his move was, on the piece itself: the exercise is not only about the taps */
    /* Dec 3 ("in a level position I end up 2 points worse, but with no alarm the app calls it fine"): every accepted move's loss is kept;
       the game is clean only if, besides no alarm, the whole game did not slip by a pawn or more */
    if(A.gf){var G1=A.gf;G1.sa=sa;G1.ok=isBest||A.s-sa<=Math.max(60,G1.d*.4);A.gifts=(A.gifts||[]).concat([G1])}A.sp=sa;
    if(!A.keep){var cap=function(x){return Math.max(-1000,Math.min(1000,x))};if(A.s0a==null)A.s0a=cap(A.s);A.slips=A.slips||[];if(cap(A.s)-cap(sa)>=40&&!(A.gf&&!A.gf.ok))A.slips.push({k:A.n+1,san:san,d:cap(A.s)-cap(sa),best:isBest?'':(A.bestPre||''),fen:fenB,prev:A.prevB||A.prev||null,line:[san].concat((r.pv||[]).slice(0,5)),bl:(A.preR&&A.preR.pv||[]).slice(0,5),sb:A.s,sa:sa})}
    A.n++;A.here=0;if(A.keep)A.trace.push(sa);A.badLine=null;A.tm.push((now()-A.tTurn)/1000);A.hist.push(san);B.arrows=[];
    /* Dec 25 ("it can't resign, I need to finish"): the opponent no longer resigns (it did from Dec 24) — the game ends with mate. When the
       advantage is decisive after two of his moves in a row, a short line says so and the clock goes up, once, to at least 1:30: his won
       games needed 19-29 moves and he takes ~6.7 s per move, so the old total ran out in the middle of the finish. Running out of time
       after that point does not lower the level */
    if(A.win&&!bad&&!A.dec){A.rs=sa>=Math.max(900,Math.min(1050,(A.s0||0)+150))?(A.rs||0)+1:0;if(A.rs>=2){A.dec=1;if(DCLK.left<90000)DCLK.left=90000;A.okNote=t('winDec')}}
    var rep2=r.pv[0];if(!rep2||A.n>=A.N){A.s=sa;A.matEnd=capBal(c.fen(),r.pv,A.me);if(rep2)A.last={fen:c.fen(),rep:rep2};alarmEnd('done');return}
    /* Dec 28, night: his mistake is always punished (the engine's answer); in the level games they give at most one present (≥ 1.5) every 12 moves */
    var gN=(A.gifts||[]).length,mx=!A.win&&!A.keep&&(gN||A.n<2)?120:0,go=function(){
    (bad?Promise.resolve(rep2):humanPick(c.fen(),oppElo(),mv.captured?mv.to:null,mx)).catch(function(){return null}).then(function(hp){if(hp)rep2=hp;if(cur.alarm!==A||A.over)return;var mm=new Chess(c.fen()).move(rep2,{sloppy:true});if(!mm){alarmEnd('done');return}
     animSq(mm.from,mm.to,0,function(){if(cur.alarm!==A||A.over)return;A.prevB=c.fen();var m=c.move(rep2,{sloppy:true});if(!m){alarmEnd('done');return}A.hist.push(m.san);A.lastOpp=m.san;
      B.marks={};B.marks[m.from]='last';B.marks[m.to]='last';B.q=null;B.rings={};B.arrows=[];drawBoard();snd(sndFor(m));
      if(c.in_checkmate()){alarmEnd('lost');return}if(c.in_stalemate()||c.in_draw()){alarmEnd('draw');return}
      A.s=sa;A.fenCur=c.fen();if(gLost(A)){alarmEnd('lostpos');return}A.pre={fen:A.fenCur,p:analyse(A.fenCur,ALPRE)};
      $('prompt').innerHTML=alarmHead();if(A.noteHtml){$('fb').className='feedback bad';$('fb').innerHTML=A.noteHtml}else if(A.okNote){$('fb').className='feedback good';$('fb').innerHTML=A.okNote}else{$('fb').className='feedback';$('fb').textContent=''}B.onMove=onAlarmMove;B.locked=false;gameBar(A);A.tTurn=now();dclkTurn();dclkResume()})})};
    if(lkOn&&bad)alGate(A,{it:baseIt,why:why0,rep:rep2,fen:c.fen()},go);else go();
  });
}
/* Nov 29 (his screenshot, 4 alarms: "moves where I don't see that I'm losing, maybe in 2-3 moves — show me how I end up losing"; and "the
   only way to save the bishop was to give a pawn, I didn't think of it"): after an alarm, "▶ Ver cómo pierdes" plays the engine line on
   the board (slide + sound, one short sentence + the material count per move, clock paused) and goes back to the position; after 2 alarms
   in the same position, "💡 Pista" says there is no free move here, shows the move that loses LEAST (green arrow) and what it costs. */
/* Nov 30 ("leave the buttons in a single place"): the alarm's buttons sit in the fixed bar at the bottom (like Siguiente everywhere),
   the line plays in the bubble under the board; the alarm text stays above the board */
/* Dec 25 ("I'd like a button to try again even if I haven't finished"): during the 10-move games the bottom bar always has «↺ Otra vez»
   (the same start, at once, with a full clock; it never moves the level); right after an alarm it has two: «↩ Esa jugada» (back to the
   position before the move that rang — the alarm still counts and is reviewed at the end) and «↺ Desde el inicio». Optional: the alarm
   still never takes a move back by itself (Dec 11). */
function gameBar(A){if(cur.alarm!==A||A.over)return;if(!A.hist.length){$('choices').hidden=true;$('choices').className='choices';return}var it=A.noteHtml&&A.noteIt;
  alarmBar((it?'<button class="btn" id="bGbMove" type="button">↩ '+t('gbMove')+'</button>':'')+'<button class="btn" id="bGbStart" type="button">↺ '+t(it?'gbStart':'gmAgain')+'</button>');
  if(it)$('bGbMove').onclick=function(){alTakeBack(A,it)};$('bGbStart').onclick=function(){gameRestart(A)}}
/* Dec 26 (his screenshot: move 9 of 15, a rook on g7 and one on b7, mate next: "if I'm going to be mated it is no use to me"): a game that can no
   longer be held stops there and goes to the review. Level games: mate is coming, −6, or −4.5 two moves in a row. When he had the advantage:
   it turned around (−2.5, or −1 two moves in a row) */
function gLost(A){var s=A.s;if(s==null)return false;if(s<=-9000)return true;var a=A.keep?[-250,-100]:[-600,-450];A.lowN=s<=a[1]?(A.lowN||0)+1:0;return s<=a[0]||A.lowN>=2}
/* Dec 26 ("if I already failed 3 times, I think it is better that you show me how the advantage was kept, or how it was won"): every start counts
   its failed tries in this session (a finished game that was not clean / kept / won, or ↺ after 2+ moves). From the 3rd on the end screen SHOWS
   the game from the start on the board, move by move with ▶, one sentence per move of his (modelos.js, tools/modelos.py: Stockfish playing his
   side; codes → mdTxt), then ↺ Otra vez or Siguiente. A start that is not in the bank: the phone's own line. */
function mdKey(f){return String(f).split(' ').slice(0,4).join(' ')}
function mdLoad(){if(window.MODEL||mdLoad.on)return mdLoad.on;return mdLoad.on=new Promise(function(res){var e=document.createElement('script');e.src='modelos.js?v=3';e.onload=res;e.onerror=function(){mdLoad.on=null;res()};document.head.appendChild(e)})}
function gFail(A){X.gf=X.gf||{};var k=(A.win?'w':A.keep?'k':'a')+mdKey(A.fen0),o=X.gf[k]||(X.gf[k]={n:0});o.n++;return o}
function mdG(g){return +g>=90?t('mdMate'):t('mdPts',matTxt(+g))}
function mdTxt(code){var j=code.indexOf(':'),k=j<0?code:code.slice(0,j),v=j<0?'':code.slice(j+1),q=v.lastIndexOf(':'),a=q<0?v:v.slice(0,q),b=q<0?'':v.slice(q+1),es=LANG==='es';
  if(k==='win')return t('mdWin',matTxt(+v));if(k==='st')return +b>=90?t('mdStM',a):t('mdSt',a,matTxt(+b));
  if(k==='th')return +b>=90?t('mdThM',a):/=/.test(a)?t('mdThQ',a):t('mdTh',a,matTxt(+b));
  if(k==='tr'||k==='te')return t(k==='tr'?'mdTr':'mdTe',gPc(v,false));
  if(k==='mb'){var z=v.split(':');return t('mdMb',gPc(z[0],true).replace(/^./,function(x){return x.toUpperCase()}),z[1],z[2])}
  if(k==='alt')return t('mdAlt',a,es?b.replace('.',','):b);
  var T={m:'mdM',rec:'mdRec',esc:'mdEsc',ps:'mdPs',br:'mdBr',bh:'mdBh',bs:'mdBs',r7:'mdR7',op:'mdOp',hf:'mdHf',k:'mdK',out:'mdOut',oo:'mdOO'}[k];return T?t(T,v):''}
/* the game to show from A's start: {lab, c, fen, moves, why, notes, full, end} */
function mdFor(A){var go=function(){var r=window.MODEL&&MODEL[mdKey(A.fen0)],mk=function(s0,s1,mv,notes,idea){var w=A.keep;
      return {lab:t('mdLab'),c:'ok',fen:A.fen0,moves:mv,full:1,notes:notes,why:idea||t(A.win?'mdIdW':w?'mdIdK':'mdIdL',onlyEv(s0)),end:s1==null?'':s1>=9000?t('stMate'):w?t(s1>=s0+80?'mdEndUp':'mdEndW',onlyEv(s0),onlyEv(s1)):t(s1>=120?'mdEndUp':s1>-80?'mdEndL':'mdEndW',onlyEv(s0),onlyEv(s1))}};
    if(r){var n={},h=r[4]&&r[4][LANG];if(h)Object.keys(h).forEach(function(k){if(k!=='i')n[k]=h[k]});else String(r[3]||'').split('/').forEach(function(x){var j=x.indexOf('=');if(j<1)return;n[x.slice(0,j)]=x.slice(j+1).split(';').map(mdTxt).filter(Boolean).join(' ')});
      return Promise.resolve(mk(r[0],r[1],r[2].split(' '),n,h&&h.i))}
    return analyse(A.fen0,2600).then(function(q){return q&&q.pv&&q.pv.length>1?mk(q.s,null,padPv(A.fen0,q.pv.slice(0,14)),{},''):null})};
  var L=mdLoad();return window.MODEL||!L?go():L.then(go)}
/* the 3rd failure (or later): the verdict + the game that holds, then the chips of what went wrong today; false = not yet */
/* Dec 29, v517 ("when it shows me the game as it should have gone, it isn't the last one I played, I don't even know which one: I tried it 3 times"):
   the model game starts at move 1 with its own moves, so after three different tries it matched none of them. Now the 3rd failure opens HIS last
   game, with his real moves, stopped where it cost him most (win-% lost; only moves that are really in the game: not the ones he took back), with
   the good move there and how it went on; ◀ goes back through his own moves. The model game is a chip of its own */
function mdMine(A){var K=null,add=function(x,best,pv){var h=x.h!=null?x.h:2*(x.k-1);if(!x.fen||!best||A.hist[h]!==x.san||cl0(best)===cl0(x.san))return;var d=wp(x.sb)-wp(x.sa);if(d>=4&&(!K||d>K.d))K={d:d,h:h,k:x.k,san:x.san,best:best,pv:pv,fen:x.fen,sb:x.sb,sa:x.sa,x:x}};
  (A.list||[]).forEach(function(x){var p=x&&x.pre&&x.pre.pv;if(p)add(x,p[0],p)});(A.slips||[]).forEach(function(x){if(x.bl&&x.bl.length)add(x,x.best,x.bl)});if(!K)return null;
  var mv=A.hist.slice(0,K.h).concat(padPv(K.fen,K.pv.slice(0,8))),w=null,st={},b=function(s){return '<b class="mono">'+esc(s)+'</b>'};/* the reason only when the material and the evaluation agree (misWhy) */try{w=misWhy({r:[K.fen,null,null,null,K.pv,null,null,K.x.line||[K.san],K.sb]})}catch(e){}
  st[K.h]={tx:t('mdMine',K.k,b(K.san),onlyEv(K.sa),b(K.best),onlyEv(K.sb))+(w?' '+w:''),arrows:[arrowFor(K.fen,K.san,'#8D857D'),arrowFor(K.fen,K.best,'#2C8A57')].filter(Boolean)};
  return {K:K,line:{lab:K.k+'. '+K.best,c:'ok',fen:A.fen0,moves:mv,full:1,st:K.h,steps:st,arrows:K.h?null:st[0].arrows,nores:1}}}
function mdShow(A,o,rest,sum){if(!o||o.n<3)return false;var fb=$('fb'),mine=null;try{mine=mdMine(A)}catch(e){}fb.className='feedback bad';fb.innerHTML='✗ <b>'+t('mdV',o.n)+'</b> '+t(mine?'mdV3':'mdV2');Engine.kick();var g0=$('guide');g0.innerHTML=whyHTML(t('thinking'));g0.hidden=false;   /* a start that is not in the bank takes the phone ~3 s */
  mdFor(A).then(function(M){if(cur.alarm!==A||!A.over||EXP)return;var red=mine?alLines({list:[mine.K.x.why?mine.K.x:{fen:mine.K.fen,san:mine.K.san,k:mine.K.k,line:mine.K.x.line,why:t('alSlipM'),sb:mine.K.sb,sa:mine.K.sa}]}):(rest||[]).slice(0,2);if(M)M.auto=0;if(mine&&M)M.lab=t('mdLab2');var ls=mine?[mine.line].concat(red,M?[M]:[]):(M?[M]:[]).concat(red);if(!ls.length)return;
    explain({me:A.me,flip:A.me==='b',i:0,auto:0,lines:ls,extra:sum?[{lab:'i',fn:function(){sumShow(sum)}}]:[]})});return true}
/* ↺ in the middle of the 3rd failed try: no 4th blind try — the game stops and shows how it is held */
function mdStop(A,o){A.over=true;if(A.look||A.own)hoyMoves(A.n);dclkStop();B.locked=true;B.onMove=null;B.animTok=(B.animTok||0)+1;Engine.kick();A.noteHtml='';
  if(A.keep){markW('w');markW('play')}else{markW(A.bl?'blg':'alarm');markW('play');var st=alSt();st.streak=0;if(!o.len){o.len=1;oppElo(-50)}}save();
  setBoard(A.fen0,A.me==='b');B.locked=true;$('prompt').innerHTML=alarmHead();itemDone(false);anOff();setBtns({next:true});
  mdShow(A,o,[],'');gameAgain(gItem(A))}
function gItem(A){return Object.assign(A.win?{t:'win',own:A.own?1:undefined}:A.keep?{t:'keep',lvl:A.keep,n:A.N}:{t:'alarm',n:A.N,rh:A.rh?1:undefined,g:A.rh&&cur.it?cur.it.g:undefined,c:A.rh&&cur.it?cur.it.c:undefined,look:A.look?1:undefined,mine:A.mine||undefined,src:A.bl?'bl':A.aq?'atq':undefined,op:A.rh&&cur.it?cur.it.op:A.aq&&A.aq!=='x'?A.aq:undefined,bl:A.bl||undefined},{fen:A.fen0,prev:A.prev,again:1},cur.it&&cur.it.hk?{hk:cur.it.hk}:{})}
function gameRestart(A){if(cur.alarm!==A||A.over)return;if(A.n>=2){var gf=gFail(A);if(gf.n>=3){mdStop(A,gf);return}}A.over=true;if(A.look||A.own)hoyMoves(A.n);dclkStop();B.animTok=(B.animTok||0)+1;Engine.kick();
  X.items[X.i]=Object.assign(gItem(A),{open:1,now:1});renderItem()}
function alTakeBack(A,it,force){if(cur.alarm!==A||A.over||(B.locked&&!force))return;B.animTok=(B.animTok||0)+1;
  A.hist=A.hist.slice(0,it.h);A.n=it.k-1;A.s=it.sb;A.fenCur=it.fen;A.prevB=it.prev;A.rs=0;A.noteHtml='';A.noteIt=null;A.okNote='';if(A.trace)A.trace=A.trace.slice(0,A.n);if(A.slips)A.slips=A.slips.filter(function(x){return x.k<it.k});if(A.gifts)A.gifts=A.gifts.filter(function(x){return x.k<it.k});A.sp=null;
  A.lastOpp=it.prev?lastSanTo(it.prev,it.fen):'';A.pre=it.pre?{fen:it.fen,p:Promise.resolve(it.pre)}:{fen:it.fen,p:analyse(it.fen,ALPRE)};
  setBoard(it.fen,A.me==='b',A.lastOpp||null,it.prev||null);B.onMove=onAlarmMove;B.locked=false;B.arrows=[];drawBoard();$('guide').hidden=true;$('fb').className='feedback';$('fb').textContent='';$('prompt').innerHTML=alarmHead();gameBar(A);A.tTurn=now();dclkTurn();dclkResume()}
function alarmBar(html){var ch=$('choices');ch.className='choices fixbar';ch.innerHTML=html;ch.hidden=false}
function alarmFb(){var A=cur.alarm;$('fb').className='feedback bad';$('fb').innerHTML=A.alarmHtml;$('guide').hidden=true;
  alarmBar('<button class="btn" id="bAlWatch" type="button">▶ '+t('alWatch')+'</button>'+(A.here>=2?'<button class="btn" id="bAlHint" type="button">'+t('alHint')+'</button>':''));
  $('bAlWatch').onclick=alarmWatch;if($('bAlHint'))$('bAlHint').onclick=alarmHint}
function alarmWatch(){
  var A=cur.alarm,L=A&&A.badLine;if(!L||A.watching||A.over)return;A.watching=true;dclkPause();$('trBody').classList.add('alwatch');
  alarmBar('<button class="btn primary" id="bAlBack" type="button">↩ '+t('alBack')+'</button>');
  $('bAlBack').onclick=function(){A.watching=false;$('trBody').classList.remove('alwatch');B.animTok=(B.animTok||0)+1;if(cur.alarm!==A||A.over)return;setBoard(L.fen,A.me==='b');B.arrows=L.arrows.slice();drawBoard();alarmFb();B.locked=false;dclkResume()};
  lineShow(L.fen,L.moves,A.me,A.me==='b',function(){},false,{before:A.s,after:L.s});
}
function alarmHint(){
  var A=cur.alarm;if(!A||A.over||A.hinting)return;A.hinting=true;var b=$('bAlHint');if(b)b.disabled=true;
  analyse(A.fenCur,1500).then(function(r){A.hinting=false;if(cur.alarm!==A||A.over||A.watching||!r||!r.pv[0])return;
    var best=r.pv[0],c=new Chess(A.fenCur),b0=bal(c,A.me);c.move(best,{sloppy:true});for(var i=1;i<Math.min(5,r.pv.length);i++)if(!c.move(r.pv[i],{sloppy:true}))break;
    var loss=bal(c,A.me)-b0,ga=arrowFor(A.fenCur,best,'#2C8A57');B.arrows=ga?[ga]:[];drawBoard();
    $('fb').className='feedback';$('fb').innerHTML='💡 '+(loss<=-1?t('alHintLess','<b class="mono">'+esc(best)+'</b>',matTxt(loss)):t('alHintBest','<b class="mono">'+esc(best)+'</b>'))});
}
/* Dec 10 ("I see I fail, but I want to try again and do it right"): a failed game exercise ends with ↺ Otra vez (the same start,
   inserted as the next item; a repeat never moves the level ladder) beside Siguiente, both in the bottom bar */
function gameAgain(item){var ch=$('choices');ch.hidden=false;ch.className='choices';
  ch.innerHTML='<button class="btn" id="bGmAgain" type="button">↺ '+t('gmAgain')+'</button><button class="btn primary" id="bGmNext" type="button">'+t('flashNextR')+'</button>';
  $('bNext').hidden=true;tapLock($('bGmNext'));tapLock($('bGmAgain'));
  $('bGmAgain').onclick=function(){keepRevs();X.items.splice(X.i+1,0,item);X.i++;renderItem()};$('bGmNext').onclick=function(){$('bNext').onclick()}}
/* Dec 11: the alarms are reviewed at the end of the game — one at a time in the bubble under the board (the position before the move,
   his move grey, their answer red, the reason), "Ver qué pasaba" plays the line, "Repetir desde ahí" replays the game from that move */
/* Dec 24: the result is one line above the board; the numbers (pace, long thinks, slips) go under it, or behind the "i" chip when there are alarms */
function sumShow(sum){var g=$('guide'),b=g.querySelector('.lsbody'),h='<div class="gtxt"><span class="gwhy gsum">'+sum+'</span></div>';if(b){b.hidden=false;b.innerHTML=h}else g.innerHTML=h;g.hidden=false;try{fitGuide()}catch(e){}}
function alLines(A){return (A.list||[]).filter(function(x){return x&&x.fen}).map(function(w){var c2=new Chess(w.fen),m=c2.move(w.san,{sloppy:true});return {lab:w.k+'. '+w.san,c:'bad',fen:w.fen,moves:w.line&&w.line.length?w.line:[w.san],why:w.why+(w.natTx?' '+w.natTx:!w.tr&&wasThere(w.fen,w.rep)?' <b>'+t('wqWas','<span class="mono">'+esc(w.rep)+'</span>')+'</b>':''),ev:{before:w.sb,after:w.sa},stop:1,hold:w.tr?2:0,   /* the sentence is about the board right after their answer: the line stops there */
      arrows:[arrowFor(w.fen,w.san,'#5C5650'),m&&w.rep?arrowFor(c2.fen(),w.rep,'#B4202F'):null].filter(Boolean)}})}
/* what they gave him and he did not take: the two biggest */
function giftLines(A){return (A.gifts||[]).filter(function(g){return !g.ok}).sort(function(a,b){return b.d-a.d}).slice(0,2).map(function(g){var w=null,ex=(A.list||[]).filter(function(x){return x.fen===g.fen&&x.exTx})[0];try{w=lnW(teachWin(g.fen,g.bl,A.me))}catch(e){}
  return {w:g,lab:g.k+'. '+g.best,c:'ok',fen:g.fen,moves:g.bl,why:'<b>'+t('gfMiss','<span class="mono">'+esc(g.his||'')+'</span>')+'</b> '+(w?w.h:t('onlyCmp','<b class="mono">'+esc(g.san)+'</b>',onlyEv(g.sa),'<b class="mono">'+esc(g.best)+'</b>',onlyEv(g.sb)))+(ex?' '+ex.exTx:''),arrows:[arrowFor(g.fen,g.best,'#2C8A57')].filter(Boolean)}})}
function alarmReview(A,mk,sum){var P=(A.list||[]).map(function(x){return x&&x.pend}).filter(Boolean),C0=cur,I0=X.i;   /* the reasons still being worked out: at most 2 s */
  if(P.length&&!A.rvW){A.rvW=1;var go=function(){if(A.rvW===1&&cur===C0&&X.i===I0&&!EXP){A.rvW=2;alarmReview(A,mk,sum)}};Promise.all(P).then(go);setTimeout(go,2000);return}
  var W=(A.list||[]).filter(function(x){return x&&x.fen}),LL=alLines(A).map(function(l,i){l.w=W[i];return l}).concat(A.keep?[]:giftLines(A)),g=$('guide');if(!LL.length){if(sum){g.innerHTML='';sumShow(sum)}else g.hidden=true;return}
  /* Dec 24: the same explanation as everywhere — a chip per alarm (his move, red), the answer plays by itself, one sentence, ▶ goes on */
  explain({me:A.me,flip:A.me==='b',auto:2,lines:LL,
    extra:[{lab:'↩ '+t('alRevRetry'),fn:function(){var on=document.querySelector('[data-xl].on'),w=LL[on?+on.getAttribute('data-xl'):0].w;keepRevs();X.items.splice(X.i+1,0,mk(w));X.i++;renderItem()}}].concat(sum?[{lab:'i',fn:function(){sumShow(sum)}}]:[])})}
function alarmEnd(why){
  var A=cur.alarm;if(!A||A.over)return;if(A.win){winEnd(why);return}if(A.keep){keepEnd(why);return}A.over=true;cur.lk=null;B.onTap=null;if(A.n>=3&&why!=='stop'){markW(A.bl?'blg':'alarm');markW('play')}var lkM=A.rh?'':lkEnd(A,why),hyM=A.look?hoyMoves(A.n,why==='mate'||A.n>=HOY_MV):null;dclkStop();B.locked=true;B.onMove=null;$('choices').hidden=true;$('choices').className='choices';$('guide').hidden=true;
  var st=alSt(),avg=A.tm.length?A.tm.reduce(function(a,b){return a+b},0)/A.tm.length:0,capE=function(x){return Math.max(-1000,Math.min(1000,x||0))},drift=A.s0a!=null&&A.s!=null?A.s0a-capE(A.s):0,sF=why==='mate'?10000:capE(A.s),won=why==='mate'||(why!=='time'&&why!=='stop'&&A.n>=3&&sF>=300&&sF-(A.s0a||0)>=200),clean=won||(A.alarms===0&&A.n>=Math.min(5,A.N)&&why!=='time'&&drift<100);   /* Dec 26: against a person a level game can be WON (+3 or more at the end) */
  if(!A.n&&!A.alarms){$('prompt').innerHTML=alarmHead();$('fb').className='feedback';$('fb').textContent=t('alRes',0,0,0);anOff();setBtns({next:true});return}   /* stopped before playing: not a game */
  var rpt=!!(cur.it&&cur.it.again),gf=clean||A.rh||why==='stop'?null:gFail(A);   /* a repeat of the same start never moves the level (Dec 26) */
  if(!rpt&&!A.rh){st.runs++;if(clean){st.clean++;st.streak=(st.streak||0)+1;st.bestStreak=Math.max(st.bestStreak||0,st.streak)}else st.streak=0;
    if(clean)st.sec=Math.max(8,alSecN()-1);   /* Dec 3: never more time after a bad game */
    if(why!=='stop'){oppElo(clean?25:-50);if(gf)gf.len=1}}
  addTot('alarm',Math.max(0,A.n-A.alarms));if(!A.rh)st.h=(st.h||[]).concat([[today(),A.n,A.alarms,Math.round(avg)]]).slice(-60);save();
  var slip=drift>=100&&!A.alarms?(A.slips||[]).filter(function(x){return x.best&&x.bl.length&&cl0(x.best)!==cl0(x.san)}).sort(function(a,b){return b.d-a.d})[0]:null;
  var sum=t('alPace',avg.toFixed(1).replace('.',LANG==='es'?',':'.'))+' '+longThinks(A).replace(/^<br>/,'').replace(/ [^<.]*: [\d.,]+ s[^<]*(?=<\/span>)/,'')+(A.bl?'<br>'+t('blWas','<b class="mono">'+esc(A.bl[2])+'</b>',evalTxt(A.bl[3]),evalTxt(A.bl[4])):'');
  var msg=why!=='mate'&&won?'✅ <b>'+t('alHWon',evalTxt(sF))+'</b>':clean&&why!=='mate'?'✅ '+t('alHClean',A.n):'<b>'+(why==='time'?'⏱ '+t('alHTime',A.n,A.N):why==='lost'||why==='lostpos'?'✗ '+t(A.s!=null&&A.s<=-9000?'alHMate':'alHLost',A.n):why==='mate'?'♚ '+t('alMate'):drift>=100&&!A.alarms?t('alHSlip',evalTxt(A.s0a),evalTxt(capE(A.s))):t('alHEnd',A.n))+'</b>';
  /* Dec 1 ("it says I won two pawns, but I really lost them"): the start was compared as it stood — often right after THEIR capture, with
     his recapture still to come — so taking back counted as 'winning'. Both ends are now measured once the captures in progress are over,
     and the end is the real game board (never a line he was watching) */
  var endB=A.fenCur?new Chess(A.fenCur):B.chess,md=(A.matEnd!=null?A.matEnd:bal(endB,A.me))-(A.mat0!=null?A.mat0:bal(new Chess(A.fen0),A.me));
  var gfs=A.gifts||[],gfk=gfs.filter(function(x){return x.ok}).length;
  msg+=' <span class="almatend">'+(gfs.length?t('alHGift',gfk,gfs.length):t('alHSub',md===0?'=':(md>0?'+':'−')+Math.abs(md)))+'</span>';   /* Dec 24: one line — the alarms are the chips below */
  if(lkM){sum=(lkSt().lvl>A.look?t('lkUp')+'<br>':'')+t('alPace',avg.toFixed(1).replace('.',LANG==='es'?',':'.'))+(A.tm.some(function(x){return x>20})?' '+t('lkSlow',A.tm.filter(function(x){return x>20}).length):'');msg=msg.replace(/ <span class="almatend">[\s\S]*$/,'')+' <span class="almatend">'+t('lkSumS',Math.max(0,A.n-A.alarms),A.n)+'</span>';if(gfs.length)sum=t('alHGift',gfk,gfs.length).replace(/^· (.)/,function(q,z){return z.toUpperCase()})+'.<br>'+sum}
  if(A.rh&&A.n&&why!=='mate'){clean=avg<=13&&A.alarms<=2&&why!=='time';msg='<b>'+t('ownPace',avg.toFixed(1).replace('.',LANG==='es'?',':'.'))+'</b> <span class="almatend">'+t('lkSumS',Math.max(0,A.n-A.alarms),A.n)+'</span>'}
  if(A.rh)sum=rhEnd(A,avg,why)||sum;
  $('prompt').innerHTML=alarmHead();$('fb').className='feedback '+(clean?'good':'bad');$('fb').innerHTML=msg;
  if(A.list.length)showWhy(['<p><b>'+t('alList')+'</b></p><ul class="ideaB">'+A.list.map(function(x){return '<li><b class="mono">'+esc(x.san)+'</b>'+(x.rep?' → <b class="mono">'+esc(x.rep)+'</b>':'')+'</li>'}).join('')+'</ul><p class="small">'+t('sfRule')+'</p>']);
  itemDone(clean);anOff();setBtns({next:true});   /* no analysis bar here: summary + the review of the alarms + Next */
  if(slip){var mk2=function(){return {t:'alarm',n:Math.max(6,A.N-slip.k+1),fen:slip.fen,prev:slip.prev,again:1}},sw=t('onlyCmp','<b class="mono">'+esc(slip.san)+'</b>',onlyEv(slip.sa),'<b class="mono">'+esc(slip.best)+'</b>',onlyEv(slip.sb)),gw=null;try{gw=lnW(teachWin(slip.fen,slip.bl,A.me))}catch(e){}
    var sL=[{lab:slip.best,c:'ok',fen:slip.fen,moves:slip.bl,why:gw?gw.h:sw,arrows:[arrowFor(slip.fen,slip.best,'#2C8A57')].filter(Boolean)},{lab:slip.k+'. '+slip.san,c:'bad',fen:slip.fen,moves:slip.line,why:t('alSlipM')+' '+sw}].concat(giftLines(A).slice(0,1));
    if(!mdShow(A,gf,[sL[1]],sum))explain({me:A.me,flip:A.me==='b',i:1,auto:2,lines:sL,
      extra:[{lab:'↩ '+t('alRevRetry'),fn:function(){keepRevs();X.items.splice(X.i+1,0,mk2());X.i++;renderItem()}},{lab:'i',fn:function(){sumShow(sum)}}]})}
  else if(!mdShow(A,gf,alLines(A),sum))alarmReview(A,function(w){return {t:'alarm',n:Math.max(6,A.N-w.k+1),fen:w.fen,prev:w.prev,again:1}},sum);
  if((!clean&&!(A.rh&&hyM>=HOY_MV)||hyM!=null&&hyM<HOY_MV)&&why!=='stop')gameAgain(gItem(A));else if(won&&why==='done'&&A.last)winGo(A);
  if(hyM!=null&&hyM>=HOY_MV&&!clean&&!A.rh&&why!=='stop')$('fb').insertAdjacentHTML('beforeend','<br><small class="almatend">'+t('hoyYes')+'</small>');
  /* a game he left after a few moves does not count yet: the buttons say so */
  if(hyM!=null&&hyM<HOY_MV&&why!=='stop'){var bn=$('bGmNext'),ba=$('bGmAgain');if(bn){bn.textContent=t('hoyLater');bn.classList.remove('primary');ba.classList.add('primary');bn.parentNode.insertBefore(bn,ba)}$('fb').insertAdjacentHTML('beforeend','<br><small class="almatend hnot">'+t('hoyNot',hyM,HOY_MV)+'</small>')}
}
/* a level game he won on points can be finished: «Dale mate» plays on from the last position (Gana la partida; it moves no level) */
function winGo(A){var c=new Chess(A.last.fen);if(!c.move(A.last.rep,{sloppy:true})||c.game_over())return;gameAgain({t:'win',fen:c.fen(),prev:A.last.fen,again:1});var b=$('bGmAgain');if(b)b.textContent=t('alFinish')}
/* "Mantén la ventaja" (Nov 30; replaces the one-position Remata drill). His words: "Remata is weird — I was looking for a winning blow, but
   it is really about keeping a good position… take my winning positions and play 10-15 moves in a row, and at the end validate". Remata
   accepted ANY move that kept ≥ +2, so the name sent him looking for something the exercise did not ask for; and a won game slips away over
   several moves (43 of 54 throws with more than 2 min on his clock), not in one. So: a winning position from his games (conv.js, +2…+7,
   the moments he threw away first), 12 of his moves against the phone engine, 3:00 on the clock (his words: "10 moves, maybe 2-3 minutes";
   paused while the engine thinks). Feedback is faded (guidance hypothesis: feedback on every try helps while practising but makes you
   depend on it): level 1 = the alarm rings at once when a move throws the advantage (taken back, as in Juega con alarma); level 2 = it
   rings LATE, after the opponent's answer, and he goes back to find the mistake; level 3 = exam, no alarm: at the end, where it went
   (the biggest drop), "Ver qué pasaba" and "Repetir desde ahí". A game is kept when it ends at +2 or better (or mate) — and, on levels 1-2,
   with no alarm. 2 kept in a row = level up, 2 failed in a row = level down (S.drill.keep). Start and end are measured the same way (3 s
   look), and only big drops count (the phone's numbers wobble ±0.5). The opponent is the engine: it defends better than his rivals. */
var KEEP_N=12,KEEP_SEC=15;
/* Dec 2 ("3 minutes for 10 moves is a lot — can it go down as I keep doing it well?"): the clock of the 10-move games shrinks with clean
   games and grows back after a bad one. Mantén la ventaja: 15 s per move, −1 per game kept with no alarm, +1 per game not kept (8…15).
   Juega con alarma / Desde tus errores: 20 s, −2 per clean game, +2 per game with 2+ alarms or lost on time (8…20). */
function keepSec(){return keepSt().sec||KEEP_SEC}
function alSecN(lk){return Math.max(8,Math.min(12,alSt().sec||12))+(lk===1?2:0)}
function keepSt(){var s=S.drill.keep||(S.drill.keep={lvl:1,runs:0,kept:0,streak:0,fails:0,h:[]});if(!s.lvl)s.lvl=1;return s}
function keepPool(){var sn=seenView(),seen={},o=[];(window.CONV||[]).forEach(function(r){if(seen[r[0]])return;seen[r[0]]=1;if(r[1]>=200&&r[1]<=700&&realChoice(r[0]))o.push(r)});
  return o.map(function(r){var v=sn['kp:'+r[0]];return {r:r,k:(v?10+v/1e13:0)+(r[4]?0:2)+Math.random()*3}}).sort(function(a,b){return a.k-b.k}).map(function(x){return x.r})}
function loadKeep(){
  var it=cur.it||{},st=keepSt(),lvl=it.lvl||st.lvl,fen0,prev,r=null;
  if(it.fen){fen0=it.fen;prev=it.prev||null}else{r=keepPool()[0];if(!r){skip();return}fen0=r[0];prev=r[8]||null}
  seenPuz('kp:'+fen0);
  if(running)stopFlag=true;TRK.stop=true;   /* the background game analysis shares the engine */
  var N=it.n||KEEP_N;
  mdLoad();cur.alarm={keep:lvl,fen0:fen0,prev:prev,prevB:prev,me:new Chess(fen0).turn(),n:0,N:N,alarms:0,list:[],hist:[],tm:[],trace:[],t0:now(),over:false};
  setBar(null,false);setBtns({});
  readyGate(t('kpT')+' · '+t('kpLvl',lvl)+' · '+t('oppN',oppElo()),t('kpGate'+lvl,N,mmss(N*keepSec())),'',alarmStart);
}
/* level 2: the bad move is played, the opponent answers, THEN the alarm; he goes back to his move and finds another one */
function keepLate(A,it,c,rep){
  var aft=c.fen(),arr=[arrowFor(it.fen,it.san,'#5C5650'),rep?arrowFor(aft,rep,'#B4202F'):null].filter(Boolean);
  var show=function(){if(cur.alarm!==A||A.over)return;
    A.badLine={fen:it.fen,moves:it.line,arrows:arr,s:it.sa};A.here=(A.here||0)+1;
    A.alarmHtml='🚨 '+t('kpLate',sanH(it.san),rep?sanH(rep):'…')+' '+t('kpLateQ');
    $('prompt').innerHTML=alarmHead();$('fb').className='feedback bad';$('fb').innerHTML=A.alarmHtml;$('guide').hidden=true;
    alarmBar('<button class="btn" id="bAlWatch" type="button">▶ '+t('alWatch')+'</button><button class="btn primary" id="bKpBack" type="button">↩ '+t('kpBack')+'</button>');
    $('bAlWatch').onclick=alarmWatch;$('bKpBack').onclick=function(){keepBack(A,it)}};
  var mm=rep?new Chess(c.fen()).move(rep,{sloppy:true}):null;
  if(!mm){show();return}
  setTimeout(function(){if(cur.alarm!==A||A.over)return;animSq(mm.from,mm.to,0,function(){if(cur.alarm!==A||A.over)return;var m=c.move(rep,{sloppy:true});
    if(m){B.marks={};B.marks[m.from]='last';B.marks[m.to]='last';B.arrows=[];drawBoard();snd(sndFor(m))}show()})},250);
}
function keepBack(A,it){B.animTok=(B.animTok||0)+1;A.watching=false;$('trBody').classList.remove('alwatch');if(cur.alarm!==A||A.over)return;
  setBoard(it.fen,A.me==='b');B.onMove=onAlarmMove;B.arrows=[];drawBoard();A.fenCur=it.fen;
  $('choices').hidden=true;$('choices').className='choices';$('guide').hidden=true;$('prompt').innerHTML=alarmHead();
  $('fb').className='feedback';$('fb').textContent=t('kpTry');B.locked=false;A.tTurn=now();dclkTurn();dclkResume()}
/* Dec 3 ("I reach winning positions and can't finish them: stalemate at +18, lost on time at +30, the queen lost at +5"; "you're the
   coach, you decide"): GANA LA PARTIDA — a won position from his games (conv.js, +3…+9), played to MATE against the full-strength phone
   engine, with a real clock (winSec: 3:00 to start, + 2 s per move; −15 s after each win, +15 s after a failure, 1:30…4:00). The alarm
   is the keep rule at level 1 (a move that throws the win or gives material for nothing is taken back) and a stalemating move rings too.
   Won = mate before the flag. Draw, a 60-move cap, losing or flagging = not won; the summary says why and what to do next time. */
/* Dec 3 (deep review: his moves thought for more than 60 s blunder 13.7 % of the time, under 5 s 2.1 %; he runs out of clock in 39 % of his
   losses): every game exercise ends by counting the moves he thought for more than 30 s */
function longThinks(A){var L=(A.tm||[]).filter(function(x){return x>30});if(!(A.tm||[]).length)return '';var avg=A.tm.reduce(function(a,b){return a+b},0)/A.tm.length;
  return '<br><span class="'+(L.length?'bad':'')+'">'+(L.length?t('thinkLong',L.length,Math.round(Math.max.apply(null,L))):t('thinkOk'))+' '+t('thinkAvg',avg.toFixed(1).replace('.',LANG==='es'?',':'.'))+'</span>'}
/* Dec 7 ("I have the advantage, I don't see the mate and I lose it… I practise and I just fail in the app and then in the game, as if I learnt
   nothing"; "do what can help me — I can't be my own coach; the examples don't all have to be my games"): his synced results were Gana la
   partida 0/4 (all on time), Mantén la ventaja 0/5, Remata 19 % — failing every time teaches nothing (learning happens at ~70 % success),
   and in his games only 6 of 79 lost +3 positions had a mate: the advantage leaks through give-aways and the clock. So Gana la partida is a
   LADDER that starts where he wins: level 1 = +7 or more with 5:00, then smaller advantages and less clock. 2 wins in a row = up, 2 losses
   in a row = down. Positions: his own (WINPOOL, CONV) + new ones from 2400 games (ganar.js, WINLAD by band). */
/* Dec 14 ("start simpler: a mate close by, or a much bigger advantage, so I win much faster; then by levels the advantage gets smaller or
   the clock shorter — I still take too long and I don't want to spend so much time"): two easier levels in front and shorter clocks.
   1 = a mate in 2-3 is there (Lichess mate puzzles, the position after their move), 1:30 · 2 = +10 or more, 2:00 · 3 = +7 to +10, 2:30 ·
   4 = +4.5 to +7, 3:00 · 5 = +3 to +4.5, 3:00 · 6 = the same, 2:30 · 7 = +2 to +3, 2:30. Old levels moved up by 2 (his was 1 → stays 1). */
var WLV=[null,{mate:1,sec:90},{b:1,lo:1000,hi:99999,sec:120},{b:1,lo:700,hi:1000,sec:150},{b:2,lo:450,hi:700,sec:180},{b:3,lo:300,hi:450,sec:180},{b:3,lo:300,hi:450,sec:150},{b:5,lo:200,hi:300,sec:150}];
function winSt(){var st=S.drill.win||(S.drill.win={runs:0,wins:0,h:[]});if(!st.lvl)st.lvl=1;if(!st.v2){st.v2=1;st.lvl=st.lvl<=1?1:Math.min(7,st.lvl+2);st.wr=0;st.fr=0}return st}
function winLvl(){return Math.min(7,Math.max(3,winSt().lvl||3))}   /* Dec 24: levels 1-2 (a mate close by, +10) are gone from here: he is past them; mates are trained in Patrones and Ver el mate */
function winMates(){var o=[];['d_mate2','matek'].forEach(function(k){((window.WEAKDB||{})[k]||[]).forEach(function(r){if(r[3]>1500)return;try{var c=new Chess(r[1]),m=c.move(String(r[2]).split(' ')[0],{sloppy:true});if(m)o.push([c.fen(),10000,null,null,1,'lichess',null,null,r[1],0])}catch(e){}})});return o}
function winSec(){return WLV[winLvl()].sec}
function winPool(){var L=WLV[winLvl()],sn=seenView(),seen={},o=[];
  if(L.mate)return winMates().filter(function(r){return realChoice(r[0])}).map(function(r){var v=sn['wn:'+r[0]];return {r:r,k:(v?10+v/1e13:0)+Math.random()*3}}).sort(function(a,b){return a.k-b.k}).map(function(x){return x.r});
  var neu=((window.WINLAD||{})[L.b]||[]).map(function(w){return [w[0],w[1],null,null,1,'lichess',null,null,w[2],0]});
  (window.WINPOOL||[]).map(function(w){return [w[0],w[1],null,null,1,w[3],null,null,w[2],w[4]||0]}).concat(window.CONV||[],neu).forEach(function(r){if(seen[r[0]])return;seen[r[0]]=1;if(r[1]>=L.lo&&r[1]<L.hi&&realChoice(r[0]))o.push(r)});
  return o.map(function(r){var v=sn['wn:'+r[0]];return {r:r,k:(v?10+v/1e13:0)+(r[4]?0:1)+(r[2]===null&&r[3]===null?-1:0)-(r[9]?2:0)+Math.random()*3}}   /* Dec 7: his own endgames entered winning and not won come first */).sort(function(a,b){return a.k-b.k}).map(function(x){return x.r})}
/* Dec 29, v522 ("I spend too much time getting the advantage and then I have no time to consolidate it… what I need is to do what I do, but faster").
   Measured on 603 rapid games: he gets +5 in 56 % of them and wins 75 % of those (his opponents 85 %); 47 of the 62 he lost went on time. And the extra time
   does not buy the advantage: the fast half of his games and the slow half (clock at move 20) reach +5 equally often (58 % / 57 %), but the slow half is won
   39 % instead of 51 % and lost on time 27 % instead of 10 %. So one of the two daily games is «Termina la partida»: a position of his own games he had won
   and let go (OWNWIN, ventaja.js), one clock for everything, to mate. The clock turns red at 20 s on one move = play the best you have. The clock
   follows him: −10 s after a win, +30 s after a loss on time, so that he wins about 3 of 4 */
function ownSt(){return S.drill.own||(S.drill.own={sec:240,runs:0,wins:0,h:[]})}
function ownSec(){return Math.max(120,Math.min(330,ownSt().sec||240))}
function ownRow(fen){return (window.OWNWIN||[]).filter(function(r){return r[0]===fen})[0]||null}
function ownItem(){var L=(window.OWNWIN||[]).filter(function(r){return !seenAny('wn:'+r[0])}),r=L.filter(function(x){return x[8]==='t'})[0]||L[0];
  if(!r&&(window.OWNWIN||[]).length){var sn=seenView();r=window.OWNWIN.slice().sort(function(a,b){return (sn['wn:'+a[0]]||0)-(sn['wn:'+b[0]]||0)})[0]}   /* all of them played: the one played longest ago */
  return r?{t:'win',own:1,fen:r[0],prev:r[1]}:null}
function ownSum(A){var T=A.tm||[],L=T.filter(function(x){return x>=20}),sm=function(a){return a.reduce(function(q,x){return q+x},0)};if(!T.length)return '';
  return t('ownPace',(sm(T)/T.length).toFixed(1).replace('.',LANG==='es'?',':'.'))+' '+(L.length?t(L.length===1?'ownLong1':'ownLong',L.length,mmss(Math.round(sm(L)))):t('ownNoLong'))}
function loadWin(){
  var it=cur.it||{},r=it.fen?[it.fen,0,0,0,0,0,0,0,it.prev]:winPool()[0];if(!r){skip();return}var fen0=r[0],prev=r[8]||null;seenPuz('wn:'+fen0);
  if(running)stopFlag=true;TRK.stop=true;
  mdLoad();var ow=it.own?ownRow(fen0)||[]:null;cur.alarm={keep:1,win:true,own:ow,fen0:fen0,prev:prev,prevB:prev,me:new Chess(fen0).turn(),n:0,N:60,alarms:0,list:[],hist:[],tm:[],trace:[],t0:now(),over:false};
  setBar(null,false);setBtns({});
  if(ow){var od=ow[4]?new Date(ow[4]+'T12:00:00').toLocaleDateString(LANG,{day:'numeric',month:'short'}).replace('.',''):'';readyGate(t('ownT')+' · '+t('oppN',oppElo()),t('ownG_'+(ow[8]||'t'),od)+'|'+t('ownG2',mmss(ownSec()))+'|'+t('ownG3'),'',alarmStart);return}
  readyGate(t('winT')+' · '+t('winLv',winLvl())+' · '+t('oppN',oppElo()),t('winGate2',t('winB'+winLvl()),mmss(winSec())),'',alarmStart);
}
function winEnd(why){
  var A=cur.alarm;A.over=true;dclkStop();B.locked=true;B.onMove=null;$('choices').hidden=true;$('choices').className='choices';$('guide').hidden=true;TRK.stop=false;
  if(!A.n&&!A.alarms){$('prompt').innerHTML=alarmHead();$('fb').className='feedback';$('fb').textContent='';anOff();setBtns({next:true});return}
  var st=winSt(),won=why==='mate',used=Math.round((now()-A.t0)/1000);
  var lv0=winLvl(),mv='';
  var again=!!(cur.it&&cur.it.again);
  var hyM=A.own?hoyMoves(A.n,won):null,oc='';
  if(A.own){if(why!=='stop'&&!again){var os=ownSt(),o0=ownSec();os.runs++;if(won){os.wins++;os.sec=Math.max(120,o0-10)}else if(why==='time')os.sec=Math.min(330,o0+30);
      os.h=(os.h||[]).concat([[today(),won?1:0,A.n,A.alarms,why,o0]]).slice(-60);if(ownSec()!==o0)oc=t('ownNext',mmss(ownSec()))}
    if(why!=='stop'){dlog('own',A.fen0,won,used,why==='time'?1:0,A.hist.join(' '));if(won||A.n>=3){markW('w');markW('play')}}}
  else if(why!=='stop'&&!again){st.runs++;if(won){st.wins++;st.wr=(st.wr||0)+1;st.fr=0;if((st.wr>=2||used<=winSec()*.5)&&lv0<7){st.lvl=lv0+1;st.wr=0;mv='up'}}else{if(!(why==='time'&&A.dec))st.fr=(st.fr||0)+1;st.wr=0;if(st.fr>=2&&lv0>3){st.lvl=lv0-1;st.fr=0;mv='down'}}
    st.h=(st.h||[]).concat([[today(),won?1:0,A.n,A.alarms,why,lv0]]).slice(-60);if(won||A.n>=3){markW('w');markW('play')}}   /* Dec 15: a quick mate (level 1, mate in 2) counts too — it used to need 3 moves */
  if(why!=='stop'&&again&&cur.it.open&&(won||A.n>=3)){markW('w');markW('play')}   /* restarted with ↺ before the end: the level does not move, but the exercise counts as done today */
  addTot('win',won?1:0);save();
  var sum=A.own?ownSum(A)+(oc?'<br>'+oc:''):longThinks(A).replace(/^<br>/,'')+'<br>'+(again?'':mv==='up'?'▲ '+t('winUp',winLvl(),t('winB'+winLvl())):mv==='down'?'▼ '+t('winDown',winLvl(),t('winB'+winLvl())):t('winStay',winLvl(),(winSt().wr||0)));
  var rp=false;try{rp=B.chess.in_threefold_repetition()}catch(e){}var msg=won?'✅ '+t('winWon',A.n,A.alarms):why==='time'?'⏱ '+t('winTime'):why==='draw'?'½ '+t(rp?'winRep':B.chess.in_stalemate()?'winStaleE':'winDraw'):why==='done'?t('winCap'):why==='stop'?'':'✗ '+t('winLost');
  $('prompt').innerHTML=alarmHead();$('fb').className='feedback '+(won?'good':'bad');$('fb').innerHTML=msg;
  showWhy(['<p><b>'+t('winRulesT')+'</b></p><ul class="ideaB"><li>'+t('winR1')+'</li><li>'+t('winR2')+'</li><li>'+t('winR3')+'</li></ul>'+(A.list.length?'<p><b>'+t('alList')+'</b></p><ul class="ideaB">'+A.list.map(function(x){return '<li><b class="mono">'+esc(x.san)+'</b>'+(x.rep?' → <b class="mono">'+esc(x.rep)+'</b>':'')+'</li>'}).join('')+'</ul>':'')]);
  itemDone(won);anOff();setBtns({next:true});
  if(!mdShow(A,won||why==='stop'?null:gFail(A),alLines(A),sum))alarmReview(A,function(w){return {t:'win',fen:w.fen,prev:w.prev,again:1}},sum);
  if(!won&&why!=='stop')gameAgain(gItem(A));
  if(A.own&&why!=='stop'&&A.list.length)$('fb').insertAdjacentHTML('beforeend','<br><small class="almatend">'+ownSum(A)+'</small>');
  if(hyM!=null&&hyM<HOY_MV&&!won&&why!=='stop')$('fb').insertAdjacentHTML('beforeend','<br><small class="almatend hnot">'+t('hoyNot',hyM,HOY_MV)+'</small>');
}
function keepEnd(why){
  var A=cur.alarm;A.over=true;if(A.n>=3&&why!=='stop'){markW('w');markW('play')}dclkStop();B.locked=true;B.onMove=null;$('choices').hidden=true;$('choices').className='choices';$('guide').hidden=true;
  if(!A.n&&!A.alarms){$('prompt').innerHTML=alarmHead();$('fb').className='feedback';$('fb').textContent='';anOff();setBtns({next:true});return}   /* stopped before playing */
  $('fb').className='feedback';$('fb').textContent=t('thinking');
  var c=B.chess,fin=function(sEnd){if(cur.alarm!==A)return;
    var st=keepSt(),lvl=A.keep,rep=!!(cur.it&&cur.it.fen),s0=A.s0!=null?A.s0:(A.trace[0]!=null?A.trace[0]:sEnd);
    var kept=why==='mate'||(why!=='time'&&why!=='noeng'&&sEnd>=200&&A.n>=Math.min(6,A.N)&&(lvl===3||A.alarms<=1));   /* Dec 1: one alarm is allowed — kept means you still end winning, not that you played like the engine */
    var up=0,down=0;
    if(!rep){st.runs++;if(kept){st.kept++;st.streak=(st.streak||0)+1;st.fails=0}else{st.fails=(st.fails||0)+1;st.streak=0}
      if(kept&&!A.alarms)st.sec=Math.max(8,keepSec()-1);
      if(lvl===st.lvl){if(st.streak>=2&&st.lvl<3){st.lvl++;st.streak=0;up=1}else if(st.fails>=2&&st.lvl>1){st.lvl--;st.fails=0;down=1}}
      st.h=(st.h||[]).concat([[today(),lvl,kept?1:0,s0,sEnd,A.n]]).slice(-60)}
    addTot('keep',kept?1:0);dlog('keep',A.fen0,kept,Math.round((now()-A.t0)/1000),why==='time'?1:0,A.hist.join(' '));save();
    var msg=(why==='time'?'⏱ '+t('timeOut')+' ':'')+(why==='mate'?'♚ '+t('alMate')+' ':'')+
      (kept?'✅ <b>'+t('kpKept')+'</b>':sEnd>=200&&lvl<3&&A.alarms?'<b>'+t('kpKeptA',A.alarms)+'</b>':'✗ <b>'+t('kpLost')+'</b>')+' <span class="gsm">'+evalTxt(s0)+' → '+evalTxt(sEnd)+'</span>';
    var sum=longThinks(A).replace(/^<br>/,'');if(!rep)sum+='<br><span>'+(up?t('kpUp',st.lvl,t('kpLv'+st.lvl)):down?t('kpDown',st.lvl,t('kpLv'+st.lvl)):kept&&st.lvl<3?t('kpStreak',st.streak):'')+'</span>';
    $('prompt').innerHTML=alarmHead();$('fb').className='feedback '+(kept?'good':'bad');$('fb').innerHTML=msg;
    /* where it went (level 3 only: nothing rang during the game) */
    itemDone(kept);anOff();
    setBtns({next:true});
    if(!mdShow(A,kept||why==='stop'?null:gFail(A),alLines(A),sum))alarmReview(A,function(w){return {t:'keep',fen:w.fen,prev:w.prev,lvl:lvl,n:Math.max(6,A.N-w.k+1)}},sum);
    if(!kept&&why!=='stop')gameAgain(gItem(A));
  };
  if(why==='mate'){fin(10000);return}if(why==='lost'){fin(-10000);return}if(why==='time'||why==='noeng'||why==='draw'){fin(why==='draw'?0:(A.s!=null?A.s:0));return}
  analyse(c.fen(),ALPRE).then(function(r){fin(r?(c.turn()===A.me?r.s:-r.s):(A.s||0))});
}
/* warm-up before playing (Nov 28): 10 safety checks at his current speed, then the one question to take into the game */
function startWarm(){startSession([{t:'drill',f:'safe',n:10}],'warm');X.back='home'}
/* "¿Está segura?" (Nov 28: "I keep giving pieces away for free... imagine I'm the least talented person; when I try to check, I spend a lot of
   time"). Of 268 big blunders in his last 156 games, 82% were made with more than 2 minutes on the clock: attention, not time. So: the one
   habit — the square my piece goes to: who attacks it, who guards it; and what did their last move attack — drilled like typing: a fixed
   check, many reps, slow and right first, then a clock that shrinks as he gets it right. Positions from HIS games (seguras.js, tools/safe.py):
   a blue arrow shows a move; he taps "Segura" or the piece he would lose. Correct answers flow on by themselves (reps, not reading). */
/* Nov 29 ("I need some seconds to find the square and the piece you name — it trains notation, but I lose time"): +5…10 s per level */
var SAFE_SEC=[0,30,24,18,14,11,9];
/* Nov 28 ("build the app on my most recurrent mistakes and a way to stop each one, automatic"): the safety drill can focus on ONE of his
   repeated mistakes (it.k), each with its own question and its own speed ladder (S.drill['safe_'+k]):
   i = he misses what THEIR move attacked · d = he moves the piece that was guarding (or blocking for) another one
   m = he puts the piece on a square where it is taken · f = after his move, their reply threatens and he can't stop it.
   Counts from his own games: window.MYERR (tools/myerr.py). */
var MK=['i','d','m','p'],MKI={i:'·',d:'·',m:'·',f:'·',w:'·',g:'·',p:'·'};   /* Nov 29: no emojis (minimal); a neutral marker keeps the rule lines aligned */
function safeSt(k){var id=k?'safe_'+k:'safe',s=S.drill[id]||(S.drill[id]={best:0,bestT:0,runs:0});if(!s.lvl)s.lvl=1;return s}
/* w = a won position thrown away in one move (his #1: 193 times in 406 games) — trained by Remata (conv), not by the safety drill */
/* Nov 29 ("why is the repeated-mistakes bar almost complete? I have a lot to learn"): it showed Remata positions DONE (60 of a goal
   of 60). Each mistake's bar now = how well: its speed-ladder level (1..6 → 0..100 %), and for 'w' the share right in his last 20
   Remata positions (dlog); the home bar = the average of all of them. */
function mkMastery(k){
  if(k==='w'){var ks=keepSt(),H=(ks.h||[]).slice(-5);return Math.min(1,((ks.lvl-1)+(H.length?H.filter(function(x){return x[2]}).length/H.length:0))/3)}
  var st=k==='g'?freeSt():safeSt(k);return (st.lvl-1)/(SAFE_SEC.length-2)}
function mkOrder(){var me=window.MYERR,ks=MK.filter(function(k){return (window.SAFE||[]).some(function(r){return r[3]===k})}).concat(window.CONV?['w']:[]).concat(window.FREE?['g']:[]);
  return ks.sort(function(a,b){return ((me&&me.n[b])||0)-((me&&me.n[a])||0)})}
function loadSafe(){
  /* Dec 1 (his screenshot: "Tras Re8, el rival amenaza con Nd7 y luego Qxd2: pierdes tu caballo" — "the move puts nothing in danger unless,
     one or two moves later, a totally different move is played; the exercise is wrong"): the 'f' kind (the loss comes only after THEIR
     threat and HIS answer) is not a "is this move safe?" question. It left the drill and the repeated-mistakes list; that skill is trained
     where the threat is really played and he answers it: the alarm game and Mantén la ventaja. */
  var N=(cur.it&&cur.it.n)||12,K=(cur.it&&cur.it.k)||'',rows=window.SAFE||[],key=function(r){return 'sf:'+r[0]+r[2]};if(K==='f')K='';var st=safeSt(K);
  var by={s:[],m:[],i:[],d:[],f:[],p:[]};freshFirst(rows,key).forEach(function(r){if(by[r[3]]&&realChoice(r[0]))by[r[3]].push(r)});
  /* Nov 28: the mix follows HIS real blunders (156 games): a knight or the queen takes the piece in ~half of them (21 of 45 free pieces;
     bishops/rooks 17, pawns/king 7). The bank alone has only 34 % knight/queen captures, so half of the lost pieces are taken by those two. */
  var nq=function(r){return /^[NQ]/.test(r[5])?0:1},pick=function(arr,n){arr.sort(function(a,b){var sa=seenAny(key(a))?1:0,sb=seenAny(key(b))?1:0;return (sa-sb)||(b[7]-a[7])});
    var A=arr.filter(function(r){return !nq(r)}),Bq=arr.filter(nq),k=Math.round(n/2),o=A.slice(0,k);return o.concat(Bq.slice(0,n-o.length))};
  var list;
  if(K){   /* one mistake: 60 % positions where that mistake loses a piece, the rest safe moves that LOOK like it (r[9] = the kind they imitate) */
    list=pick(by[K],Math.round(N*.6));var dec=by.s.filter(function(r){return r[9]===K});list=list.concat(dec.slice(0,N-list.length));
    list=list.concat(by.s.filter(function(r){return r[9]!==K}).slice(0,N-list.length))}
  else{/* Dec 10 ("before moving I don't see that two of my pieces end up where a pawn can attack both"): 20 % pawn forks (kind p, tenedores.js) */
    var nm=Math.round(N*.2),ni=Math.round(N*.15),nd=Math.round(N*.1),np=Math.round(N*.3),nf=0;   /* Dec 21 ("I failed a lot with forks"; his last 4 days: pawn forks 7 of 12 right, the weakest kind): 30 % pawn forks, 20 % moved piece, 15 % what their move attacks, 10 % the piece it guarded, 25 % safe */
    list=pick(by.m,nm).concat(pick(by.i,ni),pick(by.d,nd),pick(by.p,np),pick(by.f,nf));list=list.concat(by.s.slice(0,N-list.length))}
  list.sort(function(){return Math.random()-.5});
  cur.safe={list:list,n:0,ok:0,total:list.length,t0:now(),sec:SAFE_SEC[st.lvl],lvl:st.lvl,times:[],k:K};setBar(null,false);setBtns({});
  readyGate((K?t('mk_'+K):t('sfT'))+' · '+t('sfLvl',st.lvl),(K?t('mr_'+K)+'|'+t('sfGateK'):t('sfGate')),String(cur.safe.sec),safeNext);
}
function safeHead(d){var F=cur.safe;return '<div class="op"><span class="counter">'+Math.min(F.n+1-(d||0),F.total)+'/'+F.total+' · ✓ '+F.ok+'</span></div>'}
function safeNext(){
  var F=cur.safe;$('prompt').style.minHeight='';if(F.n>=F.total){safeEnd();return}
  var r=F.list[F.n],fen=r[0],me=new Chess(fen).turn();seenPuz('sf:'+fen+r[2]);
  anOff();cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('why').hidden=true;
  /* Nov 28 ("in a real game I don't have arrows"): the move is only written, like the move in his head; arrows come with the answer */
  dclkReady(F.sec);var ar=arrowFor(fen,r[2],'#2B6CA3'),myPos0=F.n;$('prompt').innerHTML=safeHead()+'<div class="bigq">&nbsp;</div>';$('choices').hidden=true;
  oppMoveIn(r[1],lastSanTo(r[1],fen),fen,me==='b',function(){if(!cur||cur.safe!==F||F.n!==myPos0)return;B.arrows=[];

  var help=((safeSt(F.k).runs||0)<3||safeSt(F.k).lvl<=2)?'<p class="sfhelp">'+(F.k?MKI[F.k]+' '+t('mr_'+F.k):t('sfHelp'))+'</p>':'';
  /* Nov 28 ("I don't think I have exercises where the last move is done by the enemy"): every position is right after THEIR move —
     now it is said in words first, the way step ① of the check starts */
  var ls=lastSanTo(r[1],fen);
  $('prompt').innerHTML=safeHead()+'<div class="bigq">'+(ls?'<span class="sfopp">'+t('sfOpp','<b class="mono">'+esc(noMate(ls))+'</b>')+'</span> ':'')+t('sfQ','<b class="mono">'+esc(noMate(r[2]))+'</b>')+'</div>'+help;
  slotMin();
  /* Dec 8 ("I spend the time finding which piece and which square the notation means, not doing the exercise; in a game I know my piece
     and the square"): the piece and its square glow softly for ~1 s when the question appears — like the move in his head. No arrow. */
  if(ar)hintFlash([ar.from,ar.to],1100);
  /* Nov 29 (his screenshot: "I can move the piece, so how can I see it is safe? I don't understand the exercise"): tapping a piece used to
     BE the answer, so trying to move his knight answered "I lose the knight". Now two clear steps: ✓ Segura | ✗ Pierdo una pieza → tap it.
     The board never moves pieces here. */
  var ch=$('choices');ch.hidden=false;
  var t1=now(),myPos=F.n;
  var answer=function(sq,rv){if(!rv){if(cur.answered||F.n!==myPos)return;cur.answered=true;dclkPause();B.locked=true;B.onTap=null;F.n++}
    /* Dec 29 (his screenshot: 16.Kc3?, he tapped the d4 knight, which the e5 pawn simply takes, and the app said it was wrong: the row only knew the two
       pieces the pawn forks afterwards): EVERY piece that really falls counts. r[11] = {square: line} (tools/safe_also.py, Stockfish); sqA = where the
       piece he tapped stands after the move (the moved piece, the rook when castling); the review then follows the piece HE saw */
    var dt=(now()-t1)/1000,fr=ar?ar.from:null,pq=String(r[4]).split(','),sqA=sq===fr?ar.to:/^O-O-O/.test(r[2])&&sq==='a'+(fr||'')[1]?'d'+fr[1]:/^O-O(?!-)/.test(r[2])&&sq==='h'+(fr||'')[1]?'f'+fr[1]:sq,
      hit=pq.indexOf(sq)>=0||pq.indexOf(sqA)>=0,al=r[3]!=='s'&&!hit&&r[11]&&r[11][sqA]||null,ok=r[3]==='s'?sq==='safe':hit||!!al,re=false;if(!rv){if(ok){F.ok++;F.times.push(dt)}(F.res=F.res||[]).push(ok);
    dlog('safe:'+r[3]+(F.k?':'+F.k:''),fen,ok,Math.round(dt),sq==='—',r[2]+'>'+sq);re=reBack();
      /* v531: a miss says only what is wrong with the answer; he looks again, or asks for it */
      if(!ok){var hmv='<b class="mono">'+esc(r[2])+'</b>';holdTap({fen:fen,sq:sq.length===2?sq:null,tm:sq==='—',head:r[3]==='s'?t('hdSfNo'):sq==='safe'?t('hdSfYes',hmv):t('hdSfOther',hmv),again:function(){reGo(F,safeNext)},reveal:function(){answer(sq,true)}});return}}   /* Nov 29: every position saved, so his answers can be analysed */
    if(re&&HOLD.k===posKey(fen))re=false;var c=new Chess(fen),m=c.move(r[2],{sloppy:true}),mv='<b class="mono">'+esc(r[2])+'</b>',h,arr=ar?[ar]:[],moves=[r[2]];
    var tak=function(f,san,p,q){var d=new Chess(f),m=d.move(san,{sloppy:true}),g=m&&d.moves({verbose:true}).some(function(x){return x.to===q&&x.captured});return t('sfTakes',mv,'<b class="mono">'+esc(noMate(san))+'</b>',p?pcName(p.type):'',q)+(g?' '+t('sfLess'):'')};
    if(al&&!(r[3]==='p'&&al.split(' ')[0]===r[5])){var af=c.fen(),a9=al.split(' '),aA=arrowFor(af,a9[0],'#B4202F');if(aA)arr.push(aA);moves=moves.concat(a9);B.marks={};B.marks[sqA]='bad';var o4=pq.length===1?c.get(pq[0]):null;
      h='✓ '+tak(af,a9[0],c.get(sqA),sqA)+(o4?' '+t('sfToo',pcName(o4.type),pq[0]):'')+(r[7]?' '+t('sfReal'):'')}
    else if(r[3]==='p'){   /* Dec 10: a pawn attacks two of his pieces at once (r[4] = both squares, r[5] = the pawn move, r[9] = the engine line) */
      var tk=String(r[9]||'').split(/\s+/).filter(Boolean),a1=arrowFor(c.fen(),r[5],'#B4202F');if(a1)arr.push(a1);moves=moves.concat(tk.length?tk.slice(0,7):[r[5]]);
      B.marks={};pq.forEach(function(q){B.marks[q]='bad'});var pn=pq.map(function(q){var pc=c.get(q);return pc?pcName(pc.type):''});
      var pt=(/x([a-h][1-8])/.exec(r[5])||[])[1],pt0=pt?c.get(pt):null;if(pt0&&pt0.type!=='p')B.marks[pt]='bad';   /* the pawn takes a piece on its way: that is the first thing to see */
      h=(ok?'✓ ':'✗ ')+(pt0&&pt0.type!=='p'?t('sfLostPx',mv,'<b class="mono">'+esc(noMate(r[5]))+'</b>',pn[0],pn[1],pcName(pt0.type)):t('sfLostP',mv,'<b class="mono">'+esc(noMate(r[5]))+'</b>',pn[0],pn[1]))+(r[7]?' '+t('sfReal'):'')}
    else if(r[3]==='f'){   /* their reply threatens; after his answer they take: walk the line */
      var tk=String(r[9]||'').replace(/\d+\.(\.\.)?/g,' ').trim().split(/\s+/),c2=new Chess(c.fen()),a1=arrowFor(c2.fen(),tk[0],'#B4202F');if(a1)arr.push(a1);
      c2.move(tk[0],{sloppy:true});c2.move(tk[1],{sloppy:true});var lpf=c2.get(r[4]);moves=moves.concat(tk.slice(0,3));B.marks={};B.marks[r[4]]='bad';
      h=(ok?'✓ ':'✗ ')+t('sfLostF',mv,'<b class="mono">'+esc(tk[0]||'')+'</b>','<b class="mono">'+esc(tk[2]||'')+'</b>',lpf?pcName(lpf.type):'')+(r[7]?' '+t('sfReal'):'')}
    else if(r[3]!=='s'){var lp=c.get(r[4]),cap=c.move(r[5],{sloppy:true});c.undo();
      var capA=arrowFor(c.fen(),r[5],'#B4202F');if(capA)arr.push(capA);moves.push(r[5]);B.marks={};B.marks[r[4]]='bad';
      var what=lp?pcName(lp.type):'';
      var back=(function(){var d=new Chess(c.fen());return d.move(r[5],{sloppy:true})&&d.moves({verbose:true}).some(function(x){return x.to===r[4]&&x.captured})})();   /* he can take back: neither 'free' nor 'unguarded' (278 rows said so) */
      h=back&&(r[3]==='i'||r[3]==='m'&&!(m&&m.captured))?tak(c.fen(),r[5],lp,r[4]):r[3]==='m'?(m&&m.captured?t('sfLostM2',mv,pcName(m.captured),what,'<b class="mono">'+esc(r[5])+'</b>'):t('sfLostM',mv,what,'<b class="mono">'+esc(r[5])+'</b>')):r[3]==='d'?t('sfLostD',mv,what,r[4],'<b class="mono">'+esc(r[5])+'</b>'):t('sfLostI',mv,what,r[4],'<b class="mono">'+esc(r[5])+'</b>');
      h=(ok?'✓ ':'✗ ')+h+(r[7]?' '+t('sfReal'):'')}
    else{h=ok?'✓ '+t('sfOkS',mv):'✗ '+t('sfWasS',mv);if(sq&&sq!=='safe'&&sq!=='—'){B.marks={};B.marks[sq]='ok'}}
    /* Nov 30 ("when I do it okay I see it for a few seconds; I want to stay there until I touch a button, maybe I want to see the board"):
       a right answer no longer moves on by itself — right and wrong get the same fixed review (green / red), "Ver qué pasa" and Siguiente */
    /* Dec 24: verdict above, the why under the board, and the punishment plays by itself when he missed it */
    var wh=r[3]==='s'?safeWhy(fen,r[2]).trim():h.replace(/^(⏱ )?[✓✗] /,''),vd=(sq==='—'?'⏱ ':'')+(ok?'✓ ':'✗ ')+(r[3]==='s'?t(ok?'sfOkS':'sfWasS',mv):t(ok?'sfNSok':'sfNS',mv));
    cur.revs=cur.revs||[];if(!re)cur.revs.push({fen:fen,moves:moves,ok:ok,html:vd+'<span class="sfwhy">'+wh+'</span>',arrows:arr.slice(),why:'',flip:B.flip});cur.revNext=safeNext;
    var mk0={};if(r[3]!=='s')Object.keys(B.marks).forEach(function(q){if(B.marks[q]==='bad')mk0[q]='bad'});
    $('trBody').classList.add('answered');$('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=vd;
    ch.hidden=false;ch.classList.remove('grid');ch.innerHTML=reBtn(ok)+'<button class="btn primary" id="sfNext" type="button">'+t('flashNextR')+'</button>';reWire(F,safeNext);
    tapLock($('sfNext'));$('sfNext').onclick=function(){B.marks={};B.arrows=[];$('guide').hidden=true;safeNext()};
    explain({fen:fen,me:me,flip:me==='b',auto:ok||r[3]==='s'?0:2,lines:[{moves:moves,why:wh,arrows:arr,marks:mk0,stop:1}]});
  };
  /* Dec 16 ("that's a double click; I have less time"): ONE tap answers — ✓ Segura, or tap the piece you lose right away (no
     'Pierdo una pieza' step first). The board still never moves pieces, so a tap can only mean "this one falls". */
  var ask=function(){if(cur.answered)return;ch.classList.remove('grid');
      ch.innerHTML='<p class="sfwhich">'+t('sfTap1')+'</p><button class="btn primary sf1" id="sfSafe" type="button">✓ '+t('sfSafe')+'</button>';
      $('sfSafe').onclick=function(){answer('safe')};
      /* Dec 1 ("I don't know if I have to touch the piece on the board now or the square where it ends"): the board does not move, so you
         tap the piece WHERE IT IS NOW; for the piece you are moving, its destination square counts too (it used to ignore that empty square) */
      B.locked=false;B.onTap=function(sq){var p=B.chess.get(sq);if(p&&p.color===me)answer(sq);else if(ar&&sq===ar.to)answer(ar.from)}};
  ask();
  dclkStart(F.sec,function(){if(!cur||cur.safe!==F||F.n!==myPos||cur.answered)return;answer('—')});

  });
}

/* play a line on the board: each move slides in with sound, one short sentence + the material count in #fb; stops once a loss is done
   and the trades are over; done(resultText) at the end. Used by the safety drill review and the alarm game. */
/* Nov 29 (his screenshot: "it says I win a pawn, but I'm about to be checkmated"): a line's result also looks for a mate threat and,
   when the problem is not material, uses the engine evaluation instead of the material count */
function mateIn1For(fen,side){try{var c=new Chess(flipTurn(fen,side)),ms=c.moves();for(var i=0;i<ms.length;i++){c.move(ms[i]);var m=c.in_checkmate();c.undo();if(m)return ms[i]}}catch(e){}return null}
function lsAdd(html){var x=$('lsTxt');if(x){x.hidden=false;x.insertAdjacentHTML('beforeend','<div class="lsadd">'+html+'</div>');try{fitGuide()}catch(e){}}}
var LSI={i:0,own:0};
/* v536, same message: in the good line his queen hangs for a moment (15…Nxe5 16.Nxe6+ Kg8) and nothing said why it is not lost. When the rival could take a piece (≥ 3,
   winning ≥ 2 at first sight) and the line plays something else, the coach says what answers that capture (the phone's look; only if he really gets it back) */
function bigTake(c,nx){var o=null;c.moves({verbose:true}).forEach(function(m){if(!m.captured||VAL[m.captured]<3||(nx&&sdSan(m.san)===sdSan(nx))||seeJ(c,m.to)<2)return;if(!o||VAL[m.captured]-VAL[m.piece]/10>VAL[o.captured]-VAL[o.piece]/10)o=m});return o}
function takeTx(f,cap,me,stale){var c=new Chess(f),b0=bal(c,me);if(!c.move(cap.san,{sloppy:true}))return Promise.resolve('');var f2=c.fen();
  return lv(f2,stale).then(function(r){if(!r||!r.pv||!r.pv[0])return '';var y=new Chess(f2),z=y.move(r.pv[0],{sloppy:true}),back=settleBal(f2,padPv(f2,r.pv),me)-b0;if(!z)return '';
    var S1=function(x){return '<b class="mono">'+(me==='w'&&x===cap.san||me==='b'&&x!==cap.san?'…':'')+esc(x)+'</b>'};if(y.in_checkmate())return t('tkMate',S1(cap.san),S1(z.san));if(r.s<9000&&back<-1)return '';
    return z.captured&&VAL[z.captured]>=3?t('tkCap',S1(cap.san),S1(z.san),gPc(z.captured,false)):t('tkBack',S1(cap.san),S1(z.san))}).catch(function(){return ''})}
function lineShow(fen,moves,me,flip,done,all,ev,o){
  /* Nov 29 ("I prefer to go move by move"): ▶ plays the next move (slide + sound), ◀ takes it back (slides too); the result comes with the
     last move. Dec 24: same bubble, icons, rings and wording as every other explanation (guideStep / coachHTML). o = {first: the why (stays
     while the first moves play), arrows, marks, rings, auto: plies that play by themselves, habit, chips, wire(root)} */
  o=o||{};moves=o.full?moves.slice():o.first?trimLine(fen,moves,me,2):padPv(fen,moves);   /* o.full + o.notes[ply] + o.end: a whole line with its own sentence per move (Dec 26, mdFor) */
  setBoard(fen,flip);B.locked=true;var c=B.chess,b0=bal(c,me),i=0,tok=(B.animTok=(B.animTok||0)+1),texts=[],prevTos=[null],busy=false,isBad=o.tone?o.tone==='bad':lineBad(fen,moves,me,ev),na=Math.min(o.hold?Math.min(o.auto||0,o.hold):isBad&&o.auto?Math.max(o.auto,4):o.auto||0,moves.length),au=na,fired=false,
    /* Dec 26 (his screenshot: "I already did the good move… it says I did, but it goes back to the initial position and keeps showing the arrows"):
       o.at = the first move is the one HE just played right: it stays on the board (his colours, a ✓, no arrows); ◀ shows the position before it */
    own=o.st?Math.min(o.st,moves.length):o.at&&moves.length?1:0;   /* o.st = the first moves were really played (his last game): the line opens there, ◀ goes back through them */
  /* Dec 28 ("I press the next arrow and it leaves the line and goes to another one… the arrows should be the next move, the engine's best for
     each side"): ◀ ▶ never change line. Where the line ends, ▶ goes on with the phone's best move. o.steps = {ply: {tx, arrows, rings}} (a
     written sentence and its marks at that ply), o.pages = the reason at ply 0 in short pages («Más») */
  var lossL=false;try{var cL=new Chess(fen);moves.forEach(function(x){cL.move(x,{sloppy:true})});lossL=bal(cL,me)-b0<=-1}catch(e){}
  var man=0,e0=null,pg=0,more=function(){if(busy||EXP||B.animTok!==tok||c.game_over())return;na=0;if(i<moves.length){all=true;next();return}busy=true;var bt=$('lsNext'),i0=i;if(bt){bt.disabled=true;bt.textContent='…'}
    lv(c.fen(),function(){return B.animTok!==tok}).then(function(x){busy=false;if(B.animTok!==tok||i!==i0)return;if(EXP||!x||!x.pv||!x.pv[0]){nav(text());return}moves.push(x.pv[0]);next()})};
  var pgs=function(){return (o.steps&&o.steps[i]&&o.steps[i].pages)||(!i&&o.pages)||[]};if(o.steps)na=au=Math.min(o.auto||0,moves.length);
  var nav=function(msg){LSI={i:i,own:own};var g=$('guide'),end=atEnd();g.innerHTML='<div class="gnav"><button class="btn" id="lsPrev" type="button"'+(i?'':' disabled')+'>◀</button><button class="btn primary" id="lsNext" type="button"'+(end&&c.game_over()?' disabled':'')+'>▶</button>'+(o.chips||'')+'</div>'+(msg?'<div class="lsbody" id="lsTxt">'+msg+'</div>':'<div class="lsbody" id="lsTxt" hidden></div>');
    g.hidden=false;if(end&&i&&e0==null)e0=i;$('lsPrev').onclick=function(){man=1;prev()};$('lsNext').onclick=function(){na=0;man=1;if(atEnd())more();else next()};if($('lsMore'))$('lsMore').onclick=function(){pg=(pg+1)%pgs().length;nav(text())};if(o.wire)o.wire(g);if(i&&(end||e0!=null&&i>=e0)){fired=true;if(done)done(result())}try{fitGuide()}catch(e){}};
  var atEnd=function(){if(i>=moves.length||c.game_over())return true;if(all||i<2||bal(c,me)-b0>-1)return false;var m=new Chess(c.fen()).move(moves[i],{sloppy:true});return !m||!m.captured};
  var result=function(){var r=bal(c,me)-b0,opp=me==='w'?'b':'w';
    if(c.in_checkmate())return c.turn()===me?t('stMated'):t('stMate');
    var mt=mateIn1For(c.fen(),opp),thr=mt?' '+t('stMateThreat','<span class="mono">'+esc(mt)+'</span>'):'';
    if(ev&&ev.before!=null&&ev.after!=null&&r<=-1&&r>-2&&ev.before-ev.after>=300)return t('gResLose',lossTx(fen,c.fen(),me,r))+' '+t('stLoseEv',evalTxt(ev.after))+thr;   /* Jan 1: it said 'you don't lose material yet' with a bishop gone for two pawns */
    if(ev&&ev.before!=null&&ev.after!=null&&ev.before-ev.after>=150&&r>-1)return (ev.after<=-250?t('stLostPos',evalTxt(ev.after)):t(ev.before<50?'stWorse':'stAdvGone',evalTxt(ev.before),evalTxt(ev.after)))+thr;
    return (r<=-1?t('gResLose',lossTx(fen,c.fen(),me,r)):r>=1?(o.tone==='bad'&&cur&&cur.held?'':t('gResWin',matTxt(r))):o.first?'':t('stEven'))+thr};   /* a line that goes wrong never ends with 'you win': it stopped in the middle of something */
  var text=function(){var end=i>own&&(e0==null?atEnd():i===e0),res=end&&!o.nores?(o.end||result()):'',hb=end?o.habit||'':'';
    var ps=pgs();if(ps.length>1)return whyHTML(ps[pg]+' <button class="linkbtn lsmore" id="lsMore" type="button">'+t(pg<ps.length-1?'lsMoreB':'lsMoreF')+'</button>','','');
    if(o.steps&&o.steps[i]&&(i||o.steps[i].tx))return whyHTML(o.steps[i].tx,res,hb);
    var x=texts[i-1];if(o.first&&i<=Math.max(au,own)&&!o.notes&&!o.steps&&(!man||i<=Math.max(2,own)||!x||!x.st.txt)||o.first&&!i)return whyHTML(o.first,res,hb);   /* Jan 1: stepping by hand, each move after their answer says what it does */
    return x?coachHTML(x.st,x.tag,x.md,res,hb):''};
  var paint=function(){var x=i?texts[i-1]:null;B.marks={};B.arrows=[];B.rings={};B.badges={};B.q=null;
    if(x){B.marks[x.m.from]='last';B.marks[x.m.to]='last';if(o.at&&own&&i===1)B.q={sq:x.m.to,c:'good'};else{B.rings=x.st.rings;B.badges=x.st.badges}}
    else{Object.keys(o.marks||{}).forEach(function(q){B.marks[q]=o.marks[q]});B.arrows=(o.arrows||[]).slice();B.rings=o.rings||{}}tone(i>own?isBad||'line':false);var sp=o.steps&&o.steps[i];if(sp&&i){B.arrows=(sp.arrows||[]).slice();B.rings=sp.rings||{};B.badges={}}
    /* the best move of whoever is to move here (Dec 25): the line's next move, or the phone's look where the line ends */
    var fn=c.fen(),i1=i,know=!o.eng&&i<moves.length?moves[i]:null,still=function(){return B.animTok===tok&&i===i1&&!busy&&!EXP};if(i>own&&i>=na&&!c.game_over()&&!(sp&&sp.arrows&&sp.arrows.length)){if(know)B.arrows=bestArr(fn,know);else lv(fn,function(){return !still()}).then(function(r){if(!r||!still()||!r.pv||!r.pv[0])return;B.arrows=bestArr(fn,r.pv[0]);drawBoard()})}
    drawBoard();nav(text());
    if(!isBad&&o.tone==='ok'&&i&&i>=na&&i<moves.length&&c.turn()!==me&&!(sp&&sp.tx)){var bt0=bigTake(c,moves[i]);if(bt0)takeTx(fn,bt0,me,function(){return !still()}).then(function(x){var el=$('lsTxt');if(!x||!still()||!el)return;el.hidden=false;el.insertAdjacentHTML('beforeend','<p class="lstk">'+x+'</p>');try{fitGuide()}catch(e){}})}};
  var push=function(){var before=new Chess(c.fen()),pf=c.fen().split(' '),m=c.move(moves[i],{sloppy:true}),st;if(!m)return null;
    try{st=guideStep(before,m,c,me,prevTos[i])}catch(e){st={ic:'·',txt:'',badges:{},rings:{},who:m.color===me?'me':'op'}}
    if(lossL&&i>0&&!(o.notes&&o.notes[i])){var dt=dropTx(before,m,moves[i+1],me);if(dt)st=Object.assign({},st,{txt:dt,ic:''})}
    if(o.notes&&o.notes[i])st=Object.assign({},st,{txt:o.notes[i]});
    pg=0;prevTos[i+1]=m.captured?m.to:null;texts[i]={st:st,m:m,md:bal(c,me)-b0,tag:(e0!=null&&i>=e0?t('lsEng')+' · ':'')+pf[5]+(pf[1]==='w'?'. ':'… ')+m.san};i++;return m};
  var next=function(){if(EXP){na=0;return}if(B.animTok!==tok||busy||atEnd())return;var mv=new Chess(c.fen()).move(moves[i],{sloppy:true});if(!mv)return;
    busy=true;B.arrows=[];B.rings={};B.badges={};B.marks={};B.q=null;tone(i<own?false:isBad||'line');drawBoard();
    animSq(mv.from,mv.to,0,function(){busy=false;if(EXP){na=0;return}if(B.animTok!==tok)return;var m=push();paint();snd(sndFor(m));
      if(i<na)later(next,isBad&&!o.steps?380:650)})};
  var prev=function(){if(B.animTok!==tok||busy||!i)return;na=0;busy=true;var m=texts[i-1].m;B.rings={};B.badges={};B.marks={};B.arrows=[];B.q=null;if(i===1)tone(false);drawBoard();
    animSq(m.to,m.from,220,function(){busy=false;if(B.animTok!==tok)return;c.undo();i--;pg=0;paint()})};
  for(var z0=0,n0=own;z0<n0;z0++)if(!push()){own=z0;break}
  paint();if(na>i)later(function(){if(na>i)next()},isBad?650:900);
}
/* Dec 24: the explanation of one position with one or more lines to compare. x = {me, flip, i, auto, lines:[{lab, c:'ok'|'bad', fen, moves, why, ev,
   arrows, marks, rings, habit, stop, auto}], extra:[{lab, fn}]}; a chip switches line (it plays its first two moves by itself) */
/* v535 (his screenshot of "Nxc3 se puede jugar. Rc8, todavía no" with three coloured moves: "everything is together, those green, red… there's a lot, and being
   honest, I'm not reading that"). The answer screen, in every exercise: the TITLE speaks only of his move; each chip says what it is (Tú · Mejor · También ·
   Partida · Rc8 ya) and only the one on the board has colour; under the board ONE sentence, without evaluations */
function chRole(lab,c,fen,all){var S1=cl0(String(lab||'').replace(/^…/,''));if(!/^(O-O(-O)?|[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)$/.test(S1))return esc(lab);
  var h=HOLD.mv&&HOLD.mv.k===posKey(fen)?cl0(HOLD.mv.san):null,L=esc(lab);if(h===S1)return t('chYou',L);if(c!=='ok')return cur&&cur.gmv&&cl0(cur.gmv)===S1?t('chGame',L):L;
  var hOk=h&&(all||[]).some(function(l){return l.c==='ok'&&cl0(l.lab)===h});return t(hOk&&!(cur&&cur.soft===h)?'chAlso':'chBest',L)}
function explain(x){var show=function(j,au){var L=x.lines[j],many=x.lines.length>1||(x.extra||[]).length;
    var chips=many?'<span class="gchips">'+x.lines.map(function(l,k){return '<button class="gchip '+(l.c||'')+(k===j?' on':'')+'" type="button" data-xl="'+k+'">'+(l.role||chRole(l.lab,l.c,x.fen||l.fen,x.lines))+'</button>'}).join('')+(x.extra||[]).map(function(e,k){return '<button class="gchip" type="button" data-xe="'+k+'">'+e.lab+'</button>'}).join('')+'</span>':'';
    lineShow(L.fen||x.fen,L.moves||[],x.me,x.flip,null,!L.stop,L.ev,{first:L.why||'',arrows:L.arrows,marks:L.marks,rings:L.rings,auto:au,tone:L.c==='bad'?'bad':L.c==='ok'||L.c==='mid'?'ok':'',habit:L.habit,notes:L.notes,full:L.full,end:L.end,at:L.at,st:L.st,steps:L.steps,pages:L.pages,nores:L.nores,hold:L.hold,chips:chips,wire:function(g){
      g.querySelectorAll('[data-xl]').forEach(function(b){b.onclick=function(){var j1=+b.getAttribute('data-xl');show(j1,x.lines[j1].auto!=null?x.lines[j1].auto:2)}});g.querySelectorAll('[data-xe]').forEach(function(b){b.onclick=x.extra[+b.getAttribute('data-xe')].fn})}})};
  if(HOLD.rev){var gi=x.lines.findIndex(function(l){return l.c==='ok'});if(gi>=0){show(gi,2);return}}   /* he asked for the answer: the good line first */
  show(x.i||0,x.lines[x.i||0].auto!=null?x.lines[x.i||0].auto:x.auto||0)}
/* take the piece on sq and the cheapest answer: shows why something was not free (or that it was) */
function takeLine(fen,sq){var a=freeCap(fen,sq);if(!a)return [];return padPv(fen,[a])}
/* why a move is safe: who attacks its square, who guards it (counted, with the pieces) */
/* Dec 1 (his screenshot: "Bf2 es segura… La cuidan: nadie" — the king on e1 guards f2): a king's recapture is illegal while the attacker
   is still on the board, so legal moves never listed it. A king next to the square counts as a guard when only one enemy piece attacks it. */
function kingGuard(fen,color,sq,nAtt){if(nAtt>1)return null;var c=new Chess(fen),b=c.board();for(var r=0;r<8;r++)for(var f=0;f<8;f++){var p=b[r][f];
  if(p&&p.type==='k'&&p.color===color){var ks='abcdefgh'[f]+(8-r);if(Math.abs(ks.charCodeAt(0)-sq.charCodeAt(0))<=1&&Math.abs(+ks[1]-+sq[1])<=1&&ks!==sq)return pcName('k')+' ('+ks+')';return null}}return null}
function safeWhy(fen,san){try{
  var c=new Chess(fen),me=c.turn(),opp=me==='w'?'b':'w',m=c.move(san,{sloppy:true});if(!m)return '';var T=m.to,fa=c.fen();
  var att=c.moves({verbose:true}).filter(function(x){return x.to===T&&x.captured}).map(function(x){return pcName(x.piece)+' ('+x.from+')'});
  var f=fa.split(' ');f[1]=me;f[3]='-';var d=new Chess(f.join(' '));d.remove(T);d.put({type:'p',color:opp},T);
  var def=d.moves({verbose:true}).filter(function(x){return x.to===T&&x.captured}).map(function(x){return pcName(x.piece)+' ('+x.from+')'});
  var dd={};def=def.filter(function(x){if(dd[x])return false;dd[x]=1;return true});
  var kg=kingGuard(fa,me,T,att.length);if(kg&&def.indexOf(kg)<0)def.push(kg);
  return ' '+t('sfWhy',T,att.length?att.join(', '):t('sfNone'),def.length?def.join(', '):t('sfNone'))}catch(e){return ''}}
/* Dec 11 (his screenshot of 7/10: "I'm sure I failed more than three"): the summary shows every answer in order (✓ green / ✗ red), so the
   count can be checked against what he remembers; ‹ steps back through the positions themselves */
function resDots(F){var R=F.res||[];return R.length?'<div class="sfdots">'+R.map(function(o,i){return '<span class="'+(o===.5?'half':o?'ok':'no')+'">'+(i+1)+(o?'✓':'✗')+'</span>'}).join('')+'</div>':''}
/* Dec 11 (his screenshot: 10/10 at 4.4 s on level 6 said "Para subir: …menos de 5 s"): level 6 is the top of the ladder, and the limit is
   60 % of the clock (5.4 s, it was rounded to 5) — at the top it says so instead of asking for something that cannot move him up */
function lvlStay(st,pct,avg,n){var top=st.lvl>=SAFE_SEC.length-1,lim=Math.floor(SAFE_SEC[st.lvl]*6)/10;n=n>=5?n:10;var need=Math.ceil(n*.9-1e-9);   /* Dec 17 ("it says 9 of 10, but the round has 8"): the real count of this round */
  if(top)return pct>=.9&&avg<=lim?t('sfTopOk',st.lvl,SAFE_SEC[st.lvl]):t('sfTop',st.lvl,SAFE_SEC[st.lvl],String(lim).replace('.',LANG==='es'?',':'.'),need,n);
  return t('sfStay',st.lvl,SAFE_SEC[st.lvl],String(lim).replace('.',LANG==='es'?',':'.'),need,n)}
function safeEnd(){dclkStop();
  var F=cur.safe;if(F.n>=3&&!cur.stopped){markW('safe');if(F.k)markW(F.k)}var sec=Math.round((now()-F.t0)/1000),st=safeSt(F.k),pct=F.total?F.ok/F.total:0,avg=F.times.length?F.times.reduce(function(a,b){return a+b},0)/F.times.length:99;
  st.runs++;addTot('safe',F.ok);if(F.ok>st.best){st.best=F.ok;st.bestT=sec}
  var up=F.total>=5&&pct>=.9&&avg<=F.sec*.6&&st.lvl<SAFE_SEC.length-1,down=F.total>=5&&pct<=.65&&st.lvl>1;   /* Dec 1 ("I need 9 of 10 but the round has 6 — how do I go up?"): rounds of 5+ count */
  if(up)st.lvl++;else if(down)st.lvl--;st.h=(st.h||[]).concat([[today(),F.ok,F.total,Math.round(avg*10)/10,F.lvl]]).slice(-60);save();
  anOff();B.locked=true;B.onMove=null;B.onTap=null;F.done=true;$('choices').hidden=true;
  endPage({F:F,ok:F.ok,total:F.total,sec:sec,avg:F.times.length?avg:0,lines:[up?t('sfUp',st.lvl,SAFE_SEC[st.lvl]):down?t('sfDown',st.lvl,SAFE_SEC[st.lvl]):lvlStay(st,pct,avg,F.total),X.src==='warm'?t('warmGo'):'']});
  itemDone(pct>=.8);setBtns({next:true});
}
/* "¿Puedes ganar algo gratis?" (Nov 29, "I forget what my pieces are controlling, so I don't see that I can take pieces"): the offensive
   mirror of ¿Está segura?. In his 406 games the opponent left a piece free (not a recapture) 223 times and he did not take it 40 times
   (28 minor pieces, 2 rooks, 2 queens). Positions from HIS games (gratis.js, tools/free.py): right after the opponent's move (it slides
   in), he answers ✗ Nada gratis or ✓ Gano una pieza → taps the piece he wins (any piece with SEE >= 2 counts). Same two steps, fixed
   review and speed ladder (S.drill.free) as the safety drill. */
function freeSt(){var s=S.drill.free||(S.drill.free={best:0,bestT:0,runs:0});if(!s.lvl)s.lvl=1;return s}
/* the capture onto sq that wins the most once the recaptures are done (his chosen free piece) */
function freeCap(fen,sq){try{var c=new Chess(fen),best=null,bg=-99;c.moves({verbose:true}).forEach(function(m){if(m.to!==sq||!m.captured)return;c.move(m);var g=(VAL[m.captured]||0)-seeJ(c,sq);c.undo();if(g>bg){bg=g;best=m.san}});return best}catch(e){return null}}
function freeGain(fen,sq){try{var c=new Chess(fen),best=0;c.moves({verbose:true}).forEach(function(m){if(m.to!==sq||!m.captured)return;c.move(m);var g=(VAL[m.captured]||0)-seeJ(c,sq);c.undo();if(g>best)best=g});return best}catch(e){return 0}}
function freeDefs(fen,sq){try{var c=new Chess(fen),me=c.turn(),opp=me==='w'?'b':'w';
  var att=c.moves({verbose:true}).filter(function(x){return x.to===sq&&x.captured});
  var d=new Chess(flipTurn(fen,opp));d.remove(sq);d.put({type:'p',color:me},sq);
  var def=d.moves({verbose:true}).filter(function(x){return x.to===sq&&x.captured}).map(function(x){return pcName(x.piece)+' ('+x.from+')'});
  var dd={};def=def.filter(function(x){if(dd[x])return false;dd[x]=1;return true});
  var kg=kingGuard(fen,opp,sq,att.length);if(kg&&def.indexOf(kg)<0)def.push(kg);return def}catch(e){return []}}
function freeWhy(fen,sq){try{var c=new Chess(fen),me=c.turn(),opp=me==='w'?'b':'w',tp=c.get(sq);
  var att=c.moves({verbose:true}).filter(function(x){return x.to===sq&&x.captured}).map(function(x){return pcName(x.piece)+' ('+x.from+')'});
  var d=new Chess(flipTurn(fen,opp));d.remove(sq);d.put({type:'p',color:me},sq);
  var def=d.moves({verbose:true}).filter(function(x){return x.to===sq&&x.captured}).map(function(x){return pcName(x.piece)+' ('+x.from+')'});
  var dd={};def=def.filter(function(x){if(dd[x])return false;dd[x]=1;return true});
  var kg=kingGuard(fen,opp,sq,att.length);if(kg&&def.indexOf(kg)<0)def.push(kg);
  return t(tp&&(tp.type==='q'||tp.type==='r')?'frWhyF':'frWhy',tp?pcName(tp.type):'',sq,att.length?att.join(', '):t('sfNone'),def.length?def.join(', '):t('sfNone'))}catch(e){return ''}}
/* ---------- ¿TE AMENAZA ALGO? (Dec 24, second version the same day) ----------
   Stockfish depth 18 on the 161 decisive mistakes of his 569 rapid games Oct-Dec 2026: in 138 (December: 36 of 39) the move that punished
   him was ALREADY possible before his move. He never asked what the opponent wanted.
   Versions so far, with his words. (1) He played THEIR next move on a null-move board: "I didn't understand what I have to do"; "very easy, all he wants
   is to take the piece he is attacking". (2) Sí / No, then tap the piece in danger, with the easy threats taken out: "it is not very playable, I find it
   very strange, the exercise itself is weird. Most of the time I see nothing" (Dec 25) — and his answers say the same: with the first positions he
   stopped 7 of 9 threats, with the hidden ones 1 of 11. Nobody learns at 9 %.
   (3), this one = a normal game move: their move slides in → he plays HIS move. A threat he lets through is PLAYED on the board, then «Otra vez».
   «Pista» when he sees nothing: first the piece that wants something, then the arrow. Two of ten positions have no threat, like in a game.
   Levels by how far the threat is (wantTier: 1 = it takes or mates at once · 2 = their move, your answer, and it falls · 3 = it looks guarded, or one
   move further; deeper ones are not used), so that he gets about 8 of 10 right; then less time.
   WANT (quiere.js, tools/want.py + want_clean.py + want_easy.py): threats of his own games that one good move stops completely. */
var WQ_SEC=[0,40,35,30,24,18,14],WQ_MIX=[0,[.7,.3,0],[.4,.5,.1],[.2,.4,.4],[.2,.4,.4],[.1,.4,.5],[.1,.4,.5]];
function wantSt(){var o=S.drill.want||(S.drill.want={best:0,bestT:0,runs:0,h:[]});if(!o.lvl||!o.v3){o.v3=1;o.lvl=1}return o}
function wantTier(r){var x=r[13]||{},n=(x.d||[]).length||1;return n<=2?1:n>5?4:n===5||x.c==='looks-defended'||(n===4&&x.c==='quiet')?3:2}
function wasThere(fen,rep){if(!rep)return false;try{var c=new Chess(nullFen(fen));return !new Chess(fen).in_check()&&!!c.move(rep,{sloppy:true})}catch(e){return false}}
function loadWant(){var N=(cur.it&&cur.it.n)||10,st=wantSt(),key=function(r){return 'wq:'+r[0]},sn=function(r){return seenAny(key(r))};
  var all=(window.WANT||[]).filter(function(r){return realChoice(r[0])}),fb=failedBack(/^want/),X0=function(r){return r[13]||{}},ny=N-Math.round(N*.2),mix=WQ_MIX[Math.min(st.lvl,WQ_MIX.length-1)];
  var T=[0,1,2,3].map(function(k){var a=all.filter(function(r){return r[3]==='y'&&wantTier(r)===k}),f=a.filter(function(r){return !sn(r)}),half=f.filter(function(r){return r[8]});   /* the ones he missed in his games first */
    return a.filter(function(r){return fb[posKey(r[0])]}).slice(0,1).concat(half,f.filter(function(r){return !r[8]}),a.filter(sn))});
  var L=[],take=function(k,n){for(var i=0;T[k]&&i<T[k].length&&n>0;i++)if(L.indexOf(T[k][i])<0&&(!sn(T[k][i])||fb[posKey(T[k][i][0])])){L.push(T[k][i]);n--}return n};
  var n3=Math.round(ny*mix[2]),n2=Math.round(ny*mix[1]);take(3,n3);take(2,n2);take(1,ny-L.length);if(L.length<ny)take(2,ny-L.length);if(L.length<ny)take(3,ny-L.length);
  [1,2,3].forEach(function(k){T[k].forEach(function(r){if(L.length<ny&&L.indexOf(r)<0)L.push(r)})});
  /* nothing to fear: half of them LOOK like a threat (his piece is attacked, but it is guarded) */
  var n=freshFirst(all.filter(function(r){return r[3]==='n'}),key),fk=n.filter(function(r){return X0(r).f}),no=n.filter(function(r){return !X0(r).f}),nn=N-L.length,nf=Math.min(fk.length,Math.ceil(nn/2));
  L=L.concat(fk.slice(0,nf),no.slice(0,nn-nf));L.sort(function(){return Math.random()-.5});if(!L.length){allSeen('wqT');return}
  var e=L.findIndex(function(r){return r[3]==='y'&&wantTier(r)===1});if(e>0)L.unshift(L.splice(e,1)[0]);   /* it opens with a clear one */
  cur.want={list:L,n:0,ok:0,saw:0,ny:0,total:L.length,t0:now(),sec:WQ_SEC[st.lvl],lvl:st.lvl,times:[]};setBar(null,false);setBtns({});
  readyGate(t('wqT')+' · '+t('sfLvl',st.lvl),t('wqGate'),String(cur.want.sec),wantNext)}
function wantHead(n){var F=cur.want;return '<div class="op"><span class="counter">'+Math.min((n==null?F.n:n)+1,F.total)+'/'+F.total+' · ✓ '+F.ok+'</span></div>'}
function mb(x){return '<b class="mono">'+esc(x)+'</b>'}
/* one sentence: what the threat was, with the point that comes after the first move */
function ptsTxt(d){d=Math.abs(d);return d<=1?t('mat1'):d===3?t('mat3'):t('ptsN',d)}
function wantTxt(r){var x=r[13]||{},d=x.d&&x.d.length?x.d:r[5].slice(0,1),me=new Chess(r[0]).turn(),nf=nullFen(r[0]);
  try{var c=new Chess(nf),b0=bal(c,me),c0=new Chess(nf),m=c.move(d[0],{sloppy:true}),gs=guideStep(c0,m,new Chess(c.fen()),me,null),T=mb(m.san);
    if(c.in_checkmate())return t('wqMate',T);
    var F=null,h=[m];for(var k=1;k<d.length;k++){var q=c.move(d[k],{sloppy:true});if(!q)break;h.push(q)}
    var end=c.in_checkmate(),lost=bal(c,me)-b0,mat=lost<=-1?ptsTxt(lost):t('mat2'),re=h[1],last=h[h.length-1];F=h[2];
    if(m.captured&&!F)return re?t('wqTrade',T,gPc(m.captured,true)):t(x.c==='looks-defended'?'wqFreeP':'wqFree',T,gPc(m.captured,true));
    if(m.captured&&re.to===m.to)return end?t(h.length===3?'wqRecMate':'wqRecMate2',T,mb(F.san)):t('wqRec',T,mb(F.san),mat);
    /* what the first move does, in the words of the coach bubble, without its label and its aside */
    var fx=gs.txt&&!m.captured?gs.txt.replace(/\s*\([^)]*\)/g,'').replace(/^[^:.]{3,18}:\s*/,'').replace(/\.$/,''):'',chk=/\+$/.test(m.san)&&(!fx||/^(te da jaque|check)/i.test(fx));
    if(m.promotion)return t('wqProm',T);
    if(chk)return end?t('wqChkMate',T,(h.length+1)/2):F?t('wqChkThen',T,mb(F.san),mat):t('wqChk',T,mat);
    if(fx)fx=fx.charAt(0).toLowerCase()+fx.slice(1);
    if(end)return fx?t('wqFxMate',T,fx):t('wqMateIn',T,mb(last.san));
    return fx?t('wqFx',T,fx,mat):F?t('wqThen',T,mb(F.san),mat):t('wqMat',T,mat)}catch(e){return t('wqGen',mb(r[4][0]))}}
/* why it only looked like a threat: the capture he could make is answered */
function wantFake(r){var f=(r[13]||{}).f;if(f)try{var c=new Chess(nullFen(r[0])),m=c.move(f,{sloppy:true});if(m&&m.captured&&canTake(c,m.to))return t('wqFake',gPc(m.captured,true),mb(m.san))}catch(e){}return t('wqNoneW')}
function wantNext(){var F=cur.want;$('prompt').style.minHeight='';if(F.n>=F.total){wantEnd();return}
  var r=F.list[F.n],fen=r[0],me=new Chess(fen).turn(),flip=me==='b',pos=F.n,nf=nullFen(fen),t0=now(),y=r[3]==='y',ch=$('choices'),tk=cur.wqTk={},alive=function(){return cur&&cur.want===F&&cur.wqTk===tk&&!cur.done1},again=false,hint=0;
  cur.done1=false;var demo=y?((r[13]||{}).d||r[5].slice(0,1)):[],why=y?wantTxt(r):wantFake(r),opp='<span class="sfopp">'+t('sfOpp',mb(noMate(r[2])))+'</span> ';
  seenPuz('wq:'+fen);if(!r[14])warmLook(fen);
  anOff();cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('why').hidden=true;$('guide').hidden=true;ch.hidden=true;
  dclkReady(F.sec);$('prompt').innerHTML=wantHead(pos)+'<div class="bigq">&nbsp;</div>';
  var ask=function(x){$('prompt').innerHTML=wantHead(pos)+'<div class="bigq">'+x+'</div>';slotMin()},red=function(){var a=y?arrowFor(nf,r[4][0],'#B4202F'):null;return a?[a]:[]};
  var close=function(ok,vd,lines,i,au,good1,hide){cur.answered=true;cur.done1=true;dclkStop();
    if(!again){F.n++;if(y){F.ny++;if(ok)F.saw++}if(ok&&!hint)F.ok++;(F.res=F.res||[]).push(ok&&hint?.5:ok);F.times.push((now()-t0)/1000)}B.locked=true;B.onMove=null;
    cur.expH={fen0:r[1]||fen,moves:(r[1]?[r[2]]:[]).concat(good1?lines[0].moves.slice(0,1):[])};
    cur.revs=cur.revs||[];if(!again)cur.revs.push({fen:lines[0].fen||fen,moves:lines[0].moves,ok:ok,html:vd,arrows:lines[0].arrows||[],why:'',flip:flip});cur.revNext=wantNext;
    $('trBody').classList.add('answered');$('fb').className='feedback '+(good1?'good':'bad');$('fb').innerHTML=vd;
    ch.hidden=false;ch.className='choices';var nxB=function(){ch.innerHTML='<button class="btn primary" id="sfNext" type="button">'+t('flashNextR')+'</button>';tapLock($('sfNext'));$('sfNext').onclick=function(){B.marks={};B.arrows=[];$('guide').hidden=true;cur.held=0;wantNext()}};
    if(good1||!hide){cur.held=0;nxB()}else{var hn=holdBump(fen);HOLD.pc=null;cur.held=1;
      ch.innerHTML=(hn>=SHOW_N?'<button class="btn" id="bHdShow" type="button">'+t('bShow')+'</button>':'')+'<button class="btn primary" id="bHdAgain" type="button">'+t('wqAgain')+'</button>';tapLock($('bHdAgain'),400);
      if($('bHdShow')){tapLock($('bHdShow'));$('bHdShow').onclick=function(){cur.held=0;$('fb').innerHTML=hide;i=0;au=0;nxB();all()}}
      $('bHdAgain').onclick=function(){if(EXP)expClose();cur.held=0;cur.done1=false;again=true;hint=0;setBoard(fen,flip,r[2],r[1]);play()}}
    var all=function(){explain({fen:fen,me:me,flip:flip,i:i||0,auto:au||0,lines:lines})};
    /* a miss he can repeat: only how it is punished; the good move waits behind «La buena», so «Otra vez» still means thinking */
    if(hide)explain({fen:fen,me:me,flip:flip,i:0,auto:au||0,lines:[lines[1]]});else all()};
  /* Dec 25 (his screenshot: …Qd8 saved the attacked queen, but the app said "no lo para" because …d4 was stronger): the question is only
     "do you lose something?". r[14] = what EVERY legal move does (tools/want_judge.py, Stockfish), so nothing is guessed on the phone:
     loses nothing = right (a clearly weaker one adds "Más fuerte: X"); loses a pawn or more, or allows mate = wrong, with that line. */
  var jd=function(san){var J=r[14],c=cl0(san),has=function(L){return (L||[]).indexOf(c)>=0};if(!J)return null;if(has(J.w))return {ok:1,weak:1};if(J.o?has(J.o):!J.b||J.b[c]==null)return {ok:1};return {ok:0,line:J.l[(J.b||{})[c]||0]||[]}};
  var fin=function(good1,san,pv,weak){if(!alive())return;var b=san?mb(san):'',gd=r[7].slice(),ok=good1;
    if(!again)try{dlog(y?'wantj:y':'wantj:n',fen,ok&&!hint,Math.round((now()-t0)/1000),!san,(hint?'?':'')+(san||''))}catch(e){}
    if(good1&&cl0(san)!==cl0(gd[0]))gd=[san].concat((pv||[]).slice(0,5));
    var stops=y&&good1&&(r[14]?(r[14].c||[]).indexOf(cl0(san))<0:r[6].map(cl0).indexOf(cl0(san))>=0),gw=y?why+(good1&&r[8]?' <span class="gsm">'+t('wqGame',mb(r[9]))+'</span>':''):why,gA=arrowFor(fen,gd[0],'#2C8A57');
    var LL=[{lab:gd[0],c:'ok',moves:gd.slice(0,5),why:gw,arrows:red().concat(gA?[gA]:[])}],thr={lab:t('wqHis'),c:'bad',fen:nf,moves:demo,why:why,stop:1};
    if(good1&&weak){LL[0].why=gw+' '+t('wqBest',mb(r[7][0]));var tw=null;try{tw=lnW(teachWin(fen,r[7],me))}catch(e){}var bA=arrowFor(fen,r[7][0],'#2C8A57');LL.push({lab:r[7][0],c:'ok',moves:r[7].slice(0,5),why:tw?tw.h:t('wqBest',mb(r[7][0])),arrows:bA?[bA]:[]})}
    if(good1){LL[0].at=1;if(y)LL.push(thr);close(ok,'✓ '+t(!y?'wqOkN':stops?'wqAg':'wqOkY',b),LL,0,0,true);return}
    if(!san){if(y)LL.push(thr);close(false,'⏱ '+t(y?'wqTime1':'wqTime0'),LL,LL.length>1?1:0,y?demo.length:0,false,y?'⏱ '+t('wqWas1',mb(r[7][0])):'');return}
    /* what he let through, on the board: his move, their reply, and what falls */
    var ml=[san].concat((pv||[]).slice(0,9)),same=y&&pv&&pv[0]&&r[4].map(cl0).indexOf(cl0(pv[0]))>=0,tb=null,lost='';if(!same)try{var tk0=teachBad(fen,san,ml.slice(1),me);if(tk0&&tk0.k!=='material'&&tk0.k!=='king')tb=lnW(tk0)}catch(e){}   /* the generic 'in a few moves you lose…' counted a shorter line than the verdict */
    /* he stopped that one, but something else falls: say what, not "no lo para" */
    try{var cl=new Chess(fen),b0=bal(cl,me);ml.forEach(function(x){cl.move(x,{sloppy:true})});var dl=bal(cl,me)-b0;lost=cl.in_checkmate()?t('wqLoseM',b):dl<=-1?t('wqLose',b,ptsTxt(dl)):t('wqNoN',b)}catch(e){lost=t('wqNoN',b)}
    LL.push({lab:san,c:'bad',moves:ml,why:same?why:tb?tb.h:t('gamSee',mb((pv||[])[0]||'')),habit:t('wqHabit'),stop:r[14]?0:1});   /* the stored lines already end where the material is gone for good */
    close(false,'✗ '+(same?t('wqNo1',b):lost),LL,1,ml.length,false,'✗ '+t('wqWas1',mb(r[7][0])))};
  var play=function(){if(!alive())return;cur.answered=false;$('trBody').classList.remove('answered');$('guide').hidden=true;$('fb').innerHTML='';$('fb').className='feedback';
    B.marks=B.marks||{};B.onTap=null;B.locked=false;ask(opp+t('wqQ'));drawBoard();
    ch.hidden=false;ch.className='choices';ch.innerHTML='<button class="btn sf1" id="wqHint" type="button">'+t('bHint')+'</button>';
    $('wqHint').onclick=function(){if(!alive()||B.locked)return;hint++;B.sel=null;B.targets=[];
      if(!y){ask(t('wqH0'));$('wqHint').hidden=true;return}
      var a=red()[0];if(!a)return;if(hint===1){B.marks[a.from]='hint';ask(t('wqH1'))}else{delete B.marks[a.from];B.arrows=[a];ask(t('wqH2',mb(r[4][0])));$('wqHint').hidden=true}drawBoard()};
    B.onMove=function(mv){B.locked=true;B.onMove=null;dclkPause();ch.hidden=true;
      var j=jd(mv.san);if(j){fin(!!j.ok,mv.san,j.ok?(cl0(mv.san)===cl0(r[7][0])?r[7].slice(1):[]):j.line,j.weak);return}
      if(r[6].map(cl0).indexOf(cl0(mv.san))>=0){fin(true,mv.san,cl0(mv.san)===cl0(r[7][0])?r[7].slice(1):[]);return}
      $('fb').className='feedback';$('fb').textContent=t('thinking');var fA=B.chess.fen();liveBA(fen,fA).then(function(e){if(!alive())return;$('fb').innerHTML='';
        /* a position with no stored verdicts: the same question asked to the phone's engine (does something fall?), never "the evaluation dropped" */
        var pv=padPv(fA,(e&&e.pv)||[]),d=e&&e.a!=null&&e.b!=null?wp(e.b)-wp(e.a):0,c=new Chess(fA),k=0,last=null;while(k<pv.length&&k<8&&(k<4||(last&&last.captured))){last=c.move(pv[k],{sloppy:true});if(!last)break;k++}
        var gone=bal(new Chess(fen),me)-bal(c,me),mate=c.in_checkmate()&&c.turn()===me||!!(e&&e.a!=null&&e.a<=-9000),same=y&&pv[0]&&r[4].map(cl0).indexOf(cl0(pv[0]))>=0,bad=mate||(gone>=1&&d>8)||((gone>=2||same)&&d>4);
        fin(!bad,mv.san,pv.slice(0,bad?k:5),!bad&&d>10)})};
    if(!again)dclkStart(F.sec,function(){if(!alive()||!B.onMove)return;B.locked=true;B.onMove=null;ch.hidden=true;fin(false,null,[])})};
  oppMoveIn(r[1],r[2],fen,flip,function(){if(!alive())return;t0=now();play()})}
/* the capture that looks like a threat and the natural recapture */
function takeBack(nf,san){try{var c=new Chess(nf),m=c.move(san,{sloppy:true}),L=c.moves({verbose:true}).filter(function(x){return x.to===m.to}).sort(function(a,b){return VAL[a.piece]-VAL[b.piece]});return L.length?[m.san,L[0].san]:[m.san]}catch(e){return [san]}}
function wantEnd(){dclkStop();var F=cur.want;if(F.done)return;F.done=true;if(F.n>=3&&!cur.stopped)markW('want');
  var sec=Math.round((now()-F.t0)/1000),st=wantSt(),pct=F.total?F.ok/F.total:0,avg=F.times.length?F.times.reduce(function(a,b){return a+b},0)/F.times.length:0;st.runs++;addTot('want',F.ok);if(F.ok>st.best){st.best=F.ok;st.bestT=sec}
  var up=F.total>=5&&pct>=.8&&st.lvl<WQ_SEC.length-1,down=F.total>=5&&pct<=.5&&st.lvl>1;if(up)st.lvl++;else if(down)st.lvl--;
  st.h=(st.h||[]).concat([[today(),F.ok,F.total,Math.round(avg*10)/10,F.lvl,F.saw,F.ny]]).slice(-60);save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;$('guide').hidden=true;
  endPage({F:F,ok:F.ok,total:F.total,sec:sec,avg:avg,lines:[F.ny?t('wqRes',F.saw,F.ny):'',up?t('sfUp',st.lvl,WQ_SEC[st.lvl]):down?t('sfDown',st.lvl,WQ_SEC[st.lvl]):t('wqStay',st.lvl,Math.ceil(F.total*.8),F.total)]});
  itemDone(pct>=.7);setBtns({next:true})}
/* Dec 3 — ¿QUÉ RESPONDE ÉL? Deep review of his 457 rapid games since Sep 2026: 44 % of his blunders are a threat he did not see (their
   next move is not a plain capture), 47 % a piece left hanging; he reaches +3 in 73 % of his games and wins only 59 % of them. And he
   asked to be pushed ("treat me badly if needed; I don't need exercises just to get them right — I need to change habits, be faster").
   THREATS (amenazas.js, scratch deep/gen.py) = his own blunders: the position right after HIS move; he plays the opponent's best reply.
   20 s, no second try, accepted = any reply within 0.8 of the best that wins ≥ 1.5 for them; review = their line on the board. */
/* Dec 4 ("some don't punish me right away but 2-3 moves later; start with the quick punishments, by levels; some need more thinking"):
   rows carry a level (r[8]: 1 = their reply itself wins material, 2 = within 3 plies, 3 = within 6; positional ones were dropped);
   the time grows with the level (15 / 25 / 35 s). 8 of 10 = up, 4 or less = down. */
var THR_SEC=20,THR_LV=[0,25,30,35,20,14];   /* Dec 18 ("start with obvious punishments; by levels harder or less time"): 1-3 = how soon the material falls, 4-5 = all mixed, less time */
function thrSt(kg){var id=kg?'kthreat':'threat',s=S.drill[id]||(S.drill[id]={runs:0,tot:0,h:[]});if(!s.lvl)s.lvl=1;if(!s.v3){s.v3=1;s.lvl=1}return s}
/* Dec 20 («¿Y tu rey?», his words: "I need to defend better… an exercise like 'is it secure?'… it doesn't need to be only my games"): the same
   drill with the king bank (kingsafe.js, Lichess mate puzzles, CC0): his move lets a mate in 1/2/3 in, or it is a quiet safe move of
   another puzzle. Texts: a 'th…' key has a 'ks…' twin for the king version (tth). */
function tth(k){/* Dec 21 (his words: "I'm the one who has to see whether they mate me"): mixed rounds keep the neutral question and buttons; only a king-only round (KG) uses the ks… texts — the verdict still says when it was mate */if(cur&&cur.thr&&cur.thr.KG&&typeof k==='string'&&k.indexOf('th')===0&&TXT.es['ks'+k.slice(2)]!=null)k='ks'+k.slice(2);return t.apply(null,[k].concat([].slice.call(arguments,1)))}
function loadThreat(){var KG=!!(cur.it&&cur.it.king),N=(cur.it&&cur.it.n)||10,key=function(r){return (KG?'ks:':'th:')+r[0]},lv=thrSt(KG).lvl,all=freshFirst(((KG?window.KSAFE&&KSAFE.bad:window.THREATS)||[]).filter(function(r){return realChoice(r[0])}),key,function(r){return r[2]});   /* Dec 18 ("sometimes it only lets me move the right answer"): 23 of 203 positions had his move giving check, so their reply was forced — out */
  /* Dec 10: level 3 holds only 39 positions and he had played 60 there, so the 'seen last' order still served old ones. New positions of
     any level now come before a position he has already answered (his level first, then the easier ones, then the harder ones) */
  var sn=function(r){return !!(seenAny(key(r))||seenView()['pos:'+r[2].split(' ').slice(0,4).join(' ')])},lvOf=function(r){return lv>=4?lv:(r[8]||2)};
  var fresh=all.filter(function(r){return !sn(r)}),old=all.filter(sn);
  var rows=fresh.filter(function(r){return lvOf(r)===lv}).concat(fresh.filter(function(r){return lvOf(r)<lv}).reverse(),old.filter(function(r){return lvOf(r)<=lv}),fresh.filter(function(r){return lvOf(r)>lv}));   /* Dec 18: his level (even seen before, oldest first) before anything harder */
  /* Dec 18 ("it comes too late: I have to catch the move BEFORE I play it"): half of the positions are now really safe moves of his
     (seguras.js 's' rows, already checked: not even a pawn lost), and the question comes before the move: his move glows, not played;
     ✓ Segura / ✗ Me castiga → his move slides in and he plays THEIR punishment. A bad row is right only with a punishing reply. */
  var nb=Math.ceil(N/2),bad=rows.slice(0,nb).map(function(r){return {bad:1,r:r,fenA:r[0],my:r[1],fenB:r[2],prev:r[10]||null}});
  var sk=function(r){return 'ths:'+r[0]+'|'+r[2]},safe=[];
  if(KG)freshFirst((window.KSAFE&&KSAFE.safe)||[],function(r){return 'kss:'+r[0]}).some(function(r){if(!realChoice(r[2]))return false;safe.push({bad:0,r:r,fenA:r[2],my:r[1],fenB:r[0],key:'kss:'+r[0],prev:r[3]||null});return safe.length>=N-bad.length});
  else freshFirst((window.SAFE||[]).filter(function(r){return r[3]==='s'}),sk).some(function(r){try{var c=new Chess(r[0]),m=c.move(r[2],{sloppy:true});if(!m||m.san.indexOf('+')>=0||!realChoice(c.fen()))return false;safe.push({bad:0,r:r,fenA:c.fen(),my:m.san,fenB:r[0],prev:r[1],key:sk(r)})}catch(e){}return safe.length>=N-bad.length});
  /* Dec 20 (his words: "I don't want a lot of exercises… if two are the same with another name, only one"): the king positions
     (kingsafe.js, Lichess mate puzzles, CC0) are not a new drill: about 4 of every 10 positions here are about his KING — his move lets
     a mate in 1/2/3 in, or a quiet move of another mate puzzle that is safe. Same buttons, same level; the texts say «¿tu rey?». */
  if(!KG&&window.KSAFE){var kk=function(r){return 'ks:'+r[0]},kAll=freshFirst((KSAFE.bad||[]).filter(function(r){return realChoice(r[0])}),kk),
      ksn=function(r){return !!(seenAny(kk(r))||seenView()['pos:'+r[2].split(' ').slice(0,4).join(' ')])},kf=kAll.filter(function(r){return !ksn(r)}),ko=kAll.filter(ksn),
      kRows=kf.filter(function(r){return lvOf(r)===lv}).concat(kf.filter(function(r){return lvOf(r)<lv}).reverse(),ko.filter(function(r){return lvOf(r)<=lv}),kf.filter(function(r){return lvOf(r)>lv})),
      nkb=Math.min(kRows.length,Math.round(bad.length*.4)),nks=Math.round(safe.length*.4),kSafe=[];
    freshFirst(KSAFE.safe||[],function(r){return 'kss:'+r[0]}).some(function(r){if(!realChoice(r[2]))return false;kSafe.push({bad:0,kg:1,r:r,fenA:r[2],my:r[1],fenB:r[0],key:'kss:'+r[0],prev:r[3]||null});return kSafe.length>=nks});
    bad=bad.slice(0,bad.length-nkb).concat(kRows.slice(0,nkb).map(function(r){return {bad:1,kg:1,r:r,fenA:r[0],my:r[1],fenB:r[2],prev:r[10]||null}}));
    safe=safe.slice(0,safe.length-kSafe.length).concat(kSafe)}
  if(KG){bad.forEach(function(P){P.kg=1});safe.forEach(function(P){P.kg=1})}
  rows=bad.concat(safe);for(var i=rows.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=rows[i];rows[i]=rows[j];rows[j]=x}
  if(!rows.length){skip();return}
  THR_SEC=THR_LV[lv]||20;cur.thr={list:rows,n:0,ok:0,total:rows.length,t0:now(),times:[],lvl:lv,KG:KG,kg:KG};setBar(null,false);setBtns({});
  readyGate(tth('thT')+' · '+tth('thLvl',lv),tth('thGate'+lv),String(THR_SEC),thrNext)}
function thrNext(){var T=cur.thr;if(T.n>=T.total){thrEnd();return}
  var P=T.list[T.n];T.kg=!!P.kg;var r=P.r,fenA=P.fenA,my=P.my,fenB=P.fenB,me=new Chess(fenB).turn(),flip=me==='b';
  if(P.bad){seenPuz((P.kg?'ks:':'th:')+fenA);later(function(){if(cur.thr===T)lvm(fenB)},900)}else seenPuz(P.key);   /* Dec 23: the alternative step judges from this look, done while he thinks */
 seenPuz('pos:'+fenB.split(' ').slice(0,4).join(' '));
  anOff();cur.answered=false;cur.expH=null;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';
  /* Dec 22: their last move slides in first (his own positions and the safe half carry it), then his candidate move glows */
  var pv0=P.prev||null,ls0=pv0?lastSanTo(pv0,fenB):null;if(!ls0)pv0=null;
  setBoard(fenB,flip,ls0,pv0);B.locked=true;B.onMove=null;if(pv0)slideIn();
  var head='<div class="op"><span class="counter">'+(T.n+1)+'/'+T.total+' · ✓ '+T.ok+'</span></div>';
  $('prompt').innerHTML=head+'<div class="bigq">'+tth('thQ','<b class="mono">'+esc(my)+'</b>')+'</div>';
  var ma=arrowFor(fenB,my,'#2B6CA3'),tkf=B.animTok;if(ma)setTimeout(function(){if(cur.thr===T&&T.n===myPos0)hintFlash([ma.from,ma.to],1100)},pv0?700:0);var myPos0=T.n;
  var t0=now(),cl=function(x){return String(x).replace(/[+#]/g,'')},myPos=T.n,done=false;
  var best=P.bad?r[3][0]:null,acc=P.bad?r[3].filter(function(o){return o[1]>=Math.max(150,best[1]-80)}).map(function(o){return cl(o[0])}):[];
  var ch=$('choices');ch.className='choices';ch.hidden=false;
  ch.innerHTML='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn primary" id="thSafe" type="button" style="min-height:52px">✓ '+tth('thSafeB')+'</button><button class="btn" id="thHurt" type="button" style="min-height:52px">✗ '+tth('thHurtB')+'</button></div>';
  var finish=function(ok,h,fen,line,arrows,noBetter,played){if(done)return;done=true;dclkPause();var sec=(now()-t0)/1000;T.times.push(sec);T.n++;if(ok)T.ok++;
    ch.hidden=true;ch.innerHTML='';B.onMove=null;
    /* Dec 18, later ("I can't go back to analyse it; the board jumps back to the bad/good move"): every review is the line from BEFORE his
       move, shown at the move he was judging (at=1): nothing jumps, ◀ goes back to the start; free analysis keeps that history (cur.expH) */
    var rv=function(fen0,moves,ok2,h2,ar2){cur.expH={fen0:fen0,moves:moves.slice()};pauseReview(fen0,moves,ok2,h2,ar2,thrNext,'',1)};
    if(!P.bad||noBetter){rv(fenB,[my].concat(line||[]),ok,h,arrows);return}
    /* Dec 18 ("after a bad move, maybe we try a better move?"): in a game, seeing that a move is bad is not the end — he still has to
       find another one. The board goes back to before his move (his move = grey arrow) and he plays an alternative; the phone engine
       judges it like the cards (< 8 win-% below its best); then the usual review of the punishment. Untimed. */
    /* Dec 18, later ("I move the punishment and it doesn't move… I want to see it"): first the punishment stays on the board — his own
       reply if it was right; else his wrong reply for a moment, then the real one slides in (after «Segura», his move and then theirs) —
       with the verdict and one button, «Buscar una mejor ▶»; only then the board goes back for the alternative. */
    dclkStop();var mate=/#/.test(best[0]),vk=(ok?'thVOk':'thVNo')+(mate?'M':''),vline='<div class="thv '+(ok?'ok':'no')+'">'+(ok?'✓ ':'✗ ')+tth(vk,'<b class="mono">'+esc(best[0])+'</b>')+'</div>';
    var fenP=(function(){try{var c=new Chess(fenA);c.move(best[0],{sloppy:true});return c.fen()}catch(e){return fenA}})();
    var landed=function(){if(cur.thr!==T)return;cur.answered=true;$('trBody').classList.add('answered');cur.expH={fen0:fenB,moves:[my].concat(played&&ok&&cl(played)!==cl(best[0])?[played]:r[4]||[best[0]])};/* Dec 19 (his report: "the app goes white… after I close it says I did it right"): once answered, phones hide #prompt and show #fb
         in its slot, so the verdict written into #prompt was invisible — a blank box over the board. It goes into #fb now, with the next step */
        $('prompt').innerHTML=head;$('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=vline+'<div class="thnext">'+tth('thNext','<b class="mono">'+esc(my)+'</b>')+'</div>';try{fitSlot()}catch(e){}
      ch.className='choices';ch.hidden=false;ch.innerHTML='<button class="btn primary" id="thAlt" type="button" style="width:100%;min-height:52px">'+tth('thAltB')+'</button>';
      tapLock($('thAlt'));$('thAlt').onclick=function(){ch.hidden=true;ch.innerHTML='';altStep()};tone(true)};
    $('prompt').innerHTML=head+vline;B.locked=true;
    if(played&&ok)landed();
    else if(played)later(function(){oppMoveIn(fenA,best[0],fenP,flip,landed)},700);
    else oppMoveIn(fenB,my,fenA,flip,function(){later(function(){oppMoveIn(fenA,best[0],fenP,flip,landed)},250)});
    function altStep(){cur.answered=false;$('trBody').classList.remove('answered');cur.expH=null;
    setBoard(fenB,flip);var ga=arrowFor(fenB,my,'#8D857D');B.arrows=ga?[ga]:[];drawBoard();B.locked=false;
    $('fb').className='feedback';$('fb').innerHTML='';
    $('prompt').innerHTML=head+'<div class="thv '+(ok?'ok':'no')+'">'+(ok?'✓ ':'✗ ')+tth(vk,'<b class="mono">'+esc(best[0])+'</b>')+'</div><div class="bigq">'+tth('thBetterQ','<b class="mono">'+esc(my)+'</b>')+'</div>';
    try{fitSlot()}catch(e){}
    B.onMove=function(mv){B.locked=true;B.onMove=null;var san=mv.san;T.bn=(T.bn||0)+1;
      var end=function(bok,txt,pv,bs2){if(bok)T.bok=(T.bok||0)+1;try{dlog((P.kg?'threat:kalt':'threat:alt'),fenB,bok,0,false,san)}catch(e){}
        var mv2=[san];try{var c2=new Chess(fenB);c2.move(san,{sloppy:true});(pv||[]).slice(0,5).forEach(function(u){var m3=c2.move(u,{sloppy:true});if(m3)mv2.push(m3.san)})}catch(e){}
        var ga2=!bok&&bs2?arrowFor(fenB,bs2,'#2C8A57'):null;rv(fenB,mv2,ok,h+'<br>'+(bok?'✓ ':'✗ ')+txt,ga2?[ga2]:[])};
      $('fb').textContent=tth('checking',san);
      lv(fenB).then(function(vb){
        /* Dec 22 (his screenshot: Ke6 "no era segura" and "la misma jugada mala" — but every move was mate in 1-3): if even the best move
           loses big, there was nothing better to find — say so and do not count it against him */
        if(vb&&vb.s!=null&&vb.s<=-500){end(true,t('thNoSave'),[]);return}
        if(cl(san)===cl(my)){end(false,tth('thBetterSame','<b class="mono">'+esc(san)+'</b>'));return}
        return liveBA(fenB,B.chess.fen()).then(function(x){
        var bs=vb&&vb.pv&&vb.pv[0]?(function(){try{return new Chess(fenB).move(vb.pv[0],{sloppy:true}).san}catch(e){return null}})():null;
        if(x.a==null||x.b==null){end(true,tth('thBetterOk','<b class="mono">'+esc(san)+'</b>'),[]);return}
        var drop=wp(x.b)-wp(x.a),good=drop<8||(bs&&sameMove(fenB,san,bs));
        end(good,good?(bs&&cl(bs)!==cl(san)?tth('thBetterAlso','<b class="mono">'+esc(san)+'</b>','<b class="mono">'+esc(bs)+'</b>'):tth('thBetterOk','<b class="mono">'+esc(san)+'</b>')):tth('thBetterNo','<b class="mono">'+esc(san)+'</b>','<b class="mono">'+esc(bs||'?')+'</b>'),x.pv,bs)})})}}};
  var log=function(ok,to,san){try{dlog('threat:'+(P.kg?'k':'')+(P.bad?'b':'s'),fenB,ok,Math.round((now()-t0)/1000),to,san||'')}catch(e){}};
  var game=P.bad&&r[5]!=null?' <span class="small">'+tth('thGame','<b class="mono">'+esc(my)+'</b>',evalTxt(r[5]),evalTxt(r[6]))+'</span>':'';
  var punish=function(lead){var ar=arrowFor(fenA,best[0],'#B4202F');return {h:lead+game,ar:ar?[ar]:[]}};
  var safeOk=function(){var o=punish('');return o};
  /* step 1: Segura */
  $('thSafe').onclick=function(){if(done||cur.thr!==T)return;
    if(!P.bad){log(true,false,'safe');var ma2=arrowFor(fenB,my,'#2B6CA3');finish(true,'✓ '+tth('thSafeOk','<b class="mono">'+esc(my)+'</b>'),fenA,[],ma2?[ma2]:[])}
    else{log(false,false,'safe');var o=punish('✗ '+tth('thSafeNo','<b class="mono">'+esc(my)+'</b>','<b class="mono">'+esc(best[0])+'</b>'));finish(false,o.h,fenA,r[4],o.ar)}};
  /* step 2: Me castiga → his move slides in, he plays their reply */
  $('thHurt').onclick=function(){if(done||cur.thr!==T)return;ch.hidden=true;ch.innerHTML='';
    $('prompt').innerHTML=head+'<div class="bigq">'+tth('thPlay','<b class="mono">'+esc(my)+'</b>')+'</div>';
    oppMoveIn(fenB,my,fenA,flip,function(){if(done||cur.thr!==T)return;B.locked=false;
      B.onMove=function(mv){B.locked=true;B.onMove=null;var san=mv.san;
        if(P.bad){var ok=acc.indexOf(cl(san))>=0;log(ok,false,san);
          var o=punish(ok?'✓ '+tth('thOk','<b class="mono">'+esc(san)+'</b>'):'✗ '+tth('thBad','<b class="mono">'+esc(san)+'</b>','<b class="mono">'+esc(best[0])+'</b>'));finish(ok,o.h,fenA,r[4],o.ar,0,san)}
        else{log(false,false,san);dclkPause();$('fb').className='feedback';$('fb').textContent=tth('checking',san);
          lv(fenA).then(function(v){var bm=v&&v.pv&&v.pv.length?new Chess(fenA).move(v.pv[0],{sloppy:true}):null,bs=bm?bm.san:san,line=v&&v.pv?v.pv.slice(0,6).map(function(u,k){try{var c=new Chess(fenA);for(var q=0;q<k;q++)c.move(v.pv[q],{sloppy:true});return c.move(u,{sloppy:true}).san}catch(e){return u}}):[];
            var ar=arrowFor(fenA,bs,'#B4202F');finish(false,'✗ '+tth('thWasSafe','<b class="mono">'+esc(my)+'</b>','<b class="mono">'+esc(bs)+'</b>'),fenA,line,ar?[ar]:[])})}}})};
  dclkStart(THR_SEC,function(){if(!cur||cur.thr!==T||T.n!==myPos||done)return;B.locked=true;B.onMove=null;log(false,true,'');
    if(P.bad){var o=punish('✗ '+tth('thTime','<b class="mono">'+esc(best[0])+'</b>'));finish(false,o.h,fenA,r[4],o.ar,1)}
    else{var ma3=arrowFor(fenB,my,'#2B6CA3');finish(false,'✗ '+tth('thTimeS','<b class="mono">'+esc(my)+'</b>'),fenA,[],ma3?[ma3]:[])}})}
function thrEnd(){dclkStop();var T=cur.thr;T.done=true;T.kg=T.KG;if(T.n>=3&&!cur.stopped)markW(T.KG?'kthr':'threat');
  var st=thrSt(T.KG),avg=T.times.length?T.times.reduce(function(a,b){return a+b},0)/T.times.length:0;st.runs++;st.tot=(st.tot||0)+T.ok;st.h=(st.h||[]).concat([[today(),T.ok,T.total,Math.round(avg*10)/10,T.lvl]]).slice(-60);
  var up=!cur.stopped&&T.total>=8&&T.ok>=T.total*.8&&st.lvl<5,down=!cur.stopped&&T.total>=5&&T.ok<=T.total*.4&&st.lvl>1;if(up)st.lvl++;else if(down)st.lvl--;save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;var pct=T.total?T.ok/T.total:0;
  endPage({F:T,ok:T.ok,total:T.total,sec:Math.round((now()-T.t0)/1000),avg:avg,lines:[up?tth('thUp',st.lvl):down?tth('thDown',st.lvl):tth(pct>=.8?'thGood':'thHard'),T.bn?tth('thBetterSum',T.bok||0,T.bn):'']});
  itemDone(pct>=.8);setBtns({next:true})}
function loadFree(){
  var N=(cur.it&&cur.it.n)||12,st=freeSt(),key=function(r){return 'fr:'+r[0]};
  var g=[],n=[],w=[];freshFirst(window.FREE||[],key).forEach(function(r){(r[2]==='g'?g:r[8]==='was'?w:n).push(r)});
  /* Dec 1 (his 30.Nxc6??: c6 was free before 29...Bxe4, and Bxe4 guarded it): about half of the 'nothing free' positions are moments of his
     games where the piece WAS free before their move and their move defended it — the plan looks still on, the board says no */
  w.sort(function(a,b){var sa=seenAny(key(a))?1:0,sb=seenAny(key(b))?1:0;return (sa-sb)||(b[6]-a[6])});
  var nn=N-Math.round(N*.6),nw=Math.min(w.length,Math.ceil(nn/2));n=w.slice(0,nw).concat(n);
  g=g.filter(function(r){return !seenAny(key(r))});if(!g.length){allSeen('frT');return}   /* Dec 14: a free piece already shown anywhere (also in Mejor jugada) never comes back */
  g.sort(function(a,b){return (b[6]-a[6])||(Math.random()-.5)});   /* his real misses first */
  var list=g.slice(0,Math.round(N*.6));list=list.concat(n.slice(0,N-list.length)).sort(function(){return Math.random()-.5});
  cur.free={list:list,n:0,ok:0,total:list.length,t0:now(),sec:SAFE_SEC[st.lvl],lvl:st.lvl,times:[]};setBar(null,false);setBtns({});
  readyGate(t('frT')+' · '+t('sfLvl',st.lvl),t('frGate'),String(cur.free.sec),freeNext);
}
/* Dec 1 ("everything is moving"): on phones the question box of ¿Está segura? / ¿Algo gratis? is as tall as their longest verdict, so the
   board stays in the same place before and after the answer, at every level (with or without the help line) */
function slotMin(){if(innerWidth<=979)$('prompt').style.minHeight='118px'}
function freeHead(d){var F=cur.free;return '<div class="op"><span class="counter">'+Math.min(F.n+1-(d||0),F.total)+'/'+F.total+' · ✓ '+F.ok+'</span></div>'}
function freeNext(){
  var F=cur.free;$('prompt').style.minHeight='';if(F.n>=F.total){freeEnd();return}
  var r=F.list[F.n],fen=r[0],me=new Chess(fen).turn(),myPos0=F.n;seenPuz('fr:'+fen);
  anOff();cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('why').hidden=true;
  dclkReady(F.sec);$('prompt').innerHTML=freeHead()+'<div class="bigq">&nbsp;</div>';$('choices').hidden=true;
  var ls=lastSanTo(r[1],fen);
  oppMoveIn(r[1],ls,fen,me==='b',function(){if(!cur||cur.free!==F||F.n!==myPos0)return;B.arrows=[];
    var help=((freeSt().runs||0)<3||freeSt().lvl<=2)?'<p class="sfhelp">'+MKI.g+' '+t('mr_g')+'</p>':'';
    $('prompt').innerHTML=freeHead()+'<div class="bigq">'+(ls?'<span class="sfopp">'+t('sfOpp','<b class="mono">'+esc(noMate(ls))+'</b>')+'</span> ':'')+t('frQ')+'</div>'+help;
    slotMin();
    var ch=$('choices');ch.hidden=false;var t1=now();
    var answer=function(sq,rv){if(!rv){if(cur.answered||F.n!==myPos0)return;cur.answered=true;dclkPause();B.locked=true;B.onTap=null;F.n++}
      var dt=(now()-t1)/1000,ok=r[2]==='n'?sq==='none':(sq!=='none'&&sq!=='—'&&freeGain(fen,sq)>=2);if(!rv){if(ok){F.ok++;F.times.push(dt)}(F.res=F.res||[]).push(ok);
      dlog('free:'+r[2],fen,ok,Math.round(dt),sq==='—',sq);reBack();
        if(!ok){var hsq=sq.length===2?sq:null;holdTap({fen:fen,sq:hsq,tm:sq==='—',head:hsq?t('hdFrNo'):t('hdFrYes'),why:hsq?freeWhy(fen,hsq):null,again:function(){reGo(F,freeNext)},reveal:function(){answer(sq,true)}});return}}
      var arr=[],h,moves=[];
      /* Dec 14 (his screenshot: he tapped the rook his knight could take — also free — and the verdict praised Rxh1+, a move he did not
         choose): another free piece counts, and the verdict now names HIS capture, then the stored one as "también" */
      var mine=r[2]==='g'&&ok&&sq!==r[3]?freeCap(fen,sq):null;
      if(mine){var a2=arrowFor(fen,mine,'#2C8A57');if(a2)arr.push(a2);moves=[mine];
        h='✓ '+t('frYes','<b class="mono">'+esc(mine)+'</b>')+'<span class="sfwhy">'+freeWhy(fen,sq)+' '+t('frAlso','<b class="mono">'+esc(r[4])+'</b>')+'</span>'}
      else if(r[2]==='g'){var a=arrowFor(fen,r[4],'#2C8A57');if(a)arr.push(a);moves=[r[4]];B.marks={};B.marks[r[3]]='ok';
        h=(ok?'✓ ':'✗ ')+t(ok?'frYes':'frWas','<b class="mono">'+esc(r[4])+'</b>')+'<span class="sfwhy">'+freeWhy(fen,r[3])+(r[6]?' '+t('frReal'):'')+'</span>'}
      else if(r[8]==='was'){var tp0=new Chess(fen).get(r[3]),df=freeDefs(fen,r[3]);h=ok?'✓ '+t('frNoneOk'):'✗ '+t('frNoneWas');B.marks={};B.marks[r[3]]='bad';
        h+='<span class="sfwhy">'+t(tp0&&(tp0.type==='q'||tp0.type==='r')?'frWasDefF':'frWasDef','<b class="mono">'+esc(ls||'')+'</b>',tp0?pcName(tp0.type):'',r[3],df.length?df.join(', '):t('sfNone'))+(r[6]?' '+t('frWasReal'):'')+'</span>'}
      else{h=ok?'✓ '+t('frNoneOk'):'✗ '+t('frNoneWas');if(sq&&sq!=='none'&&sq!=='—'){B.marks={};B.marks[sq]='bad';h+='<span class="sfwhy">'+freeWhy(fen,sq)+'</span>'}}
      if(sq==='—')h='⏱ '+h;
      /* Dec 24: verdict above, the why under the board; ▶ plays the capture (and the answer when it was not free) */
      var sp=h.indexOf('<span class="sfwhy">'),vd=sp<0?h:h.slice(0,sp),wh=sp<0?'':h.slice(sp+20).replace(/<\/span>$/,'').trim(),tl=r[2]==='g'?moves:r[8]==='was'?takeLine(fen,sq&&sq.length===2?sq:r[3]):sq&&sq.length===2?takeLine(fen,sq):[],mk0={};
      if(r[2]==='g')mk0[mine?sq:r[3]]='ok';else if(r[8]==='was')mk0[r[3]]='bad';else if(sq&&sq.length===2)mk0[sq]='bad';
      $('trBody').classList.add('answered');$('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=vd;
      ch.hidden=false;ch.classList.remove('grid');ch.innerHTML=reBtn(ok)+'<button class="btn primary" id="frNext" type="button">'+t('flashNextR')+'</button>';reWire(F,freeNext);tapLock($('frNext'));$('frNext').onclick=function(){B.marks={};B.arrows=[];$('guide').hidden=true;freeNext()};
      if(tl.length)explain({fen:fen,me:me,flip:me==='b',auto:ok?0:Math.min(2,tl.length),lines:[{moves:tl,why:wh,arrows:arr,marks:mk0}]});
      else{setBoard(fen,me==='b');B.locked=true;B.arrows=arr;B.marks=mk0;drawBoard();if(wh){$('guide').innerHTML=whyHTML(wh);$('guide').hidden=false;try{fitGuide()}catch(e){}}else $('guide').hidden=true}
    };
    /* Dec 16: one tap — the free piece itself, or ✗ Nada gratis */
    var ask=function(){if(cur.answered)return;ch.classList.remove('grid');
        ch.innerHTML='<p class="sfwhich">'+t('frTap')+'</p><button class="btn sf1" id="frNone" type="button">✗ '+t('frNone')+'</button>';
        $('frNone').onclick=function(){answer('none')};
        B.locked=false;B.onTap=function(sq){var p=B.chess.get(sq);if(p&&p.color!==me)answer(sq)}};
    ask();
    dclkStart(F.sec,function(){if(!cur||cur.free!==F||F.n!==myPos0||cur.answered)return;answer('—')});
  });
}
function freeEnd(){dclkStop();
  var F=cur.free;if(F.n>=3&&!cur.stopped)markW('g');var sec=Math.round((now()-F.t0)/1000),st=freeSt(),pct=F.total?F.ok/F.total:0,avg=F.times.length?F.times.reduce(function(a,b){return a+b},0)/F.times.length:99;
  st.runs++;addTot('free',F.ok);if(F.ok>st.best){st.best=F.ok;st.bestT=sec}
  var up=F.total>=5&&pct>=.9&&avg<=F.sec*.6&&st.lvl<SAFE_SEC.length-1,down=F.total>=5&&pct<=.65&&st.lvl>1;   /* Dec 1 ("I need 9 of 10 but the round has 6 — how do I go up?"): rounds of 5+ count */
  if(up)st.lvl++;else if(down)st.lvl--;st.h=(st.h||[]).concat([[today(),F.ok,F.total,Math.round(avg*10)/10,F.lvl]]).slice(-60);save();
  anOff();B.locked=true;B.onMove=null;B.onTap=null;F.done=true;$('choices').hidden=true;
  endPage({F:F,ok:F.ok,total:F.total,sec:sec,avg:F.times.length?avg:0,lines:[up?t('sfUp',st.lvl,SAFE_SEC[st.lvl]):down?t('sfDown',st.lvl,SAFE_SEC[st.lvl]):lvlStay(st,pct,avg,F.total),X.src==='warm'?t('warmGo'):'']});
  itemDone(pct>=.8);setBtns({next:true});
}
/* Dec 14 — ¿CÓMO LO GANAS? ("not only hanging pieces: a knight move that forks, two pieces on a pawn, the queen to a square with check
   that hits a rook — that can win a game too"). HOWWIN (comoganas.js, tools/howwin.py) = moments of HIS games where nothing was free
   (no capture wins even a pawn) yet a NON-capture move wins material for good against the best defence, clearly better than any other
   move (depth 16). He plays the move on the board (45 s, one try); any move within 0.4 of the best counts. The review walks the line in
   the bubble: his move → their best defence → what falls. Rows: [fen, prevFen, lastSan, answers, pv, gain, tag, missed, date, eval, hisSan] */
var HOW_SEC=45;
/* Dec 24: a position he FAILED comes back once, 6 days later or more, mixed in with no label (memory needs a second try with some distance);
   right then = gone for good. Positions he got right never come back. */
function failedBack(rx){var L={},o={},old=now()-6*864e5;(S.dlog||[]).forEach(function(e){if(rx.test(e[1]))L[e[2]]=e});Object.keys(L).forEach(function(k){if(!L[k][3]&&L[k][0]<old)o[k]=1});return o}
function howSt(){return S.drill.how||(S.drill.how={best:0,bestT:0,runs:0,h:[]})}
function loadHow(){var N=(cur.it&&cur.it.n)||8,key=function(r){return 'hw:'+r[0]};
  var fresh=(window.HOWWIN||[]).filter(function(r){return !seenAny(key(r))});   /* Dec 14: never a position already shown in any section */
  /* Dec 24: right only 1 in 3 → while under 55 % the clearer ones come first (forks, checks, two pieces or more) */
  var ez=accOf(/^how/,.4)<.55?function(r){return (r[5]>=2?1:0)+(/^(fork|chk|q|disc)$/.test(r[6])?1:0)}:function(){return 0};
  fresh.sort(function(a,b){return (ez(b)-ez(a))||(b[7]-a[7])||(Math.random()-.5)});   /* his real misses first */
  var hb=failedBack(/^how/),back=(window.HOWWIN||[]).filter(function(r){return hb[posKey(r[0])]}).slice(0,1);
  var list=back.concat(fresh).slice(0,N).sort(function(){return Math.random()-.5});if(!list.length){allSeen('hwT');return}
  cur.how={list:list,n:0,ok:0,total:list.length,t0:now(),times:[]};setBar(null,false);setBtns({});
  readyGate(t('hwT'),t('hwGate'),String(HOW_SEC),howNext)}
function howGain(g){return t(g>=5?'hwG5':g>=3?'hwG3':g>=2?'hwG2':'hwG1')}
/* v535 (his screenshot: the hint marked the rook on f1, and …Ne2+ wins the one on c1. "It showed me I could win something with that rook, but at the end the best
   move was to win the rook on c1"): …Nd4 threatens both; the bank only knew what falls against the best defence. r[16] = [san1, san2, square2, type2]
   (tools/howwin_two.py, 92 of 304): san2 wins the piece on square2, and when they save it the marked piece falls. Both are marked and both are named */
function howTwo(r){return r[16]&&r[16][2]?r[16]:null}
function howRings(r){var o={},w=howTwo(r);if(r[11])o[r[11]]='g';if(w)o[w[2]]='g';return o}
function howTag(r){try{var w2=howTwo(r),mm=function(x){return '<b class="mono">'+esc(x)+'</b>'};if(w2&&r[4][1]){var c2=new Chess(r[0]),me2=c2.turn(),dt=me2==='b'?'…':'';return t(w2[0]?'hwTwo':'hwTwo0',mm(dt+w2[1]),pcName(w2[3]),w2[2],mm(r[4][1]),w2[0]?mm(dt+w2[0]):'',pcName(r[12]),r[11])}
  var m=new Chess(r[0]).move(r[3][0]||r[4][0],{sloppy:true}),pc=m?pcName(m.piece):'';
  /* concrete first: what falls, and — when it is already attacked more than defended right after the move — the count */
  if(r[11]&&r[12]){var tg=pcName(r[12]);if(r[6]==='trap')return t('hwNoOut',tg,r[11]);if(r[6]!=='pile'&&r[6]!=='other')return t('hwTag_'+r[6],pc)+' '+t('hwFalls',tg,r[11]);if(r[13]>=1&&r[14]===0)return t('hwPile0',tg,r[11]);if(r[13]>r[14]&&r[13]>=2)return t(r[14]===1?'hwPile1':'hwPile',tg,r[11],r[13],r[14]);return t('hwTag_'+(r[6]==='pile'?'other':r[6]),pc)+' '+t('hwFalls',tg,r[11])}
  return t('hwTag_'+r[6],pc)}catch(e){return ''}}
function howHead(){var H=cur.how;return '<div class="op"><span class="counter">'+Math.min(H.n+1,H.total)+'/'+H.total+' · ✓ '+H.ok+'</span></div>'}
function howNext(){var H=cur.how;$('prompt').style.minHeight='';if(H.n>=H.total){howEnd();return}
  var r=H.list[H.n],fen=r[0],me=new Chess(fen).turn(),myPos=H.n;seenPuz('hw:'+fen);cur.gmv=r[10];
  anOff();cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('why').hidden=true;$('choices').hidden=true;
  dclkReady(HOW_SEC);$('prompt').innerHTML=howHead()+'<div class="bigq">&nbsp;</div>';
  var ls=r[2]||lastSanTo(r[1],fen),cl=function(x){return String(x).replace(/[+#]/g,'')},acc=r[3].map(cl);
  oppMoveIn(r[1],ls,fen,me==='b',function(){if(!cur||cur.how!==H||H.n!==myPos)return;B.arrows=[];
    $('prompt').innerHTML=howHead()+'<div class="bigq">'+(ls?'<span class="sfopp">'+t('sfOpp','<b class="mono">'+esc(noMate(ls))+'</b>')+'</span> ':'')+t('hwQ')+'</div>';slotMin();
    B.locked=false;var t1=now();
    /* Dec 24 (his numbers: 1 of 3 right since Dec 14, failing with nothing to hold on to): a wrong first try is not the end — the piece
       that falls is ringed and he gets a second try. It still counts as a miss; the point is that he FINDS it himself. */
    var pick=function(san,san2){if(cur.answered||cur.how!==H||H.n!==myPos)return;var oth=r[15]||{},eq=function(x){return !!x&&(oth[cl(x)]||0)>=r[5]},ok=!!san&&(acc.indexOf(cl(san))>=0||eq(san)),ok2=!!san2&&(acc.indexOf(cl(san2))>=0||eq(san2)),less=san&&oth[cl(san)],Jz=juz(fen),jv=function(x){var a=x&&Jz&&Jz.m[cl(x)];return typeof a==='number'&&a>=150?a:null},sf=jv(san2&&san2!=='—'?san2:san),sf1=jv(san);   /* v527: a move that keeps a clear advantage is said to be fine, only not the one that wins more */   /* Dec 25: another move that wins as much is right too; one that wins less is told what it wins */
      if(!ok&&san&&!H.two&&r[11]&&!(HOLD.k===posKey(fen)&&HOLD.n)){H.two=true;holdBump(fen);dclkPause();B.locked=true;B.onMove=null;$('fb').className='feedback bad';$('fb').innerHTML=(sf1!=null&&!less?'':'✗ ')+(less?t('hwLess','<b class="mono">'+esc(san)+'</b>',howGain(less)):sf1!=null?t('hwSoft','<b class="mono">'+esc(san)+'</b>'):t('hwTry2','<b class="mono">'+esc(san)+'</b>'));$('trBody').classList.add('answered');
        later(function(){if(cur.how!==H||H.n!==myPos)return;setBoard(fen,me==='b',ls,r[1]);B.rings=howRings(r);drawBoard();$('trBody').classList.remove('answered');$('fb').innerHTML='';
          $('prompt').innerHTML=howHead()+'<div class="bigq">'+t(howTwo(r)?'hwTry2Q2':'hwTry2Q')+'</div>';B.locked=false;B.onMove=function(m2){pick(san,m2.san)};
          dclkStart(HOW_SEC,function(){if(!cur||cur.how!==H||H.n!==myPos||cur.answered)return;pick(san,'—')})},less||sf1!=null?2200:900);return}
      dclkPause();B.locked=true;B.onMove=null;var sec=(now()-t1)/1000;H.n++;if(ok){H.ok++;H.times.push(sec)}(H.res=H.res||[]).push(ok);
      try{dlog('how',fen,ok,Math.round(sec),!san,san||'')}catch(e){}
      var best=r[4][0],ar=arrowFor(fen,ok?san:ok2?san2:best,'#2C8A57'),line=ok&&cl(san)!==cl(best)?[san]:ok2&&cl(san2)!==cl(best)?[san2]:r[4];
      var h=(ok?'✓ '+t('hwOk','<b class="mono">'+esc(san)+'</b>'):(sf!=null&&san?'':'✗ ')+(san?sf!=null?t('hwSoft2','<b class="mono">'+esc(san2&&san2!=='—'?san2:san)+'</b>',onlyEv(sf),'<b class="mono">'+esc(best)+'</b>',onlyEv(Jz.b)):t('hwBad','<b class="mono">'+esc(san)+'</b>','<b class="mono">'+esc(best)+'</b>'):t('hwTime','<b class="mono">'+esc(best)+'</b>')))
;
      if(H.two){if(ok2)h='✓ '+t('hwOk2','<b class="mono">'+esc(san2)+'</b>');h=h.replace(/^✗ /,'✗ ')}
      pauseReview(fen,line,ok||!!ok2,h,ar?[ar]:[],howNext,'',ok||ok2?undefined:0,{best:line.length>1||ok?line:r[4],his:ok?null:san,rings:howTwo(r)&&line===r[4]?howRings(r):null,why:(ok&&eq(san)||!ok&&ok2&&eq(san2)?t('hwMore','<b class="mono">'+esc(best)+'</b>'):howTwo(r)?howTag(r):howTag(r)+' '+t('hwWin',howGain(r[5])))});H.two=false};
    B.onMove=function(mv){pick(mv.san)};
    dclkStart(HOW_SEC,function(){if(!cur||cur.how!==H||H.n!==myPos||cur.answered)return;pick(null)})})}
function howEnd(){dclkStop();var H=cur.how;H.done=true;if(H.n>=3&&!cur.stopped)markW('hw');
  var sec=Math.round((now()-H.t0)/1000),st=howSt(),pct=H.total?H.ok/H.total:0,avg=H.times.length?H.times.reduce(function(a,b){return a+b},0)/H.times.length:0;
  st.runs++;addTot('how',H.ok);if(H.ok>st.best){st.best=H.ok;st.bestT=sec}st.h=(st.h||[]).concat([[today(),H.ok,H.total,Math.round(avg*10)/10]]).slice(-60);save();
  anOff();B.locked=true;B.onMove=null;$('choices').hidden=true;
  endPage({F:H,ok:H.ok,total:H.total,sec:sec,avg:avg,lines:[t(pct>=.7?'hwGood':'hwHard')]});
  itemDone(pct>=.7);setBtns({next:true})}
/* Dec 14 ("in a trade you usually have to make several moves for everything to work — let me play them all, the engine answers, maybe
   I confuse the next move; sometimes they don't take back and I freeze; some trades end in mate; and in-between moves — a check first,
   then you save or trade the piece — I don't see them"): Cuenta el cambio is now PLAYED OUT. He moves on the board (any move, not only
   captures), the phone engine answers (it may recapture, or decline and go elsewhere), and it goes on until the trade is over (no capture
   or check from either side), a mate, or 4 of his moves. Each move is judged like the rest of the app (same 1.5 s look before and after:
   the engine's move, or < 70 cp / 6 win-% lost); while he follows the stored line no engine is needed. Positions: TRADES (Lichess, "which
   capture") + in-between-move puzzles found in debiles.js (the opponent captures, the solution checks or captures elsewhere first and
   takes back on that square later — 292 of them, CC0). */
var IZP=null;
/* Dec 26: going through the ~5,000 puzzles for them froze the screen (4 s on a Mac) → tools/notas.js lists their ids ahead (window.IZSI) */
function izPool(){if(IZP)return IZP;IZP=[];var seen={},si=window.IZSI?new Set(IZSI.split(' ')):null;Object.keys(window.WEAKDB||{}).forEach(function(k){(WEAKDB[k]||[]).forEach(function(r){var id=r[0];if(seen[id]||(si&&!si.has(String(id))))return;seen[id]=1;
    var ms=String(r[2]).split(' ');if(ms.length<4||r[3]>1700)return;try{var c=new Chess(r[1]),m0=c.move(ms[0],{sloppy:true});if(!m0||!m0.captured)return;var X=m0.to,f1=c.fen(),m1=c.move(ms[1],{sloppy:true});
      if(!m1||m1.to===X||!(m1.san.indexOf('+')>=0||m1.captured))return;var later=false;for(var i=2;i<ms.length;i++){var m=c.move(ms[i],{sloppy:true});if(!m)break;if(i%2===1&&m.to===X&&m.captured)later=true}
      if(later)IZP.push({id:'iz:'+id,fen:f1,prev:r[1],last:m0.san,line:ms.slice(1),iz:1})}catch(e){}})});return IZP}
/* Dec 29, v521 ("Count the trade is hurting me: I get used to thinking that I win with trades… I lost 2 games because of a bad trade"). True about the
   exercise: in ALL its positions a capture won, and the question said "play the trade". Half of each round is now the other half (TRADENO,
   tools/trades_no.py): positions of his games where he captured or took back and it cost him the game's advantage; the right move is another one.
   Nothing says which half a position belongs to. (On average his trades did not get worse: 12.7 % of his captures were mistakes before Nov 20, 9 %
   since; the two games of that day were three trades played in 0-2 s) */
function seedNo(r){try{LV[r[0]]={s:r[8],pv:r[4].slice(),sd:1};[[r[4],r[8]],[r[7],r[9]]].forEach(function(q){var c=new Chess(r[0]);if(q[0]&&c.move(q[0][0],{sloppy:true}))LV[c.fen()]={s:-q[1],pv:q[0].slice(1),sd:1}})}catch(e){}}
/* like with like: a stored deep number before the move is never compared with the phone's quick look after it */
function sameLook(pf,fa,s){return LV[pf]&&LV[pf].sd&&!(LV[fa]&&LV[fa].sd)&&LVM[pf]&&LVM[pf].best!=null?LVM[pf].best:s}
function tnWhy(r){var me=new Chess(r[0]).turn(),M=function(z){return '<b class="mono">'+esc(z)+'</b>'},k=r[14][0];if(k==='h')return chessLinks(esc(tt(r[14][1])));if(k==='x')return t('tnWx',M(r[6]));if(k==='e')return t('tnWe',M(r[6]));
  var d=bal(anPlay(r[0],trimLine(r[0],r[4],me,1)),me)-bal(anPlay(r[0],trimLine(r[0],r[7],me,2)),me);   /* counted on the two lines he can step through */
  return d>=2?t('tnWm',M(r[6]),d,M(r[4][0])):t('onlyCmp',M(r[6]),onlyEv(r[9]),M(r[4][0]),onlyEv(r[8]))}
function loadTrade(){
  var N=(cur.it&&cur.it.n)||6,no=freshFirst((window.TRADENO||[]).map(function(r){return {id:'tn:'+r[0],fen:r[0],prev:r[1],last:r[2],no:r}}),function(x){return x.id}).slice(0,Math.round(N/2)),nIz=Math.round((N-no.length)*.4);
  var tr=freshFirst((window.TRADES||[]).filter(function(r){return r[2]<=1600}).map(function(r){return {id:'tr:'+r[0],fen:r[0],prev:r[3]||null,last:r[4]||null,line:String(r[1][0][2]).split(' ')}}).sort(function(){return Math.random()-.5}),function(x){return x.id});
  var iz=freshFirst(izPool().slice().sort(function(){return Math.random()-.5}),function(x){return x.id});
  var rows=no.concat(iz.slice(0,nIz),tr.slice(0,N-no.length-Math.min(nIz,iz.length))).sort(function(){return Math.random()-.5});
  cur.trade={list:rows,n:0,ok:0,total:rows.length,t0:now()};setBar(null,false);setBtns({});readyGate(t('trT'),t('trQ'),'45',tradeNext);
}
function tradeNext(){
  var T=cur.trade;if(T.n>=T.total){tradeEnd();return}
  var x=T.list[T.n],fen0=x.fen,me=new Chess(fen0).turn(),flip=me==='b',P={k:0,on:true,mine:0,hist:[],fen:fen0,done:false},bal0=bal(new Chess(fen0),me);seenPuz(x.id);
  /* v527: the exercise often starts right after they took something: taking back is "you get it back", not "you win a piece". And the bar uses the stored deep numbers */
  cur.trPre=x.prev?bal(new Chess(x.prev),me)-bal0:0;if(x.no)seedNo(x.no);
  anOff();cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';
  var ch=$('choices');ch.hidden=true;ch.innerHTML='';ch.classList.remove('grid','four');
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',t('trT'))+' <span class="counter">'+(T.n+1)+'/'+T.total+' · ✓ '+T.ok+'</span></div><div class="bigq">'+t('trPlay')+'</div>';
  var sg=function(v){return v>=50?t('trMate'):v<=-50?t('trMated'):v>0?'+'+v:v<0?String(v).replace('-','−'):'='};
  var dn=function(v){return v>0&&v===cur.trPre?t('trDoneB'):t('trDone',sg(v))};
  var finish=function(ok,h,arr,line,from,cmp){if(P.done)return;P.done=true;dclkPause();B.locked=true;B.onMove=null;T.n++;if(ok)T.ok++;(T.res=T.res||[]).push(ok);
    try{dlog('trade'+(x.no?':no':x.iz?':iz':''),fen0,ok,Math.round((now()-P.t0)/1000),0,P.hist.join(' '))}catch(e){}
    $('fb').className='feedback';$('fb').innerHTML='';
    /* Dec 15 ("when I complete it, it makes a move and then it returns"): a finished play-out stays on the position where the trade ended */
    pauseReview(from||fen0,line||P.hist,ok,h,arr||[],tradeNext,'',line?(cmp?(ok?1:0):null):P.hist.length,cmp)};
  /* a position where the trade he played in the game was wrong: one move decides it. san = what he played now (null = out of time) */
  var noEnd=function(ok,san){var r=x.no,M=function(z){return '<b class="mono">'+esc(z)+'</b>'},hs=sdSan(r[6]),same=san&&sdSan(san)===hs,bl=ok&&sdSan(san)!==sdSan(r[4][0])?[san]:r[4],w=tnWhy(r);
    finish(ok,ok?'✓ '+t('tnOk',M(san),M(r[6])):same?t('gamBadGame',M(san)):'✗ '+t('timeOut')+' '+t('trBest',M(r[4][0])),[arrowFor(fen0,r[6],'#B4202F'),arrowFor(fen0,bl[0],'#2C8A57')].filter(Boolean),bl,fen0,{best:bl,his:r[6],hisLine:r[7].slice(1),ea:r[9],eb:r[8],hisWhy:w,why:w,show:ok?0:1})};   /* a miss plays the trade first: it is what he has to see */
  var miss=function(fb4,san,pre,post){var bs=pre&&pre.pv&&pre.pv[0],ba=bs?arrowFor(fb4,bs,'#2C8A57'):null,bad=san?arrowFor(fb4,san,'#B4202F'):null;
    finish(false,'✗ '+(san?t('trMiss','<b class="mono">'+esc(san)+'</b>','<b class="mono">'+esc(bs||'?')+'</b>'):t('timeOut')+' '+t('trBest','<b class="mono">'+esc(bs||'?')+'</b>')),[bad,ba].filter(Boolean),pre&&pre.pv?pre.pv.slice(0,6):[],fb4,bs?{best:pre.pv.slice(0,6),his:san||null,hisLine:post&&post.pv,ea:post?-post.s:null,eb:pre.s}:null)};
  var turn=function(){if(P.done||cur.trade!==T)return;var f=P.fen;lvm(f);B.locked=false;
    var myPos=T.n,myK=P.mine;dclkStart(45,function(){if(P.done||cur.trade!==T||T.n!==myPos||P.mine!==myK)return;B.locked=true;B.onMove=null;if(x.no){noEnd(false,null);return}lv(f).then(function(pre){miss(f,null,pre)})});
    B.onMove=function(mv){if(P.done||cur.trade!==T)return;B.locked=true;B.onMove=null;dclkPause();var fb4=f,after=B.chess.fen(),san=mv.san,tact=!!(mv.captured||/[+#]/.test(san));
      if(x.no){P.hist.push(san);if(x.no[3].some(function(q){return sdSan(q)===sdSan(san)})){noEnd(true,san);return}if(sdSan(san)===sdSan(x.no[6])){noEnd(false,san);return}
        $('fb').className='feedback';$('fb').textContent=t('sysChk');liveBA(fb4,after).then(function(e){if(P.done||cur.trade!==T)return;$('fb').textContent='';if(e&&e.a!=null&&e.b!=null&&wp(e.a)>=wp(e.b)-6){noEnd(true,san);return}
          miss(fb4,san,{s:x.no[8],pv:x.no[4]},e&&e.a!=null?{s:-e.a,pv:e.pv}:null)});return}
      P.hist.push(san);var follow=P.on&&x.line[P.k]&&sameMove(fb4,san,x.line[P.k]);if(!follow)P.on=false;
      var go=function(pre,post){if(P.done)return;
        if(B.chess.in_checkmate()){finish(true,'✓ '+t('trDoneMate','<b class="mono">'+esc(san)+'</b>'));return}
        P.mine++;var rep=follow&&x.line[P.k+1]?x.line[P.k+1]:(post&&post.pv&&post.pv[0]);P.k+=2;
        if(!rep||B.chess.game_over()){var d0=bal(new Chess(after),me)-bal0;finish(true,'✓ '+dn(d0));return}
        var c2=new Chess(after),rm=c2.move(rep,{sloppy:true});if(!rm){finish(true,'✓ '+dn(bal(new Chess(after),me)-bal0));return}
        var fen2=c2.fen();P.hist.push(rm.san);dclkReady(45);
        oppMoveIn(after,rm.san,fen2,flip,function(){if(P.done||cur.trade!==T)return;P.fen=fen2;
          if(c2.in_checkmate()){finish(false,'✗ '+t('trGotMated','<b class="mono">'+esc(rm.san)+'</b>'));return}
          var rtact=!!(rm.captured||/[+#]/.test(rm.san)),d=bal(c2,me)-bal0;
          /* over when nothing is left hanging: no capture/check in their reply, nothing for him to take (SEE >= 1) and none of his
             pieces left to be taken (SEE >= 2) — else he plays on; a quiet reply after his capture = they declined the trade */
          var pend=false;if(!rtact){try{var fl=new Chess(flipTurn(fen2,me==='w'?'b':'w'));pend=oppThreats(c2).max>=1||(!fl.in_check()&&oppThreats(fl).max>=2)}catch(e){}}
          if(P.mine>=4||(!rtact&&!pend)){finish(true,'✓ '+dn(d));return}
          if(!rtact&&mv.captured){$('fb').className='feedback';$('fb').textContent=t('trDeclined')}else $('fb').innerHTML='';
          turn()})};
      if(follow&&x.line[P.k+1]){go(null,null);return}
      $('fb').className='feedback';$('fb').textContent='…';
      liveBA(fb4,after).then(function(x){return lv(fb4).then(function(pre){return [pre,x.a==null?null:{s:-x.a,pv:x.pv}]})}).then(function(R){if(P.done||cur.trade!==T)return;$('fb').textContent='';var pre=R[0],post=R[1];
        if(!pre||!post){go(pre,post);return}
        var sb=pre.s,sa=-post.s,ok=follow||(pre.pv&&pre.pv[0]&&sameMove(fb4,san,pre.pv[0]))||sb-sa<=70||wp(sb)-wp(sa)<6||(sb>=800&&sa>=600);
        if(!ok){miss(fb4,san,pre,post);return}go(pre,post)})};
  };
  dclkReady(45);setBoard(x.prev||fen0,flip);B.locked=true;P.t0=now();
  if(x.prev&&x.last)oppMoveIn(x.prev,x.last,fen0,flip,turn);else{setBoard(fen0,flip);turn()}
}
function tradeEnd(){dclkStop();
  if(cur.trade&&cur.trade.n>=3&&!cur.stopped)markW('trd');
  var T=cur.trade,sec=Math.round((now()-T.t0)/1000),s=S.drill.trade||(S.drill.trade={best:0,bestT:0,runs:0});s.runs++;addTot('trade',T.ok);if(T.ok>s.best){s.best=T.ok;s.bestT=sec}save();
  anOff();B.locked=true;B.onMove=null;T.done=true;$('choices').hidden=true;endPage({F:T,ok:T.ok,total:T.total,sec:sec});   /* Dec 4: the counting step is gone, so no 'cuentas bien 0/10' */itemDone(T.total>0&&T.ok>=T.total*.7);setBtns({next:true});
}
/* Dec 1 ("to leave it says Terminar twice, I don't know why; ending should be in the centre of the phone: when I tap Terminar, ask
   exercise or session — exercise = go to the next one, session = back to where the session started (the 6 weak spots, the opening…)"):
   Terminar opens a centred card: "Este ejercicio" (closes the running drill, its result is saved, next item) · "Toda la sesión" (saves and
   goes straight back to where it started — no summary card) · "Seguir aquí". */
/* Dec 26: a card he has already answered is not 'left unfinished' — Terminar used to send it to the end of the session again */
function drillOn(){var c=cur;return !!(c&&((c.bot&&!c.bot.over)||(c.rush&&!c.rush.ended)||(c.flash&&c.flash.n<c.flash.total)||(c.drill&&c.drill.n<c.drill.total)||(c.alarm&&!c.alarm.over)||['thr','def','game','calc','judge','conv','trade','safe','free','want','how','rit'].some(function(k){return c[k]&&!c[k].done})))}
function endRunningDrill(){if(cur){reBack();cur.stopped=drillOn()||!(cur.answered||cur.re)}if(cur&&cur.bot&&!cur.bot.over){botEnd(0,'stop');return true}if(cur&&cur.thr&&!cur.thr.done){cur.thr.total=cur.thr.n;thrEnd();return true}   /* Dec 2: a drill ended with Terminar is saved but never counts as done */
  if(cur.rush&&!cur.rush.ended){cur.rush.ended=true;cur.rush.stopped=true;cur.rush.tok++;rushEnd();return true}
  if(cur.flash&&cur.flash.n<cur.flash.total){anOff();cur.answered=false;B.onMove=null;B.onTap=null;cur.flash.stopped=true;cur.flash.total=cur.flash.n;flashNext();return true}
  if(cur.drill&&cur.drill.n<cur.drill.total){cur.drill.total=cur.drill.n;B.onTap=null;B.onMove=null;drillEnd();return true}
  if(cur.rit&&!cur.rit.done){cur.rit.done=true;dclkStop();return true}
  if(cur.def&&!cur.def.done){cur.def.total=cur.def.n;defEnd();return true}
  if(cur.game&&!cur.game.done){cur.game.total=cur.game.n;gameEnd();return true}
  if(cur.calc&&!cur.calc.done){cur.calc.total=cur.calc.n;calcEnd();return true}
  if(cur.judge&&!cur.judge.done){cur.judge.total=cur.judge.n;judgeEnd();return true}
  if(cur.conv&&!cur.conv.done){cur.conv.total=cur.conv.n;convEnd();return true}
  if(cur.trade&&!cur.trade.done){cur.trade.total=cur.trade.n;tradeEnd();return true}
  if(cur.safe&&!cur.safe.done){cur.safe.total=cur.safe.n;safeEnd();return true}
  if(cur.free&&!cur.free.done){cur.free.total=cur.free.n;freeEnd();return true}
  if(cur.want&&!cur.want.done){cur.want.total=cur.want.n;wantEnd();return true}
  if(cur.how&&!cur.how.done){cur.how.total=cur.how.n;howEnd();return true}
  if(cur.alarm&&!cur.alarm.over){alarmEnd('stop');return true}
  return false}
/* Dec 1, later ("Terminar is too general — it should be specific to each session"): the card names the exercise, the next one and where
   'end the session' goes */
function itemName(it){if(!it)return '';try{if(it.t==='rit')return t('ritT');if(it.t==='alarm'&&it.rh)return t('rhT');
  if(it.t==='review')return t('rvT');if(it.t==='gr'||it.t==='grend')return t('grT');
  if(it.t==='drill'&&it.f==='threat')return t(it.king?'ksT':'thT');
  if(it.t==='drill'){if(it.f==='safe')return it.k&&it.k!=='f'?t('mk_'+it.k):t('sfT');if(it.f==='free')return t('frT');if(it.f==='how')return t('hwT');if(it.f==='want')return t('wqT');if(it.f==='best')return it.only?t('onlyT'):t('bestT');if(it.f==='conv'||it.f==='keep')return t('kpT');var fd=fundById(it.f);return fd?tt(fd.t):t('finThis')}
  if(it.t==='mid')return it.g==='rk'?t('midRk'):t('finMid');
  if(it.t==='ptheory'||it.t==='sex'||it.t==='sq'){var sl=sLesson(it.id);return sl?tt(sl.t):t('sBtn')}
  if(it.t==='guess')return t('gsT');if(it.t==='mist')return t('miT');
  if(it.t==='sys'||it.t==='systh')return t('sysT');
  if(it.t==='gam'||it.t==='gplan')return gamTx(it.g,'t','gamT');
  if(it.t==='bot')return t('botT');if(it.t==='win')return t('winT');if(it.t==='keep')return t('kpT');if(it.t==='alarm')return t(it.look?'lkT':it.src==='bl'?'blT':it.src==='atq'?'aqT':'alT');
  if(it.t==='line'&&REP[it.op]&&REP[it.op].lines[it.i])return tt(REP[it.op].lines[it.i].name);
  var m={lpos:'finLpos',opun:'finOpun',card:'finCard',quiz:'finQuiz',puz:'finPuz',idea:'finIdea',name:'finName',plan:'finPlan',play:'finPlay'};
  if(it.t==='card'){var c=S.cards[it.id];return t(c&&c.kind==='punish'?'chPun':'finCard')}
  return m[it.t]?t(m[it.t]):t('finThis')}catch(e){return t('finThis')}}
function backName(b){b=b||'home';if(b==='home')return t('finHome');if(b==='weak')return t('weakBtn');if(b==='learn')return t('navLearn');if(b.indexOf('rep/')===0)return t('opT_'+b.slice(4));if(b==='rep')return t('navRep');return t('finHome')}
function finClose(){var f=$('finSheet');if(f)f.remove()}
function finNextItem(){finClose();if(EXP)expClose();closeItemTime();stopTimers();try{dclkStop()}catch(e){}try{if(cur)endRunningDrill()}catch(e){}
  /* Dec 2 ("if I press Terminar on an exercise it can't count"): an exercise left unfinished goes to the end of the session instead of
     being passed, so the session (and today's practice) is only complete when every exercise was really done */
  var it=X.items[X.i];
  /* Dec 14 ("if I reached 'Otra vez' I already did the exercise — I tried again, got tired and pressed Terminar"): a repeat he asked for
     (↺ Otra vez) is optional — Terminar just drops it, it never comes back at the end of the session */
  if(it&&it.again&&!it.open&&(!cur||!cur.answered||cur.stopped)){X.items.splice(X.i,1);if(X.src==='today'&&S.daily){S.daily.items=X.items.slice();save()}}
  else if(it&&(!cur||!(cur.answered||cur.re)||cur.stopped)){X.items.splice(X.i,1);X.items.push(it);if(X.src==='today'&&S.daily){S.daily.items=X.items.slice();save()}}else X.i++;
  hoyFill();saveDaily();renderItem()}
function finSession(){finClose();if(EXP)expClose();closeItemTime();stopTimers();try{dclkStop()}catch(e){}var ended=false;try{if(cur)ended=endRunningDrill()}catch(e){}
  var done=X.i+(cur&&(cur.answered||cur.re)&&!cur.stopped?1:0);   /* Dec 2: an exercise stopped with Terminar does not count */
  if((X.src==='today'&&S.daily)||X.src==='hoy'){X.i=done;hoyFill();saveDaily()}
  save();anOff();go(X.back||'home')}
$('bFinish').onclick=function(){
  if(!cur||!$('trEnd').hidden){if(EXP)expClose();closeItemTime();go(X.back||'home');return}
  if($('finSheet'))return;var last=X.i>=X.items.length-1&&!X.endless;
  var nx=null;for(var k=X.i+1;k<X.items.length;k++){if(!/theory$/.test(X.items[k].t)){nx=X.items[k];break}}
  var curN=itemName(X.items[X.i]),nxN=nx?itemName(nx):'';
  var d=document.createElement('div');d.id='finSheet';d.className='finsheet';
  d.innerHTML='<div class="fincard" role="dialog" aria-modal="true"><b>'+t('finQ')+'</b>'+(last?'':'<button class="btn" id="bFinNext" type="button"><span>'+t('finNextA',esc(curN))+'</span>'+(nxN?'<small>'+t('finNextB',esc(nxN))+'</small>':'')+'</button>')+
    '<button class="btn primary" id="bFinSess" type="button"><span>'+t('finSess')+'</span><small>'+t(X.src==='today'||X.src==='hoy'?'finBackToday':'finBack',esc(backName(X.back)))+'</small></button><button class="btn link" id="bFinStay" type="button">'+t('finStay')+'</button></div>';
  document.body.appendChild(d);
  if($('bFinNext'))$('bFinNext').onclick=finNextItem;$('bFinSess').onclick=finSession;$('bFinStay').onclick=finClose;
  d.onclick=function(e){if(e.target===d)finClose()};
};
function wStamp(){S.wdays=S.wdays||{};S.wdays[today()]=1;save()}
/* Dec 1 ("I don't train all my weak spots in a row; I do some during the day — tick the ones I did, then continue with the next one,
   and when all are done, 'one more'"): S.wdone = {date, k:{kind:1}} (synced); a kind is ticked when 3+ of its positions (or 3+ moves of
   a game) were played, wherever it was started */
/* v530 (Dec 31: "Habits always says one of three, I do it and it says two of three; I don't know what is left"): he had done all 203 free pieces of
   ¿Algo gratis?, so that drill only said "you did them all" and its tick — needed for ¿Qué puedes ganar? — could never come. A drill with no new
   positions is no longer part of the routine, and the rows name what is left */
function bankNew(k){if(k==='g')return !!window.FREE&&FREE.some(function(r){return r[2]==='g'&&!seenAny('fr:'+r[0])});
  if(k==='hw')return !!window.HOWWIN&&(HOWWIN.some(function(r){return !seenAny('hw:'+r[0])})||(function(){var b=failedBack(/^how/);return HOWWIN.some(function(r){return b[posKey(r[0])]})})());
  return k==='want'?!!window.WANT:k==='trd'?!!window.TRADES:true}
var W3P={look:['want','safe'],calc:['g','hw','trd']},W3D={want:'want',safe:'safe',g:'free',hw:'how',trd:'trade'};
function wLeft(k,dn){return (W3P[k]||[]).filter(function(p){return !dn[p]&&bankNew(p)})}
function wDone(){var w=S.wdone,k=w&&w.date===today()?Object.assign({},w.k||{}):{};   /* Dec 3: the row ticks are recomputed from their parts (a tick stored before ¿Qué responde él? existed said the row was done) */
  k.look=!wLeft('look',k).length;if(!k.play){var wh=(S.drill.win&&S.drill.win.h)||[];if(wh.some(function(r){return r[0]===today()&&r[1]===1}))k.play=1}   /* a game won today counts, even one finished before this fix */
  k.calc=!wLeft('calc',k).length;return k}
function markW(k){if(!k)return;if(!S.wdone||S.wdone.date!==today())S.wdone={date:today(),k:{}};S.wdone.k[k]=1;var K=S.wdone.k;if(!wLeft('look',K).length)K.look=1;if(!wLeft('calc',K).length)K.calc=1;wStamp()}   /* Dec 2: 'look' = safe + free, 'calc' = mates + trades */
/* Dec 2 ("I don't want more and more exercises — it takes longer and I get tired; maybe 2 or 3 can be condensed into one"): five exercises.
   ¿Está segura? mixes all the safety kinds (moved piece, unguarded piece, what their move attacked); Juega con alarma rotates its start:
   a winning position (keep the advantage), a level moment right before one of your blunders, a calm position. The old per-kind rows sit
   under "Más ejercicios". */
function wKinds(){return (window.SAFE?['look']:[]).concat(WEAKL.mnet||window.TRADES?['calc']:[]).concat(window.SAFE?['play']:[])}
/* Dec 2 ("if you can condense 4 into 2, better — I don't want to live in the app"): three rows. LOOK = the board scan after their move:
   is my move safe (¿Está segura?) + can I take something for free (¿Algo gratis?). CALC = see to the end: mate in 1 where the king looks
   free + long trades. PLAY = the alarm game. skip = leave out the half already ticked today. */
/* later the same day ("¿Algo gratis? and Cuenta el cambio are the same question — sometimes the trade is short, sometimes long"): LOOK = only
   your own move (is it safe?); CALC = what YOU can win: something free (short), a long trade, or a mate — free ×3, trade ×3, mate ×3. */
/* Dec 24 ("exercises, sections, amount and form — the optimal way, thinking of me"): the amount follows HIS last 30 answers of each drill —
   the total stays the same, but what he fails gets more positions and what he masters fewer (between a minimum and a maximum) */
function accOf(rx,d){var L=(S.dlog||[]).filter(function(e){return rx.test(e[1])}).slice(-30);return L.length>=8?L.filter(function(e){return e[3]}).length/L.length:d}
function share(total,P){var w=P.map(function(p){return Math.max(.12,1.05-accOf(p.rx,p.d))}),sm=w.reduce(function(a,b){return a+b},0),o={};P.forEach(function(p,i){o[p.k]=Math.max(p.min,Math.min(p.max,Math.round(total*w[i]/sm)))});return o}
/* row 1 = BEFORE you move, in the order of a real game: what does he want? (WANT) → is my move safe? */
function lookItems(skip){var dn=skip?wDone():{},o=[],n=share(18,[{k:'want',rx:/^wantj/,d:.7,min:8,max:10},{k:'safe',rx:/^safe/,d:.7,min:6,max:10}]);
  if(window.WANT&&!dn.want){o.push({t:'drill',f:'want',n:n.want})}
  if(!dn.safe){o.push({t:'drill',f:'safe',n:n.safe})}return o}
/* row 2 = what can I win? free → a move that wins → a trade */
function calcItems(skip){var dn=skip?wDone():{},o=[],fr=bankNew('g'),hw=bankNew('hw'),n=share(14,(fr?[{k:'free',rx:/^free/,d:.85,min:3,max:6}]:[]).concat(hw?[{k:'how',rx:/^how/,d:.4,min:4,max:7}]:[],[{k:'trade',rx:/^trade/,d:.75,min:3,max:6}]));
  if(fr&&!dn.g){o.push({t:'drill',f:'free',n:n.free})}if(hw&&!dn.hw){o.push({t:'drill',f:'how',n:n.how})}if(window.TRADES&&!dn.trd){o.push({t:'drill',f:'trade',n:n.trade})}return o}
function playItem(){   /* Dec 24: two level games for every won one — level games are where he loses the most points (39 %) */
  var r=(S.playRot||0)%4;S.playRot=(S.playRot||0)+1;save();if(r===3&&atqPool().length)return {t:'alarm',n:12,src:'atq'};   /* Dec 26: one in four starts right after an early attack of his own openings */
  return r===2?{t:'win'}:r===1&&window.BLPOOL&&BLPOOL.length?{t:'alarm',n:12,src:'bl'}:{t:'alarm',n:15}}
/* days he trained his repeated mistakes before the streak existed: 8+ positions of ¿Está segura? / ¿Algo gratis? / alarm / keep in the per-position log */
function seedWdays(){S.wdays=S.wdays||{};var per={};(S.dlog||[]).forEach(function(e){var k=String(e[1]||'');if(/^(safe|free|alarm|keep)/.test(k)){var d=dkey(new Date(e[0]));per[d]=(per[d]||0)+1}});
  Object.keys(per).forEach(function(d){if(per[d]>=8)S.wdays[d]=1})}
/* Scan: the thinking routine, one layer per tap */
function scanLayers(c){
  var me=c.turn(),opp=me==='w'?'b':'w',h=c.history({verbose:true}),L=[];
  /* 1. what does his last move attack? */
  var last=h[h.length-1],thr=[];
  if(last){var x;try{x=new Chess(flipTurn(c.fen(),opp))}catch(e){x=null}
    if(x)x.moves({square:last.to,verbose:true}).forEach(function(m){if(m.captured)thr.push({from:m.from,to:m.to,c:'#B4202F'})})}
  L.push({arr:thr,txt:thr.length?t('scan1',thr.map(function(a){return pcName(c.get(a.to).type)+' '+a.to}).join(', ')):t('scan1none')});
  /* 2. my checks, 3. my captures (free ones marked) */
  var ms=c.moves({verbose:true}),checks=ms.filter(function(m){return m.san.indexOf('+')>=0||m.san.indexOf('#')>=0}),caps=ms.filter(function(m){return m.captured});
  L.push({arr:checks.map(function(m){return {from:m.from,to:m.to,c:'#2B6CA3'}}),txt:checks.length?t('scan2',checks.map(function(m){return m.san}).join(', ')):t('scan2none')});
  L.push({arr:caps.map(function(m){return {from:m.from,to:m.to,c:'#F0B429'}}),txt:caps.length?t('scan3',caps.map(function(m){return m.san}).join(', ')):t('scan3none')});
  return L;
}
$('bScan').onclick=function(){if(!cur||cur.answered)return;var c=B.chess,L=scanLayers(c);cur.scan=((cur.scan||0)%L.length)+1;var l=L[cur.scan-1];
  B.arrows=l.arr;drawBoard();$('fb').className='feedback';$('fb').innerHTML='<b>'+cur.scan+'/3</b> '+l.txt};

/* ---------- learn: course of tactics, mates, endgames (+ strategy ideas) ---------- */
function lessonById(id){if(/^w_/.test(id))return weakL(id.slice(2));if(/^pt_/.test(id))return patById(id);return CURSO.lessons.filter(function(l){return l.id===id})[0]}
function techById(id){return CURSO.tech.filter(function(x){return x.id===id})[0]}
function puzSt(id){return S.puz[id]}
function lessonProg(l){var n=l.p.length,ok=l.p.filter(function(p){var s=S.puz[p.id];return s&&s.box>=1}).length;return {ok:ok,n:n,pct:n?ok/n:0}}
function curLesson(){return CURSO.lessons.filter(function(l){return lessonProg(l).pct<.6})[0]||CURSO.lessons[0]}
function lessonItems(l,max){
  /* Dec 6 ("I don't know if I'm repeating" — his data: 48 course puzzles he had SOLVED came back 2-3 times): a solved puzzle never comes
     back; only one he got wrong, and only after 3 days */
  var sn0=seenView(),old0=now()-3*864e5,due=l.p.filter(function(p){var s=S.puz[p.id];return s&&s.last===0&&(sn0[p.id]||0)<old0}),fresh=l.p.filter(function(p){return !S.puz[p.id]});
  /* too easy lately (>85% first try) -> start a little higher in the lesson; struggling stays on the easiest ones */
  var lp=(S.log||[]).filter(function(e){return e[1]==='puz'}).slice(-20),lr=lp.length>=10?lp.filter(function(e){return e[2]}).length/lp.length:0;
  /* Dec 15 (his data: 59 of his last 60 puzzles right — they no longer teach): above 95 % start halfway up the lesson */
  var sk=lr>.95?Math.floor(fresh.length/2):lr>.85?2:0;if(sk&&fresh.length>4)fresh=fresh.slice(sk).concat(fresh.slice(0,sk));
  var ps=fresh.concat(due).slice(0,max||8);   /* Nov 30 ("I stay on the same exercises"): new puzzles first, reviews only to fill */
  var o=[];if(!S.seenLesson[l.id])o.push({t:'theory',l:l.id});
  return o.concat(ps.map(function(p){return {t:'puz',l:l.id,id:p.id}}));
}
function reviewPuz(n){var o=[],sn=seenView(),old=now()-3*864e5;CURSO.lessons.forEach(function(l){l.p.forEach(function(p){var s=S.puz[p.id];if(s&&s.lapses&&(s.due||0)<=now()&&(sn[p.id]||0)<old)o.push({t:'puz',l:l.id,id:p.id})})});return o.slice(0,n)}
/* Dec 15: his map of plans (mapa.js) — status of each concept from the lessons that teach it; concepts with no lesson yet show their build order */
function pmRef(r){var k=r.split(':')[0],id=r.slice(k.length+1),o={ok:false,on:false,ex:true};try{
  if(k==='sp'){var L=sLesson(id);if(!L)o.ex=false;else{var p=sProg(L);o.ok=p.ok>=p.goal;o.on=p.ok>0||!!S.seenLesson[sSeen(id)]}}
  else if(k==='st'){if(!plansOf(id).length)o.ex=false;else{var q=planProg(id);o.ok=q.pct>=.6;o.on=q.ok>0}}
  else if(k==='tech'){var st=S.tech[id];o.ok=!!(st&&st.box>=2);o.on=!!st}
  else if(k==='l'){var l=lessonById(id);if(!l)o.ex=false;else{var lp=lessonProg(l);o.ok=lp.pct>=.6;o.on=lp.ok>0}}
  else if(k==='f'){var d=S.drill[id],tot=(d&&d.tot)||0;o.ok=tot>=(GOAL[id]||50);o.on=tot>0}}catch(e){o.ex=false}return o}
function pmItem(x){var rs=(x.r||[]).filter(function(r){return pmRef(r).ex});if(!rs.length)return {st:'soon',rs:rs};
  var ss=rs.map(pmRef);return {st:ss.every(function(o){return o.ok})?'ok':ss.some(function(o){return o.on||o.ok})?'due':'new',rs:rs,
    nx:rs.filter(function(r){return !pmRef(r).ok})[0]||rs[0]}}
function pmGo(r){var k=r.split(':')[0],id=r.slice(k.length+1);
  if(k==='sp')startSession(sItems(sLesson(id),true),'learn');
  else if(k==='st'){var it=stratItems(id,6);if(it.length<2)it=plansOf(id).slice(0,6).map(function(_,j){return {t:'plan',s:id,k:j}});startSession(it,'learn')}
  else if(k==='tech')startSession([{t:'play',id:id}],'learn');
  else if(k==='l'){var l=lessonById(id),it2=lessonItems(l,8);if(it2.length<2)it2=[{t:'theory',l:l.id}].concat(l.p.slice(0,8).map(function(p){return {t:'puz',l:l.id,id:p.id}}));startSession(it2,'learn')}
  else if(k==='f')startSession(fundItems(id),'learn')}
function pmHtml(){if(!window.PMAP)return '';var h='<div class="unit pmap"><h3>'+t('pmT')+'</h3>';
  PMAP.forEach(function(G){h+='<h4 class="pmg">'+esc(tt(G.g))+'</h4>';G.it.forEach(function(x){var s=pmItem(x),sub=esc(tt(x.q));
    if(s.st==='soon')sub=(x.b?t('pmBuild'):t('pmSoon',x.n))+' · '+sub;
    h+='<button class="lrow'+(s.st==='soon'?' pmsoon':'')+'"'+(s.nx?' data-pm="'+s.nx+'"':' disabled')+'><span class="dotst '+s.st+'"></span><span class="lname">'+esc(tt(x))+'<span class="small">'+sub+'</span></span></button>'})});
  return h+'</div>'}
function renderLearn(){
  try{renderCourse()}catch(e){}
  var hs=(window.SPLAN||[]).length?'<div class="unit"><h3>'+t('sUnit')+'</h3>'+SPLAN.map(function(L){var p=sProg(L);
    return '<button class="lrow" data-sp="'+L.id+'"><span class="dotst '+(p.ok>=p.goal?'ok':S.seenLesson[sSeen(L.id)]?'due':'new')+'"></span><span class="lname">'+esc(tt(L.t))+'<span class="small">'+p.ok+'/'+p.n+'</span><span class="bar2"><span style="width:'+Math.round(p.ok/Math.max(1,p.goal)*100)+'%"></span></span></span></button>'}).join('')+'</div>':'';
  var h=hs+'<div class="unit"><h3>'+t('unitFund')+'</h3>'+FUND.map(function(f){var sub;
    if(f.id==='quiz'){var k=QUIZ.filter(function(q){return S.quiz[q.id]&&S.quiz[q.id].box>=2}).length;sub=t('learned',k,QUIZ.length)}
    var pct=null;if(f.id!=='quiz'){var d=S.drill[f.id],g=GOAL[f.id]||50,tot=(d&&d.tot)||0;pct=Math.min(1,tot/g);
      sub=t('drillProg',Math.min(tot,g),g)+(d&&d.best?' · '+(f.id==='rush'?t('rushBest',d.best):t('bestWas2',d.best,mmss(d.bestT||0))):'')}
    var ok=f.id==='quiz'?QUIZ.filter(function(q){return S.quiz[q.id]&&S.quiz[q.id].box>=2}).length>=QUIZ.length*.7:pct>=1;
    return '<button class="lrow" data-f="'+f.id+'"><span class="dotst '+(ok?'ok':S.seenLesson['f_'+f.id]||pct?'due':'new')+'"></span><span class="lname">'+esc(tt(f.t))+'<span class="small">'+sub+'</span>'+(pct!=null?'<span class="bar2"><span style="width:'+Math.round(pct*100)+'%"></span></span>':'')+'</span></button>'}).join('')+'</div>';
  CURSO.units.forEach(function(u){
    h+='<div class="unit"><h3>'+esc(tt(u.t))+'</h3>';
    CURSO.lessons.filter(function(l){return l.unit===u.id}).forEach(function(l){var p=lessonProg(l);
      h+='<button class="lrow" data-l="'+l.id+'"><span class="dotst '+(p.ok===0?'new':p.pct>=.6?'ok':'due')+'"></span><span class="lname">'+esc(tt(l.t))+
        '<span class="small">'+t('puzN',p.ok,p.n)+'</span><span class="bar2"><span style="width:'+Math.round(p.pct*100)+'%"></span></span></span></button>'});
    if(u.id==='end')CURSO.tech.forEach(function(x){var s=S.tech[x.id];
      h+='<button class="lrow" data-tech="'+x.id+'"><span class="dotst '+(!s?'new':s.box>=2?'ok':'due')+'"></span><span class="lname">'+esc(tt(x.t))+'<span class="small">'+t('techVs')+'</span></span></button>'});
    h+='</div>';
  });
  h+='<div class="unit"><h3>'+t('unitStrat')+'</h3>'+STRAT.filter(function(x){return plansOf(x.id).length}).map(function(x){var p=planProg(x.id);
    return '<button class="lrow" data-s="'+x.id+'"><span class="dotst '+(p.ok===0?'new':p.pct>=.6?'ok':'due')+'"></span><span class="lname">'+esc(tt(x.t))+'<span class="small">'+t('planN',p.ok,p.n)+'</span><span class="bar2"><span style="width:'+Math.round(p.pct*100)+'%"></span></span></span></button>'}).join('');
  var vk=VOCAB.filter(function(q){return S.quiz[q.id]&&S.quiz[q.id].box>=2}).length;
  h+='<button class="lrow" data-vocab="1"><span class="dotst '+(vk>=VOCAB.length*.7?'ok':vk?'due':'new')+'"></span><span class="lname">'+t('vocabT')+'<span class="small">'+t('learned',vk,VOCAB.length)+'</span></span></button></div>';
  h+='<div class="unit"><h3>'+t('unitIdeas')+'</h3>'+IDEAS.map(function(x,i){var s=S.ideas[x.id];return '<button class="lrow" data-i="'+i+'"><span class="dotst '+(!s?'new':s.box>=2?'ok':'due')+'"></span><span class="lname">'+esc(tt(x.t))+'<span class="small">'+esc(tt(x.body)[0])+'</span></span></button>'}).join('')+'</div>';
  h=pmHtml()+h;if(FOLD['L:0']===undefined)FOLD['L:0']=true;   /* the map opens by default */
  $('learnList').innerHTML=h;
  /* Nov 25 ("I have to go down a lot; not everything has to be shown at first"): every unit shows only its title + how many are done; tap to open */
  $('learnList').querySelectorAll('.unit').forEach(function(u,k){var h3=u.querySelector('h3');if(!h3)return;var rows=[].slice.call(u.children).filter(function(x){return x!==h3}),
      n=u.querySelectorAll('.lrow').length,ok=u.querySelectorAll('.lrow .dotst.ok').length,key='L:'+k,box=document.createElement('div');box.className='plines';box.hidden=!FOLD[key];
    rows.forEach(function(x){box.appendChild(x)});u.appendChild(box);
    var b=document.createElement('button');b.type='button';b.className='uhead';b.setAttribute('data-tg',key);b.innerHTML='<span>'+h3.innerHTML+'</span><span class="small">'+ok+'/'+n+' <span class="chev">'+(FOLD[key]?'▴':'▾')+'</span></span>';h3.replaceWith(b)});
  foldWire($('learnList'));
  $('learnList').querySelectorAll('[data-l]').forEach(function(b){b.onclick=function(){var l=lessonById(b.getAttribute('data-l'));var it=lessonItems(l,8);if(it.length<2)it=[{t:'theory',l:l.id}].concat(l.p.slice(0,8).map(function(p){return {t:'puz',l:l.id,id:p.id}}));startSession(it,'learn')}});
  $('learnList').querySelectorAll('[data-pm]').forEach(function(b){b.onclick=function(){pmGo(b.getAttribute('data-pm'))}});
  $('learnList').querySelectorAll('[data-sp]').forEach(function(b){b.onclick=function(){startSession(sItems(sLesson(b.getAttribute('data-sp')),true),'learn')}});
  $('learnList').querySelectorAll('[data-f]').forEach(function(b){b.onclick=function(){startSession(fundItems(b.getAttribute('data-f')),'learn')}});
  $('learnList').querySelectorAll('[data-s]').forEach(function(b){b.onclick=function(){var id=b.getAttribute('data-s'),it=stratItems(id,6);if(it.length<2)it=plansOf(id).slice(0,6).map(function(_,k){return {t:'plan',s:id,k:k}});startSession(it,'learn')}});
  $('learnList').querySelectorAll('[data-vocab]').forEach(function(b){b.onclick=function(){var qs=VOCAB.filter(function(q){var s=S.quiz[q.id];return !s||(s.due||0)<=now()});if(qs.length<3)qs=VOCAB.slice();startSession(qs.slice(0,8).map(function(q){return {t:'quiz',id:q.id}}),'learn')}});
  $('learnList').querySelectorAll('[data-tech]').forEach(function(b){b.onclick=function(){startSession([{t:'play',id:b.getAttribute('data-tech')}],'learn')}});
  $('learnList').querySelectorAll('[data-i]').forEach(function(b){b.onclick=function(){startSession([{t:'idea',id:IDEAS[+b.getAttribute('data-i')].id}],'learn')}});
}
/* Dec 25 (his screenshot of a pattern: two arrows over a still board — "if you are going to explain it to me, let me SEE the explanation"):
   an explanation with an example is PLAYED on the board, one step at a time. T = {fen (before their last move, or the position when m0 is
   false), m:[SAN…], m0: the first move is theirs and slides in by itself, flip, s:[{n: plies on the board, h: the sentence, r: rings,
   a: arrows}]}. ▶ and the big «Siguiente» both go to the next step (the pieces slide, with sound); only after the last step does Siguiente
   leave the lesson. ◀ goes back. Before the first move of ours the board is terracotta (the position); while the example is played, green */
function thMarks(r){var o={};(r?r.split(','):[]).forEach(function(q){var x=q.trim().split(' ');if(x[0])o[x[0]]=x[1]==='r'?'r':'g'});return o}
function thArrows(a){return (a?a.split(','):[]).map(function(q){var x=q.trim().split(' ');return {from:x[0],to:x[1],c:x[2]==='r'?'#B4202F':'#2C8A57'}})}
function thPlay(title,T){var C=cur,F=[T.fen],i=0,ply=0,busy=false,c=new Chess(T.fen),St=T.s,b0=T.m0?1:0;T.m.forEach(function(x){if(c.move(x,{sloppy:true}))F.push(c.fen())});
  $('prompt').innerHTML='<div class="bigq">'+esc(title)+'</div>';$('trBody').classList.add('answered');cur.answered=true;$('fb').className='feedback';$('fb').innerHTML='<b class="slotT">'+esc(title)+'</b>';
  var board=function(n){ply=n;B.tk=n>b0?'line':false;setBoard(F[n],T.flip,n?T.m[n-1]:null,n?F[n-1]:null);B.tk=null;B.locked=true};
  var paint=function(){var x=St[i];B.rings=typeof x.r==='string'?thMarks(x.r):x.r||{};B.arrows=thArrows(x.a);drawBoard();text()};
  var text=function(){var g=$('guide'),last=i>=St.length-1;g.innerHTML='<div class="gnav"><button class="btn" id="gPrev" type="button"'+(i?'':' disabled')+'>◀</button><button class="btn" id="gNext" type="button"'+(last?' disabled':'')+'>▶</button></div>'+(/class="gtxt/.test(St[i].h)?St[i].h:'<div class="gtxt gth"><div class="lsbody">'+St[i].h+'</div></div>');
    g.hidden=false;$('gPrev').onclick=back;$('gNext').onclick=function(){fwd()};try{fitGuide()}catch(e){}};
  var slide=function(to,done){if(cur!==C)return;if(ply>=to){done();return}var m=new Chess(F[ply]).move(T.m[ply],{sloppy:true});if(!m){board(to);done();return}
    B.rings={};B.arrows=[];B.marks={};tone(ply>=b0?'line':false);drawBoard();var tok=(B.animTok=(B.animTok||0)+1);
    animSq(m.from,m.to,0,function(){if(cur!==C||B.animTok!==tok||EXP){busy=false;return}board(ply+1);snd(sndFor(m));if(ply<to)later(function(){slide(to,done)},420);else done()})};
  var fwd=function(){if(busy)return true;if(i>=St.length-1)return false;i++;busy=true;slide(St[i].n,function(){busy=false;paint()});return true};
  var back=function(){if(busy||!i)return;i--;if(ply!==St[i].n)board(St[i].n);paint()};
  cur.thNext=fwd;$('s-train').classList.add('thpg');setBtns({next:true});B.locked=true;
  board(0);if(b0){busy=true;$('guide').hidden=true;later(function(){slide(1,function(){busy=false;paint()})},650)}else paint()}
/* the steps of a lesson's example, made from its text and its moves: the idea first, then one sentence per move, then the rest of the text */
function thSteps(fen,m,m0,me,L){var c=new Chess(fen),s=[],b0=null,pt=null;if(m0){var q=c.move(m[0],{sloppy:true});pt=q&&q.captured?q.to:null}b0=bal(c,me);s.push({n:m0?1:0,h:L[0]||''});
  for(var k=m0?1:0;k<m.length;k++){var before=new Chess(c.fen()),pf=c.fen().split(' '),mv=c.move(m[k],{sloppy:true});if(!mv)break;var st;try{st=guideStep(before,mv,c,me,pt)}catch(e){st={ic:'·',txt:'',badges:{},rings:{},who:mv.color===me?'me':'op'}}
    pt=mv.captured?mv.to:null;var end=k===m.length-1,md=bal(c,me)-b0,me2=md;if(end&&!c.in_checkmate()){try{var pm=padPv(fen,m),cx=new Chess(fen);pm.forEach(function(x){cx.move(x,{sloppy:true})});me2=bal(cx,me)-b0}catch(e){}}   /* a recapture still to come is counted before saying what he wins */
    var res=end&&!c.in_checkmate()&&me2>=1?t('gResWin',matTxt(me2)):'';s.push({n:k+1,h:coachHTML(st,pf[5]+(pf[1]==='w'?'. ':'… ')+mv.san,md,res,''),r:st.rings})}
  L.slice(1).forEach(function(x){s.push({n:s[s.length-1].n,h:x})});return s}
/* theory = one idea, big (Nov 19, "think of me as a lazy kid"): the first sentence; the rest folded under "Más" */
function theoryPoints(body){return tt(body).map(function(x){return esc(String(x)).replace(/^\s*[💡🧭]\s*/u,'')})}
function loadTheory(l){
  S.seenLesson[l.id]=1;if(/^pt_/.test(l.id))S.seenLesson['xp_'+l.id]=1;save();   /* xp_ = the played explanation (Dec 25): the pattern he is on shows it once more */
setBar(null,false);
  var p=l.p[0];var c=new Chess(p.fen);c.move(p.m[0],{sloppy:true});var me=c.turn();
  var X0=/^pt_/.test(l.id)&&window.PATX&&PATX[l.id],flip=me==='b';   /* a pattern has its own example with hand-written steps (tools/patx.py) */
  if(X0)thPlay(tt(l.t),{fen:X0.fen,m:X0.m,m0:1,flip:X0.flip,s:X0.s.map(function(x){return {n:x[0],h:chessLinks(esc(LANG==='es'?x[1]:x[2])),r:x[3],a:x[4]}})});
  else thPlay(tt(l.t),{fen:p.fen,m:p.m,m0:1,flip:flip,s:thSteps(p.fen,p.m,true,me,theoryPoints(l.body))});
}
function lessonUnit(l){if(l.cat){var pc=patCat(l.cat);if(pc)return pc.t}var u=CURSO.units.filter(function(u){return u.id===l.unit})[0];return u?u.t:{es:'Puntos débiles',en:'Weak spots'}}   /* weak-bank lessons (w_*) have no unit */
/* puzzle: FEN is before the opponent's move; m[0] is played automatically, then you alternate */
function loadPuz(l,p){
  seenPuz(p.id);
  var c=new Chess(p.fen),me=c.turn()==='w'?'b':'w';cur.puz={l:l,p:p,ply:0,me:me};
  setBoard(p.fen,me==='b');setBar(null,false);B.locked=true;
  /* Nov 20: outside Aprender the theme is hidden until he answers ("if you tell me it's a mate I stop looking at the position") */
  var showTheme=(X.src==='learn'||X.src==='pat')&&!/^w_/.test(l.id);cur.puzHidden=!showTheme;
  $('prompt').innerHTML='<div class="op">'+kindPill('puz',sideTxt(me))+(showTheme?' <b class="pth">'+esc(tt(l.t))+'</b>':'')+'</div>'+t('puzQ')+(showTheme?' <span class="small">'+t('puzRating',p.r)+'</span>':'');
  setBtns({scan:true,hint:true,show:true});B.onMove=onPuzMove;
  later(function(){puzOpp()},600);
}
/* Dec 26: «Respuesta» tapped while the opponent's move was still sliding in → both played the same move and the solution broke off. Now the
   solution waits for that move to land (P.then); once it runs (P.sol), a reply still waiting is dropped, the solution plays it */
function puzOpp(){var P=cur.puz,c0=cur,mm=null;if(!P||P.sol)return;try{mm=new Chess(B.chess.fen()).move(P.p.m[P.ply],{sloppy:true})}catch(e){}if(mm&&!P.slid){P.slid=1;B.locked=true;var tk=B.animTok;animSq(mm.from,mm.to,0,function(){if(cur!==c0||cur.puz!==P||B.animTok!==tk)return;puzOpp();snd(sndFor(mm))});return}P.slid=0;   /* Dec 21: the opponent's move slides in */
  var fen=B.chess.fen(),m=B.chess.move(P.p.m[P.ply],{sloppy:true});if(m){B.marks={};B.marks[m.from]='last';B.marks[m.to]='last'}P.ply++;drawBoard();
  if(P.then){var f=P.then;P.then=null;f();return}
  if(P.ply>=P.p.m.length){puzSolved();return}B.locked=false;dclkTurn();cur.fen=B.chess.fen()}
function onPuzMove(mv){
  var P=cur.puz,want=P.p.m[P.ply];B.locked=true;
  var ok=mv.san===want||(P.ply===P.p.m.length-1&&B.chess.in_checkmate());
  if(ok){B.marks[mv.to]='ok';drawBoard();P.ply++;$('fb').className='feedback good';$('fb').innerHTML=t('puzGood');
    if(P.ply>=P.p.m.length){puzSolved();return}later(puzOpp,500);return}
  cur.first=false;cur.miss=(cur.miss||0)+1;B.marks[mv.to]='bad';drawBoard();$('fb').className='feedback bad';
  var fBad=B.chess.fen(),me=P.me,miss=cur.miss;$('guide').hidden=true;$('fb').innerHTML='✗ '+t(miss>=2?'puzWrong2':'puzWrong1','<span class="mono">'+esc(mv.san)+'</span>');
  /* teacher: why that move does not work (quick engine look) */
  /* Dec 2 (his screenshot: after a wrong try the board went back to BEFORE the opponent's move and he could only move Black's pieces): this
     callback used to undo/redo on the live board; when the engine answered after the 0.9 s take-back below, it undid the opponent's move.
     The position before the wrong move is read now, and the board is never touched here. */
  B.chess.undo();var f0b=B.chess.fen();B.chess.move(mv.san,{sloppy:true});
  analyse(fBad,600).then(function(r){if(!r||!cur.puz||cur.puz!==P||cur.answered)return;
    var tb=teachBad(f0b,mv.san,r.pv,me);if(tb){var x=esFix(tb.txt.charAt(0).toUpperCase()+tb.txt.slice(1));guideNote(x);try{fitGuide()}catch(e){}}});   /* Dec 24: the verdict above the board, the why under it (it was one long text in tiny letters) */
  later(function(){if(cur.puz!==P||B.chess.fen()!==fBad)return;B.pre=null;B.chess.undo();var f0=B.chess.fen();B.marks={};if(miss>=2){var a=arrowFor(f0,want,'#F0B429');if(a)B.marks[a.from]='hint'}drawBoard();if(miss===SHOW_N)setBtns({scan:true,hint:true,show:true});B.locked=false},900);
}
function puzSolved(){
  var P=cur.puz,s=S.puz[P.p.id]||(S.puz[P.p.id]={box:0,due:0});gradeObj(s,cur.first);if(!cur.re){if(cur.first)s.first1=1;try{patAfter(cur.first)}catch(e){}}
  $('fb').className='feedback '+(cur.first?'good':'bad');$('fb').innerHTML=cur.first?'✓ '+t('puzDone'):t('puzDoneLate');if(cur.puzHidden)$('fb').innerHTML+=' <span class="small">'+t('puzWas',esc(tt(P.l.t)))+'</span>';
  var c=new Chess(P.p.fen);c.move(P.p.m[0],{sloppy:true});var f1=c.fen(),sol=P.p.m.slice(1);
  var r=outcome(f1,sol,P.me,sol.length);
  var w=['<b>'+esc(tt(P.l.t))+':</b> '+esc(tt(P.l.body)[0]),fold(t('stStep'),story(f1,sol,P.me,8))];
  showWhy(w);cur.goodLine=sol;cur.anPath=function(){return {start:P.p.fen,moves:P.p.m,i:P.p.m.length,base:1,own:P.shown||null}};itemDone(cur.first);setBtns({next:true,good:true});
}
/* endgame technique: play it out against Stockfish */
function loadPlay(x){
  var me=new Chess(x.fen).turn();cur.play={x:x,me:me,n:0,over:false};
  setBoard(x.fen,me==='b');setBar(null,false);
  $('prompt').innerHTML='<div class="op">'+kindPill('idea',t('techVs'))+'</div><h3 class="ideaT">'+esc(tt(x.t))+'</h3><ul class="ideaB">'+tt(x.body).map(function(y){return '<li>'+esc(y)+'</li>'}).join('')+'</ul><p><b>'+t('goal_'+x.goal,x.limit)+'</b> <span class="counter" id="playN"></span></p>';
  B.locked=false;B.onMove=onPlayMove;setBtns({hint:true,retry:true});playCount();Engine.init();
}
function playCount(){var P=cur.play;var el=$('playN');if(el)el.textContent=t('movesLeft',Math.max(0,P.x.limit-P.n))}
function playEnd(ok,msg){var P=cur.play;P.over=true;B.locked=true;var s=S.tech[P.x.id]||(S.tech[P.x.id]={box:0,due:0});gradeObj(s,ok);
  $('fb').className='feedback '+(ok?'good':'bad');$('fb').innerHTML=msg;var hs=B.chess.history();cur.anPath=function(){return {start:P.x.fen,moves:hs,base:0}};itemDone(ok);setBtns({next:true,retry:true})}
function onPlayMove(mv){
  var P=cur.play;if(P.over)return;B.locked=true;P.n++;playCount();var c=B.chess,g=P.x.goal;
  if(c.in_checkmate()){playEnd(g==='mate',g==='mate'?t('playMate'):t('playLost'));return}
  if(c.in_stalemate()){playEnd(false,t('playStale'));return}
  if(g==='promote'&&mv.promotion){playEnd(true,t('playPromo'));return}
  if(c.insufficient_material()&&g!=='hold'){playEnd(false,t('playDrawn'));return}
  $('fb').className='feedback';$('fb').textContent=t('thinking');
  analyse(c.fen(),500).then(function(r){
    if(!cur||cur.play!==P||P.over)return;var san=r&&r.pv[0];if(!san){playEnd(false,t('noEngine'));return}
    $('fb').textContent='';oppGo(san,function(){return cur&&cur.play===P&&!P.over},function(m){if(!m){playEnd(false,t('noEngine'));return}
    if(c.in_checkmate()){playEnd(false,t('playLost'));return}
    if(c.in_stalemate()||c.insufficient_material()){playEnd(g==='hold',g==='hold'?t('playHeld'):t('playDrawn'));return}
    if(g==='hold'&&m.promotion){playEnd(false,t('playPromoted'));return}
    if(g!=='hold'&&(m.captured==='q'||m.captured==='r'&&P.x.id==='kr'||m.captured==='p'&&g==='promote')){playEnd(false,t('playLostMat'));return}
    if(P.n>=P.x.limit){playEnd(g==='hold',g==='hold'?t('playHeld'):t('playOut'));return}
    B.locked=false});
  });
}
$('bRetry').onclick=function(){if(cur&&cur.retryFn){cur.retryFn();return}if(cur&&cur.play){anOff();cur.answered=false;cur.first=false;$('fb').innerHTML='';$('why').hidden=true;loadPlay(cur.play.x)}};

/* ---------- sync new games from Chess.com (the ↻ button) ---------- */
function lastGameDate(){var d=0;Object.keys(S.games).forEach(function(k){var g=S.games[k];if((g.date||0)>d)d=g.date});return d}
/* 1) save every new game (rating, result) immediately, 2) official rating from /stats, 3) analyse pending games in the background (resumable) */
var SYN={on:0,ck:0,err:0},PENDRUN=false;
function syncGames(){
  if(SYN.on&&now()-SYN.on<3e4)return;var me_=SYN.on=now(),user=(S.user||'Esmithco').toLowerCase();S.pend=S.pend||{};$('bSync').disabled=true;eloFetch();if(!$('s-home').hidden)renderHStats();
  var since=lastGameDate(),sd=new Date((since||0)*1000),key=sd.getUTCFullYear()*100+sd.getUTCMonth()+1;
  status('fetch',1,1);
  fetch('https://api.chess.com/pub/player/'+encodeURIComponent(user)+'/games/archives').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(a){
    var urls=(a.archives||[]).filter(function(u){var m=u.match(/(\d{4})\/(\d{2})$/);return m&&(+m[1]*100+ +m[2])>=key});if(!since)urls=urls.slice(-3);
    var out=[],i=0;return new Promise(function(res,rej){(function next(){if(i>=urls.length){res(out);return}status('fetch',i+1,urls.length);
      fetch(urls[i++]).then(function(r){return r.json()}).then(function(j){(j.games||[]).forEach(function(g){if(g.rules==='chess'&&g.pgn)out.push(g)});next()}).catch(rej)})()})
  }).then(function(games){if(SYN.on!==me_)return;var added=0;
    games.forEach(function(g){var side=g.white.username.toLowerCase()===user?'w':'b',me=side==='w'?g.white:g.black;
      var tq=function(){if(g.time_class!=='rapid'||!(g.end_time>((window.MYERR&&MYERR.to)||0)))return;var sv2=movesOf(g.pgn);if(sv2){S.tq=S.tq||{};S.tq[g.url]=sv2;try{S.tqk=S.tqk||{};S.tqk[g.url]=pgnClk(g.pgn).map(Math.round)}catch(e){}}};
      var old=S.games[g.url];if(old&&!old.mk&&!(S.tq&&S.tq[g.url]))tq();if(old){if(old.r==='L'&&old.op&&!old.full&&!S.pend[g.url]&&now()/1000-(old.date||0)<7*86400){var sv=movesOf(g.pgn);if(sv){S.pend[g.url]=sv;added++}}return}var sans=movesOf(g.pgn);
      S.games[g.url]={id:g.url,white:g.white.username,black:g.black.username,date:g.end_time,opening:openingName(g.eco),side:side,r:resultCode(me.result),how:me.result,rt:me.rating,tc:g.time_class,src:'app',op:0};tq();
      if(sans){S.games[g.url].pl=sans.length;try{var pck=pgnClk(g.pgn);if(pck.length>49)S.games[g.url].ck=side==='w'?[Math.round(pck[48]),Math.round(pck[49])]:[Math.round(pck[49]),Math.round(pck[48])]}catch(e){}S.pend[g.url]=sans;if(g.time_class==='rapid'&&S.games[g.url].r==='L')S.games[g.url].ls=sans.slice(0,44).join(' ');   /* the bot's 'Me ganaron así' */
        try{S.games[g.url].os=osClassify(sans,side)}catch(e){}}added++});
    S.lastSync=S.syncAt=now();save();SYN.on=0;$('bSync').disabled=running;
    if(!$('s-home').hidden)renderHome();if(!$('s-progress').hidden)renderProgress();
    status(added?'added':'upToDate',added);if(added&&PENDRUN)stopFlag=true;   /* a new game goes before the cards that are being analysed (they go on afterwards) */
    later2(function(){syncNext(added?0:99)},added?800:300);   /* Dec 28: his newest game first — its decisive moment opens the next session */
  }).catch(function(){if(SYN.on!==me_)return;SYN.on=0;$('bSync').disabled=running;status('fail');if(!$('s-home').hidden)renderHStats()});
}
function syncNext(n){if(running&&n<40){setTimeout(function(){syncNext(n+1)},500);return}trackNew(analyzePending)}
/* Dec 28, night ("the Elo is not refreshing well, and I don't know what else"). What was wrong: the rating was saved but the home was not drawn again;
   an old saved rating won over a newer game; Chess.com publishes a game 5 to 15+ min after it ends and the app asked only once, on opening; another
   device's sync (lastSync travels in the cloud copy) made this one skip its own; and while games were being analysed it did not look for new ones.
   eloFetch = the small /stats call: it keeps the newest rating (d = date of the game it belongs to, never goes back to an older copy) and, when
   Chess.com already knows a rapid game that is not here, asks for the games. eloTick asks every 2 min while the home or Progreso is on screen
   (10 min after an error: Chess.com challenges whoever asks too often); a tap on the Elo asks at once. */
function lastRapid(){var b=null;Object.keys(S.games||{}).forEach(function(k){var g=S.games[k];if(g.rt&&(!g.tc||g.tc==='rapid')&&(!b||(g.date||0)>(b.date||0)))b=g});return b}
function eloNow(){var g=lastRapid(),R=S.rating;if(R&&R.rapid&&(!g||(R.d||0)>=(g.date||0)))return {v:R.rapid,d:R.d||0};return g?{v:g.rt,d:g.date||0}:{v:0,d:0}}
function eloShow(){if(!$('s-home').hidden)renderHStats();if(!$('s-progress').hidden)renderProgress()}
function eloFetch(){SYN.ck=now();SYN.err=0;
  return fetch('https://api.chess.com/pub/player/'+encodeURIComponent((S.user||'Esmithco').toLowerCase())+'/stats',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(st){var r=st.chess_rapid;
    if(!r||!r.last)return;var o=S.rating||{},nw=(r.last.date||0)>=(o.d||0);S.rating={rapid:nw?r.last.rating:o.rapid,best:Math.max(r.best?r.best.rating:0,o.best||0)||null,d:nw?r.last.date:o.d,at:now()};save();eloShow();
    var g=lastRapid();return (S.rating.d||0)>((g&&g.date)||0)}).catch(function(){SYN.err=1;eloShow()})}
function eloTick(){if(document.hidden||($('s-home').hidden&&$('s-progress').hidden)||SYN.on&&now()-SYN.on<3e4||!SYN.on&&now()-(SYN.ck||0)<(SYN.err?6e5:12e4))return;
  if(SYN.on){SYN.on=0;$('bSync').disabled=running;S.syncAt=0}   /* an answer that never came (the iPhone cut it): ask again */
  if(now()-(S.syncAt||0)>6e5){syncGames();return}eloFetch().then(function(more){if(more)syncGames()})}
setInterval(eloTick,15000);window.addEventListener('hashchange',function(){setTimeout(eloTick,400)});
/* ---------- weekly tracking of his repeated mistakes (Nov 28: "is the app helping me?" — the proof is fewer of them in REAL games) ----------
   Every rapid game after the offline scan (MYERR.to) is queued (S.tq[url] = moves, local only) and, while the app is idle, analysed
   move by move (0.6 s per position) with the rule of tools/myerr.py: a big mistake = from >= -3, a drop >= 2 pawns, landing < +1.5;
   kinds i/d/m/f/mate (mkKind) plus w = from >= +3 to <= +1. Result: S.games[url].mk = {n,i,d,m,f,w,mate} (synced with the games).
   Weeks = MYERR.weeks (offline baseline, [games,i,d,m,f,w,mate]) + the games the app analysed. */
var TRK={busy:false,stop:false};
function seeJ(c,sq){var p=c.get(sq);if(!p)return 0;var O={p:1,n:3,b:3,r:5,q:9,k:100};
  var ms=c.moves({verbose:true}).filter(function(m){return m.to===sq&&m.captured});if(!ms.length)return 0;
  ms.sort(function(a,b){return O[a.piece]-O[b.piece]});c.move(ms[0]);var v=Math.max(0,(VAL[p.type]||0)-seeJ(c,sq));c.undo();return v}
function matJ(c,col){var t=0;c.board().forEach(function(r){r.forEach(function(q){if(q)t+=(q.color===col?1:-1)*(VAL[q.type]||0)})});return t}
function mkKind(fen0,san,pv,s1){
  if(s1<=-9000)return 'mate';
  var c=new Chess(fen0),me=c.turn(),m0=matJ(c,me),mv=c.move(san,{sloppy:true});if(!mv)return 'other';
  var ms=[],mvs=[];for(var i=0;i<Math.min(6,(pv||[]).length);i++){var x=c.move(pv[i],{sloppy:true});if(!x)break;mvs.push(x);ms.push(matJ(c,me)-m0)}
  if(!mvs.length)return 'other';var r1=mvs[0];
  if(r1.captured){var net=ms.length>1?ms[1]:ms[0];if(net>-2)return 'other';if(r1.to===mv.to)return 'm';
    var f=fen0.split(' ');f[1]=me==='w'?'b':'w';f[3]='-';var bo=new Chess();if(bo.load(f.join(' '))&&seeJ(bo,r1.to)>=2)return 'i';   /* same as tools/myerr.py, also when he was in check */
    return 'd'}
  return ms.length>=4&&ms[2]<=-2&&ms[3]<=-2?'f':'other';
}
function trackOne(url){
  var sans=S.tq[url],g=S.games[url];if(!g||!sans||g.mk){delete S.tq[url];save();return}
  TRK.busy=true;TRK.stop=false;var c=new Chess(),fens=[c.fen()];for(var i=0;i<sans.length;i++){if(!c.move(sans[i],{sloppy:true}))break;fens.push(c.fen())}
  /* Dec 28, night ("my app says it is looking at the last game; is it really?" — it was not: each time he left the app or it reloaded, it began again
     from zero, and an unfinished practice game blocked it): every position is saved as it goes, so it goes on where it was */
  var ev=[],k=Math.min(10,fens.length-1),k0=k,miss=0;try{var sv=JSON.parse(localStorage.getItem('taller-aperturas.trk')||'null');if(sv&&sv.u===url&&sv.n===fens.length){ev=sv.ev.map(function(x){return x?{s:x[0],pv:x[1]}:undefined});k=Math.max(k0,Math.min(fens.length,ev.length))}}catch(e){}
  var pct=function(){TRK.pct=Math.min(99,Math.round((k-k0)/Math.max(1,fens.length-k0)*90));TRK.url=url;hoyPct()};pct();
  (function step(){
    if(TRK.stop){TRK.busy=false;return}
    if(k>=fens.length){var r={n:0,i:0,d:0,m:0,f:0,w:0,mate:0,g:0,b:0};if(ev[50])r.e25=Math.max(-1500,Math.min(1500,g.side==='w'?ev[50].s:-ev[50].s));
      for(var j=10;j<fens.length-1;j++){if(fens[j].split(' ')[1]!==g.side||!ev[j]||!ev[j+1])continue;r.n++;var s0=ev[j].s,s1=-ev[j+1].s;
        /* g = a free piece he did not take: the engine's move captures with SEE >= 2, their last move was not a capture, he played something else */
        try{var bp=ev[j].pv&&ev[j].pv[0],cj=new Chess(fens[j]),bm=bp?cj.move(bp,{sloppy:true}):null,pc=new Chess(fens[j-1]),lm=pc.move(sans[j-1],{sloppy:true});
          if(bm&&bm.captured&&lm&&!lm.captured&&s0>-300&&(VAL[bm.captured]||0)-seeJ(cj,bm.to)>=2){var mine=new Chess(fens[j]).move(sans[j],{sloppy:true});if(!mine||mine.to!==bm.to)r.g++}}catch(e){}
        if(s0>-300&&s0-s1>=200&&s1<150){r.b++;var kd=mkKind(fens[j],sans[j],ev[j+1].pv,s1);if(r[kd]!=null)r[kd]++;if(s0>=300&&s1<=100)r.w++}}
      lbKeep(url,sans,fens,ev,function(okd){if(!okd){TRK.busy=false;return}g.mk=r;g.mkAt=now();try{if(!rvStore()[url])rvPut(url,{sans:sans.slice(0,fens.length-1),side:g.side,ev:Array.from(ev,function(y){return y?[y.s,(y.pv||[])[0]||'']:null}),clk:(S.tqk||{})[url]||null})}catch(e){}delete S.tq[url];try{localStorage.removeItem('taller-aperturas.trk')}catch(e){}TRK.url=null;if(S.tqk)delete S.tqk[url];save();TRK.busy=false;if(!$('s-weak').hidden)renderWeakScr();if(!$('s-progress').hidden)renderProgress();if(!$('s-home').hidden)renderHome();if(TRK.then){var f=TRK.then;TRK.then=null;f()}});return}
    if(cur&&!cur.answered&&!$('s-train').hidden){setTimeout(step,1500);return}   /* Dec 23: an exercise waiting for his move gets the engine first */
    analyse(fens[k],600).then(function(x){if(!x){if(++miss>3){TRK.busy=false;return}setTimeout(step,800);return}ev[k]=x;k++;
      try{localStorage.setItem('taller-aperturas.trk',JSON.stringify({u:url,n:fens.length,ev:Array.from(ev,function(y){return y?[y.s,(y.pv||[]).slice(0,8)]:0})}))}catch(e){}pct();setTimeout(step,0)}).catch(function(){TRK.busy=false});
  })();
}
function trackTick(){if(TRK.busy||running||document.hidden||!S.tq||EXP||(cur&&cur.rv&&cur.rv.busy))return;if(cur&&!$('s-train').hidden&&((cur.alarm&&!cur.alarm.over)||(cur.play&&!cur.play.over)||(cur.bot&&!cur.bot.over)||(cur.rit&&!cur.rit.done)))return;   /* one he left half way does not block it */
  var ks=Object.keys(S.tq);if(!ks.length){if(!$('s-train').hidden)return;var lk=Object.keys(S.lb||{}).filter(function(k){return !k.indexOf('mi:')&&!S.lb[k][5]})[0];if(lk){TRK.busy=true;lbAll(lk).then(function(){TRK.busy=false})}return}ks.sort(function(a,b){return ((S.games[b]||{}).date||0)-((S.games[a]||{}).date||0)});trackOne(ks[0])}
setInterval(trackTick,15000);
window.addEventListener('hashchange',function(){if(location.hash!=='#train')setTimeout(trackTick,1200)});document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(trackTick,1200)});
function trackNew(then){var u=Object.keys(S.tq||{}).filter(function(k){var g=S.games[k];return g&&!g.mk&&now()/1000-(g.date||0)<36*3600}).sort(function(a,b){return S.games[b].date-S.games[a].date})[0];
  if(!u||TRK.busy||running){then();return}TRK.then=then;trackOne(u);setTimeout(function(){if(TRK.then===then){TRK.then=null;then()}},150000)}
function monKey(ts){var d=new Date(ts*1000);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return dkey(d)}
function mkWeeks(){var W={},me=window.MYERR,to=(me&&me.to)||0;
  Object.keys((me&&me.weeks)||{}).forEach(function(k){W[k]=me.weeks[k].slice();while(W[k].length<8)W[k].push(0)});
  Object.keys(S.games).forEach(function(u){var g=S.games[u];if(!g.mk||!(g.date>to))return;var w=W[monKey(g.date)]||(W[monKey(g.date)]=[0,0,0,0,0,0,0,0]),m=g.mk;
    w[0]++;w[1]+=m.i;w[2]+=m.d;w[3]+=m.m;w[4]+=m.f;w[5]+=m.w;w[6]+=m.mate;w[7]+=m.g||0});
  return W}
/* this week vs the 4 weeks before, per 10 games, for one kind (index in the week array) */
function mkTrend(k){var W=mkWeeks(),ix={i:1,d:2,m:3,f:4,w:5,g:7}[k],cw=monKey(now()/1000),ks=Object.keys(W).sort(),prev=ks.filter(function(x){return x<cw&&W[x][0]>0}).slice(-4);
  var pg=0,pc=0;prev.forEach(function(x){pg+=W[x][0];pc+=W[x][ix]});var cur_=W[cw]||[0,0,0,0,0,0,0,0];
  var bars=ks.slice(-6).map(function(x){return W[x][0]?W[x][ix]/W[x][0]:0});
  return {g:cur_[0],c:cur_[ix],rate:cur_[0]?cur_[ix]/cur_[0]*10:null,before:pg?pc/pg*10:null,bars:bars,last:ks.slice(-6).map(function(x){return x===cw})}}
/* one short line for the compact rows: "3,2 cada 10 (antes 5,3) ✅" */
function trendShort(k){if(k==='p')return t('pfS');var T=mkTrend(k),f=function(v){return v==null?'–':(Math.round(v*10)/10).toLocaleString(LANG)};
  if(T.g<3)return t('mkFew2');return t('mkShort',f(T.rate),f(T.before))+(T.before!=null&&T.rate!=null?(T.rate<T.before*0.8?' ✅':T.rate>T.before*1.2?' ⚠':''):'')}
function trendHtml(k){var T=mkTrend(k),mx=Math.max.apply(null,T.bars.concat([0.01]));
  var spk='<span class="spk">'+T.bars.map(function(v,i){return '<i class="'+(T.last[i]?'now':'')+'" style="height:'+Math.max(6,Math.round(v/mx*100))+'%"></i>'}).join('')+'</span>';
  var f=function(v){return v==null?'–':(Math.round(v*10)/10).toLocaleString(LANG)};
  var txt=T.g<3?t('mkFew',T.g):t('mkWeekT',f(T.rate),f(T.before))+(T.before!=null&&T.rate!=null?(T.rate<T.before*0.8?' ✅':T.rate>T.before*1.2?' ⚠':''):'');
  return '<span class="mktr">'+spk+'<small>'+txt+'</small></span>'}
/* Nov 29 ("a button, all the time, to keep playing the way I thought, with the engine's arrows, at any point of any exercise — to compare
   with what I can see"): 🔍 in the trainer header turns the board into a FREE analysis board. Both sides move freely; after every move
   the engine (0.9 s) shows the best move as a teal arrow + the evaluation from his side; ▶ La mejor plays it, ◀ takes back, ⟲ goes back
   to the exercise position, "Volver al ejercicio" restores everything exactly (board object, handlers, marks, clock). Opened before
   answering it shows the answer, so the exercise stops counting as first-try (cur.first = false) and says so. */
var EXP=null;
function expOpen(){
  if(EXP||!cur||$('boardwrap').hidden||!B.chess)return;
  /* Nov 30 ("the openings are long now: an analyse button to see whether another move, not the line's one, is also good"): in line
     practice it opens before answering too, costs nothing, and shows no best move at the line's position (that would give the answer away) */
  var line=!!(cur.it&&cur.it.t==='line'&&((cur.rep&&!cur.answered)||cur.demo)),pre=!cur.answered&&!line;if(pre)cur.first=false;TRK.stop=true;
  var rp0=toneNow();tone('line');
  EXP={rp:rp0,chess:B.chess,fen:B.chess.fen(),flip:B.flip,marks:B.marks,arrows:B.arrows,locked:B.locked,onMove:B.onMove,onTap:B.onTap,badges:B.badges,rings:B.rings,q:B.q,
    clock:DCLK.run,bar:!$('evalbar').hidden,me:B.flip?'b':'w',pre:pre,line:line,tok:0,best:null};
  if(EXP.clock)dclkPause();
  /* Nov 29 ("I also want to go back, so I can analyse better"): keep the moves that led here — the board's own history (cards carry the
     whole game), else the opponent's last move — so ◀ goes back as far as he wants; ▶ always plays the engine's best move from wherever he
     is (his wording: "if I go further, the board plays the engine's best move; if I move by myself, everything recalculates from there") */
  var X=null;try{if(EXP.chess.history().length){X=new Chess();if(!X.load_pgn(EXP.chess.pgn()))X=null}}catch(e){X=null}
  /* Dec 2 ("in free analysis I can't go back — I finished the opening line and wanted to check another path"): the demo / line boards are
     rebuilt from a FEN at every step, so they had no history; rebuild it from the line's own moves */
  if(!X||X.history().length<2){try{var lm=null;if(cur.demo&&cur.demo.l)lm=cur.demo.l.moves.slice(0,cur.demo.ply);else if(cur.rep&&cur.rep.hist)lm=cur.rep.hist.slice();
    if(lm&&lm.length){var Y=new Chess();lm.forEach(function(m){Y.move(m,{sloppy:true})});if(Y.fen()===EXP.fen)X=Y}}catch(e){}}
  /* Dec 3 ("I lost the advantage and wanted to analyse, but it only let me go back 3 moves"): in the game exercises (alarm, keep, win) the
     whole game is rebuilt from its start position, so ◀ goes back to move 1 of the exercise */
  var GA=cur.alarm;if(GA&&GA.fen0&&GA.hist&&GA.hist.length&&(!X||X.history().length<GA.hist.length)){try{var Z=new Chess(GA.fen0),hit=Z.fen()===EXP.fen?new Chess(GA.fen0):null;
    for(var zi=0;zi<GA.hist.length;zi++){if(!Z.move(GA.hist[zi],{sloppy:true}))break;if(Z.fen()===EXP.fen){hit=new Chess(GA.fen0);for(var zj=0;zj<=zi;zj++)hit.move(GA.hist[zj],{sloppy:true})}}
    if(hit&&(!X||hit.history().length>X.history().length))X=hit}catch(e){}}
  var GH=cur.expH;if(GH&&GH.fen0&&GH.moves&&(!X||X.history().length<2)){try{var H=new Chess(GH.fen0),hh=H.fen()===EXP.fen?0:-1;for(var hi=0;hi<GH.moves.length&&hh<0;hi++){if(!H.move(GH.moves[hi],{sloppy:true}))break;if(H.fen()===EXP.fen)hh=hi+1}
    if(hh>0){X=new Chess(GH.fen0);for(var hj=0;hj<hh;hj++)X.move(GH.moves[hj],{sloppy:true})}}catch(e){}}   /* Dec 18: drills can hand their own history (¿Qué te responde?) */
  /* v536: in a game review (full, guided, or its moments) the whole game is known: ◀ goes back to move 1 */
  var RO=cur.rv&&cur.rv.o||cur.gr&&cur.gr.o||(cur.it&&cur.it.gr&&RGS[cur.it.gr]&&RGS[cur.it.gr].o)||null;if(RO&&RO.sans&&(!X||X.history().length<3)){try{var V0=new Chess(),vh=-1;for(var vi=0;vi<RO.sans.length;vi++){if(!V0.move(RO.sans[vi],{sloppy:true}))break;if(V0.fen()===EXP.fen)vh=vi+1}if(vh>0){X=new Chess();for(var vj=0;vj<vh;vj++)X.move(RO.sans[vj],{sloppy:true})}}catch(e){}}
  if(!X&&B.prevFen&&B.prevSan){try{X=new Chess(B.prevFen);if(!X.move(B.prevSan,{sloppy:true}))X=null}catch(e){X=null}}
  if(!X||X.fen()!==EXP.fen)X=new Chess(EXP.fen);
  EXP.pgn0=X.pgn();EXP.base=X.history().length;EXP.hist0=EXP.path=X.history();
  /* v536 (Jan 1: "I was trying to see the game, but when I go back and then forward the bot plays the best move instead of what it played, so I can't see where the
     game went"): while the position is on the game's own path ▶ plays what was PLAYED (also the rest of the game, when it is known); the engine's best only after
     the end of it, or after a move of his own */
  [GA&&GA.hist?[GA.fen0,GA.hist]:null,GH&&GH.moves?[GH.fen0,GH.moves]:null,RO?[null,RO.sans]:null].forEach(function(q){if(!q||!q[1]||q[1].length<=EXP.path.length||!EXP.base)return;try{var W=q[0]?new Chess(q[0]):new Chess(),n=0;for(;n<q[1].length;n++)if(!W.move(q[1][n],{sloppy:true}))break;var hw=W.history();if(EXP.hist0.every(function(m,i){return m===hw[i]}))EXP.path=hw}catch(e){}});
  B.chess=X;B.locked=false;B.onTap=null;B.onMove=function(){expShow()};B.badges={};B.rings={};B.marks={};B.arrows=[];B.sel=null;B.targets=[];B.q=null;
  /* Dec 1 (his screenshot: "when I touch to move a piece everything shifts"): on phones the analysis panel takes the verdict's place ABOVE
     the board and is stretched to that slot's height, so the board does not move */
  var y0=$('boardwrap').getBoundingClientRect().top;
  /* Dec 1, later (his screenshot: a big card with empty space): the card keeps its own size; the leftover space stays empty BELOW it */
  $('s-train').classList.add('exploring');$('expBar').hidden=false;$('expBar').style.marginBottom='';expShow();
  if(innerWidth<=979){var d=y0-$('boardwrap').getBoundingClientRect().top;if(d>-12&&Math.abs(d)>0.5)$('expBar').style.marginBottom=(parseFloat(getComputedStyle($('expBar')).marginBottom)||0)+d+'px'}
}
function expShow(){
  var E=EXP;if(!E)return;var c=B.chess,tok=++E.tok,fen=c.fen(),gone=function(){return EXP!==E||E.tok!==tok};E.best=null;B.arrows=[];B.q=null;drawBoard();Engine.kick();if(!LV[fen]&&!$('evalbar').hidden)$('evtxt').textContent='…';
  /* Nov 30 (his screenshot: the fixed ◀ ▶ bar covered "Volver al ejercicio", and the green "▶ Siguiente (la mejor)" looked like the exercise's
     green Siguiente in the same spot): Volver sits at the top of the panel; ◀ ▶ ⟲ at the bottom are plain (not green) and ▶ says "La mejor" */
  $('expBar').innerHTML='<div class="exhead"><span>'+t('exTitle')+'</span><button class="btn exclose" id="expClose" type="button">✕ '+t('exCloseS')+'</button></div><div class="exrow"><span id="expEval" class="exeval">…</span><span id="expBest"></span></div>'+
    '<div class="small expos">'+expPos(c,E)+'</div>'+(E.pre?'<p class="small">'+t('exPre')+'</p>':'')+
    '<div class="exbtns"><button class="btn" id="expUndo" type="button" aria-label="◀"'+(c.history().length?'':' disabled')+'>◀</button><button class="btn" id="expPlay" type="button" aria-label="▶" disabled>▶</button><button class="btn" id="expReset" type="button" hidden></button></div>';   /* Nov 30 ("▶ doesn't need to say 'the best'; why two back buttons?"): ◀ ▶ only; the panel's ✕ Cerrar leaves */
  $('expUndo').onclick=function(){if(!c.history().length)return;c.undo();B.marks={};var h=c.history({verbose:true}).pop();if(h){B.marks[h.from]='last';B.marks[h.to]='last'}expShow()};
  $('expReset').onclick=function(){var X=new Chess();if(!X.load_pgn(E.pgn0))X=new Chess(E.fen);B.chess=X;B.marks={};var h=X.history({verbose:true}).pop();if(h){B.marks[h.from]='last';B.marks[h.to]='last'}expShow()};
  $('expClose').onclick=expClose;
  var nx=expNext(c,E);if(nx)$('expPlay').disabled=false;$('expPlay').onclick=function(){var b=nx||E.best;if(!b)return;var mv=new Chess(fen).move(b,{sloppy:true});if(!mv)return;$('expPlay').disabled=true;
    animSq(mv.from,mv.to,0,function(){if(EXP!==E)return;var m=c.move(b,{sloppy:true});if(!m)return;B.marks={};B.marks[m.from]='last';B.marks[m.to]='last';snd(sndFor(m));expShow()})};
  if(c.game_over()){$('expEval').textContent=c.in_checkmate()?(c.turn()===E.me?t('stMated'):t('stMate')):'=';setBar(null,false);return}
  var hh=c.history({verbose:true}),lm0=hh[hh.length-1],pf0=null;
  if(lm0&&window.WHY){var xx=new Chess();if(xx.load_pgn(c.pgn())){xx.undo();pf0=xx.fen()}}
  whySeed(fen);if(pf0)whySeed(pf0);
  var wyt=pf0&&c.turn()!==E.me?whyTxt(pf0,lm0.san):'';$('expBar').classList.toggle('haswhy',!!wyt);if(wyt){$('expBar').insertAdjacentHTML('beforeend','<div class="exwhy">'+wyt+'</div>');var ep=$('expBar').querySelector('.expos');if(ep)ep.hidden=true}
  lv(fen,gone).then(function(r){if(EXP!==E||E.tok!==tok||!r)return;var side=c.turn();setBar(toW(r.s,side));
    var mine=side===E.me?r.s:-r.s,wv=E.me==='w'?mine:-mine;$('expEval').textContent=evalTxt(wv);
    /* the same label as everywhere for the move that led here (same quick look before and after) */
    var h=c.history({verbose:true}),lm=h[h.length-1];
    if(lm){var pf=(function(){var x=new Chess();if(!x.load_pgn(c.pgn()))return null;x.undo();return x.fen()})();if(!pf)return;
      lv(pf,gone).then(function(p){if(EXP!==E||E.tok!==tok||!p)return;var d=Math.max(0,wp(sameLook(pf,fen,p.s))-wp(-r.s)),isB=p.pv&&p.pv[0]&&sameMove(pf,p.pv[0],lm.san),q=repBook(pf,lm.san)?'book':qOf(isB||sdGood(pf,lm.san)||OKM[okKey(pf,lm.san)]===2?0:OKM[okKey(pf,lm.san)]?Math.min(d,4.9):d,isB||sdGood(pf,lm.san)||OKM[okKey(pf,lm.san)]===2);
        B.q={sq:lm.to,c:q};drawBoard();$('expEval').textContent=evalTxt(E.me==='w'?mine:-mine)+' · '+t('q_'+q)})}
    if((E.line&&fen===E.fen)||(cur&&cur.held&&posKey(fen)===HOLD.k)){$('expBest').innerHTML='<span class="small">'+t(E.line?'exLineHere':'hdHere')+'</span>';return}
    var best=r.pv&&r.pv[0];if(!best)return;E.best=best;var a=arrowFor(fen,best,'#2C8A57');B.arrows=a?[a]:[];drawBoard();
    $('expBest').innerHTML=t('exBestIs','<b class="mono">'+esc(best)+'</b>')+(r.pv.length>1?' <span class="small mono">'+esc(r.pv.slice(1,4).join(' '))+'</span>':'');
    $('expPlay').disabled=false});
}
function expNext(c,E){var h=c.history(),P=E.path||[];return h.length<P.length&&h.every(function(m,i){return m===P[i]})?P[h.length]:null}
function expPos(c,E){var h=c.history(),k=h.length-E.base,P=E.path||E.hist0,on=h.length<=P.length&&h.every(function(m,i){return m===P[i]});
  if(on&&cur&&cur.bot&&k<=0)return k?t(k===-1?'exBefG1':'exBefG',-k):t('exHereG');if(on)return k===0?''+t('exHere'):k>0?t('exGame')+' · '+(k===1?t('exAfter1'):t('exAfter',k)):''+(k===-1?t('exBefore1'):t('exBefore',-k));   /* still on the real game path */
  return ''+t(E.line?'exNewL':'exNew')+(k>0?' · '+(k===1?t('exAfter1'):t('exAfter',k)):'')}
function expClose(){
  var E=EXP;if(!E)return;EXP=null;Engine.kick();
  tone(E.rp);B.chess=E.chess;B.flip=E.flip;B.marks=E.marks;B.arrows=E.arrows;B.locked=E.locked;B.onMove=E.onMove;B.onTap=E.onTap;B.badges=E.badges;B.rings=E.rings;B.q=E.q;B.sel=null;B.targets=[];
  $('s-train').classList.remove('exploring');$('expBar').hidden=true;$('expBar').innerHTML='';$('expBar').style.marginBottom='';if(!E.bar)setBar(null,false);drawBoard();if(E.re&&AN.on)anRender();if(E.clock)dclkResume();
  /* Dec 1: no tap-lock on Siguiente after closing (Cerrar is at the top now): the lock ate his tap and the next one hit the next exercise */
}
function expDrop(){if(!EXP)return;EXP=null;$('expBar').style.marginBottom='';$('s-train').classList.remove('exploring');$('expBar').hidden=true;$('expBar').innerHTML=''}   /* leaving the item: just drop it */
$('bExplore').onclick=function(){if(EXP)expClose();else expOpen()};
/* the 🔍 button only shows while a board is on screen */
/* Nov 29 ("I prefer the magnifier somewhere else — not everything up at the top"): on phones 🔍 lives at the bottom, left of Siguiente,
   and only once the exercise is answered (before that it would give the answer away) */
(function(){var bx=$('bExplore');if(!bx)return;bx.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
  if(window.innerWidth<980)$('s-train').appendChild(bx)})();
(function(){var bw=$('boardwrap'),bx=$('bExplore');var upd=function(){bx.hidden=!!bw.hidden};upd();try{new MutationObserver(upd).observe(bw,{attributes:true,attributeFilter:['hidden']})}catch(e){}})();
function later2(f,ms){setTimeout(f,ms)}
function analyzePending(){
  if(running)return;var ids=Object.keys(S.pend||{}).filter(function(k){return S.games[k]}).sort(function(a,b){return (S.games[b].date||0)-(S.games[a].date||0)}).slice(0,15);
  if(!ids.length)return;setRunning(true);PENDRUN=true;stopFlag=false;
  runJobs(ids.map(function(id){return {info:S.games[id],sans:S.pend[id]}}));
}
$('bSync').onclick=syncGames;

/* ---------- progress ---------- */
/* ---------- «En tus partidas» (Dec 24) ----------
   His words: "maybe in my app it shows I calculate better or faster, but not in the game — and the game is where I need to improve". The
   proof is his real games, not the app's scores: three numbers from his last 40 rapid games against the 120 before — how far behind the
   opponent's clock he is at move 25, the points he takes from games level at move 25, and big mistakes per game. MYG (mispartidas.js,
   tools/mispartidas.py) = the games up to Dec 24; later ones come from the sync (clocks from the PGN) and the background tracker. */
function myGames(){var L=(window.MYG||[]).map(function(r){return {d:r[0],p:r[1],a:r[3],b:r[4],e:r[5],x:r[6]}}),to=L.length?L[L.length-1].d:0;
  Object.keys(S.games||{}).forEach(function(u){var g=S.games[u];if(g.tc!=='rapid'||!(g.date>to)||!g.pl||g.pl<6)return;L.push({d:g.date,p:g.r==='W'?1:g.r==='D'?.5:0,a:g.ck?g.ck[0]:null,b:g.ck?g.ck[1]:null,e:g.mk&&g.mk.e25!=null?g.mk.e25:null,x:g.mk&&g.mk.b!=null?g.mk.b:null})});
  return L.sort(function(a,b){return a.d-b.d})}
function myStats(L){var c=L.filter(function(g){return g.a!=null&&g.b!=null}),l=L.filter(function(g){return g.e!=null&&Math.abs(g.e)<150}),x=L.filter(function(g){return g.x!=null}),sum=function(A,f){return A.reduce(function(m,g){return m+f(g)},0)};
  return {gap:c.length>=5?Math.round(sum(c,function(g){return g.b-g.a})/c.length):null,lp:sum(l,function(g){return g.p}),ln:l.length,big:x.length>=5?sum(x,function(g){return g.x})/x.length:null}}
var RETO_AT=1798584499;
function renderMy(){var el=$('myG');if(!el)return;var L=myGames();if(L.length<60){el.parentNode.hidden=true;return}el.parentNode.hidden=false;
  var A=myStats(L.slice(-40)),P=myStats(L.slice(-160,-40)),nf=function(v){return (Math.round(v*10)/10).toLocaleString(LANG)},bh=function(v){return v==null?'—':v<=0?t('mgAhead',mmss(-v)):t('mgBehind',mmss(v))},pc=function(o){return o.ln?Math.round(o.lp/o.ln*100):0};
  var row=function(ti,v,sub,c){return '<div class="mgr"><span class="mgt">'+ti+'<small>'+sub+'</small></span><b class="'+c+'">'+v+'</b></div>'},cl=function(better,worse){return better?'up':worse?'dn':''};
  /* Dec 29 (he: "the exercises have not changed me; survivorship bias"): the only proof is himself, before and after. 20 real games after v523: with 80 games as the
     base (241 s in moves 11-25, sd 58) a change of ~29 s is real. The number he sees is his clock at move 25 */
  var RT=L.filter(function(g){return g.d>RETO_AT&&g.a!=null}).slice(0,20),R0=L.filter(function(g){return g.d<=RETO_AT&&g.a!=null}).slice(-80),mn=function(Q){return Math.round(Q.reduce(function(q,g){return q+g.a},0)/Q.length)};
  el.innerHTML=(R0.length>=20?row(t('reT'),RT.length?mmss(mn(RT)):'—',t('reS',RT.length,mmss(mn(R0))),RT.length>=5?cl(mn(RT)>=mn(R0)+29,mn(RT)<=mn(R0)-29):''):'')+(A.gap!=null?row(t('mgClk'),bh(A.gap),t('mgBefore',P.gap==null?'—':mmss(Math.abs(P.gap)))+' · '+t('mgGoal','0:45'),cl(A.gap<P.gap-15,A.gap>P.gap+15)):'')+
    (A.ln?row(t('mgLev'),pc(A)+' %',t('mgPts',nf(A.lp),A.ln)+' · '+t('mgBefore',pc(P)+' %')+' · '+t('mgGoal','50 %'),A.ln>=15?cl(pc(A)>=pc(P)+8,pc(A)<=pc(P)-8):''):'')+
    (A.big!=null?row(t('mgBig'),nf(A.big),t('mgBefore',nf(P.big||0))+' · '+t('mgGoal','1'),cl(A.big<=(P.big||0)*.85,A.big>=(P.big||0)*1.15)):'')+
    '<p class="mgn">'+t('mgNext')+'</p>'}
function lineChart(pts,opt){ /* pts: [[x,y]] */
  if(pts.length<2)return '<p class="small">'+t('noData')+'</p>';
  var W=320,H=140,P=26,xs=pts.map(function(p){return p[0]}),ys=pts.map(function(p){return p[1]});
  var x0=Math.min.apply(0,xs),x1=Math.max.apply(0,xs),y0=Math.min.apply(0,ys),y1=Math.max.apply(0,ys);if(y1-y0<20){y0-=10;y1+=10}
  if(opt&&opt.pad){y1=Math.ceil((y1+opt.pad)/50)*50;y0=Math.floor((y0-opt.pad/2)/50)*50}
  if(opt&&opt.top!=null){y1=opt.top;y0=Math.min(y0,y1-60)}   /* Dec 18 ("too wide, I want to see how close I am"): top = his best + 50, bottom = his lowest of the 2 months */
  var X=function(x){return P+(x-x0)/(x1-x0||1)*(W-P-6)},Y=function(y){return 8+(1-(y-y0)/(y1-y0))*(H-26)};
  var d=pts.map(function(p,i){return (i?'L':'M')+X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)}).join('');
  var lab=function(y){return '<text x="2" y="'+(Y(y)+4)+'" font-size="9" fill="#A3968A">'+Math.round(y)+'</text><line x1="'+P+'" x2="'+W+'" y1="'+Y(y)+'" y2="'+Y(y)+'" stroke="#EADFD2"/>'};
  var last=pts[pts.length-1],av=opt&&opt.avg&&opt.avg.length>1?opt.avg:null;
  var grid='';if(opt&&opt.top!=null){grid=lab(y0)+lab(y1);for(var gy=Math.ceil((y0+1)/50)*50;gy<y1;gy+=50)if(Math.abs(Y(gy)-Y(y0))>=12&&Math.abs(Y(gy)-Y(y1))>=12)grid+=lab(gy)}
  else if(opt&&opt.pad){var stp=(y1-y0)<=300?50:100;for(var gy=y0;gy<=y1;gy+=stp)grid+=lab(gy)}else grid=lab(y0)+lab(y1)+lab((y0+y1)/2);
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img">'+grid+'<path d="'+d+'" fill="none" stroke="'+(av?'#DDB79F':'#B8612F')+'" stroke-width="'+(av?1.3:2.2)+'" stroke-linejoin="round"/>'+(av?'<path d="'+av.map(function(p,i){return (i?'L':'M')+X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)}).join('')+'" fill="none" stroke="#B8612F" stroke-width="2.6" stroke-linejoin="round"/>':'')+
    '<circle cx="'+X(last[0])+'" cy="'+Y(last[1])+'" r="3.5" fill="#B8612F"/>'+(opt&&opt.xl?opt.xl.filter(function(l,i,a){return i===a.length-1||X(a[a.length-1][0])-X(l[0])>=44}).map(function(l,i,a){return '<text x="'+(i===a.length-1?W-2:X(l[0]))+'" y="'+(H-4)+'" font-size="9" fill="#A3968A" text-anchor="'+(i===a.length-1?'end':'middle')+'">'+l[1]+'</text>'}).join(''):'')+'</svg>';
}
/* Dec 28, night ("I don't quite understand what the Elo chart is showing"): two lines and nothing said which was which. Now each thing has its own shape and
   its own name and colour: orange = his Elo day by day, blue = the average of his last 100 games, dashes = his best. Later ("my average has gone up and down
   50 points, and it takes 40 games: what does that say?"): he plays ~7 games a day, so 40 games were only 6 days; a player whose strength never changes
   swings ~100 points in that average too (simulated, 597 games). With 100 games (2 weeks) his went 1328 → 1444 and never fell more than 33 */
function eloChart(pts,avg,xl,best){if(pts.length<2)return '<p class="small">'+t('noData')+'</p>';
  var W=340,H=190,L=30,R=62,T0=12,B0=22,ys=pts.concat(avg).map(function(p){return p[1]}),hi=Math.max(best,Math.max.apply(0,ys))+12,lo=Math.min.apply(0,ys)-12,x0=pts[0][0],x1=pts[pts.length-1][0];
  var XX=function(x){return L+(x-x0)/(x1-x0||1)*(W-L-R)},YY=function(y){return T0+(hi-y)/(hi-lo||1)*(H-T0-B0)},tx=function(x,y,s,o){o=o||{};return '<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" font-size="'+(o.z||10)+'" fill="'+(o.c||'#8A7B6E')+'" text-anchor="'+(o.a||'start')+'"'+(o.b?' font-weight="700"':'')+'>'+s+'</text>'},o='';
  for(var g=Math.ceil(lo/50)*50;g<=hi;g+=50){if(Math.abs(g-best)<14)continue;o+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+YY(g)+'" y2="'+YY(g)+'" stroke="#EFE6DB"/>'+tx(L-5,YY(g)+3.5,g,{a:'end'})}
  o+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+YY(best)+'" y2="'+YY(best)+'" stroke="#3E8A57" stroke-width="1.2" stroke-dasharray="4 4"/>'+tx(W-R+6,YY(best)-1,best,{c:'#3E8A57',b:1,z:11})+tx(W-R+6,YY(best)+10,t('ecBest'),{c:'#3E8A57',z:9.5});
  var ln=function(q,c,w){return '<path d="'+q.map(function(p,i){return (i?'L':'M')+XX(p[0]).toFixed(1)+','+YY(p[1]).toFixed(1)}).join('')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>'};
  o+=ln(pts,'#D98A5B',1.8)+ln(avg,'#2F6690',3.2);
  var a=avg[avg.length-1],p=pts[pts.length-1],ya=YY(a[1]),yp=YY(p[1]),yb=YY(best);
  /* the two names at the right never on top of each other nor of the best */
  if(Math.abs(ya-yp)<24){var m=(ya+yp)/2,s=ya<=yp?-1:1;ya=m+s*12;yp=m-s*12}var tp=Math.min(ya,yp);if(tp-yb<24){var dy=24-(tp-yb);ya+=dy;yp+=dy}var bt=Math.max(ya,yp)-(H-B0-6);if(bt>0){ya-=bt;yp-=bt}
  o+='<circle cx="'+XX(p[0])+'" cy="'+YY(p[1])+'" r="4" fill="#C9713F" stroke="#fff" stroke-width="1.5"/>'+tx(W-R+6,yp,p[1],{c:'#B8612F',b:1,z:11})+tx(W-R+6,yp+11,t('ecDay'),{c:'#B8612F',z:9.5})+tx(W-R+6,ya,Math.round(a[1]),{c:'#2F6690',b:1,z:11})+tx(W-R+6,ya+11,t('ecAvg'),{c:'#2F6690',z:9.5});
  o+=xl.filter(function(l,i,q){return i===q.length-1||XX(q[q.length-1][0])-XX(l[0])>=48}).map(function(l,i,q){return tx(XX(l[0]),H-5,l[1],{a:i===q.length-1?'end':i?'middle':'start'})}).join('');
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img">'+o+'</svg>'}
function barChart(rows,fmtV,color){ /* rows: [[label,value,sub]] */
  if(!rows.length)return '<p class="small">'+t('noData')+'</p>';
  var W=320,H=130,bw=Math.min((W-10)/rows.length,46),x0=(W-bw*rows.length)/2,mx=Math.max.apply(0,rows.map(function(r){return r[1]}))||1;
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img">'+rows.map(function(r,i){var h=(r[1]/mx)*(H-34),x=x0+i*bw;
    return '<rect x="'+(x+bw*.18)+'" y="'+(H-18-h)+'" width="'+(bw*.64)+'" height="'+h+'" rx="3" fill="'+(color||'#B8612F')+'"/>'+
      '<text x="'+(x+bw/2)+'" y="'+(H-21-h)+'" font-size="9" text-anchor="middle" fill="#2B211A">'+fmtV(r[1])+'</text>'+
      '<text x="'+(x+bw/2)+'" y="'+(H-5)+'" font-size="8.5" text-anchor="middle" fill="#A3968A">'+r[0]+'</text>'}).join('')+'</svg>';
}
var MON={es:['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],en:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']};
/* ---------- Revisa tus partidas (Dec 14: "review my games in my app with its Stockfish — on Chess.com I'd have to pay — and see which
   moves are brilliant, good, bad, blunders"): Progreso lists his last rapid games; one opens a review item: the game's PGN from the
   Chess.com archive (public API), every position looked at by the phone's engine (RVMS each, cached in localStorage, resumable), each
   move labelled like a game review (win-% lost, wp): Brillante (a real sacrifice that is the best or nearly), Mejor (the engine's move),
   Excelente < 2.5, Buena < 5, Libro (both positions in his repertoire), Imprecisión < 10, Error < 20, Fallo (after the opponent's
   mistake you let it go), Error grave. Accuracy per side = mean of 103.17·e^(−0.0435·loss) − 3.17. The phone's look is short: treat
   single labels with care, the pattern of a game is what counts. ---------- */
var RVK='taller-aperturas.rv',RVMS=700,RVDEEP=1500,RVPOS=null;
function rvStore(){try{return JSON.parse(localStorage.getItem(RVK)||'{}')}catch(e){return {}}}
function rvPut(url,o){var a=rvStore();o.at=now();a[url]=o;Object.keys(a).sort(function(x,y){return (a[y].at||0)-(a[x].at||0)}).slice(20).forEach(function(k){delete a[k]});try{localStorage.setItem(RVK,JSON.stringify(a))}catch(e){}}
function rvGames(n){return Object.keys(S.games||{}).map(function(k){return S.games[k]}).filter(function(g){return g.id&&/chess\.com/.test(g.id)&&(!g.tc||g.tc==='rapid')}).sort(function(a,b){return b.date-a.date}).slice(0,n||6)}
function rvRepPos(){if(RVPOS)return RVPOS;RVPOS={};Object.keys(REP).forEach(function(op){(REP[op].lines||[]).forEach(function(l){if(l.off)return;var c=new Chess();RVPOS[posKey(c.fen())]=1;for(var p=0;p<l.moves.length;p++){if(!c.move(l.moves[p],{sloppy:true}))break;RVPOS[posKey(c.fen())]=1}})});return RVPOS}
function rvFens(sans){var c=new Chess(),f=[c.fen()];for(var i=0;i<sans.length;i++){if(!c.move(sans[i],{sloppy:true}))break;f.push(c.fen())}return f}
function rvSac(fen,san){try{var c=new Chess(fen),m=c.move(san,{sloppy:true});if(!m||m.piece==='p'||m.piece==='k'||c.in_checkmate())return false;return seeJ(c,m.to)-(VAL[m.captured]||0)>=2}catch(e){return false}}
var RVCATS=['brill','best','exc','good','book','inac','mist','miss','blun'];
function rvClass(o){var f=rvFens(o.sans),R=rvRepPos(),out=[];
  for(var i=0;i<o.sans.length;i++){var a=o.ev[i],b=o.ev[i+1];if(!a||!b){out.push(null);continue}
    var sb=a[0],sa=-b[0],drop=o.dd&&o.dd[i]!=null?o.dd[i]:Math.max(0,wp(sb)-wp(sa)),best=!!a[1]&&sameMove(f[i],o.sans[i],a[1]),cat;
    if(i<24&&R[posKey(f[i])]&&R[posKey(f[i+1])])cat='book';
    else if((best||drop<2)&&sa>-100&&sb<400&&rvSac(f[i],o.sans[i]))cat='brill';
    /* thresholds for the PHONE engine (Dec 14, his game vs Alikhan, 22 moves checked at depth 18 on the Mac): the phone overstates small
       losses by ~3-8 win-% (Bxd6 11.6 vs 2.8, Ne5 11.8 vs 3.7) but agrees on real blunders (Nxe5 35 vs 41) — so the bands are wider */
    else cat=best||drop<2?'best':drop<4?'exc':drop<8?'good':drop<15?'inac':drop<25?'mist':'blun';
    if((cat==='inac'||cat==='mist'||cat==='blun')&&out[i-1]&&(out[i-1].c==='mist'||out[i-1].c==='blun'))cat='miss';
    out.push({c:cat,d:drop,acc:Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*drop)-3.1669)),bm:a[1]})}
  return out}
function rvSum(o,cl){var me=o.side==='w'?0:1,s={me:{},op:{},am:[],ao:[]};
  cl.forEach(function(x,i){if(!x)return;var mine=i%2===me,k=mine?s.me:s.op;k[x.c]=(k[x.c]||0)+1;(mine?s.am:s.ao).push(x.acc)});
  var avg=function(a){return a.length?Math.round(a.reduce(function(p,v){return p+v},0)/a.length):0};s.accMe=avg(s.am);s.accOp=avg(s.ao);return s}
function rvIcon(c){return '<span class="qbadge rvi q-'+c+'">'+QSYM[c]+'</span>'}
function loadReview(it){var g=S.games[it.url]||(S.bgames&&S.bgames[it.url]);if(!g){skip();return}
  var R=cur.rv={url:it.url,g:g,i:0,busy:false},o=rvStore()[it.url];
  if(g.bot&&!(o&&o.sans)){o={sans:g.sans.slice(),side:g.side,ev:[],clk:g.clk||null,base:g.base||300,inc:g.inc||0};rvPut(it.url,o)}
  if(g.bot&&o&&!o.base){o.base=g.base||300;o.inc=g.inc||0;rvPut(it.url,o)}   /* bot games: the first move's time counts from the game's own clock (5:00, or 10:00 since Dec 26) */
  if(o&&o.sans&&!o.clk&&!g.bot)rvFetch(g).then(function(sv){if(sv&&sv.clk){o.clk=sv.clk;rvPut(it.url,o);if(R.o)R.o.clk=sv.clk;if(cur.rv===R&&$('trBody').classList.contains('gating'))rvSummary()}}).catch(function(){});   /* reviews stored before Dec 15 have no clock */
  if(o&&o.sans&&o.ev&&o.ev.length>o.sans.length&&o.deep){R.o=o;rvSummary();return}
  setBtns({});anOff();$('boardwrap').hidden=true;$('fb').innerHTML='';$('trBody').classList.add('gating');$('choices').hidden=true;
  var prog=function(k,n){if(cur!==R.cur)return;$('prompt').innerHTML='<div class="gtitle">'+esc(t('rvT'))+'</div><div class="bigq gline">'+esc(t('rvVs',g.side==='w'?g.black:g.white))+'</div><p class="gsecs">'+(n?t('rvAn',k,n):t('rvFetch'))+'</p><div class="rvbar"><span style="width:'+(n?Math.round(k/n*100):3)+'%"></span></div>'};
  R.cur=cur;prog(0,0);
  var got=o&&o.sans?Promise.resolve(o):rvFetch(g).then(function(sans){if(!sans)throw 0;var x={sans:sans.slice(),side:g.side,ev:[],clk:sans.clk||null};rvPut(it.url,x);return x});
  got.then(function(x){if(cur!==R.cur)return;R.o=x;R.busy=true;TRK.stop=true;if(running)stopFlag=true;var f=rvFens(x.sans),n=f.length;
    /* second pass: every move the quick look calls an inaccuracy or worse is looked at again, both positions, RVDEEP each — a short
       look is noisy (4.Nd2 in his London came out '?!'), and a label he learns from must be right */
    /* like with like (Dec 14: depth 20 said 4.Nd2 loses 0.9 win-%, the phone said '?!'): the position after HIS move and the position
       after the engine's move, both looked at for RVDEEP from the same side — x.dd[i] = that drop overrides the quick one */
    var deep=function(){var cl=rvClass(x),ks=[];x.dd=x.dd||{};cl.forEach(function(q,i){if(q&&(q.d>=6||/inac|mist|miss|blun/.test(q.c))&&x.dd[i]==null)ks.push(i)});var j=0;
      (function d1(){if(cur!==R.cur){R.busy=false;rvPut(it.url,x);return}if(j>=ks.length){x.deep=1;R.busy=false;rvPut(it.url,x);rvSummary();return}
        prog2(j,ks.length);var i=ks[j++],bm=x.ev[i][1],st=function(){return cur!==R.cur};
        if(!bm||sameMove(f[i],x.sans[i],bm)){x.dd[i]=0;d1();return}
        var fb=null;try{var cb=new Chess(f[i]);if(cb.move(bm,{sloppy:true}))fb=cb.fen()}catch(e){}if(!fb){d1();return}
        analyse(f[i+1],RVDEEP,st).then(function(rp){return analyse(fb,RVDEEP,st).then(function(rb){if(rp&&rb){x.dd[i]=Math.max(0,wp(-rb.s)-wp(-rp.s));x.ev[i+1]=[rp.s,rp.pv&&rp.pv[0]?rp.pv[0]:x.ev[i+1][1]]}d1()})})})()};
    var prog2=function(k,m){if(cur!==R.cur)return;$('prompt').querySelector('.gsecs').textContent=t('rvDeep',k,m);$('prompt').querySelector('.rvbar span').style.width=Math.round(k/Math.max(1,m)*100)+'%'};
    if(rvHole(x,n)>=n&&!x.deep){deep();return}
    (function step(){if(cur!==R.cur){R.busy=false;return}var k=rvHole(x,n);prog(k,n);if(k>=n){rvPut(it.url,x);deep();return}
      analyse(f[k],RVMS,function(){return cur!==R.cur}).then(function(r){if(cur!==R.cur){R.busy=false;rvPut(it.url,x);return}
        x.ev[k]=[r?r.s:0,r&&r.pv&&r.pv[0]?r.pv[0]:''];if(k%8===0)rvPut(it.url,x);step()})})()
  }).catch(function(){if(cur!==R.cur)return;$('prompt').innerHTML='<div class="gtitle">'+esc(t('rvT'))+'</div><div class="bigq gline">'+esc(t('rvFail'))+'</div>'})}
function rvFetch(g){var user=(S.user||'Esmithco').toLowerCase(),d=new Date(g.date*1000),y=d.getUTCFullYear(),m=d.getUTCMonth()+1;
  var url=function(y,m){return 'https://api.chess.com/pub/player/'+encodeURIComponent(user)+'/games/'+y+'/'+(m<10?'0':'')+m};
  var find=function(u){return fetch(u).then(function(r){return r.json()}).then(function(j){var x=(j.games||[]).filter(function(q){return q.url===g.id})[0];if(!x||!x.pgn)return null;var sv=movesOf(x.pgn);if(sv)sv.clk=pgnClk(x.pgn);return sv})};
  return find(url(y,m)).then(function(s){if(s)return s;var py=m===1?y-1:y,pm=m===1?12:m-1,ny=m===12?y+1:y,nm=m===12?1:m+1;return find(url(py,pm)).then(function(s2){return s2||find(url(ny,nm))})})}
function rvSummary(){var R=cur.rv,o=R.o,g=R.g;R.cl=rvClass(o);var s=rvSum(o,R.cl);R.acc=s.accMe;
  var a=rvStore();if(a[R.url]){a[R.url].acc=s.accMe;try{localStorage.setItem(RVK,JSON.stringify(a))}catch(e){}}
  var opn=g.side==='w'?g.black:g.white,res=g.r==='W'?t('rvWon'):g.r==='L'?t('rvLost'):t('rvDraw');
  var rows=RVCATS.filter(function(c){return s.me[c]||s.op[c]}).map(function(c){return '<tr><td>'+rvIcon(c)+'</td><td class="rl">'+t('q_'+c)+'</td><td>'+(s.me[c]||0)+'</td><td>'+(s.op[c]||0)+'</td></tr>'}).join('');
  var html='<div class="rvsum"><div class="rvres">'+esc(t('rvVs',opn))+' · '+res+'</div><div class="rvacc"><div><b>'+s.accMe+'</b><span>'+t('rvYou')+'</span></div><div><b>'+s.accOp+'</b><span>'+esc(opn)+'</span></div></div><p class="rvcap">'+t('rvAccCap')+'</p>'+
    rvClockLine(o)+'<table class="rvtab"><thead><tr><th></th><th></th><th>'+t('rvYou')+'</th><th>'+t('rvOpp')+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  readyGate(t('rvT'),html,null,function(){rvShow(rvNextKey(0)||1)});$('bGo').textContent=t('rvGo')}
function rvClockLine(o){var c=o.clk;if(!c||c.length<4)return '';var me=o.side==='w'?0:1,long=0,lb=0,cl=rvClass(o);
  for(var k=me;k<c.length;k+=2){var sp=rvSpent(o,k);if(sp!=null&&sp>=60){long++;var q=cl[k];if(q&&/inac|mist|miss|blun/.test(q.c))lb++}}
  var at=function(mv,side){var k=2*(mv-1)+side;return c.length>k?c[k]:null},m30=at(30,me),o30=at(30,1-me),mv=30;
  if(m30==null){mv=20;m30=at(20,me);o30=at(20,1-me)}
  return '<p class="rvclk">'+(m30!=null&&o30!=null?t('rvClk',mv,mmss(Math.round(m30)),mmss(Math.round(o30))):'')+(long?' '+t('rvLong',long,lb):'')+'</p>'}
function rvKey(R,i){var x=R.cl[i-1],me=R.o.side==='w'?1:0;if(i%2!==me)return false;var sp=rvSpent(R.o,i-1);return (x&&/inac|mist|miss|blun|brill/.test(x.c))||(sp!=null&&sp>=60)}
function rvNextKey(i){var R=cur.rv;for(var j=i+1;j<=R.o.sans.length;j++)if(rvKey(R,j))return j;return 0}
function rvShow(i){var R=cur.rv,o=R.o,n=o.sans.length;i=Math.max(0,Math.min(n,i));R.i=i;
  var f=rvFens(o.sans),c=new Chess();for(var j=0;j<i;j++)c.move(o.sans[j],{sloppy:true});
  B.tk='line';setBoard(f[i],o.side==='b',i?o.sans[i-1]:null,i?f[i-1]:null);B.tk=null;B.chess=c;B.locked=true;cur.answered=true;$('trBody').classList.add('answered');
  var x=i?R.cl[i-1]:null,ev=o.ev[i],cpW=ev?(i%2===0?ev[0]:-ev[0]):null;
  if(x){var mv=new Chess(f[i-1]).move(o.sans[i-1],{sloppy:true});if(mv)B.q={sq:mv.to,c:x.c};
    }
  var nb=i<n&&R.cl[i]&&R.cl[i].c==='book'?o.sans[i]:ev&&ev[1];B.arrows=nb?bestArr(f[i],nb):[];   /* inside his book the arrow is the book move (a quick look gives odd ones there: …h5 against 1.e4 c6 2.d4) */   /* Dec 25: the best move of whoever is to move HERE; the better move he missed is one ◀ away */
  drawBoard();if(cpW!=null)setBar(cpW,true);
  var mine=i&&((i-1)%2===(o.side==='w'?0:1)),num=i?Math.ceil(i/2)+(i%2?'. ':'… ')+o.sans[i-1]:'';
  $('fb').className='feedback '+(!x?'':/inac|mist|miss|blun/.test(x.c)?'bad':'ok');
  var sp=i?rvSpent(o,i-1):null,spT=sp==null?'':' <span class="rvt'+(sp>=60?' vlong':sp>=30?' long':'')+'">⏱ '+mmss(sp)+'</span>';
  $('fb').innerHTML=!x?t('rvStart'):'<div class="rvh">'+rvIcon(x.c)+' <span>'+(mine?'':t('rvOppP'))+'<b>'+esc(num)+'</b> · '+t('q_'+x.c)+spT+'</span></div>'+(mine&&sp!=null&&sp>=60?'<div class="rvbest">'+t(/inac|mist|miss|blun/.test(x.c)?'rvLongBad':'rvLongOk',mmss(sp))+'</div>':'')+(/inac|mist|miss|blun/.test(x.c)&&x.bm?'<div class="rvbest">'+t('rvBest',esc(x.bm))+'</div>':'');
  var nk=rvNextKey(i),ch=$('choices');ch.className='choices fixbar';ch.hidden=false;
  ch.innerHTML='<button class="btn rvnav" id="rvPrev" type="button"'+(i?'':' disabled')+'>◀</button><button class="btn rvnav" id="rvNx" type="button"'+(i<n?'':' disabled')+'>▶</button><button class="btn primary" id="rvNext" type="button">'+(nk?t('rvNextErr'):t('rvDone'))+'</button>';
  $('rvPrev').onclick=function(){rvShow(R.i-1)};$('rvNx').onclick=function(){rvShow(R.i+1)};
  $('rvNext').onclick=function(){var k=rvNextKey(R.i);if(k)rvShow(k);else go(X.back||'progress')}}
/* ---------- Revisa tu partida (Jan 1, 2027) ----------
   He asked for the best of the other apps. In the 44,213-player study (Southwick et al. 2026) reviewing his own games and lessons gained far more rating
   per hour than puzzles, and ChessDojo's rule is: analyse your own game yourself BEFORE the engine. So: (1) gr = he goes through his game with no engine
   (his moves, his seconds) and says which move of his cost the most; a wrong pick only gets a direction (earlier / later, then four moves) until he finds
   it or asks; (2) mist = he plays something better there (the held miss: no answer until he finds it or asks, no clock); (3) grend = one page: what
   happened in this game, one question to take to the next one, his clock. Meanwhile the phone's engine works in the background (games the tracker has
   already looked at are ready at once). Turning point = a move of his that lost 10+ win-% from a position not already lost, and not a playable one
   (badWhy's soft rule); 134 of his last 136 lost games have one. S.gr[url] = {at, f: 1 first try · 2 later · 0 shown, n, ok, k} (synced). */
var RGR={},RGS={};
function rvHole(x,n){for(var i=0;i<n;i++)if(!x.ev[i])return i;return n}
function rvNum(o,i){return (Math.ceil(i/2)+(i%2?'.':'…'))+o.sans[i-1]}
function rgPick(){var t0=now()/1000,L=rvGames(60).filter(function(g){return !(S.gr&&S.gr[g.id])&&g.date>t0-30*86400});
  return L.filter(function(g){return g.r!=='W'&&g.date>t0-4*86400})[0]||L.filter(function(g){return g.r!=='W'||(g.mk&&g.mk.b)})[0]||null}
function rgWho(g){var d=new Date(g.date*1000);return [t('rvVs',g.side==='w'?g.black:g.white),t(g.r==='W'?'rvWon':g.r==='L'?'rvLost':'rvDraw'),d.getDate()+' '+MON[LANG][d.getMonth()]]}
function renderRG(){var b=$('bGR');if(!b)return;var g=rgPick(),s=$('hsGR');b.hidden=!rvGames(1).length;if(s){s.className='hsub'+(g?'':' ok');s.textContent=g?rgWho(g).slice(0,2).join(' · '):t('grOk')}
  b.onclick=function(){if(g)startSession([{t:'gr',url:g.id}],'learn');else go('progress')}}
function rgStop(C0){return function(){return cur!==C0}}
function loadGR(it){var g=S.games[it.url]||(S.bgames&&S.bgames[it.url]);if(!g){skip();return}
  var C0=cur,G=cur.gr={url:it.url,g:g,tries:0,pct:0},o=rvStore()[it.url];
  if(g.bot&&!(o&&o.sans)){o={sans:g.sans.slice(),side:g.side,ev:[],clk:g.clk||null,base:g.base||300,inc:g.inc||0};rvPut(it.url,o)}
  readyGate(t('grT')+' · '+rgWho(g).join(' · '),t('grGate'),null,function(){if(G.o)rgLook();else{G.want=1;$('boardwrap').hidden=true;$('prompt').innerHTML='<div class="bigq">'+esc(t(G.fail?'rvFail':'rvFetch'))+'</div>'}});
  $('prompt').insertAdjacentHTML('beforeend','<p class="grall"><button class="linkbtn" id="grAll" type="button">'+t('grFull')+' ›</button></p>');
  $('grAll').onclick=function(){X.items[X.i]={t:'review',url:it.url};renderItem()};
  (o&&o.sans?Promise.resolve(o):rvFetch(g).then(function(q){if(!q)throw 0;var x={sans:q.slice(),side:g.side,ev:[],clk:q.clk||null};rvPut(it.url,x);return x})).then(function(x){if(cur!==C0)return;
    G.o=x;G.f=rvFens(x.sans);x.sans=x.sans.slice(0,G.f.length-1);rgRun(C0,G);if(G.want)rgLook()}).catch(function(){G.fail=1;if(cur===C0&&G.want)$('prompt').innerHTML='<div class="bigq">'+esc(t('rvFail'))+'</div>'})}
/* the engine, behind his back: every position (what is missing), then the candidates again with a longer look */
function rgRun(C0,G){var x=G.o,f=G.f,n=f.length,gone=rgStop(C0),pc=function(v){G.pct=v;if(G.wait&&$('grPct')){$('grPct').textContent=t('grWait',v);$('grBar').style.width=Math.max(4,v)+'%'}};
  G.busy=true;cur.rv={busy:true};TRK.stop=true;if(running)stopFlag=true;
  var end=function(){if(gone())return;G.busy=false;cur.rv.busy=false;rvPut(G.url,x);G.C.sort(function(a,b){return rgW(b.d,b.r[8])-rgW(a.d,a.r[8])});pc(100);if(G.wait)rgJudge()};
  var cand=function(){var L=[],me=x.side;for(var j=Math.max(8,G.g.from||0);j<n-1;j++){if(f[j].split(' ')[1]!==me||!x.ev[j]||!x.ev[j+1])continue;var a=x.ev[j][0],b=-x.ev[j+1][0];if(a<-220||new Chess(f[j]).moves().length<3)continue;var d=wp(a)-wp(b);if(d>=11&&!rgSoft(a,b))L.push({j:j,d:d,w:rgW(d,a)})}
    L.sort(function(p,q){return q.w-p.w});L=L.slice(0,5);var i=0;G.C=[];
    (function nx(){if(gone())return;if(i>=L.length||G.C.length>=3){end();return}pc(80+Math.round(i/L.length*20));var j=L[i++].j;rgRow(G,j,gone).then(function(k){if(gone())return;if(k)G.C.push(k);nx()}).catch(function(){nx()})})()};
  var k0=rvHole(x,n);(function step(){if(gone()){rvPut(G.url,x);return}var k=rvHole(x,n);if(k>=n){cand();return}pc(Math.round(k/n*80));
    analyse(f[k],400,gone).then(function(r){if(gone()){rvPut(G.url,x);return}x.ev[k]=[r?r.s:0,r&&r.pv&&r.pv[0]?r.pv[0]:''];if(k%8===0)rvPut(G.url,x);step()})})()}
/* v536: where the game WENT is where he was still fine: his game of Jan 1 pointed at 15…Nxd6 (−1.3 → −9) and it was gone at 10…Be7 (0 → −2.7). A mistake made when he was
   already worse weighs less (d = win-% lost, a = with the best move) */
function rgW(d,a){return d*(a<-60?.4:1)}
function rgSoft(a,b){return b>=150||(b>=80&&a-b<100)||(b>=-120&&a-b<130)}
/* one candidate, seen properly: the good moves (MultiPV), and his move against the best one, both positions after the move with the same look */
function rgRow(G,j,gone){var x=G.o,f=G.f,fen=f[j],san=x.sans[j],gid=String(G.url).split('/').pop(),mv=+fen.split(' ')[5],ck=x.clk,sec=ck&&ck.length>j?rvSpent(x,j):null,lb=(S.lb||{})['mi:'+gid+':'+mv];
  var mk=function(good,best,line,a,b){return {j:j,d:wp(a)-wp(b),id:'gr:'+gid+':'+mv,r:[fen,f[j-1],x.sans[j-1],good,best,null,san,[san].concat(line),a,b,G.g.date||Math.round(now()/1000),gid,mv,sec]}};
  if(lb&&lb[5]&&lb[0]===fen)return Promise.resolve(mk(lb[3].slice(),lb[4],lb[7].slice(1),lb[8],lb[9]));
  return Engine.multi(fen,2500,8).then(function(M){if(gone()||!M||!M.length)return null;var top=uciPv(fen,M[0].pv),b0=wp(M[0].score),good=[],hm=M.filter(function(q){var u=uciPv(fen,q.pv.slice(0,1))[0];return u&&sdSan(u)===sdSan(san)})[0];M.forEach(function(q){if(b0-wp(q.score)>5)return;var u=uciPv(fen,q.pv.slice(0,1))[0];if(u)good.push(u)});
    if(!top.length||good.some(function(u){return sdSan(u)===sdSan(san)}))return null;var c=new Chess(fen);c.move(top[0],{sloppy:true});
    return analyse(c.fen(),1500,gone).then(function(y){return analyse(f[j+1],1500,gone).then(function(z){if(!y||!z||gone())return null;var a=Math.max(-y.s,-z.s),b=-z.s;var d=wp(a)-wp(b);if(hm){var d2=b0-wp(hm.score);if(Math.min(d,d2)<8)return null;d=(d+d2)/2}if(d<11||rgSoft(a,b)||a<-220)return null;var L=padPv(f[j+1],z.pv),ce=new Chess(f[j+1]);if(L.length>=5)return mk(good,top,L.slice(0,8),a,b);L.forEach(function(q){ce.move(q,{sloppy:true})});if(ce.game_over())return mk(good,top,L,a,b);   /* a cut answer is continued, so the punishment is seen whole */
      return analyse(ce.fen(),900,gone).then(function(w){return gone()?null:mk(good,top,L.concat(w&&w.pv||[]).slice(0,8),a,b)})})})})}
function rgLook(){var G=cur.gr,o=G.o,n=o.sans.length,C0=cur;G.on=true;G.wait=0;cur.answered=false;$('trBody').classList.remove('answered','gating');$('boardwrap').hidden=false;$('fb').innerHTML='';$('fb').className='feedback';$('guide').hidden=false;setBtns({});anOff();
  if(G.i==null){var P=rvRepPos(),s=2;for(var k=2;k<=Math.min(20,n-2);k++)if(P[posKey(G.f[k])])s=k;G.i=Math.max(s,Math.min(G.g.from||0,n-2))}
  $('prompt').innerHTML='<div class="op"><span class="counter">'+(G.hint?esc(G.hint):esc(rgWho(G.g).slice(0,2).join(' · ')))+'</span></div><div class="bigq">'+t(G.g.r==='L'?'grQL':'grQW')+'</div>';
  var ch=$('choices');ch.className='choices fixbar';ch.hidden=false;ch.innerHTML='<button class="btn rvnav" id="rvPrev" type="button">◀</button><button class="btn rvnav" id="rvNx" type="button">▶</button><button class="btn primary" id="rvNext" type="button">'+t('grThis')+'</button>';
  /* ▶ held down = fast */
  var hold=function(b,d){var T=null,rep=function(){if(cur!==C0||!G.on||G.i+d<0||G.i+d>n){clearTimeout(T);return}b._h=1;rgShow(G.i+d);T=setTimeout(rep,150)};
    b.onclick=function(){if(b._h){b._h=0;return}if(!G.on||G.i+d<0||G.i+d>n)return;var q=now()-(G.tp||0)<420;G.tp=now();rgShow(G.i+d,d>0&&!q)};
    b.onpointerdown=function(){b._h=0;clearTimeout(T);T=setTimeout(rep,420)};b.onpointerup=b.onpointerleave=b.onpointercancel=function(){clearTimeout(T)}};
  hold($('rvPrev'),-1);hold($('rvNx'),1);$('rvNext').onclick=function(){if(G.on&&!$('rvNext').disabled)rgMark(G.i)};rgShow(G.i)}
function rgMine(G,i){return !!i&&((i-1)%2===(G.o.side==='w'?0:1))}
function rgShow(i,slide){var G=cur.gr,o=G.o,f=G.f,n=o.sans.length,flip=o.side==='b',san=i?o.sans[i-1]:null,mine=rgMine(G,i),tok=(B.animTok=(B.animTok||0)+1);G.i=i;
  var put=function(){B.preKeep=1;setBoard(f[i],flip,san,i?f[i-1]:null);B.preKeep=0;B.locked=true;B.arrows=[];B.q=null;drawBoard()},m=slide&&i?new Chess(f[i-1]).move(san,{sloppy:true}):null;
  if(m){setBoard(f[i-1],flip);B.locked=true;drawBoard();tok=(B.animTok=(B.animTok||0)+1);animSq(m.from,m.to,0,function(){if(B.animTok!==tok)return;put();snd(sndFor(m))})}else put();
  var sp=i?rvSpent(o,i-1):null;
  if(G.on){$('guide').innerHTML=whyHTML(i?'<span class="grwho">'+t(mine?'rvYou':'rvOpp')+'</span> <b class="mono">'+esc(rvNum(o,i))+'</b>'+(sp!=null?' <span class="rvt'+(mine&&sp>=60?' vlong':mine&&sp>=30?' long':'')+'">⏱ '+mmss(sp)+'</span>':''):t('rvStart'))+(G.tries>=SHOW_N?'<p class="grall"><button class="linkbtn" id="grNo" type="button">'+t('bShow')+'</button></p>':'');if($('grNo'))$('grNo').onclick=function(){G.on=false;G.show=1;rgWait()};   /* v535: «No la encuentro» was here from the start; now «Muéstrame», after 3 picks */
    $('guide').hidden=false;try{fitGuide()}catch(e){}$('rvPrev').disabled=!i;$('rvNx').disabled=i>=n;$('rvNext').disabled=!mine}}
function rgMark(i){var G=cur.gr;G.on=false;G.mark=i;G.tries++;rgWait()}
function rgWait(){var G=cur.gr;$('choices').hidden=true;$('choices').innerHTML='';$('guide').hidden=true;if(!G.busy){rgJudge();return}G.wait=1;
  $('prompt').innerHTML='<div class="bigq" id="grPct">'+t('grWait',G.pct)+'</div><div class="rvbar"><span id="grBar" style="width:'+Math.max(4,G.pct)+'%"></span></div>'}
function rgBar(h,w){var ch=$('choices');ch.className='choices fixbar';ch.hidden=false;ch.innerHTML=h;Object.keys(w).forEach(function(k){if(!$(k))return;tapLock($(k));$(k).onclick=w[k]})}
function rgSay(good,head,tx){$('trBody').classList.add('answered');$('prompt').innerHTML='';$('fb').className='feedback '+(good?'good':'bad');$('fb').innerHTML='<b>'+head+'</b>';$('guide').innerHTML=whyHTML(tx);$('guide').hidden=!tx;try{fitGuide()}catch(e){}}
function rgJudge(){var G=cur.gr,o=G.o,i=G.mark,nm=function(q){return '<span class="mono">'+esc(rvNum(o,q))+'</span>'};G.wait=0;
  if(!G.C.length){rgDone([],G.tries?1:0);return}
  var main=G.C[0],hit=G.show?null:G.C.filter(function(k){return k.j===i-1})[0];
  if(hit||G.show){G.found=G.show?0:G.tries===1?1:2;if(G.show){hit=main;rgShow(main.j+1)}cur.first=G.found===1;
    var two=hit!==main?main:G.C.filter(function(k){return k!==hit&&k.d>=12})[0],sel=[hit].concat(two?[two]:[]);
    rgSay(!G.show,G.show?t('grWas',nm(hit.j+1)):'✓ '+t('grHit',nm(hit.j+1)),t(hit===main?'grFixT':main.j<hit.j?'grHit0':'grHit2'));
    rgBar('<button class="btn primary" id="rvNext" type="button">'+t('grFix')+'</button>',{rvNext:function(){rgDone(sel,G.found)}});return}
  var a=o.ev[i-1]?o.ev[i-1][0]:0,b=o.ev[i]?-o.ev[i][0]:a,d=wp(a)-wp(b),mv=Math.ceil((main.j+1)/2),lo=mv-main.j%3-(main.j%2?1:0);
  G.hint=G.tries===1?t(main.j>=i?'grAfter':'grBefore',rvNum(o,i)):t('grBtw',Math.max(1,lo),Math.max(1,lo)+3);
  rgSay(false,t(a<-220?'grLate':d<8?'grFine':'grSmall',nm(i)),G.hint);
  rgBar((G.tries>=SHOW_N?'<button class="btn" id="bHdShow" type="button">'+t('bShow')+'</button>':'')+'<button class="btn primary" id="rvNext" type="button">'+t('grAgain')+'</button>',{bHdShow:function(){G.show=1;rgJudge()},rvNext:rgLook})}
/* his moments go into the session as normal positions of his games, then the last page */
function rgDone(sel,found){var G=cur.gr,S1=RGS[G.url]={o:G.o,g:G.g,f:found,sel:sel,sol:{}};sel.forEach(function(k){RGR[k.id]=k.r});$('choices').hidden=true;
  X.items=X.items.slice(0,X.i+1).concat(sel.map(function(k){return {t:'mist',id:k.id,gr:G.url}}),[{t:'grend',url:G.url}],X.items.slice(X.i+1));itemDone(found===1);$('bNext').onclick()}
function rgSol(url,id,ok){var G=RGS[url];if(G&&G.sol[id]==null)G.sol[id]=ok?1:0}
function loadGREnd(it){var G=RGS[it.url];if(!G){skip();return}var o=G.o,g=G.g,ok=0,L=[],K=G.sel.length?misKind(G.sel[0].r[0],G.sel[0].r[1],G.sel[0].r[7]):null;G.sel.forEach(function(k){ok+=G.sol[k.id]||0});
  S.gr=S.gr||{};S.gr[it.url]={at:now(),f:G.f,n:G.sel.length,ok:ok,k:K?K.k:''};Object.keys(S.gr).sort(function(a,b){return S.gr[b].at-S.gr[a].at}).slice(80).forEach(function(k){delete S.gr[k]});save();
  var P=function(x,c){return '<p class="tpL'+(c?' '+c:'')+'">'+x+'</p>'};
  if(G.sel.length){L.push(P(t(G.f===1?'grE1':G.f===2?'grE2':'grE0')));if(K&&K.tx)L.push(P('<b class="mono">'+esc(rvNum(o,G.sel[0].j+1))+'</b>: '+K.tx,'sub'))}else L.push(P(t('grNone')));
  L.push(P(t('grEq'),'grq'));
  var ck=rvClockLine(o).replace(/^<p class="rvclk">|<\/p>$/g,'');if(g.how==='timeout'||ck)L.push(P((g.how==='timeout'?'<b>'+t('grTime')+'</b> ':'')+ck,'sub'));
  var R5=Object.keys(S.gr).map(function(k){return S.gr[k]}).filter(function(x){return x.n}).sort(function(a,b){return b.at-a.at}).slice(0,5);if(R5.length>=3)L.push(P(t('grEt',R5.filter(function(x){return x.f}).length,R5.length),'sub'));
  anOff();setBar(null,false);$('boardwrap').hidden=true;$('guide').hidden=true;cur.answered=true;$('trBody').classList.add('answered');setBtns({});
  $('fb').className='feedback endfb';$('fb').innerHTML='<div class="tp endp"><h2 class="tpT">'+esc(rgWho(g)[0])+'</h2><p class="tpM">'+esc(rgWho(g).slice(1).join(' · '))+'</p>'+L.join('')+'</div>';
  var K1=G.sel.slice().sort(function(a,b){return rgW(b.d,b.r[8])-rgW(a.d,a.r[8])})[0],full=function(){X.items[X.i]={t:'review',url:it.url};renderItem()},out=function(){if(X.i<X.items.length-1)$('bNext').onclick();else go(X.back||'learn')};
  if(!K1){rgBar('<button class="btn" id="bHdShow" type="button">'+t('grFullS')+'</button><button class="btn primary" id="rvNext" type="button">'+t('rvDone')+'</button>',{bHdShow:full,rvNext:out});return}
  /* v536: … and he plays on from there: his game up to the mistake + the good move (the one he found), the bot answers */
  $('fb').querySelector('.endp').insertAdjacentHTML('beforeend','<p class="grall"><button class="linkbtn" id="grAll" type="button">'+t('grFull')+' ›</button></p>');$('grAll').onclick=full;
  rgBar('<button class="btn" id="bHdShow" type="button">'+t('rvDone')+'</button><button class="btn primary" id="rvNext" type="button">'+t('grPlay')+'</button>',{bHdShow:out,rvNext:function(){X.items.splice(X.i+1,0,{t:'bot',from:{sans:o.sans.slice(0,K1.j).concat([(G.mv||{})[K1.id]||K1.r[4][0]]),side:o.side}});X.i++;renderItem()}})}
function renderRvList(){var el=$('rvList');if(!el)return;var a=rvStore(),gs=rvGames(6).concat(Object.keys(S.bgames||{}).map(function(k){return S.bgames[k]})).sort(function(x,y){return y.date-x.date}).slice(0,6);
  el.innerHTML=gs.length?gs.map(function(g){var opn=g.side==='w'?g.black:g.white,d=new Date(g.date*1000),o=a[g.id],done=o&&o.deep;
    return '<button class="rvrow" type="button" data-rv="'+esc(g.id)+'"><span class="rvr r'+(g.r||'D')+'">'+(g.r==='W'?'1':g.r==='L'?'0':'½')+'</span><span class="rvn">'+esc(opn)+'</span><span class="rvd">'+d.getDate()+' '+MON[LANG][d.getMonth()]+'</span><span class="rva">'+(done&&o.acc!=null?o.acc:'›')+'</span></button>'}).join(''):'<p class="small">'+t('noData')+'</p>';
  el.querySelectorAll('[data-rv]').forEach(function(b){b.onclick=function(){var u=b.getAttribute('data-rv');startSession([{t:S.gr&&S.gr[u]?'review':'gr',url:u}],'progress')}})}
function renderProgress(){
  var gs=Object.keys(S.games).map(function(k){return S.games[k]}).filter(function(g){return g.rt&&(!g.tc||g.tc==='rapid')}).sort(function(a,b){return a.date-b.date});
  /* rating: last game of each day, last 60 days (Nov 19: Progreso = rating, days trained, what is done; less is more) */
  var byd={},t60=now()/1000-60*86400;gs.forEach(function(g){if(g.date<t60)return;var k=Math.floor(g.date/86400);byd[k]=g.rt});
  var ks=Object.keys(byd).map(Number).sort(function(a,b){return a-b}),pts=ks.map(function(k){return [k,byd[k]]});
  var xl=ks.filter(function(k,i){return i%Math.max(1,Math.ceil(ks.length/5))===0||i===ks.length-1}).map(function(k){var d=new Date(k*864e5);return [k,d.getUTCDate()+' '+MON[LANG][d.getUTCMonth()]]});
  var cur_=eloNow().v,ago=gs.filter(function(g){return g.date<now()/1000-30*86400}).pop(),best=Math.max(gs.reduce(function(m,g){return Math.max(m,g.rt)},0),S.rating&&S.rating.best||0);
  /* Dec 24 ("my Elo goes up and down 100 points; when I went up I feel it was luck"): the strong line = the average of his last 100 games (40 until Dec 28). With
     ±8 a game, a player of constant strength swings ~100 points every 100 games (simulated), so only the average says if he improves */
  /* Dec 28, later ("when my Elo goes up fast the average is low, and when it drops the average goes up; it comes late"): it looked only back, so it was ~50
     games (a week) late. Now the 100 games AROUND each day: 50 before, 50 after; near today there are fewer after, so the last week can still move */
  var avAt=function(k){var i=0;while(i<gs.length&&Math.floor(gs[i].date/86400)<=k)i++;var a=gs.slice(Math.max(0,i-50),i+50);return a.reduce(function(m,g){return m+g.rt},0)/Math.max(1,a.length)},avg=ks.map(function(k){return [k,avAt(k)]});
  try{renderMy()}catch(e){}
  $('chRating').innerHTML=eloChart(pts,avg,xl,best);
  $('capRating').textContent=gs.length?t('ratingCap',cur_,avg.length?Math.round(avg[avg.length-1][1]):'—',best):'';
  /* kpis */
  var L=S.log||[],days=Object.keys(S.days||{}).length;
  try{renderRvList()}catch(e){}
  $('kpis').innerHTML='<div class="kpi"><b>'+(cur_||'—')+'</b><span>'+t('kRating')+'</span></div><div class="kpi"><b>'+fullStreakN()+'</b><span>'+t('kStreak')+'</span></div>';if($('progVer'))$('progVer').textContent=t('appVer',APP_VER);
  /* course */
  var rows=CURSO.units.map(function(u){var ls=CURSO.lessons.filter(function(l){return l.unit===u.id}),ok=0,n=0;ls.forEach(function(l){var p=lessonProg(l);ok+=p.ok;n+=p.n});return [tt(u.t),ok,n]});
  var rl=allLines(),rok=rl.filter(function(x){return x.st&&x.st.box>=3}).length;rows.push([t('tRep'),rok,rl.length]);
  var ik=IDEAS.filter(function(x){return S.ideas[x.id]&&S.ideas[x.id].box>=2}).length;rows.push([t('unitIdeas'),ik,IDEAS.length]);
  var sp=0,sn=0;STRAT.forEach(function(x){var p=planProg(x.id);sp+=p.ok;sn+=p.n});rows.push([t('unitStrat'),sp,sn]);
  /* Nov 25 (screenshot: the tile said 'nothing to solve' while this bar said x/101): same cards and same rule as the home tiles — his usable cards, solved = last answer right */
  var cm=cardsOf('mine'),cp=cardsOf('punish'),solved=function(L){return L.length-(L===cm?tileState('mine'):tileState('punish')).nw};   /* Dec 14 ("I don't see them on home, but here they are not finished — done anywhere must count"): done = shown and answered anywhere (isDone), the same rule that empties the home rows */rows.unshift([t('tPun'),solved(cp),cp.length]);rows.unshift([t('tMine'),solved(cm),cm.length]);
  rows.unshift([t('unitFund'),QUIZ.filter(function(q){return S.quiz[q.id]&&S.quiz[q.id].box>=2}).length,QUIZ.length]);
  rows.splice(2,0,rows.shift());   /* your mistakes and punish first */
  $('chCourse').innerHTML=rows.map(function(r){return '<div><div class="small" style="display:flex;justify-content:space-between"><span>'+esc(r[0])+'</span><span>'+r[1]+'/'+r[2]+'</span></div><div class="bar2"><span style="width:'+(r[2]?Math.round(r[1]/r[2]*100):0)+'%"></span></div></div>'}).join('');
}

/* ---------- data screen: analysis, stats, backup ---------- */
function renderData(){hintsUI();if($('appVer'))$('appVer').textContent=t('appVer',APP_VER);
  if(S.user)$('iUser').value=S.user;
  var by={};Object.keys(S.games).forEach(function(k){var g=S.games[k];var key=g.side+'|'+g.opening;var o=by[key]||(by[key]={side:g.side,name:g.opening,n:0,W:0,D:0,L:0,err:0});o.n++;o[g.r||'D']++;o.err+=g.errors||0});
  var rows=Object.keys(by).map(function(k){return by[k]}).sort(function(a,b){return b.n-a.n}).slice(0,20);
  $('tOpen').innerHTML=rows.length?'<thead><tr><th>'+t('colOpening')+'</th><th>'+t('colColor')+'</th><th class="n">'+t('colGames')+'</th><th class="n">'+t('colWDL')+'</th><th class="n">'+t('colErr')+'</th></tr></thead><tbody>'+
    rows.map(function(o){return '<tr><td>'+esc(o.name)+'</td><td>'+(o.side==='w'?t('White'):t('Black'))+'</td><td class="n">'+o.n+'</td><td class="n">'+o.W+'-'+o.D+'-'+o.L+'</td><td class="n">'+o.err+'</td></tr>'}).join('')+'</tbody>':'<tr><td class="empty">'+t('noData')+'</td></tr>';
  var gm=Object.keys(S.gambits||{}).map(function(k){return S.gambits[k]}).sort(function(a,b){return b.n-a.n}).slice(0,12);
  $('tGambits').innerHTML=gm.length?'<thead><tr><th>'+t('colOpening')+'</th><th>'+t('colColor')+'</th><th class="n">'+t('colGames')+'</th><th class="n">'+t('colWDL')+'</th></tr></thead><tbody>'+
    gm.map(function(o){return '<tr><td>'+esc(o.name)+'</td><td>'+(o.side==='w'?t('White'):t('Black'))+'</td><td class="n">'+o.n+'</td><td class="n">'+o.W+'-'+o.D+'-'+o.L+'</td></tr>'}).join('')+'</tbody>':'<tr><td class="empty">'+t('noData')+'</td></tr>';
}
function openingName(url){var seg=decodeURIComponent((url||'').split('/').pop()||'');if(!seg)return '?';
  var parts=seg.split('-'),keep=[];for(var i=0;i<parts.length;i++){if(/\d|\.\.\./.test(parts[i]))break;keep.push(parts[i])}return keep.join(' ').trim()||'?'}
function cleanPgn(p){return p.replace(/\{[^}]*\}/g,'').replace(/\s\d+\.\.\.\s/g,' ')}
/* Dec 15 (his review: half his December losses were on time, and at move 30 he has half the opponent's clock): the review shows how long
   each move took. clk[k] = seconds left after ply k (Chess.com's [%clk]) */
function pgnClk(pgn){var r=[],re=/\[%clk (\d+):(\d+):([\d.]+)\]/g,m;while((m=re.exec(pgn)))r.push(+m[1]*3600+ +m[2]*60+ +m[3]);return r}
function rvSpent(o,ply){var c=o.clk;if(!c||c.length<=ply)return null;var prev=ply>=2?c[ply-2]:(o.base||600);return Math.max(0,Math.round(prev-c[ply]+(o.inc||0)))}
function movesOf(pgn){var c=new Chess();if(!c.load_pgn(cleanPgn(pgn),{sloppy:true}))return null;return c.history()}
function resultCode(r){return r==='win'?'W':LOSS[r]?'L':'D'}
function status(k){var a=[].slice.call(arguments,1),tx=fmt(TXT[LANG].st[k]||k,a);$('impStatus').textContent=tx;$('syncStatus').textContent=tx}
function isRep(side,sans){return (side==='w'&&sans[0]==='d4')||(side==='b'&&((sans[0]==='e4'&&sans[1]==='c6')||sans[0]==='d4'))}
function fetchGames(user,months){
  return fetch('https://api.chess.com/pub/player/'+encodeURIComponent(user)+'/games/archives').then(function(r){if(!r.ok)throw new Error('user');return r.json()}).then(function(a){
    var urls=(a.archives||[]).slice(-months),out=[],i=0;
    return new Promise(function(res,rej){(function next(){if(i>=urls.length){res(out);return}status('fetch',i+1,urls.length);
      fetch(urls[i++]).then(function(r){return r.json()}).then(function(j){(j.games||[]).forEach(function(g){if(g.rules==='chess'&&g.pgn)out.push(g)});next()}).catch(rej)})()})})}
var running=false,stopFlag=false;
function setRunning(on){running=on;if(!on)PENDRUN=false;$('bRecent').disabled=on;$('bPgn').disabled=on;$('bSync').disabled=on;$('bStop').hidden=!on}
/* same criteria as the offline analysis: your moves that drop ≥10 points, opponent moves that drop ≥15 */
function analyseGame(info,sans,ms){
  var n=Math.min(sans.length,info.r==='L'?120:30),c=new Chess(),fens=[c.fen()];for(var i=0;i<n;i++){c.move(sans[i],{sloppy:true});fens.push(c.fen())}
  var R=[],found=0,errs=0,us=info.side==='w'?0:1,p=0;
  function ev(k){if(R[k])return Promise.resolve();return analyse(fens[k],ms).then(function(r){R[k]=r||{s:0,pv:[]}})}
  return new Promise(function(resolve){(function next(){
    if(stopFlag||p>=n){resolve({found:found,errs:errs,stopped:stopFlag&&p<n});return}
    ev(p).then(function(){return ev(p+1)}).then(function(){
      var s0=R[p].s,s1=-R[p+1].s,drop=wp(s0)-wp(s1),best=R[p].pv[0],rep=isRep(info.side,sans);
      if(p%2===us){
        if(isMistake(s0,s1)&&best&&best!==sans[p]){var k=posKey(fens[p])+'|'+sans[p];
          if(S.cards[k]){var e=S.cards[k];if((e.games||[]).indexOf(info.id)<0){e.games=(e.games||[]).concat(info.id);e.count=(e.count||1)+1;e.due=0;e.box=Math.max(0,(e.box||0)-2);e.last=0;e.again=info.date}}
          else{S.cards[k]={id:k,kind:'mine',src:'app',side:info.side,opening:info.opening,line:sans.slice(0,p),played:sans[p],best:best,s0:s0,s1:s1,drop:Math.round(drop),
            sev:(s1<=-300||drop>=25)?'blunder':'mistake',trap:s0>=-200&&s1<=-300,pvBest:R[p].pv,pvBad:R[p+1].pv,threat:null,games:[info.id],count:1,date:info.date,rep:rep,
            mat:outcome(fens[p+1],R[p+1].pv,info.side,6).delta,box:0,due:0};found++}if(visOf(S.cards[k])!=='deep')errs++}
      }else if(p+1<=n&&R[p+1].pv.length&&isPunish(-s0,R[p+1].s)){
        var kp='P|'+posKey(fens[p+1]);
        if(!S.cards[kp]){S.cards[kp]={id:kp,kind:'punish',src:'app',side:info.side,opening:info.opening,line:sans.slice(0,p+1),oppMove:sans[p],oppBest:best,best:R[p+1].pv[0],
          s0:-s0,s1:R[p+1].s,gain:Math.round(wp(R[p+1].s)-wp(-s0)),pvBest:R[p+1].pv,gameMove:sans[p+1]||null,missed:sans[p+1]!==R[p+1].pv[0],games:[info.id],count:1,date:info.date,rep:rep,
          mat:outcome(fens[p+1],R[p+1].pv,info.side,6).delta,box:0,due:0};found++}
      }
      p++;next();
    })})()});
}
function runJobs(jobs){
  var ms=+$('iDepth').value,total=jobs.length,done=0,found=0;
  if(!total){status('none');setRunning(false);return}
  status('loading');
  Engine.init().then(function(ok){if(!ok){$('impStatus').textContent=t('noEngine');setRunning(false);return}
    (function next(){
      if(stopFlag||!jobs.length){status(stopFlag?'stopped':'done',done,total,found);setRunning(false);if(!Object.keys(S.pend||{}).length)HOLDG={};save();if(!$('s-home').hidden)renderHome();if(!$('s-progress').hidden)renderProgress();return}
      var j=jobs.shift();if(S.pend&&S.pend[j.info.id])HOLDG[j.info.id]=1;status('game',done+1,total,j.info.white,j.info.black);
      analyseGame(j.info,j.sans,ms).then(function(r){if(r.stopped){next();return}
        var g=S.games[j.info.id]||j.info;if(!S.games[j.info.id])g.src='app';if(S.pend)delete S.pend[j.info.id];g.op=1;g.tr=1;g.errors=r.errs;if(g.r==='L')g.full=1;S.games[j.info.id]=g;found+=r.found;done++;save();
        $('prog').style.width=(done/total*100)+'%';next()})})()});
}
$('bRecent').onclick=function(){
  if(running)return;var user=$('iUser').value.trim().toLowerCase();if(!user){status('noUser');return}
  S.user=$('iUser').value.trim();setRunning(true);stopFlag=false;$('prog').style.width='0';
  fetchGames(user,3).then(function(games){var jobs=[];
    games.forEach(function(g){var side=g.white.username.toLowerCase()===user?'w':'b',me=side==='w'?g.white:g.black;
      var info={id:g.url,white:g.white.username,black:g.black.username,date:g.end_time,opening:openingName(g.eco),side:side,r:resultCode(me.result),how:me.result};
      if(S.games[info.id]&&S.games[info.id].op)return;var sans=movesOf(g.pgn);if(sans)jobs.push({info:info,sans:sans})});
    jobs.sort(function(a,b){return (b.info.date||0)-(a.info.date||0)});runJobs(jobs)})
  .catch(function(){setRunning(false);status('fail')});
};
$('bStop').onclick=function(){stopFlag=true;status('stopping')};
$('bPgn').onclick=function(){
  if(running)return;var user=$('iUser').value.trim().toLowerCase();
  var chunks=$('iPgn').value.replace(/\r/g,'').split(/(?=\[Event\s)/).map(function(s){return s.trim()}).filter(function(s){return /\d+\.\s*\S/.test(s)});
  var jobs=[];chunks.forEach(function(p){var c=new Chess();if(!c.load_pgn(cleanPgn(p),{sloppy:true}))return;var h=c.header();
    var side=(h.White||'').toLowerCase()===user?'w':(h.Black||'').toLowerCase()===user?'b':null;if(!side)return;
    var id=h.Link||[h.White,h.Black,h.Date,h.UTCTime||'',c.history().slice(0,16).join('')].join('|');if(S.games[id]&&S.games[id].op)return;
    var won=h.Result==='1-0'?'w':h.Result==='0-1'?'b':null;
    jobs.push({info:{id:id,white:h.White,black:h.Black,date:0,opening:openingName(h.ECOUrl)!=='?'?openingName(h.ECOUrl):(h.Opening||'?'),side:side,r:won?(won===side?'W':'L'):'D'},sans:c.history()})});
  if(!jobs.length){status('noPgn');return}setRunning(true);stopFlag=false;runJobs(jobs);
};
$('bBackup').onclick=function(){var tx=JSON.stringify(S);$('iBackup').value=tx;
  try{navigator.clipboard.writeText(tx).then(function(){$('bkStatus').textContent=t('bkCopied')},function(){$('iBackup').select();$('bkStatus').textContent=t('bkSelect')})}catch(e){$('iBackup').select()}};
$('bRestore').onclick=function(){try{var o=JSON.parse($('iBackup').value);if(!o.cards||!o.games)throw 0;S=o;upgrade();save();$('bkStatus').textContent=t('bkRestored')}catch(e){$('bkStatus').textContent=t('bkBad')}};
$('bBase').onclick=function(){fetch('datos.json?v=14',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(D){DATA.stats=D.stats||{};mergeBase(D);save();$('bkStatus').textContent=t('bkLoaded')}).catch(function(){$('bkStatus').textContent=t('bkNone')})};
var armed=false;
$('bReset').onclick=function(){if(!armed){armed=true;$('bReset').textContent=t('bkResetSure');setTimeout(function(){armed=false;$('bReset').textContent=t('bkReset')},4000);return}
  S=blank();save();armed=false;$('bReset').textContent=t('bkReset');$('bkStatus').textContent=t('bkWiped')};

/* ---------- cloud save: progress in a private GitHub gist (token stays on this device only) ---------- */
var CKEY='taller-aperturas.cloud',GDESC='taller-aperturas-progress',GFILE='progress.json';
var CL={token:'',gist:'',at:0};try{var cj=JSON.parse(localStorage.getItem(CKEY)||'{}');CL.token=cj.token||'';CL.gist=cj.gist||'';CL.at=cj.at||0}catch(e){}
var clTimer=null,clBusy=false,clPulled=0,clErr='';
function clSave(){try{localStorage.setItem(CKEY,JSON.stringify(CL))}catch(e){}}
/* OPEN progress (by request: "anyone who opens the page continues my progress"): a Firebase Realtime Database whose rules allow
   read/write only under /progress. Stored as ONE JSON string (Firebase keys can't contain '.', '/', '#'… and card ids/game urls do). */
var OPEN_URL=/^(localhost|127\.|\[::1\])/.test(location.hostname)?'':'https://chess-3ce3f-default-rtdb.firebaseio.com/progress/esmithco.json';  /* local testing never touches his real progress */
function cloudOn(){return !!OPEN_URL||!!(CL.token&&CL.gist)}
function openPayload(){var p=payload();p.log=(p.log||[]).slice(-1200);return p}
function fbGet(){return fetch(OPEN_URL,{cache:'no-store'}).then(function(r){if(!r.ok)throw r.status;return r.json()}).then(function(x){return typeof x==='string'?JSON.parse(x):null})}
function fbPut(keep){var body=JSON.stringify(JSON.stringify(openPayload()));
  return fetch(OPEN_URL,{method:'PUT',body:body,keepalive:!!keep&&body.length<60000,headers:{'Content-Type':'application/json'}}).then(function(r){if(!r.ok)throw r.status})}
/* every save = read, merge, write, so two devices never erase each other's work */
function openPush(keep){clearTimeout(clTimer);clBusy=true;clStatus();
  var p=keep?fbPut(true):fbGet().then(function(R){if(R)mergeProgress(R)}).then(function(){return fbPut(false)});
  return p.then(function(){CL.at=now();clErr='';clSave()}).catch(function(e){clErr=String(e)}).then(function(){clBusy=false;clStatus()})}
function openPull(){clBusy=true;clStatus();
  return fbGet().then(function(R){if(R)mergeProgress(R);clPulled=now();clErr=''}).catch(function(e){clErr=String(e)})
    .then(function(){clBusy=false;return openPush()}).then(function(){if(!$('s-home').hidden)renderHome()})}
function prog(o){var r={box:o.box||0,due:o.due||0,reps:o.reps||0,lapses:o.lapses||0,last:o.last||0};if(o.first1)r.first1=1;if(o.at)r.at=o.at;if(o.t)r.t=o.t;if(o.sp!=null)r.sp=o.sp;return r}
function payload(){
  var cards={},app={},games={};
  Object.keys(S.cards).forEach(function(k){var c=S.cards[k];if(c.src==='app')app[k]=c;else if(c.reps)cards[k]=prog(c)});
  Object.keys(S.games).forEach(function(k){if(S.games[k].src==='app')games[k]=S.games[k]});
  var m=function(o){var r={};Object.keys(o||{}).forEach(function(k){r[k]=prog(o[k])});return r};
  return {v:1,at:now(),user:S.user,cards:cards,appCards:app,games:games,rep:m(S.rep),ideas:m(S.ideas),puz:m(S.puz),patsr:m(S.patsr||{}),tech:m(S.tech),quiz:m(S.quiz),plan:m(S.plan),opun:m(S.opun),dlog:(S.dlog||[]).slice(-900),pathReset:S.pathReset||{},dseen:S.dseen||{},cdone:S.cdone||{},bseen:S.bseen||{},drill:S.drill,
    seenLesson:S.seenLesson,log:S.log,daily:S.daily,streak:S.streak,days:S.days,wdays:S.wdays||{},pdays:S.pdays||{},patdays:S.patdays||{},fdays:S.fdays||{},hoy:S.hoy||null,lb:S.lb||{},gr:S.gr||{},bgames:S.bgames||{},wdone:S.wdone||null,tclk:S.tclk||{},lastSync:S.lastSync,rating:S.rating||null};
}
function newer(a,b){return (a.reps||0)>(b.reps||0)||((a.reps||0)===(b.reps||0)&&(a.due||0)>(b.due||0))}
/* Dec 24 (his data: ¿Está segura? jumped from Nov 30 to Dec 18 and its level fell from 4 to 1): the copy with the higher 'best' used to
   replace the whole record, so a session on one device erased the history, the level and the counters of the other. Now: the copy trained
   LAST (its newest round, then the one with more rounds) gives the level and the clock; the history is the union; the counters keep the maximum */
function mergeDrill(a,r){var H=function(o){return o.h&&o.h.length?String(o.h[o.h.length-1][0]):''},seen={},ha=H(a),hr=H(r),rn=ha!==hr?hr>ha:(r.at||0)!==(a.at||0)?(r.at||0)>(a.at||0):(r.runs||0)>(a.runs||0),
    o=Object.assign({},rn?a:r,rn?r:a);
  if(a.h||r.h)o.h=(a.h||[]).concat(r.h||[]).filter(function(x){var k=x.join('|');if(seen[k])return false;seen[k]=1;return true}).map(function(x,i){return [x,i]}).sort(function(p,q){return String(p[0][0])<String(q[0][0])?-1:String(p[0][0])>String(q[0][0])?1:p[1]-q[1]}).map(function(p){return p[0]}).slice(-60);
  ['runs','tot','w','d','l','wins','kept','clean','bestStreak'].forEach(function(f){if(a[f]!=null||r[f]!=null)o[f]=Math.max(a[f]||0,r[f]||0)});
  var bA=a.best||0,bR=r.best||0,B0=bR>bA||(bR===bA&&r.bestT&&(!a.bestT||r.bestT<a.bestT))?r:a;if(a.best!=null||r.best!=null){o.best=B0.best||0;o.bestT=B0.bestT||0}
  return o}
function mergeProgress(R){
  if(!R||!R.v)return;
  if(R.tclk){S.tclk=S.tclk||{};Object.keys(R.tclk).forEach(function(k){var a=S.tclk[k],b=R.tclk[k];if(b&&(!a||(b.n||0)>(a.n||0)))S.tclk[k]=b})}   /* Dec 15: think-clock ladders, the copy with more answers wins */
  /* Nov 30: a card the phone's own analysis created (fresh, never tried) used to win over the copy with his progress from the other device,
     so solved cards came back as new. Now the newer progress wins for app cards too. */
  Object.keys(R.appCards||{}).forEach(function(k){var c=R.appCards[k],l=S.cards[k];if(!l){if(c.kind==='mine'?isMistake(c.s0,c.s1):isPunish(c.s0,c.s1))S.cards[k]=c;return}
    if(newer(c,l)){l.box=c.box;l.due=c.due;l.reps=c.reps;l.lapses=c.lapses;l.last=c.last||0}});
  S.cdone=S.cdone||{};Object.keys(R.cdone||{}).forEach(function(k){if((R.cdone[k]||0)>(S.cdone[k]||0))S.cdone[k]=R.cdone[k]});
  S.bseen=S.bseen||{};Object.keys(R.bseen||{}).forEach(function(k){if((R.bseen[k]||0)>(S.bseen[k]||0))S.bseen[k]=R.bseen[k]});
  Object.keys(R.games||{}).forEach(function(k){if(!S.games[k])S.games[k]=R.games[k];else if(R.games[k].mk&&!S.games[k].mk){S.games[k].mk=R.games[k].mk;S.games[k].mkAt=R.games[k].mkAt;if(S.tq)delete S.tq[k]}});
  Object.keys(R.cards||{}).forEach(function(k){var c=S.cards[k],r=R.cards[k];if(c&&newer(r,c)){c.box=r.box;c.due=r.due;c.reps=r.reps;c.lapses=r.lapses;c.last=r.last||0}});
  Object.keys(R.drill||{}).forEach(function(k){var a=S.drill[k],r=R.drill[k];
    S.drill[k]=a?mergeDrill(a,r):r});
  ['rep','ideas','puz','tech','quiz','plan','opun','patsr'].forEach(function(f){S[f]=S[f]||{};Object.keys(R[f]||{}).forEach(function(k){var a=S[f][k],r=R[f][k];if(!a||newer(r,a))S[f][k]=r})});
  S.pathReset=S.pathReset||{};Object.keys(R.pathReset||{}).forEach(function(k){if((R.pathReset[k]||0)>(S.pathReset[k]||0))S.pathReset[k]=R.pathReset[k]});
  S.dseen=S.dseen||{};Object.keys(R.dseen||{}).forEach(function(k){if((R.dseen[k]||0)>(S.dseen[k]||0))S.dseen[k]=R.dseen[k]});
  Object.keys(R.seenLesson||{}).forEach(function(k){S.seenLesson[k]=1});
  var seen={};S.log=(S.log||[]).concat(R.log||[]).filter(function(e){var k=e[0]+e[1];if(seen[k])return false;seen[k]=1;return true}).sort(function(a,b){return a[0]-b[0]}).slice(-4000);
  if(R.dlog){var dk={};S.dlog=(S.dlog||[]).concat(R.dlog).filter(function(e){var k=e[0]+e[2];if(dk[k])return false;dk[k]=1;return true}).sort(function(a,b){return a[0]-b[0]}).slice(-900)}
  S.days=S.days||{};Object.keys(R.days||{}).forEach(function(k){S.days[padKey(k)]=1});
  S.wdays=S.wdays||{};Object.keys(R.wdays||{}).forEach(function(k){S.wdays[k]=1});
  S.pdays=S.pdays||{};Object.keys(R.pdays||{}).forEach(function(k){S.pdays[k]=1});
  S.patdays=S.patdays||{};Object.keys(R.patdays||{}).forEach(function(k){S.patdays[k]=1});
  S.bgames=S.bgames||{};Object.keys(R.bgames||{}).forEach(function(k){if(!S.bgames[k])S.bgames[k]=R.bgames[k]});(function(){var bk=Object.keys(S.bgames).sort(function(a,b){return S.bgames[b].date-S.bgames[a].date});bk.slice(40).forEach(function(k){delete S.bgames[k]})})();
  S.fdays=S.fdays||{};Object.keys(R.fdays||{}).forEach(function(k){S.fdays[k]=1});
  if(R.hoy&&R.hoy.date){var hs0=S.hoy;if(!hs0||R.hoy.date>hs0.date||(R.hoy.date===hs0.date&&!hs0.done&&(R.hoy.done||(R.hoy.idx||0)>(hs0.idx||0)))){if(!(X.src==='hoy'&&cur&&!$('s-train').hidden))S.hoy=R.hoy}}
  if(R.gr){S.gr=S.gr||{};Object.keys(R.gr).forEach(function(k){if(!S.gr[k]||R.gr[k].at>S.gr[k].at)S.gr[k]=R.gr[k]})}
  if(R.lb){S.lb=S.lb||{};Object.keys(R.lb).forEach(function(k){if(!S.lb[k]||(R.lb[k]&&R.lb[k][5]&&!S.lb[k][5]))S.lb[k]=R.lb[k]});Object.keys(S.lb).sort(function(p,q){return S.lb[q][10]-S.lb[p][10]}).slice(24).forEach(function(k){delete S.lb[k]})}
  if(R.wdone&&R.wdone.date){if(!S.wdone||R.wdone.date>S.wdone.date)S.wdone=R.wdone;else if(R.wdone.date===S.wdone.date)Object.keys(R.wdone.k||{}).forEach(function(k){S.wdone.k[k]=1})}
  if(R.streak&&R.streak.last&&R.streak.n&&!R.days){var p=padKey(R.streak.last).split('-'),d=new Date(+p[0],+p[1]-1,+p[2]);for(var i=0;i<R.streak.n;i++){S.days[dkey(d)]=1;d.setDate(d.getDate()-1)}}
  syncStreak();
  if(R.daily){var rd=padKey(R.daily.date),sd=S.daily?padKey(S.daily.date):'';
    var rr=R.daily.rs||0,sr=S.daily?(S.daily.rs||0):0;   /* Dec 2: a daily that was reset (rs) wins over the same day's older copies */
    if(!S.daily||rd>sd||(rd===sd&&(R.daily.n||1)===(S.daily.n||1)&&rr>sr)||(rd===sd&&rr===sr&&(R.daily.n||1)===(S.daily.n||1)&&(R.daily.idx||0)>(S.daily.idx||0))){S.daily=R.daily;S.daily.date=rd}}
  if(S.daily&&S.daily.rs&&!S.daily.done&&S.days)delete S.days[padKey(S.daily.date)];   /* a reset day is not done until it really is */
  if((R.lastSync||0)>(S.lastSync||0))S.lastSync=R.lastSync;
  if(R.rating&&R.rating.rapid){var ra=S.rating||{};if((R.rating.d||0)>(ra.d||0)||((R.rating.d||0)===(ra.d||0)&&(R.rating.at||0)>(ra.at||0)))S.rating=R.rating}
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
}
function gh(path,method,body,keep){
  return fetch('https://api.github.com'+path,{method:method||'GET',keepalive:!!keep,headers:{'Authorization':'token '+CL.token,'Accept':'application/vnd.github+json'},body:body?JSON.stringify(body):undefined})
    .then(function(r){if(!r.ok)throw r.status;return r.json()});
}
function clStatus(){
  if(OPEN_URL){var ox=clErr?t('clErr',clErr):clBusy?t('clBusy'):CL.at?t('clOpenOk',new Date(CL.at).toLocaleTimeString(LANG,{hour:'2-digit',minute:'2-digit'})):t('clBusy');
    ['clStatus','clHome'].forEach(function(id){var el=$(id);if(el)el.textContent=ox});
    $('clSetup').hidden=true;$('clOn').hidden=false;$('bClLink').hidden=true;$('bClOff').hidden=true;$('clHome').classList.remove('warn');return}
  var tx=!CL.token?t('clOff'):clErr?t('clErr',clErr):clBusy?t('clBusy'):CL.at?t('clOk',new Date(CL.at).toLocaleTimeString(LANG,{hour:'2-digit',minute:'2-digit'})):t('clBusy');
  ['clStatus','clHome'].forEach(function(id){var el=$(id);if(el)el.textContent=tx});
  $('clSetup').hidden=!!CL.token;$('clOn').hidden=!CL.token;$('clHome').classList.toggle('warn',!CL.token);
}
function cloudPush(keep){
  if(OPEN_URL)return openPush(keep);
  if(!cloudOn())return Promise.resolve();clearTimeout(clTimer);clBusy=true;clStatus();
  var files={};files[GFILE]={content:JSON.stringify(payload())};
  return gh('/gists/'+CL.gist,'PATCH',{files:files},keep).then(function(){CL.at=now();clErr='';clSave()}).catch(function(e){clErr=String(e)}).then(function(){clBusy=false;clStatus()});
}
function cloudPull(){
  if(OPEN_URL)return openPull();
  if(!cloudOn())return Promise.resolve();clBusy=true;clStatus();
  return gh('/gists/'+CL.gist).then(function(g){var f=g.files&&g.files[GFILE];if(!f)return null;
    return f.truncated?fetch(f.raw_url).then(function(r){return r.text()}):f.content}).then(function(tx){
    if(tx){mergeProgress(JSON.parse(tx));clPulled=now()}clErr='';
  }).catch(function(e){clErr=String(e)}).then(function(){clBusy=false;return cloudPush()}).then(function(){if(!$('s-home').hidden)renderHome()});
}
function cloudSoon(){if(!cloudOn())return;clearTimeout(clTimer);clTimer=setTimeout(function(){cloudPush()},4000)}
function cloudConnect(token){
  CL.token=token.trim();CL.gist='';clErr='';clBusy=true;clStatus();
  return gh('/gists?per_page=100').then(function(list){
    var g=list.filter(function(x){return x.description===GDESC&&x.files&&x.files[GFILE]})[0];
    if(g){CL.gist=g.id;clSave();return cloudPull()}
    var files={};files[GFILE]={content:JSON.stringify(payload())};
    return gh('/gists','POST',{description:GDESC,public:false,files:files}).then(function(n){CL.gist=n.id;CL.at=now();clSave()});
  }).then(function(){clBusy=false;clStatus()}).catch(function(e){clBusy=false;CL.token='';clSave();clErr='';clStatus();$('clStatus').textContent=t('clBad',e)});
}
$('bClConnect').onclick=function(){var v=$('iToken').value.trim();if(!v)return;var m=v.match(/#connect=([^&\s]+)/);if(m)v=decodeURIComponent(m[1]);$('iToken').value='';cloudConnect(v)};
/* connect another device in one step: a private link that carries the token in the #fragment (never sent to any server) */
$('bClLink').onclick=function(){if(!CL.token)return;var url=location.origin+location.pathname+'#connect='+encodeURIComponent(CL.token);
  var done=function(){$('clLinkNote').hidden=false};
  if(navigator.share){navigator.share({title:t('clLinkT'),url:url}).then(done).catch(function(){})}
  else if(navigator.clipboard){navigator.clipboard.writeText(url).then(done).catch(function(){prompt('',url);done()})}else{prompt('',url);done()}};
$('bClOff').onclick=function(){CL={token:'',gist:'',at:0};clSave();clStatus()};
$('bClNow').onclick=function(){cloudPull()};
$('clHome').onclick=function(){if(!CL.token)go('data')};
document.addEventListener('visibilitychange',function(){if(!cloudOn())return;
  if(document.hidden)cloudPush(true);else if(now()-clPulled>60000)cloudPull()});

/* ====================================================================================================================================
   HOY (Dec 28 2026). His words: "I don't know if my patterns are going to my game… when I play it's a totally different person"; "I bring my
   bishop out and it was guarding a pawn: I don't even see that their piece is pointing at it"; "when I try to check I spend a lot of time";
   "if the app is not working, what should we do?"; "I don't care how the exercise is called, I just want to get better".
   Measured on 595 rapid games (~/ChessOUT-datos/transferencia): from move 9 on his big mistakes fell 7.4 → 6.5 per 100 moves, but his opponents'
   fell the same; what DID carry over is the openings with Black (big mistakes in moves 1-10: 0.25 a game → 0.09), the one thing he practises in
   the same positions he then meets. So the daily is ONE session of about 15 minutes with the situation of a game, not a drill:
     1. mist  = the moments of his newest real games where one move cost material (S.lb from the phone's tracker, MIOS = tools/mios.py);
     2. alarm = a 12-move game that goes on from one of those moments, LOOKING FIRST: after each move of the opponent he taps what the piece
                that moved attacks (one tap, or «Nada») before his pieces move. The question fades (S.drill.look.lvl 1 every move → 2 one of
                two → 3 one of four → 4 never: he looks by himself), because in a game nobody asks;
     3. line  = one opening line (White every other day: his White opening mistakes did not go down).
   Everything else on the home is optional. A finished session is the day of the streak.
   ==================================================================================================================================== */
function lkSq(r,f){return 'abcdefgh'[f]+(r+1)}
function lkAtk(g,r,f){var p=g[r][f],o=[];if(!p)return o;
  var add=function(a,b){if(a<0||b<0||a>7||b>7)return false;o.push(lkSq(a,b));return !g[a][b]},ray=function(D){D.forEach(function(d){var a=r+d[0],b=f+d[1];while(add(a,b)){a+=d[0];b+=d[1]}})},
    di=[[1,1],[1,-1],[-1,1],[-1,-1]],st=[[1,0],[-1,0],[0,1],[0,-1]];
  if(p.t==='p'){var s=p.c==='w'?1:-1;add(r+s,f-1);add(r+s,f+1)}else if(p.t==='n')[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].forEach(function(d){add(r+d[0],f+d[1])});
  else if(p.t==='k')di.concat(st).forEach(function(d){add(r+d[0],f+d[1])});else ray(p.t==='b'?di:p.t==='r'?st:di.concat(st));return o}
/* every square a colour attacks (or guards) → the squares of the pieces that do it */
function lkMap(fen,col){var g=botGrid(fen),M={};for(var r=0;r<8;r++)for(var f=0;f<8;f++)if(g[r][f]&&g[r][f].c===col)lkAtk(g,r,f).forEach(function(s){(M[s]=M[s]||[]).push(lkSq(r,f))});return M}
/* everyone of a colour who can take part in a trade on that square, also from behind another piece (queen behind the bishop) */
function lkAll(g0,sq,col){var g=g0.map(function(r){return r.slice()}),o=[];for(;;){var nw=[];for(var r=0;r<8;r++)for(var f=0;f<8;f++)if(g[r][f]&&g[r][f].c===col&&lkAtk(g,r,f).indexOf(sq)>=0)nw.push([r,f]);if(!nw.length)return o;nw.forEach(function(x){o.push(lkSq(x[0],x[1]));g[x[0]][x[1]]=null})}}
/* Dec 28, night, v511. His words: "it's not serious: I make mistakes and it only cares whether I touched what it points at"; "let me tap not one but
   everything that is in danger with the last move — what the rook uncovered too, and the king if there is a check or a mate"; "will the time I take
   to look matter?"; "think it first, it's not about agreeing with me". Measured on his 589 rapid games of Oct–Dec (1658 mistakes): tapping what is in
   danger BEFORE he moves shows 10 % of them, looking at what HIS move leaves in danger shows 26 % (and it includes nearly all the others). What was
   already in danger before their last move is only 1–2 % of the positions, so "everything in danger now" and "with the last move" are the same thing.
   So the levels are two questions, not one that fades: 1 = after their move, tap all that is in danger (learn to see); 2 = after HIS move, what does it
   leave in danger, and if he sees it he may change it for free (10 s); 3 = the same, one move in three (6 s); 4 = nobody asks and nothing rings.
   In danger = they win something by taking it once the exchange is over (seeJ ≥ 1), check, or a mate in 1. nf = the position with THEM to move. */
function dngOf(nf,me,o){o=o||{};var n=new Chess(nf),opp=me==='w'?'b':'w',A1=lkMap(nf,opp),D=lkMap(nf,me),g=botGrid(nf),T0={},R=[],P=[],N={},ks=kingSq(n,me);(o.T||[]).forEach(function(x){T0[x.sq]=x});
  for(var a=0;a<8;a++)for(var f=0;f<8;f++){var p=g[a][f],s=lkSq(a,f),at=A1[s];if(!p||p.c!==me||p.t==='k'||!at)continue;
    var x=T0[s],by=x?x.by:at.slice().sort(function(q,w){return (VAL[n.get(q).type]||99)-(VAL[n.get(w).type]||99)})[0],df=D[s]||[],v=seeJ(n,s),va=VAL[n.get(by).type]||99;
    if(v>=1)(p.t==='p'?P:R).push({sq:s,p:p.t,by:by,df:df,v:v,pin:df.length&&va>=VAL[p.t]?dngPin(nf,me,s,by,df):null,k:!df.length?'loose':va<VAL[p.t]?'cheap':lkAll(g,s,opp).length>lkAll(g,s,me).length?'more':'weak',open:!!(x&&o.to&&by!==o.to&&x.k!=='back'),old:!!(o.was&&o.was(s))});
    else N[s]={sq:s,p:p.t,by:by,df:df,one:!!x&&df.length===1}}
  if(o.chk)R.push({sq:ks,p:'k',k:'chk',by:(A1[ks]||[])[0],v:100});
  else{var mm=mateIn1For(nf,opp),q=mm?n.move(mm,{sloppy:true}):null;if(q){n.undo();R.push({sq:ks,p:'k',k:'mate',san:mm,by:q.from,to:q.to,v:200})}else if(n.moves().some(function(z){return /\+/.test(z)}))N[ks]={sq:ks,p:'k'}}
  R.sort(function(q,w){return w.v-q.v});P.sort(function(q,w){return w.v-q.v});return {R:R,P:P,N:N,me:me}}
function dzN(x){return x.p==='k'?t('dgKing'):t('dgPc',pcName(x.p),x.sq)}
function dzTx(x){return x.k==='chk'?t('dg_chk'):x.k==='mate'?t('dg_mate',esc(x.san)):x.pin?t('dg_pin',pcName(x.p),x.sq,pcName((B.chess.get(x.pin.g)||{type:'p'}).type),x.pin.g):t('dg_'+x.k,pcName(x.p),x.sq)+(x.open?' '+t('dgOpen'):x.old?' '+t('dgOld'):'')}
function dzFar(x){return x.k!=='chk'&&x.by&&Math.max(Math.abs(x.sq.charCodeAt(0)-x.by.charCodeAt(0)),Math.abs(+x.sq[1]-+x.by[1]))>=3}
/* a guard that cannot take back because it is pinned to the king (his screenshot: Re1, and the e6 pawn no longer guards d5: "I can't recapture, there would
   be a check"): the count said "more attackers than guards", which was not the reason. {g: guard, from: the piece that pins, k: king} or null */
function dngPin(nf,me,sq,by,df){try{var c=new Chess(nullFen(nf)),ks=kingSq(c,me),opp=me==='w'?'b':'w';if(c.in_check())return null;var a=new Chess(nf);if(!a.move({from:by,to:sq,promotion:'q'})||a.in_check())return null;
  var can=a.moves({verbose:true}).filter(function(m){return m.to===sq}).map(function(m){return m.from});for(var i=0;i<df.length;i++){var g=df[i];if(g===ks||can.indexOf(g)>=0)continue;var h=new Chess(c.fen());h.remove(g);var z=lkMap(h.fen(),opp)[ks];if(z&&z.length)return {g:g,from:z[0],k:ks}}}catch(e){}return null}
/* his taps against the board: every piece (and the king) counts; a pawn only when nothing bigger is in danger; a piece that is attacked but well guarded is
   never wrong; a piece nobody attacks is. key = the square that mattered in his game */
function dngJudge(L,sel,key){var has=function(x){return sel.indexOf(x.sq)>=0},need=L.R.length?L.R:L.P,all=L.R.concat(L.P),miss=L.R.length?L.R.filter(function(x){return !has(x)}):L.P.length&&!L.P.some(has)?L.P.slice(0,1):[],
    bad=sel.filter(function(s){return !all.some(function(x){return x.sq===s})&&!L.N[s]}),ok=!miss.length&&!bad.length,tx;
  var low=function(z){return z.charAt(0).toLowerCase()+z.slice(1)};
  if(miss.length)tx=t('dgMiss',low(dzTx(miss[0])))+(miss[1]?' '+t('dgAlso',dzN(miss[1])):'')+(dzFar(miss[0])?' '+t('lkFar'):'');
  else if(bad.length){var c=new Chess(B.chess.fen()),pb=c.get(bad[0]);tx=t(pb&&pb.type==='k'?'dgSafeK':'dgSafe',pb?pcName(pb.type):'',bad[0])}
  else if(all.length){var top=need.filter(has)[0]||need[0],oth=all.filter(function(x){return x!==top&&!has(x)})[0]||all.filter(function(x){return x!==top})[0];tx=dzTx(top)+(oth?' '+t('dgAlso',dzN(oth)):'')}
  else{var ns=Object.keys(L.N).map(function(k){return L.N[k]}).filter(function(x){return x.p!=='k'}),n1=ns.filter(function(x){return x.sq===key})[0]||ns.filter(function(x){return x.one})[0],g=n1&&n1.df.length===1?B.chess.get(n1.df[0]):null;
    tx=t('dgNone')+(g?' '+t('dgOne',pcName(n1.p),n1.sq,pcName(g.type),n1.df[0]):'')}
  return {ok:ok,miss:miss,all:all,tx:tx}}
/* the question itself. o = {L, ask(), done(v), none (label), key}. He taps as many as he sees and presses the one button */
function dngAsk(o){var L=o.L;if(!L){o.done(null);return}var tok=cur.lk={},c0=cur,t0=now(),sel=[];B.sel=null;B.targets=[];B.onMove=null;B.arrows=[];B.rings={};B.locked=false;drawBoard();o.ask();
  alarmBar('<button class="btn lkno" id="lkNone" type="button"><span>'+(o.none||t('lkNone'))+'</span></button>');
  var fin=function(){if(cur!==c0||cur.lk!==tok||EXP)return;cur.lk=null;B.onTap=null;B.locked=true;var J=dngJudge(L,sel,o.key);
    $('choices').hidden=true;$('choices').innerHTML='';$('choices').className='choices';
    B.rings={};J.all.forEach(function(x){B.rings[x.sq]=sel.indexOf(x.sq)>=0?'g':'r'});B.arrows=J.all.slice(0,4).filter(function(x){return x.by}).map(function(x){return {from:x.by,to:x.to||x.sq,c:'#B4202F'}});J.all.slice(0,4).forEach(function(x){if(x.pin)B.arrows.push({from:x.pin.from,to:x.pin.k,c:'#F0B429'})});drawBoard();
    o.done({ok:J.ok,sec:Math.round((now()-t0)/100)/10,L:L,sel:sel,far:J.miss.some(dzFar),miss:J.miss.map(function(x){return x.k}).join('+'),txt:'<b>'+(J.ok?'✓':'✗')+'</b> '+J.tx})};
  $('lkNone').onclick=function(){fin()};
  B.onTap=function(sq){var p=B.chess.get(sq);if(!p||p.color!==L.me)return;var i=sel.indexOf(sq);if(i>=0)sel.splice(i,1);else sel.push(sq);B.rings={};sel.forEach(function(x){B.rings[x]='r'});drawBoard();
    var b=$('lkNone');if(b){b.firstChild.firstChild.nodeValue=sel.length?t('lkOk'):(o.none||t('lkNone'));   /* the text node, not the children: a new child would lock the button 0.4 s */ b.classList.toggle('primary',!!sel.length)}}}
function lkSt(){var s=S.drill.look;if(!s||typeof s!=='object')s=S.drill.look={lvl:1,runs:0,up:0,h:[]};if(s.lvl>2)s.lvl=2;return s}
/* Dec 28, afternoon, v513. His words: "I finish the exercise and it comes out again that I have to tap what is in danger… maybe it is not so necessary: many
   pieces are attacked but guarded. Do you think it is good for me?". His data that day: in the moments of his games he tapped right 10 of 10; in the short
   game, where the question came before EVERY move (12 a game), 21 of 33 — and that is where it helps least (before moving it shows 10 % of his mistakes,
   what his own move leaves shows 26 %). So the question is asked once per moment, and the short game is just played: it stops only on a mistake.
   A mistake stops the game before they answer: he looks for what he left in danger, then puts it right (it still counts) or goes on, and they take it */
function alGate(A,x,go){var it=x.it,aft=x.fen,L=null,cp=null;
  var stop=function(html,good){B.locked=true;B.onMove=null;if(!B.arrows.length&&x.rep){var ra=arrowFor(aft,x.rep,'#B4202F');B.arrows=ra?[ra]:[];drawBoard()}
    $('fb').className='feedback '+(good?'good':'bad');$('fb').innerHTML=html;
    alarmBar('<button class="btn" id="bAlFix" type="button">↩ '+t('alFix')+'</button><button class="btn primary" id="bAlGo" type="button">'+t('alGo')+'</button>');tapLock($('bAlFix'),400);tapLock($('bAlGo'),400);
    var off=function(){$('choices').hidden=true;$('choices').className='choices';B.rings={};B.arrows=[];drawBoard();$('fb').className='feedback';$('fb').textContent='';$('prompt').innerHTML=alarmHead()};
    $('bAlGo').onclick=function(){if(cur.alarm!==A||A.over)return;off();go()};
    $('bAlFix').onclick=function(){if(cur.alarm!==A||A.over)return;off();alTakeBack(A,it,1)}};
  try{cp=x.rep?new Chess(aft).move(x.rep,{sloppy:true}):null;L=dngOf(aft,A.me)}catch(e){}
  if(!(cp&&cp.captured&&L&&L.R.concat(L.P).some(function(q){return q.sq===cp.to}))){stop(x.why,false);return}
  dngAsk({L:L,none:t('dgDont'),ask:function(){$('fb').className='feedback';$('fb').textContent='';$('prompt').innerHTML=alarmHead().replace(/<div class="bigq">[\s\S]*<\/div>$/,'<div class="bigq"><b>'+t('dgQ1','<span class="mono">'+esc(it.san)+'</span>')+'</b></div>')},
    done:function(w){if(cur.alarm!==A||A.over)return;if(w)dlog('look:e',aft,w.ok,w.sec,0,it.san+(w.miss?' !'+w.miss:''));stop(w?w.txt:x.why,!!(w&&w.ok))}})}
/* up after 4 games with at most one mistake in 8+ moves; back when, alone, he loses something he only had to look at */
function lkEnd(A,why){if(!A.look||why==='stop')return '';var st=lkSt(),lv=st.lvl,g=Math.max(0,A.n-A.alarms);
  if(!(cur.it&&cur.it.again)||A.n>=6){st.runs=(st.runs||0)+1;st.h=(st.h||[]).concat([[today(),A.look,g,A.n,A.alarms,Math.round(now()/1000)]]).slice(-60);
    if(A.look<2){if(A.alarms<=1&&A.n>=8){st.up=(st.up||0)+1;if(st.up>=4){st.lvl=2;st.up=0}}}
    else if((A.list||[]).some(function(x){return x.fen&&x.prev&&x.line&&/^(last|guard|land|was)$/.test(misKind(x.fen,x.prev,x.line).k)})){st.lvl=1;st.up=0}save()}
  return t('lkSum',g,A.n)+(st.lvl>lv?' '+t('lkUp'):'')}
/* what he did not look at: from the board, never from the evaluation */
function misKind(fen,prev,line){var c=new Chess(fen),me=c.turn(),opp=me==='w'?'b':'w',m=c.move(line[0],{sloppy:true});if(!m)return {k:'',tx:''};var fa=c.fen(),x0=null,q=line[1]?new Chess(fa).move(line[1],{sloppy:true}):null;if(!q)return {k:'',tx:''};
  if(q.captured)x0=new Chess(fa).get(q.to);var Q='<b class="mono">'+esc(q.san)+'</b>',D0=lkMap(fen,me),D1=lkMap(fa,me),A0=lkMap(fen,opp),lm=null;try{var ls=lastSanTo(prev,fen);lm=ls?new Chess(prev).move(ls,{sloppy:true}):null}catch(e){}
  var was=wasThere(fen,line[1])?' '+t('mwThere'):'';
  if(q.captured&&x0){if(q.to===m.to)return {k:'land',tx:t('mwLand',pcName(m.piece),Q)};
    if((D0[q.to]||[]).indexOf(m.from)>=0&&(D1[q.to]||[]).indexOf(m.to)<0)return {k:'guard',sq:q.to,tx:t('mwGuard',pcName(m.piece),pcName(x0.type),q.to,Q)};
    if((A0[q.to]||[]).indexOf(q.from)>=0)return lm&&q.from===lm.to?{k:'last',sq:q.to,tx:t('mwLast',pcName(x0.type),q.to,Q)}:{k:'was',tx:t('mwWas',pcName(x0.type),q.to,Q)}}
  return {k:/[+#]/.test(q.san)?'chk':'thr',tx:t(/#/.test(q.san)?'mwMate':/\+/.test(q.san)?'mwChk':'mwThr',Q)+(/#/.test(q.san)?'':was)}}
/* the moments of his games, newest first: the phone's own (S.lb, new games) and the bank (MIOS) */
function misRows(){var o=[],h={};Object.keys(S.lb||{}).forEach(function(k){var r=S.lb[k],ct=k.indexOf('mc:')===0?1:0;if(r&&r[0]){h[ct?k:r[11]]=1;o.push({id:k,r:r,nw:1,ct:ct})}});(window.MIOS||[]).forEach(function(r){if(!h[r[11]])o.push({id:'mi:'+r[11]+':'+r[12],r:r})});
  /* Dec 28, night: the preparing moves he let go (MIOSA, tools/mios_ataque.py): at = 1 */
  (window.MIOSA||[]).forEach(function(r){o.push({id:'mi:'+r[11]+':'+r[12],r:r,at:1})});
  /* Dec 29, v520: the calm moments (MIOSC, tools/mios_calma.py): ct = 1, see loadCalm */
  (window.MIOSC||[]).forEach(function(r){var id='mc:'+r[11]+':'+r[12];if(!h[id])o.push({id:id,r:r,ct:1})});
  return o.sort(function(a,b){return b.r[10]-a.r[10]||a.r[12]-b.r[12]})}
function attTx(r){var g=r[15]||[];return howTag([r[0],r[1],r[2],[r[4][0]],r[4],r[5],g[0],1,'',0,r[6],g[1],g[2],g[3],g[4]])}
/* Dec 29, v516 (his screenshot: 10.Kf2, queen and bishop attacked, "every move I was losing… it's so difficult"): he was 4 points UP and +2.7 with the
   right move; the app said only "La buena era Qa4". Now (1) the material shows while he thinks, as in a real game, and (2) the good line says WHY:
   r[15] = {es,en} from tools/mios_why.py (what falls, what you take back, what it stops or threatens), checked with Stockfish. The moments the
   phone makes from his new games get the material part here (same rules: equal trades cancel out, and the count must agree with the evaluation) */
function anPlay(fen,L){var c=new Chess(fen);L.forEach(function(s){c.move(s,{sloppy:true})});return c}
function misWhy(x){var r=x.r;if(x.at)return attTx(r);if(r[15]&&r[15].es)return tt(r[15]).replace('quedas igualado','el material queda igualado');if(r.length>15)return '';
  try{var c=new Chess(r[0]),c0=new Chess(r[0]),me=c.turn(),m0=bal(c,me),pv=padPv(r[0],r[4]),W=[],L=[],first=null,g;
    for(var i=0;i<pv.length;i++){var m=c.move(pv[i],{sloppy:true});if(!m)break;if(i===0)first=m;if(m.captured)(m.color===me?W:L).push({p:m.captured,to:m.to,san:m.san,i:i})}
    if(c.in_checkmate())return '';g=bal(c,me);
    W.slice().sort(function(a,b){return VAL[b.p]-VAL[a.p]}).forEach(function(w){var k=-1;L.forEach(function(l,j){if(k<0&&VAL[l.p]===VAL[w.p])k=j});if(k>=0){L.splice(k,1);W.splice(W.indexOf(w),1)}});
    var sum=function(A){return A.reduce(function(s,q){return s+VAL[q.p]},0)},big=function(A){return A.slice().sort(function(a,b){return VAL[b.p]-VAL[a.p]||a.i-b.i})[0]},ev=r[8]/100;
    if(Math.abs(ev-g)>2.4||(g>m0&&ev<g-1.4)||g-m0!==sum(W)-sum(L))return '';
    var up=function(won){return g>0?t(won?'mwUp2':'mwUp',g):g===0?t('mwEq'):t('mwDn',-g)},q;
    if(g>m0&&W.length&&!L.length){q=big(W);return q.i===0?t('mwWin0',pcName(q.p),q.to,up(1)):t('mwWin',pcName(q.p),q.to,esc(q.san),up(1))}
    if(g>m0&&W.length)return t('mwTrade',up(1));
    if(g<m0&&L.length){q=big(L);var z=c0.get(q.to);if(q.i>3||!z||z.color!==me||z.type!==q.p)return '';var hs=padPv(r[0],r[7]);if(outcome(r[0],hs,me,hs.length).mate||bal(anPlay(r[0],hs),me)<g){}else return '';var b=W.length?big(W):null;
      return t('mwFall',pcName(q.p),q.to)+' '+(b?t('mwBack',pcName(b.p),/\+/.test(b.san)?t('mwWchk'):'',esc(b.san),up()):t('mwLeast',up()))}
    return g===m0&&!W.length&&!L.length&&first?t(ev-g<-.6?'mwNoneW':'mwNone',esc(first.san),up()):''}catch(e){return ''}}
function misById(id){if(RGR[id])return {id:id,r:RGR[id],gr:1};return misRows().filter(function(x){return x.id===id})[0]}
function misNew(since){return misRows().filter(function(x){return x.nw&&!seenAny('mi:'+x.r[0])&&x.r[10]*1000>(since||0)})}
/* n moments: never seen first (newest first); one he missed comes back once after 6 days */
/* Dec 29, v520 ("my time management is horrible… up to a minute, 30 seconds, three moves in a row"). 106 games since Dec 14: he spends the same ~12 s
   when ONE move is good and when SIX are; a third of his 25-second thinks are in positions where nobody can win anything and most moves are fine; at
   move 25 he is 111 s behind opponents who make just as many mistakes. And the session made it worse: every moment had something hidden, so he learned
   to suspect every position. Now 2 of the 6 are calm ones of his own games, not labelled: any sound move is right, and the verdict compares his seconds
   with the ones he spent in the game */
function misPick(n){if(n>=6){var L0=misPick(n-2),cg={},cl=misRows().filter(function(x){if(!x.ct||cg[x.r[11]]||seenAny('mi:'+x.r[0]))return false;cg[x.r[11]]=1;return true}).slice(0,2);
    cl.forEach(function(x){L0.splice(Math.floor(Math.random()*(L0.length+1)),0,x)});return L0}
  var A=misRows().filter(function(x){return !x.ct}),g={},one=[],more=[],bk=A.filter(function(x){var s=S.ideas[x.id];return s&&s.last===0&&now()-(s.t||0)>6*864e5}).slice(0,n>=5?2:1);
  A.forEach(function(x){if(x.at||seenAny('mi:'+x.r[0]))return;if(g[x.r[11]])more.push(x);else{g[x.r[11]]=1;one.push(x)}});
  /* Dec 28, night: one habit at a time. First his new games (the phone's), then the moments that LOOKING would have saved (r[14]: a piece attacked,
     a guard that left, a square under fire), one quiet threat for every four of those; one moment per game first */
  var see=function(x){return x.nw||/^(last|guard|was|land)$/.test(x.r[14]||'')},mix=function(L){var a=L.filter(see),b=L.filter(function(x){return !see(x)}),o=[];while(a.length||b.length){o=o.concat(a.splice(0,4),b.splice(0,1))}return o},nw=mix(one).concat(mix(more));
  var L=(bk.length&&nw.length>=n-bk.length?nw.slice(0,n-bk.length).concat(bk):nw.slice(0,n).concat(bk)).slice(0,n);
  /* his idea that night: "the opposite one: tap what THEY have in danger… though my opponents don't give pieces away any more; what I need are preparing
     moves: attack something with two pieces, a pin". Measured on his 595 games: a free piece shows up in 4 % of his moves and he takes 84 % of them; a quiet
     move that attacks something which falls next is 15 % of his mistakes. So no new exercise: one moment of the five is of that kind, and nobody says which */
  if(n>=4){var at=A.filter(function(x){return x.at&&!seenAny('mi:'+x.r[0])})[0];if(at){if(L.length>=n)L.splice(n-1-bk.length,1);L.splice(Math.min(L.length,1+Math.floor(Math.random()*3)),0,at)}}
  return L}
/* Dec 28, night ("if that is really what I have to improve, let's do that, and more time on it"): 5 moments (of 5 different games) and TWO games with the
   question; the opening line left the session — it has its own tab (it came back in v515: hoyLine) */
/* the look-first game starts from ANOTHER position of his games: one where the game was level and one move of his ruined it (BLPOOL, then his other
   moments, then calm level starts), never seen before. Dec 28, night ("I already did that exercise, look at the piece and the move, and it comes out
   again"): it used to go on from one of the moments he had just solved, so the same position and the same question came twice in two minutes */
function lookGame(P){var u=P.lg=P.lg||{},no={};P.forEach(function(x){no[mdKey(x.r[0])]=1});
  var ok=function(f){return f&&!no[mdKey(f)]&&!u[mdKey(f)]&&!seenAny('mi:'+f)},one=function(L,f){for(var i=0;i<L.length;i++)if(ok(f?f(L[i]):L[i][0]))return L[i];return null},g=one(window.BLPOOL||[]),m;
  if(!g){m=one(misRows(),function(x){return !x.at&&!x.ct&&Math.abs(x.r[8])<=150?x.r[0]:null});g=m?m.r:one(alarmPool())}
  if(!g)return {t:'alarm',look:1};u[mdKey(g[0])]=1;return {t:'alarm',look:1,fen:g[0],prev:g[1],mine:m?m.id:undefined}}
/* Dec 28, night, v515 ("the new daily section feels very short… whatever you see as necessary"): one opening line opens the session again, as a game does. The
   openings are the only thing that clearly reached his games (Black, moves 1-10: a serious mistake in 1 of 4 games → 1 of 11), White has not improved
   (1 of 4-5 both before and after) → London every other day, Caro-Kann and Slav in between. Only ESSENTIAL lines: one not learned yet, or (every other
   time, and when all are learned) the one he knows and played longest ago (61 of his last 101 lines were right at the first try). No agrS / pathNow
   here: this runs when the home is drawn, and those replay the lines */
function hoyLine(){var d=Math.floor((now()-new Date().getTimezoneOffset()*6e4)/864e5),op=d%2?'london':['caro','slav'][(d>>1)%2],nw=linePath(op).filter(function(i){return !pathDone(op,i)})[0],old=pathOld(op),i=nw==null?old:old==null||(d>>1)%2===(op==='london'?0:(d>>2)%2)?nw:old;
  return i==null?null:{t:'line',op:op,i:i,hk:'l'+op+i}}
function hoyItems(){var ln=hoyLine(),op=ln?ln.op:'london',r=ritItem(),P=((r&&r.ids)||[]).map(misById).filter(Boolean);if(!P.length)P=misPick(6);
  var it=[rhItem(op)||lookGame(P)].concat(r?[r]:P.map(function(x){return {t:'mist',id:x.id}}),[ownItem()||lookGame(P)]);
  it.forEach(function(q,i){q.hk=q.t==='mist'?'m'+q.id:q.t==='rit'?'r0':'g'+i});return ln?[ln].concat(it):it}
/* Dec 28, night, v511 ("I think I can go on without doing it, so it is very easy to mark that I did the day, no? The streak"): he was right — a game lost on
   move 3 and Siguiente counted. Now a moment counts when he finds the move (at once, with «Otra vez», or when it comes back at the end) and a game when he
   has played 12 moves in it, all its tries together, or won it. What is missing comes back at the end of the session; the day is stamped only when nothing
   is. h.ok = {key:1}, h.mv = {key: moves}, h.tr = {key: times it came back} (after 4 it lets him go: never a trap) */
var HOY_MV=12;
function hoyOn(){return X.src==='hoy'&&S.hoy&&S.hoy.v>=2&&!S.hoy.done}
/* Dec 29, v518 ("everything repeats, the exercises… I don't understand the shape of the new streak"): he was right: 8 planned steps became 16 that day
   (the line 2 times, the two games 3 times each, two moments 2 and 3 times). Now the rule is one he can say aloud: 8 steps, each one once; when they are
   done the day counts. A moment he played (right, wrong or out of time) is done: a miss comes back in another session, 6+ days later (misPick). Only one
   he did not try («Respuesta») comes back at the end, once (h.sk). A game counts with 12 moves played, a win, or its 3rd try (h.gt) */
function hoyOk(h,x){return !!((h.ok||{})[x.k]||(x.kd==='mist'&&((x.fi<h.idx&&!(h.sk||{})[x.k])||((h.tr||{})[x.k]||0)>=1))||((x.kd==='look'||x.kd==='win')&&(((h.mv||{})[x.k]||0)>=HOY_MV||((h.gt||{})[x.k]||0)>=3))||((h.tr||{})[x.k]||0)>=4||(x.kd!=='look'&&x.kd!=='win'&&x.kd!=='mist'&&x.kd!=='line'&&x.to<h.idx))}
function hoyKeyAt(i){var K=hoyKeys(X.items.slice(0,i+1));return X.items[i]&&X.items[i].hk||(K.length?K.sort(function(a,b){return b.to-a.to})[0].k:null)}
function hoyMark(k){if(!hoyOn()||!k)return;S.hoy.ok=S.hoy.ok||{};S.hoy.ok[k]=1;save()}
function hoyMoves(n,won){if(!hoyOn())return null;var k=hoyKeyAt(X.i);if(!k)return null;S.hoy.mv=S.hoy.mv||{};S.hoy.mv[k]=(S.hoy.mv[k]||0)+n;if(n>=2){S.hoy.gt=S.hoy.gt||{};S.hoy.gt[k]=(S.hoy.gt[k]||0)+1}if(won){S.hoy.ok=S.hoy.ok||{};S.hoy.ok[k]=1}save();return (S.hoy.ok||{})[k]||((S.hoy.gt||{})[k]||0)>=3?HOY_MV:S.hoy.mv[k]}
function hoyFill(){if(!hoyOn()||X.i<X.items.length)return;var h=S.hoy;h.idx=X.i;hoyKeys(X.items).forEach(function(x){if(hoyOk(h,x))return;h.tr=h.tr||{};h.tr[x.k]=(h.tr[x.k]||0)+1;var q=x.q;
  X.items.push(q.t==='mist'?{t:'mist',id:q.id,hk:x.k,rp:1}:q.t==='line'?{t:'line',op:q.op,i:q.i,hk:x.k,again:1}:q.t==='win'?{t:'win',own:q.own,fen:q.fen,prev:q.prev,hk:x.k,again:1,rp:1}:Object.assign({t:'alarm',n:q.n||12,look:1,mine:q.mine,fen:q.fen,prev:q.prev,hk:x.k,again:1,rp:1},q.rh?{rh:1,op:q.op,g:q.g,c:q.c}:{}))})}
function hoySteps(){var h=S.hoy,K=h?hoyKeys(h.items):[];return [h&&h.done?K.length:K.filter(function(x){return hoyOk(h,x)}).length,K.length]}
function hoyNow(){var td=today();if(S.hoy&&S.hoy.date===td&&S.hoy.v>=2&&!S.hoy.done&&S.hoy.idx>0&&(!cur||$('s-train').hidden)){var sp=hoySteps();if(sp[1]&&sp[0]===sp[1]){S.hoy.done=true;S.hoy.at=now();S.hoy.idx=S.hoy.items.length;S.fdays=S.fdays||{};S.fdays[td]=1;save()}}   /* only old repeats were left */
if(!S.hoy||S.hoy.date!==td)S.hoy={date:td,v:2,items:hoyItems(),idx:0,done:false};else if(!S.hoy.idx&&!S.hoy.done&&!S.hoy.ok&&!S.hoy.mv){S.hoy.items=hoyItems();S.hoy.v=2}
  else if(!S.hoy.done&&(!cur||$('s-train').hidden)){var hv={};S.hoy.items.forEach(function(q){if(q.t==='mist')hv[q.id]=1});S.hoy.items=S.hoy.items.map(function(q,j){if(j<S.hoy.idx||q.t!=='mist'||misById(q.id))return q;   /* its moment left the bank (Dec 28: it came too late) → an earlier one of the same game */
    var g=q.id.split(':')[1],x=misRows().filter(function(y){return y.r[11]===g&&!hv[y.id]&&!y.ct===!/^mc:/.test(q.id)})[0];if(!x)return null;hv[x.id]=1;return {t:'mist',id:x.id,hk:q.hk}}).filter(Boolean)}return S.hoy}
function startHoy(){var h=hoyNow();if(!h.done){save();startSession(h.items,'hoy',h.idx);X.back='home';return}
  var N=misNew(h.at).slice(0,3);var P=N.length?N:misPick(2);var ops=['london','caro','london','slav'],nh=(rhSt().runs||0)%4;startSession(N.length?P.map(function(x){return {t:'mist',id:x.id}}):[rhItem(ops[nh])||lookGame(P),ritItem()].filter(Boolean),'hoy2');X.back='home'}
function saveHoy(){if(X.src!=='hoy'||!S.hoy)return;var h=S.hoy;h.items=X.items.map(function(q){var o=Object.assign({},q);delete o._g;return o});h.idx=X.i;if(X.i>=X.items.length&&!h.done){h.done=true;h.at=now();S.fdays=S.fdays||{};S.fdays[h.date]=1}save()}
/* Dec 28, later ("I have already done these sections today, but it says Empezar: is it the same?"): when today already counts for the streak and the
   session is untouched, the card says so and offers it as one more */
/* Dec 28, night (his screenshot: "3 partidas", "Una apertura · undefined"): ↺ Otra vez and «Dale mate» insert items into the session. Only what was
   planned counts: one key per moment, per game (its start) and per line; a repeat belongs to the game it repeats */
function hoyKeys(items){var K=[],last=null;(items||[]).forEach(function(q,i){var kd=q.t==='alarm'?'look':q.t,k=null;
    if(q.hk)k=q.hk;else if(q.t==='mist')k='m'+q.id;else if(q.t==='line')k='l'+q.op+q.i;else if(q.t==='alarm'){k=q.fen?'g'+q.fen:'p'+i;if(q.again&&last&&last.kd==='look')k=last.k}
    if(!k){if(last)last.to=i;return}var x=K.filter(function(y){return y.k===k})[0];if(!x){x={k:k,kd:kd,q:q,to:i,fi:i};K.push(x)}x.to=i;last=x});return K}
/* the home's height = what is really free above the tab bar (the installed app has the clock on top and the home line below) */
function fitHome(){var h=$('s-home'),b=$('tabbar');if(!h||h.hidden||!b||b.hidden)return;var y=h.getBoundingClientRect().top+window.scrollY,z=b.getBoundingClientRect().top;if(z>300&&z-y>300)h.style.setProperty('--hh',Math.floor(z-y-14)+'px')}
window.addEventListener('resize',fitHome);
/* how far the look at his newest game is (live), and what came out of it */
function hoyPct(){var e=$('hoyS');if(e&&e.getAttribute('data-scan')&&!$('s-home').hidden)e.textContent=t('hoyScan',TRK.url?TRK.pct||0:0)}
function hoyLast(at){var g=Object.keys(S.games).map(function(k){return S.games[k]}).filter(function(x){return x.tc==='rapid'&&(x.date||0)*1000>(at||0)}).sort(function(a,b){return b.date-a.date})[0];return g&&g.mk?g.ck?t('hoyNew')+'. '+hoyCk(g)+'.':t(g.mk.b?'hoySeen':'hoySeen0'):''}
function hoyCk(g){return t('hoyCk',mmss(g.ck[0]),mmss(g.ck[1]))}
function hoyLastG(at){return Object.keys(S.games).map(function(k){return S.games[k]}).filter(function(x){return x.tc==='rapid'&&x.ck&&(x.date||0)*1000>(at||0)}).sort(function(a,b){return b.date-a.date})[0]}
function renderHoy(){var b=$('bHoy');if(!b)return;var h=hoyNow(),xt=!h.done&&!h.idx&&!!(S.fdays||{})[today()],N=h.done?misNew(h.at):[],KY=hoyKeys(h.items),dk=function(x){return h.done||(h.v>=2?hoyOk(h,x):x.to<h.idx)},lf=KY.filter(function(x){return !dk(x)}).length,al=KY.length,tr=!!(S.tq&&Object.keys(S.tq).some(function(u){var g=S.games[u];return g&&now()/1000-(g.date||0)<36*3600}));
  $('hoyT').textContent=t(h.done?(N.length?'hoyNew':'hoyDone'):'hoyT');
  var gk=h.done&&N.length?hoyLastG(h.at):null;$('hoyS').textContent=h.done?(N.length?t(N.length===1?'hoyNew1':'hoyNewN',N.length)+(gk?'. '+hoyCk(gk):''):tr?t('hoyScan',TRK.url?TRK.pct||0:0):hoyLast(h.at)||t('hoyAgain')):h.idx>0?t('hoySt',al-lf,al):xt?t('hoyExtra'):t('hoySub',al);
  $('hoyS').toggleAttribute('data-scan',!!(h.done&&!N.length&&tr));if(h.done&&!N.length&&tr)$('hoyS').setAttribute('data-scan','1');
  /* the parts, each with where he is */
  var G=[];KY.forEach(function(x){var g=G.filter(function(y){return y.k===x.kd})[0];if(!g){g={k:x.kd,n:0,d:0,q:x.q};G.push(g)}g.n++;if(dk(x))g.d++});
  $('hoyParts').innerHTML=h.done&&N.length?'':G.map(function(g){var ok=g.d>=g.n,m=g.k==='mist',l=g.k==='look',w=g.k==='win',rt=g.k==='rit',rh=l&&g.q.rh;return '<span class="hp'+(ok?' ok':'')+'">'+icoChip(rt?'watch':m?'blun':l?'pawn':w?'flag':'knight',rt?'mej':m?'err':l?'hab':w?'bot':'ape')+'<span><b>'+t(rt?'ritT':m?'miT':rh?'rhT':l?'lkT':w?'ownT':'hpLine')+'</b><small>'+(rt?t('ritS',(g.q.ids||[]).length,mmss(ritSt().sec)):m?t('hpMist',g.n):rh?t('rhS',esc(t('opT_'+g.q.op))):l?t(g.n>1?'hpGames':'hpGame',g.n):w?t('ownS'):esc(t('opT_'+g.q.op)))+'</small></span><em>'+(ok?'✓':g.d?g.d+'/'+g.n:'')+'</em></span>'}).join('');
  $('hoyGo').textContent=t(h.done?(N.length?'hoyGoNew':'hoyGoMore'):h.idx>0?'hmCont':xt?'hoyOneMore':'todayStart');b.classList.toggle('hdone',xt||(h.done&&!N.length));b.onclick=startHoy;requestAnimationFrame(fitHome)}
/* one moment of his game: look (one tap) → his move → what he did not look at, played on the board. re = «Otra vez»: only the move, nothing counted */
function misSec(){var T=cur&&cur.tk;return T&&T.k==='mist'&&!cur.re?Math.max(1,Math.round(T.sec-DCLK.left/1000)):0}
/* ---------- A tu ritmo (Dec 29, v523) ----------
   The analysis he asked for ("a real, deep analysis of what a mind like mine needs… remove what has to go, put what has to be there"):
   (1) move by move he plays as well as his opponents (he gives away less than they do up to move 20) but takes 16 s a move in moves 11-25, they take 10;
   37 points thrown on the clock in 596 games, about 44 Elo. (2) The extra seconds buy nothing: at the same difficulty (4+ good moves) 18 s → 6.1 % mistakes,
   10 s when the clock forces him → 6.2 %; one good move: 33 % and 34 %. In his recorded game the hand was first on the right piece (move 30: 10 s on the e3
   pawn, exd4 was +7; he let go and played the queen, +2.5). (3) He CAN play at that pace: 9.8 s a move in the short games of this app, with the same rate of
   big mistakes — but there the clock said 2:00; in his games it says 8:30 and seems plenty. (4) "The openings I play faster because experience told me
   nothing bad happened": true (structure met 5+ times: 3.9 % mistakes, new 9.1 %; his opponents the same in both).
   So: he leaves HIS opening (salidas.js: his own games, the centres he meets most) with 8:30 on the clock, like the real thing, and plays 15 moves. A knock at
   10 s says "your first idea" and it fades: level 1 knock + sentence at 10 s, 2 only a knock at 15 s, 3 nothing. A small set of starts comes back again
   and again (4 centres per opening at a time) so the middlegame becomes known ground. Judged by the pace and by his real clock at move 25 */
/* the goal is ~12 s a move, not his opponents' 10: the players of his level who rose 100+ in a year took 184 s in moves 11-25 (those who stayed 161, he 241-246) */
var RH_N=15,RH_CLK=510,RH_PLAN={london:['enroca y prepara e4 con Nbd2 y Qe2','castle and prepare e4 with Nbd2 and Qe2'],'london:qb6':['cuida b2, enroca y luego e4','guard b2, castle, then e4'],'london:englund':['saca las piezas como en tu Londres y enroca','bring the pieces out as in your London and castle'],'london:rare':['saca las piezas como en tu Londres y enroca','bring the pieces out as in your London and castle'],
  caro:['enroca y rompe con …c5','castle and break with …c5'],'caro:exch':['torre a c8 y …b5–b4','rook to c8 and …b5–b4'],'caro:adv':['…Ne7–f5 y …c5 contra d4','…Ne7–f5 and …c5 against d4'],slav:['enroca y rompe con …c5','castle and break with …c5']};
function rhSt(){var s=S.drill.ritmo||(S.drill.ritmo={lvl:1,runs:0,up:0,h:[],c:{}});if(!s.c)s.c={};return s}
function rhItem(op){var R=(window.SALIDA||[]).filter(function(r){return r[2]===op}),st=rhSt(),k=[],n=function(c){return (st.c[c]||[0,0])[0]},at=function(c){return (st.c[c]||[0,0])[1]};if(!R.length)return null;
  R.forEach(function(r){if(k.indexOf(r[4])<0)k.push(r[4])});k.sort(function(a,b){return a-b});var W=k.filter(function(c){return n(c)<4}).slice(0,4);if(!W.length)W=k;   /* four at a time until each has been played four times */
  W.sort(function(a,b){return at(a)-at(b)||a-b});var L=R.filter(function(r){return r[4]===W[0]}),r=L[n(W[0])%L.length];return {t:'alarm',look:1,rh:1,n:RH_N,fen:r[0],prev:r[1],op:op,g:r[3],c:r[4]}}
/* Jan 1 ("but the engine let the bishop get to that position"): every start is a position of HIS games; the intro now says which one */
function rhFrom(fen){var r=(window.SALIDA||[]).filter(function(x){return x[0]===fen})[0];if(!r||!r[5])return '';var d=new Date(r[5]*1000);return ' · '+t('rhFrom',d.getDate()+' '+MON[LANG][d.getMonth()])}
function rhGate(it,lv){   /* the third line is always the same rule */var p=RH_PLAN[it.op+':'+it.g]||RH_PLAN[it.op];return t('rhG1',t('opT_'+it.op),mmss(RH_CLK))+'|'+(p?t('rhG2',tt({es:p[0],en:p[1]})):'')+'|'+t('rhG'+(2+lv))}
/* his clock and theirs at move 25 in his last 20 real games */
function rhReal(){var L=myGames().filter(function(g){return g.a!=null&&g.b!=null}).slice(-20),m=function(k){return L.reduce(function(q,g){return q+g[k]},0)/L.length};return L.length>=10?[m('a'),m('b')]:null}
/* His words while this was being built: "I can't have someone next to me telling me to move". So the cue has to be his own: in the video his hand is already on
   a piece and stays there 10-20 s. The rule he practises is an if-then plan ("my hand is on a piece and I doubt → do they punish me there? no → I play it"):
   the app measures how long the hand is on the first piece (a touch, or the mouse resting on it) and knocks after 4 s of it — and that reminder fades too */
var RH_HAND=4;
function rhHand(n,ts){var A=cur&&cur.alarm;if(!A||!A.rh||A.over||B.locked||A.hd||!B.chess)return;var p=B.chess.get(n);if(p&&p.color===A.me)A.hd={sq:n,t:Math.max(ts,A.tTurn||0)}}
function rhEnd(A,avg,why){var st=rhSt(),lv=st.lvl;if(why==='stop'||A.n<5)return '';var it=cur.it||{};
  if(!it.again){if(it.c!=null){var c=st.c[it.c]||[0,0];st.c[it.c]=[c[0]+1,now()]}
    st.runs=(st.runs||0)+1;st.at=now();st.h=(st.h||[]).concat([[today(),A.rh,A.n,A.alarms,Math.round(avg*10)/10,Math.round(DCLK.left/1000)]]).slice(-60);
    if(avg<=12.5&&A.alarms<=2&&A.n>=12){st.up=(st.up||0)+1;if(st.up>=2&&st.lvl<3){st.lvl++;st.up=0}}else{st.up=0;if(avg>15&&st.lvl>1)st.lvl--}
    oppElo(A.alarms===0?25:A.alarms>=3?-25:0);save()}
  var R=rhReal(),hw=(A.hs||[]).filter(function(x){return x[0]>=RH_HAND}),hm=hw.filter(function(x){return x[1]}).length;if(hw.length>=3)R=null;if(avg<8&&A.alarms>=2)return t('rhFast',(Math.round(avg*10)/10).toLocaleString(LANG==='es'?'es':'en'))+(st.lvl<lv?'<br>'+t('rhDown'):'');return t('rhEnd',mmss(Math.max(0,Math.round(DCLK.left/1000))))+(R?' '+t('rhReal',mmss(Math.round(R[0])),mmss(Math.round(R[1]))):hw.length>=3?' '+t('rhHandN',hw.length,hm):'')+(st.lvl>lv?'<br>'+t('rhUp'+st.lvl):st.lvl<lv?'<br>'+t('rhDown'):'')}
/* ---------- Un solo reloj (Dec 29, v523) ----------
   His recorded game: a piece up from move 9, "I don't know what else to do" six times, lost on time with a won position. Measured on 89 games since Dec 14:
   of the 238 s he spends in moves 11-25, 115 go to positions where nobody can win anything and many moves are fine; he thinks LONGER there (median 14.0 s)
   than in the others (9.7 s), and it buys nothing: his moves under 8 s are fine 93 % of the time, those over 20 s 75 %. And the app never changed his pace
   (241 s in moves 11-25 now, 227 s in 2025 without it): every exercise gave each position its own clock and nearly always something to find.
   So: 10 positions of his games, ONE clock, 7 calm and 3 not, nobody says which and nobody judges until the end — then where the seconds went, and the
   misses one by one on the board. While it was being built he said: "I will never think like an engine. I don't know what a calm move is: to me nothing is
   calm, from move 1 any bad move can lose… all moves feel the same. The openings I play faster because experience told me nothing bad happened." So he is
   never asked to tell calm from critical (the word is not on screen): one routine for every move (first idea → what can they do to me? → play), and the end
   gives him that experience: these seconds against the ones the SAME positions took in his games, and how many went fine. The clock (S.drill.rit.sec) moves little, 100-150 s: he already plays fast when a clock is short; this is about what happens when he does */
var RIT_N=10,RIT_CALM=7;
function ritSt(){var s=S.drill.rit||(S.drill.rit={sec:120,runs:0,h:[]});if(!s.sec)s.sec=120;return s}
function ritPick(){var R=misRows(),g={},sn=function(x){return seenAny('mi:'+x.r[0])},last=function(x){return (S.ideas[x.id]||{}).t||0},
    take=function(P,n,o){P.forEach(function(x){if(o.length<n&&!g[x.r[11]]&&o.indexOf(x)<0){g[x.r[11]]=1;o.push(x)}});return o},
    old=function(ct){return R.filter(function(x){return !x.ct===!ct&&sn(x)}).sort(function(a,b){return last(a)-last(b)})},
    sh=function(L){return L.map(function(x){return [Math.random(),x]}).sort(function(a,b){return a[0]-b[0]}).map(function(p){return p[1]})};
  var H=take(misPick(4).filter(function(x){return !x.ct}).sort(function(a,b){return (b.nw?1:0)-(a.nw?1:0)}),RIT_N-RIT_CALM,[]);take(old(0),RIT_N-RIT_CALM,H);
  var C=R.filter(function(x){return x.ct&&!sn(x)}),Q=take(C.filter(function(x){return x.nw}).slice(0,3).concat(sh(C)),RIT_CALM,[]);take(old(1),RIT_CALM,Q);
  return sh(H.concat(Q))}
function ritItem(){var L=ritPick();return L.length>=6?{t:'rit',ids:L.map(function(x){return x.id})}:null}
function loadRit(){var it=cur.it;if(it.st)it.ids=ritPick().map(function(x){return x.id});   /* left half way: new positions */
  var L=(it.ids||[]).map(misById).filter(Boolean);if(L.length<4){skip();return}
  var st=ritSt(),sec=Math.round(st.sec*L.length/RIT_N),R=cur.rit={L:L,i:0,a:[],sec:sec,help:(st.runs||0)<4};
  readyGate(t('ritT'),t('ritGate',L.length,mmss(sec)),null,function(){if(cur.rit!==R)return;it.st=1;dclkStart(sec,function(){if(cur.rit!==R||R.done)return;R.out=true;ritEnd(R)},{pace:10,red:20});dclkPause();ritNext(R)})}
function ritHead(R,q){var x=R.L[R.i],w=x.r[0].split(' ')[1]==='w';return '<div class="op"><span class="counter">'+(R.i+1)+'/'+R.L.length+'</span></div><div class="bigq"><span class="sfopp">'+t('sfOpp','<b class="mono">'+(w?'…':'')+esc(x.r[2]||'')+'</b>')+'</span> '+q+'</div>'}
function ritNext(R){if(cur.rit!==R||R.done)return;if(R.i>=R.L.length){ritEnd(R);return}
  var x=R.L[R.i],r=x.r,fen=r[0],me=fen.split(' ')[1],flip=me==='b';cur.fen=fen;seenPuz('mi:'+fen);setBar(null,false);setBtns({});B.locked=true;B.onMove=null;matChip(fen,me);$('prompt').innerHTML=ritHead(R,'&nbsp;');
  oppMoveIn(r[1],r[2],fen,flip,function(){if(cur.rit!==R||R.done)return;$('prompt').innerHTML=ritHead(R,t('alQ'));B.locked=false;warmLook(fen);R.l0=DCLK.left;dclkTurn();dclkResume();
    var i=R.i,tip=R.help?setTimeout(function chk(){if(cur.rit!==R||R.done||R.i!==i)return;if((R.l0-DCLK.left)<15000){setTimeout(chk,400);return}try{snd('check')}catch(e){}$('prompt').innerHTML=ritHead(R,'<span class="own20">'+t('ritTip')+'</span>')},15000):0;
    B.onMove=function(mv){B.locked=true;B.onMove=null;dclkPause();clearTimeout(tip);R.a.push(ritJudge(x,mv.san,B.chess.fen(),(R.l0-DCLK.left)/1000));R.i++;setTimeout(function(){ritNext(R)},450)}})}
/* judged behind the scenes: the stored good moves at once, any other move with the phone's usual look (it is ready by the end) */
function ritJudge(x,san,fenA,s){var r=x.r,a={x:x,san:san,s:s},k=sdSan(san);if(r[3].map(sdSan).indexOf(k)>=0){a.ok=true;a.p=Promise.resolve();return a}
  if(!x.ct&&k===sdSan(r[6])){a.l=r[7];a.e={a:r[9],b:r[8]};a.ok=badWhy(r[0],san,r[7],a.e,new Chess(r[0]).turn(),r[4]).soft;a.p=Promise.resolve();return a}
  a.p=liveBA(r[0],fenA).then(function(e){if(!e||e.a==null||e.b==null){a.ok=true;return}a.e={a:e.a,b:e.b};a.l=[san].concat((e.pv||[]).slice(0,7));a.ok=wp(e.a)>=wp(e.b)-6||badWhy(r[0],san,a.l,a.e,new Chess(r[0]).turn(),r[4]).soft}).catch(function(){a.ok=true});return a}
function ritEnd(R){if(R.done)return;R.done=true;dclkStop();B.locked=true;B.onMove=null;setBtns({});matChip(null);
  if(R.out&&R.i<R.L.length&&R.a.length===R.i){var x0=R.L[R.i];R.a.push({x:x0,san:null,s:(R.l0||0)/1000,ok:false,p:Promise.resolve()})}   /* the one he was thinking about when the clock ran out */
  $('fb').className='feedback';$('fb').textContent=t('sysChk');
  Promise.all(R.a.map(function(a){return a.p})).then(function(){if(cur.rit!==R)return;var st=ritSt(),N=R.L.length,ok=R.a.filter(function(a){return a.ok}).length,C=R.a.filter(function(a){return a.x.ct}),H=R.a.filter(function(a){return !a.x.ct}),
      sum=function(L){return L.reduce(function(q,a){return q+a.s},0)},av=function(L){return L.length?sum(L)/L.length:null},ca=av(C),ha=av(H),over=C.reduce(function(q,a){return q+Math.max(0,a.s-10)},0),sec0=st.sec,miss=R.a.filter(function(a){return !a.ok}).sort(function(p,q){return (p.x.ct||0)-(q.x.ct||0)}).slice(0,3);
    R.a.forEach(function(a){var m=S.ideas[a.x.id]||(S.ideas[a.x.id]={box:0,due:0});gradeObj(m,a.ok);m.last=a.ok?1:0;m.t=now();dlog(a.x.ct?'rit:calm':'rit:hard',a.x.r[0],a.ok,Math.max(1,Math.round(a.s)),a.san?0:1,a.san||'')});
    if(R.out||ok<=N/2)st.sec=Math.min(150,st.sec+10);else if(ok>=N*.8)st.sec=Math.max(100,st.sec-10);
    st.runs=(st.runs||0)+1;st.at=now();var r1=function(v){return v==null?null:Math.round(v*10)/10};st.h=(st.h||[]).concat([[today(),R.sec,ok,N,r1(ca),r1(ha),R.out?1:0]]).slice(-60);addTot('rit',ok);save();
    /* the same positions in his games: r[13] = the seconds he spent there */
    var G=R.a.map(function(a){return a.x.r[13]}).filter(function(v){return v>0}),me=av(R.a),gm=G.length>=5?sum(G.map(function(v){return {s:v}}))/G.length:null,co=C.filter(function(a){return a.ok}).length,
      row='<div class="sfdots ritd">'+R.a.map(function(a){return '<span class="'+(a.ok?'ok':'no')+'">'+(a.ok?'✓':'✗')+' '+Math.max(1,Math.round(a.s))+' s</span>'}).join('')+'</div>',
      say=over>=20?t('ritOver',C.length,mmss(Math.round(over))):co>=3?t('ritFine',co):'';
    if(miss.length)X.items.splice.apply(X.items,[X.i+1,0].concat(miss.map(function(a){return {t:'mist',id:a.x.id,hk:cur.it.hk,rp:1,rv:{s:a.san,l:a.l||null,e:a.e||null}}})));
    hoyMark(cur.it.hk);
    endPage({ok:ok,total:N,sec:Math.round(R.a.reduce(function(q,a){return q+a.s},0)),avg:me,html:row,lines:[(R.out?t('ritOut',R.i+1)+' ':'')+(gm!=null?t('ritGame',Math.round(gm)):''),say,(st.sec!==sec0?t('ritNx',mmss(st.sec))+' ':'')+(miss.length?t(miss.length===1?'ritM1':'ritM',miss.length):'')]});
    itemDone(ok>=N*.7);setBtns({next:true})})}
/* a calm moment: looks exactly like the others until he answers (same head, same clock) */
function loadCalm(x,re){var r=x.r,fen=r[0],me=new Chess(fen).turn(),flip=me==='b',ok=r[3].map(sdSan),N=r[3].length,tok={},why=t('mcWhy',N);cur.mist=tok;cur.fen=fen;
  if(re){cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('guide').hidden=true;$('why').hidden=true;anOff()}else seenPuz('mi:'+fen);
  setBar(null,false);setBtns({});B.locked=true;warmLook(fen);matChip(fen,me);
  var head=misHead(x,me);$('prompt').innerHTML=head('&nbsp;');
  var fin=function(good,head2,mv,mvLine,e,soft){if(cur.mist!==tok)return;var u=re?0:misSec(),out=cur.tk&&cur.tk.out?1:0;B.locked=true;B.onMove=null;matChip(null);var hd=!good&&canHold(mv);setBoard(fen,flip,r[2],r[1]);B.locked=true;if(!hd)HOLD.pc=null;
    cur.expH={fen0:r[1]||fen,moves:(r[1]?[r[2]]:[]).concat(good&&mv?[mv]:[])};if(good&&mv)hoyMark(cur.it.hk||'m'+cur.it.id);
    if(!re&&!cur.it.rp){var st=S.ideas[x.id]||(S.ideas[x.id]={box:0,due:0});gradeObj(st,good&&cur.first);st.last=good&&cur.first?1:0;st.t=now();dlog('mist:calm',fen,good&&cur.first,u,out,mv||'')}
    if(hd){holdItem({fen:fen,prev:r[1],last:r[2],me:me,flip:flip,his:mv||null,line:(mvLine||[]).slice(1),ea:e?e.a:null,eb:e?e.b:null,head:mv?'<b>'+head2+'</b>':null,best:r[4][0],again:function(){cur.re=cur.re||{};loadCalm(x,true)},reveal:function(){fin(false,head2,mv,mvLine,e,soft)}});return}
    if(good&&u&&r[13]&&!soft)head2=u>=20?t('mcSlow','<span class="mono">'+esc(mv)+'</span>',u):t('mcOk','<span class="mono">'+esc(mv)+'</span>',u,r[13]);
    $('fb').className='feedback '+(good?'good':'bad');$('fb').innerHTML='<b>'+head2+'</b>';if(re){$('trBody').classList.add('answered');cur.answered=true}else itemDone(good&&cur.first);
    cur.retryFn=null;setBtns({next:true});
    var arr=r[3].filter(function(s){return !mv||sdSan(s)!==sdSan(mv)}).slice(0,3).map(function(s,i){return arrowFor(fen,s,!good&&!i?'#2C8A57':'#2B6CA3')}).filter(Boolean),LG={lab:r[4][0],c:'ok',fen:fen,moves:r[4],why:why,why2:soft?soft.tx:null,arrows:arr};
    if(good){hisFirst(fen,mv,[LG],function(L2){explain({fen:fen,me:me,flip:flip,i:0,auto:0,lines:L2||[LG]})});return}
    var bad=[];if(mv){var w=null;try{w=lnW(teachBad(fen,mv,(mvLine||[mv]).slice(1),me))}catch(e){}bad=[{lab:mv,c:'bad',fen:fen,moves:mvLine||[mv],why:w&&!(e&&badWhy(fen,mv,mvLine,e,me,r[4]).tx)?w.h:e&&e.a!=null?t('onlyCmp','<b class="mono">'+esc(mv)+'</b>',onlyEv(e.a),'<b class="mono">'+esc(r[4][0])+'</b>',onlyEv(e.b)):'',ev:e&&e.a!=null?{before:e.b,after:e.a}:undefined,arrows:[arrowFor(fen,mv,'#8D857D')].filter(Boolean)}]}
    explain({fen:fen,me:me,flip:flip,i:0,auto:mv?2:0,lines:bad.concat([LG])})};
  cur.show=function(){cur.first=false;if(hoyOn()&&!re&&!(cur.tk&&cur.tk.out)&&!cur.it.rp){S.hoy.sk=S.hoy.sk||{};S.hoy.sk[cur.it.hk||'m'+cur.it.id]=1}fin(false,t('mcShow',N),null)};
  if(cur.it.rv&&!re){var V=cur.it.rv;cur.first=false;fin(false,V.s?badWhy(fen,V.s,V.l,V.e,me,r[4]).head:t('mcShow',N),V.s,V.l,V.e);return}   /* a miss of «Un solo reloj» */
  oppMoveIn(r[1],r[2],fen,flip,function(){if(cur.mist!==tok)return;$('prompt').innerHTML=head(t('alQ'));setBtns({show:true});B.locked=false;if(!re)thinkStart('mist');
    B.onMove=function(mv){if(ok.indexOf(sdSan(mv.san))>=0){fin(true,t('mcOk0','<span class="mono">'+esc(mv.san)+'</span>'),mv.san);return}
      B.locked=true;B.onMove=null;dclkPause();$('fb').className='feedback';$('fb').textContent=t('sysChk');
      liveBA(fen,B.chess.fen()).then(function(e){if(cur.mist!==tok)return;cur.mE=e;var good=e&&e.a!=null&&e.b!=null&&wp(e.a)>=wp(e.b)-6,L1=e&&e.pv?[mv.san].concat(e.pv.slice(0,7)):null,W=good?null:badWhy(fen,mv.san,L1,e,me,r[4]);if(W&&W.soft)good=true;if(!good)cur.first=false;
        fin(good,W?W.head:t('mcOk0','<span class="mono">'+esc(mv.san)+'</span>'),mv.san,L1,e,W&&W.soft?W:null)})}})}
/* v536 ("it says some moves hold when they really don't: whatever I did, I got mated or lost the queen" — his bot game, 15…Nxe5: «Esa aguanta», and Stockfish gives
   −1.3 with it, −9 with his move): the verdict says how he really stands after the best move */
function standTx(a){return t(a==null?'miOk':a<=-9000?'stdMate':a<-160?'stdLost':a<-60?'stdWorse':a<60?'stdEq':a<150?'stdGood':'stdWin')}
function misHead(x,me){var r=x.r,opm='<b class="mono">'+(me==='w'?'…':'')+esc(r[2]||'')+'</b>',when=new Date(r[10]*1000).toLocaleDateString(LANG,{day:'numeric',month:'short'}).replace('.','');
  return function(q){return '<div class="op"><span class="counter">'+t('miWhen',when,r[12])+'</span></div><div class="bigq"><span class="sfopp">'+t('sfOpp',opm)+'</span> '+q+'</div>'}}
function loadMist(re){var x=misById(cur.it.id);if(!x){skip();return}if(x.ct){loadCalm(x,re);return}var r=x.r,fen=r[0],me=new Chess(fen).turn(),flip=me==='b',ok=r[3].map(sdSan),tok={};cur.mist=tok;cur.fen=fen;cur.gmv=r[6];
  if(re){cur.answered=false;$('trBody').classList.remove('answered');$('fb').innerHTML='';$('fb').className='feedback';$('guide').hidden=true;$('why').hidden=true;anOff()}else seenPuz('mi:'+fen);
  setBar(null,false);setBtns({});B.locked=true;warmLook(fen);matChip(fen,me);
  var head=misHead(x,me);$('prompt').innerHTML=head('&nbsp;');
  var K=x.at?{k:'att',tx:t('mwAtt')+' '+attTx(r)}:misKind(fen,r[1],r[7]),gm='<b class="mono">'+esc(r[6])+'</b>',G0=t(r[13]!=null?'miGameS':'miGame',gm,r[13])+' '+K.tx,hs=sdSan(r[6]),best=r[4];
  var fin=function(good,head2,mv,mvLine,W){if(cur.mist!==tok)return;var soft=good&&W&&W.soft;B.locked=true;B.onMove=null;matChip(null);var hd=!good&&canHold(mv);setBoard(fen,flip,r[2],r[1]);B.locked=true;if(!hd)HOLD.pc=null;var a1=arrowFor(fen,good&&mv?mv:best[0],'#2C8A57');
    cur.expH={fen0:r[1]||fen,moves:(r[1]?[r[2]]:[]).concat(good&&mv?[mv]:[])};
    if(x.gr){rgSol(cur.it.gr,x.id,good&&cur.first&&!re);if(good&&mv&&RGS[cur.it.gr])(RGS[cur.it.gr].mv=RGS[cur.it.gr].mv||{})[x.id]=mv}else if(good&&mv)hoyMark(cur.it.hk||'m'+cur.it.id);
    if(!re&&!cur.it.rp){if(!x.gr){var st=S.ideas[x.id]||(S.ideas[x.id]={box:0,due:0});gradeObj(st,good&&cur.first);st.last=good&&cur.first?1:0;st.t=now()}dlog((x.gr?'gr:':'mist:')+K.k+(soft?'+':''),fen,good&&cur.first,misSec(),cur.tk&&cur.tk.out?1:0,mv||'')}
    if(hd){var smG=mv&&sdSan(mv)===hs;holdItem({fen:fen,prev:r[1],last:r[2],me:me,flip:flip,his:mv||null,line:(mvLine||[]).slice(1),ea:smG?r[9]:cur.mE?cur.mE.a:null,eb:smG?r[8]:cur.mE?cur.mE.b:null,head:mv?'<b>'+head2+'</b>':null,why:smG?G0:null,best:best[0],again:function(){cur.re=cur.re||{};loadMist(true)},reveal:function(){fin(false,head2,mv,mvLine,W)}});return}
    $('fb').className='feedback '+(good?'good':'bad');$('fb').innerHTML='<b>'+head2+'</b>'+(!good&&!re&&hoyOn()&&!cur.it.rp?' <small class="almatend">'+t((S.hoy.sk||{})[cur.it.hk||'m'+cur.it.id]?'hoyBack':'hoyBackL')+'</small>':'');if(re){$('trBody').classList.add('answered');cur.answered=true}else itemDone(good&&cur.first);
    cur.retryFn=null;setBtns({next:true});
    var H={lab:r[6],c:r[9]>=150&&badWhy(fen,r[6],r[7],{a:r[9],b:r[8]},me,best).soft?'mid':'bad',fen:fen,moves:r[7],why:G0,arrows:[arrowFor(fen,r[6],'#8D857D')].filter(Boolean),ev:{before:r[8],after:r[9]}},GW=misWhy(x),LG={lab:best[0],c:'ok',fen:fen,moves:best,why:GW||G0,why2:soft?W.tx+(GW?' '+GW:''):good&&mv&&sdSan(mv)!==sdSan(best[0])?t('bwAlso','<b class="mono">'+esc(best[0])+'</b>')+(GW?' '+GW:''):null,arrows:a1?[a1]:[]},same=mv&&sdSan(mv)===hs;
    if(good){hisFirst(fen,mv,same?[LG]:[LG,H],function(L2){explain({fen:fen,me:me,flip:flip,i:0,auto:0,lines:L2||[LG,H]})});return}
    var bad=[H];if(mv&&!same){var w=null;try{w=lnW(teachBad(fen,mv,(mvLine||[mv]).slice(1),me))}catch(e){}bad=[{lab:mv,c:'bad',fen:fen,moves:mvLine||[mv],why:W&&W.tx?W.tx:w?w.h:'',arrows:[arrowFor(fen,mv,'#8D857D')].filter(Boolean)},H]}
    explain({fen:fen,me:me,flip:flip,i:0,auto:2,lines:bad.concat([Object.assign({},LG,{why:GW||t('gamShow','<b class="mono">'+esc(best[0])+'</b>')})])})};
  cur.show=function(){cur.first=false;if(hoyOn()&&!re&&!(cur.tk&&cur.tk.out)&&!cur.it.rp){S.hoy.sk=S.hoy.sk||{};S.hoy.sk[cur.it.hk||'m'+cur.it.id]=1}fin(false,t('gamShow','<b class="mono">'+esc(best[0])+'</b>'),null)};
  if(cur.it.rv&&!re){var V=cur.it.rv,VW=V.s?badWhy(fen,V.s,V.l,V.e,me,best):null;cur.first=false;fin(false,V.s?(sdSan(V.s)===hs?t('gamBadGame','<b class="mono">'+esc(V.s)+'</b>'):VW.head):t('gamShow','<b class="mono">'+esc(best[0])+'</b>'),V.s,V.l,VW);return}
  var play=function(){if(cur.mist!==tok)return;$('prompt').innerHTML=head(t('alQ'));setBtns({show:true});B.locked=false;if(!re&&!x.gr)thinkStart('mist');
    B.onMove=function(mv){var a=sdSan(mv.san);if(ok.indexOf(a)>=0){fin(true,'✓ <span class="mono">'+esc(mv.san)+'</span>. '+(x.at?t('miOkA'):standTx(r[8])),mv.san);return}
      if(a===hs){var GB=badWhy(fen,mv.san,r[7],{a:r[9],b:r[8]},me,best);if(GB.soft){fin(true,GB.head,mv.san,r[7],GB);return}cur.first=false;fin(false,t('gamBadGame','<b class="mono">'+esc(mv.san)+'</b>'),mv.san,r[7]);return}
      B.locked=true;B.onMove=null;dclkPause();$('fb').className='feedback';$('fb').textContent=t('sysChk');
      liveBA(fen,B.chess.fen()).then(function(e){if(cur.mist!==tok)return;cur.mE=e;var good=e&&e.a!=null&&e.b!=null&&wp(e.a)>=wp(e.b)-6,L1=e&&e.pv?[mv.san].concat(e.pv.slice(0,7)):null,W=badWhy(fen,mv.san,L1,e,me,best);if(W.soft&&e.b-e.a>=60)good=true;else if(good)W=null;if(!good)cur.first=false;
        fin(good,W?W.head:'✓ <span class="mono">'+esc(mv.san)+'</span>. '+(e&&e.a!=null&&e.a<-60?standTx(e.a):t('miOkLive')),mv.san,L1,W)})}};
  /* Dec 28, afternoon, v514 ("it feels repetitive: first three positions where I tap what is in danger, then a 12-move game doing the same"). The question
     before his move is gone here too. His data: in 12 moments he tapped the danger right 12 times and then found the move in only 7 — it asked for what
     he already does and hid what he does not. Now he just plays, with the time to look inside the clock */
  oppMoveIn(r[1],r[2],fen,flip,function(){if(cur.mist!==tok)return;play()})}
/* new games: the tracker's drops are measured again with a longer look and kept (≤ 2 a game) only when they cost material or mate.
   Dec 28, later (his screenshot with …Qxg2 already played: "the exercise came too late, the moment I had to see was the one before"): a pawn counts
   too, the FIRST mistake of the game goes first, and a position his own previous moves had already damaged is never used (same rule: tools/mios.py) */
/* v527: a moment made by the phone kept ONE right move (its engine's first), so every other good move depended on a quick look: in 8 of his 9 new moments
   there were ~2 more good moves, and …Qb5+ (the best one, Stockfish) was called wrong. Now all the moves within 5 win-% are stored (r[5] = 1: done);
   the moments he already had are completed one by one while the app is idle */
function lbAll(id){var r=(S.lb||{})[id];if(!r||r[5]||id.indexOf('mi:'))return Promise.resolve();
  return Engine.multi(r[0],4500,8).then(function(M){if(!M||!M.length)return;var b=wp(M[0].score),h={};r[3].forEach(function(x){h[sdSan(x)]=1});
    M.forEach(function(q){if(b-wp(q.score)>5)return;var u=uciPv(r[0],q.pv.slice(0,1))[0];if(u&&!h[sdSan(u)]&&sdSan(u)!==sdSan(r[6])){h[sdSan(u)]=1;r[3].push(u)}});r[5]=1;save()}).catch(function(){})}
function lbKeep(url,sans,fens,ev,done){var g=S.games[url],C=[];
  for(var j=9;j<fens.length-1;j++){if(fens[j].split(' ')[1]!==g.side||!ev[j]||!ev[j+1]||!fens[j-1])continue;var a=ev[j].s,b=-ev[j+1].s,cp=function(x){return Math.max(-1000,Math.min(1000,x))},pb=-999;[2,4,6].forEach(function(k){if(ev[j-k])pb=Math.max(pb,cp(ev[j-k].s))});if(a<100&&((a<=-50&&pb-a>=120)||(ev[j-2]&&ev[j-1]&&cp(ev[j-2].s)+cp(ev[j-1].s)>=120)))continue;   /* its quick looks are noisy (±80): a level position is never 'late' */
    if(a<-100||a>700||cp(a)-cp(b)<120||b>=150||wp(a)-wp(b)<9||!realChoice(fens[j]))continue;C.push({j:j,d:wp(a)-wp(b)})}
  var big=C.slice(2).sort(function(p,q){return q.d-p.d}).slice(0,1);C=C.slice(0,2).concat(big);var i=0,kept=0,ck=(S.tqk||{})[url]||[];
  (function nx(){if(TRK.stop){done(false);return}if(i>=C.length||kept>=2){calmKeep(url,sans,fens,ev,done);return}var j=C[i++].j,fen=fens[j];
    Promise.all([analyse(fen,2000),analyse(fens[j+1],2000)]).then(function(v){try{var A=v[0],Z=v[1];if(A&&Z&&A.pv&&A.pv[0]&&Z.pv&&Z.pv[0]){var a=A.s,b=-Z.s,pv=padPv(fens[j+1],Z.pv),lost=settleBal(fens[j+1],pv,g.side)-bal(new Chess(fen),g.side);
        if(a>=-100&&a-b>=110&&wp(a)-wp(b)>=8&&(lost<=-1||b<=-9000)&&!sameMove(fen,A.pv[0],sans[j])){kept++;var id='mi:'+url.split('/').pop()+':'+fen.split(' ')[5];S.lb=S.lb||{};
          S.lb[id]=[fen,fens[j-1],sans[j-1],[A.pv[0]],A.pv.slice(0,7),null,sans[j],[sans[j]].concat(pv.slice(0,8)),a,b,g.date,url.split('/').pop(),+fen.split(' ')[5],ck[j]!=null&&ck[j-2]!=null?Math.max(0,Math.round(ck[j-2]-ck[j])):null];
          var ks=Object.keys(S.lb);ks.sort(function(p,q){return S.lb[q][10]-S.lb[p][10]}).slice(32).forEach(function(k){delete S.lb[k]});lbAll(id).then(nx);return}}}catch(e){}nx()}).catch(function(){done(false)})})()}
/* v520: the calm moment of a new game: the longest think (25 s or more) where nobody could win anything with one capture, nobody was in check or about to
   be mated, his move lost nothing and at least 6 moves were as good (same idea as tools/mios_calma.py, with the phone's look) */
function calmPos(fen){try{var c=new Chess(fen);if(c.in_check()||c.moves().length<8)return false;var g=function(d){return d.moves({verbose:true}).some(function(m){return m.captured&&seeJ(d,m.to)>=1})};
  return !g(c)&&!g(new Chess(nullFen(fen)))&&!mateIn1For(fen,c.turn()==='w'?'b':'w')}catch(e){return false}}
function calmKeep(url,sans,fens,ev,done){var g=S.games[url],ck=(S.tqk||{})[url]||[],L=[],i=0;
  for(var j=12;j<Math.min(fens.length-1,75);j++){if(fens[j].split(' ')[1]!==g.side||!ev[j]||!ev[j+1]||ck[j]==null||ck[j-2]==null)continue;var s=Math.round(ck[j-2]-ck[j]);
    if(s<25||Math.abs(ev[j].s)>350||ev[j].s+ev[j+1].s>80||!calmPos(fens[j]))continue;L.push({j:j,s:s})}
  L=L.sort(function(p,q){return q.s-p.s}).slice(0,2);
  (function nx(){if(TRK.stop){done(false);return}if(i>=L.length){done(true);return}var x=L[i++],fen=fens[x.j];
    Engine.multi(fen,2000,12).then(function(R){try{if(R&&R.length){var b=wp(R[0].score),G=R.filter(function(q){return b-wp(q.score)<4}).map(function(q){return uciPv(fen,q.pv.slice(0,1))[0]}).filter(Boolean),me=sdSan(sans[x.j]);
        if(G.length>=6&&G.some(function(q){return sdSan(q)===me})){var gid=url.split('/').pop(),mn=+fen.split(' ')[5];S.lb=S.lb||{};S.lb['mc:'+gid+':'+mn]=[fen,fens[x.j-1],sans[x.j-1],G,uciPv(fen,R[0].pv.slice(0,6)),null,sans[x.j],null,R[0].score,null,g.date,gid,mn,x.s];done(true);return}}}catch(e){}nx()}).catch(function(){done(false)})})()}
/* ---------- start ---------- */
/* Nov 29 ("put the time closer to the board — up there it's far away"): the drill clock lives right above the board, on the right */
/* Dec 2: the question / verdict share one box of fixed height above the board (phones); the line chips of the coach bubble sit at its
   bottom (#slotNav) so the bubble under the board keeps only its sentence */
(function(){var pr=$('prompt'),fb=$('fb');if(!pr||!fb)return;var sb=document.createElement('div');sb.id='slotbox';pr.parentNode.insertBefore(sb,pr);sb.appendChild(pr);sb.appendChild(fb);var sn=document.createElement('div');sn.id='slotNav';sb.appendChild(sn)})();
(function(){var c=$('dclk'),bw=$('boardwrap');if(!c||!bw)return;var row=document.createElement('div');row.id='clkrow';bw.parentNode.insertBefore(row,bw);var m=document.createElement('span');m.id='matchip';m.hidden=true;row.appendChild(m);row.appendChild(c);
  /* Dec 26 ("I also want to see the clock in this upper part"): on phones his clock sits at the top, in the middle of the header, always in the
     same place (exercises and bot games); it takes the progress bar's place while he thinks. On a computer it stays right above the board */
  var pg=document.querySelector('.trhead .progress'),cell=document.createElement('div');cell.id='pgc';pg.parentNode.insertBefore(cell,pg);cell.appendChild(pg);
  var mq=window.matchMedia('(max-width:979px)'),place=function(){(mq.matches?cell:row).appendChild(c)};place();try{mq.addEventListener('change',place)}catch(e){}})();
applyStatic();B.chess=new Chess();drawBoard();boot();
/* updates: check for a new version on start and whenever the app comes back; when the new one takes over, reload once (unless mid-exercise) */
if('serviceWorker' in navigator&&location.protocol==='https:'){
  var hadSW=!!navigator.serviceWorker.controller,reloaded=false;
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(function(reg){
    reg.update();document.addEventListener('visibilitychange',function(){if(!document.hidden)reg.update()})}).catch(function(){});
  navigator.serviceWorker.addEventListener('controllerchange',function(){if(!hadSW||reloaded)return;reloaded=true;
    /* Nov 30 (his screenshot was an old build: an update that arrived mid-exercise was never applied): reload as soon as he leaves the exercise */
    if(location.hash==='#train'){$('syncStatus').textContent=t('newVer');window.addEventListener('hashchange',function h(){if(location.hash!=='#train'){window.removeEventListener('hashchange',h);location.reload()}})}else location.reload()});
}
/* local testing only: start any session from the console (never on the real site) */
if(/^(localhost|127\.)/.test(location.hostname))window.__dbg={tB:teachBad,geo:trapGeo,fl:forkLater,trap:trapIn,drop:dropTx,hp:humanPick,en:Engine,rg:function(){return {RGR:RGR,RGS:RGS,pick:rgPick}},tm:tryMove,lba:liveBA,ana:analyse,rhI:rhItem,rhS:rhSt,rhR:rhReal,al:function(){return cur&&cur.alarm},ritI:ritItem,ritP:ritPick,ritS:ritSt,rit:function(){return cur&&cur.rit},ownI:ownItem,ownSt:ownSt,misW:misWhy,dngO:dngOf,dngJ:dngJudge,hFill:hoyFill,hKeys:hoyKeys,hOk:hoyOk,syn:function(){return {on:!!SYN.on,ck:SYN.ck,err:SYN.err,run:running}},eloNow:eloNow,sync:syncGames,tick:eloTick,trk:function(){return {b:TRK.busy,s:TRK.stop,p:TRK.pct,run:running}},hoyI:hoyItems,hoyN:hoyNow,misR:misRows,tnW:tnWhy,misP:misPick,calmP:calmPos,calmK:calmKeep,misK:misKind,lkS:lkSt,lbK:lbKeep,trO:trackOne,dclk:function(){return {t:$('dclk').textContent,h:$('dclk').hidden,run:DCLK.run}},build:function(n){buildToday(n);return S.daily.items},light:function(d){S.daily=d;lightDaily(S.daily);return S.daily.items},want:wantNext,how:howNext,tn:toneNow,ex:function(){return EXP},an:function(){return AN},xo:expOpen,rvw:function(i){return rvShow(i)},rvn:function(){return cur&&cur.rv},tier:wantTier,wt:function(r){return wantTxt(r)},wf:function(r){return wantFake(r)},agr:function(op){var L=REP[op].lines,a=[];L.forEach(function(l,i){if(!l.off&&isAgr(op,i))a.push(i+':'+agrS(op,i))});return {agr:a,now:pathNow(op),xp:extraPath(op).slice(0,6),weak:weakLine(op),learn:(opNextLearn(op)||[]).slice(0,6)}},lvm:function(){return {M:LVM,P:Object.keys(LVMP)}},xp:function(op){return extraPath(op)},pn:function(op,ex,n){return pathNow(op,ex||[],n)},botEnd:function(r,w){botEnd(r,w)},snd:function(k){snd(k)},def:function(p){var x=defMake({p:p});if(!x)return null;cur.def={list:[x],n:0,ok:0,total:1,t0:now()};$('trBody').classList.remove('gating');$('boardwrap').hidden=false;defNext();return {fix:x.fix,delay:x.delay}},lv:function(f){return lv(f)},why:function(f,m){return whyTxt(f,m)},mixed:function(){var m=sMixed();return m&&m.items},expOpen:function(){expOpen()},merge:function(R){mergeProgress(R);save()},prog:function(k){var cs=cardsOf(k);return {total:cs.length,solved:cs.filter(function(c){return c.last===1}).length,done:cs.filter(isDone).length,queue:cardQueue(k).length,missed:cs.filter(function(c){return c.last===0}).length,notDone:cs.filter(function(c){return !isDone(c)}).map(function(c){return c.id.slice(-30)+'|'+(c.last)+'|'+(c.reps||0)})}},go:function(items,src){startSession(items,src||'weak')},sdh:function(r){return sdHand(r)},sl:function(L){return sLive(L)},rv:function(){return rvItems()},wk:function(){return weakItems().items},S:function(){return S},today:function(n){return buildToday(n)},mid:function(g,n){return midItems(g,n)},wl:function(op){return weakLine(op)},cards:function(k){return cardsOf(k).slice(0,5).map(function(c){return c.id})},wp:function(k,n){return weakPuz(k,n)},opun:function(n){return opunPick(n)},lpos:function(op,n){return lposItems(op,null,n)},cur:function(){return cur},B:function(){return B},scn:function(){var o={};SPLAN.forEach(function(L){var c={};(L.ex||[]).forEach(function(r){var n=sdScenes({r:r}).length;c[r[2]+':'+n]=(c[r[2]+':'+n]||0)+1});o[L.id]=c});return o},sd:function(id,k){var L=window.SPLAN.filter(function(x){return x.id===id})[0];startSession([{t:'sex',id:id,k:k}],'plans')},win:function(l){if(l)winSt().lvl=l;var p=winPool();return {lvl:winLvl(),sec:winSec(),n:p.length,lich:p.filter(function(r){return r[5]==="lichess"}).length,top:p.slice(0,3).map(function(r){return r[1]})}},winEnd:function(w){winEnd(w)},alEnd:function(w){alarmEnd(w)},st:function(){return {X:{i:X.i,items:X.items.map(function(q){return q.t+(q.f?':'+q.f:'')})},wdone:S.wdone,daily:S.daily&&{idx:S.daily.idx,done:S.daily.done}}}};
})();
