// --- local helper modules inlined (Nuvio QuickJS only resolves cheerio / crypto-js) ---
var __localModule = (function () {
  var __defs = {};
  function __localModule(name) { return __defs[name]; }
  function __define(name, factory) {
    var mod = { exports: {} };
    factory(mod, mod.exports);
    __defs[name] = mod.exports;
  }
  __define("stream_labels.js", function (module, exports) {
/**
 * stream_labels.js — Rich stream metadata parser for Latinuvio V2
 *
 * Parses video URLs and stream metadata to produce premium two-line labels
 * showing codec, audio, HDR, source, bit depth, and more.
 *
 * Integration point: call buildStreamLabel(stream, providerName) where
 * the stream object has { url, quality, serverName/serverLabel, lang/language }.
 */

// ── Quality weight map for Nuvio's built-in sorter ──
var Q_WEIGHTS = {
  '4K': 100, '2160p': 95, '1440p': 85, '1080p': 80,
  '720p': 70, '480p': 60, '360p': 50, 'Auto': 30, 'HD': 40, 'Unknown': 0
};

// ── URL-based metadata extraction ──

function parseQuality(url, fallback) {
  var t = (url || '').toLowerCase();
  if (/2160|4k|uhd/i.test(t)) return '2160p';
  if (/1440|2k/i.test(t)) return '1440p';
  if (/1080/i.test(t)) return '1080p';
  if (/720/i.test(t)) return '720p';
  if (/480/i.test(t)) return '480p';
  if (/360/i.test(t)) return '360p';
  return fallback || 'HD';
}

function parseCodec(url, text) {
  var t = ((text || '') + ' ' + (url || '')).toLowerCase();
  if (/av1/i.test(t)) return 'AV1';
  if (/hevc|x265|h\.?265/i.test(t)) return 'x265';
  if (/x264|h\.?264/i.test(t)) return 'H.264';
  if (/vp9/i.test(t)) return 'VP9';
  return '';
}

function parseAudio(text) {
  var t = (text || '').toLowerCase();
  if (/dolby\s*atmos|atmos/i.test(t)) return 'Atmos';
  if (/truehd/i.test(t)) {
    var ch = t.match(/truehd\s*(7\.1|5\.1)/i);
    return 'TrueHD' + (ch ? ' ' + ch[1] : '');
  }
  if (/dts[\s.-]?hd/i.test(t)) return 'DTS-HD';
  if (/dts[\s.-]?x/i.test(t)) return 'DTS:X';
  if (/dts/i.test(t)) return 'DTS';
  if (/ddp|eac3|e-ac3/i.test(t)) {
    var ch2 = t.match(/(7\.1|5\.1|2\.0)/);
    return 'EAC3' + (ch2 ? ' ' + ch2[1] : '');
  }
  if (/dd\s*5\.1|ac3\s*5\.1|dolby\s*digital|dolby\s*5/i.test(t)) return 'DD 5.1';
  if (/dd\s*2\.0|ac3\s*2\.0/i.test(t)) return 'DD 2.0';
  if (/aac/i.test(t)) {
    var ch3 = t.match(/(7\.1|5\.1|2\.0)/);
    return 'AAC' + (ch3 ? ' ' + ch3[1] : '');
  }
  if (/opus/i.test(t)) return 'Opus';
  if (/mp3|mpeg/i.test(t)) return 'MP3';
  return '';
}

function parseHDR(text) {
  var t = (text || '').toLowerCase();
  if (/dolby\s*vision|dovi/i.test(t)) return 'DV';
  if (/hdr10\+/i.test(t)) return 'HDR10+';
  if (/hdr10/i.test(t)) return 'HDR10';
  if (/hdr/i.test(t)) return 'HDR';
  if (/sdr/i.test(t)) return 'SDR';
  if (/10[\s.-]?bit|hi10/i.test(t)) return '10-bit';
  return '';
}

function parseSource(text) {
  var t = (text || '').toLowerCase();
  if (/web[\s.-]?dl|webdl/i.test(t)) return 'WEB-DL';
  if (/webrip/i.test(t)) return 'WEBRip';
  if (/blu[\s.-]?ray|bluray|bdrip|brrip/i.test(t)) return 'BluRay';
  if (/hdrip/i.test(t)) return 'HDRip';
  if (/hdtv/i.test(t)) return 'HDTV';
  if (/dvdrip/i.test(t)) return 'DVDRip';
  if (/camrip|cam\b/i.test(t)) return 'CAM';
  if (/ts\b|telesync/i.test(t)) return 'TS';
  return '';
}

function parseSize(text) {
  var m = (text || '').match(/\[?([\d.]+)\s*(GB|MB|gb|mb)\]?/i);
  if (!m) return '';
  return parseFloat(m[1]).toFixed(1) + ' ' + m[2].toUpperCase();
}

function parseLanguage(text) {
  var t = (text || '').toLowerCase();
  var langs = [];
  if (/latino|español\s*latino|esp\s*lat|audio\s*latino/i.test(t)) langs.push('Latino');
  else if (/castellano|español|spanish|espa/i.test(t)) langs.push('Castellano');
  if (/subtitulado|vose|sub\b/i.test(t) && !/dub/i.test(t)) langs.push('Subtitulado');
  if (/english|inglés|eng\b/i.test(t)) langs.push('English');
  if (/dual\s*audio/i.test(t)) langs = ['Dual Audio'];
  if (/multi\s*audio/i.test(t)) langs = ['Multi Audio'];
  return langs;
}

function parseService(text) {
  var t = (text || '').toLowerCase();
  if (/netflix|nf\b/i.test(t)) return 'Netflix';
  if (/amazon|amzn|prime\s*video/i.test(t)) return 'Prime Video';
  if (/disney\+|disney\s*plus/i.test(t)) return 'Disney+';
  if (/apple\s*tv\+?|aptv/i.test(t)) return 'Apple TV+';
  if (/hbo\s*max/i.test(t)) return 'Max';
  if (/\bhbo\b/i.test(t)) return 'HBO';
  if (/hulu/i.test(t)) return 'Hulu';
  if (/paramount\+?/i.test(t)) return 'Paramount+';
  if (/peacock/i.test(t)) return 'Peacock';
  return '';
}

function parseIMAX(text) {
  return /\bimax\b/i.test(text || '') ? 'IMAX' : '';
}

function parseFPS(text) {
  var m = (text || '').match(/\b(60|50|30|25|24)\s*fps\b/i);
  return m ? m[1] + 'FPS' : '';
}

function parseHost(url, server) {
  var u = (url || '').toLowerCase();
  var s = (server || '').toLowerCase();
  if (/goodstream|gs\.one/i.test(u + s)) return 'GoodStream';
  if (/vimeos|vms\.sh/i.test(u + s)) return 'Vimeos';
  if (/streamwish|hlswish|hglink|embedwish|awish|strwish|wishfast|dwish|filelions|wishembed/i.test(u + s)) return 'StreamWish';
  if (/filemoon|moonalu|moonembed|bysedikamoum|fmoon/i.test(u + s)) return 'Filemoon';
  if (/vidhide|vidhidepro|vidhidevip|vadisov|vaiditv|vhaudm|dintezuvio|vedonm/i.test(u + s)) return 'VidHide';
  if (/voe\.sx|voe-sx|voex|marissashare|cloudwindow/i.test(u + s)) return 'VOE';
  if (/doodstream|dood\.|ds2video/i.test(u + s)) return 'DoodStream';
  if (/uqload/i.test(u + s)) return 'Uqload';
  if (/ok\.ru|okru/i.test(u + s)) return 'OK.ru';
  if (/pixeldrain/i.test(u + s)) return 'Pixeldrain';
  return s || server || '';
}

// ── Label builder ──

function buildStreamLabel(stream, providerName) {
  var url = stream.url || '';
  var quality = stream.quality || parseQuality(url, 'HD');
  var server = stream.serverName || stream.serverLabel || stream.servername || '';
  var language = stream.lang || stream.language || stream.audio || '';
  var rawText = stream.rawText || stream.description || stream.label || '';
  var combined = url + ' ' + rawText + ' ' + (server || '');
  var isReal = stream.isReal === true;
  var isVerified = stream.verified === true;
  var checkMark = isReal ? ' \u2705' : '';

  // Parse metadata
  var codec = parseCodec(url, combined);
  var audio = parseAudio(combined);
  var hdr = parseHDR(combined);
  var source = parseSource(combined);
  var size = parseSize(combined);
  var imax = parseIMAX(combined);
  var fps = parseFPS(combined);
  var service = parseService(combined);
  var host = parseHost(url, server);
  var langs = parseLanguage(language || combined);

  // Both lines actually empty means we fall back
  if (!langs.length) langs = ['Latino'];

  // ── Build line 1 (name): Provider • Quality • IMAX • Service ──
  var nameParts = [providerName, quality.toUpperCase()];
  if (imax) nameParts.push(imax);
  if (service) nameParts.push(service);
  if (host) nameParts.push(host);
  var name = nameParts.join(' • ') + checkMark;

  // ── Build line 2 (title): multi-line with metadata ──
  var line1Parts = [];
  if (langs.length) line1Parts.push(langs.join(' • '));
  if (size) line1Parts.push(size);
  var line1 = line1Parts.join(' • ');

  var line2Parts = [];
  if (source) line2Parts.push(source);
  if (codec) line2Parts.push(codec);
  if (hdr) line2Parts.push(hdr);
  if (audio) line2Parts.push(audio);
  if (fps) line2Parts.push(fps);
  var line2 = line2Parts.join(' • ');

  var title;
  if (line1 && line2) title = line1 + '\n' + line2;
  else if (line1) title = line1;
  else if (line2) title = line2;
  else title = langs.join(' • ') + ' - ' + (host || server || 'Server');

  // Quality weight for Nuvio's sorter
  var qNorm = quality.toLowerCase().replace(/p$/i, '');
  var resWeight = Q_WEIGHTS[quality] || Q_WEIGHTS['HD'];

  return {
    name: name,
    title: title,
    quality: quality,
    _resWeight: resWeight,
    _sizeWeight: size ? parseFloat(size) * (size.toUpperCase().includes('GB') ? 1024 : 1) : 0
  };
}

// Export for CommonJS environments
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    buildStreamLabel: buildStreamLabel,
    parseQuality: parseQuality,
    parseCodec: parseCodec,
    parseAudio: parseAudio,
    parseHDR: parseHDR,
    parseSource: parseSource,
    parseSize: parseSize,
    parseLanguage: parseLanguage,
    parseService: parseService,
    Q_WEIGHTS: Q_WEIGHTS
  };
}

  });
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
 * EntrePeliculasySeries provider
 * Source site: https://entrepeliculasyseries.nz/
 *
 * Architecture:
 *  1. TMDB lookup → collect ES/EN title variants
 *  2. Search site via /search?s= (HTML scrape of <article> cards)
 *  3. Determine movie slug → /pelicula/<slug>  or  TV slug → /serie/<slug>
 *  4. For TV: parse season tabs → navigate to /serie/<slug>/temporada/<s>/capitulo/<e>
 *  5. Fetch /vidurl/<imdb-id>-<SxEE>/  embed page
 *  6. Solve Proof-of-Work (SHA-256 hashcash, difficulty 3) to derive AES key
 *  7. Decrypt each sortedEmbed.link via AES-CBC → real embed URL
 *  8. Route each embed URL through our resolver stack
 *
 * Supports: movies, TV shows
 */
