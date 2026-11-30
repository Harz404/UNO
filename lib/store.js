// Room storage. Uses Upstash Redis when its env vars exist (production on Vercel),
// otherwise falls back to in-memory (fine for `vercel dev` / local testing).
const url=process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL;
const token=process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
const TTL=60*60*6; // rooms vanish after 6 hours
let impl;
if(url&&token){
  const {Redis}=require('@upstash/redis');const r=new Redis({url,token});
  impl={
    get:code=>r.get('uno:'+code),
    set:(code,G)=>r.set('uno:'+code,G,{ex:TTL}),
    create:(code,G)=>r.set('uno:'+code,G,{ex:TTL,nx:true}),
    del:code=>r.del('uno:'+code),
    lock:async code=>{const t=Math.random().toString(36).slice(2);
      for(let k=0;k<40;k++){if(await r.set('unolock:'+code,t,{nx:true,px:4000}))return t;await new Promise(s=>setTimeout(s,40+Math.random()*40))}return null},
    unlock:async(code,t)=>{try{if(await r.get('unolock:'+code)===t)await r.del('unolock:'+code)}catch{}}
  };
}else{
  const rooms=global.__unoRooms||(global.__unoRooms={}),locks=global.__unoLocks||(global.__unoLocks={});
  impl={
    get:async code=>rooms[code]?JSON.parse(rooms[code]):null,
    set:async(code,G)=>{rooms[code]=JSON.stringify(G)},
    del:async code=>{delete rooms[code]},
    create:async(code,G)=>{if(rooms[code])return null;rooms[code]=JSON.stringify(G);return 'OK'},
    lock:async code=>{for(let k=0;k<100;k++){if(!locks[code]){locks[code]=1;return 'l'}await new Promise(s=>setTimeout(s,10))}return null},
    unlock:async code=>{delete locks[code]}
  };
}
module.exports=impl;
