const crypto=require('crypto');
const store=require('../lib/store');
const {leave,newGame,act,view,flush,refreshDc,needsWork,tick}=require('../lib/game');

const reply=(res,o,code=200)=>{res.status(code).setHeader('Cache-Control','no-store').json(o)};
const mkTok=()=>crypto.randomBytes(9).toString('hex');
const mkCode=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<4;i++)c+=A[crypto.randomInt(A.length)];return c};

function addPlayer(G,name){const p={name:String(name||'Guest').slice(0,12),tok:mkTok(),hand:[],out:null,uno:false,safe:false,seen:Date.now()};G.P.push(p);return p}

module.exports=async(req,res)=>{
  if(req.method!=='POST')return reply(res,{err:'POST only'},405);
  const m=typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});
  const now=Date.now();
  try{
    // ---- create a table ----
    if(m.t==='create'){
      for(let k=0;k<10;k++){
        const code=mkCode(),G={code,phase:'lobby',P:[],ev:[],log:[],seq:0,ver:1,pend:0};
        const p=addPlayer(G,m.name);
        if(await store.create(code,G))return reply(res,{tok:p.tok,room:code,view:view(G,0,null)});
      }
      return reply(res,{err:'Could not create a table, try again'});
    }
    const code=String(m.room||'').toUpperCase();
    if(!code)return reply(res,{err:'No table'});

    // ---- cheap poll path: no lock, no write unless something needs updating ----
    if(m.t==='poll'){
      const G=await store.get(code);if(!G)return reply(res,{err:'This table was closed'});
      const i=G.P.findIndex(p=>p.tok===m.tok);if(i<0||G.P[i].left)return reply(res,{err:'You are no longer at this table'});
      if(!needsWork(G,G.P[i],now))return reply(res,{view:view(G,i,m.since)});
    }

    // ---- everything else: lock the room, load, apply, save ----
    const lk=await store.lock(code);if(!lk)return reply(res,{err:'Table is busy, try again'},503);
    try{
      const G=await store.get(code);if(!G)return reply(res,{err:'Table not found. Check the link.'});
      let tok=null,i=m.tok?G.P.findIndex(p=>p.tok===m.tok):-1;
      if(m.t==='join'&&i<0){
        if(G.phase!=='lobby'||G.P.length>=4)return reply(res,{err:'Table is full or already started'});
        const p=addPlayer(G,m.name);i=G.P.length-1;tok=p.tok;
      }else if(i<0||G.P[i].left)return reply(res,{err:'You are no longer at this table'});
      else if(m.t==='join')tok=G.P[i].tok; // rejoin with saved token
      G.P[i].seen=now;G.P[i].dc=false;
      G.ev=[];
      let changed=refreshDc(G,now)||tick(G,now);
      // re-find me in case the lobby cleanup shifted indexes
      i=G.P.findIndex(p=>p.tok===(m.tok||tok));if(i<0)return reply(res,{err:'You are no longer at this table'});
      if(m.t==='end'){ // host destroys the table for everyone
        if(i!==0)return reply(res,{view:view(G,i,m.since)});
        await store.del(code);return reply(res,{closed:true});
      }
      if(m.t==='leave'){ // any non-host player leaves, the rest keep playing
        if(i===0)return reply(res,{view:view(G,i,m.since)});
        leave(G,i);flush(G);await store.set(code,G);return reply(res,{left:true});
      }
      if(m.t==='join'||m.t==='poll'){/* nothing else */}
      else if((m.t==='start'&&i===0&&G.phase==='lobby'&&G.P.length>1)||(m.t==='again'&&i===0&&G.phase==='over')){
        G.P=G.P.filter(p=>!p.left); // drop players who left
        if(G.P.length<2){G.phase='lobby';G.ev=[]}else newGame(G);
      }
      else act(G,i,m);
      flush(G); // bumps ver every write so all clients refresh
      await store.set(code,G);
      reply(res,{...(tok?{tok,room:code}:{}),view:view(G,i,m.since)});
    }finally{await store.unlock(code,lk)}
  }catch(e){console.error(e);reply(res,{err:'Server error'},500)}
};
