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
/**
 * HackStore provider — hackstore.mx
 *
 * HISTORY: the 2026-10-27 PHP2Shell patch (CVE-2026-109618/109619) took the old
 * WordPress install (hackstore2.com) down — Cloudflare 522. The brand now runs
 * the "hackstorefo" React theme on hackstore.mx with the same JSON envelope
 * ({error, message, data}) but a NEW namespace. `window.siteConfig` on the live
 * site declares it explicitly:
 *
 *   apiUrl  : https://hackstore.mx/wp-json/wpf/v1   (WP REST)
 *   fastApi : https://hackstore.mx/wp-api/v1        <-- the one the app uses
 *
 * Verified live endpoints (all GET, JSON):
 *   /wp-api/v1/search?postType=any&q=<query>&postsPerPage=<n>
 *       -> {data:{posts:[{_id, title, slug, type:"movies"|"tvshows", release_date,
 *                         original_title, lang, quality, ...}], pagination}}
 *       (queries shorter than 3 chars are rejected by the site)
 *   /wp-api/v1/single/<type>?slug=<slug>&postType=<type>
 *       -> {data:{...post, _id}}            (optional; search already returns _id)
 *   /wp-api/v1/single/episodes/list?_id=<seriesId>&season=<n>&page=1&postsPerPage=<n>
 *       -> {data:{posts:[{_id, season_number, episode_number, slug, ...}],
 *                 seasons:["1","2",...], pagination}}
 *   /wp-api/v1/player?postId=<postId>&demo=0
 *       -> {data:{embeds:[{url, server, lang, quality}], downloads:[]}}
 *       (irrelevant posts expose the placeholder https://hackstore.mx/wait/ —
 *        "Video en preparación" — which is filtered out below)
 *
 * Embeds are vimeos.net / voe.sx / goodstream / streamwish pages; each is
 * resolved to a direct HLS/MP4 URL. Supports: movies, TV shows.
 */

const HOST = "https://hackstore.mx";
const API = `${HOST}/wp-api/v1`;
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const API_HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "application/json, text/plain, */*",
    "Referer": HOST + "/"
};

const PAGE_HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9,en;q=0.8",
    "Referer": HOST + "/"
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function originOf(url) {
    try { return new URL(url).origin; } catch (e) { return HOST; }
}

function normalizeTitle(value) {
    return String(value || "")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\(.*?\)|\[.*?\]/g, " ")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

async function fetchText(url, headers) {
    try {
        const res = await fetch(url, { headers: headers || PAGE_HEADERS, redirect: "follow" });
        if (!res || !res.ok) {
            console.log(`[Hackstore] HTTP ${res && res.status} for ${url}`);
            return null;
        }
        return await res.text();
    } catch (e) {
        console.log(`[Hackstore] Fetch error (${url}): ${e.message}`);
        return null;
    }
}

// ---------------------------------------------------------------------------
// Quality detection
// ---------------------------------------------------------------------------

const QUALITY_MAPS = {
    vimeos: { x: "1080p", o: "1080p", h: "720p", n: "480p", l: "360p" },
    goodstream: { x: "1080p", h: "720p", n: "480p", l: "360p" },
    vidhide: { n: "720p", l: "480p" },
    streamwish: { x: "1080p", h: "1080p", n: "720p", l: "480p" },
    voe: { n: "720p", l: "360p" }
};
const QUALITY_ORDER = ["x", "o", "h", "n", "l"];

function qualityFamily(url) {
    const u = String(url || "");
    if (u.includes("vimeos")) return QUALITY_MAPS.vimeos;
    if (u.includes("goodstream")) return QUALITY_MAPS.goodstream;
    if (u.includes("cloudwindow-route")) return QUALITY_MAPS.voe;
    if (u.includes("minochinos") || u.includes("vidhide") || u.includes("dintezuvio") || u.includes("dramiyos")) return QUALITY_MAPS.vidhide;
    if (u.includes("premilkyway") || u.includes("hlswish") || u.includes("vibuxer") || u.includes("streamwish")) return QUALITY_MAPS.streamwish;
    return null;
}

function qualityFromUrl(url) {
    if (!url) return "HD";
    const family = qualityFamily(url);
    if (family) {
        const m = String(url).match(/_,([a-z,]+),\.urlset/);
        if (m) {
            const letters = m[1].split(",").filter(Boolean);
            for (const letter of QUALITY_ORDER) {
                if (letters.includes(letter) && family[letter]) return family[letter];
            }
        }
    }
    const px = String(url).match(/[_\-\/](\d{3,4})p/);
    return px ? `${px[1]}p` : "HD";
}

