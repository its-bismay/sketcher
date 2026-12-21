import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { createAgentTools, summarizeCanvas, summarizeDocument } from '../src/lib/ai/agent-tools.js';
import { parseMarkdown } from '../src/lib/ai/document.js';
import { canvasSchema } from '../src/lib/canvas/schema.js';
import { boundsOf, makeNode } from '../src/lib/canvas/model.js';
import { validDocument } from '../src/lib/db/document-safety.js';

const emptyCanvas = () => ({ nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } });
const pk = { name: 'id', type: 'uuid', pk: true };
const field = (name, type = 'uuid', extra = {}) => ({ name, type, ...extra });
const spec = (name, ...columns) => ({ name, columns: [pk, ...columns] });
const relation = { fromTable: 'orders', fromColumn: 'customer_id', toTable: 'customers', toColumn: 'id' };

function harness({ canvas = emptyCanvas(), document = [], signal, onCommit, parser = parseMarkdown } = {}) {
  let state = structuredClone({ canvas, document });
  const writes = [];
  const tools = createAgentTools({
    initialCanvas: state.canvas, initialDocument: state.document, signal, parseMarkdown: parser,
    commit: async (changes, options) => {
      await onCommit?.(changes, options);
      state = structuredClone({ ...state, ...changes });
      writes.push(structuredClone({ changes, options }));
    },
  });
  const call = (tool, args = {}) => tools[tool].execute(args);
  return {
    call, writes, read: () => structuredClone(state),
    node: name => state.canvas.nodes.find(n => (n.data.name || n.data.label) === name),
    async ok(tool, args) {
      const result = await call(tool, args);
      assert.equal(result.ok, true, result.error);
      assert.ok(canvasSchema.safeParse(state.canvas).success);
      return result;
    },
    async reject(tool, args, message) {
      const previous = structuredClone(state), count = writes.length;
      const result = await call(tool, args);
      assert.equal(result.ok, false, JSON.stringify(result));
      assert.match(result.error, message);
      assert.deepEqual(state, previous);
      assert.equal(writes.length, count);
      return result;
    },
  };
}

async function database(options) {
  const h = harness(options);
  await h.ok('create_tables', { tables: [
    spec('customers', field('email', 'text', { unique: true }), field('name', 'text')),
    spec('orders', field('customer_id'), field('total', 'decimal'), field('customer_email', 'text')),
  ] });
  return h;
}
async function architecture(options) {
  const h = harness(options);
  await h.ok('add_icon', { iconId: 'react', label: 'Client' });
  await h.ok('add_icon', { iconId: 'fastapi', label: 'API' });
  await h.ok('add_icon', { iconId: 'postgres', label: 'Database' });
  return h;
}
const check = (category, name, run) => test(category + ' | ' + name, run);
const table = (name, run) => check('Tables', name, run);
const fk = (name, run) => check('Relations', name, run);
const graph = (name, run) => check('Architecture', name, run);
const doc = (name, run) => check('Documents', name, run);
const safety = (name, run) => check('Resilience', name, run);
const context = (name, run) => check('Context', name, run);

