const N=20000;
const shuffle=a=>{for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function mkDeck(){const d=[];let id=0;for(const c of'RYGB'){d.push({id:id++,c,v:'0'});for(let n=1;n<=9;n++)d.push({id:id++,c,v:''+n},{id:id++,c,v:''+n});for(const v of['S','RV','+2'])d.push({id:id++,c,v},{id:id++,c,v})}
for(let k=0;k<4;k++)d.push({id:id++,c:'W',v:'W'},{id:id++,c:'W',v:'+4'});return shuffle(d)}
const alive=G=>G.P.filter(p=>p.out==null).length;
const nxt=(G,i,n=1)=>{while(n--){do i=(i+G.dir+G.P.length)%G.P.length;while(G.P[i].out!=null)}return i};
const canP=(G,c)=>{const t=G.disc[G.disc.length-1];if(G.pend)return c.v==='+4'||(c.v==='+2'&&G.pv==='+2');return c.c==='W'||c.c===G.color||c.v===t.v};
function setTurn(G,i,extra=0){G.turn=i;G.drawn=null;G.deadline=Date.now()+extra+(G.P[i].dc?1200:N)}
function dr(G,i,n,q){const p=G.P[i],got=[];for(let k=0;k<n;k++){if(!G.deck.length){const top=G.disc.pop();G.deck=shuffle(G.disc.splice(0));G.disc=[top]}if(!G.deck.length)break;got.push(G.deck.pop())}
p.hand.push(...got);p.safe=false;G.ev.push({k:'draw',p:i,n:got.length});if(p.uno&&!q){p.uno=false;G.ev.push({k:'pen',p:i,why:'false'});dr(G,i,2,true)}return got}
// a player leaves: in the lobby they are removed, mid-game they are marked as gone and the game carries on
function leave(G,i){const p=G.P[i];if(!p)return;
if(G.phase==='lobby'){G.P.splice(i,1);return}
if(p.left)return;
p.left=true;p.uno=false;p.safe=false;G.ev.push({k:'left',p:i});
if(p.out!=null)return; // already finished, just spectating
G.deck.unshift(...p.hand);p.hand=[];p.out=99;
if(G.chal&&G.chal.by===i)G.chal=null;
if(alive(G)<=1){const l=G.P.find(x=>x.out==null);if(l)l.out=++G.rank;G.phase='over';G.drawn=null;G.pend=0;G.chal=null;return}
if(G.turn===i){G.pend=0;G.chal=null;setTurn(G,nxt(G,i))}}
function newGame(G){G.deck=mkDeck();G.disc=[];G.dir=1;G.drawn=null;G.rank=0;G.pend=0;G.chal=null;G.ev=[];
G.P.forEach(p=>{p.hand=G.deck.splice(0,7);p.out=null;p.uno=false;p.safe=false});
let t;do{t=G.deck.shift();if(!/^\d$/.test(t.v)){G.deck.push(t);shuffle(G.deck);t=null}}while(!t);
G.disc.push(t);G.color=t.c;G.phase='play';G.P.forEach((p,i)=>G.ev.push({k:'deal',p:i,n:7}));setTurn(G,0,2200)}
function act(G,i,m){if(G.phase!=='play'||i<0)return;const p=G.P[i];
if(m.t==='uno'){if(p.out!=null||p.uno)return;
 if(G.turn===i&&p.hand.length===2){p.uno=true;G.ev.push({k:'uno',p:i})}
 else{G.ev.push({k:'pen',p:i,why:'early'});dr(G,i,2,true)}return}
if(m.t==='caught'){if(p.out!=null)return;const v=G.P.findIndex((q,k)=>k!==i&&q.out==null&&q.hand.length===1&&!q.safe);
 if(v>=0){G.ev.push({k:'caught',p:v,by:i});dr(G,v,2,true)}else{G.ev.push({k:'pen',p:i,why:'badcatch'});dr(G,i,2,true)}return}
if(i!==G.turn)return;
if(m.t==='draw'){if(G.drawn!=null)return;
 if(G.pend){dr(G,i,G.pend);G.pend=0;G.chal=null;return setTurn(G,nxt(G,i))}
 const g=dr(G,i,1);if(g[0]&&canP(G,g[0]))G.drawn=g[0].id;else setTurn(G,nxt(G,i))}
else if(m.t==='pass'){if(G.drawn!=null)setTurn(G,nxt(G,i))}
else if(m.t==='challenge'){if(!G.chal||!G.pend)return;const o=G.chal.by,bad=G.chal.bad;G.ev.push({k:'chal',p:i,o,ok:bad});
 if(bad){dr(G,o,G.pend);G.color=G.chal.prev;G.pend=0;G.chal=null;setTurn(G,i)}
 else{dr(G,i,G.pend+2);G.pend=0;G.chal=null;setTurn(G,nxt(G,i))}}
else if(m.t==='play'){const c=p.hand.find(x=>x.id===m.id);
 if(!c||!canP(G,c)||(G.drawn!=null&&G.drawn!==c.id)||(c.c==='W'&&!'RYGB'.includes(m.color)))return;
 const prev=G.color;p.hand.splice(p.hand.indexOf(c),1);G.disc.push(c);G.color=c.c==='W'?m.color:c.c;
 G.ev.push({k:'play',p:i,card:c,color:G.color});
 if(!p.hand.length){p.out=++G.rank;G.ev.push({k:'win',p:i,rank:p.out})}
 else if(p.hand.length===1)p.safe=p.uno;
 p.uno=false;
 if(alive(G)<=1){const l=G.P.find(x=>x.out==null);if(l)l.out=++G.rank;G.phase='over';G.drawn=null;G.pend=0;return}
 let nx=nxt(G,i);G.chal=null;
 if(c.v==='S'){G.ev.push({k:'fx',t:'SKIP',p:nx});nx=nxt(G,i,2)}
 else if(c.v==='RV'){G.dir*=-1;G.ev.push({k:'fx',t:'REVERSE'});nx=nxt(G,i);if(alive(G)===2&&p.out==null)nx=i}
 else if(c.v==='+2'||c.v==='+4'){G.pend+=+c.v[1];G.pv=c.v;
  if(c.v==='+4'&&p.out==null)G.chal={by:i,prev,bad:p.hand.some(x=>x.c===prev)};
  G.ev.push({k:'fx',t:c.v,p:nx,n:G.pend})}
 setTurn(G,nx)}}
const view=(G,i,since)=>{const p=G.P[i],now=Date.now();return{ph:G.phase,room:G.code,me:i,
P:G.P.map(q=>({n:q.name,c:(q.hand||[]).length,o:q.out,l:!!q.left,dc:!!q.dc,u:!!q.safe&&(q.hand||[]).length===1})),
hand:p.hand||[],top:(G.disc||[]).slice(-4),col:G.color,dir:G.dir,turn:G.turn,drawn:G.drawn,
rem:G.deadline?G.deadline-now:0,dk:(G.deck||[]).length,pend:G.pend||0,pv:G.pv,chal:!!G.chal&&G.turn===i,
ver:G.ver,seq:G.seq,ev:since==null?[]:(G.log||[]).filter(e=>e.s>since)}};
// move freshly generated events into the numbered log so polling clients can fetch what they missed
function flush(G){G.log=G.log||[];G.seq=G.seq||0;G.ver=(G.ver||0)+1;
for(const e of G.ev||[])G.log.push({...e,s:++G.seq});G.ev=[];if(G.log.length>60)G.log=G.log.slice(-60)}
// mark who looks disconnected (no poll for a few seconds)
const DC_MS=5000;
function refreshDc(G,now){let ch=false;for(const p of G.P){const d=now-(p.seen||0)>DC_MS;if(d!==!!p.dc){p.dc=d;ch=true}}return ch}
function needsWork(G,me,now){if(G.P.some(p=>(now-(p.seen||0)>DC_MS)!==!!p.dc))return true;
if(me&&now-(me.seen||0)>3000)return true;
if(G.phase==='play'&&now>G.deadline)return true;
if(G.phase==='lobby'&&G.P.some(p=>now-(p.seen||0)>20000))return true;return false}
function tick(G,now){let ch=false;
if(G.phase==='lobby'){const keep=G.P.filter(p=>now-(p.seen||0)<=20000);if(keep.length!==G.P.length){G.P=keep;ch=true}}
if(G.phase==='play'&&now>G.deadline){const i=G.turn;G.ev.push({k:'to',p:i});act(G,i,{t:'draw'});if(G.turn===i&&G.drawn!=null)act(G,i,{t:'pass'});ch=true}
return ch}
module.exports={leave,newGame,act,view,flush,refreshDc,needsWork,tick};