function resolutionLabel(width, height) {
    if (width >= 3840 || height >= 2160) return "4K";
    if (width >= 1920 || height >= 1080) return "1080p";
    if (width >= 1280 || height >= 720) return "720p";
    if (width >= 854 || height >= 480) return "480p";
    return "360p";
}

async function probeQuality(url, headers) {
    try {
        const res = await fetch(url, { headers: Object.assign({ "User-Agent": USER_AGENT }, headers || {}), redirect: "follow" });
        const text = await res.text();
        if (!text.includes("#EXT-X-STREAM-INF")) {
            const px = String(url).match(/[_-](\d{3,4})p/);
            return px ? `${px[1]}p` : "HD";
        }
        let bestWidth = 0;
        let bestHeight = 0;
        for (const line of text.split("\n")) {
            const m = line.match(/RESOLUTION=(\d+)x(\d+)/);
            if (m) {
                const height = parseInt(m[2], 10);
                if (height > bestHeight) {
                    bestHeight = height;
                    bestWidth = parseInt(m[1], 10);
                }
            }
        }
        return bestHeight > 0 ? resolutionLabel(bestWidth, bestHeight) : "HD";
    } catch (e) {
        return "HD";
    }
}

async function resolveQuality(url, headers) {
    const fromUrl = qualityFromUrl(url);
    return fromUrl !== "HD" ? fromUrl : probeQuality(url, headers);
}

// ---------------------------------------------------------------------------
// Embed-page extraction helpers (vimeos family)
// ---------------------------------------------------------------------------

function readBalancedObject(source, start) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < source.length; i++) {
        const ch = source[i];
        if (inString) {
            if (escaped) escaped = false;
            else if (ch === "\\") escaped = true;
            else if (ch === '"') inString = false;
            continue;
        }
        if (ch === '"') { inString = true; continue; }
        if (ch === "{") depth++;
        else if (ch === "}") {
            depth--;
            if (depth === 0) return source.slice(start, i + 1);
        }
    }
    return null;
}

// window.VIDAPI_CF_STREAM_RESPONSE = {"data":{"stream_urls":[...]}}
function extractStreamUrls(html) {
    if (!html) return [];
    const marker = html.indexOf("VIDAPI_CF_STREAM_RESPONSE");
    if (marker === -1) return [];
    const start = html.indexOf("{", marker);
    if (start === -1) return [];
    const jsonText = readBalancedObject(html, start);
    if (!jsonText) return [];
    try {
        const parsed = JSON.parse(jsonText);
        const list = parsed && parsed.data && parsed.data.stream_urls;
        return Array.isArray(list) ? list.filter(u => typeof u === "string" && /^https?:\/\//i.test(u)) : [];
    } catch (e) {
        return [];
    }
}

function unpackEval(payload, radix, symtab) {
    const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const unbase = (str) => {
        let result = 0;
        for (let i = 0; i < str.length; i++) {
            const pos = chars.indexOf(str[i]);
            if (pos === -1) return NaN;
            result = result * radix + pos;
        }
        return result;
    };
    return payload.replace(/\b([0-9a-zA-Z]+)\b/g, (match) => {
        const idx = unbase(match);
        if (isNaN(idx) || idx >= symtab.length) return match;
        return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : match;
    });
}

function unpackPage(html) {
    if (!html) return null;
    const m = html.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]*?\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
    if (!m) return null;
    try {
        return unpackEval(m[1], parseInt(m[2], 10), m[4].split("|"));
    } catch (e) {
        return null;
    }
}

// Pull the jwplayer config's hls2/3/4 or a bare .m3u8 out of unpacked JS.
function hlsFromUnpacked(unpacked, origin) {
    const direct = unpacked.match(/"hls[234]"\s*:\s*"([^"]+)"/);
    if (direct) return direct[1].startsWith("/") ? origin + direct[1] : direct[1];
    const source = unpacked.match(/(?:file|src)\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i);
    if (source) return source[1].startsWith("/") ? origin + source[1] : source[1];
    return firstM3u8(unpacked);
}

