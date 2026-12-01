import assert from 'node:assert/strict';
const base=process.env.SMOKE_URL;
if(!base)throw new Error('Set SMOKE_URL explicitly; this test writes a temporary account/event and proof.');
const email=`smoke-${crypto.randomUUID()}@example.invalid`;
let cookie='',eventId;
async function call(path,options={}) {
 const response=await fetch(base+'/api/'+path,{...options,headers:{Cookie:cookie,Origin:base,...options.headers}});
 if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
 if(!response.ok)throw new Error(`${path}: ${response.status} ${await response.text()}`);
 return response;
}
const jsonPost=data=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
console.log('Test account for cleanup:',email);
try {
 await call('register',jsonPost({email,password:crypto.randomUUID()}));
 const event=await (await call('events',jsonPost({title:'Temporary migration test',venue:'Test',starts:new Date(Date.now()+86400000).toISOString(),eventType:'Badminton',price:10000,positions:false,bank:'TEST',account:'123456789',holder:'TEST',isPublic:false}))).json();
 eventId=event.id;
 const id=crypto.randomUUID();
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR1cAAAAASUVORK5CYII=','base64');
 const data=new FormData();data.set('id',id);data.set('sender','Migration test');data.set('players',JSON.stringify([{name:'Test participant',role:'Peserta'}]));data.set('proof',new Blob([bytes],{type:'image/png'}),'test.png');
 await call(`events/${eventId}/payment`,{method:'POST',body:data});
 const proof=await call(`tickets/${id}/proof`);assert.deepEqual(Buffer.from(await proof.arrayBuffer()),bytes);
 await call(`tickets/${id}/confirm`,jsonPost({}));
 const detail=await (await call(`events/${eventId}`)).json();assert.equal(detail.paidPlayers.length,1);
 console.log('PASS: D1 write/read, R2 upload/read, payment confirmation.');
} finally {
 if(eventId){await call(`events/${eventId}`,{method:'DELETE'});console.log('Temporary event, registration and proof deleted.');}
 if(cookie)await call('logout',jsonPost({}));
}