var streamLabels = (function(){try{return __localModule("stream_labels.js")}catch(e){return null}})();
var buildStreamLabel = streamLabels ? streamLabels.buildStreamLabel : function(s,pn) {
 var q = s.quality||"HD", sr = s.serverName||s.serverLabel||s.servername||"";
 var l = s.lang||s.language||s.audio||"Latino", r = s.isReal===true;
 return {name: pn+" - "+q+(r?" ✅":""), title: l+" - "+sr, quality: q, _resWeight:0, _sizeWeight:0};
};

const CryptoJS = require("crypto-js");

const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
const HOST        = "https://entrepeliculasyseries.nz";
const USER_AGENT  = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "es-MX,es-US;q=0.9,es;q=0.8,en-US;q=0.7,en;q=0.6",
    "Referer": HOST + "/",
    "Connection": "keep-alive"
};

// ---------------------------------------------------------------------------
// Title utilities
// ---------------------------------------------------------------------------

function cleanTitle(title) {
    if (!title) return "";
    return title
        .toLowerCase()
        .replace(/\(.*?\)/g, "")
        .replace(/\[.*?\]/g, "")
        .replace(/:\s*.*?$/g, "")
        .replace(/[-_]/g, " ")
        .replace(/[^a-zA-Z0-9\sáéíóúÁÉÍÓÚñÑ]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function getSearchQuery(title) {
    if (!title) return "";
    let q = title.split(":")[0];
    q = q.replace(/\(.*?\)/g, "").replace(/\[.*?\]/g, "");
    q = q.replace(/[^a-zA-Z0-9\s\-áéíóúÁÉÍÓÚñÑ]/g, "");
    return q.replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// TMDB
// ---------------------------------------------------------------------------

async function getTMDBInfo(id, type) {
    const titles = new Set();
    let year = "";
    let imdbId = "";
    const languages = ["es-MX", "es-ES", "en-US"];

    for (const lang of languages) {
        try {
            const url = `https://api.themoviedb.org/3/${type}/${id}?api_key=${TMDB_API_KEY}&language=${lang}`;
            const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } }).then(r => r.json());
            const title = type === "movie" ? res.title : res.name;
            const original = type === "movie" ? res.original_title : res.original_name;
            if (title) titles.add(title);
            if (original) titles.add(original);
            if (!year) year = (res.release_date || res.first_air_date || "").substring(0, 4);
        } catch (e) {
            console.log(`[EntrePeliculas] TMDB Error (${lang}): ${e.message}`);
        }
    }

    // Get external IDs (for IMDB id used by vidurl)
    try {
        const extUrl = `https://api.themoviedb.org/3/${type}/${id}/external_ids?api_key=${TMDB_API_KEY}`;
        const extRes = await fetch(extUrl, { headers: { "User-Agent": USER_AGENT } }).then(r => r.json());
        imdbId = extRes.imdb_id || "";
    } catch (e) {}

    return titles.size > 0 ? { titles: Array.from(titles), year, imdbId } : null;
}

