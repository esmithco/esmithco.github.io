/* Dec 24 2026 — is the bot's style real? The app's own bot code (taken from app.js) plays a 1450 'mix' player with the Mac's Stockfish
   (60 nodes per ms, about the phone's look). usage: node tools/botsim.js app.js <agg|gam|solid|closed|mix> <games> <seed> [elo]
   units = pieces aiming at the enemy king's zone per move (N/B 2, R 3, Q 4), moves 8-35. His real opponents: 1.60; the ones who mated him: 2.17. */
const fs=require('fs'),vm=require('vm'),cp=require('child_process');const AJ=__dirname+'/../';
const [,,APP,STY,N,SEED,EL]=process.argv;const {Chess}=require(AJ+'chess.js');let P;
let sd=+SEED||1;const rnd=()=>{sd=(sd*1103515245+12345)&0x7fffffff;return sd/0x7fffffff};
const M=Object.create(Math);['floor','max','min','abs','exp','round','sqrt','log','pow'].forEach(k=>M[k]=Math[k]);M.random=rnd;
const ctx={window:{},Chess,console,JSON,String,Object,Array,parseInt,Promise,Date,Math:M,S:{drill:{}},LANG:'es',setTimeout};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['repertorio.js','planes_aperturas.js'].concat(fs.existsSync(AJ+'revancha.js')?['revancha.js']:[]))vm.runInContext(fs.readFileSync(AJ+f,'utf8'),ctx);
const src=fs.readFileSync(APP,'utf8');const a=src.indexOf('var BOT_GRP='),b=src.indexOf('function loadBot(');
const fn=n=>{const i=src.indexOf('function '+n+'(');if(i<0)return '';let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;if(src[k]==='}'){d--;if(!d)return src.slice(i,k+1)+'\n'}}};
vm.runInContext(fn('uciPv')+fn('agrS')+fn('isAgr')+(src.match(/^var AGR.*$/gm)||[]).join('\n')+'\n'+src.slice(a,b),ctx);
P={botGrid:ctx.botGrid,botPress:ctx.botPress};
const sf=cp.spawn('/opt/homebrew/bin/stockfish');let buf='',cb=null,R={};sf.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);
  if(l.startsWith('info')&&l.includes(' pv ')){const k=l.match(/ multipv (\d+)/),m=l.match(/score (cp|mate) (-?\d+)/),p=l.match(/ pv (.+)$/);if(m&&p){const v=+m[2];R[k?+k[1]:1]={score:m[1]==='cp'?v:(v>0?10000-v:-10000-v),pv:p[1].trim().split(/\s+/)}}}
  else if(l.startsWith('bestmove')&&cb){const c=cb;cb=null;c(Object.keys(R).sort((x,y)=>x-y).map(k=>R[k]))}}});
const cmd=s=>sf.stdin.write(s+'\n');cmd('uci');cmd('setoption name Threads value 1');cmd('setoption name Hash value 16');
ctx.Engine={multi:(fen,ms,n)=>new Promise(r=>{R={};cb=r;cmd('setoption name MultiPV value '+n);cmd('position fen '+fen);cmd('go nodes '+Math.round(ms*60))})};
(async()=>{const T={n:0,u:0,st:0,chk:0,pk:0,k:0},own={u:0},res=[0,0,0];let dq=0,opp=0,lens=0,mate=0;const E=+EL||1500;
 for(let g=0;g<+N;g++){const col=g%2?'b':'w',c=new Chess(),ops=col==='w'?['caro','slav']:['london'],mk=(sty,me,elo)=>{const G={me,sty,cfg:{},elo,c,hist:[],lines:ctx.botLines(ops,sty),all:ctx.botLines(ops,'mix')};if(ctx.botPrep)ctx.botPrep(G,ops);if(G.lines.length&&!G.tl)G.tl=G.lines[Math.floor(rnd()*G.lines.length)];return G};
  const bot=mk(STY,col==='w'?'b':'w',E),him=mk('mix',col,1450);him.tl=bot.tl;him.lines=him.all;let pk=0;const h=bot.hist=him.hist=[];
  while(!c.game_over()&&h.length<110){const G=c.turn()===col?bot:him,p=await ctx.botPick(G),m=c.move(p.san,{sloppy:true});if(!m){console.log('bad',p);break}h.push(m.san);
   if(h.length>16&&h.length<=70){const gr=P.botGrid(c.fen());if(G===bot){const q=P.botPress(gr,col);T.n+=q.n;T.u+=q.u;T.st+=q.storm;T.k++;pk=Math.max(pk,q.u);if(/[+#]/.test(m.san))T.chk++}else own.u+=P.botPress(gr,col==='w'?'b':'w').u}}
  T.pk+=pk;lens+=h.length;let r;if(c.in_checkmate()){r=c.turn()===col?-1:1;if(r>0)mate++}else if(c.game_over())r=0;else{const e=await ctx.Engine.multi(c.fen(),1500,1),s=(c.turn()===col?1:-1)*e[0].score;r=s>150?1:s<-150?-1:0}res[1-r]++;
  if(!/q/i.test(c.fen().split(' ')[0]))dq++}
 console.log(STY.padEnd(7),'E'+E,'pieces',(T.n/T.k).toFixed(2),'units',(T.u/T.k).toFixed(2),'storm',(T.st/T.k).toFixed(2),'checks/10',(T.chk/T.k*10).toFixed(2),'peak',(T.pk/N).toFixed(1),'| against its king',(own.u/T.k).toFixed(2),'| W/D/L',res.join('/'),'mates',mate,'plies',(lens/N).toFixed(0));cmd('quit');process.exit()})();
