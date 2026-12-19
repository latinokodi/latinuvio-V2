/**
 * runtime.js — small shared runtime helpers for the latinuvio providers.
 *
 * QuickJS-safe: only Promise / setTimeout / fetch globals, no dependencies.
 *
 *   const rt = require('./runtime.js');
 *   rt.isTvMediaType(type)                 // 'movie' vs anything tv-ish
 *   await rt.fetchBatch(items, worker, {concurrency: 4, stopOnFirst: false})
 *   const cache = rt.ttlCache({successTtl: 300000, failureTtl: 30000, maxSize: 200});
 *   await cache.getOrLoad(key, loader)      // single-flight + TTL
 *   rt.dedupeStreams(streams)               // url-normalized dedupe (keeps best)
 *   rt.rankStreams(streams)                 // best quality first
 *   rt.isTruncatedBody(html)                // cheap truncation sniff
 *   await rt.withTimeout(promise, ms)       // resolves fallback on timeout
 */

const HAS_NATIVE_TIMERS = typeof setTimeout === 'function';

function isTvMediaType(mediaType) {
  const t = String(mediaType || '').toLowerCase();
  return t !== 'movie';
}

function sleep(ms) {
  const delay = Math.max(0, Number(ms) || 0);
  if (HAS_NATIVE_TIMERS) {
    return new Promise((resolve) => { setTimeout(resolve, delay); });
  }
  // QuickJS builds without timers: short microtask spin, capped.
  const capped = Math.min(delay, 1500);
  const end = Date.now() + capped;
  return new Promise((resolve) => {
    const spin = () => (Date.now() < end ? Promise.resolve().then(spin) : resolve());
    spin();
  });
}

/** Resolve `promise`, or `fallback` / throw after `ms`. Never leaks a timer. */
function withTimeout(promise, ms, fallback) {
  if (!HAS_NATIVE_TIMERS) {
    return Promise.resolve(promise).catch((e) => { if (arguments.length >= 3) return fallback; throw e; });
  }
  return new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      if (fallback !== undefined) resolve(fallback);
      else reject(new Error('timeout of ' + ms + 'ms exceeded'));
    }, ms);
    Promise.resolve(promise).then((value) => {
      if (done) return;
      done = true; clearTimeout(timer); resolve(value);
    }, (err) => {
      if (done) return;
      done = true; clearTimeout(timer);
      if (fallback !== undefined) resolve(fallback);
      else reject(err);
    });
  });
}

/**
 * Bounded-concurrency map. `worker(item, index)` may return a value or throw.
 * Result has one entry per input (null where the worker threw).
 *   opts: {concurrency=4, stopOnFirst=false, staggerMs=0}
 * With stopOnFirst the first truthy result ends the batch early; other
 * workers still in flight settle but their results are dropped from the map.
 */