// ---------------------------------------------------------------------------
// HTML scraping helpers
// ---------------------------------------------------------------------------

function decodeHtmlEntities(str) {
    if (!str) return "";
    return str
        .replace(/&amp;/g, "&")
        .replace(/&#039;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#8211;/g, "–")
        .replace(/&#8217;/g, "'")
        .replace(/&#8230;/g, "…")
        .replace(/&nbsp;/g, " ");
}

async function localFetch(url, options = {}) {
    const timeout = (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function')
        ? AbortSignal.timeout(15000) : undefined;
    const res = await fetch(url, {
        method: options.method || 'GET',
        headers: Object.assign({}, HEADERS, options.headers || {}),
        redirect: 'follow',
        signal: timeout,
    });
    const text = await res.text();
    return { ok: res.status < 400, status: res.status, text: () => Promise.resolve(text) };
}

async function fetchPage(url, extraHeaders = {}) {
    try {
        const res = await localFetch(url, { headers: extraHeaders });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
    } catch (e) {
        console.log(`[EntrePeliculas] Fetch error ${url}: ${e.message}`);
        return "";
    }
}

// ---------------------------------------------------------------------------
// Search: HTML scrape of /search?s=<query>
// ---------------------------------------------------------------------------

async function searchSite(query, type) {
    const url = `${HOST}/search?s=${encodeURIComponent(query)}`;
    console.log(`[EntrePeliculas] Searching: ${url}`);
    const html = await fetchPage(url);
    if (!html) return [];

    const clean = html.replace(/\n|\r|\t|\s{2}/g, "");
    const articles = [...clean.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/g)];

    const results = [];
    for (const art of articles) {
        const content = art[0];

        // URL → determines type (movie vs tvshow)
        const hrefMatch = content.match(/href="([^"]+\/(?:pelicula|serie)\/[^"]+)"/);
        if (!hrefMatch) continue;
        let itemUrl = hrefMatch[1];
        if (itemUrl.startsWith("/")) itemUrl = HOST + itemUrl;

        const isMovie = itemUrl.includes("/pelicula/");
        const isTv    = itemUrl.includes("/serie/");
        if (!isMovie && !isTv) continue;

        // Filter by requested type
        if (type === "movie" && !isMovie) continue;
        if (type === "tv"    && !isTv) continue;

        // Title
        const titleMatch = content.match(/alt="([^"]+)"/) || content.match(/<h2 class="title">(.*?)<\/h2>/);
        let title = titleMatch ? titleMatch[1] : "";
        title = decodeHtmlEntities(title)
            .replace(/Ver\s+/, "")
            .replace(/online en HD/i, "")
            .replace(/- Película completa/i, "")
            .replace(/- Serie completa/i, "")
            .replace(/\(\d{4}\)/g, "")
            .trim();

        // Year
        const yearMatch = content.match(/<span class="tag">(\d{4})<\/span>/);
        const year = yearMatch ? yearMatch[1] : "";

        // Slug (last path segment)
        const slug = itemUrl.split("/").filter(Boolean).pop();

        results.push({ title, url: itemUrl, slug, year, type: isMovie ? "movie" : "tv" });
    }

    return results;
}

// ---------------------------------------------------------------------------
// Season / Episode navigation (HTML scrape)
// ---------------------------------------------------------------------------

async function getEpisodeUrl(serieSlug, season, episode) {
    const serieUrl = `${HOST}/serie/${serieSlug}`;
    console.log(`[EntrePeliculas] Fetching serie page: ${serieUrl}`);
    const html = await fetchPage(serieUrl);
    if (!html) return null;

    const clean = html.replace(/\n|\r|\t|\s{2}/g, "");

    // Season tabs: id="season-tab-N" where N is 0-indexed
    // Find the tab whose label is "Temporada <season>"
    const seasonTabPattern = /id="season-tab-(\d+)"[^>]*>\s*Temporada\s*(\d+)\s*<\/button>/g;
    let seasonIdx = null;
    for (const m of clean.matchAll(seasonTabPattern)) {
        if (parseInt(m[2]) === parseInt(season)) {
            seasonIdx = m[1]; // 0-indexed tab id
            break;
        }
    }

    if (seasonIdx === null) {
        console.log(`[EntrePeliculas] Season ${season} tab not found`);
        return null;
    }

    // Episode cards within that season block: id="season-<seasonIdx>"
    const seasonBlockRx = new RegExp('id="season-' + seasonIdx + '"([\\s\\S]*?)</div></div>');
    const seasonBlock = clean.match(seasonBlockRx);
    if (!seasonBlock) {
        console.log(`[EntrePeliculas] Season block ${seasonIdx} not found in HTML`);
        return null;
    }

    // Each episode card: <div class="episode-card"><a href="..."><div>Episodio N</div></a>
    const epCards = [...seasonBlock[0].matchAll(/<div class="episode-card">[\s\S]*?href="([^"]+)"[\s\S]*?<div>([\s\S]*?)<\/div>[\s\S]*?<\/a>/g)];

    for (const ep of epCards) {
        const epHref = ep[1];
        const epLabel = ep[2].replace(/Episodio\s*/i, "").trim();
        if (parseInt(epLabel) === parseInt(episode)) {
            let epUrl = epHref.startsWith("http") ? epHref : HOST + epHref;
            console.log(`[EntrePeliculas] Matched S${season}E${episode}: ${epUrl}`);
            return epUrl;
        }
    }

    console.log(`[EntrePeliculas] Episode ${episode} not found in season ${season}`);
    return null;
}

// ---------------------------------------------------------------------------
// /vidurl/ page: extract PoW params + encrypted dataLink
// ---------------------------------------------------------------------------

async function getVidurlPage(vidurlPath) {
    const url = HOST + vidurlPath;
    console.log(`[EntrePeliculas] Fetching vidurl: ${url}`);
    const html = await fetchPage(url);
    if (!html) return null;

    // Extract the large inline script
    const scripts = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)];
    const bigScript = scripts.find(m => m[1].length > 5000);
    if (!bigScript) { console.log("[EntrePeliculas] No big inline script found"); return null; }

    const s = bigScript[1];

    // 2026-12: the page (now an embed69 player) derives the link key from
    // LINK_CHALLENGE + LINK_SALT — SHA-256 of the concatenation, no PoW nonce.
    // Keep the old POW_* + nonce path as a fallback.
    let challenge = null, difficulty = 0, salt = null, directKey = null;
    const linkChalM = s.match(/LINK_CHALLENGE\s*=\s*['"]([^'"]+)['"]/);
    const linkSaltM = s.match(/LINK_SALT\s*=\s*['"]([^'"]+)['"]/);
    if (linkChalM && linkSaltM) {
        directKey = CryptoJS.SHA256(linkChalM[1] + linkSaltM[1]);
    } else {
        const challengeM = s.match(/const POW_CHALLENGE\s*=\s*'([^']+)'/);
        const difficultyM = s.match(/const POW_DIFFICULTY\s*=\s*(\d+)/);
        const saltM       = s.match(/const POW_SALT\s*=\s*'([^']+)'/);
        if (!challengeM || !difficultyM || !saltM) {
            console.log("[EntrePeliculas] PoW params not found in script");
            return null;
        }
        challenge  = challengeM[1];
        difficulty = parseInt(difficultyM[1]);
        salt       = saltM[1];
    }

    // dataLink JSON array — the encrypted embed list
    const dataLinkM = s.match(/(?:const|let)\s+dataLink\s*=\s*(\[[\s\S]*?\]);/);
    if (!dataLinkM) { console.log("[EntrePeliculas] dataLink not found"); return null; }

    let dataLink;
    try {
        dataLink = JSON.parse(dataLinkM[1]);
    } catch (e) {
        console.log("[EntrePeliculas] dataLink JSON parse error:", e.message);
        return null;
    }

    return { challenge, difficulty, salt, dataLink, directKey };
}

