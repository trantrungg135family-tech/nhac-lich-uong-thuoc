// Chạy worker thật ở máy, với dịch vụ thông báo giả; kiểm tra chữ ký, hẹn giờ, thử lại, dọn dẹp.
import http from 'node:http';import {spawn,execSync} from 'node:child_process';import {createHash} from 'node:crypto';
const [,,wr,srv]=process.argv,w=t=>new Promise(r=>setTimeout(r,t)),got=[];let reply=201;
const mock=http.createServer((q,r)=>{got.push({t:Date.now(),h:q.headers,url:q.url});r.writeHead(reply);r.end()}).listen(9388,'127.0.0.1');
const p=spawn(process.execPath,[wr+'/node_modules/wrangler/bin/wrangler.js','dev','--port','9389','--ip','127.0.0.1','--persist-to',wr+'/state-'+Date.now(),'--var','TEST_PUSH:http://127.0.0.1:9388'],{cwd:srv,env:{...process.env,WRANGLER_SEND_METRICS:'false',CI:'1'}});
let log='';p.stdout.on('data',d=>log+=d);p.stderr.on('data',d=>log+=d);
const B='http://127.0.0.1:9389',O={Origin:'http://localhost:5178'};let bad=0;
const ok=(n,c,x='')=>{console.log(c?'ok  ':'FAIL',n,x);if(!c)bad++};
const call=async(m,path,body,h=O)=>{const r=await fetch(B+path,{method:m,headers:{...h,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});return [r.status,await r.json().catch(()=>null),r.headers.get('access-control-allow-origin')]};
try{
  for(let i=0;i<60;i++){await w(500);try{await fetch(B+'/key');break}catch{}}
  const k=await call('GET','/key'),k2=await call('GET','/key');ok('khóa ổn định',k[1]?.key?.length===87&&k[1].key===k2[1].key);
  ok('chặn trang lạ',(await call('GET','/key',null,{Origin:'https://evil.example'}))[0]===403);
  const ep='http://127.0.0.1:9388/abc',id=createHash('sha256').update(ep).digest('hex');
  ok('từ chối địa chỉ lạ',(await call('PUT','/d/'+createHash('sha256').update('https://evil.example/x').digest('hex'),{endpoint:'https://evil.example/x',times:[]}))[0]===400);
  ok('từ chối sai mã máy',(await call('PUT','/d/'+'0'.repeat(64),{endpoint:ep,times:[]}))[0]===400);
  const at=Date.now()+2500;ok('nhận lịch',(await call('PUT','/d/'+id,{endpoint:ep,times:[at+2500,at]}))[1]?.next===at);
  await w(6500);ok('rung đúng 2 lần',got.length===2,got.map((g,i)=>g.t-(at+i*2500)+'ms').join(' '));
  const h=got[0]?.h||{},m=(h.authorization||'').match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/);
  if(m){const b=s=>Buffer.from(s,'base64url'),key=await crypto.subtle.importKey('raw',b(m[4]),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    const c=JSON.parse(b(m[2]));ok('chữ ký hợp lệ',await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,b(m[3]),Buffer.from(m[1]+'.'+m[2])));
    ok('nội dung token',c.aud==='http://127.0.0.1:9388'&&c.exp-Date.now()/1000<86400&&c.sub.startsWith('https://'),JSON.stringify(c))}else ok('có token',false,h.authorization);
  ok('header',h.ttl==='14400'&&h.urgency==='high'&&h.topic==='dosea'&&(h['content-length']||'0')==='0');
  ok('gửi thử',(await call('POST',`/d/${id}/test`))[1]?.status===201&&got.length===3);
  ok('chặn gửi thử dồn dập',(await call('POST',`/d/${id}/test`))[1]?.status===429);
  await call('PUT','/d/'+id,{endpoint:ep,times:[Date.now()+1500]});await call('DELETE','/d/'+id);await w(2500);ok('tắt thì không rung',got.length===3);
  reply=410;await call('PUT','/d/'+id,{endpoint:ep,times:[Date.now()+500,Date.now()+2500]});await w(4000);ok('máy đã gỡ app thì tự dọn',got.length===4);
  console.log(bad?bad+' lỗi':'tất cả đạt');if(bad)console.log(log.slice(-1500));
}catch(e){console.log(e,log.slice(-1500))}finally{try{execSync(`taskkill /PID ${p.pid} /T /F`,{stdio:'ignore'})}catch{}mock.close();process.exit(bad?1:0)}
