// node --test scripts/changes.test.cjs
const assert = require('node:assert');
const { test } = require('node:test');
const { improved, changes, apply } = require('./changes.cjs');

const rel = (tag, body, date = '2026-12-10T00:00:00Z') =>
  ({ tag_name: tag, body, published_at: date, html_url: `u/${tag}`, draft: false, prerelease: false });

test('takes only the What is improved bullets', () => {
  assert.deepStrictEqual(improved("## What's improved\n\n- a & b\n* c\n\n## Jira issues resolved\n- FL-1: x"), ['- a & b', '- c']);
});

test('Manager uses the same-version Frameleaf notes, newest first, inside the window', () => {
  const now = Date.parse('2026-12-15T00:00:00Z');
  const all = [rel('frameleaf-v1.3.9', "## What's improved\n- nine"), rel('manager-v1.3.10', ''), rel('manager-v1.3.9', ''),
    rel('manager-v1.0.0', '', '2026-01-01T00:00:00Z')];
  assert.strictEqual(changes(all, 'manager-v', now),
    '### 1.3.10 (2026-12-10)\n- Release details: u/manager-v1.3.10\n\n### 1.3.9 (2026-12-10)\n- nine');
});

test('Manager notes win over the same-version Frameleaf notes', () => {
  const all = [rel('frameleaf-v1.4.8', "## What's improved\n- server"), rel('manager-v1.4.8', "## What's improved\n- manager")];
  assert.strictEqual(changes(all, 'manager-v', Date.parse('2026-12-15T00:00:00Z')), '### 1.4.8 (2026-12-10)\n- manager');
});

test('replaces an old Changes block and escapes XML', () => {
  const xml = apply('<Container>\n  <Changes>old</Changes>\n</Container>\n', '- a & <b>');
  assert.strictEqual(xml, '<Container>\n  <Changes>- a &amp; &lt;b&gt;</Changes>\n</Container>\n');
});
