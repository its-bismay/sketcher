import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { MongoClient, ObjectId } from 'mongodb';
import { reserveGeminiRequest } from '../src/lib/ai/rate-limit.mjs';
import { consumeCredit, getUsage } from '../src/lib/db/chats.js';

const origin = new URL(process.env.BETTER_AUTH_URL).origin;
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
const db = client.db(process.env.MONGODB_DB || 'sketcher');
const suffix = randomUUID();
const live=process.argv.includes('--live');
const emails = ['a', 'b'].map(s => 'sketcher-test-' + suffix + '-' + s + '@example.test');
const password = randomUUID() + 'Z9!';
let checks = 0;

async function call(path, { method = 'GET', data, cookie, status = 200, extra = {}, retry = true } = {}) {
  const response = await fetch(origin + path, {
    method, redirect: 'manual',
    headers: { origin, ...(cookie ? { cookie } : {}), ...(data !== undefined ? { 'content-type': 'application/json' } : {}), ...extra },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });
  if (response.status === 429 && retry && path.startsWith('/api/auth/')) {
    const seconds = Math.min(65, Math.max(1, Number(response.headers.get('retry-after')) || 60));
    console.log('Auth rate limit reached; waiting ' + seconds + ' seconds before one retry.');
    await new Promise(resolve => setTimeout(resolve, seconds * 1000 + 100));
    return call(path, { method, data, cookie, status, extra, retry: false });
  }
  assert.equal(response.status, status, method + ' ' + path + ' expected ' + status + ', got ' + response.status);
  checks++;
  const payload = await response.json().catch(() => null);
  return { payload, cookie: response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') };
}
async function signup(email) {
  const result = await call('/api/auth/sign-up/email', { method: 'POST', data: { name: 'Sketcher integration test', email, password } });
  assert.ok(result.payload.user.id);
  assert.ok(result.cookie);
  return result;
}
try {
  await call('/api/usage',{status:401});
  await call('/api/chat',{method:'POST',data:{},status:401});
  const a=await signup(emails[0]),b=await signup(emails[1]),cookie=a.cookie;
  const file=(await call('/api/files',{method:'POST',cookie,data:{title:'Agent integration test'},status:201})).payload;
  const path='/api/files/'+file.id+'/chats';
  await call(path,{cookie:b.cookie,status:404});
  await call(path,{method:'POST',cookie:b.cookie,status:404});
  const chat=(await call(path,{method:'POST',cookie,status:201})).payload;
  assert.equal((await call(path,{cookie})).payload.length,1);
  await call('/api/chats/'+chat.id,{cookie:b.cookie,status:404});
  await call('/api/chats/'+chat.id,{method:'DELETE',cookie:b.cookie,status:404});
  const data={id:chat.id,message:{id:randomUUID(),role:'user',parts:[{type:'text',text:'Create two related database tables named students and marks. Students has uuid id primary key and name text. Marks has uuid id primary key and student_id uuid foreign key referencing students.id. Create one relationship and auto layout. Write a short design document with a heading explaining the relationship.'}]}};
  await call('/api/chat',{method:'POST',cookie:b.cookie,data,status:404});
  await call('/api/chat',{method:'POST',cookie,data:{...data,message:{...data.message,role:'assistant'}},status:400});
  await call('/api/chat',{method:'POST',cookie,data,extra:{origin:'https://example.test'},status:403});
  assert.equal((await call('/api/usage',{cookie})).payload.aiCreditsUsed,0);
  console.log('PASS: chat authentication, ownership, creation, validation and initial credits');
  if(live){
    const response=await fetch(origin+'/api/chat',{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)});
    assert.equal(response.status,200);
    const events=[];let buffer='';
    for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
      buffer+=chunk;let split;
      while((split=buffer.indexOf('\n\n'))>=0){
        const raw=buffer.slice(0,split);buffer=buffer.slice(split+2);
        for(const line of raw.split('\n'))if(line.startsWith('data: ')&&line.slice(6)!=='[DONE]'){
          const event=JSON.parse(line.slice(6));events.push(event);
          if(event.type==='tool-input-available')console.log('Tool call:',event.toolName);
          if(event.type==='tool-output-available')console.log('Tool result:',event.output?.ok===false?'error: '+event.output.error:'ok');
          if(event.type==='error')console.log('Stream error:',event.errorText);
        }
      }
    }
    const saved=(await call('/api/files/'+file.id,{cookie})).payload;
    const history=(await call('/api/chats/'+chat.id,{cookie})).payload;
    const used=(await call('/api/usage',{cookie})).payload;
    console.log('Live result:',{nodes:saved.canvas.nodes.length,edges:saved.canvas.edges.length,blocks:saved.document.length,messages:history.messages.length,credits:used.aiCreditsUsed,workspaceEvents:events.filter(e=>e.type==='data-workspace').length});
    assert.ok(saved.canvas.nodes.some(n=>n.data.name==='students'));
    assert.ok(saved.canvas.nodes.some(n=>n.data.name==='marks'));
    assert.equal(saved.canvas.edges.filter(e=>e.type==='dbRelation').length,1);
    assert.ok(saved.document.length>0);
    assert.ok(events.some(e=>e.type==='data-workspace'));
    assert.ok(history.messages.some(m=>m.role==='assistant'));
    assert.equal(used.aiCreditsUsed,1);
    await call('/api/chat',{method:'POST',cookie,data,status:409});
    console.log('PASS: live Gemini generation, streaming updates, persistence and credit accounting');
  }
  // Exhaust only this generated test account's request bucket without calling Gemini.
  const key='chat:'+a.payload.user.id;
  for(let i=0;i<10;i++)await reserveGeminiRequest(db.collection('rate_limits'),{key});
  await call('/api/chat',{method:'POST',cookie,data:{...data,message:{...data.message,id:randomUUID()}},status:429});
  console.log('PASS: per-user chat rate limit');
  // Only the test process uses a three-credit cap; the running server is unchanged.
  process.env.AI_CREDITS_PER_MONTH='3';
  const creditResults=await Promise.allSettled(Array.from({length:8},()=>consumeCredit(db,b.payload.user.id)));
  assert.equal(creditResults.filter(r=>r.status==='fulfilled').length,3);
  assert.equal(creditResults.filter(r=>r.status==='rejected'&&r.reason.status===429).length,5);
  assert.equal((await getUsage(db,b.payload.user.id)).aiCreditsUsed,3);
  console.log('PASS: atomic monthly credits (3 accepted, 5 rejected concurrently)');
  await call('/api/chats/'+chat.id,{method:'DELETE',cookie});
  await call('/api/chats/'+chat.id,{cookie,status:404});
  console.log('PASS: '+checks+' HTTP checks');
} finally {
  // Only remove data belonging to these two generated test email addresses.
  try {
    const users = await db.collection('user').find({ email: { $in: emails } }).toArray();
    const ids = users.flatMap(user => [user._id, user._id.toString(), ...(ObjectId.isValid(user._id) ? [new ObjectId(user._id)] : [])]);
    if (ids.length) {
      await db.collection('rate_limits').deleteMany({_id:{$in:ids.map(id=>'chat:'+id.toString())}});
      for (const name of ['projects','files','chats','usage']) await db.collection(name).deleteMany({ ownerId: { $in: ids } });
      for (const name of ['account','session']) await db.collection(name).deleteMany({ userId: { $in: ids } });
      await db.collection('user').deleteMany({ email: { $in: emails } });
    }
    console.log('Temporary integration accounts cleaned up.');
  } finally { await client.close(); }
}