table('creates a table with a non-null primary key', async () => {
  const h = harness();
  const result = await h.ok('create_table', spec('users', field('name', 'text')));
  assert.equal(h.node('users').id, result.node.id);
  assert.equal(h.node('users').data.columns[0].notNull, true);
  assert.equal(h.writes.length, 1);
});
table('preserves explicit position and column constraints', async () => {
  const h = harness();
  await h.ok('create_table', { ...spec('users', field('email', 'text', { unique: true, notNull: true })), position: { x: -20, y: 100 } });
  assert.deepEqual(h.node('users').position, { x: -20, y: 100 });
  assert.equal(h.node('users').data.columns[1].unique, true);
  assert.equal(h.node('users').data.columns[1].notNull, true);
});
table('creates a batch with one atomic commit', async () => {
  const h = await database();
  assert.equal(h.writes.length, 1);
  assert.deepEqual(h.read().canvas.nodes.map(n => n.data.name), ['customers', 'orders']);
});
table('rejects a duplicate table name ignoring case', async () => {
  const h = await database();
  await h.reject('create_table', spec('CUSTOMERS'), /already exists/i);
});
table('rejects duplicate columns ignoring case', async () => {
  const h = harness();
  await h.reject('create_table', spec('users', field('ID')), /duplicate column/i);
});
table('rejects a table without a primary key', async () => {
  const h = harness();
  await h.reject('create_table', { name: 'users', columns: [field('name', 'text')] }, /primary key/i);
});
table('rejects unsupported column types', async () => {
  const h = harness();
  await h.reject('create_table', spec('users', field('name', 'invalid')), /invalid/i);
});
table('rejects empty column lists', async () => {
  await harness().reject('create_table', { name: 'users', columns: [] }, /too small/i);
});
table('rolls back entire batch when second table is invalid', async () => {
  const h = harness();
  await h.reject('create_tables', { tables: [spec('users'), spec('USERS')] }, /already exists/i);
  assert.equal(h.read().canvas.nodes.length, 0);
});
table('rejects oversized batch', async () => {
  await harness().reject('create_tables', { tables: Array.from({ length: 31 }, (_, i) => spec('t' + i)) }, /too big/i);
});
table('renames a table by ID without changing column IDs', async () => {
  const h = await database(), before = h.node('orders');
  await h.ok('update_table', { table: before.id, rename: 'purchases' });
  assert.equal(h.node('purchases').id, before.id);
  assert.deepEqual(h.node('purchases').data.columns, before.data.columns);
});
table('adds a column without changing existing columns', async () => {
  const h = await database(), before = h.node('orders');
  await h.ok('update_table', { table: 'ORDERS', add: [field('paid', 'boolean')] });
  assert.deepEqual(h.node('orders').data.columns.slice(0, -1), before.data.columns);
  assert.equal(h.node('orders').data.columns.at(-1).name, 'paid');
});
table('removes and modifies selected columns only', async () => {
  const h = await database(), before = h.node('orders');
  await h.ok('update_table', { table: 'orders', remove: ['customer_email'], modify: [{ column: 'total', changes: { name: 'amount', notNull: true } }] });
  const columns = h.node('orders').data.columns;
  assert.equal(columns.length, 3);
  assert.equal(columns[2].id, before.data.columns[2].id);
  assert.equal(columns[2].name, 'amount');
  assert.equal(columns[2].notNull, true);
});
table('rejects rename collision', async () => {
  const h = await database();
  await h.reject('update_table', { table: 'orders', rename: 'Customers' }, /already exists/i);
});
table('rejects removing the last primary key', async () => {
  const h = await database();
  await h.reject('update_table', { table: 'orders', remove: ['id'] }, /primary key/i);
});
table('rejects adding a colliding column', async () => {
  const h = await database();
  await h.reject('update_table', { table: 'orders', add: [field('TOTAL', 'decimal')] }, /duplicate column/i);
});
table('rejects modifying a nonexistent column', async () => {
  const h = await database();
  await h.reject('update_table', { table: 'orders', modify: [{ column: 'missing', changes: { name: 'new' } }] }, /unknown column/i);
});

