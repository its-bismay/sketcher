import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { MongoClient } from 'mongodb';
import { generateText, isStepCount } from 'ai';
import { createSketcherGemini } from '../src/lib/ai/gemini.js';
import { createAgentTools, summarizeCanvas, summarizeDocument } from '../src/lib/ai/agent-tools.js';
import { agentInstructions } from '../src/lib/ai/prompt.js';
import { parseMarkdown } from '../src/lib/ai/document.js';
import { validDocument } from '../src/lib/db/document-safety.js';

let client, db;
before(async () => {
  assert.ok(process.env.MONGODB_URI && process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_MODEL, 'Missing live test configuration');
  client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
  try {
    db = client.db(process.env.MONGODB_DB || 'sketcher');
    await db.command({ ping: 1 });
  } catch {
    throw new Error('MongoDB connection failed');
  }
  console.log('Live evaluation model:', process.env.GEMINI_MODEL);
});
after(async () => { await client?.close(); });

function workspace() {
  let state = { canvas: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } }, document: [] };
  const tools = createAgentTools({
    initialCanvas: state.canvas, initialDocument: state.document, parseMarkdown,
    commit: async changes => { state = structuredClone({ ...state, ...changes }); },
  });
  return { tools, read: () => structuredClone(state) };
}

async function prompt(h, text) {
  const before = h.read();
  const context = JSON.stringify({ title: 'Isolated evaluation workspace', canvas: summarizeCanvas(before.canvas), document: summarizeDocument(before.document) });
  let result;
  try {
    result = await generateText({
      model: createSketcherGemini(db), instructions: agentInstructions + '\nCurrent file context (JSON): ' + context,
      messages: [{ role: 'user', content: text }], tools: h.tools,
      stopWhen: isStepCount(8), maxRetries: 1, abortSignal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    const status = error?.statusCode;
    throw new Error('Live model request failed' + (Number.isInteger(status) ? ' (HTTP ' + status + ')' : ''));
  }
  const calls = result.steps.flatMap(step => step.toolCalls);
  assert.ok(calls.length, 'Model did not call any tools');
  assert.ok(result.text.trim(), 'Model did not return a final summary');
  console.log('Tools:', calls.map(call => call.toolName).join(', '));
  return h.read();
}

test('live | create a related database schema', async () => {
  const h = workspace();
  const { canvas } = await prompt(h, 'Create exactly two tables: customers (id uuid primary key), orders (id uuid primary key, customer_id uuid foreign key). Connect orders.customer_id to customers.id as N:1. Auto layout. Do not write a document.');
  assert.deepEqual(canvas.nodes.map(n => n.data.name).sort(), ['customers', 'orders']);
  const child = canvas.nodes.find(n => n.data.name === 'orders'), parent = canvas.nodes.find(n => n.data.name === 'customers');
  const fk = child.data.columns.find(c => c.name === 'customer_id'), pk = parent.data.columns.find(c => c.name === 'id');
  assert.equal(pk.pk, true);
  assert.equal(fk.type, pk.type);
  assert.deepEqual(fk.ref, { tableId: parent.id, columnId: pk.id });
  assert.equal(canvas.edges.length, 1);
  assert.equal(canvas.edges[0].data.cardinality, 'N:1');
  assert.equal(h.read().document.length, 0);
});

test('live | append editable documentation without replacing existing content', async () => {
  const h = workspace();
  assert.equal((await h.tools.write_document.execute({ markdown: '# Existing design', mode: 'replace' })).ok, true);
  const original = h.read();
  const saved = await prompt(h, 'Append a new heading named Retry policy and a short paragraph explaining exponential backoff. Keep the existing documentation and do not edit the canvas.');
  assert.deepEqual(saved.document.slice(0, original.document.length), original.document);
  assert.ok(saved.document.slice(original.document.length).some(b => b.type === 'heading' && /Retry policy/i.test(JSON.stringify(b))));
  assert.match(JSON.stringify(saved.document), /backoff/i);
  assert.ok(validDocument(saved.document));
  assert.deepEqual(saved.canvas, original.canvas);
});

test('live | targeted table edit preserves unrelated content', async () => {
  const h = workspace();
  const pk = { name: 'id', type: 'uuid', pk: true };
  assert.equal((await h.tools.create_tables.execute({ tables: [{ name: 'users', columns: [pk] }, { name: 'audit', columns: [pk] }] })).ok, true);
  const original = h.read();
  const { canvas } = await prompt(h, 'Add a unique text column email to the existing users table. Keep the audit table and all existing columns unchanged. Do not create new tables, relationships or documentation.');
  assert.equal(canvas.nodes.length, 2);
  const users = canvas.nodes.find(n => n.data.name === 'users'), audit = canvas.nodes.find(n => n.data.name === 'audit');
  const oldUsers = original.canvas.nodes.find(n => n.data.name === 'users'), oldAudit = original.canvas.nodes.find(n => n.data.name === 'audit');
  assert.equal(users.id, oldUsers.id);
  assert.deepEqual(users.data.columns[0], oldUsers.data.columns[0]);
  assert.equal(users.data.columns.length, 2);
  assert.equal(users.data.columns[1].name, 'email');
  assert.equal(users.data.columns[1].type, 'text');
  assert.equal(users.data.columns[1].unique, true);
  // Layout may reposition existing nodes, but must not change their content.
  assert.deepEqual(audit.data, oldAudit.data);
  assert.equal(audit.id, oldAudit.id);
  assert.deepEqual(canvas.edges, original.canvas.edges);
  assert.deepEqual(h.read().document, original.document);
});
