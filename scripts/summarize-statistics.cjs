const fs = require('node:fs');
const path = require('node:path');
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node scripts/summarize-statistics.cjs rows.json output-directory');
const source = JSON.parse(fs.readFileSync(input, 'utf8'));
const rows = Array.isArray(source) ? source : source.rows;
if (!Array.isArray(rows)) throw new Error('Expected an array of quiz_sessions rows.');
const unique = [...new Map(rows.map(row => [row.session_id, row])).values()];
const completed = unique.filter(row => row.completed_at);
const count = (items, field) => items.reduce((out, row) => { out[row[field]] = (out[row[field]] || 0) + 1; return out; }, {});
const days = unique.map(row => ({...row, day: new Date(new Date(row.started_at).getTime() + 9 * 3600000).toISOString().slice(0, 10)}));
const summary = {
  generatedAt: new Date().toISOString(), startedPlays: unique.length, completedPlays: completed.length,
  unfinishedPlays: unique.length - completed.length,
  averageScore: completed.length ? completed.reduce((n, row) => n + row.score, 0) / completed.length : null,
  favoriteLegends: count(unique, 'favorite_legend'), ranks: count(completed, 'rank'),
  scores: count(completed, 'score'), startsByJapanDate: count(days, 'day'),
};
fs.mkdirSync(output, {recursive:true});
fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
const columns = ['session_id','favorite_legend','started_at','completed_at','question_count','score','rank'];
const quote = value => '"' + String(value ?? '').replaceAll('"','""') + '"';
fs.writeFileSync(path.join(output, 'plays.csv'), '\ufeff' + [columns, ...unique.map(row => columns.map(key => row[key]))].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n');
console.log(JSON.stringify(summary, null, 2));
