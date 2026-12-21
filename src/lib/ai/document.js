import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { sanitizeDocument } from '../db/document-safety.js';
import { getDocument } from '@blocknote/server-util/dom';
// BlockNote binds its DOM globals once per server process. Reuse the same
// document for subsequent editors (including across separate agent turns).
let sharedDocument;
export async function parseMarkdown(markdown) {
  sharedDocument ??= globalThis.document ?? getDocument();
  const editor=ServerBlockNoteEditor.create({},sharedDocument);
  // No raw HTML or remote images: generated documents contain editable text only.
  return sanitizeDocument(await editor.tryParseMarkdownToBlocks(markdown.replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/<[^>]*>/g,'')));
}