// ---------------------------------------------------------------------------
// Proof-of-Work solver (SHA-256 hashcash)
// challenge + nonce → SHA256 must start with "0".repeat(difficulty)
// AES key = SHA256(challenge + nonce + salt)  [raw 32 bytes]
// ---------------------------------------------------------------------------

async function solvePoW(challenge, difficulty, salt) {
    const prefix = "0".repeat(difficulty);
    let nonce = 0;
    console.log(`[EntrePeliculas] Solving PoW (difficulty=${difficulty})...`);

    while (true) {
        const hash = CryptoJS.SHA256(challenge + nonce).toString(CryptoJS.enc.Hex);

        if (hash.startsWith(prefix)) {
            console.log(`[EntrePeliculas] PoW solved at nonce=${nonce}, hash=${hash.substring(0, 16)}...`);
            // Derive AES key from challenge + nonce + salt
            const aesKey = CryptoJS.SHA256(challenge + nonce + salt);
            return aesKey;
        }
        nonce++;
        // Safety: give up after 10M iterations (difficulty 3 usually solves in ~4096)
        if (nonce > 10_000_000) {
            console.log("[EntrePeliculas] PoW solving timed out");
            return null;
        }
    }
}

// ---------------------------------------------------------------------------
// AES-CBC decrypt: IV = first 16 bytes, ciphertext = remaining bytes
// ---------------------------------------------------------------------------

