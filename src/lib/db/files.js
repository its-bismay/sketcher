import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { ApiError, objectId } from './http.js';
import { sanitizeDocument,validDocument } from './document-safety.js';
import { canvasSchema } from '../canvas/schema.js';

export const titleSchema = z.string().trim().min(1, 'Enter a name.').max(160);
const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);
const jsonObject = z.record(z.string(), z.json());
export const fileCreate = z.strictObject({ title: titleSchema.default('Untitled file'), projectId: idSchema.nullable().default(null) });
export const filePatch = z.strictObject({
  title: titleSchema.optional(), projectId: idSchema.nullable().optional(),
  document: z.array(jsonObject).max(5000).refine(value=>validDocument(value),'Invalid document blocks.').transform(sanitizeDocument).optional(),
  canvas: canvasSchema.optional(),
  layoutMode: z.enum(['document', 'both', 'canvas']).optional(),
  trashed: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0, 'No changes supplied.');
export const projectSchema = z.strictObject({ name: titleSchema });
export const shareSchema = z.strictObject({ enabled: z.boolean(), regenerate: z.boolean().optional() });

export function serialize(record) {
  if (!record) return null;
  const { _id, ownerId: _ownerId, ...rest } = record;
  return { ...rest, id: _id.toString(), ...(rest.projectId ? { projectId: rest.projectId.toString() } : {}) };
}
export function publicFile(record) {
  return { title: record.title, document: record.document, canvas: record.canvas, layoutMode: record.layoutMode };
}
export async function ownedProject(db, ownerId, projectId) {
  if (projectId === null) return null;
  const _id = objectId(projectId);
  if (!await db.collection('projects').findOne({ _id, ownerId })) throw new ApiError(404, 'Project not found.');
  return _id;
}
export async function ownedFile(db, ownerId, id, { includeTrash = false } = {}) {
  const file = await db.collection('files').findOne({ _id: objectId(id), ownerId, ...(includeTrash ? {} : { trashedAt: null }) });
  if (!file) throw new ApiError(404, 'File not found.');
  return file;
}
export function initialFile(ownerId, title, projectId) {
  const now = new Date();
  return { ownerId, title, projectId, document: [], canvas: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
    layoutMode: 'both', share: { enabled: false }, trashedAt: null, createdAt: now, updatedAt: now };
}
export async function sharedFile(db, shareId) {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(shareId)) return null;
  return db.collection('files').findOne({ 'share.shareId': shareId, 'share.enabled': true, trashedAt: null }, { projection: { title: 1, document: 1, canvas: 1, layoutMode: 1 } });
}
export function newShareId() { return randomBytes(24).toString('base64url'); }
