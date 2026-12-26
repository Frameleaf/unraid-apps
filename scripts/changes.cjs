#!/usr/bin/env node
// Writes the <Changes> changelog that Unraid Community Applications shows for each template,
// from the "What's improved" section of the Frameleaf GitHub releases of the last DAYS days.
// Server and ML list frameleaf-v releases; Manager lists manager-v releases, with their
// own notes, or else those of the Frameleaf release of the same version.
// Usage: node scripts/changes.cjs releases.json   (releases.json = gh api --paginate .../releases)
const fs = require('node:fs');

const DAYS = 60; // ponytail: rolling window keeps the listing readable; full history is on GitHub Releases
const TEMPLATES = { 'frameleaf-server': 'frameleaf-v', 'frameleaf-ml': 'frameleaf-v', 'frameleaf-postgres': 'frameleaf-v', 'frameleaf-manager': 'manager-v' };

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const version = (tag) => tag.replace(/^[a-z]+-v/, '');
const byVersion = (a, b) => {
  const [x, y] = [version(a.tag_name), version(b.tag_name)].map((v) => v.split('.').map(Number));
  return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
};

function improved(body = '') {
  const lines = body.replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => /^##\s+What.s improved/i.test(l));
  if (start < 0) return [];
  const out = [];
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break;
    if (/^\s*[-*]\s+\S/.test(line)) out.push(line.trim().replace(/^\*\s/, '- '));
  }
  return out;
}

function changes(releases, prefix, now = Date.now()) {
  const stable = releases.filter((r) => !r.draft && !r.prerelease && new RegExp(`^${prefix}\\d+\\.\\d+\\.\\d+$`).test(r.tag_name));
  const notes = new Map(
    releases.filter((r) => /^frameleaf-v/.test(r.tag_name)).map((r) => [version(r.tag_name), improved(r.body)]),
  );
  return stable
    .filter((r) => now - Date.parse(r.published_at) <= DAYS * 86_400_000)
    .sort(byVersion)
    .map((r) => {
      const own = improved(r.body);
      const items = own.length > 0 ? own : (notes.get(version(r.tag_name)) ?? []);
      const body = items.length > 0 ? items : [`- Release details: ${r.html_url}`];
      return `### ${version(r.tag_name)} (${r.published_at.slice(0, 10)})\n${body.join('\n')}`;
    })
    .join('\n\n');
}

function apply(xml, text) {
  const block = `  <Changes>${escape(text)}</Changes>\n`;
  const without = xml.replace(/^[ \t]*<Changes>[\s\S]*?<\/Changes>\n?/m, '');
  return without.replace(/<\/Container>/, `${block}</Container>`);
}

module.exports = { improved, changes, apply };

if (require.main === module) {
  const releases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).flat();
  for (const [name, prefix] of Object.entries(TEMPLATES)) {
    const file = `templates/${name}.xml`;
    if (!fs.existsSync(file)) continue;
    fs.writeFileSync(file, apply(fs.readFileSync(file, 'utf8'), changes(releases, prefix)));
  }
}