async function fetchBatch(items, worker, opts) {
  const list = Array.isArray(items) ? items : [];
  const o = opts || {};
  const concurrency = Math.max(1, Math.min(Number(o.concurrency) || 4, list.length || 1));
  const stopOnFirst = !!o.stopOnFirst;
  const staggerMs = Math.max(0, Number(o.staggerMs) || 0);
  const results = new Array(list.length).fill(null);
  let next = 0;
  let stopped = false;
  let found = null;

  async function run() {
    while (!stopped) {
      const i = next++;
      if (i >= list.length) return;
      if (staggerMs && i > 0) await sleep(staggerMs);
      try {
        const value = await worker(list[i], i);
        results[i] = value === undefined ? null : value;
        if (stopOnFirst && value) { stopped = true; found = value; return; }
      } catch (e) {
        results[i] = null;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, run));
  if (stopOnFirst && found) return found;
  return results;
}

/**
 * TTL cache with a size cap and single-flight getOrLoad.
 *   successTtl: how long a successful value lives (ms)
 *   failureTtl: how long a null/falsey failed lookup is remembered (ms)
 */
function ttlCache(opts) {
  const o = opts || {};
  const successTtl = Number(o.successTtl) || 300000;
  const failureTtl = Number(o.failureTtl) || 30000;
  const maxSize = Number(o.maxSize) || 200;
  const store = new Map();
  const inflight = new Map();

  function get(key) {
    const e = store.get(key);
    if (!e) return undefined;
    if (Date.now() > e.exp) { store.delete(key); return undefined; }
    return e.value;
  }
  function set(key, value) {
    const ok = value !== null && value !== undefined && value !== false;
    if (store.size >= maxSize && !store.has(key)) {
      const first = store.keys().next().value;
      if (first !== undefined) store.delete(first);
    }
    store.set(key, { value: value, exp: Date.now() + (ok ? successTtl : failureTtl) });
    return value;
  }
  async function getOrLoad(key, loader) {
    const hit = get(key);
    if (hit !== undefined) return hit;
    if (inflight.has(key)) return inflight.get(key);
    const p = Promise.resolve().then(loader).then((value) => { inflight.delete(key); set(key, value); return value; },
      (err) => { inflight.delete(key); throw err; });
    inflight.set(key, p);
    return p;
  }
  return { get: get, set: set, getOrLoad: getOrLoad, has: (k) => get(k) !== undefined, clear: () => { store.clear(); inflight.clear(); } };
}

/** Normalize a stream URL for dedupe: lowercase host, drop hash, drop utm_*. */
function normalizeStreamUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  u = u.replace(/#.*$/, '');
  u = u.replace(/([?&])utm_[^=&]+=[^&]*&?/gi, '$1').replace(/[?&]+$/, '');
  // Do NOT alter the path: tokens there are case-sensitive.
  const m = /^(https?:\/\/[^/]+)(.*)$/i.exec(u);
  if (m) return m[1].toLowerCase() + m[2];
  return u;
}

function qualityRank(stream) {
  const q = String((stream && (stream.quality || stream.qualityLabel)) || '').toLowerCase();
  if (q.indexOf('2160') >= 0 || q.indexOf('4k') >= 0) return 4;
  if (q.indexOf('1080') >= 0) return 3;
  if (q.indexOf('720') >= 0) return 2;
  if (q.indexOf('480') >= 0 || q.indexOf('360') >= 0) return 1;
  return 0;
}

/** Best quality first (stable for equal ranks). */
function rankStreams(streams) {
  return (streams || []).map((s, i) => ({ s: s, i: i }))
    .sort((a, b) => (qualityRank(b.s) - qualityRank(a.s)) || (a.i - b.i))
    .map((x) => x.s);
}

/**
 * URL-normalized dedupe: keep the first stream of each URL, but if a later
 * copy reports a better quality keep that one (same URL, better label).
 * Marks duplicates with `alternatives` count when the same URL repeats.
 */
function dedupeStreams(streams) {
  const seen = new Map();
  const out = [];
  for (const s of (streams || [])) {
    if (!s || !s.url) continue;
    const key = normalizeStreamUrl(s.url);
    if (!key) continue;
    if (seen.has(key)) {
      const idx = seen.get(key);
      out[idx].alternatives = (out[idx].alternatives || 0) + 1;
      if (qualityRank(s) > qualityRank(out[idx])) {
        out[idx] = { ...s, alternatives: out[idx].alternatives };
      }
      continue;
    }
    seen.set(key, out.length);
    out.push(s);
  }
  return out;
}

/**
 * Cheap truncation sniff: an HTML body that opens <html> / <body> but never
 * closes it is usually a cut response. Plain text / JSON are left alone.
 */
function isTruncatedBody(text) {
  const s = String(text || '');
  if (!s) return true;
  if (s.length < 512) return false;
  const opened = /<(html|body)[\s>]/i.test(s);
  const closed = /<\/(html|body)>/i.test(s);
  return opened && !closed;
}

module.exports = {
  HAS_NATIVE_TIMERS, isTvMediaType, sleep, withTimeout, fetchBatch, ttlCache,
  normalizeStreamUrl, qualityRank, rankStreams, dedupeStreams, isTruncatedBody,
};
