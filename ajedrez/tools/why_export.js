global.window=global;const d=process.argv[2];
require(d+'/estructuras.js');require(d+'/cambios.js');require(d+'/explic.js');require(d+'/solouna.js');
const out=[];const seen={};
function add(fen,src,extra){const k=fen.split(' ').slice(0,4).join(' ');if(seen[k]){extra.forEach(m=>{if(m&&!seen[k].x.includes(m))seen[k].x.push(m)});seen[k].src.push(src);return}
  const o={fen,src:[src],x:extra.filter(Boolean)};seen[k]=o;out.push(o)}
SPLAN.forEach(L=>(L.ex||[]).forEach((r,i)=>{if(r.off)return;const ex=[].concat(r[3]||[],r[4]?[r[4]]:[],r[5]?[r[5]]:[]);add(r[0],(L.trade?'td:':'sp:')+L.id+':'+i,ex)}));
ONLY.forEach((r,i)=>add(r[0],'on:'+i,[].concat(r[3]||[],r[6]?[r[6]]:[],r[11]?[r[11]]:[])));
console.log(JSON.stringify(out));console.error(out.length,out.filter(o=>o.src[0][0]!=='o').length)
