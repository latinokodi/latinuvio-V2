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
// src/lamovie/index.js (v2.4.0 - Cache Buster: 18:29)
var streamLabels = (function(){try{return __localModule("stream_labels.js")}catch(e){return null}})();
var buildStreamLabel = streamLabels ? streamLabels.buildStreamLabel : function(s,pn) {
 var q = s.quality||"HD", sr = s.serverName||s.serverLabel||s.servername||"";
 var l = s.lang||s.language||s.audio||"Latino", r = s.isReal===true;
 return {name: pn+" - "+q+(r?" ✅":""), title: l+" - "+sr, quality: q, _resWeight:0, _sizeWeight:0};
};

var cheerio = require('cheerio');
var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
var BASE_URL = "https://lamovie.org";
var API_URL = "https://lamovie.org/wp-api/v1";
var ANIME_COUNTRIES = ["JP", "CN", "KR"];
var GENRE_ANIMATION = 16;
var DEFAULT_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
};
function get(url, extraHeaders) {
  var headers = Object.assign({}, DEFAULT_HEADERS, extraHeaders || {});
  return fetch(url, { headers, redirect: "follow" }).then(function (res) {
    if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
    var ct = res.headers.get("content-type") || "";
    if (ct.indexOf("json") !== -1) return res.json();
    return res.text();
  });
}
function normalizeTitle(t) {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function buildSlug(title, year) {
  var slug = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return year ? slug + "-" + year : slug;
}
function getPostTypes(mediaType, genres, originCountries) {
  if (mediaType === "movie") return ["movies"];
  var isAnimation = (genres || []).indexOf(GENRE_ANIMATION) !== -1;
  if (!isAnimation) return ["tvshows"];
  var isAnimeCountry = false;
  for (var i = 0; i < (originCountries || []).length; i++) {
    if (ANIME_COUNTRIES.indexOf(originCountries[i]) !== -1) {
      isAnimeCountry = true;
      break;
    }
  }
  return isAnimeCountry ? ["animes"] : ["animes", "tvshows"];
}
var STOPWORDS = { las: 1, los: 1, una: 1, uno: 1, del: 1, con: 1, que: 1, por: 1, para: 1, the: 1, and: 1, for: 1, from: 1, with: 1 };
function scoreCandidate(candidateTitle, tmdbTitle, originalTitle, year) {
  var normCand = normalizeTitle(candidateTitle);
  var normTmdb = normalizeTitle(tmdbTitle);
  var normOrig = normalizeTitle(originalTitle || tmdbTitle);
  var score = 0;
  if (year && normCand.indexOf(year) !== -1) score += 50;
  var wordsToCheck = normTmdb.split(" ").filter(function (w) {
    return (w.length > 3 || /^\d+$/.test(w)) && !STOPWORDS[w];
  });
  if (wordsToCheck.length > 0) {
    var matched = 0;
    for (var i = 0; i < wordsToCheck.length; i++) {
      if (normCand.indexOf(wordsToCheck[i]) !== -1) matched++;
    }
    score += matched / wordsToCheck.length * 30;
  }
  var origWords = normOrig.split(" ").filter(function (w) {
    return (w.length > 3 || /^\d+$/.test(w)) && !STOPWORDS[w];
  });
  if (origWords.length > 0) {
    var origMatched = 0;
    for (var j = 0; j < origWords.length; j++) {
      if (normCand.indexOf(origWords[j]) !== -1) origMatched++;
    }
    score += origMatched / origWords.length * 20;
  }
  var sequelNum = normTmdb.match(/\b(\d+)\s*$/);
  if (sequelNum && normCand.split(" ").indexOf(sequelNum[1]) === -1) {
    score -= 100;
  }
  // penalize a candidate whose year differs from the requested year
  var candYear = (normCand.match(/\b(19|20)\d{2}\b/) || [])[0];
  if (year && candYear && candYear !== year) score -= 60;
  return score;
}
function b64decode(str) {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var result = "";
  var i = 0;
  var s = str.replace(/[^A-Za-z0-9+/]/g, "");
  while (i < s.length) {
    var a = chars.indexOf(s[i++]);
    var b = chars.indexOf(s[i++]);
    var c = i < s.length ? chars.indexOf(s[i++]) : -1;
    var d = i < s.length ? chars.indexOf(s[i++]) : -1;
    var cb = c === -1 ? 0 : c;
    var db = d === -1 ? 0 : d;
    var n = a << 18 | b << 12 | cb << 6 | db;
    result += String.fromCharCode(n >> 16 & 255);
    if (c !== -1) result += String.fromCharCode(n >> 8 & 255);
    if (d !== -1) result += String.fromCharCode(n & 255);
  }
  return result;
}
function resolveRelativeUrl(href, base) {
  if (href.indexOf("http") === 0) return href;
  var m = base.match(/^(https?:\/\/[^/]+)/);
  var origin = m ? m[1] : "";
  if (href.charAt(0) === "/") return origin + href;
  var basePath = base.substring(0, base.lastIndexOf("/") + 1);
  return basePath + href;
}
function voeDecode(ct, luts) {
  try {
    var rawLuts = luts.replace(/^\[|\]$/g, "").split("','").map(function (s) {
      return s.replace(/^'+|'+$/g, "");
    });
    var escapedLuts = rawLuts.map(function (i) {
      return i.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    });
    var txt = "";
    for (var ci = 0; ci < ct.length; ci++) {
      var x = ct.charCodeAt(ci);
      if (x > 64 && x < 91) x = (x - 52) % 26 + 65;
      else if (x > 96 && x < 123) x = (x - 84) % 26 + 97;
      txt += String.fromCharCode(x);
    }
    for (var pi = 0; pi < escapedLuts.length; pi++) txt = txt.replace(new RegExp(escapedLuts[pi], "g"), "_");
    txt = txt.split("_").join("");
    var decoded1 = b64decode(txt);
    if (!decoded1) return null;
    var step4 = "";
    for (var si = 0; si < decoded1.length; si++) step4 += String.fromCharCode((decoded1.charCodeAt(si) - 3 + 256) % 256);
    var revBase64 = step4.split("").reverse().join("");
    var finalStr = b64decode(revBase64);
    if (!finalStr) return null;
    return JSON.parse(finalStr);
  } catch (e) {
    return null;
  }
}
function resolveVoe(embedUrl) {
  return get(embedUrl, { "Referer": embedUrl }).then(function (data) {
    if (data.indexOf("window.location.href") !== -1 && data.length < 2000) {
      var rm = data.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/i);
      if (rm) return resolveVoe(rm[1]);
    }

    var jsonMatch = data.match(/<script type="application\/json">([\s\S]*?)<\/script>/);
    if (jsonMatch) {
      try {
        var parsed = JSON.parse(jsonMatch[1].trim());
        var encText = Array.isArray(parsed) ? parsed[0] : parsed;
        if (typeof encText === "string") {
          var decoded = encText.replace(/[a-zA-Z]/g, function (c) {
            var code = c.charCodeAt(0);
            var limit = c <= "Z" ? 90 : 122;
            var shifted = code + 13;
            return String.fromCharCode(limit >= shifted ? shifted : shifted - 26);
          });

          var noise = ["@$", "^^", "~@", "%?", "*~", "!!", "#&"];
          for (var i = 0; i < noise.length; i++) {
            decoded = decoded.split(noise[i]).join("");
          }

          var b64_1 = b64decode(decoded);
          if (b64_1) {
            var shiftedStr = "";
            for (var j = 0; j < b64_1.length; j++) {
              shiftedStr += String.fromCharCode(b64_1.charCodeAt(j) - 3);
            }
            var reversed = shiftedStr.split("").reverse().join("");
            var decrypted = b64decode(reversed);
            if (decrypted) {
              var finalData = JSON.parse(decrypted);
              if (finalData && (finalData.source || finalData.direct_access_url)) {
                return {
                  url: finalData.source || finalData.direct_access_url,
                  quality: "1080p",
                  verified: true,
                  headers: { "Referer": embedUrl, "User-Agent": DEFAULT_HEADERS["User-Agent"] }
                };
              }
            }
          }
        }
      } catch (ex) { console.log("[VOE] Decrypt error: " + ex.message); }
    }

    var re = /(?:mp4|hls)['"\s]*:\s*['"]([^'"]+)['"]/gi;
    var m;
    while ((m = re.exec(data)) !== null) {
      var candidate = m[1];
      if (!candidate) continue;
      var url = candidate;
      if (url.indexOf("aHR0") === 0) {
        try {
          url = b64decode(url);
        } catch (e) {
        }
      }
      return { url, quality: "1080p", verified: true, headers: { "Referer": embedUrl } };
    }
    return null;
  }).catch(function (err) {
    console.log("[VOE] Error: " + err.message);
    return null;
  });
}
var HLSWISH_DOMAIN_MAP = { "hglink.to": "vibuxer.com" };
function unpackEval(payload, radix, symtab) {
  var chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return payload.replace(/\b([0-9a-zA-Z]+)\b/g, function (match) {
    var result = 0;
    for (var i = 0; i < match.length; i++) {
      var pos = chars.indexOf(match[i]);
      if (pos === -1) return match;
      result = result * radix + pos;
    }
    if (isNaN(result) || result >= symtab.length) return match;
    return symtab[result] && symtab[result] !== "" ? symtab[result] : match;
  });
}
function resolveHlswish(embedUrl) {
  var fetchUrl = embedUrl;
  var keys = Object.keys(HLSWISH_DOMAIN_MAP);
  for (var ki = 0; ki < keys.length; ki++) {
    if (fetchUrl.indexOf(keys[ki]) !== -1) fetchUrl = fetchUrl.replace(keys[ki], HLSWISH_DOMAIN_MAP[keys[ki]]);
  }
  var embedHostMatch = fetchUrl.match(/^(https?:\/\/[^/]+)/);
  var embedHost = embedHostMatch ? embedHostMatch[1] : "https://hlswish.com";
  return get(fetchUrl, {
    "Referer": "https://embed69.org/",
    "Origin": "https://embed69.org",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9"
  }).then(function (data) {
    var fileMatch = data.match(/file\s*:\s*["']([^"']+)["']/i);
    if (fileMatch) {
      var url = fileMatch[1];
      if (url.charAt(0) === "/") url = embedHost + url;
      return { url, quality: "1080p", verified: true, headers: { "User-Agent": DEFAULT_HEADERS["User-Agent"], "Referer": embedHost + "/" } };
    }
    var packMatch = data.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[^}]+\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
    if (packMatch) {
      var unpacked = unpackEval(packMatch[1], parseInt(packMatch[2]), packMatch[4].split("|"));
      var m3u8Match = unpacked.match(/["']([^"']{30,}\.m3u8[^"']*)['"]/);
      if (m3u8Match) {
        var url = m3u8Match[1];
        if (url.charAt(0) === "/") url = embedHost + url;
        return { url, quality: "1080p", verified: true, headers: { "User-Agent": DEFAULT_HEADERS["User-Agent"], "Referer": embedHost + "/" } };
      }
    }
    var rawM3u8 = data.match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i);
    if (rawM3u8) return { url: rawM3u8[0], quality: "1080p", verified: true, headers: { "User-Agent": DEFAULT_HEADERS["User-Agent"], "Referer": embedHost + "/" } };
    return null;
  }).catch(function (err) {
    console.log("[HLSWish] Error: " + err.message);
    return null;
  });
}
function resolveLacloud(embedUrl) {
  return get(embedUrl, { "Referer": BASE_URL + "/" }).then(function (html) {
    var m = html.match(/const src\s*=\s*["']([^"']+)["']/);
    if (m) {
      return { url: m[1], quality: "1080p", verified: true, headers: { "Referer": embedUrl, "User-Agent": DEFAULT_HEADERS["User-Agent"] } };
    }
    return null;
  });
}
function resolvePacker(embedUrl) {
  return get(embedUrl, { "Referer": BASE_URL + "/" }).then(function (html) {
    try {
      var packedMatch = html.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]*?\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*[']([\s\S]+?)[']\.split\([']\|[']\)/);
      if (!packedMatch) return null;

      var unpacked = unpack(packedMatch[1], parseInt(packedMatch[2]), packedMatch[4].split('|'));
      var streamMatch = unpacked.match(/["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/) ||
        unpacked.match(/["'](\/[^"']+\.m3u8[^"']*)["']/) ||
        unpacked.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/);

      if (streamMatch) {
        var hlsLink = streamMatch[1];
        if (hlsLink.startsWith('/')) {
          var baseUrl = embedUrl.match(/^(https?:\/\/[^/]+)/)[1];
          hlsLink = baseUrl + hlsLink;
        }
        return { url: hlsLink, quality: "1080p", verified: true, headers: { "Referer": embedUrl, "User-Agent": DEFAULT_HEADERS["User-Agent"] } };
      }
    } catch (e) { console.log("[LaMovie] Error unpacker: " + e.message); }
    return null;
  });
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
  var originMatch = embedUrl.match(/^(https?:\/\/[^/]+)/);
  var origin = originMatch ? originMatch[1] : "https://vimeos.net";
  var playHeaders = { "User-Agent": DEFAULT_HEADERS["User-Agent"], "Referer": origin + "/", "Origin": origin };
  var fetchOpts = {
    "Referer": "https://la.movie/tv/",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9"
  };
  function extractFileUrl(data) {
    var packMatch = data.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]+?\}\('([\s\S]+?)',(\d+),(\d+),'([\s\S]+?)'\.split\('\|'\)/);
    if (!packMatch) return null;
    var symtab = packMatch[4].split("|");
    var unpacked = unpackEval(packMatch[1], parseInt(packMatch[2]), symtab);
    var m = unpacked.match(/file:"(https?:\/\/[^"]+\.m3u8[^"]*)"/);
    if (!m) m = unpacked.match(/["'](https?:\/\/[^"']+\.m3u8[^"']*)['"]/);
    return m ? m[1] : null;
  }
  function attempt(n) {
    return get(embedUrl, fetchOpts).then(function (data) {
      var masterUrl = extractFileUrl(data);
      if (!masterUrl) {
        console.log("[Vimeos] Intento " + n + " sin URL, reintentando...");
        return attempt(n + 1);
      }
      var iParam = (masterUrl.match(/[?&]i=([^&]*)/) || ["", "?"])[1];
      console.log("[Vimeos] Intento " + n + " i=" + iParam + ": " + masterUrl.slice(0, 100));
      if (iParam === "0.0") {
        return { url: masterUrl, quality: "1080p", verified: true, headers: playHeaders };
      }
      return attempt(n + 1);
    }).catch(function (err) {
      console.log("[Vimeos] Error intento " + n + ": " + err.message);
      return attempt(n + 1);
    });
  }
  return attempt(1);
}
function resolveDoodstream(embedUrl) {
  var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
  var embedHost = embedUrl.replace(/\/(d|f)\//, "/e/").replace("dsvplay.com", "d0000d.com");
  return get(embedHost, { 
    "User-Agent": UA, 
    "Referer": "https://lamovie.org/",
    "Origin": "https://lamovie.org"
  }).then(function(html) {
    // Regex mejorado segun Rust: captura la ruta completa y el token final
    var match = html.match(/\$\.get\(['"](\/pass_md5\/[\w-]+\/([\w-]+))['"]/i);
    if (!match) return null;
    
    var passPath = match[1]; // /pass_md5/TOKEN1/TOKEN2
    var token = match[2];    // TOKEN2
    var domain = new URL(embedHost).origin;
    
    return get(domain + passPath, { "User-Agent": UA, "Referer": embedHost }).then(function(videoBaseUrl) {
      if (!videoBaseUrl) return null;
      var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      var randomString = "";
      for (var i = 0; i < 10; i++) randomString += chars.charAt(Math.floor(Math.random() * chars.length));
      var finalUrl = videoBaseUrl + randomString + "?token=" + token + "&expiry=" + Date.now();
      return { url: finalUrl, quality: "720p", verified: true, headers: { "User-Agent": UA, "Referer": domain + "/" } };
    });
  }).catch(function(err) {
    console.log("[DoodStream] Error: " + err.message);
    return null;
  });
}
function getResolver(url) {
  if (url.indexOf("hlswish") !== -1 || url.indexOf("streamwish") !== -1 || url.indexOf("strwish") !== -1 || url.indexOf("vibuxer") !== -1) return resolveHlswish;
  if (url.indexOf("voe.sx") !== -1) return resolveVoe;
  if (url.indexOf("vimeos.net") !== -1) return resolveVimeos;
  if (url.indexOf("lacloud.live") !== -1) return resolveLacloud;
  if (url.indexOf("earnvids.com") !== -1 || url.indexOf("hglink.to") !== -1 || url.indexOf("earnl.one") !== -1 || url.indexOf("vidnova.online") !== -1 || url.indexOf("streamfort.online") !== -1) return resolvePacker;
  if (url.indexOf("dood") !== -1 || url.indexOf("d0000d") !== -1 || url.indexOf("ds2video") !== -1 || url.indexOf("ds2play") !== -1 || url.indexOf("dsvplay") !== -1) return resolveDoodstream;
  return null;
}
function getServerName(url) {
  if (url.indexOf("hlswish") !== -1 || url.indexOf("streamwish") !== -1 || url.indexOf("strwish") !== -1 || url.indexOf("vibuxer") !== -1) return "StreamWish";
  if (url.indexOf("voe.sx") !== -1) return "VOE";
  if (url.indexOf("vimeos.net") !== -1) return "Vimeos";
  if (url.indexOf("lacloud.live") !== -1) return "Lacloud (Directo)";
  if (url.indexOf("earnvids.com") !== -1 || url.indexOf("earnl.one") !== -1 || url.indexOf("vidnova.online") !== -1) return "EarnVids";
  if (url.indexOf("hglink.to") !== -1 || url.indexOf("streamfort.online") !== -1) return "StreamHG";
  if (url.indexOf("dsvplay.com") !== -1 || url.indexOf("dood") !== -1 || url.indexOf("d0000d") !== -1 || url.indexOf("ds2video") !== -1 || url.indexOf("ds2play") !== -1) return "DoodStream";
  return "Online";
}
function getTmdbInfo(tmdbId, mediaType) {
  var type = mediaType === "movie" ? "movie" : "tv";
  var url = "https://api.themoviedb.org/3/" + type + "/" + tmdbId + "?api_key=" + TMDB_API_KEY + "&language=es-MX";
  return get(url).then(function (data) {
    var title = type === "movie" ? data.title || data.original_title : data.name || data.original_name;
    var originalTitle = type === "movie" ? data.original_title || data.title : data.original_name || data.name;
    var year = (type === "movie" ? data.release_date || "" : data.first_air_date || "").slice(0, 4);
    var genres = (data.genres || []).map(function (g) {
      return g.id;
    });
    var originCountries = data.origin_country || (data.production_countries || []).map(function (c) {
      return c.iso_3166_1;
    }) || [];
    return { title, originalTitle, year, genres, originCountries };
  });
}
function getIdBySlugApi(postType, slug) {
  var url = API_URL + "/single/" + postType + "?slug=" + encodeURIComponent(slug) + "&postType=" + postType;
  return get(url, { "Accept": "application/json", "Referer": BASE_URL + "/" }).then(function (data) {
    if (data && data.data && data.data._id) {
      console.log("[LaMovie] Slug OK: /" + postType + "/" + slug + " id:" + data.data._id);
      return { id: String(data.data._id) };
    }
    return null;
  }).catch(function () {
    return null;
  });
}
// The API's `type` field is the post-type slug ("movies"/"tvshows"/"animes");
// the public permalinks use a different segment ("peliculas"/"series"/"animes").
var PERMALINK_SEGMENT = { movies: "peliculas", movie: "peliculas", tvshows: "series", tvshow: "series", series: "series", animes: "animes", anime: "animes", episodios: "episodio" };
function permalinkFor(postType, slug) {
  var seg = PERMALINK_SEGMENT[String(postType || "movies").toLowerCase()] || "peliculas";
  return BASE_URL + "/" + seg + "/" + slug + "/";
}

// The theme's HTML search page moved, but the JSON API still exposes an exact
// search: /wp-api/v1/search?q= -> data.posts[] with slug/post_type/original_title.
function searchApi(query) {
  var url = API_URL + "/search?q=" + encodeURIComponent(query);
  return get(url, { "Accept": "application/json", "Referer": BASE_URL + "/" }).then(function (data) {
    var rows = (data && data.data && data.data.posts) || [];
    return rows.map(function (p) {
      var yr = (String(p.release_date || "").match(/^(\d{4})/) || [])[1]
        || (String(p.title || "").match(/\((\d{4})\)/) || [])[1] || "";
      return {
        title: p.title || "",
        original_title: p.original_title || p.title || "",
        year: yr,
        url: permalinkFor(p.type, p.slug),
        slug: p.slug,
        postType: p.type || "movies",
        _id: p._id,
      };
    });
  }).catch(function () { return []; });
}

function scorePosts(posts, title, originalTitle, year) {
  if (!posts || !posts.length) return null;
  var scored = [];
  for (var i = 0; i < posts.length; i++) {
    scored.push({ post: posts[i], score: scoreCandidate(posts[i].title || "", title, originalTitle, year) });
  }
  scored.sort(function (a, b) { return b.score - a.score; });
  var best = scored[0];
  if (best.score < 45) {
    console.log("[LaMovie] Sin coincidencias (score: " + best.score.toFixed(1) + ")");
    return null;
  }
  console.log('[LaMovie] Busqueda OK: "' + best.post.title + '" (score:' + best.score.toFixed(1) + ") url:" + best.post.url);
  return { url: best.post.url, _id: best.post._id, postType: best.post.postType, title: best.post.title };
}

function searchLaMovie(title, originalTitle, year, postTypes) {
  return searchApi(title).then(function (posts) {
    if (!posts.length && originalTitle && normalizeTitle(originalTitle) !== normalizeTitle(title)) {
      console.log('[LaMovie] Buscando con titulo original: "' + originalTitle + '"');
      return searchApi(originalTitle).then(function (p2) { return scorePosts(p2, title, originalTitle, year); });
    }
    return scorePosts(posts, title, originalTitle, year);
  }).catch(function (err) {
    console.log("[LaMovie] Error busqueda: " + err.message);
    return null;
  });
}
function searchLaMovieLegacyHtml(title, originalTitle, year, postTypes) {
  var url = BASE_URL + "/search?keyword=" + encodeURIComponent(title);
  return get(url, { "Referer": BASE_URL + "/" }).then(function (html) {
    var $ = cheerio.load(html);
    var posts = [];
    $('.popular-card').each(function () {
      var $el = $(this);
      var t = $el.find('.popular-card__title p').text().trim();
      var ot = $el.find('.popular-card__title span').text().trim();
      var y = $el.find('.rates .year').text().trim();
      var link = $el.find('.popular-card__title a').attr('href');
      if (link) {
        posts.push({ title: t, original_title: ot, year: y, url: link });
      }
    });

    if (!posts.length && originalTitle && normalizeTitle(originalTitle) !== normalizeTitle(title)) {
      console.log('[LaMovie] Buscando con titulo original: "' + originalTitle + '"');
      var url2 = BASE_URL + "/search?keyword=" + encodeURIComponent(originalTitle);
      return get(url2, { "Referer": BASE_URL + "/" }).then(function (html2) {
        var $2 = cheerio.load(html2);
        var posts2 = [];
        $2('.popular-card').each(function () {
          var $el = $(this);
          var t = $el.find('.popular-card__title p').text().trim();
          var ot = $el.find('.popular-card__title span').text().trim();
          var y = $el.find('.rates .year').text().trim();
          var link = $el.find('.popular-card__title a').attr('href');
          if (link) posts2.push({ title: t, original_title: ot, year: y, url: link });
        });
        return posts2;
      });
    }
    return posts;
  }).then(function (posts) {
    if (!posts.length) return null;
    var scored = [];
    for (var i = 0; i < posts.length; i++) {
      scored.push({ post: posts[i], score: scoreCandidate(posts[i].title || "", title, originalTitle, year) });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    var best = scored[0];
    if (best.score < 45) {
      console.log("[LaMovie] Sin coincidencias (score: " + best.score.toFixed(1) + ")");
      return null;
    }
    console.log('[LaMovie] Busqueda OK: "' + best.post.title + '" (score:' + best.score.toFixed(1) + ") url:" + best.post.url);
    return { url: best.post.url };
  }).catch(function (err) {
    console.log("[LaMovie] Error busqueda: " + err.message);
    return null;
  });
}
function findContent(title, originalTitle, year, mediaType, genres, originCountries) {
  return searchLaMovie(title, originalTitle, year, []);
}
function getEpisodeId(seriesId, seasonNum, episodeNum) {
  var url = API_URL + "/single/episodes/list?_id=" + seriesId + "&season=" + seasonNum + "&page=1&postsPerPage=50";
  return get(url, { "Accept": "application/json", "Referer": BASE_URL + "/" }).then(function (data) {
    if (!data || !data.data || !data.data.posts) return null;
    var posts = data.data.posts;
    for (var i = 0; i < posts.length; i++) {
      var e = posts[i];
      if (String(e.season_number) === String(seasonNum) && String(e.episode_number) === String(episodeNum)) {
        console.log("[LaMovie] Episodio S" + seasonNum + "E" + episodeNum + " id:" + e._id);
        return String(e._id);
      }
    }
    console.log("[LaMovie] Episodio S" + seasonNum + "E" + episodeNum + " no encontrado");
    return null;
  }).catch(function (err) {
    console.log("[LaMovie] Error episodios: " + err.message);
    return null;
  });
}
function processOneEmbed(embed) {
  var resolver = getResolver(embed.url);
  if (!resolver) {
    console.log("[LaMovie] Sin resolver: " + embed.url);
    return Promise.resolve(null);
  }
  return resolver(embed.url).then(function (result) {
    if (!result || !result.url) return null;
    var serverName = getServerName(embed.url);
    var qualityLabel = embed.quality || result.quality || "1080p";
    var displayQuality = serverName + " \xB7 " + qualityLabel;
    return {
      provider: "LaMovie",
      title: displayQuality,
      url: result.url,
      quality: displayQuality,
      headers: result.headers || {}
    };
  }).catch(function (err) {
    console.log("[LaMovie] Error embed: " + err.message);
    return null;
  });
}
function processEmbeds(embeds) {
  var results = [];
  function next(i) {
    if (i >= embeds.length) return Promise.resolve(results);
    return processOneEmbed(embeds[i]).then(function (result) {
      if (result) results.push(result);
      return next(i + 1);
    }).catch(function () {
      return next(i + 1);
    });
  }
  return next(0);
}
// ─── JSON-API path (current site) ───────────────────────────────────────────
// The site now renders the player client-side and loads its servers from
// /wp-api/v1/player?postId=<id>, which returns real embed URLs
// (voe.sx, vimeos, goodstream, doodstream). Series need the *episode* post id
// from /wp-api/v1/single/episodes/list.
var API_TYPE_SEGMENT = { movies: "movies", tvshows: "tvshows", animes: "animes" };

function apiListing(type, page, perPage) {
  var url = API_URL + "/listing/" + type + "?page=" + page + "&orderBy=latest&order=desc&postType=" + type + "&postsPerPage=" + perPage;
  return get(url, { "Accept": "application/json", "Referer": BASE_URL + "/" }).then(function (d) {
    var posts = (d && d.data && d.data.posts) || [];
    return posts.map(function (p) {
      return {
        title: p.title || "",
        original_title: p.original_title || p.title || "",
        year: (String(p.title || "").match(/\((\d{4})\)/) || [])[1] || "",
        url: permalinkFor(p.type || type, p.slug),
        slug: p.slug,
        postType: p.type || type,
        _id: p._id,
      };
    });
  }).catch(function () { return []; });
}

/** Robust catalog lookup: JSON search first, then a local scan of the listings. */
function apiFindPost(titles, mediaType) {
  var types = mediaType === "movie" ? ["movies"] : ["tvshows", "animes"];
  var found = null;
  var chain = Promise.resolve();
  (titles || []).forEach(function (t) {
    chain = chain.then(function () {
      if (found || !t) return;
      return searchApi(t).then(function (posts) {
        var usable = (posts || []).filter(function (p) { return types.indexOf(p.postType) !== -1; });
        if (!usable.length && mediaType === "movie") usable = posts || [];
        if (!usable.length) return;
        var best = scorePosts(usable, t, t, "");
        if (best && best._id) found = best;
      });
    });
  });
  return chain.then(function () {
    if (found) return found;
    // local scan of the newest catalog pages
    var pages = [];
    types.forEach(function (type) {
      for (var page = 1; page <= 3; page++) pages.push([type, page]);
    });
    var scan = Promise.resolve();
    pages.forEach(function (spec) {
      scan = scan.then(function () {
        if (found) return;
        return apiListing(spec[0], spec[1], 60).then(function (posts) {
          for (var i = 0; i < (titles || []).length && !found; i++) {
            var best = scorePosts(posts, titles[i], titles[i], "");
            if (best && best._id) found = best;
          }
        });
      });
    });
    return scan.then(function () { return found; });
  });
}

function apiEpisodeId(seriesId, season, episode) {
  var url = API_URL + "/single/episodes/list?_id=" + encodeURIComponent(seriesId) + "&season=" + (season || 1) + "&page=1&postsPerPage=100";
  return get(url, { "Accept": "application/json", "Referer": BASE_URL + "/" }).then(function (d) {
    var posts = (d && d.data && d.data.posts) || [];
    for (var i = 0; i < posts.length; i++) {
      if (String(posts[i].season_number) === String(season || 1) && String(posts[i].episode_number) === String(episode || 1)) {
        return String(posts[i]._id);
      }
    }
    return posts.length ? String(posts[0]._id) : null;
  }).catch(function () { return null; });
}

function apiPlayerEmbeds(postId) {
  var url = API_URL + "/player?postId=" + encodeURIComponent(postId) + "&demo=0";
  return get(url, { "Accept": "application/json", "Referer": BASE_URL + "/" }).then(function (d) {
    return (d && d.data && d.data.embeds) || [];
  }).catch(function () { return []; });
}

function resolveEmbedsViaShared(embeds) {
  var resolvers = null;
  try { resolvers = __localModule("cdn_resolvers.js"); } catch (e) {}
  var out = [];
  var chain = Promise.resolve();
  (embeds || []).slice(0, 8).forEach(function (e) {
    chain = chain.then(function () {
      var url = e.url || e.link;
      if (!url) return;
      var finish = function (resolved) {
        if (!resolved || !resolved.url) return;
        var hdrs = resolved.headers || { Referer: BASE_URL + "/", "User-Agent": DEFAULT_HEADERS["User-Agent"] };
        // vimeos.* rejects any Referer (403) — send none; mp4upload wants its own URL
        if (/vimeos\.|vms\.sh/.test(resolved.url)) {
          hdrs = Object.assign({}, hdrs);
          delete hdrs.Referer; delete hdrs.referer; delete hdrs.Origin; delete hdrs.origin;
        } else if (/mp4upload\.com/.test(resolved.url)) {
          hdrs = Object.assign({}, hdrs, { Referer: resolved.url });
        }
        out.push({
          name: "LaMovie - " + (resolved.quality || "1080p") + " ✅",
          title: (e.lang || "Latino") + " - " + (e.server || resolved.server || "Server"),
          url: resolved.url,
          quality: resolved.quality || "1080p",
          isReal: true,
          provider: e.server || resolved.server || "LaMovie",
          language: e.lang || "Latino",
          headers: hdrs,
        });
      };
      if (resolvers && typeof resolvers.resolveEmbed === "function") {
        return resolvers.resolveEmbed(url).then(finish).catch(function () {});
      }
      return undefined;
    });
  });
  return chain.then(function () { return out; });
}

/** API path: search -> (episode id) -> player API -> resolve embeds. */
function apiStreamsFor(info, mediaType, season, episode) {
  var titles = [info.title, info.originalTitle].filter(function (v, i, a) { return v && a.indexOf(v) === i; });
  return apiFindPost(titles, mediaType).then(function (post) {
    if (!post || !post._id) return [];
    console.log('[LaMovie] API match: "' + post.title + '" (id ' + post._id + ")");
    var idPromise = Promise.resolve(String(post._id));
    if (mediaType !== "movie" && season && episode) {
      idPromise = apiEpisodeId(post._id, season, episode).then(function (epid) {
        if (epid) console.log("[LaMovie] Episodio S" + season + "E" + episode + " id:" + epid);
        return epid;
      });
    }
    return idPromise.then(function (postId) {
      if (!postId) return [];
      return apiPlayerEmbeds(postId).then(function (embeds) {
        if (!embeds.length) return [];
        console.log("[LaMovie] " + embeds.length + " embed(s) desde la API");
        return resolveEmbedsViaShared(embeds);
      });
    });
  }).catch(function (e) {
    console.log("[LaMovie] API path fallo: " + e.message);
    return [];
  });
}

function getStreams(tmdbId, mediaType, season, episode) {
  var resolvedType = mediaType === "series" ? "tv" : mediaType || "movie";
  try {
    console.log("[LaMovie] Buscando TMDB:" + tmdbId + " (" + resolvedType + ")" + (season ? " S" + season + "E" + episode : ""));
    return getTmdbInfo(tmdbId, resolvedType).then(function (info) {
      if (!info || !info.title) return [];
      console.log('[LaMovie] TMDB: "' + info.title + '" (' + info.year + ")");
      return apiStreamsFor(info, resolvedType, season, episode).then(function (apiStreams) {
        if (apiStreams && apiStreams.length) return apiStreams;
        console.log("[LaMovie] API sin resultados, usando scraping legacy");
        return legacyStreams(info, resolvedType, season, episode);
      });
    });
  } catch (e) {
    return Promise.resolve([]);
  }
}

function legacyStreams(info, resolvedType, season, episode) {
  return Promise.resolve().then(function () {
      return findContent(info.title, info.originalTitle, info.year, resolvedType, info.genres, info.originCountries).then(function (found) {
        if (!found || !found.url) {
          console.log("[LaMovie] No encontrado");
          return [];
        }
        var movieUrl = found.url.startsWith('http') ? found.url : BASE_URL + found.url;

        // Si es serie, necesitamos navegar al episodio
        var targetUrlPromise = Promise.resolve(movieUrl);
        if (resolvedType === "tv" && season && episode) {
          targetUrlPromise = get(movieUrl, { "Referer": BASE_URL + "/" }).then(function (html) {
            var $ = cheerio.load(html);
            var episodeUrl = null;
            $('.list-episodes a').each(function () {
              var txt = $(this).text().toLowerCase();
              if (txt.includes('temporada ' + season) && txt.includes('episodio ' + episode)) {
                episodeUrl = $(this).attr('href');
              }
            });
            if (!episodeUrl) {
              // Intentar busqueda por patrones mas simples si falla
              $('.list-episodes a').each(function () {
                var href = $(this).attr('href') || "";
                if (href.includes('-' + season + 'x' + episode) || href.includes('/episodio-' + episode)) {
                  episodeUrl = href;
                }
              });
            }
            return episodeUrl ? (episodeUrl.startsWith('http') ? episodeUrl : BASE_URL + episodeUrl) : null;
          });
        }

        return targetUrlPromise.then(function (targetUrl) {
          if (!targetUrl) return [];
          return get(targetUrl, { "Referer": BASE_URL + "/" }).then(function (html) {
            var $ = cheerio.load(html);
            var embeds = [];

            var langMap = {};
            $('.server-tab .tab').each(function() {
                var id = $(this).attr('data-id');
                var type = $(this).attr('data-type') || $(this).text();
                if (id && type) langMap[id] = type.trim().toLowerCase();
            });

            $('.lang-group').each(function() {
               var $group = $(this);
               var groupId = $group.attr('data-id');
               var langText = langMap[groupId] || $group.find('.lang-title').text().trim().toLowerCase() || "";
               
               var langLabel = "Desconocido"; 

              if (langText.includes('latino')) langLabel = "Latino";
              else if (langText.includes('espa\xF1ol') || langText.includes('castellano')) langLabel = "Castellano";
              else if (langText.includes('sub')) langLabel = "Subtitulado";

              if (langLabel === "Desconocido" && $group.hasClass('active')) langLabel = "Latino";

              if (langLabel !== "Latino") return;

               $group.find('.server-video').each(function() {
                  var videoUrl = $(this).attr('data-video');
                  var name = $(this).text().trim() || "Server";
                  if (videoUrl) {
                    embeds.push({ url: videoUrl, quality: "1080p", server: name, language: langLabel });
                  }
               });
            });

            if (!embeds.length) {
              return [];
            }
            console.log("[LaMovie] " + embeds.length + " embed(s) encontrados...");

            // Refactored processEmbeds logic to include language
            var results = [];
            var promises = embeds.map(function(embed) {
               var resolver = getResolver(embed.url);
               if (!resolver) return Promise.resolve();

               return resolver(embed.url).then(function(result) {
                  if (result && result.url) {
                    var serverName = getServerName(embed.url);
                    var isVerified = result.verified === true;
                    var qualityLabel = embed.quality || result.quality || "1080p";
                    var checkMark = isVerified ? " \u2705" : "";

                    var streamName = "La.movie - " + qualityLabel + checkMark;
                    var streamTitle = embed.language + " - " + serverName + " " + qualityLabel;

                    results.push({
                      name: streamName,
                      title: streamTitle,
                      url: result.url,
                      quality: qualityLabel,
                      verified: isVerified,
                      headers: result.headers || {}
                    });
                  }
               }).catch(function(e) { console.log("[LaMovie] Skip embed: " + e.message); });
            });

            return Promise.all(promises).then(function() {
               console.log("[LaMovie] Total final: " + results.length + " streams");
               return results;
            });
          });
        });
      });
    }).catch(function (err) {
      console.log("[LaMovie] Error: " + err.message);
      return [];
    });
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getStreams: getStreams
  };

  // --- UTILS: P.A.C.K.E.R. UNPACKER ---
  function unpack(payload, radix, symtab) {
    var chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var unbase = function (str) {
      var result = 0;
      for (var i = 0; i < str.length; i++) {
        var pos = chars.indexOf(str[i]);
        if (pos === -1) return NaN;
        result = result * radix + pos;
      }
      return result;
    };
    return payload.replace(/\b([0-9a-zA-Z]+)\b/g, function (match) {
      var idx = unbase(match);
      if (isNaN(idx) || idx >= symtab.length) return match;
      return (symtab[idx] && symtab[idx] !== '') ? symtab[idx] : match;
    });
  }
} else {
  global.getStreams = getStreams;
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
