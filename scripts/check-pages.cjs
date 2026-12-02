const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const dist = path.resolve(__dirname, '../dist');
const core = require(path.join(dist, 'quiz-core.js'));
const context = { window: {} };
for (const file of ['legends.js', 'data.js', 'result-data.js']) vm.runInNewContext(fs.readFileSync(path.join(dist, file), 'utf8'), context);
const data = context.window;
const notes = JSON.parse(fs.readFileSync(path.join(dist, 'quote-notes.json'), 'utf8'));
const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const origin = home.match(/<link rel="canonical" href="([^"]+)"/)[1];
const prepared = core.prepareQuestions(data.QUIZ_DATA, data.LEGENDS, data.QUIZ_SOURCES, data.QUIZ_CATEGORIES);
assert.equal(prepared.issues.length, 0);
assert.equal(prepared.questions.length, data.QUIZ_DATA.length, 'Every input quote must remain a valid, unique question');
assert.equal(prepared.questions.length, notes.items.length);
assert.equal(prepared.questions.filter(q => q.category === 'normal').length, notes.normal_questions);
assert.equal(prepared.questions.filter(q => q.category === 'ability').length, notes.ability_questions);
assert.equal(data.LEGENDS.length, 28);
assert.equal(new Set(prepared.questions.map(q => q.legendId)).size, 28);
assert.equal(core.rankImagePath(core.ranks[0]), 'images/ranks/rookie-v2.png');
assert(!home.includes('{{SITE_URL}}'));
assert(!home.includes('chatgpt.site'));
assert(home.includes('Electronic Arts'));
for (let i = 0; i < 100; i++) {
  const session = core.createSession(prepared.questions, data.LEGENDS, 10);
  assert.equal(session.length, 10);
  assert.equal(session.filter(q => q.category === 'normal').length, 8);
  assert.equal(session.filter(q => q.category === 'ability').length, 2);
  assert.equal(new Set(session.map(q => q.legendId)).size, 10);
}
for (const rank of core.ranks) for (const legend of data.LEGENDS) {
  const pagePath = core.resultSharePath(rank, legend.id);
  const html = fs.readFileSync(path.join(dist, pagePath, 'index.html'), 'utf8');
  const pageUrl = new URL(pagePath, origin).href;
  const imageUrl = new URL(core.resultImagePath(rank, legend.id), origin).href;
  assert(!html.includes('chatgpt.site'));
  assert(!html.includes('{{SITE_URL}}'));
  assert(html.includes(`<meta property="og:url" content="${pageUrl}">`));
  assert(html.includes(`<meta name="twitter:image" content="${imageUrl}">`));
  assert(html.includes('<base href="../../../">'));
  assert.equal(new URL('../../../', pageUrl).href, origin);
  const share = new URL(core.shareUrl(rank, legend.id, origin));
  assert(share.searchParams.get('text').includes(pageUrl));
  assert(!share.searchParams.get('text').includes(data.RESULT_REACTIONS[legend.id]));
  assert(share.searchParams.get('text').endsWith('#Apex'));
  assert(fs.existsSync(path.join(dist, core.resultImagePath(rank, legend.id))));
  assert(fs.existsSync(path.join(dist, 'images/legends', `${legend.id}.png`)));
  if (rank.id === 'rookie') {
    assert.equal(pagePath, `results-v6/rookie/${legend.id}/`);
    for (const version of ['results-v3','results-v4','results-v5']) {
      const legacyPath = `${version}/rookie/${legend.id}/`;
      const legacy = fs.readFileSync(path.join(dist, legacyPath, 'index.html'), 'utf8');
      assert(legacy.includes(`<meta property="og:url" content="${new URL(legacyPath, origin).href}">`));
      assert(legacy.includes(`<meta name="twitter:image" content="${imageUrl}">`));
    }
  }
}
for (const match of home.matchAll(/<(?:script|link|img)\b[^>]*?(?:src|href)="([^"]+)"/g)) {
  const value = match[1];
  if (/^(https?:|#)/.test(value)) continue;
  assert(fs.existsSync(path.join(dist, value.split('?')[0])), `Missing asset ${value}`);
}
console.log(`PASS: ${prepared.questions.length} questions, 28 legends, 8+2 sessions, 224 project-relative X cards, source assets and new host URLs.`);