fk('creates a child-to-parent N:1 edge and matching FK ref', async () => {
  const h = await database();
  const result = await h.ok('create_relation', { ...relation, label: 'belongs to' });
  const child = h.node('orders'), parent = h.node('customers'), column = child.data.columns[1];
  assert.deepEqual(column.ref, { tableId: parent.id, columnId: parent.data.columns[0].id });
  assert.equal(column.fk, true);
  const [edge] = h.read().canvas.edges;
  assert.equal(edge.id, result.edgeId);
  assert.equal(edge.source, child.id);
  assert.equal(edge.target, parent.id);
  assert.equal(edge.data.cardinality, 'N:1');
  assert.equal(edge.data.label, 'belongs to');
});
fk('creates 1:1 relation with unique child key', async () => {
  const h = await database();
  await h.ok('create_relation', { ...relation, cardinality: '1:1' });
  assert.equal(h.node('orders').data.columns[1].unique, true);
  assert.equal(h.read().canvas.edges[0].data.cardinality, '1:1');
});
fk('allows a unique non-primary target', async () => {
  const h = await database();
  await h.ok('create_relation', { ...relation, fromColumn: 'customer_email', toColumn: 'email' });
  assert.equal(h.node('orders').data.columns[3].ref.columnId, h.node('customers').data.columns[1].id);
});
fk('repeating a relation does not duplicate edges', async () => {
  const h = await database();
  const a = await h.ok('create_relation', relation), b = await h.ok('create_relation', relation);
  assert.equal(a.edgeId, b.edgeId);
  assert.equal(h.read().canvas.edges.length, 1);
});
fk('rejects incompatible column types', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, fromColumn: 'total' }, /types must match/i);
});
fk('rejects non-key target', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, fromColumn: 'customer_email', toColumn: 'name' }, /primary or unique/i);
});
fk('rejects nonexistent table', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, toTable: 'missing' }, /unknown node/i);
});
fk('rejects nonexistent column', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, fromColumn: 'missing' }, /unknown column/i);
});
fk('rejects direct many-to-many relationship', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, cardinality: 'N:M' }, /junction table/i);
});
fk('rejects reversed 1:N cardinality', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, cardinality: '1:N' }, /use N:1/i);
});
fk('rejects same-column self-reference', async () => {
  const h = await database();
  await h.reject('create_relation', { ...relation, fromTable: 'customers', fromColumn: 'id' }, /same column/i);
});
fk('allows a hierarchical self-referencing table', async () => {
  const h = harness();
  await h.ok('create_table', spec('categories', field('parent_id')));
  await h.ok('create_relation', { fromTable: 'categories', fromColumn: 'parent_id', toTable: 'categories', toColumn: 'id' });
  assert.equal(h.read().canvas.edges[0].source, h.read().canvas.edges[0].target);
  assert.notEqual(h.read().canvas.edges[0].sourceHandle, h.read().canvas.edges[0].targetHandle);
});
fk('preserves relationship when a table is renamed', async () => {
  const h = await database();
  await h.ok('create_relation', relation);
  const before = h.read().canvas.edges;
  await h.ok('update_table', { table: 'customers', rename: 'accounts' });
  assert.deepEqual(h.read().canvas.edges, before);
});
fk('removing an FK column removes its edge', async () => {
  const h = await database();
  await h.ok('create_relation', relation);
  await h.ok('update_table', { table: 'orders', remove: ['customer_id'] });
  assert.equal(h.read().canvas.edges.length, 0);
});
fk('deleting a relation clears the column reference', async () => {
  const h = await database();
  const { edgeId } = await h.ok('create_relation', relation);
  await h.ok('delete_elements', { edges: [edgeId] });
  assert.equal(h.read().canvas.edges.length, 0);
  assert.equal(h.node('orders').data.columns[1].fk, false);
  assert.equal(h.node('orders').data.columns[1].ref, undefined);
});
fk('deleting target removes dangling references and preserves child', async () => {
  const h = await database();
  await h.ok('create_relation', relation);
  await h.ok('delete_elements', { nodes: ['customers'] });
  assert.equal(h.read().canvas.edges.length, 0);
  assert.equal(h.node('orders').data.columns[1].ref, undefined);
});