function aesDecrypt(encryptedBase64, aesKey) {
    try {
        const raw = CryptoJS.enc.Base64.parse(encryptedBase64);
        const iv = CryptoJS.lib.WordArray.create(raw.words.slice(0, 4), 16);
        const ciphertext = CryptoJS.lib.WordArray.create(raw.words.slice(4), raw.sigBytes - 16);
        const dec = CryptoJS.AES.decrypt({ ciphertext: ciphertext }, aesKey, {
            iv: iv,
            mode: CryptoJS.mode.CBC,
            padding: CryptoJS.pad.Pkcs7,
        });
        const text = dec.toString(CryptoJS.enc.Utf8);
        return text || null;
    } catch (e) {
        return null;
    }
}

// ---------------------------------------------------------------------------
// Embed resolvers (shared stack — StreamWish, VidHide, Vimeos, GoodStream, VOE)
// ---------------------------------------------------------------------------

const MIRRORS = {
    STREAMWISH: ["hlswish", "streamwish", "hglink", "hglamioz", "audinifer",
                 "embedwish", "awish", "dwish", "strwish", "wishembed", "wishfast", "hanerix",
                 "sfastwish", "jodwish", "swhoi", "swdyu", "playerwish"],
    VIDHIDE:    ["vidhide", "minochinos", "vadisov", "vaiditv", "amusemre",
                 "callistanise", "vhaudm", "mdfury", "dintezuvio", "acek-cdn",
                 "vedonm", "vidhidepro", "vidhidevip", "masukestin", "filelions"],
    FILEMOON:   ["filemoon", "moonalu", "moonembed", "bysedikamoum", "r66nv9ed",
                 "398fitus", "bysejikuar", "fmoon"],
    VOE:        ["voe.sx", "voe-sx", "voex.sx", "marissashare", "cloudwindow",
                 "marissasharecareer"],
    DOODSTREAM: ["doodstream", "dood.", "d000d", "d0000d", "doodapi", "d0o0d",
                 "do0od", "dooodster", "do7go", "ds2play", "ds2video"],
    STREAMTAPE: ["streamtape"],
};

function isMirror(url, group) {
    const u = (url || "").toLowerCase();
    return (MIRRORS[group] || []).some(m => u.includes(m));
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

function evalUnpack(script) {
    try {
        const m = script.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]*?\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
        if (!m) return null;
        return unpackEval(m[1], parseInt(m[2]), m[4].split("|"));
    } catch { return null; }
}

function localAtob(input) {
    if (!input) return "";
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
    let str = String(input).replace(/=+$/, "").replace(/[\s\n\r\t]/g, "");
    let output = "";
    if (str.length % 4 === 1) return "";
    for (let bc = 0, bs, buffer, idx = 0; (buffer = str.charAt(idx++)); ~buffer && (bs = bc % 4 ? bs * 64 + buffer : buffer, bc++ % 4) ? (output += String.fromCharCode(255 & (bs >> (-2 * bc & 6)))) : 0) {
        buffer = chars.indexOf(buffer);
    }
    return output;
}

