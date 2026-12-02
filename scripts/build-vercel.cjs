const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const value = process.env.PUBLIC_SITE_URL || 'https://legend-serihuquiz.vercel.app/';
if (!value) throw new Error('Set PUBLIC_SITE_URL to the confirmed public URL before deploying.');
const url = new URL(value);
if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('A root HTTPS public URL is required.');
if (/hamurarou|hamutarou|chatgpt/i.test(url.hostname)) throw new Error('The public hostname must not contain the personal account name or ChatGPT.');
if (url.hostname === 'apex-serifu-quiz.vercel.app') throw new Error('Use the current legend-serihuquiz public URL.');
execFileSync(process.execPath, [path.join(__dirname, 'build-pages.cjs'), url.href], {cwd:root,env:{...process.env,SITE_URL:url.href},stdio:'inherit'});
execFileSync(process.execPath, [path.join(__dirname, 'check-pages.cjs')], {cwd:root,stdio:'inherit'});
function inspect(directory) {
  for (const entry of fs.readdirSync(directory,{withFileTypes:true})) {
    const file = path.join(directory,entry.name);
    if (entry.isDirectory()) inspect(file);
    else if (/\.(html|js|json|xml|txt|svg|css)$/.test(file) && /hamurarou|hamutarou|chatgpt\.site|apex-serifu-quiz\.vercel\.app/i.test(fs.readFileSync(file,'utf8'))) throw new Error(`Previous host or account name remains in ${path.relative(root,file)}`);
  }
}
inspect(path.join(root,'dist'));
console.log('Public assets contain no previous hosting URL or personal account name.');
