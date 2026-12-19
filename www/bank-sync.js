/* Pairing secret is never placed in a URL or sent to the relay. Each channel has one publisher and one consumer. */
(function(root){
'use strict';
const text=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function setup(url,secret){
 const u=new URL(url);
 if((u.protocol!=='https:'&&!['127.0.0.1','localhost'].includes(u.hostname))||u.username||u.password||u.search||u.hash||!/^https?:$/.test(u.protocol)||!/^[a-f0-9]{64}$/.test(secret))throw Error('pairing');
 const raw=Uint8Array.from(secret.match(/../g),a=>parseInt(a,16));
 const base=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveBits']);
 const derive=tag=>crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:text.encode('fixquick-bank-v1'),info:text.encode(tag)},base,256);
 const key=await crypto.subtle.importKey('raw',await derive('events'),'AES-GCM',false,['encrypt','decrypt']);
 const token=hex(await derive('relay'));
 async function call(data){
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
   try{
    const response=await fetch(u,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal,headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!response.ok)throw Error('relay');return await response.json();
   }finally{clearTimeout(timer)}
 }
 async function push(e){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const obj={};
   for(const k of ['id','bank','account','at','date','time','dir','amount','balance','ref','type','unit','rawAmount','receivedTime'])obj[k]=e[k];
   if(obj.account)obj.account='••••'+obj.account.slice(-4);
   const id=hex(await crypto.subtle.digest('SHA-256',text.encode(e.id)));
   const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:text.encode(id)},key,text.encode(JSON.stringify(obj)));
   const r=await call({op:'push',id,iv:hex(iv),blob:btoa(String.fromCharCode(...new Uint8Array(data)))});
   if(!r.ok)throw Error('send');
 }
 async function pull(save){
   const {items}=await call({op:'pull'});
   for(const {id,iv,blob} of items){
     const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(iv.match(/../g),x=>parseInt(x,16)),additionalData:text.encode(id)},key,Uint8Array.from(atob(blob),x=>x.charCodeAt(0)));
     const x=JSON.parse(new TextDecoder().decode(data));
     if(typeof x.id!=='string'||x.id.length>120||!Number.isFinite(x.at)||hex(await crypto.subtle.digest('SHA-256',text.encode(x.id)))!==id)throw Error('fields');
     await save(x);
     await call({op:'ack',id});
   }
   return items.length;
 }
 return {push,pull,channel:hex(await crypto.subtle.digest('SHA-256',text.encode(token)))};
}
root.BankSync={random,setup};
})(globalThis);
