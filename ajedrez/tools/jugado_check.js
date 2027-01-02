/* every line of window.STEPL is legal from its step's position (run from ajedrez/: node tools/jugado_check.js [engine]); prints the final FENs */
global.window={};var fs=require('fs'),M=require(process.cwd()+'/chess.js'),Chess=M.Chess||M;
['estructuras','cambios','activo','pasados','peones','enroque','gambitos','avance','alien','ataques','rey','sistema_teoria','jugado'].forEach(function(f){(0,eval)(fs.readFileSync(f+'.js','utf8'))});
var W=window,bad=0,out=[];function steps(k){if(/^gp_/.test(k))return GP(k.slice(3));if(/^sys_/.test(k))return W.SYSTH[k.slice(4)];return W.SPLAN.filter(function(L){return L.id===k})[0]}function GP(g){return W.GPLAN[g]}
Object.keys(W.STEPL).forEach(function(k){var L=steps(k);if(!L){console.log('no existe',k);bad++;return}Object.keys(W.STEPL[k]).forEach(function(i){var x=W.STEPL[k][i],st=L.steps[i];if(!st){console.log(k,i,'sin paso');bad++;return}
  var b=x[0]==='!',y=b?x.slice(1):x,f=y.indexOf('|')>=0?y.split('|')[0]:st[4]||L.fen,ms=y.split('|').pop().split(' '),c=new Chess(f);
  if(!c.move(ms[0])){var p=f.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';c=new Chess(p.join(' '))}else c.undo();
  var a=[];ms.forEach(function(m){var before=c.fen(),r=c.move(m);if(!r){console.log(k,i,'ILEGAL',m,before);bad++}else a.push([before,m])});out.push({k:k,i:i,bad:b,line:y.split('|').pop(),fen:c.fen(),a:a})})});
console.log('lineas',out.length,'malas',bad);if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(out));
