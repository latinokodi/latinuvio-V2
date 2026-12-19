// --- local helper modules inlined (Nuvio QuickJS only resolves cheerio / crypto-js) ---
var __localModule = (function () {
  var __defs = {};
  function __localModule(name) { return __defs[name]; }
  function __define(name, factory) {
    var mod = { exports: {} };
    factory(mod, mod.exports);
    __defs[name] = mod.exports;
  }
  __define("cdn_resolvers.js", function (module, exports) {
/**
 * Embed resolvers for uqload, goodstream, vimeos, voe, streamwish, vidhide, dood, ok.ru.
 *
 * NUVIO-SAFE — uses only the global `fetch` (QuickJS), never require('https')/Buffer/axios/process.
 * Self-contained (no local file requires). Resolves embed -> direct m3u8/mp4 and validates the
 * result (probe cache + fake/sample URL pruning) so providers surface only playable links.
 */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const HEADERS = {
  'User-Agent': UA,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
};

/** QuickJS-safe AbortSignal.timeout → AbortController → undefined. */
function timeoutSignal(ms) {
  try {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  } catch (e) {}
  try {
    if (typeof AbortController === 'function' && typeof setTimeout === 'function') {
      const c = new AbortController();
      const t = setTimeout(() => { try { c.abort(); } catch (e) {} }, ms);
      return c.signal;
    }
  } catch (e) {}
  return undefined;
}

// ── Anubis proof-of-work gate ───────────────────────────────────────────────
// Some sites sit behind the Anubis anti-bot proxy: the first request answers
// an HTML challenge page carrying `<script id="anubis_challenge">` JSON.
// Solve the small SHA-256 proof of work, POST the answer to the pass-challenge
// endpoint, keep the cookie it sets and retry the page once.

function sha256Hex(input) {
  const s = String(input);
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const c2 = s.charCodeAt(++i);
      const cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
      bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    } else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  const len = bytes.length;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const bits = len * 8;
  const hi = Math.floor(bits / 0x100000000), lo = bits >>> 0;
  bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
    (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a,
    h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Array(64);
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => ((v >>> 0).toString(16) + '00000000').slice(0, 8)).join('');
}

function anubisChallenge(html) {
  const m = /<script[^>]*id=["']anubis_challenge["'][^>]*>([\s\S]*?)<\/script>/i.exec(String(html || ''));
  if (!m) return null;
  try {
    const j = JSON.parse(m[1]);
    const c = j && j.challenge, r = j && j.rules;
    if (!c || typeof c.randomData !== 'string' || typeof c.id !== 'string' || !r) return null;
    const difficulty = Number(r.difficulty);
    if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 6) return null;
    return { data: c.randomData, id: c.id, difficulty: difficulty };
  } catch (e) { return null; }
}

function solveAnubis(ch) {
  const zeros = new Array(ch.difficulty + 1).join('0');
  for (let nonce = 0; nonce < 2000000; nonce++) {
    const hash = sha256Hex(ch.data + nonce);
    if (hash.indexOf(zeros) === 0) return { hash: hash, nonce: nonce };
  }
  return null;
}

/** Solve the challenge and retry the page with the cookie it hands out. */
async function passAnubis(url, html, referer, baseHeaders) {
  try {
    const ch = anubisChallenge(html);
    if (!ch) return null;
    const sol = solveAnubis(ch);
    if (!sol) return null;
    const origin = (url.match(/^https?:\/\/[^/]+/) || [''])[0];
    const started = Date.now();
    const pass = origin + '/.within.website/x/cmd/anubis/api/pass-challenge?id=' + encodeURIComponent(ch.id)
      + '&response=' + sol.hash + '&nonce=' + sol.nonce + '&redir=' + encodeURIComponent(url)
      + '&elapsedTime=' + Math.max(1000, Date.now() - started);
    const pr = await fetch(pass, { headers: baseHeaders, redirect: 'manual', signal: timeoutSignal(12000) });
    let cookies = [];
    try { if (typeof pr.headers.getSetCookie === 'function') cookies = pr.headers.getSetCookie() || []; } catch (e) {}
    if (!cookies.length) { try { const sc = pr.headers.get('set-cookie'); if (sc) cookies = [sc]; } catch (e) {} }
    try { await pr.text(); } catch (e) {}
    const cookieHeader = cookies.map((c) => String(c).split(';')[0]).filter(Boolean).join('; ');
    if (!cookieHeader) return null;
    const h2 = Object.assign({}, baseHeaders, { Cookie: cookieHeader });
    const r2 = await fetch(url, { headers: h2, redirect: 'follow', signal: timeoutSignal(12000) });
    if (!r2.ok) return null;
    return await r2.text();
  } catch (e) { return null; }
}

/** Fetch a page, return its text or null on failure. Global fetch + optional referer. */
async function fetchPage(url, referer = '') {
  const baseHeaders = referer ? { ...HEADERS, 'Referer': referer } : HEADERS;
  try {
    const r = await fetch(url, { headers: baseHeaders, redirect: 'follow', signal: timeoutSignal(12000) });
    if (!r.ok) return null;
    let text = await r.text();
    if (text && text.indexOf('anubis_challenge') !== -1) {
      const passed = await passAnubis(url, text, referer, baseHeaders);
      if (passed) text = passed;
    }
    return text;
  } catch (e) { return null; }
}

/** Dean Edwards packer unpacker, base-62 aware (radix >36). Pure string, no eval. */
function unpackEval(script) {
  const m = script.match(/\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
  if (!m) return null;
  const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const radix = parseInt(m[2], 10);
  const symtab = m[4].split('|');
  const unbase = (s) => { let v = 0; for (const c of s) { const i = chars.indexOf(c); if (i === -1) return NaN; v = v * radix + i; } return v; };
  return m[1].replace(/\b([0-9a-zA-Z]+)\b/g, (w) => {
    const idx = unbase(w);
    return (!isNaN(idx) && idx < symtab.length && symtab[idx] && symtab[idx] !== '') ? symtab[idx] : w;
  });
}

function extractM3u8(text) {
  const m = text.match(/https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*/i);
  return m ? m[0].replace(/\\u0026/g, '&').replace(/\\\//g, '/') : null;
}

/**
 * Embed hosts verified dead (whole player path 404s even in a real browser).
 * Skipping them keeps a provider from burning its timeout budget on sources
 * that cannot resolve. Re-check before assuming this is permanent.
 */
const DEAD_EMBED_HOSTS = /(?:zembed\.to)/i;
function isDeadEmbedHost(url) {
  return DEAD_EMBED_HOSTS.test(String(url || ''));
}

function isPlayableMediaUrl(u) {
  const s = (u || '').toLowerCase();
  return /\.m3u8(\?|$)/.test(s) || /\.mp4(\?|$)/.test(s) || /\.mpd(\?|$)/.test(s) || /\.mkv(\?|$)/.test(s) || /\/hls2?\//.test(s) || /\/master\.m3u8/.test(s);
}

/** Reject known sample/test/fake/analytics URLs so a bogus "good-looking" link never surfaces. */
function isKnownFakeDirectUrl(u) {
  const s = (u || '').toLowerCase();
  return s.includes('test-videos.co.uk') || s.includes('big_buck_bunny') || s.includes('bigbuckbunny') ||
    s.includes('sample-videos.com') || s.includes('example.com') || s.includes('localhost') ||
    s.includes('.cryptojobss') || s.includes('google-analytics') || s.includes('doubleclick') ||
    s.includes('/troll/master.m3u8');
}

// ── validation cache (url -> {verified, quality, isReal}) ──────────────────
const VALIDATION_CACHE = new Map();
const V_CACHE_MAX = 200, V_CACHE_TTL = 30 * 60 * 1000;
function vGet(k) { const e = VALIDATION_CACHE.get(k); if (!e) return undefined; if (Date.now() > e.exp) { VALIDATION_CACHE.delete(k); return undefined; } return e.value; }
function vSet(k, v) { if (VALIDATION_CACHE.size >= V_CACHE_MAX) VALIDATION_CACHE.delete(VALIDATION_CACHE.keys().next().value); VALIDATION_CACHE.set(k, { value: v, exp: Date.now() + V_CACHE_TTL }); }

/** Infer quality from a master playlist (RESOLUTION, letterbox-aware) or URL. */
function detectHlsQuality(content, url) {
  let best = 0;
  const re = /RESOLUTION=(\d+)x(\d+)/gi; let m;
  while ((m = re.exec(content))) { const w = +m[1], h = +m[2]; const eq = Math.max(h, Math.round(w * 9 / 16)); if (eq > best) best = eq; }
  if (best >= 2160) return '4K';
  if (best >= 1080) return '1080p';
  if (best >= 720) return '720p';
  const um = (url || '').match(/[_-](\d{3,4})p/i);
  return um ? um[1] + 'p' : (best ? best + 'p' : '1080p');
}

/**
 * Validate a resolved stream: Range-probe the URL (cheap), sniff HLS quality,
 * mark expired/403 as not verified. Cached per url. Never throws.
 */
async function validateStream(stream) {
  const u = stream && stream.url;
  if (!u) return stream;
  if (isKnownFakeDirectUrl(u)) return { ...stream, verified: false, isReal: false };
  const cached = vGet(u);
  if (cached) return { ...stream, ...cached };
  let verified = false, quality = '1080p', isReal = false;
  try {
    const r = await fetch(u, { headers: { 'User-Agent': UA, 'Range': 'bytes=0-0', ...(stream.headers || {}) }, redirect: 'follow', signal: timeoutSignal(6000) });
    if (r.ok || r.status === 206) {
      verified = true; isReal = true;
      if (/\.m3u8(\?|$)/.test(u)) { const t = await r.text().catch(() => ''); const q = detectHlsQuality(t, u); if (q) quality = q; }
    }
  } catch (e) {}
  const verdict = { verified, quality, isReal };
  vSet(u, verdict);
  return { ...stream, ...verdict };
}

// ── per-host resolvers (embedUrl -> stream | null) ─────────────────────────

async function resolveUqload(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  let sm = html.match(/sources\s*:\s*\[([^\]]+)\]/);
  if (!sm) {
    const pm = html.match(/eval\s*\(\s*function\s*\(p,a,c,k,e,[dr]\)[\s\S]*?\.split\('\|'\)[^)]*\)\)/);
    if (pm) { const up = unpackEval(pm[0]); if (up) sm = up.match(/sources\s*:\s*\[([^\]]+)\]/); }
  }
  if (!sm) return null;
  const url = extractM3u8(sm[1]) || sm[1].match(/https?:\/\/[^\s"'<>]+/)?.[0];
  if (!url || !url.startsWith('http')) return null;
  return { url, server: 'Uqload', quality: '1080p', headers: { 'Referer': 'https://uqload.com/', 'User-Agent': UA } };
}

async function resolveGoodstream(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  const fm = html.match(/file\s*:\s*"(https?:\/\/[^"]+\.m3u8[^"]*)"/i);
  if (fm) return { url: fm[1], server: 'GoodStream', quality: '1080p', headers: { 'Referer': 'https://goodstream.one/', 'Origin': 'https://goodstream.one', 'User-Agent': UA } };
  const m3 = extractM3u8(html);
  return m3 ? { url: m3, server: 'GoodStream', quality: '1080p', headers: { 'Referer': 'https://goodstream.one/', 'User-Agent': UA } } : null;
}

// ── Vimeos (2026-12) ────────────────────────────────────────────────────────
// The embed is gated: GET returns a "pg_challenge" form (op/file_code/pg_*)
// that the browser POSTs back; the resulting player page carries a playback
// grant. The master playlist and every variant/segment 403s unless the grant
// credential is sent as `X-XVS-Playback`. Two grant shapes exist:
//   window.xvsPlayback = XVSPlaybackGuard.create({ url, credential })
//   CONFIG.pgRuntimeGrant = { credential, url }        (the ?cf= pages)
// A Referer of vimeos.net on the gate GET makes the POST answer an empty
// 900-byte page, so the gate is fetched WITHOUT one.
function readJsonObjectAt(text, start) {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }
  return null;
}

function vimeosFindGrant(html) {
  if (!html) return null;
  const tryObj = (raw) => {
    if (!raw) return null;
    try {
      const g = JSON.parse(raw);
      if (g && g.credential && g.url) return { credential: String(g.credential), url: String(g.url).replace(/\\\//g, '/') };
    } catch (e) {}
    return null;
  };
  let gi = html.indexOf('XVSPlaybackGuard.create(');
  if (gi !== -1) {
    const bs = html.indexOf('{', gi);
    if (bs !== -1) { const got = tryObj(readJsonObjectAt(html, bs)); if (got) return got; }
  }
  const pi = html.indexOf('pgRuntimeGrant');
  if (pi !== -1) {
    const bs = html.indexOf('{', pi);
    if (bs !== -1) { const got = tryObj(readJsonObjectAt(html, bs)); if (got) return got; }
  }
  const cm = html.match(/"credential"\s*:\s*"([0-9a-f]{64})"/i);
  if (cm) { const um = html.match(/"url"\s*:\s*"([^"]+\.m3u8[^"]*)"/i); if (um) return { credential: cm[1], url: um[1].replace(/\\\//g, '/') }; }
  return null;
}

async function vimeosGateFetch(embedUrl, referer) {
  const doGet = async (ref) => {
    try {
      const h = ref ? Object.assign({}, HEADERS, { 'Referer': ref }) : HEADERS;
      const r = await fetch(embedUrl, { headers: h, redirect: 'follow', signal: timeoutSignal(12000) });
      return r.ok ? await r.text() : null;
    } catch (e) { return null; }
  };
  let html = await doGet(referer && !/vimeos\./i.test(referer) ? referer : '');
  if (!html) return null;
  for (let round = 0; round < 3; round++) {
    if (html.indexOf('pg_challenge') === -1 && html.indexOf('pg_credential') === -1) break;
    const inputs = {}; const inRe = /<input[^>]*type=["']hidden["'][^>]*>/gi; let im;
    while ((im = inRe.exec(html))) {
      const n = (im[0].match(/name=["']([^"']+)["']/i) || [])[1];
      const v = (im[0].match(/value=["']([^"']*)["']/i) || [])[1] || '';
      if (n) inputs[n] = v;
    }
    if (!inputs.pg_challenge && !inputs.pg_credential) break;
    const action = (html.match(/<form[^>]*action=["']([^"']+)["']/i) || [])[1] || embedUrl;
    let postUrl = action;
    if (!/^https?:/i.test(action)) {
      const origin = (embedUrl.match(/^(https?:\/\/[^/]+)/i) || [])[1] || 'https://vimeos.net';
      postUrl = origin + (action.charAt(0) === '/' ? action : '/' + action);
    }
    const body = Object.keys(inputs).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(inputs[k])).join('&');
    try {
      const r = await fetch(postUrl, {
        method: 'POST',
        headers: Object.assign({}, HEADERS, {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Origin': 'https://vimeos.net',
          'Referer': embedUrl,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        }),
        body: body, redirect: 'follow', signal: timeoutSignal(15000),
      });
      if (!r.ok) break;
      const next = await r.text();
      if (!next || next === html) break;
      html = next;
    } catch (e) { break; }
  }
  return html;
}

async function resolveVimeos(embedUrl, referer) {
  try {
    let html = await vimeosGateFetch(embedUrl, referer);
    if (!html) return null;

    const grant = vimeosFindGrant(html);
    let url = grant && grant.url ? grant.url : null;
    let credential = grant && grant.credential ? grant.credential : null;

    // Older cf-token payload: window.VIDAPI_CF_STREAM_RESPONSE.data.stream_urls[]
    // (its playback credential now comes from the pgRuntimeGrant parsed above).
    if (!url) {
      const vi = html.indexOf('VIDAPI_CF_STREAM_RESPONSE');
      if (vi !== -1) {
        const bs = html.indexOf('{', vi);
        const raw = bs !== -1 ? readJsonObjectAt(html, bs) : null;
        if (raw) {
          try { const o = JSON.parse(raw); const list = (o && o.data && o.data.stream_urls) || []; if (list.length && /^https?:/i.test(list[0])) { url = list[0]; if (!credential) credential = null; } } catch (e) {}
        }
      }
    }

    if (!url) {
      const pm = html.match(/eval\s*\(\s*function\s*\(p,a,c,k,e,[dr]\)[\s\S]*?\.split\('\|'\)[^)]*\)\)/);
      if (pm) { const up = unpackEval(pm[0]); if (up) url = extractM3u8(up); }
    }
    if (!url) url = extractM3u8(html);
    if (!url) return null;

    const headers = { 'User-Agent': UA, 'Referer': 'https://vimeos.net/' };
    if (credential) headers['X-XVS-Playback'] = credential;

    // Quality from the master playlist. No Range header here: with one,
    // vimeos strips the access tokens from the segment URLs.
    let quality = '1080p';
    try {
      const mr = await fetch(url, { headers: headers, redirect: 'follow', signal: timeoutSignal(8000) });
      if (mr.ok) {
        const mt = await mr.text();
        if (mt.indexOf('#EXTM3U') !== -1) {
          let best = 0, mm; const re = /RESOLUTION=\d+x(\d+)/gi;
          while ((mm = re.exec(mt))) { const h = parseInt(mm[1], 10); if (h > best) best = h; }
          if (best >= 2160) quality = '4K';
          else if (best >= 1080) quality = '1080p';
          else if (best >= 720) quality = '720p';
          else if (best >= 480) quality = '480p';
          else if (best >= 360) quality = '360p';
          else if (best) quality = best + 'p';
        }
      }
    } catch (e) {}

    return { url: url, server: 'Vimeos', quality: quality, headers: headers };
  } catch (e) { return null; }
}

async function resolveAudinifer(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  const pm = html.match(/eval\s*\(\s*function\s*\(p,a,c,k,e,[dr]\)[\s\S]*?\.split\('\|'\)[^)]*\)\)/);
  if (pm) {
    const up = unpackEval(pm[0]);
    if (up) {
      const m3u8 = extractM3u8(up);
      if (m3u8) return { url: m3u8, server: 'Audinifer', quality: '1080p', headers: { Referer: embedUrl, 'User-Agent': UA } };
      const f = up.match(/(?:file|src)\s*[:=]\s*["']([^"']+)["']/i);
      if (f && f[1] && f[1].startsWith('http')) return { url: f[1], server: 'Audinifer', quality: '1080p', headers: { Referer: embedUrl, 'User-Agent': UA } };
    }
  }
  const m3 = extractM3u8(html);
  return m3 ? { url: m3, server: 'Audinifer', quality: '1080p', headers: { Referer: embedUrl, 'User-Agent': UA } } : null;
}

/** VOE / voe-unblocker: ROT13 -> strip noise -> base64 -> -3 shift -> reverse -> base64 -> JSON.source */
async function resolveVoe(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  if (html.includes('window.location.href') && html.length < 2000) {
    const rm = html.match(/window\.location\.href\s*=\s*["']([^"']+)["']/i);
    if (rm) return resolveVoe(rm[1]);
  }
  const m = html.match(/<script type="application\/json">([\s\S]*?)<\/script>/);
  let enc = null;
  if (m) { try { enc = JSON.parse(m[1].trim()); enc = Array.isArray(enc) ? enc[0] : enc; } catch (e) { enc = null; } }
  if (typeof enc === 'string') {
    try {
      let d = enc.replace(/[a-zA-Z]/g, (c) => { const code = c.charCodeAt(0), lim = c <= 'Z' ? 90 : 122, s = code + 13; return String.fromCharCode(lim >= s ? s : s - 26); });
      ['@$', '^^', '~@', '%?', '*~', '!!', '#&'].forEach((n) => { d = d.split(n).join(''); });
      const s1 = atob(d);
      let sh = '';
      for (let i = 0; i < s1.length; i++) sh += String.fromCharCode(s1.charCodeAt(i) - 3);
      const data = JSON.parse(atob(sh.split('').reverse().join('')));
      const u = data && (data.source || data.direct_access_url);
      if (u) return { url: u, server: 'VOE', quality: '1080p', headers: { 'User-Agent': UA, Referer: embedUrl } };
    } catch (e) {}
  }
  const raw = html.match(/["'](https?:\/\/[^"']+?\.m3u8[^"']*?)["']/i);
  return raw ? { url: raw[1], server: 'VOE', quality: '1080p', headers: { 'User-Agent': UA, Referer: embedUrl } } : null;
}

/** StreamWish/hlswish/wishfast/awish/filelions: 32-hex MD5 beacon `/dl?op=view&...&hls4=1`. */
async function resolveStreamWish(embedUrl) {
  const rawId = ((embedUrl.match(/\/e\/([^/]+)/i) || [])[1] || embedUrl.split('/').pop() || '').replace(/\.html$/, '');
  const host = (embedUrl.match(/^(https?:\/\/[^/]+)/) || [])[1] || 'https://hlswish.com';
  const mirrors = [host, 'https://streamwish.to', 'https://awish.pro', 'https://wishfast.top', 'https://hanerix.com'];
  for (const base of mirrors) {
    try {
      const mirror = `${base}/e/${rawId}`;
      const html = await fetchPage(mirror, mirror);
      if (!html) continue;
      let m3u8 = null;
      const hash = html.match(/[0-9a-f]{32}/i);
      if (hash) {
        const dl = `${new URL(mirror).origin}/dl?op=view&file_code=${rawId}&hash=${hash[0]}&embed=1&referer=&adb=1&hls4=1`;
        try { const t = await fetchPage(dl, mirror); if (t) { const mm = t.match(/https?:\/\/[^"']+\.m3u8[^"']*/); if (mm) m3u8 = mm[0]; } } catch (e) {}
      }
      if (!m3u8) {
        const pm = html.match(/eval\s*\(\s*function\s*\(p,a,c,k,e,[a-z]\)[\s\S]*?\.split\('\|'\)[^)]*\)\)/);
        if (pm) { const up = unpackEval(pm[0]); if (up) m3u8 = extractM3u8(up); }
      }
      if (!m3u8) { const fm = html.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i); if (fm) m3u8 = fm[1]; }
      if (!m3u8) m3u8 = extractM3u8(html);
      if (m3u8) return { url: m3u8, server: 'StreamWish', quality: '1080p', headers: { 'User-Agent': UA, Referer: mirror, 'Origin': new URL(mirror).origin } };
    } catch (e) {}
  }
  return null;
}

/** VidHide/dintezuvio/minochinos: packer -> hls4/hls2. */
async function resolveVidHide(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  const block = html.match(/eval\s*\(\s*function\s*\(p,a,c,k,e,[rd]\)[\s\S]*?\.split\('\|'\)[^)]*\)\s*\)/);
  if (block) {
    const up = unpackEval(block[0]);
    if (up) {
      const hls = (up.match(/"hls4"\s*:\s*"([^"]+)"/) || up.match(/"hls2"\s*:\s*"([^"]+)"/))[1];
      if (hls) { const origin = new URL(embedUrl).origin; return { url: hls.startsWith('http') ? hls : origin + hls, server: 'VidHide', quality: '1080p', headers: { 'User-Agent': UA, Referer: origin + '/' } }; }
    }
  }
  const m3 = extractM3u8(html);
  return m3 ? { url: m3, server: 'VidHide', quality: '1080p', headers: { 'User-Agent': UA, Referer: embedUrl } } : null;
}

/** Dood/ds2play: MD5 pass_md5 challenge. */
async function resolveDood(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  const host = (embedUrl.match(/^(https?:\/\/[^/]+)/) || [])[1] || 'https://dood.to';
  const m = html.match(/\$\.get\(\s*["']\/pass_md5\/([^"']+)["']/);
  if (!m) { const m3 = extractM3u8(html); return m3 ? { url: m3, server: 'Dood', quality: '1080p', headers: { 'User-Agent': UA, Referer: embedUrl } } : null; }
  try {
    const token = (await fetchPage(`${host}/pass_md5/${m[1]}`, embedUrl) || '').trim();
    if (token) return { url: `${token}${Math.random().toString(36).substring(2, 12)}?token=${m[1]}&expiry=${Date.now()}`, server: 'Dood', quality: '1080p', headers: { 'User-Agent': UA, Referer: `${host}/` } };
  } catch (e) {}
  return null;
}

/** OK.ru / odnoklassniki: videoPlayerMetadata POST. */
async function resolveOkru(embedUrl) {
  const idm = String(embedUrl || '').match(/(?:videoembed|video|live)\/(\d+)/i);
  const mid = idm ? idm[1] : ((String(embedUrl).match(/[?&](?:mid|id)=(\d+)/i) || [])[1] || '');
  if (!mid) return null;
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  try {
    const html = await fetch('https://ok.ru/videoembed/' + mid, {
      headers: {
        'User-Agent': ua,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
        'Referer': 'https://ok.ru/',
      },
      signal: timeoutSignal(12000),
    }).then(function (r) { return r.text(); }).catch(function () { return ''; });
    if (!html) return null;
    if (/data-movie-id="null"/i.test(html)) return null;
    const clean = function (s) {
      return String(s).replace(/\\u0026/gi, '&').replace(/\\\//g, '/').replace(/&amp;/g, '&').replace(/^\/\//, 'https://');
    };
    let hls = null;
    const opts = html.match(/data-options="([\s\S]*?)"/i);
    if (opts) {
      const decoded = opts[1]
        .replace(/&quot;/g, '"').replace(/&#0?38;/g, '&').replace(/&amp;/g, '&')
        .replace(/\\"/g, '"').replace(/\\\//g, '/').replace(/\\u0026/gi, '&').replace(/\\\\/g, '\\');
      try {
        const data = JSON.parse(decoded);
        const raw = data && data.flashvars && data.flashvars.metadata;
        const meta = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
        hls = meta.hlsManifestUrl || meta.hlsMasterPlaylistUrl || null;
        const videos = Array.isArray(meta.videos) ? meta.videos : [];
        if (!hls && videos.length) {
          const order = ['full', 'hd', 'sd', 'low', 'lowest'];
          videos.sort(function (a, b) {
            const ai = order.indexOf(String((a && a.name) || '').toLowerCase());
            const bi = order.indexOf(String((b && b.name) || '').toLowerCase());
            return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
          });
          const v = videos.find(function (x) { return x && x.url; });
          if (v) {
            const name = String(v.name || '').toLowerCase();
            return {
              url: clean(v.url), server: 'OK.ru',
              quality: name.indexOf('full') >= 0 ? '1080p' : name.indexOf('hd') >= 0 ? '720p' : name.indexOf('sd') >= 0 ? '480p' : '360p',
              headers: { 'User-Agent': ua, 'Referer': 'https://ok.ru/', 'Origin': 'https://ok.ru' },
            };
          }
        }
      } catch (e) {}
    }
    if (!hls) {
      const hm = html.match(/"hlsManifestUrl"\s*:\s*"([^"]+)"/);
      if (hm) hls = hm[1];
    }
    if (!hls) return null;
    let url = clean(hls);
    if (url.indexOf('//') === 0) url = 'https:' + url;
    return { url: url, server: 'OK.ru', quality: '1080p', headers: { 'User-Agent': ua, 'Referer': 'https://ok.ru/', 'Origin': 'https://ok.ru' } };
  } catch (e) { return null; }
}

/** Bysezoxexe resolver: SPA with an embedded token; probe API endpoints for the stream. */
async function resolveBysezoxexe(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  const token = ((html.match(/["']token["']\s*:\s*["']([^"']+)["']/) || [])[1])
    || ((html.match(/["'](?:fileId|videoId|file_code|hash)["']\s*:\s*["']([^"']+)["']/) || [])[1])
    || ((embedUrl.match(/\/([a-z0-9]{8,})$/i) || [])[1]);
  if (!token) return null;
  const origin = 'https://bysezoxexe.com';
  const can = [`${origin}/api/video/${token}`, `${origin}/api/play/${token}`, `${origin}/api/stream/${token}`, `${origin}/api/get/${token}`];
  for (const u of can) {
    const t = await fetchPage(u, origin + '/');
    if (!t) continue;
    const m3 = extractM3u8(t);
    if (m3) return { url: m3, server: 'Bysezoxexe', quality: '1080p', headers: { Referer: origin + '/', 'User-Agent': UA } };
    try {
      const j = JSON.parse(t);
      const f = j.url || j.file || j.stream_url || j.streaming_url || (j.data && (j.data.url || j.data.file || j.data.streaming_url));
      if (f && f.startsWith('http')) return { url: f, server: 'Bysezoxexe', quality: '1080p', headers: { Referer: origin + '/', 'User-Agent': UA } };
    } catch (e) {}
  }
  return null;
}

/** Vidara resolver: jwplayer loads streaming_url from /api/stream?filecode=<id>. */
async function resolveVidara(embedUrl) {
  const html = await fetchPage(embedUrl);
  if (!html) return null;
  const id = ((embedUrl.match(/\/e\/([^/]+)/i) || [])[1]) || ((embedUrl.match(/\/player\/([^/]+)/i) || [])[1]);
  if (!id) return null;
  const api = `https://vidara.so/api/stream?filecode=${encodeURIComponent(id)}`;
  try {
    const r = await fetch(api, { headers: { 'User-Agent': UA, 'Referer': embedUrl, 'Accept': 'application/json' }, signal: timeoutSignal(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    const f = j.streaming_url || j.file || j.url || j.source || (j.data && (j.data.streaming_url || j.data.url || j.data.file));
    if (f && f.startsWith('http')) return { url: f, server: 'Vidara', quality: '1080p', headers: { Referer: embedUrl, 'User-Agent': UA } };
  } catch (e) {}
  return null;
}

/**
 * Embed-shortener JWT unwrap.
 *
 * Several catalog APIs (doramasflix `getEpisodeLinks`, peliculasflix
 * `getMovieLinks`) hand out links of the form
 *   https://embedshortener.co/e/<JWT>   or   https://fkplayer.xyz/e/<JWT>
 * whose payload carries the real embed either as `embed` or as `link`
 * (base64). Unwrapping it turns an opaque host into voe.sx / flaswish /
 * streamwish / primeload, which the resolvers below already understand.
 */
function base64Decode(str) {
  try {
    if (typeof atob === 'function') return atob(String(str).replace(/-/g, '+').replace(/_/g, '/'));
  } catch (e) {}
  try {
    if (typeof Buffer !== 'undefined') return Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch (e) {}
  return '';
}

function decodeEmbedShortener(url) {
  const u = String(url || '');
  if (!/embedshortener\.|fkplayer\.|shortener|fkplayer/i.test(u)) return null;
  const tok = u.split('/e/').pop().split(/[?#]/)[0];
  const parts = tok.split('.');
  if (parts.length < 2) return null;
  let payload = null;
  try { payload = JSON.parse(base64Decode(parts[1])); } catch (e) { return null; }
  if (!payload) return null;
  if (payload.embed && /^https?:/i.test(payload.embed)) return payload.embed;
  if (payload.link) {
    const decoded = base64Decode(payload.link);
    if (/^https?:/i.test(decoded)) return decoded;
  }
  return null;
}

/** primeload.co: /embed/<id> exposes random StreamWish-family mirror hosts. */
async function resolvePrimeload(embedUrl) {
  const html = await fetchPage(embedUrl, 'https://embedshortener.co/');
  if (!html) return null;
  const mirrors = [...new Set([...html.matchAll(/["'](\/\/[a-z0-9.-]+\.[a-z]{2,}\/[A-Za-z0-9_-]{6,}\/\d+)["']/gi)].map(m => 'https:' + m[1]))];
  for (const mirror of mirrors.slice(0, 4)) {
    try {
      const page = await fetchPage(mirror, embedUrl);
      if (!page) continue;
      const direct = extractM3u8(page);
      if (direct) return { url: direct, server: 'Primeload', quality: '1080p', headers: { 'User-Agent': UA, Referer: mirror } };
      // some builds hide the playlist in a base64 blob
      for (const m of page.matchAll(/atob\(\s*["']([A-Za-z0-9+/=]{40,})["']\s*\)/g)) {
        const dec = base64Decode(m[1]);
        const u2 = extractM3u8(dec);
        if (u2) return { url: u2, server: 'Primeload', quality: '1080p', headers: { 'User-Agent': UA, Referer: mirror } };
      }
    } catch (e) {}
  }
  return null;
}

/**
 * Generic wrapper-player resolver: some sites embed their own player page
 * (e.g. paulinito.com/player/<id>/ from pelis182's universal-vast-player) which
 * simply prints the final m3u8/mp4 in its source. Fetch and extract it.
 */
async function resolveGenericPage(embedUrl) {
  const html = await fetchPage(embedUrl, embedUrl);
  if (!html) return null;
  let m3u8 = extractM3u8(html);
  if (!m3u8) {
    const m = html.match(/(?:file|source|src)\s*[:=]\s*["']([^"']+\.(?:m3u8|mp4)[^"']*)["']/i);
    if (m) m3u8 = m[1];
  }
  if (!m3u8) {
    const rel = html.match(/["'](\/\/[^"'\s]+\.m3u8[^"'\s]*)["']/i);
    if (rel) m3u8 = 'https:' + rel[1];
  }
  if (!m3u8) return null;
  if (m3u8.startsWith('//')) m3u8 = 'https:' + m3u8;
  if (!/^https?:/i.test(m3u8)) {
    try { m3u8 = new URL(m3u8, embedUrl).href; } catch (e) { return null; }
  }
  let host = '';
  try { host = new URL(embedUrl).origin + '/'; } catch (e) {}
  return { url: m3u8, server: 'Wrapper', quality: '1080p', headers: { 'User-Agent': UA, Referer: host || embedUrl } };
}

/**
 * Generic dispatcher: detects host and calls the matching resolver, validates the result.
 */
async function resolveEmbed(embedUrl) {
  // hosts whose whole player path is gone — fail fast instead of timing out
  if (isDeadEmbedHost(embedUrl)) return null;
  // unwrap embed-shortener JWTs first
  const unwrapped = decodeEmbedShortener(embedUrl);
  if (unwrapped) {
    const inner = await resolveEmbed(unwrapped);
    if (inner) return inner;
  }
  const u = (embedUrl || '').toLowerCase();
  let s = null;
  if (u.includes('uqload') || u.includes('oneupload')) s = await resolveUqload(embedUrl);
  else if (u.includes('goodstream')) s = await resolveGoodstream(embedUrl);
  else if (u.includes('vimeos')) s = await resolveVimeos(embedUrl);
  else if (u.includes('primeload')) s = await resolvePrimeload(embedUrl);
  else if (u.includes('bysezoxexe')) s = await resolveBysezoxexe(embedUrl);
  else if (u.includes('audinifer')) s = await resolveAudinifer(embedUrl);
  else if (u.includes('vidara')) s = await resolveVidara(embedUrl);
  else if (u.includes('voe')) s = await resolveVoe(embedUrl);
  else if (u.includes('flaswish') || u.includes('hglink') || u.includes('hglamioz') || u.includes('streamwish') || u.includes('hlswish') || u.includes('wishfast') || u.includes('awish') || u.includes('filelions') || u.includes('wishembed') || u.includes('dhcplay')) s = await resolveStreamWish(embedUrl);
  else if (u.includes('vidhide') || u.includes('dintezuvio') || u.includes('minochinos') || u.includes('morencius') || u.includes('movearnpre') || u.includes('luluvdo')) s = await resolveVidHide(embedUrl);
  else if (u.includes('dood') || u.includes('ds2play')) s = await resolveDood(embedUrl);
  else if (u.includes('ok.ru') || u.includes('odnoklassniki')) s = await resolveOkru(embedUrl);
  // last resort: treat the URL as a wrapper player page and scrape the media URL
  if (!s) s = await resolveGenericPage(embedUrl);
  if (s && s.url && s.url !== embedUrl && !isKnownFakeDirectUrl(s.url)) return await validateStream(s);
  return null;
}

/** Fastream resolver (fastream.to): packer/m3u8 extraction; the CDN needs Accept-Language. */
async function resolveFastream(embedUrl) {
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  const headers = {
    'User-Agent': ua,
    'Referer': 'https://fastream.to/',
    'Origin': 'https://fastream.to',
    'Accept': '*/*',
    'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
  };
  const playbackHeaders = { 'User-Agent': ua, 'Referer': 'https://fastream.to/', 'Accept-Language': headers['Accept-Language'] };
  const qualityOf = function (u) {
    u = String(u).toLowerCase();
    return u.indexOf('1080') >= 0 ? '1080p' : u.indexOf('720') >= 0 ? '720p' : u.indexOf('480') >= 0 ? '480p' : u.indexOf('360') >= 0 ? '360p' : 'HD';
  };
  if (/\.m3u8/i.test(embedUrl)) return { url: embedUrl, server: 'Fastream', quality: qualityOf(embedUrl), headers: playbackHeaders };
  try {
    const html = await fetch(embedUrl, { headers: headers, signal: timeoutSignal(15000) }).then(function (r) { return r.text(); });
    let code = html;
    const packed = html.match(/eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\('([\s\S]*?)',(\d+),(\d+),'([\s\S]*?)'\.split\('\|'\)/);
    if (packed) code = unpackPacker(packed[1], parseInt(packed[2], 10), parseInt(packed[3], 10), packed[4].split('|'));
    let m = code.match(/(https?:\/\/[^"'\s]+\.m3u8[^"'\s]*)/i) || html.match(/(https?:\/\/[^"'\s]+\.m3u8[^"'\s]*)/i);
    if (!m) {
      const fm = code.match(/file\s*:\s*["']([^"']+)["']/i) || html.match(/file\s*:\s*["']([^"']+)["']/i);
      if (fm) m = [null, fm[1]];
    }
    if (!m) return null;
    let url = m[1];
    if (url.indexOf('//') === 0) url = 'https:' + url;
    return { url: url, server: 'Fastream', quality: qualityOf(url), headers: playbackHeaders };
  } catch (e) { return null; }
}

function unpackPacker(p, a, c, k) {
  try {
    while (c--) { if (k[c]) p = p.replace(new RegExp('\\b' + intToBase(c, a) + '\\b', 'g'), k[c]); }
    return p;
  } catch (e) { return p; }
}

function intToBase(n, base) {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (n === 0) return alphabet[0];
  let out = '';
  while (n > 0) { out = alphabet[n % base] + out; n = Math.floor(n / base); }
  return out;
}

module.exports = {
  resolveUqload, resolveGoodstream, resolveVimeos, resolveBysezoxexe, resolveAudinifer,
  resolveVidara, resolveFastream, resolveVoe, resolveStreamWish, resolveVidHide, resolveDood, resolveOkru,
  resolveEmbed, validateStream, isPlayableMediaUrl, isKnownFakeDirectUrl, detectHlsQuality, fetchPage,
  decodeEmbedShortener, resolvePrimeload, resolveGenericPage, base64Decode,
  sha256Hex, anubisChallenge, solveAnubis,
};

  });
  return __localModule;
})();
/* __FETCH_RETRY__ */
(function () {
  var g = (typeof globalThis !== 'undefined') ? globalThis
    : (typeof self !== 'undefined') ? self
    : (typeof global !== 'undefined') ? global
    : (typeof window !== 'undefined') ? window
    : null;
  if (!g || typeof g.fetch !== 'function' || g.fetch.__RETRY_WRAPPED__) return;
  var _f = g.fetch;
  function _timeoutSignal(ms) {
    try {
      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
    } catch (e) {}
    try {
      if (typeof AbortController === 'function' && typeof setTimeout === 'function') {
        var c = new AbortController();
        var t = setTimeout(function () { try { c.abort(); } catch (e) {} }, ms);
        return c.signal;
      }
    } catch (e) {}
    return undefined;
  }
  function _retryFetch(url, options) {
    if (options && typeof options === 'object' && !options.signal) {
      var t = (typeof options.timeout === 'number') ? options.timeout : 15000;
      if (t > 0) { options = Object.assign({}, options, { signal: _timeoutSignal(t) }); delete options.timeout; }
    }
    return new Promise(function (resolve, reject) {
      var attempt = 0, retries = 2, base = 400, max = 3200;
      function go() {
        _f(url, options).then(function (res) {
          if (res && (res.status === 429 || res.status === 408 || (res.status >= 500 && res.status < 600)) && attempt < retries) {
            attempt++;
            setTimeout(go, Math.min(max, base * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 150));
          } else { resolve(res); }
        }).catch(function (err) {
          if (err && err.name === "AbortError") { reject(err); return; }
          if (attempt < retries) { attempt++; setTimeout(go, Math.min(max, base * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 150)); }
          else { reject(err); }
        });
      }
      go();
    });
  }
  _retryFetch.__RETRY_WRAPPED__ = true;
  try { g.fetch = _retryFetch; } catch (e) {}
})();
var v = Object.defineProperty;
var V = Object.getOwnPropertyDescriptor;
var D = Object.getOwnPropertyNames, U = Object.getOwnPropertySymbols;
var W = Object.prototype.hasOwnProperty, z = Object.prototype.propertyIsEnumerable;
var M = (e, t, n) => t in e ? v(e, t, { enumerable: true, configurable: true, writable: true, value: n }) : e[t] = n, S = (e, t) => {
  for (var n in t || (t = {}))
    W.call(t, n) && M(e, n, t[n]);
  if (U)
    for (var n of U(t))
      z.call(t, n) && M(e, n, t[n]);
  return e;
};
var I = (e, t) => {
  for (var n in t)
    v(e, n, { get: t[n], enumerable: true });
}, P = (e, t, n, s) => {
  if (t && typeof t == "object" || typeof t == "function")
    for (let o of D(t))
      !W.call(e, o) && o !== n && v(e, o, { get: () => t[o], enumerable: !(s = V(t, o)) || s.enumerable });
  return e;
};
var B = (e) => P(v({}, "__esModule", { value: true }), e);
var d = (e, t, n) => new Promise((s, o) => {
  var r = (c) => {
    try {
      u(n.next(c));
    } catch (a) {
      o(a);
    }
  }, i = (c) => {
    try {
      u(n.throw(c));
    } catch (a) {
      o(a);
    }
  }, u = (c) => c.done ? s(c.value) : Promise.resolve(c.value).then(r, i);
  u((n = n.apply(e, t)).next());
});
var pe = {};
I(pe, { getStreams: () => de });
module.exports = B(pe);
var K = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", w = { vimeos: { h: "720p", n: "480p" }, goodstream: { x: "1080p", h: "720p", n: "480p", l: "360p" }, vidhide: { n: "720p", l: "480p" }, streamwish: { x: "1080p", h: "1080p", n: "720p", l: "480p" }, voe: { n: "720p", l: "360p" } }, j = ["x", "o", "h", "n", "l"];
function G(e) {
  return e.includes("vimeos") ? w.vimeos : e.includes("goodstream") ? w.goodstream : e.includes("cloudwindow-route") ? w.voe : e.includes("minochinos") || e.includes("vidhide") || e.includes("dintezuvio") || e.includes("dramiyos") ? w.vidhide : e.includes("premilkyway") || e.includes("hlswish") || e.includes("vibuxer") || e.includes("streamwish") ? w.streamwish : null;
}
function R(n) {
  return d(this, arguments, function* (e, t = {}) {
    let s = m(e);
    return s !== "Unknown" ? s : yield Q(e, t);
  });
}
function m(e) {
  if (!e)
    return "Unknown";
  let t = G(e);
  if (t) {
    let s = e.match(/_,([a-z,]+),\.urlset/);
    if (s) {
      let o = s[1].split(",").filter(Boolean);
      for (let r of j)
        if (o.includes(r) && t[r])
          return t[r];
    }
  }
  let n = e.match(/[_\-\/](\d{3,4})p/);
  return n ? n[1] + "p" : "Unknown";
}
function F(e, t) {
  return e >= 3840 || t >= 2160 ? "4K" : e >= 1920 || t >= 1080 ? "1080p" : e >= 1280 || t >= 720 ? "720p" : e >= 854 || t >= 480 ? "480p" : "360p";
}
function Q(n) {
  return d(this, arguments, function* (e, t = {}) {
    try {
      let o = yield (yield fetch(e, { headers: S({ "User-Agent": K }, t), redirect: "follow" })).text();
      if (!o.includes("#EXT-X-STREAM-INF")) {
        let u = e.match(/[_-](\d{3,4})p/);
        return u ? `${u[1]}p` : "Unknown";
      }
      let r = 0, i = 0;
      for (let u of o.split(`
`)) {
        let c = u.match(/RESOLUTION=(\d+)x(\d+)/);
        if (c) {
          let a = parseInt(c[2]);
          a > i && (i = a, r = parseInt(c[1]));
        }
      }
      return i > 0 ? F(r, i) : "Unknown";
    } catch (s) {
      return "Unknown";
    }
  });
}
var C = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
function k(e) {
  return d(this, null, function* () {
    try {
      console.log(`[GoodStream] Resolviendo: ${e}`);
      let t = yield fetch(e, { headers: { "User-Agent": C, Referer: "https://goodstream.one", Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }, redirect: "follow" });
      if (!t.ok)
        throw new Error(`HTTP ${t.status}`);
      let s = (yield t.text()).match(/file:\s*"([^"]+)"/);
      if (!s)
        return console.log('[GoodStream] No se encontr\xF3 patr\xF3n file:"..."'), null;
      let o = s[1], r = { Referer: e, Origin: "https://goodstream.one", "User-Agent": C }, i = m(o);
      return console.log(`[GoodStream] URL encontrada (${i}): ${o.substring(0, 80)}...`), { url: o, quality: i, headers: r };
    } catch (t) {
      return console.log(`[GoodStream] Error: ${t.message}`), null;
    }
  });
}
var X = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
function L(e) {
  try {
    return typeof atob != "undefined" ? atob(e) : Buffer.from(e, "base64").toString("utf8");
  } catch (t) {
    return null;
  }
}
function J(e, t) {
  try {
    let s = t.replace(/^\[|\]$/g, "").split("','").map((a) => a.replace(/^'+|'+$/g, "")).map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), o = "";
    for (let a of e) {
      let l = a.charCodeAt(0);
      l > 64 && l < 91 ? l = (l - 52) % 26 + 65 : l > 96 && l < 123 && (l = (l - 84) % 26 + 97), o += String.fromCharCode(l);
    }
    for (let a of s)
      o = o.replace(new RegExp(a, "g"), "_");
    o = o.split("_").join("");
    let r = L(o);
    if (!r)
      return null;
    let i = "";
    for (let a = 0; a < r.length; a++)
      i += String.fromCharCode((r.charCodeAt(a) - 3 + 256) % 256);
    let u = i.split("").reverse().join(""), c = L(u);
    return c ? JSON.parse(c) : null;
  } catch (n) {
    return console.log("[VOE] voeDecode error:", n.message), null;
  }
}
function b(n) {
  return d(this, arguments, function* (e, t = {}) {
    return yield fetch(e, { method: "GET", headers: S({ "User-Agent": X, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }, t), redirect: "follow" });
  });
}
function T(e) {
  return d(this, null, function* () {
    try {
      console.log(`[VOE] Resolviendo: ${e}`);
      let t = yield b(e, { Referer: e });
      if (!t.ok)
        throw new Error(`HTTP ${t.status}`);
      let n = yield t.text();
      if (/permanentToken/i.test(n)) {
        let c = n.match(/window\.location\.href\s*=\s*'([^']+)'/i);
        if (c) {
          console.log(`[VOE] Permanent token redirect -> ${c[1]}`);
          let a = yield b(c[1], { Referer: e });
          a.ok && (n = yield a.text());
        }
      }
      let s = n.match(/json">\s*\[\s*['"]([^'"]+)['"]\s*\]\s*<\/script>\s*<script[^>]*src=['"]([^'"]+)['"]/i);
      if (s) {
        let c = s[1], a = s[2].startsWith("http") ? s[2] : new URL(s[2], e).href;
        console.log(`[VOE] Found encoded array + loader: ${a}`);
        let l = yield b(a, { Referer: e }), h = l.ok ? yield l.text() : "", f = h.match(/(\[(?:'[^']{1,10}'[\s,]*){4,12}\])/i) || h.match(/(\[(?:"[^"]{1,10}"[,\s]*){4,12}\])/i);
        if (f) {
          let p = J(c, f[1]);
          if (p && (p.source || p.direct_access_url)) {
            let $ = p.source || p.direct_access_url, g = m($);
            return console.log(`[VOE] URL encontrada: ${$.substring(0, 80)}...`), { url: $, quality: g, headers: { Referer: e } };
          }
        }
      }
      let o = /(?:mp4|hls)'\s*:\s*'([^']+)'/gi, r = /(?:mp4|hls)"\s*:\s*"([^"]+)"/gi, i = [], u;
      for (; (u = o.exec(n)) !== null; )
        i.push(u);
      for (; (u = r.exec(n)) !== null; )
        i.push(u);
      for (let c of i) {
        let a = c[1];
        if (!a)
          continue;
        let l = a;
        if (l.startsWith("aHR0"))
          try {
            l = atob(l);
          } catch (h) {
          }
        return console.log(`[VOE] URL encontrada (fallback): ${l.substring(0, 80)}...`), { url: l, quality: m(l), headers: { Referer: e } };
      }
      return console.log("[VOE] No se encontr\xF3 URL"), null;
    } catch (t) {
      return console.log(`[VOE] Error: ${t.message}`), null;
    }
  });
}
var x = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
function Z(e, t, n) {
  let s = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", o = (r) => {
    let i = 0;
    for (let u = 0; u < r.length; u++) {
      let c = s.indexOf(r[u]);
      if (c === -1)
        return NaN;
      i = i * t + c;
    }
    return i;
  };
  return e.replace(/\b([0-9a-zA-Z]+)\b/g, (r) => {
    let i = o(r);
    return isNaN(i) || i >= n.length ? r : n[i] && n[i] !== "" ? n[i] : r;
  });
}
function Y(e, t) {
  let n = e.match(/\{[^{}]*"hls[234]"\s*:\s*"([^"]+)"[^{}]*\}/);
  if (n)
    try {
      let o = n[0].replace(/(\w+)\s*:/g, '"$1":'), r = JSON.parse(o), i = r.hls4 || r.hls3 || r.hls2;
      if (i)
        return i.startsWith("/") ? t + i : i;
    } catch (o) {
      let r = n[0].match(/"hls[234]"\s*:\s*"([^"]+\.m3u8[^"]*)"/);
      if (r) {
        let i = r[1];
        return i.startsWith("/") ? t + i : i;
      }
    }
  let s = e.match(/["']([^"']{30,}\.m3u8[^"']*)['"]/i);
  if (s) {
    let o = s[1];
    return o.startsWith("/") ? t + o : o;
  }
  return null;
}
var ee = { "hglink.to": "vibuxer.com" };
function y(e) {
  return d(this, null, function* () {
    var t;
    try {
      let n = e;
      for (let [a, l] of Object.entries(ee))
        if (n.includes(a)) {
          n = n.replace(a, l);
          break;
        }
      let s = ((t = n.match(/^(https?:\/\/[^/]+)/)) == null ? void 0 : t[1]) || "https://hlswish.com";
      console.log(`[HLSWish] Resolviendo: ${e}`), n !== e && console.log(`[HLSWish] \u2192 Mapped to: ${n}`);
      let o = yield fetch(n, { headers: { "User-Agent": x, Referer: "https://embed69.org/", Origin: "https://embed69.org", Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "es-MX,es;q=0.9" }, redirect: "follow" });
      if (!o.ok)
        throw new Error(`HTTP ${o.status}`);
      let r = yield o.text(), i = r.match(/file\s*:\s*["']([^"']+)["']/i);
      if (i) {
        let a = i[1];
        if (a.startsWith("/") && (a = s + a), a.includes("vibuxer.com/stream/")) {
          console.log(`[HLSWish] Siguiendo redirect: ${a.substring(0, 80)}...`);
          try {
            let h = (yield fetch(a, { headers: { "User-Agent": x, Referer: s + "/" }, redirect: "follow" })).url;
            h && h.includes(".m3u8") && (a = h);
          } catch (l) {
          }
        }
        return console.log(`[HLSWish] URL encontrada: ${a.substring(0, 80)}...`), { url: a, quality: R(a), headers: { "User-Agent": x, Referer: s + "/" } };
      }
      let u = r.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[^}]+\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
      if (u) {
        let a = Z(u[1], parseInt(u[2]), u[4].split("|")), l = Y(a, s);
        if (l)
          return console.log(`[HLSWish] URL encontrada: ${l.substring(0, 80)}...`), { url: l, quality: R(l), headers: { "User-Agent": x, Referer: s + "/" } };
      }
      let c = r.match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i);
      return c ? (console.log(`[HLSWish] URL encontrada: ${c[0].substring(0, 80)}...`), { url: c[0], quality: R(c[0]), headers: { "User-Agent": x, Referer: s + "/" } }) : (console.log("[HLSWish] No se encontr\xF3 URL"), null);
    } catch (n) {
      return console.log(`[HLSWish] Error: ${n.message}`), null;
    }
  });
}
var N = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
function O(e) {
  return d(this, null, function* () {
    try {
      // 2026-12: shared resolver (pg gate POST -> playback grant -> X-XVS-Playback header).
      try {
        const __shared = __localModule("cdn_resolvers.js");
        if (__shared && typeof __shared.resolveVimeos === "function") {
          const __r = yield __shared.resolveVimeos(e);
          if (__r) return __r;
        }
      } catch (__e) {}
      console.log(`[Vimeos] Resolviendo: ${e}`);
      let t = yield fetch(e, { headers: { "User-Agent": N, Referer: "https://vimeos.net/", Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }, redirect: "follow" });
      if (!t.ok)
        throw new Error(`HTTP ${t.status}`);
      let s = (yield t.text()).match(/eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]+?\}\('([\s\S]+?)',(\d+),(\d+),'([\s\S]+?)'\.split\('\|'\)/);
      if (s) {
        let o = s[1], r = parseInt(s[2]), i = s[4].split("|"), u = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", c = (h) => {
          let f = 0;
          for (let p = 0; p < h.length; p++)
            f = f * r + u.indexOf(h[p]);
          return f;
        }, l = o.replace(/\b(\w+)\b/g, (h) => {
          let f = c(h);
          return i[f] && i[f] !== "" ? i[f] : h;
        }).match(/["']([^"']+\.m3u8[^"']*)['"]/i);
        if (l) {
          let h = l[1], f = { "User-Agent": N, Referer: "https://vimeos.net/" }, p = m(h);
          return console.log(`[Vimeos] URL encontrada: ${h.substring(0, 80)}...`), { url: h, quality: p, headers: f };
        }
      }
      return console.log("[Vimeos] No se encontr\xF3 URL"), null;
    } catch (t) {
      return console.log(`[Vimeos] Error: ${t.message}`), null;
    }
  });
}
var te = "439c478a771f35c05022f9feabcca01c", ne = "https://www.cinecalidad.vg", oe = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36", A = { "User-Agent": oe, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "es-MX,es;q=0.9", Connection: "keep-alive", "Upgrade-Insecure-Requests": "1", Referer: "https://www.cinecalidad.vg/" }, q = { "goodstream.one": k, "hlswish.com": y, "streamwish.com": y, "streamwish.to": y, "strwish.com": y, "voe.sx": T, "vimeos.net": O }, re = (e) => e.includes("goodstream") ? "GoodStream" : e.includes("hlswish") || e.includes("streamwish") || e.includes("strwish") ? "StreamWish" : e.includes("voe.sx") ? "VOE" : e.includes("filemoon") ? "Filemoon" : e.includes("vimeos") ? "Vimeos" : "Online", se = (e) => {
  if (!e || !e.startsWith("http"))
    return null;
  for (let t in q)
    if (e.includes(t))
      return q[t];
  return null;
};
function ie(e) {
  try {
    return typeof atob != "undefined" ? atob(e) : Buffer.from(e, "base64").toString("utf8");
  } catch (t) {
    return null;
  }
}
function ae(e, t) {
  return d(this, null, function* () {
    let n = ["es-MX", "es-ES", "en-US"], s = yield Promise.all(n.map((g) => fetch(`https://api.themoviedb.org/3/${t}/${e}?api_key=${te}&language=${g}`, { headers: A }).then((_) => _.json()).catch(() => null))), [o, r, i] = s, u = o || r || i;
    if (!u)
      return null;
    let c = (g) => g ? t === "movie" ? g.title : g.name : null, a = c(o), l = c(r), h = c(i), f = t === "movie" ? u.original_title : u.original_name, p = (u.release_date || u.first_air_date || "").substring(0, 4);
    return console.log(`[CineCalidad] TMDB: "${a || l || h}" | ES: "${l}" | Original: "${f}"`), { title: a || l || h, titleEs: l, originalTitle: f, year: p };
  });
}
function E(e) {
  return e.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}
function ce(e) {
  let t = e.match(/<h1[^>]*>[^<]*\((\d{4})\)[^<]*<\/h1>/);
  return t ? t[1] : null;
}
function le(e, t) {
  return d(this, null, function* () {
    let n = [e, `${e}-2`, `${e}-3`];
    for (let s of n) {
      let o = `${ne}/pelicula/${s}/`;
      try {
        let r = yield fetch(o, { headers: A }).then((u) => u.text()), i = ce(r);
        if (!i || !t || i === t)
          return console.log(`[CineCalidad] \u2713 Slug directo: /pelicula/${s}/ (${i || "?"})`), { url: o, html: r };
        console.log(`[CineCalidad] A\xF1o no coincide: esperado ${t}, encontrado ${i} en /pelicula/${s}/`);
      } catch (r) {
      }
    }
    return null;
  });
}
var ue = ["goodstream.one", "voe.sx", "filemoon.sx", "filemoon.to", "hlswish.com", "streamwish.com", "streamwish.to", "strwish.com", "vimeos.net"];
function H(e) {
  return ue.some((t) => e.includes(t));
}
function fe(e) {
  return d(this, null, function* () {
    try {
      let t = [], n = /data-src="([A-Za-z0-9+/=]{20,})"/g, s;
      for (; (s = n.exec(e)) !== null; )
        t.push(s[1]);
      let o = [...new Set(t.map((c) => ie(c)).filter((c) => c && c.startsWith("http")))], r = o.filter(H), i = o.filter((c) => !H(c));
      console.log(`[CineCalidad] ${r.length} embeds directos, ${i.length} intermedios`);
      let u = new Set(r);
      return i.length > 0 && (yield Promise.allSettled(i.map((c) => d(this, null, function* () {
        try {
          let a = yield fetch(c, { headers: A }).then((f) => f.text()), l = "", h = a.match(/id="btn_enlace"[^>]*>[\s\S]*?href="([^"]+)"/);
          if (h && (l = h[1]), !l) {
            let f = a.match(/<iframe[^>]+src="([^"]+)"/);
            f && (l = f[1]);
          }
          !l && c.includes("/e/") && (l = c), l && l.startsWith("http") && u.add(l);
        } catch (a) {
        }
      })))), [...u];
    } catch (t) {
      return console.log(`[CineCalidad] Error obteniendo embeds: ${t.message}`), [];
    }
  });
}
function he(e) {
  return d(this, null, function* () {
    let t = re(e), n = Date.now();
    try {
      let s = se(e);
      if (!s)
        return console.log(`[${t}] Sin resolver`), null;
      let o = yield s(e);
      return o != null && o.url ? { name: "CineCalidad", title: `${o.quality || "Unknown"} \xB7 ${t}`, url: o.url, quality: o.quality || "Unknown", headers: o.headers || {} } : (console.log(`[${t}] Sin URL final`), null);
    } catch (s) {
      return null;
    }
  });
}
function de(e, t, n, s) {
  return d(this, null, function* () {
    if (!e || !t)
      return [];
    let o = Date.now();
    if (console.log(`[CineCalidad] Buscando: TMDB ${e} (${t})${n ? ` S${n}E${s}` : ""}`), t === "tv")
      return console.log("[CineCalidad] Series no soportadas a\xFAn"), [];
    try {
      let r = yield ae(e, t);
      if (!r)
        return [];
      let i = [...new Set([r.title && E(r.title), r.titleEs && E(r.titleEs), r.originalTitle && E(r.originalTitle)].filter(Boolean))], u = null;
      try {
        u = yield Promise.any(i.map((f) => le(f, r.year).then((p) => {
          if (!p)
            throw new Error();
          return p;
        })));
      } catch (f) {
      }
      if (!u)
        return console.log("[CineCalidad] No encontrado por slug"), [];
      let c = yield fe(u.html);
      if (c.length === 0)
        return console.log("[CineCalidad] No se encontraron embeds"), [];
      let a = [...new Set(c)], l = (yield Promise.allSettled(a.map(he))).filter((f) => f.status === "fulfilled").map((f) => f.value).filter(Boolean), h = ((Date.now() - o) / 1e3).toFixed(2);
      return console.log(`[CineCalidad] \u2713 ${l.length} streams en ${h}s`), l;
    } catch (r) {
      return console.log(`[CineCalidad] Error: ${r.message}`), [];
    }
  });
}
/* Nuvio cannot play embed pages or isEmbed entries — return media URLs only. */
(function () {
  if (typeof module === 'undefined' || !module.exports) return;
  var _nuvioOrig = module.exports.getStreams;
  if (typeof _nuvioOrig !== 'function' || _nuvioOrig.__DIRECT_ONLY__) return;
  var EMBED_HOST = /(voe\.sx|voe\.|streamwish|strwish|hlswish|awish|wishfast|embedwish|hanerix|filemoon|moonembed|bysesukior|bysesukop|vidhide|minochinos|dintezuvio|morencius|movearnpre|luluvdo|uqload|doodstream|dood\.|ds2play|mixdrop|streamtape|waaw|goodstream|vimeos|fastream|mp4upload|ok\.ru|okcdn|odnoklassniki|embed69|dramiyos|premilkyway|vidmoly|supervideo|streamlare|vibuxer|hglink|dhcplay|filelions|vidnest|dropcdn|barmonrey|rpmvid|vidsrc|playmogo|embedseek|tplayer|vidsonic|vidsuper|primeload|fkplayer|embedshortener|paulinito|zilla-networks|acek-cdn|cloudwindow-route|mega\.nz|mega\.co\.nz)/i;
  var DIRECT_EXT = /\.(m3u8|mp4|ts|mkv|webm|m4v|mov)(\?|#|$)/i;
  var MEDIA_PATH = /(\/m3u8\/|\/hls\/|\/hls2\/|master\.m3u8|playlist\.m3u8|video\.m3u8|\.urlset\/|\/manifest)/i;
  var isPlayable = function (s) {
    if (!s || s.isEmbed === true) return false;
    var u = String(s.url || '');
    if (!/^https?:\/\//i.test(u)) return false;      // no magnet:, no local paths
    if (DIRECT_EXT.test(u) || MEDIA_PATH.test(u)) return true;
    return !EMBED_HOST.test(u);
  };
  // Some CDNs reject a Referer while accepting the bare URL (vimeos family);
  // mp4upload wants its own direct URL as Referer.
  var fixHeaders = function (s) {
    if (!s || !s.url) return s;
    var u = String(s.url).toLowerCase();
    if (/vimeos\.|vms\.sh/.test(u)) {
      var h = {};
      for (var k in (s.headers || {})) {
        if (!/^(referer|origin)$/i.test(k)) h[k] = s.headers[k];
      }
      s.headers = h;
    } else if (/mp4upload\.com/.test(u)) {
      s.headers = Object.assign({}, s.headers || {}, { Referer: s.url });
    }
    return s;
  };
  var wrapped = function () {
    var args = arguments, self = this;
    return Promise.resolve(_nuvioOrig.apply(self, args)).then(function (r) {
      if (!Array.isArray(r)) return r;
      return r.map(fixHeaders).filter(isPlayable);
    });
  };
  wrapped.__DIRECT_ONLY__ = true;
  module.exports.getStreams = wrapped;
})();
