import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { MongoClient, ObjectId } from 'mongodb';

const origin = new URL(process.env.BETTER_AUTH_URL).origin;
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
const db = client.db(process.env.MONGODB_DB || 'sketcher');
const suffix = randomUUID();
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
async function checkHome(signedIn, cookie) {
  const response=await fetch(origin+'/',{headers:cookie?{cookie}:{}});
  assert.equal(response.status,200);
  const html=await response.text();
  const navbar=html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.ok(navbar,'Homepage navbar exists');
  assert.equal(navbar.includes('href="/dashboard"'),signedIn);
  assert.equal(navbar.includes('href="/login"'),!signedIn);
  assert.equal(navbar.includes('href="/signup"'),!signedIn);
  checks++;
}
async function signup(email) {
  const result = await call('/api/auth/sign-up/email', { method: 'POST', data: { name: 'Sketcher integration test', email, password } });
  assert.ok(result.payload.user.id);
  assert.ok(result.cookie);
  return result;
}
try {
  await call('/api/files', { status: 401 });
  await call('/dashboard', { status: 307 });
  await checkHome(false);
  const a = await signup(emails[0]);
  const b = await signup(emails[1]);
  await call('/api/auth/sign-out', { method: 'POST', cookie: a.cookie, data: {} });
  await call('/api/files', { cookie: a.cookie, status: 401 });
  await checkHome(false,a.cookie);
  const login = await call('/api/auth/sign-in/email', { method: 'POST', data: { email: emails[0], password } });
  const cookie = login.cookie;
  assert.ok(cookie);
  const session = await call('/api/auth/get-session', { cookie });
  assert.equal(session.payload.user.email, emails[0]);
  await call('/dashboard', { cookie });
  await checkHome(true,cookie);
  console.log('PASS: homepage navigation reflects anonymous, signed-in and signed-out sessions');
  console.log('PASS: email signup, login, session, signout, anonymous access');

  const p = (await call('/api/projects', { method: 'POST', cookie, data: { name: 'Temporary project' }, status: 201 })).payload;
  await call('/api/projects/' + p.id, { method: 'PATCH', cookie: b.cookie, data: { name: 'Forbidden' }, status: 404 });
  await call('/api/projects/' + p.id, { method: 'PATCH', cookie, data: { name: 'Updated project' } });
  await call('/api/files', { method: 'POST', cookie: b.cookie, data: { projectId: p.id }, status: 404 });
  const file = (await call('/api/files', { method: 'POST', cookie, data: { projectId: p.id }, status: 201 })).payload;
  const path = '/api/files/' + file.id;
  await call('/w/' + file.id, { cookie });
  await call('/w/' + file.id, { cookie: b.cookie, status: 404 });
  await call(path, { cookie: b.cookie, status: 404 });
  await call(path, { method: 'PATCH', cookie: b.cookie, data: { title: 'Forbidden' }, status: 404 });
  await call(path, { method: 'PATCH', cookie, data: { ownerId: b.payload.user.id }, status: 400 });
  await call(path, { method: 'PATCH', cookie, data: { title: 'Renamed', layoutMode: 'canvas' } });
  const diagram={nodes:[{id:'test_table',type:'dbTable',position:{x:20,y:40},data:{name:'accounts',columns:[{id:'id',name:'id',type:'uuid',pk:true}]},style:{width:328,backgroundImage:'url(https://example.test)'}}],edges:[],viewport:{x:10,y:20,zoom:.8}};
  const document=[{id:'test-heading',type:'heading',props:{level:2},content:[{type:'text',text:'Design overview',styles:{}}],children:[]}];
  await call(path,{cookie,method:'PATCH',data:{canvas:diagram,document}});
  const saved=(await call(path,{cookie})).payload;
  assert.equal(saved.canvas.nodes[0].data.name,'accounts');
  assert.equal(saved.canvas.nodes[0].style.backgroundImage,undefined);
  assert.equal(saved.document[0].content[0].text,'Design overview');
  await call(path,{cookie,method:'PATCH',data:{canvas:{...diagram,nodes:[diagram.nodes[0],diagram.nodes[0]]}},status:400});

  await call(path, { method: 'PATCH', cookie, data: { title: 'Bad origin' }, extra: { origin: 'https://example.test' }, status: 403 });
  const copy = (await call(path + '/duplicate', { method: 'POST', cookie, status: 201 })).payload;
  assert.equal(copy.title, 'Renamed (copy)');
  const list = (await call('/api/files', { cookie: b.cookie })).payload;
  assert.equal(list.length, 0);
  await call('/api/projects/' + p.id, { method: 'DELETE', cookie });
  assert.equal((await call(path, { cookie })).payload.projectId, null);
  console.log('PASS: projects, file CRUD, duplication, ownership, body validation, request origin');

  const shared = (await call(path + '/share', { method: 'POST', cookie, data: { enabled: true } })).payload;
  const sharePath = '/api/shared/' + shared.shareId;
  const publicData = (await call(sharePath)).payload;
  await call('/s/' + shared.shareId);
  assert.deepEqual(Object.keys(publicData).sort(), ['canvas', 'document', 'layoutMode', 'title']);
  assert.equal(publicData.canvas.nodes[0].data.name,'accounts');
  assert.equal(publicData.document[0].content[0].text,'Design overview');
  const regenerated = (await call(path + '/share', { method: 'POST', cookie, data: { enabled: true, regenerate: true } })).payload;
  assert.notEqual(regenerated.shareId, shared.shareId);
  await call(sharePath, { status: 404 });
  await call('/s/' + shared.shareId, { status: 404 });
  const newPath = '/api/shared/' + regenerated.shareId;
  await call(newPath);
  await call(path + '/share', { method: 'POST', cookie, data: { enabled: false } });
  await call(newPath, { status: 404 });
  await call(path + '/share', { method: 'POST', cookie, data: { enabled: true } });
  await call(path, { method: 'DELETE', cookie, status: 404 });
  await call(path, { method: 'PATCH', cookie, data: { trashed: true } });
  await call(path, { cookie, status: 404 });
  await call(newPath, { status: 404 });
  await call(path, { method: 'PATCH', cookie, data: { trashed: false } });
  await call(path, { cookie });
  await call(path, { method: 'PATCH', cookie, data: { trashed: true } });
  await call(path, { method: 'DELETE', cookie });
  await call(path, { cookie, status: 404 });
  console.log('PASS: private/public projection, share revocation, regeneration, trash, restore, permanent deletion');
  console.log('PASS: ' + checks + ' HTTP checks');
} finally {
  // Only remove data belonging to these two generated test email addresses.
  try {
    const users = await db.collection('user').find({ email: { $in: emails } }).toArray();
    const ids = users.flatMap(user => [user._id, user._id.toString(), ...(ObjectId.isValid(user._id) ? [new ObjectId(user._id)] : [])]);
    if (ids.length) {
      for (const name of ['projects','files','chats','usage']) await db.collection(name).deleteMany({ ownerId: { $in: ids } });
      for (const name of ['account','session']) await db.collection(name).deleteMany({ userId: { $in: ids } });
      await db.collection('user').deleteMany({ email: { $in: emails } });
    }
    console.log('Temporary integration accounts cleaned up.');
  } finally { await client.close(); }
}
