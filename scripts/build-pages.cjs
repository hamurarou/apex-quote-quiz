const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'site');
const dist = path.join(root, 'dist');
const core = require(path.join(source, 'quiz-core.js'));
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(source, 'legends.js'), 'utf8'), context);

const value = process.env.SITE_URL || process.argv[2];
if (!value) throw new Error('SITE_URL must be the final GitHub Pages URL.');
const base = new URL(value);
if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) {
  throw new Error('SITE_URL must be an HTTPS URL without credentials, query or fragment.');
}
if (!base.pathname.endsWith('/')) base.pathname += '/';
const origin = base.href;
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(source, dist, { recursive: true });
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const template = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
if (!template.includes('{{SITE_URL}}')) throw new Error('Missing URL placeholder in the source template.');
const home = template.replaceAll('{{SITE_URL}}', escape(origin));
fs.writeFileSync(path.join(dist, 'index.html'), home);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

for (const rank of core.ranks) for (const legend of context.window.LEGENDS) {
  // All previously shared result pages point to the current composition.
  const paths = [core.resultSharePath(rank, legend.id), `results-v3/${rank.id}/${legend.id}/`, `results-v5/${rank.id}/${legend.id}/`];
  if (rank.id === 'rookie') paths.push(`results-v4/rookie/${legend.id}/`);
  for (const pagePath of paths) {
  const imagePath = core.resultImagePath(rank, legend.id);
  if (!fs.existsSync(path.join(dist, imagePath))) throw new Error(`Missing ${imagePath}`);
  const url = new URL(pagePath, origin).href;
  const image = new URL(imagePath, origin).href;
  const title = `私のランクは${rank.name}｜Apexセリフクイズ`;
  const description = 'このセリフ、どのレジェンド？ 全10問のクイズに挑戦！';
  let html = home.replace('<head>', '<head>\n  <base href="../../../">');
  html = html.replace(/<title>.*?<\/title>/, `<title>${escape(title)}</title>`);
  html = html.replace(/<link rel="canonical" href="[^"]+">/, `<link rel="canonical" href="${escape(url)}">`);
  for (const [attribute, name, value] of [
    ['property', 'og:url', url], ['property', 'og:title', title], ['property', 'og:description', description],
    ['property', 'og:image', image], ['property', 'og:image:width', '1600'], ['property', 'og:image:height', '840'],
    ['property', 'og:image:alt', `${rank.name}のランクと${legend.name}`],
    ['name', 'twitter:title', title], ['name', 'twitter:description', description], ['name', 'twitter:image', image],
    ['name', 'twitter:image:alt', `${rank.name}のランクと${legend.name}`],
  ]) {
    html = html.replace(new RegExp(`<meta ${attribute}="${name}" content="[^"]*">`), `<meta ${attribute}="${name}" content="${escape(value)}">`);
  }
  const directory = path.join(dist, pagePath);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), html);
  }
}
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml', origin).href}\n`);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escape(origin)}</loc></url></urlset>\n`);
console.log(`Built quiz and 224 result URLs for ${origin}`);