graph('resolves exact icon IDs and custom labels', async () => {
  const h = await architecture();
  assert.equal(h.node('API').data.technology, 'fastapi');
  assert.equal(h.node('Database').type, 'iconNode');
});
graph('rejects an unavailable technology icon', async () => {
  await harness().reject('add_icon', { iconId: 'not-a-real-icon' }, /unknown icon/i);
});
graph('searches technology registry without any write', async () => {
  const h = harness(), result = await h.ok('search_icons', { query: 'postgres' });
  assert.ok(result.icons.some(i => i.id === 'postgres'));
  assert.equal(h.writes.length, 0);
});
graph('creates each supported graphic type with its label', async () => {
  const h = harness();
  for (const shape of ['rectangle', 'ellipse', 'diamond']) {
    await h.ok('add_shape', { shape, text: shape, color: 'chart-2' });
    assert.equal(h.node(shape).data.shape, shape);
    assert.equal(h.node(shape).data.color, 'chart-2');
  }
});
graph('creates standalone text', async () => {
  const h = harness();
  await h.ok('add_text', { text: 'System boundary', position: { x: 20, y: 40 } });
  assert.equal(h.node('System boundary').type, 'textNode');
});
graph('creates a colored sticky note', async () => {
  const h = harness();
  await h.ok('add_note', { text: 'Retry on timeout', color: 'chart-3' });
  assert.equal(h.node('Retry on timeout').type, 'stickyNode');
  assert.equal(h.node('Retry on timeout').data.color, 'chart-3');
});
graph('preserves dashed generic connection labels and endpoints', async () => {
  const h = await architecture();
  await h.ok('connect_nodes', { source: 'Client', target: 'API', style: 'dashed', label: 'HTTPS' });
  const [edge] = h.read().canvas.edges;
  assert.equal(edge.type, 'sketchEdge');
  assert.equal(edge.source, h.node('Client').id);
  assert.equal(edge.target, h.node('API').id);
  assert.deepEqual(edge.data, { label: 'HTTPS', arrow: true, dashed: true });
});
graph('supports a line without an arrow', async () => {
  const h = await architecture();
  await h.ok('connect_nodes', { source: 'API', target: 'Database', style: 'line' });
  assert.equal(h.read().canvas.edges[0].data.arrow, false);
});
graph('rejects duplicate generic connection', async () => {
  const h = await architecture(), args = { source: 'Client', target: 'API' };
  await h.ok('connect_nodes', args);
  await h.reject('connect_nodes', args, /already exists/i);
});
graph('rejects self connection', async () => {
  const h = await architecture();
  await h.reject('connect_nodes', { source: 'Client', target: 'Client' }, /distinct/i);
});
graph('rejects ambiguous node label instead of choosing arbitrarily', async () => {
  const h = await architecture();
  await h.ok('add_text', { text: 'API' });
  await h.reject('connect_nodes', { source: 'Client', target: 'API' }, /ambiguous/i);
});
graph('groups selected nodes while preserving their world positions', async () => {
  const h = await architecture(), before = h.node('API');
  const { frameId } = await h.ok('group_nodes', { nodes: ['API', 'Database'], label: 'Backend' });
  const frame = h.node('Backend'), api = h.node('API');
  assert.equal(frame.id, frameId);
  assert.equal(api.parentId, frameId);
  assert.equal(h.node('Database').parentId, frameId);
  assert.deepEqual({ x: api.position.x + frame.position.x, y: api.position.y + frame.position.y }, before.position);
  assert.equal(h.node('Client').parentId, undefined);
});
graph('rejects regrouping an existing frame member', async () => {
  const h = await architecture();
  await h.ok('group_nodes', { nodes: ['API'], label: 'Backend' });
  await h.reject('group_nodes', { nodes: ['API'], label: 'Nested' }, /ungrouped/i);
});
graph('moves multiple nodes without changing edges or other nodes', async () => {
  const h = await architecture(), before = h.node('Database');
  await h.ok('connect_nodes', { source: 'Client', target: 'API' });
  const edges = h.read().canvas.edges;
  await h.ok('move_nodes', { moves: [{ node: 'API', x: 60, y: 90 }, { node: 'Client', x: -15, y: 0 }] });
  assert.deepEqual(h.node('API').position, { x: 60, y: 90 });
  assert.deepEqual(h.node('Client').position, { x: -15, y: 0 });
  assert.deepEqual(h.node('Database'), before);
  assert.deepEqual(h.read().canvas.edges, edges);
});
graph('rejects entire move when one node is missing', async () => {
  const h = await architecture();
  await h.reject('move_nodes', { moves: [{ node: 'API', x: 0, y: 0 }, { node: 'missing', x: 0, y: 0 }] }, /unknown node/i);
});
graph('deletes frame members but preserves unrelated nodes', async () => {
  const h = await architecture();
  await h.ok('group_nodes', { nodes: ['API', 'Database'], label: 'Backend' });
  await h.ok('connect_nodes', { source: 'Client', target: 'API' });
  await h.ok('delete_elements', { nodes: ['Backend'] });
  assert.deepEqual(h.read().canvas.nodes.map(n => n.data.label), ['Client']);
  assert.equal(h.read().canvas.edges.length, 0);
});
graph('rejects deletion of unknown edge atomically', async () => {
  const h = await architecture();
  await h.reject('delete_elements', { nodes: ['Client'], edges: ['missing'] }, /unknown edge/i);
});
for (const direction of ['LR', 'TB']) {
  graph('auto-layout ' + direction + ' preserves topology, separates nodes and requests fit', async () => {
    const h = await architecture();
    await h.ok('connect_nodes', { source: 'Client', target: 'API' });
    await h.ok('connect_nodes', { source: 'API', target: 'Database' });
    const before = h.read().canvas;
    await h.ok('auto_layout', { direction });
    const after = h.read().canvas, axis = direction === 'LR' ? 'x' : 'y', size = direction === 'LR' ? 'width' : 'height';
    assert.deepEqual(after.edges, before.edges);
    assert.deepEqual(after.nodes.map(n => n.id), before.nodes.map(n => n.id));
    for (const [a, b] of [[h.node('Client'), h.node('API')], [h.node('API'), h.node('Database')]]) {
      assert.ok(a.position[axis] + boundsOf(a)[size] < b.position[axis]);
    }
    assert.equal(h.writes.at(-1).options.fit, true);
  });
}
graph('requires explicit true flag before clearing canvas', async () => {
  const h = await architecture();
  await h.reject('clear_canvas', { confirm: false }, /true/i);
});
graph('clears confirmed canvas but leaves document intact', async () => {
  const h = await architecture();
  await h.ok('write_document', { markdown: '# Keep this', mode: 'replace' });
  const before = h.read().document;
  await h.ok('clear_canvas', { confirm: true });
  assert.equal(h.read().canvas.nodes.length, 0);
  assert.equal(h.read().canvas.edges.length, 0);
  assert.deepEqual(h.read().document, before);
});

