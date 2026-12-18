import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeDocument,validDocument } from '../src/lib/db/document-safety.js';
import { filePatch } from '../src/lib/db/files.js';

test('document cleaning preserves text and valid links, disables executable links',()=>{
  const blocks=[{type:'paragraph',children:[],content:[{type:'text',text:'<script>example</script>'},{type:'link',href:'java\nscript:alert(1)',content:[]},{type:'link',href:'https://example.com',content:[]}]}];
  assert.ok(validDocument(blocks));
  const [block]=sanitizeDocument(blocks);
  assert.equal(block.content[0].text,blocks[0].content[0].text);
  assert.equal(block.content[1].href,'');
  assert.equal(block.content[2].href,'https://example.com');
  assert.equal(filePatch.parse({document:blocks}).document[0].content[1].href,'');
  assert.equal(filePatch.safeParse({document:[{type:'invalid'}]}).success,false);
});