async function resolveStreamwish(embedUrl) {
    try {
        const rawId = embedUrl.split("/").pop().replace(/\.html$/, "");
        const mirrors = [
            `https://hanerix.com/e/${rawId}`,
            `https://embedwish.com/e/${rawId}`,
            `https://hglink.to/e/${rawId}`,
            `https://streamwish.to/e/${rawId}`,
            `https://awish.pro/e/${rawId}`,
            `https://strwish.com/e/${rawId}`,
            `https://wishfast.top/e/${rawId}`,
            `https://sfastwish.com/e/${rawId}`,
            embedUrl,
        ];
        const result = await new Promise((resolve) => {
            let resolved = false;
            let pending = mirrors.length;
            mirrors.forEach(async (mirror) => {
                try {
                    const mirrorOrigin = new URL(mirror).origin;
                    const resp = await fetch(mirror, { headers: { "Referer": mirror, "User-Agent": USER_AGENT } });
                    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                    const html = await resp.text();
                    if (html.includes("__vite_is_modern_browser") || html.length < 500) throw new Error("SPA page");
                    let m3u8Url = null;
                    const hashMatch = html.match(/[0-9a-f]{32}/i);
                    if (hashMatch) {
                        const dlUrl = `${mirrorOrigin}/dl?op=view&file_code=${rawId}&hash=${hashMatch[0]}&embed=1&referer=&adb=1&hls4=1`;
                        const dlResp = await fetch(dlUrl, { headers: { "User-Agent": USER_AGENT, "Referer": mirror, "X-Requested-With": "XMLHttpRequest" } });
                        if (dlResp.ok) {
                            const dlText = await dlResp.text();
                            const m = dlText.match(/https?:\/\/[^\s"']+\.m3u8[^\s"']*/);
                            if (m) m3u8Url = m[0];
                        }
                    }
                    if (!m3u8Url) {
                        const fileMatch = html.match(/file\s*:\s*["']([^"']+)["']/i);
                        if (fileMatch) m3u8Url = fileMatch[1];
                    }
                    if (!m3u8Url) {
                        const bare = html.match(/https?:\/\/[^\s"'\\]+\.m3u8[^\s"'\\]*/i);
                        if (bare) m3u8Url = bare[0];
                    }
                    if (m3u8Url && !resolved) {
                        resolved = true;
                        m3u8Url = m3u8Url.replace(/\\/g, "");
                        if (m3u8Url.startsWith("/")) m3u8Url = mirrorOrigin + m3u8Url;
                        resolve({ url: m3u8Url, mirror });
                    }
                } catch (e) {
                } finally {
                    pending--;
                    if (pending === 0 && !resolved) resolve(null);
                }
            });
            setTimeout(() => { if (!resolved) { resolved = true; resolve(null); } }, 5000);
        });
        if (!result) return null;
        return {
            url: result.url,
            server: "StreamWish",
            quality: "1080p",
            headers: { "Referer": result.mirror, "Origin": new URL(result.mirror).origin, "User-Agent": USER_AGENT }
        };
    } catch (e) { return null; }
}

async function resolveVidhide(embedUrl) {
    try {
        const origin = new URL(embedUrl).origin;
        const res = await fetch(embedUrl, { headers: { "User-Agent": USER_AGENT, "Referer": `${origin}/` } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        let finalUrl = null;
        const packedMatch = html.match(/eval\(function\(p,a,c,k,e,[rd]\)[\s\S]*?\.split\('\|'\)[^\)]*\)\)/);
        if (packedMatch) {
            const unpacked = evalUnpack(packedMatch[0]);
            if (unpacked) {
                const hlsMatch = unpacked.match(/"hls[24]"\s*:\s*"([^"]+)"/);
                if (hlsMatch) finalUrl = hlsMatch[1];
                if (!finalUrl) {
                    const m3 = unpacked.match(/https?:\/\/[^\s"'\\]+\.m3u8[^\s"'\\]*/i);
                    if (m3) finalUrl = m3[0];
                }
            }
        }
        if (!finalUrl) {
            const rawMatch = html.match(/"hls[24]"\s*:\s*"([^"]+)"/) || html.match(/file\s*:\s*["']([^"']+)["']/i);
            if (rawMatch) finalUrl = rawMatch[1];
        }
        if (!finalUrl) return null;
        if (!finalUrl.startsWith("http")) finalUrl = origin + finalUrl;
        return { url: finalUrl, server: "VidHide", quality: "1080p", headers: { "User-Agent": USER_AGENT, "Referer": `${origin}/`, "Origin": origin } };
    } catch (e) { return null; }
}

async function resolveVoe(embedUrl) {
    try {
        let res = await fetch(embedUrl, { headers: { "User-Agent": USER_AGENT } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let html = await res.text();
        if (html.includes("window.location.href") && html.length < 2000) {
            const rm = html.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/i);
            if (rm) { const next = await fetch(rm[1], { headers: { "User-Agent": USER_AGENT } }); if (next.ok) html = await next.text(); }
        }
        const jsonMatch = html.match(/<script type="application\/json">([\s\S]*?)<\/script>/);
        if (jsonMatch) {
            try {
                const parsed = JSON.parse(jsonMatch[1].trim());
                let encText = Array.isArray(parsed) ? parsed[0] : parsed;
                if (typeof encText === "string") {
                    let decoded = encText.replace(/[a-zA-Z]/g, (c) => {
                        const code = c.charCodeAt(0);
                        const limit = c <= "Z" ? 90 : 122;
                        const shifted = code + 13;
                        return String.fromCharCode(limit >= shifted ? shifted : shifted - 26);
                    });
                    for (const n of ["@$", "^^", "~@", "%?", "*~", "!!", "#&"]) decoded = decoded.split(n).join("");
                    const b64_1 = localAtob(decoded);
                    if (b64_1) {
                        let shifted = "";
                        for (let j = 0; j < b64_1.length; j++) shifted += String.fromCharCode(b64_1.charCodeAt(j) - 3);
                        const reversed = shifted.split("").reverse().join("");
                        const decrypted = localAtob(reversed);
                        if (decrypted) {
                            const data = JSON.parse(decrypted);
                            if (data?.source) return { url: data.source, server: "VOE", quality: "1080p", headers: { "User-Agent": USER_AGENT, "Referer": embedUrl } };
                        }
                    }
                }
            } catch (ex) {}
        }
        const m3 = html.match(/["'](https?:\/\/[^"']+?\.m3u8[^"']*?)['"]/i);
        if (m3) return { url: m3[1], server: "VOE", quality: "1080p", headers: { "Referer": embedUrl, "User-Agent": USER_AGENT } };
    } catch (e) {}
    return null;
}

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
        console.log("[Vimeos] Resolviendo: " + embedUrl);
        const html = await fetch(embedUrl, {
            headers: { "User-Agent": USER_AGENT, "Referer": "https://vimeos.net/", "Accept": "text/html,application/xhtml+xml" }
        }).then(r => r.text());
        let vimeoIdMatch = html.match(/vimeo\.com\/video\/(\d+)/i);
        if (!vimeoIdMatch) vimeoIdMatch = embedUrl.match(/\/(\d{7,10})/);
        if (vimeoIdMatch) {
            const configRes = await fetch("https://player.vimeo.com/video/" + vimeoIdMatch[1] + "/config", {
                headers: { "User-Agent": USER_AGENT, "Referer": embedUrl }
            });
            if (configRes.ok) {
                const config = await configRes.json();
                const hlsUrl = config?.request?.files?.hls?.cdns?.default?.url;
                if (hlsUrl) return { url: hlsUrl, server: "Vimeos", quality: "1080p", headers: { "User-Agent": USER_AGENT, "Referer": "https://player.vimeo.com/" } };
            }
        }
        const packMatch = html.match(/eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]+?\}\('([\s\S]+?)',(\d+),(\d+),'([\s\S]+?)'\.split\('\|'\)/);
        if (packMatch) {
            console.log("[Vimeos] Usando Unpacker...");
            const symtab = packMatch[4].split("|");
            const radix = parseInt(packMatch[2]);
            const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
            const unbase = (str) => { let r = 0; for (let i = 0; i < str.length; i++) r = r * radix + chars.indexOf(str[i]); return r; };
            const unpacked = packMatch[1].replace(/\b(\w+)\b/g, (m) => { const idx = unbase(m); return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : m; });
            const m3u8Match = unpacked.match(/["']([^"']+\.m3u8[^"']*)['"]/i);
            if (m3u8Match) return { url: m3u8Match[1], server: "Vimeos", quality: "1080p", headers: { "User-Agent": USER_AGENT, "Referer": "https://vimeos.net/" } };
        }
    } catch (err) { console.log("[Vimeos] Error:", err.message); }
    return null;
}

async function resolveGoodstream(embedUrl) {
    try {
        console.log(`[GoodStream] Resolviendo: ${embedUrl}`);
        const response = await fetch(embedUrl, {
            headers: { "User-Agent": USER_AGENT, "Referer": "https://goodstream.one/", "Accept": "text/html,*/*" }
        });
        if (!response.ok) return null;
        const html = await response.text();
        const match = html.match(/file:\s*"([^"]+)"/);
        if (!match) return null;
        const videoUrl = match[1];
        const qm = videoUrl.match(/[_-](\d{3,4})p/i);
        return { url: videoUrl, server: "GoodStream", quality: qm ? `${qm[1]}p` : "1080p", headers: { "Referer": embedUrl, "Origin": "https://goodstream.one", "User-Agent": USER_AGENT } };
    } catch (err) { return null; }
}

// Server name → embed URL resolver routing
function serverNameToResolver(servername, url) {
    const sn = (servername || "").toLowerCase();
    if (sn.includes("vidhide") || sn.includes("filelions") || sn.includes("vidhidepro")) return resolveVidhide(url);
    if (sn.includes("streamwish") || sn.includes("wish") || sn.includes("hanerix")) return resolveStreamwish(url);
    if (sn.includes("voe")) return resolveVoe(url);
    if (sn.includes("filemoon") || sn.includes("moon")) return null; // not supported without ECDSA
    if (sn.includes("vimeos")) return resolveVimeos(url);
    if (sn.includes("goodstream")) return resolveGoodstream(url);
    return null;
}

async function resolveEmbed(url) {
    // 2026-12: prefer the shared resolver stack (it covers morencius/hglink/to
    // and the current VOE/StreamWish/VidHide flows that the local copies lag).
    try {
        const cdn = __localModule("cdn_resolvers.js");
        if (cdn && typeof cdn.resolveEmbed === "function") {
            const r = await cdn.resolveEmbed(url);
            if (r && r.url) return r;
        }
    } catch (e) {}
    if (isMirror(url, "STREAMWISH")) return resolveStreamwish(url);
    if (isMirror(url, "VIDHIDE"))    return resolveVidhide(url);
    if (isMirror(url, "VOE"))        return resolveVoe(url);
    if (isMirror(url, "FILEMOON"))   return null; // requires ECDSA attest
    if (isMirror(url, "DOODSTREAM")) return null;
    if (isMirror(url, "STREAMTAPE")) return null;
    const u = url.toLowerCase();
    if (u.includes("vimeos.net") || u.includes("vimeos.cc") || u.includes("vimeos.zip")) return resolveVimeos(url);
    if (u.includes("goodstream.one") || u.includes("goodstream.co")) return resolveGoodstream(url);
    return null;
}

// ---------------------------------------------------------------------------
// Build vidurl path from movie/TV context
// Movies:   /vidurl/<imdb_id>/
// Episodes: /vidurl/<imdb_id>-<S>x<EE>/   (e.g. tt13443470-1x01)
// ---------------------------------------------------------------------------

function buildVidurlPath(imdbId, type, season, episode) {
    if (!imdbId) return null;
    if (type === "movie") return `/vidurl/${imdbId}/`;
    // Episode format: imdbId-SxEE  (season no leading zero, episode with leading zero if <10)
    const epNum = String(episode).padStart(2, "0");
    return `/vidurl/${imdbId}-${season}x${epNum}/`;
}

// ---------------------------------------------------------------------------
// Main entrypoint
// ---------------------------------------------------------------------------

async function getStreams(id, type, season, episode) {
    console.log(`[EntrePeliculas] Resolving ID=${id}, Type=${type}, Season=${season}, Episode=${episode}`);

    const info = await getTMDBInfo(id, type);
    if (!info) { console.log("[EntrePeliculas] TMDB lookup failed"); return []; }

    // --- Step 1: Build vidurl path from IMDB ID (fast path, no HTML scraping needed) ---
    let vidurlPath = null;
    if (info.imdbId) {
        vidurlPath = buildVidurlPath(info.imdbId, type, season, episode);
        console.log(`[EntrePeliculas] IMDB ID: ${info.imdbId} → vidurl: ${vidurlPath}`);
    }

    // --- Step 2: If no IMDB id or as fallback, search the site for slug ---
    let episodeUrl = null;
    if (!vidurlPath || type === "tv") {
        // For TV we still need to discover the site's vidurl format via the episode page
        for (const title of info.titles) {
            const query = getSearchQuery(title);
            if (!query) continue;
            const results = await searchSite(query, type);
            if (!results.length) continue;

            const cleaned = cleanTitle(title);
            let match = results.find(r => {
                const rt = cleanTitle(r.title);
                return rt.includes(cleaned) || cleaned.includes(rt);
            });
            if (!match && results.length > 0) match = results[0];
            if (!match) continue;

            console.log(`[EntrePeliculas] Matched: "${match.title}" (${match.url})`);

            if (type === "movie") {
                // Fetch movie page to get its vidurl iframe
                const movieHtml = await fetchPage(match.url);
                if (!movieHtml) break;
                const ifrMatch = movieHtml.replace(/\n|\r|\t|\s{2}/g, "").match(/iframe[^>]+src="([^"]+\/vidurl\/[^"]+)"/i);
                if (ifrMatch) {
                    vidurlPath = ifrMatch[1].startsWith("http") ? new URL(ifrMatch[1]).pathname : ifrMatch[1];
                    console.log(`[EntrePeliculas] Movie vidurl from HTML: ${vidurlPath}`);
                }
                break;
            }

            if (type === "tv") {
                // Navigate to specific episode to get its vidurl iframe
                episodeUrl = await getEpisodeUrl(match.slug, season, episode);
                if (!episodeUrl) break;

                const epHtml = await fetchPage(episodeUrl);
                if (!epHtml) break;
                const ifrMatch = epHtml.replace(/\n|\r|\t|\s{2}/g, "").match(/iframe[^>]+src="([^"]+\/vidurl\/[^"]+)"/i);
                if (ifrMatch) {
                    vidurlPath = ifrMatch[1].startsWith("http") ? new URL(ifrMatch[1]).pathname : ifrMatch[1];
                    console.log(`[EntrePeliculas] TV episode vidurl from HTML: ${vidurlPath}`);
                }
                break;
            }
        }
    }

    // If we have IMDB id and it's a TV show, try the standard vidurl format directly
    if (!vidurlPath && info.imdbId && type === "tv") {
        vidurlPath = buildVidurlPath(info.imdbId, type, season, episode);
    }

    if (!vidurlPath) {
        console.log("[EntrePeliculas] Could not determine vidurl path");
        return [];
    }

    // --- Step 3: Fetch vidurl page, extract PoW + encrypted dataLink ---
    const vidurlData = await getVidurlPage(vidurlPath);
    if (!vidurlData) { console.log("[EntrePeliculas] vidurl page extraction failed"); return []; }

    const { challenge, difficulty, salt, dataLink, directKey } = vidurlData;

    // --- Step 4: Derive AES key (direct SHA-256 in the 2026-12 scheme, else PoW) ---
    const aesKey = directKey || await solvePoW(challenge, difficulty, salt);
    if (!aesKey) { console.log("[EntrePeliculas] PoW solving failed"); return []; }

    // --- Step 5: Decrypt all embed links ---
    const streams = [];
    for (const langBlock of dataLink) {
        const rawLang = (langBlock.video_language || "").toUpperCase();
        let lang = "Lat";
        if (rawLang === "ESP" || rawLang === "CAST") lang = "Esp";
        else if (rawLang === "SUB" || rawLang === "VOSE") lang = "Sub";
        else if (rawLang === "LAT") lang = "Lat";

        for (const embed of (langBlock.sortedEmbeds || [])) {
            if (!embed.link || embed.type !== "video") continue;
            // Skip known unsupported servers
            const sn = (embed.servername || "").toLowerCase();
            if (sn.includes("filemoon") || sn.includes("1fichier") || sn.includes("fireload")) continue;

            // Decrypt the embed URL
            const decryptedUrl = aesDecrypt(embed.link, aesKey);
            if (!decryptedUrl || !decryptedUrl.startsWith("http")) {
                console.log(`[EntrePeliculas] Decrypt failed for ${embed.servername}: ${embed.link.substring(0, 40)}`);
                continue;
            }

            console.log(`[EntrePeliculas] Decrypted ${embed.servername} [${lang}]: ${decryptedUrl.substring(0, 80)}`);

            // Resolve the embed URL to a direct stream
            let resolved = await resolveEmbed(decryptedUrl);
            if (!resolved) resolved = await serverNameToResolver(embed.servername, decryptedUrl);

            if (resolved && resolved.url) {
                streams.push({
                    provider: "EntrePeliculasySeries",
                    title: `${resolved.quality || "HD"} · ${lang} · ${resolved.server}`,
                    url: resolved.url,
                    quality: resolved.quality || "HD",
                    isEmbed: false,
                    headers: resolved.headers || { Referer: decryptedUrl }
                });
            } else {
                streams.push({
                    provider: "EntrePeliculasySeries",
                    title: `HD · ${lang} · ${embed.servername}`,
                    url: decryptedUrl,
                    quality: "HD",
                    isEmbed: true,
                    headers: { Referer: HOST + "/" }
                });
            }
        }
    }

    return streams;
}

/* __PLAYABLE_FILTER__ */
var __filterPlayable = (function () {
  return function (sources) {
    var arr = sources || [];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      if (s && s.isEmbed) continue;
      if (s) out.push(s);
    }
    return out;
  };
})();
module.exports = { getStreams };
(function () {
  var _og = module.exports.getStreams;
  if (typeof _og === "function" && !_og.__PLAYABLE_WRAPPED__) {
    var _w = function () { var r = _og.apply(null, arguments); return Promise.resolve(r).then(function (s) { return __filterPlayable(s || []); }); };
    _w.__PLAYABLE_WRAPPED__ = true;
    module.exports.getStreams = _w;
  }
})();

/* Nuvio cannot play isEmbed entries (embed pages, not media files): never
 * return them. Direct m3u8/mp4 streams are unaffected. */
(function () {
  var _nuvioOrig = module.exports.getStreams;
  if (typeof _nuvioOrig !== 'function' || _nuvioOrig.__NO_EMBED__) return;
  var wrapped = function () {
    var args = arguments, self = this;
    return Promise.resolve(_nuvioOrig.apply(self, args)).then(function (r) {
      return Array.isArray(r) ? r.filter(function (s) { return !(s && s.isEmbed === true); }) : r;
    });
  };
  wrapped.__NO_EMBED__ = true;
  module.exports.getStreams = wrapped;
})();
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