doc('produces editable heading, list and paragraph blocks', async () => {
  const h = harness();
  await h.ok('write_document', { markdown: '# Design\n\nA **service**.\n\n- API\n- Database', mode: 'replace' });
  const blocks = h.read().document;
  assert.ok(validDocument(blocks));
  assert.ok(blocks.some(b => b.type === 'heading'));
  assert.ok(blocks.some(b => b.type === 'paragraph'));
  assert.ok(blocks.some(b => b.type === 'bulletListItem'));
  assert.match(JSON.stringify(blocks), /"bold":true/);
});
doc('appends without overwriting prior blocks', async () => {
  const h = harness();
  await h.ok('write_document', { markdown: '# Existing', mode: 'replace' });
  const before = h.read().document;
  await h.ok('write_document', { markdown: 'New detail', mode: 'append' });
  assert.deepEqual(h.read().document.slice(0, before.length), before);
  assert.match(JSON.stringify(h.read().document), /New detail/);
});
doc('replaces only the document, not the diagram', async () => {
  const h = await architecture(), before = h.read().canvas;
  await h.ok('write_document', { markdown: 'Old text', mode: 'replace' });
  await h.ok('write_document', { markdown: 'New text', mode: 'replace' });
  assert.doesNotMatch(JSON.stringify(h.read().document), /Old text/);
  assert.deepEqual(h.read().canvas, before);
});
doc('removes raw HTML and Markdown image embeds', async () => {
  const h = harness();
  await h.ok('write_document', { markdown: '<script>alert(1)</script>\n\n![Diagram](https://example.com/image.png)', mode: 'replace' });
  const saved = JSON.stringify(h.read().document);
  assert.doesNotMatch(saved, /<script>|image\.png/);
  assert.match(saved, /Diagram/);
  assert.ok(h.read().document.every(b => b.type !== 'image'));
});
doc('rejects oversized Markdown without touching prior document', async () => {
  const h = harness();
  await h.ok('write_document', { markdown: 'Keep me', mode: 'replace' });
  await h.reject('write_document', { markdown: 'x'.repeat(50001), mode: 'replace' }, /too big/i);
});
doc('rejects invalid document mode', async () => {
  await harness().reject('write_document', { markdown: 'text', mode: 'delete' }, /invalid/i);
});
doc('handles parser failure without losing previous document', async () => {
  const h = harness({ document: [{ type: 'paragraph', content: 'existing' }], parser: async () => { throw new Error('Parser unavailable'); } });
  await h.reject('write_document', { markdown: 'new', mode: 'replace' }, /parser unavailable/i);
});
doc('enforces block count limit even on append', async () => {
  const document = Array.from({ length: 5000 }, () => ({ type: 'paragraph', content: [] }));
  const h = harness({ document });
  await h.reject('write_document', { markdown: 'one more', mode: 'append' }, /document too large/i);
});

