#!/usr/bin/env node
// Find broken local links and heading anchors in Markdown files. Works offline.
const fs = require('node:fs');
const path = require('node:path');

/** Blank out code so that examples are not checked. Line numbers are kept. */
function stripCode(md) {
  let fence = null;
  return md.split(/\r?\n/).map((line) => {
    const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length && !m[2].trim()) fence = null;
      return '';
    }
    if (m) { fence = m[1]; return ''; }
    return line.replace(/(`+)(?!`).*?[^`]\1(?!`)/g, '');
  }).join('\n').replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ''));
}

/** GitHub's anchor for a heading. */
function slug(heading) {
  return heading
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/(?<![\p{L}\p{N}_`])(__?)(?=[^\s_])(.*?[^\s_])\1(?![\p{L}\p{N}_`])/gu, '$2')
    .trim().toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-');
}

function anchors(md) {
  const found = new Set();
  const counts = new Map();
  const add = (text) => {
    const base = slug(text);
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    found.add(n ? `${base}-${n}` : base);
  };
  // Code spans are removed from links but belong in headings, so read headings from the original.
  const plain = stripCode(md).split('\n');
  const original = md.split(/\r?\n/);
  plain.forEach((line, i) => {
    const atx = /^ {0,3}#{1,6}[ \t]+/.test(line) && /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(original[i]);
    if (atx) add(atx[1]);
    else if (i && /^ {0,3}(=+|-+)[ \t]*$/.test(line) && plain[i - 1].trim() && !/^\s*([#>|]|[-*+] )/.test(plain[i - 1])) add(original[i - 1]);
  });
  for (const m of stripCode(md).matchAll(/<[^>]+\s(?:id|name)=["']([^"']+)["']/gi)) found.add(m[1].toLowerCase());
  return found;
}

function links(md) {
  const text = stripCode(md);
  const out = [];
  const patterns = [
    /\]\(\s*(?:<([^>\n]*)>|((?:[^\s()]|\([^\s()]*\))+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g,
    /^ {0,3}\[(?!\^)[^\]]+\]:\s*(?:<([^>\n]*)>|(\S+))/gm,
    /<(?:a|img)\s[^>]*?(?:href|src)=(?:"([^"]*)"|'([^']*)')/gi,
  ];
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      out.push({ target: m[1] ?? m[2], line: text.slice(0, m.index).split('\n').length });
    }
  }
  return out.sort((a, b) => a.line - b.line);
}

function checkFile(file, root = process.cwd()) {
  const md = fs.readFileSync(file, 'utf8');
  const problems = [];
  for (const { target, line } of links(md)) {
    if (!target || /^([a-z][a-z\d+.-]*:|\/\/)/i.test(target)) continue;
    const bad = (reason) => problems.push({ file, line, target, reason });
    let [, name, hash] = /^([^#?]*)(?:\?[^#]*)?(?:#(.*))?$/.exec(target);
    try { name = decodeURIComponent(name); hash = hash && decodeURIComponent(hash); } catch { bad('invalid % encoding'); continue; }
    const dest = !name ? file : name.startsWith('/') ? path.join(root, name) : path.resolve(path.dirname(file), name);
    if (!fs.existsSync(dest)) { bad('file not found'); continue; }
    if (hash && /\.(md|markdown)$/i.test(dest) && !anchors(fs.readFileSync(dest, 'utf8')).has(hash.toLowerCase())) bad('heading not found');
  }
  return problems;
}

function markdownFiles(target) {
  if (!fs.statSync(target).isDirectory()) return [target];
  return fs.readdirSync(target, { withFileTypes: true })
    .filter((e) => e.name !== 'node_modules' && e.name !== '.git')
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((e) => {
      const full = path.join(target, e.name);
      if (e.isDirectory()) return markdownFiles(full);
      return e.isFile() && /\.(md|markdown)$/i.test(e.name) ? [full] : [];
    });
}

function main(args) {
  try {
    const files = (args.length ? args : ['.']).flatMap(markdownFiles);
    const problems = files.flatMap((f) => checkFile(f));
    for (const p of problems) console.log(`${p.file}:${p.line}: ${p.reason}: ${p.target}`);
    console.log(`${files.length} files checked, ${problems.length} broken links`);
    return problems.length ? 1 : 0;
  } catch (e) {
    console.error(e.message);
    return 2;
  }
}

module.exports = { slug, anchors, links, checkFile, main };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
