const test = require('node:test');
const assert = require('node:assert/strict');
test('generated blocks preserve authored text and reject broken ownership markers', async () => {
  const { replaceBlock } = await import('../scripts/lib/generated-block.mjs');
  const block = '<!-- rows-start -->old<!-- rows-end -->';
  assert.equal(replaceBlock(`before${block}after`, 'rows', 'new'), 'beforenewafter');
  for (const input of ['', '<!-- rows-end --><!-- rows-start -->', block + block, '<!-- rows-start -->']) {
    assert.throws(() => replaceBlock(input, 'rows', 'new'), /generated block: rows/);
  }
});