safety('serializes 20 concurrent mutations without lost nodes', async () => {
  let active = 0, peak = 0;
  const h = harness({ onCommit: async () => {
    peak = Math.max(peak, ++active);
    await delay(2);
    active--;
  } });
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => h.call('create_table', spec('t' + i))));
  assert.ok(results.every(r => r.ok));
  assert.equal(peak, 1);
  assert.equal(h.writes.length, 20);
  assert.equal(new Set(h.read().canvas.nodes.map(n => n.id)).size, 20);
});
safety('concurrent duplicate creation accepts only one action', async () => {
  const h = harness();
  const results = await Promise.all([h.call('create_table', spec('users')), h.call('create_table', spec('USERS'))]);
  assert.equal(results.filter(r => r.ok).length, 1);
  assert.equal(h.writes.length, 1);
});
safety('queue observes earlier committed writes before reading', async () => {
  const h = harness({ onCommit: () => delay(5) });
  const [created, read] = await Promise.all([h.call('create_table', spec('users')), h.call('read_canvas')]);
  assert.ok(created.ok);
  assert.equal(read.nodes[0].name, 'users');
});
safety('a rejected commit is not reflected in subsequent canvas reads', async () => {
  const h = harness({ onCommit: async () => { throw new Error('Concurrent edit'); } });
  await h.reject('create_table', spec('users'), /concurrent edit/i);
  assert.equal((await h.ok('read_canvas')).nodes.length, 0);
});
safety('queue recovers after a failed commit', async () => {
  let attempts = 0;
  const h = harness({ onCommit: async () => { if (++attempts === 1) throw new Error('Temporary failure'); } });
  const [a, b] = await Promise.all([h.call('create_table', spec('first')), h.call('create_table', spec('second'))]);
  assert.equal(a.ok, false);
  assert.equal(b.ok, true);
  assert.deepEqual(h.read().canvas.nodes.map(n => n.data.name), ['second']);
});
safety('invalid tool input does not poison a queued valid call', async () => {
  const h = harness();
  const [a, b] = await Promise.all([h.call('create_table', { name: '', columns: [] }), h.call('create_table', spec('valid'))]);
  assert.equal(a.ok, false);
  assert.equal(b.ok, true);
  assert.equal(h.writes.length, 1);
});
safety('already aborted generation performs no write', async () => {
  const controller = new AbortController();
  controller.abort();
  const h = harness({ signal: controller.signal });
  await h.reject('create_table', spec('users'), /generation stopped/i);
});
safety('cancellation during parsing prevents document commit', async () => {
  const controller = new AbortController();
  const h = harness({ signal: controller.signal, parser: async () => {
    controller.abort();
    return [{ type: 'paragraph' }];
  } });
  await h.reject('write_document', { markdown: 'test', mode: 'replace' }, /generation stopped/i);
});
safety('failed document commit preserves state for next append', async () => {
  let attempts = 0;
  const h = harness({ onCommit: async () => { if (++attempts === 1) throw new Error('Write rejected'); } });
  await h.reject('write_document', { markdown: 'not saved', mode: 'replace' }, /write rejected/i);
  await h.ok('write_document', { markdown: 'saved', mode: 'append' });
  assert.doesNotMatch(JSON.stringify(h.read().document), /not saved/);
});
safety('parallel canvas and document commits preserve both changes', async () => {
  const h = harness({ onCommit: () => delay(3) });
  const results = await Promise.all([h.call('create_table', spec('users')), h.call('write_document', { markdown: '# Users', mode: 'replace' })]);
  assert.ok(results.every(r => r.ok));
  assert.equal(h.read().canvas.nodes.length, 1);
  assert.ok(h.read().document.some(b => b.type === 'heading'));
});

context('read_canvas returns names, IDs and columns without committing', async () => {
  const h = await database(), count = h.writes.length;
  const result = await h.ok('read_canvas');
  assert.equal(result.nodes[0].id, h.node('customers').id);
  assert.deepEqual(result.nodes[0].columns, h.node('customers').data.columns);
  assert.equal(h.writes.length, count);
});
context('canvas context truncates large node collections', () => {
  const canvas = emptyCanvas();
  canvas.nodes = Array.from({ length: 151 }, (_, i) => makeNode('rectangle', { x: i, y: 0 }));
  const result = summarizeCanvas(canvas);
  assert.equal(result.nodes.length, 150);
  assert.equal(result.truncated, true);
});
context('canvas context bounds table columns', async () => {
  const h = harness();
  await h.ok('create_table', spec('wide', ...Array.from({ length: 55 }, (_, i) => field('col_' + i))));
  const result = await h.ok('read_canvas');
  assert.equal(result.nodes[0].columns.length, 50);
  assert.equal(h.node('wide').data.columns.length, 56);
});
context('document context is bounded to 16000 characters', () => {
  assert.equal(summarizeDocument([{ type: 'paragraph', content: 'x'.repeat(20000) }]).length, 16000);
});
