// Bind only on localhost, behind TLS. One credential per paired device; deny unprovisioned channels.
const http=require('node:http'), fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const dir=process.env.BANK_DATA||'./private-bank';
const allowed=new Set((process.env.BANK_CHANNELS||'').split(',').filter(x=>/^[a-f0-9]{64}$/.test(x)));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const rates=new Map();
const server=http.createServer((req,res)=>{
 const send=(status,result={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(result))};
 const origin=req.headers.origin;
 if(origin){
   if(!(process.env.BANK_ORIGINS||'').split(',').includes(origin))return send(403);
   res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
   res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization');
   res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
 }
 if(req.method==='OPTIONS')return send(204);
 const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'');
 if(!m||!allowed.has(hash(m[1]))||req.method!=='POST'||req.url!=='/bank')return send(403);
 const key=hash(m[1]), now=Date.now();
 let r=rates.get(key);
 if(!r||now-r.t>60000)rates.set(key,r={t:now,n:0});
 if(++r.n>200)return send(429);
 let data='';req.setEncoding('utf8');
 req.on('data',x=>{data+=x;if(data.length>8192)req.destroy()});
 req.on('end',()=>{
  try{
   const {op,id,iv,blob}=JSON.parse(data),f=path.join(dir,key+'.json');
   let list=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):[];
   if(op==='pull')return send(200,{items:list.slice(0,40)});
   if(!/^[a-f0-9]{64}$/.test(id))return send(400);
   if(op==='push'&&/^[a-f0-9]{24}$/.test(iv)&&/^[A-Za-z0-9+/=]{24,6000}$/.test(blob)){
    if(!list.some(x=>x.id===id)){if(list.length>=1000)return send(429);list.push({id,iv,blob})}
   }else if(op==='ack')list=list.filter(x=>x.id!==id);else return send(400);
   fs.writeFileSync(f+'.tmp',JSON.stringify(list),{mode:0o600});fs.renameSync(f+'.tmp',f);
   send(200,{ok:true});
  }catch{send(400)}
 });
});
server.listen(+(process.env.PORT||8891),'127.0.0.1');
