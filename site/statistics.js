(() => {
  'use strict';
  const endpoint = '/api/quiz-events';
  let enabled = false;
  try {
    const canonical = document.querySelector('link[rel="canonical"]');
    enabled = location.protocol === 'https:' && new URL(canonical.href).origin === location.origin;
  } catch { /* Local builds and previews do not contribute to production statistics. */ }
  const prefix = 'apex-quiz-statistics-event-v1:';
  const maxAge = 7 * 24 * 60 * 60 * 1000;
  let pending = [], busy = false, retryTimer = null;
  try {
    const keys = Array.from({length:localStorage.length}, (_, i) => localStorage.key(i)).filter(key => key?.startsWith(prefix));
    for (const key of keys) {
      const item = JSON.parse(localStorage.getItem(key));
      if (item && Number.isFinite(item.queuedAt) && Date.now() - item.queuedAt < maxAge && item.event?.sessionId && ['start','complete','visit'].includes(item.event.type)) pending.push(item);
      else localStorage.removeItem(key);
    }
    pending.sort((a, b) => a.queuedAt - b.queuedAt);
    while (pending.length > 20) remove(pending.shift());
  } catch { /* Private browsing may disable storage; in-memory recording still works. */ }
  const storageKey = item => prefix + item.event.sessionId + ':' + item.event.type;
  function persist(item) {
    try {
      localStorage.setItem(storageKey(item), JSON.stringify(item));
    } catch { /* Statistics must never interrupt the quiz. */ }
  }
  function remove(item) { try { localStorage.removeItem(prefix + item.event.sessionId + ':' + item.event.type); } catch {} }
  function scheduleRetry() {
    if (!retryTimer) retryTimer = setTimeout(() => { retryTimer = null; flush(); }, 30000);
  }
  async function flush() {
    if (!enabled || busy || !pending.length || navigator.onLine === false) return;
    busy = true;
    try {
      while (pending.length) {
        const item = pending[0];
        if (Date.now() - item.queuedAt >= maxAge) { pending.shift(); remove(item); continue; }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        let result;
        try {
          result = await fetch(endpoint, {
            method:'POST', mode:'cors', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true,
            headers:{'Content-Type':'application/json'}, body:JSON.stringify(item.event), signal:controller.signal,
          });
        } finally { clearTimeout(timer); }
        if (!result.ok && ![400,403,413].includes(result.status)) throw new Error('Retry later');
        // Remove the exact message: another tab can independently deliver it without double-counting.
        pending = pending.filter(entry => entry !== item);
        remove(item);
      }
    } catch { scheduleRetry(); } finally { busy = false; }
  }
  function enqueue(event) {
    if (!enabled) return;
    if (!pending.some(item => item.event.sessionId === event.sessionId && item.event.type === event.type)) {
      const item = {event, queuedAt:Date.now()};
      pending.push(item);
      while (pending.length > 20) remove(pending.shift());
      persist(item);
    }
    void flush();
  }
  window.QuizStatistics = {
    start(favoriteLegendId) {
      if (!enabled || !crypto.randomUUID) return null;
      const run = {sessionId:crypto.randomUUID(), favoriteLegendId, finished:false};
      enqueue({type:'start', sessionId:run.sessionId, favoriteLegendId});
      return run;
    },
    complete(run, score) {
      if (!run || run.finished) return;
      run.finished = true;
      enqueue({type:'complete', sessionId:run.sessionId, favoriteLegendId:run.favoriteLegendId, score});
    },
  };
  function recordVisit() {
    if (!enabled || !crypto.randomUUID) return;
    const key = 'apex-quiz-visitor-v1';
    const now = Date.now();
    let visitor;
    try { visitor = JSON.parse(localStorage.getItem(key)); } catch {}
    if (!visitor || typeof visitor.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(visitor.id) || !Number.isFinite(visitor.createdAt) || now - visitor.createdAt >= 30 * 24 * 60 * 60 * 1000) {
      visitor = {id:crypto.randomUUID(), createdAt:now};
      try { localStorage.setItem(key, JSON.stringify(visitor)); } catch {}
    }
    // One page load is one visit; retries keep the same ID. No URL or referrer is sent.
    enqueue({type:'visit', sessionId:crypto.randomUUID(), visitorId:visitor.id,
      pageType:/\/results-v\d+\//.test(location.pathname) ? 'result' : 'home'});
  }
  window.addEventListener('online', flush);
  window.addEventListener('pageshow', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void flush(); });
  recordVisit();
  void flush();
})();
