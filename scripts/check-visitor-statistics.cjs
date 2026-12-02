const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const code = fs.readFileSync(require('node:path').join(__dirname, '../site/statistics.js'), 'utf8');
const pause = () => new Promise(resolve => setImmediate(resolve));
function page(storage, {online = true, pathname = '/', origin = 'https://legend-serihuquiz.vercel.app', blockedStorage = false} = {}) {
  const events = [], listeners = {};
  const localStorage = {
    get length() { if (blockedStorage) throw Error('disabled'); return storage.size; },
    key(i) {return [...storage.keys()][i];},
    getItem(k) {if (blockedStorage) throw Error('disabled'); return storage.get(k) ?? null;},
    setItem(k,v) {if (blockedStorage) throw Error('disabled'); storage.set(k,v);},
    removeItem(k) {storage.delete(k);},
  };
  const context = {window:{addEventListener(name, callback) {listeners[name] = callback;}},
    document:{querySelector(){return {href:'https://legend-serihuquiz.vercel.app/'};},addEventListener(){}},
    location:{protocol:'https:',origin,pathname},navigator:{onLine:online},localStorage,
    crypto:webcrypto, URL, AbortController, setTimeout, clearTimeout,
    fetch:async (_, options) => {events.push(JSON.parse(options.body));return {ok:true,status:204};},
  };
  vm.runInNewContext(code,context);
  return {events,listeners,context};
}
(async () => {
  const storage = new Map();
  const first = page(storage); await pause();
  assert.equal(first.events.length,1); assert.equal(first.events[0].type,'visit');
  first.listeners.pageshow(); await pause(); assert.equal(first.events.length,1);
  const second = page(storage,{pathname:'/results-v6/gold/ash/'}); await pause();
  assert.equal(second.events[0].visitorId,first.events[0].visitorId);
  assert.notEqual(second.events[0].sessionId,first.events[0].sessionId);
  assert.equal(second.events[0].pageType,'result');
  const other = page(new Map()); await pause();
  assert.notEqual(other.events[0].visitorId,first.events[0].visitorId);
  const expired = JSON.parse(storage.get('apex-quiz-visitor-v1'));
  expired.createdAt -= 31*86400000; storage.set('apex-quiz-visitor-v1',JSON.stringify(expired));
  const rotated = page(storage); await pause(); assert.notEqual(rotated.events[0].visitorId,expired.id);
  const offlineStorage = new Map(); const offline = page(offlineStorage,{online:false}); await pause();
  assert.equal(offline.events.length,0);
  const queued = JSON.parse([...offlineStorage.entries()].find(([k])=>k.startsWith('apex-quiz-statistics-event-v1:'))[1]).event;
  const reloaded = page(offlineStorage); await pause();
  assert.equal(reloaded.events.length,2); assert.equal(reloaded.events[0].sessionId,queued.sessionId);
  assert.equal(reloaded.events[0].visitorId,reloaded.events[1].visitorId);
  const blocked = page(new Map(),{blockedStorage:true}); await pause(); assert.equal(blocked.events.length,1);
  const preview = page(new Map(),{origin:'https://preview.example'}); await pause(); assert.equal(preview.events.length,0);
  const run = second.context.window.QuizStatistics.start('ash'); await pause();
  second.context.window.QuizStatistics.complete(run,5); await pause();
  assert.deepEqual(second.events.map(event=>event.type),['visit','start','complete']);
  console.log('PASS: unique browser IDs, repeat page views, retry IDs, expiry, disabled storage, preview exclusion and quiz recording.');
})().catch(error => {console.error(error); process.exitCode=1;});
