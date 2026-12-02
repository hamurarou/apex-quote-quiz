// GitHub Pages remains available as a forwarding address after the Vercel move.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../dist');
const origin = 'https://legend-serihuquiz.vercel.app/';
let count = 0;
function visit(directory) {
  for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) visit(file);
    else if (entry.name.endsWith('.html') && entry.name !== '404.html') {
      let html = fs.readFileSync(file, 'utf8');
      const relative = path.relative(root, file).split(path.sep).join('/');
      const target = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || new URL(relative, origin).href;
      assert.ok(target?.startsWith(origin), `Unexpected destination in ${file}`);
      const redirect = `<meta http-equiv="refresh" content="0;url=${target}">\n<script>location.replace(${JSON.stringify(target)} + location.hash);</script>`;
      html = html.includes('<head>') ? html.replace('<head>', '<head>\n' + redirect) : html.replace(/<html\b[^>]*>/, '$&' + redirect);
      assert.ok(html.includes(redirect), `Redirect was not inserted in ${file}`);
      fs.writeFileSync(file, html);
      count++;
    }
  }
}
visit(root);
// 224 current results, 448 v3/v5 results, 28 v4 rookie results, home and references.
assert.equal(count, 702);
fs.copyFileSync(path.join(root, 'index.html'), path.join(root, '404.html'));
console.log(`Prepared ${count} forwarding pages and a fallback for previous shared links.`);