function firstM3u8(text) {
    if (!text) return null;
    const escaped = text.match(/https?:\\?\/\\?\/[^\s"'\\<]+\.m3u8[^\s"'\\<]*/i);
    if (escaped) return escaped[0].replace(/\\\//g, "/");
    const plain = text.match(/https?:\/\/[^\s"'<]+\.m3u8[^\s"'<]*/i);
    return plain ? plain[0] : null;
}

// ---------------------------------------------------------------------------
// Embed resolvers
// ---------------------------------------------------------------------------

async function resolveVimeos(embedUrl) {
    // 2026-12: shared resolver (pg gate POST -> playback grant -> X-XVS-Playback header).
    try {
        const shared = __localModule("cdn_resolvers.js");
        if (shared && typeof shared.resolveVimeos === "function") {
            const r = await shared.resolveVimeos(embedUrl);
            if (r) return r;
        }
    } catch (e) {}
    try {
        console.log(`[Vimeos] Resolviendo: ${embedUrl}`);
        const html = await fetchText(embedUrl, {
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Referer": HOST + "/"
        });
        if (!html) return null;

        // 1. Current vimeos format.
        const streamUrls = extractStreamUrls(html);
        if (streamUrls.length) {
            const url = streamUrls[0];
            const quality = await resolveQuality(url, { Referer: originOf(url) + "/" });
            console.log(`[Vimeos] URL encontrada (${quality}): ${url.slice(0, 90)}`);
            return { url, quality, headers: { "User-Agent": USER_AGENT, Referer: originOf(url) + "/" } };
        }

        // 2. Legacy eval-packed jwplayer config.
        const unpacked = unpackPage(html);
        if (unpacked) {
            const url = hlsFromUnpacked(unpacked, originOf(embedUrl));
            if (url) {
                const quality = await resolveQuality(url, { Referer: originOf(url) + "/" });
                console.log(`[Vimeos] URL encontrada (${quality}): ${url.slice(0, 90)}`);
                return { url, quality, headers: { "User-Agent": USER_AGENT, Referer: originOf(url) + "/" } };
            }
        }

        // 3. Bare .m3u8 anywhere in the page.
        const bare = firstM3u8(html);
        if (bare) {
            const quality = await resolveQuality(bare, {});
            console.log(`[Vimeos] URL encontrada (${quality}): ${bare.slice(0, 90)}`);
            return { url: bare, quality, headers: { "User-Agent": USER_AGENT, Referer: originOf(bare) + "/" } };
        }

        console.log("[Vimeos] No se encontró URL");
        return null;
    } catch (e) {
        console.log(`[Vimeos] Error: ${e.message}`);
        return null;
    }
}

function base64Decode(value) {
    try {
        return typeof atob !== "undefined" ? atob(value) : Buffer.from(value, "base64").toString("utf8");
    } catch (e) {
        return null;
    }
}

// VOE's two-stage obfuscation: ROT-26-ish shift, then base64(+3 shift, reverse).
function voeDecode(encoded, keyArrayText) {
    try {
        const keys = keyArrayText
            .replace(/^\[|\]$/g, "")
            .split("','")
            .map(item => item.replace(/^'+|'+$/g, ""))
            .map(item => item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        let shifted = "";
        for (const ch of encoded) {
            let code = ch.charCodeAt(0);
            if (code > 64 && code < 91) code = (code - 52) % 26 + 65;
            else if (code > 96 && code < 123) code = (code - 84) % 26 + 97;
            shifted += String.fromCharCode(code);
        }
        for (const key of keys) shifted = shifted.replace(new RegExp(key, "g"), "_");
        shifted = shifted.split("_").join("");
        const decoded = base64Decode(shifted);
        if (!decoded) return null;
        let unshifted = "";
        for (let i = 0; i < decoded.length; i++) {
            unshifted += String.fromCharCode((decoded.charCodeAt(i) - 3 + 256) % 256);
        }
        const reversed = unshifted.split("").reverse().join("");
        const json = base64Decode(reversed);
        return json ? JSON.parse(json) : null;
    } catch (e) {
        console.log("[VOE] voeDecode error:", e.message);
        return null;
    }
}

async function resolveVoe(embedUrl) {
    try {
        console.log(`[VOE] Resolviendo: ${embedUrl}`);
        const fetchVoe = (url, referer) => fetch(url, {
            headers: Object.assign({ "User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }, referer ? { Referer: referer } : {}),
            redirect: "follow"
        });

        let res = await fetchVoe(embedUrl, embedUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let html = await res.text();

        if (/permanentToken/i.test(html)) {
            const redirect = html.match(/window\.location\.href\s*=\s*'([^']+)'/i);
            if (redirect) {
                console.log(`[VOE] Permanent token redirect -> ${redirect[1]}`);
                const next = await fetchVoe(redirect[1], embedUrl);
                if (next.ok) html = await next.text();
            }
        }

        const packed = html.match(/json">\s*\[\s*['"]([^'"]+)['"]\s*\]\s*<\/script>\s*<script[^>]*src=['"]([^'"]+)['"]/i);
        if (packed) {
            const encoded = packed[1];
            const loaderUrl = packed[2].startsWith("http") ? packed[2] : new URL(packed[2], embedUrl).href;
            console.log(`[VOE] Found encoded array + loader: ${loaderUrl}`);
            const loaderRes = await fetchVoe(loaderUrl, embedUrl);
            const loaderText = loaderRes.ok ? await loaderRes.text() : "";
            const keyArray = loaderText.match(/(\[(?:'[^']{1,10}'[\s,]*){4,12}\])/i) ||
                             loaderText.match(/(\[(?:"[^"]{1,10}"[,\s]*){4,12}\])/i);
            if (keyArray) {
                const data = voeDecode(encoded, keyArray[1]);
                const source = data && (data.source || data.direct_access_url);
                if (source) {
                    const quality = await resolveQuality(source, { Referer: embedUrl });
                    console.log(`[VOE] URL encontrada (${quality}): ${source.slice(0, 90)}`);
                    return { url: source, quality, headers: { "User-Agent": USER_AGENT, Referer: embedUrl } };
                }
            }
        }

        // Fallback: inline mp4/hls fields.
        const candidates = [];
        for (const re of [/(?:mp4|hls)'\s*:\s*'([^']+)'/gi, /(?:mp4|hls)"\s*:\s*"([^"]+)"/gi]) {
            let m;
            while ((m = re.exec(html)) !== null) candidates.push(m[1]);
        }
        for (let candidate of candidates) {
            if (!candidate) continue;
            if (candidate.startsWith("aHR0")) {
                try { candidate = atob(candidate); } catch (e) { /* keep raw */ }
            }
            const quality = await resolveQuality(candidate, { Referer: embedUrl });
            console.log(`[VOE] URL encontrada (${quality}): ${candidate.slice(0, 90)}`);
            return { url: candidate, quality, headers: { "User-Agent": USER_AGENT, Referer: embedUrl } };
        }
        console.log("[VOE] No se encontró URL");
        return null;
    } catch (e) {
        console.log(`[VOE] Error: ${e.message}`);
        return null;
    }
}

async function resolveGoodstream(embedUrl) {
    try {
        console.log(`[GoodStream] Resolviendo: ${embedUrl}`);
        const res = await fetch(embedUrl, {
            headers: {
                "User-Agent": USER_AGENT,
                Referer: "https://goodstream.one/",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
            },
            redirect: "follow"
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const match = html.match(/file:\s*"([^"]+)"/);
        if (!match) {
            console.log('[GoodStream] No se encontró patrón file:"..."');
            return null;
        }
        const url = match[1];
        const quality = qualityFromUrl(url);
        console.log(`[GoodStream] URL encontrada (${quality}): ${url.slice(0, 90)}`);
        return {
            url,
            quality,
            headers: { Referer: embedUrl, Origin: "https://goodstream.one", "User-Agent": USER_AGENT }
        };
    } catch (e) {
        console.log(`[GoodStream] Error: ${e.message}`);
        return null;
    }
}

const HLSWISH_HOST_MAP = { "hglink.to": "vibuxer.com" };

async function resolveHlswish(embedUrl) {
    try {
        let target = embedUrl;
        for (const [from, to] of Object.entries(HLSWISH_HOST_MAP)) {
            if (target.includes(from)) {
                target = target.replace(from, to);
                console.log(`[HLSWish] → Mapped to: ${target}`);
                break;
            }
        }
        const origin = (target.match(/^(https?:\/\/[^/]+)/) || [])[1] || "https://hlswish.com";
        console.log(`[HLSWish] Resolviendo: ${embedUrl}`);

        const res = await fetch(target, {
            headers: {
                "User-Agent": USER_AGENT,
                Referer: HOST + "/",
                Origin: HOST,
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
            },
            redirect: "follow"
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();

        const fileMatch = html.match(/file\s*:\s*["']([^"']+)["']/i);
        if (fileMatch) {
            let url = fileMatch[1];
            if (url.startsWith("/")) url = origin + url;
            if (url.includes("vibuxer.com/stream/")) {
                console.log(`[HLSWish] Siguiendo redirect: ${url.slice(0, 90)}`);
                try {
                    const finalUrl = (await fetch(url, { headers: { "User-Agent": USER_AGENT, Referer: origin + "/" }, redirect: "follow" })).url;
                    if (finalUrl && finalUrl.includes(".m3u8")) url = finalUrl;
                } catch (e) { /* keep original */ }
            }
            const quality = await resolveQuality(url, { "User-Agent": USER_AGENT, Referer: origin + "/" });
            console.log(`[HLSWish] URL encontrada (${quality}): ${url.slice(0, 90)}`);
            return { url, quality, headers: { "User-Agent": USER_AGENT, Referer: origin + "/" } };
        }

        const unpacked = unpackPage(html);
        if (unpacked) {
            const url = firstM3u8(unpacked);
            if (url) {
                const quality = await resolveQuality(url, { "User-Agent": USER_AGENT, Referer: origin + "/" });
                console.log(`[HLSWish] URL encontrada (${quality}): ${url.slice(0, 90)}`);
                return { url, quality, headers: { "User-Agent": USER_AGENT, Referer: origin + "/" } };
            }
        }

        const bare = html.match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i);
        if (bare) {
            const quality = await resolveQuality(bare[0], {});
            console.log(`[HLSWish] URL encontrada (${quality}): ${bare[0].slice(0, 90)}`);
            return { url: bare[0], quality, headers: { "User-Agent": USER_AGENT, Referer: origin + "/" } };
        }

        console.log("[HLSWish] No se encontró URL");
        return null;
    } catch (e) {
        console.log(`[HLSWish] Error: ${e.message}`);
        return null;
    }
}

const EMBED_RESOLVERS = {
    "vimeos.net": resolveVimeos,
    "vimeos.zip": resolveVimeos,
    "vimeos.sx": resolveVimeos,
    "vimeos.to": resolveVimeos,
    "goodstream.one": resolveGoodstream,
    "goodstream.co": resolveGoodstream,
    "hlswish.com": resolveHlswish,
    "streamwish.com": resolveHlswish,
    "streamwish.to": resolveHlswish,
    "strwish.com": resolveHlswish,
    "vibuxer.com": resolveHlswish,
    "voe.sx": resolveVoe
};

function resolverFor(embedUrl) {
    let host = "";
    try { host = new URL(embedUrl).hostname.toLowerCase(); } catch (e) { return null; }
    for (const [needle, resolver] of Object.entries(EMBED_RESOLVERS)) {
        if (host === needle || host.endsWith("." + needle)) return resolver;
    }
    return null;
}

function embedLabel(embedUrl) {
    const u = String(embedUrl || "").toLowerCase();
    if (u.includes("goodstream")) return "GoodStream";
    if (u.includes("hlswish") || u.includes("streamwish") || u.includes("vibuxer")) return "StreamWish";
    if (u.includes("voe")) return "VOE";
    if (u.includes("vimeos")) return "Vimeos";
    return "Online";
}

// The site exposes "https://hackstore.mx/wait/" ("Video en preparación") for
// posts that have no uploaded stream yet — never a media URL.
function isUsableEmbed(embedUrl) {
    if (!embedUrl || !/^https?:\/\//i.test(embedUrl)) return false;
    const lowered = embedUrl.toLowerCase();
    if (/hackstore\.mx\/wait/.test(lowered)) return false;
    if (/\/wait\/?($|\?)/.test(lowered)) return false;
    return !!resolverFor(embedUrl);
}

async function resolveEmbed(embed, postTitle) {
    const resolver = resolverFor(embed.url);
    if (!resolver) return null;
    console.log(`[Hackstore] Resolviendo: ${embed.url}`);
    const resolved = await resolver(embed.url);
    if (!resolved || !resolved.url) return null;
    const quality = resolved.quality || "HD";
    const server = embedLabel(embed.url);
    const lang = String(embed.lang || "Latino").trim() || "Latino";
    return {
        name: "Hackstore",
        title: `${quality} · ${lang} · ${server}`,
        quality,
        url: resolved.url,
        headers: resolved.headers || { "User-Agent": USER_AGENT }
    };
}

// ---------------------------------------------------------------------------
// HackStore /wp-api/v1 catalog
// ---------------------------------------------------------------------------

async function apiGet(path, params) {
    const query = new URLSearchParams(params || {}).toString();
    const url = `${API}${path}${query ? "?" + query : ""}`;
    try {
        const res = await fetch(url, { headers: API_HEADERS, redirect: "follow" });
        if (!res || !res.ok) {
            console.log(`[Hackstore] HTTP ${res && res.status} for ${url}`);
            return null;
        }
        return await res.json();
    } catch (e) {
        console.log(`[Hackstore] API error (${url}): ${e.message}`);
        return null;
    }
}

async function searchPosts(query) {
    const json = await apiGet("/search", { postType: "any", q: query, postsPerPage: "10" });
    if (!json) return [];
    if (json.error && json.message) {
        console.log(`[Hackstore] search "${query}": ${json.message}`);
        return [];
    }
    const posts = json.data && Array.isArray(json.data.posts) ? json.data.posts : [];
    return posts.filter(p => p && p._id !== undefined && p._id !== null);
}

async function getTMDBInfo(id, type) {
    const titles = new Set();
    let year = "";
    for (const lang of ["es-MX", "es-ES", "en-US"]) {
        try {
            const kind = type === "movie" ? "movie" : "tv";
            const url = `https://api.themoviedb.org/3/${kind}/${id}?api_key=439c478a771f35c05022f9feabcca01c&language=${lang}`;
            const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } }).then(r => r.json());
            if (!res || res.success === false) continue;
            const title = type === "movie" ? res.title : res.name;
            const original = type === "movie" ? res.original_title : res.original_name;
            if (title) titles.add(title);
            if (original) titles.add(original);
            if (!year) year = (res.release_date || res.first_air_date || "").substring(0, 4);
        } catch (e) {
            console.log(`[Hackstore] TMDB error (${lang}): ${e.message}`);
        }
    }
    if (!titles.size) return null;
    const list = Array.from(titles);
    return {
        id: Number(id),
        titles: list,
        titlesNorm: list.map(normalizeTitle).filter(Boolean),
        year
    };
}

function postYear(post) {
    const fromDate = String(post.release_date || "").match(/(\d{4})/);
    if (fromDate) return parseInt(fromDate[1], 10);
    const fromTitle = String(post.title || "").match(/\((\d{4})\)/);
    return fromTitle ? parseInt(fromTitle[1], 10) : 0;
}

function scorePost(post, info, wantedType) {
    const postType = String(post.type || "");
    const isEpisode = postType === "episodes";
    if (!isEpisode && postType && postType !== wantedType) return -1;
    if (isEpisode && wantedType !== "tvshows") return -1;

    let score = 0;
    if (postType === wantedType) score += 60;

    const title = normalizeTitle(post.title);
    if (!title) return -1;
    const exact = info.titlesNorm.includes(title);
    const loose = info.titlesNorm.some(t => t.length >= 3 && (title.includes(t) || t.includes(title)));
    if (exact) score += 60;
    else if (loose) score += 20;
    else return -1;

    const year = postYear(post);
    const wantedYear = Number(info.year) || 0;
    if (year && wantedYear) {
        const delta = Math.abs(year - wantedYear);
        if (delta === 0) score += 30;
        else if (delta <= 1) score += 10;
        else if (delta > 2) score -= 25;
    }
    return score;
}

async function findPosts(info, wantedType) {
    const queries = [];
    for (const title of info.titles) {
        const full = String(title || "").trim();
        if (full.length >= 3) queries.push(full);
        const short = full.split(/\s+/).filter(w => w.length > 1).slice(0, 3).join(" ");
        if (short.length >= 3 && short !== full) queries.push(short);
    }
    const seen = new Set();
    const scored = [];
    for (const query of Array.from(new Set(queries)).slice(0, 5)) {
        const posts = await searchPosts(query);
        if (posts.length) console.log(`[Hackstore] search "${query}" -> ${posts.length} post(s)`);
        for (const post of posts) {
            const key = `${post.type}|${post._id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const score = scorePost(post, info, wantedType);
            if (score > 0) scored.push({ post, score });
        }
        if (scored.some(s => s.score >= 120)) break;
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map(s => s.post);
}

async function getEpisodeList(seriesId, season) {
    const params = { _id: String(seriesId), page: "1", postsPerPage: "30" };
    if (season !== null && season !== undefined && season !== "") params.season = String(season);
    const json = await apiGet("/single/episodes/list", params);
    const data = (json && json.data) || {};
    return {
        posts: Array.isArray(data.posts) ? data.posts : [],
        seasons: Array.isArray(data.seasons) ? data.seasons : []
    };
}

async function findEpisodeId(seriesId, season, episode) {
    const wantedSeason = parseInt(season, 10);
    const wantedEpisode = parseInt(episode, 10);
    const matchEpisode = (post) =>
        parseInt(post.season_number, 10) === wantedSeason &&
        parseInt(post.episode_number, 10) === wantedEpisode;

    const primary = await getEpisodeList(seriesId, wantedSeason);
    let hit = primary.posts.find(matchEpisode);
    if (hit) return hit._id;

    // Season numbering may differ — walk the seasons the API reports.
    const seasonNumbers = new Set(primary.seasons.map(v => parseInt(v, 10)).filter(n => !isNaN(n) && n !== wantedSeason));
    for (const seasonNo of seasonNumbers) {
        const list = await getEpisodeList(seriesId, seasonNo);
        hit = list.posts.find(matchEpisode);
        if (hit) {
            console.log(`[Hackstore] Episode found under season ${seasonNo} instead of ${wantedSeason}`);
            return hit._id;
        }
    }
    // Last resort: unpaginated series-wide episode list.
    const all = await getEpisodeList(seriesId);
    hit = all.posts.find(matchEpisode);
    return hit ? hit._id : null;
}

async function playerEmbeds(postId) {
    const json = await apiGet("/player", { postId: String(postId), demo: "0" });
    if (!json) return [];
    const data = json.data || {};
    if (data.error) {
        console.log(`[Hackstore] player: ${data.message || "error"}`);
        return [];
    }
    return Array.isArray(data.embeds) ? data.embeds : [];
}

// ---------------------------------------------------------------------------
// getStreams — public entrypoint
// ---------------------------------------------------------------------------

async function getStreams(id, type, season, episode) {
    const started = Date.now();
    console.log(`[Hackstore] Buscando TMDB ${id} (${type})` + (type === "tv" ? ` S${season}E${episode}` : ""));

    const info = await getTMDBInfo(id, type);
    if (!info) {
        console.log("[Hackstore] No TMDB info.");
        return [];
    }

    const wantedType = type === "tv" ? "tvshows" : "movies";
    const posts = await findPosts(info, wantedType);
    if (!posts.length) {
        console.log("[Hackstore] No catalog match on hackstore.mx.");
        return [];
    }
    console.log(`[Hackstore] ${posts.length} candidate(s); best: "${posts[0].title}" (${posts[0].type}/${posts[0]._id})`);

    const streams = [];
    for (const post of posts.slice(0, 3)) {
        console.log(`[Hackstore] Trying "${post.title}" (${post.type}/${post._id})`);

        let targetId = post._id;
        if (wantedType === "tvshows") {
            targetId = await findEpisodeId(post._id, season, episode);
            if (!targetId) {
                console.log(`[Hackstore] S${season}E${episode} not found for "${post.title}"`);
                continue;
            }
            console.log(`[Hackstore] Episode post ID: ${targetId}`);
        }

        const embeds = await playerEmbeds(targetId);
        const usable = embeds
            .map(embed => Object.assign({}, embed, {
                url: typeof embed.url === "string" ? embed.url.replace(/\\\//g, "/") : embed.url
            }))
            .filter(embed => isUsableEmbed(embed.url));

        if (!usable.length) {
            console.log(`[Hackstore] No resolvable embeds (${embeds.length} raw)`);
            continue;
        }
        console.log(`[Hackstore] Embeds resolubles: ${usable.length}/${embeds.length}`);

        const settled = await Promise.allSettled(usable.map(embed => resolveEmbed(embed, post.title)));
        for (const result of settled) {
            if (result.status === "fulfilled" && result.value && result.value.url) {
                streams.push(result.value);
            }
        }
        if (streams.length) break;
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(2);
    if (streams.length) console.log(`[Hackstore] ✓ ${streams.length} streams en ${seconds}s`);
    else console.log(`[Hackstore] ✗ Sin streams (${seconds}s)`);
    return streams;
}

module.exports = { getStreams };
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
