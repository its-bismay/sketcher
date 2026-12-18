import { MongoClient } from 'mongodb';

export function getMongoClient() {
  if (!globalThis.sketcherMongoClient) {
    globalThis.sketcherMongoClient = new MongoClient(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
    });
  }
  return globalThis.sketcherMongoClient;
}

export function getDatabase() {
  return getMongoClient().db(process.env.MONGODB_DB || 'sketcher');
}

let indexes;
export async function readyDatabase() {
  const db = getDatabase();
  indexes ??= Promise.all([
    db.collection('projects').createIndex({ ownerId: 1, updatedAt: -1 }),
    db.collection('files').createIndex({ ownerId: 1, trashedAt: 1, updatedAt: -1 }),
    db.collection('files').createIndex({ ownerId: 1, projectId: 1 }),
    db.collection('files').createIndex({ 'share.shareId': 1 }, { unique: true, sparse: true }),
    db.collection('chats').createIndex({ ownerId: 1, fileId: 1 }),
    db.collection('rate_limits').createIndex({ updatedAt: 1 }, { expireAfterSeconds: 86400 }),
    db.collection('usage').createIndex({ ownerId: 1, period: 1 }, { unique: true }),
  ]).catch(error => { indexes = undefined; throw error; });
  await indexes;
  return db;
}
