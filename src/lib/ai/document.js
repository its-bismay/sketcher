import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { getDocument } from '@blocknote/server-util/dom';
export async function parseMarkdown(markdown) {
  const editor=ServerBlockNoteEditor.create({},getDocument());
  // No raw HTML or remote images: generated documents contain editable text only.
  return editor.tryParseMarkdownToBlocks(markdown.replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/<[^>]*>/g,''));
}
