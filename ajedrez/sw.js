/* Offline + fast start. Pages (HTML) are network-first so new deploys show up right away (after 2.5 s without an answer: the saved copy);
   everything else is cache-first. Dec 25 ("the icons load very slowly"): every release used to delete ALL saved files and download them again
   (~7 MB). Files with ?v= and the engine now live in FILES and stay between releases: only what changed is downloaded. Bump VER on each release. */
var VER='taller-v496',FILES='taller-files';
var CORE=['./','index.html','manifest.webmanifest','icon-192.png','icon-180.png'],BIG=['chess.js?v=2','stockfish.asm.js'];
function keep(u){return /[?&]v=/.test(u.search)||/\/(chess|stockfish\.asm)\.js$/.test(u.pathname)}
function put(r,res){var u=new URL(r.url);return caches.open(keep(u)?FILES:VER).then(function(c){return c.put(r,res).then(function(){if(!keep(u)||!u.search)return;
  return c.keys().then(function(ks){return Promise.all(ks.filter(function(k){var x=new URL(k.url);return x.pathname===u.pathname&&x.search!==u.search}).map(function(k){return c.delete(k)}))})})})}
self.addEventListener('install',function(e){e.waitUntil(caches.open(VER).then(function(c){return c.addAll(CORE)}).then(function(){
  return Promise.all(BIG.map(function(f){return caches.match(f).then(function(h){return h||caches.open(FILES).then(function(c){return c.add(f)})})}))}).then(function(){return self.skipWaiting()}))});
/* move the versioned files of older releases into FILES, then drop those caches (only this app's: Pulso has its own) */
self.addEventListener('activate',function(e){e.waitUntil(caches.open(FILES).then(function(F){return caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return /^taller-v/.test(k)&&k!==VER}).map(function(k){
  return caches.open(k).then(function(o){return o.keys().then(function(rs){return Promise.all(rs.filter(function(r){return keep(new URL(r.url))}).map(function(r){
    return F.match(r).then(function(h){return h||o.match(r).then(function(res){return res&&F.put(r,res)})})}))})}).then(function(){return caches.delete(k)})}))})}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  var r=e.request;if(r.method!=='GET')return;
  var u=new URL(r.url);if(u.origin!==location.origin)return; /* Chess.com API etc. go straight to the network */
  if(r.mode==='navigate'){
    var net=fetch(r.url,{cache:'no-store',credentials:'same-origin'}).then(function(res){if(res.ok){var cp=res.clone();caches.open(VER).then(function(c){c.put('index.html',cp)})}return res});
    e.waitUntil(net.catch(function(){}));
    e.respondWith(Promise.race([net,new Promise(function(ok){setTimeout(function(){caches.match('index.html').then(function(h){if(h)ok(h)})},2500)})]).catch(function(){return caches.match('index.html')}));return}
  e.respondWith(caches.match(r).then(function(hit){return hit||fetch(r).then(function(res){if(res.ok)put(r,res.clone());return res})}));
});
