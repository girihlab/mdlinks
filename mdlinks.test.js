const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { slug, anchors, links, checkFile } = require('./mdlinks.js');

test('slug', () => {
  for (const [a, b] of [['Hello, World!', 'hello-world'], ['API `v2` & more', 'api-v2--more'], ['Oʻzbekcha qism', 'oʻzbekcha-qism'], ['See [docs](x.md)', 'see-docs'], ['snake_case', 'snake_case'], ['_it_ and __bold__ x', 'it-and-bold-x'], ['`_private_`', '_private_']]) assert.equal(slug(a), b);
});
test('anchors', () => {
  const a = anchors('# Same\n# Same\nTitle\n===\n```\n# not a heading\n```\n<a id="Custom"></a>\n## Use `npm` ##\n');
  assert.deepEqual([...a].sort(), ['custom', 'same', 'same-1', 'title', 'use-npm']);
});
test('links', () => {
  const md = '[a](one.md "t") ![i](<my pic.png>)\n`[no](code.md)`\n[r]: two.md\n<a href="three.md">x</a>\n[w](a_(b).md)\n<!-- [no](c.md) -->\n[^1]: note';
  assert.deepEqual(links(md).map((l) => [l.target, l.line]), [['one.md', 1], ['my pic.png', 1], ['two.md', 3], ['three.md', 4], ['a_(b).md', 5]]);
});
test('checkFile', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdlinks-'));
  try {
    const file = path.join(dir, 'a.md');
    fs.writeFileSync(path.join(dir, 'my b.md'), '# There\n');
    fs.writeFileSync(file, '# Top\n[1](my%20b.md#there) [2](#top) [3](https://example.com/x) [4](/a.md) [5](mailto:a@b.c)\n[6](gone.md)\n[7](my%20b.md#nope)\n[8](#nope)\n');
    assert.deepEqual(checkFile(file, dir).map((p) => [p.line, p.reason]), [[3, 'file not found'], [4, 'heading not found'], [5, 'heading not found']]);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
