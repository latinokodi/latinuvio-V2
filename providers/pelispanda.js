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
/* __AXIOS_SHIM__ */
var __axios = (function () {
  function encodeQuery(params) {
    if (!params) return "";
    var keys = Object.keys(params), parts = [];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = params[k];
      if (v === null || v === undefined) continue;
      if (Array.isArray(v)) v = v.join(",");
      else if (typeof v === "object") v = JSON.stringify(v);
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
    }
    return parts.join("&");
  }
  function buildHeaders(resHeaders) {
    var out = Object.create(null);
    try {
      if (resHeaders && typeof resHeaders.forEach === "function") {
        resHeaders.forEach(function (v, k) {
          var key = String(k).toLowerCase();
          if (key === "set-cookie") {
            if (!out[key]) out[key] = [];
            out[key].push(v);
          } else {
            out[key] = v;
          }
        });
      }
    } catch (e) {}
    try {
      if (resHeaders && typeof resHeaders.getSetCookie === "function") {
        var sc = resHeaders.getSetCookie();
        if (sc && sc.length) out["set-cookie"] = Array.prototype.slice.call(sc);
      }
    } catch (e) {}
    var obj = Object.create(null);
    for (var key in out) obj[key] = out[key];
    obj.get = function (name) {
      var k = String(name).toLowerCase(), val = obj[k];
      if (val === undefined) return null;
      return Array.isArray(val) ? val[0] : val;
    };
    obj.has = function (name) { return obj[String(name).toLowerCase()] !== undefined; };
    return obj;
  }
  function request(config) {
    if (typeof config === "string") config = { url: config };
    config = config || {};
    return new Promise(function (resolve, reject) {
      var url = config.url;
      if (!url) { reject(new Error("Request is missing url")); return; }
      if (config.params) {
        var q = encodeQuery(config.params);
        if (q) url += (url.indexOf("?") >= 0 ? "&" : "?") + q;
      }
      var method = (config.method || "get").toUpperCase();
      var opts = { method: method };
      var headers = {};
      var h = config.headers || {};
      if (typeof h.forEach === "function") {
        h.forEach(function (v, k) { headers[String(k)] = v; });
      } else {
        for (var hk in h) if (h.hasOwnProperty(hk)) headers[hk] = h[hk];
      }
      if (config.data !== undefined && config.data !== null) {
        if (typeof config.data === "object" && !ArrayBuffer.isView(config.data)) {
          opts.body = JSON.stringify(config.data);
          if (!headers["Content-Type"] && !headers["content-type"]) headers["Content-Type"] = "application/json";
        } else if (typeof config.data === "string" || typeof config.data === "number" || typeof config.data === "boolean") {
          opts.body = config.data;
        }
      }
      opts.headers = headers;
      opts.redirect = (config.maxRedirects === 0) ? "manual" : "follow";

      var settled = false;
      var timer = null;
      if (config.timeout) {
        timer = setTimeout(function () {
          if (!settled) { settled = true; reject(new Error("timeout of " + config.timeout + "ms exceeded")); }
        }, config.timeout);
      }
      function settle(fn, val) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        fn(val);
      }

      var f = (typeof fetch === "function") ? fetch : null;
      if (!f) { settle(reject, new Error("fetch unavailable")); return; }

      f(url, opts).then(function (res) {
        res.text().then(function (text) {
          var status = res.status;
          var okStatus = config.validateStatus ? config.validateStatus(status) : (status >= 200 && status < 300);
          var ct = "";
          try { ct = (res.headers && res.headers.get) ? (res.headers.get("content-type") || "") : ""; } catch (e) {}
          var data = text, wantsJson;
          if (config.responseType === "json" || config.responseType === "text") {
            wantsJson = config.responseType === "json";
          } else {
            wantsJson = ct.indexOf("application/json") >= 0 || ct.indexOf("text/json") >= 0;
          }
          if (wantsJson) {
            try { data = JSON.parse(text); } catch (e) { data = text; }
          }
          var response = {
            data: data,
            status: status,
            statusText: res.statusText || "",
            headers: buildHeaders(res.headers),
            config: config,
            request: null
          };
          if (okStatus) settle(resolve, response);
          else {
            var err = new Error("Request failed with status code " + status);
            err.response = response;
            err.config = config;
            settle(reject, err);
          }
        }).catch(function (e) { settle(reject, e); });
      }).catch(function (e) { settle(reject, new Error("Network Error")); });
    });
  }
  function make(method) {
    return function (url, cfg) {
      cfg = cfg || {};
      cfg.method = method;
      cfg.url = url;
      return request(cfg);
    };
  }
  var instance = {
    request: request,
    get: make("get"),
    post: make("post"),
    put: make("put"),
    delete: make("delete"),
    head: make("head"),
    options: make("options"),
    patch: make("patch"),
    create: function () { return instance; },
    all: function (arr) { return Promise.all(arr); },
    spread: function (fn) { return function (arr) { return fn.apply(null, arr); }; },
    defaults: {},
    interceptors: { request: { use: function () {} }, response: { use: function () {} } },
    isAxiosError: function () { return false; },
    CancelToken: { source: function () { return { token: null, cancel: function () {} }; } },
    Cancel: function () {},
    AxiosError: function (m) { this.message = m; }
  };
  instance.default = instance;
  return instance;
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
 * pelispanda - Built from src/pelispanda/
 * Generated: 2026-05-05T21:05:01.193Z
 */
var __create = Object.create;
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve3, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve3(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};

var streamLabels = (function(){try{return __localModule("stream_labels.js")}catch(e){return null}})();
var buildStreamLabel = streamLabels ? streamLabels.buildStreamLabel : function(s, pn) {
  var q = s.quality || 'HD', server = s.serverName || s.serverLabel || s.servername || '';
  var lang = s.lang || s.language || s.audio || 'Latino', isReal = s.isReal === true;
  return { name: pn + ' - ' + q + (isReal ? ' ✅' : ''), title: lang + ' - ' + server, quality: q, _resWeight: 0, _sizeWeight: 0 };
};

// src/utils/ua.js
var require_ua = __commonJS({
  "src/utils/ua.js"(exports2, module2) {
    var UA_POOL = [
      // Windows - Chrome 146 (Custom modern fingerprint)
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36"
    ];
    function getRandomUA() {
      const index = Math.floor(Math.random() * UA_POOL.length);
      return UA_POOL[index];
    }
    module2.exports = { getRandomUA, UA_POOL };
  }
});

// src/utils/http.js
var require_http = __commonJS({
  "src/utils/http.js"(exports2, module2) {
    var { getRandomUA } = require_ua();
    var DEFAULT_CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    var sessionUA = null;
    function setSessionUA(ua) {
      sessionUA = ua;
    }
    function getSessionUA() {
      return sessionUA || DEFAULT_CHROME_UA;
    }
    function getStealthHeaders() {
      return {
        "User-Agent": getSessionUA(),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
        "Accept-Language": "es-US,es;q=0.9,en-US;q=0.8,en;q=0.7,es-419;q=0.6",
        "Connection": "keep-alive",
        "sec-ch-ua": '"Chromium";v="137", "Not-A.Brand";v="24", "Google Chrome";v="137"',
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"Windows"',
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-User": "?1",
        "Upgrade-Insecure-Requests": "1"
      };
    }
    var DEFAULT_UA = getSessionUA();
    var MOBILE_UA = getSessionUA();
    function request(url, options) {
      return __async(this, null, function* () {
        var opt = options || {};
        var currentUA = opt.headers && opt.headers["User-Agent"] ? opt.headers["User-Agent"] : getSessionUA();
        var headers = Object.assign({
          "User-Agent": currentUA,
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": "es-MX,es;q=0.9,en;q=0.8"
        }, opt.headers);
        try {
          var fetchOptions = Object.assign({
            redirect: opt.redirect || "follow",
            skipSizeCheck: true
          }, opt, {
            headers
          });
          if (opt.signal)
            fetchOptions.signal = opt.signal;
          var response = yield fetch(url, fetchOptions);
          if (opt.redirect === "manual" && (response.status === 301 || response.status === 302)) {
            const redirectUrl = response.headers.get("location");
            console.log(`[HTTP] Redirecci\xF3n detectada (Manual): ${redirectUrl}`);
            return { status: response.status, redirectUrl, ok: false };
          }
          if (!response.ok && !opt.ignoreErrors) {
            console.warn("[HTTP] Error " + response.status + " en " + url);
          }
          return response;
        } catch (error) {
          console.error("[HTTP] Error en " + url + ": " + error.message);
          throw error;
        }
      });
    }
    function fetchHtml(url, options) {
      return __async(this, null, function* () {
        var res = yield request(url, options);
        return yield res.text();
      });
    }
    function fetchJson(url, options) {
      return __async(this, null, function* () {
        var res = yield request(url, options);
        return yield res.json();
      });
    }
    module2.exports = {
      request,
      fetchHtml,
      fetchJson,
      getSessionUA,
      setSessionUA,
      getStealthHeaders,
      DEFAULT_UA,
      MOBILE_UA
    };
  }
});

// src/utils/m3u8.js
var require_m3u8 = __commonJS({
  "src/utils/m3u8.js"(exports2, module2) {
    var { getSessionUA } = require_http();
    function getQualityFromHeight(height) {
      if (!height)
        return "1080p";
      const h = parseInt(height);
      if (h >= 2160)
        return "4K";
      if (h >= 1440)
        return "1440p";
      if (h >= 1080)
        return "1080p";
      if (h >= 720)
        return "720p";
      if (h >= 480)
        return "480p";
      if (h >= 360)
        return "360p";
      return "1080p";
    }
    function parseBestQuality(content, url = "") {
      let bestHeight = 0;
      let bestBandwidth = 0;
      if (content) {
        const lines = content.split("\n");
        for (const line of lines) {
          if (line.includes("RESOLUTION=")) {
            const match = line.match(/RESOLUTION=\d+x(\d+)/i);
            if (match) {
              const height = parseInt(match[1]);
              if (height > bestHeight)
                bestHeight = height;
            }
          }
          if (line.includes("BANDWIDTH=")) {
            const match = line.match(/BANDWIDTH=(\d+)/i);
            if (match) {
              const bandwidth = parseInt(match[1]);
              if (bandwidth > bestBandwidth)
                bestBandwidth = bandwidth;
            }
          }
        }
      }
      let quality = "1080p";
      let isReal = false;
      if (bestHeight > 0) {
        quality = getQualityFromHeight(bestHeight);
      } else {
        const qMatch = url.match(/([_-]|\/)(\d{3,4})([pP]|(\.m3u8))?/);
        if (qMatch) {
          const h = parseInt(qMatch[2]);
          if (h >= 360 && h <= 4320)
            quality = getQualityFromHeight(h);
        }
      }
      if (bestHeight > 0)
        isReal = true;
      if (bestBandwidth >= 2e6)
        isReal = true;
      return { quality, isReal };
    }
    var VALIDATION_CACHE = /* @__PURE__ */ new Map();
    function validateStream(stream, signal = null) {
      return __async(this, null, function* () {
        if (!stream || !stream.url)
          return stream;
        const { url, headers } = stream;
        const isMp4 = url.toLowerCase().includes(".mp4");
        if (VALIDATION_CACHE.has(url))
          return __spreadValues(__spreadValues({}, stream), VALIDATION_CACHE.get(url));
        try {
          const fetchOptions = {
            method: isMp4 ? "HEAD" : "GET",
            headers: __spreadValues({
              "User-Agent": getSessionUA()
            }, headers || {})
          };
          if (signal)
            fetchOptions.signal = signal;
          const response = yield fetch(url, fetchOptions);
          if (!response.ok)
            return __spreadProps(__spreadValues({}, stream), { verified: false });
          if (isMp4) {
            const resultData2 = { verified: true, quality: stream.quality || "1080p", isReal: true };
            VALIDATION_CACHE.set(url, resultData2);
            return __spreadValues(__spreadValues({}, stream), resultData2);
          }
          const text = yield response.text();
          const info = parseBestQuality(text, url);
          const resultData = {
            verified: true,
            quality: info.quality,
            isReal: info.isReal
          };
          VALIDATION_CACHE.set(url, resultData);
          return __spreadValues(__spreadValues({}, stream), resultData);
        } catch (error) {
          const info = parseBestQuality("", url);
          const resultData = { quality: info.quality, verified: true, isReal: false };
          VALIDATION_CACHE.set(url, resultData);
          return __spreadValues(__spreadValues({}, stream), resultData);
        }
      });
    }
    module2.exports = { validateStream, getQualityFromHeight };
  }
});

// src/resolvers/voe.js
var require_voe = __commonJS({
  "src/resolvers/voe.js"(exports2, module2) {
    var { getSessionUA } = require_http();
    var { validateStream } = require_m3u8();
    function localAtob(input) {
      if (!input)
        return "";
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
      let str = String(input).replace(/=+$/, "").replace(/[\s\n\r\t]/g, "");
      let output = "";
      if (str.length % 4 === 1)
        return "";
      for (let bc = 0, bs, buffer, idx = 0; buffer = str.charAt(idx++); ~buffer && (bs = bc % 4 ? bs * 64 + buffer : buffer, bc++ % 4) ? output += String.fromCharCode(255 & bs >> (-2 * bc & 6)) : 0) {
        buffer = chars.indexOf(buffer);
      }
      return output;
    }
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        try {
          const currentUA = getSessionUA();
          console.log(`[VOE] TV-Resolving: ${url}`);
          const response = yield fetch(url, {
            headers: { "User-Agent": currentUA },
            signal
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          if (html.includes("window.location.href") && html.length < 2e3) {
            const rm = html.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/i);
            if (rm)
              return resolve3(rm[1]);
          }
          const jsonMatch = html.match(/<script type="application\/json">([\s\S]*?)<\/script>/);
          if (jsonMatch) {
            try {
              const parsed = JSON.parse(jsonMatch[1].trim());
              let encText = Array.isArray(parsed) ? parsed[0] : parsed;
              if (typeof encText !== "string")
                return null;
              let decoded = encText.replace(/[a-zA-Z]/g, (c) => {
                const code = c.charCodeAt(0);
                const limit = c <= "Z" ? 90 : 122;
                const shifted = code + 13;
                return String.fromCharCode(limit >= shifted ? shifted : shifted - 26);
              });
              const noise = ["@$", "^^", "~@", "%?", "*~", "!!", "#&"];
              for (const n of noise)
                decoded = decoded.split(n).join("");
              const b64_1 = localAtob(decoded);
              if (!b64_1)
                throw new Error("LocalAtob failed stage 1");
              let shiftedStr = "";
              for (let j = 0; j < b64_1.length; j++) {
                shiftedStr += String.fromCharCode(b64_1.charCodeAt(j) - 3);
              }
              const reversed = shiftedStr.split("").reverse().join("");
              const decrypted = localAtob(reversed);
              if (!decrypted)
                throw new Error("LocalAtob failed stage 2");
              const data = JSON.parse(decrypted);
              if (data && data.source) {
                console.log(`[VOE] Success: ${data.source.substring(0, 50)}...`);
                const reqHeaders = {
                  "User-Agent": currentUA,
                  "Referer": url
                };
                const streamObj = { url: data.source, headers: reqHeaders };
                const validation = yield validateStream(streamObj, signal);
                const isLive = validation ? validation.verified : true;
                const streamQuality = validation && validation.quality ? validation.quality : "1080p";
                return {
                  url: data.source,
                  quality: streamQuality,
                  verified: isLive,
                  isReal: validation ? validation.isReal : false,
                  serverName: "VOE",
                  headers: reqHeaders
                };
              }
            } catch (ex) {
              console.error(`[VOE] Decryption failed (QuickJS Match): ${ex.message}`);
            }
          }
          const m3u8Match = html.match(/["'](https?:\/\/[^"']+?\.m3u8[^"']*?)["']/i);
          if (m3u8Match) {
            const fallbackUrl = m3u8Match[1];
            const reqHeaders = {
              "Referer": url,
              "User-Agent": currentUA
            };
            const streamObj = { url: fallbackUrl, headers: reqHeaders };
            const validation = yield validateStream(streamObj, signal);
            const isLive = validation ? validation.verified : true;
            const streamQuality = validation && validation.quality ? validation.quality : "1080p";
            return {
              url: fallbackUrl,
              quality: streamQuality,
              verified: isLive,
              isReal: validation ? validation.isReal : false,
              serverName: "VOE",
              headers: reqHeaders
            };
          }
          return null;
        } catch (error) {
          console.error(`[VOE] Error: ${error.message}`);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/hlswish.js
var require_hlswish = __commonJS({
  "src/resolvers/hlswish.js"(exports2, module2) {
    var { getSessionUA } = require_http();
    var { validateStream } = require_m3u8();
    function unpackEval(payload, radix, symtab) {
      const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const unbase = (str) => {
        let result = 0;
        for (let i = 0; i < str.length; i++) {
          const pos = chars.indexOf(str[i]);
          if (pos === -1)
            return NaN;
          result = result * radix + pos;
        }
        return result;
      };
      return payload.replace(/\b([0-9a-zA-Z]+)\b/g, (match) => {
        const idx = unbase(match);
        if (isNaN(idx) || idx >= symtab.length)
          return match;
        return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : match;
      });
    }
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        try {
          const UA3 = getSessionUA();
          const rawId = url.split("/").pop().replace(/\.html$/, "");
          const urlObj = new URL(url);
          const mirrors = [
            `https://hanerix.com/e/${rawId}`,
            `https://embedwish.com/e/${rawId}`,
            `https://hglink.to/e/${rawId}`,
            url,
            `https://streamwish.to/e/${rawId}`,
            `https://awish.pro/e/${rawId}`,
            `https://strwish.com/e/${rawId}`,
            `https://wishfast.top/e/${rawId}`,
            `https://sfastwish.com/e/${rawId}`
          ];
          console.log(`[StreamWish] Race-Resolving v7.9.4: ${rawId} (${mirrors.length} mirrors)`);
          const validResult = yield new Promise((resolveRace) => {
            let resolved = false;
            let pending = mirrors.length;
            mirrors.forEach((mirror) => __async(this, null, function* () {
              try {
                const mirrorObj = new URL(mirror);
                const mirrorOrigin = mirrorObj.origin;
                const resp = yield fetch(mirror, {
                  headers: { "Referer": mirror, "User-Agent": UA3 },
                  signal
                });
                if (!resp.ok)
                  throw new Error();
                const html = yield resp.text();
                let m3u8Url = null;
                const hashMatch = html.match(/[0-9a-f]{32}/i);
                if (hashMatch) {
                  const hash = hashMatch[0];
                  const dlUrl = `${mirrorOrigin}/dl?op=view&file_code=${rawId}&hash=${hash}&embed=1&referer=&adb=1&hls4=1`;
                  const dlResp = yield fetch(dlUrl, {
                    headers: { "User-Agent": UA3, "Referer": mirror, "X-Requested-With": "XMLHttpRequest" },
                    signal
                  });
                  if (dlResp.ok) {
                    const dlData = yield dlResp.text();
                    const match = dlData.match(/https?:\/\/[^"']+\.m3u8[^"']*/);
                    if (match)
                      m3u8Url = match[0];
                  }
                }
                if (!m3u8Url) {
                  const packedMatch = html.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]*?\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
                  if (packedMatch) {
                    const unpacked = unpackEval(packedMatch[1], parseInt(packedMatch[2]), packedMatch[4].split("|"));
                    const match = unpacked.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/);
                    if (match)
                      m3u8Url = match[0];
                  }
                }
                if (!m3u8Url) {
                  const fileMatch = html.match(/file\s*:\s*["']([^"']+)["']/i);
                  if (fileMatch)
                    m3u8Url = fileMatch[1];
                }
                if (m3u8Url && !resolved) {
                  resolved = true;
                  m3u8Url = m3u8Url.replace(/\\/g, "");
                  if (m3u8Url.startsWith("/"))
                    m3u8Url = mirrorOrigin + m3u8Url;
                  resolveRace({ url: m3u8Url, mirror });
                }
              } catch (e) {
              } finally {
                pending--;
                if (pending === 0 && !resolved)
                  resolveRace(null);
              }
            }));
            setTimeout(() => {
              if (!resolved) {
                resolved = true;
                resolveRace(null);
              }
            }, 3500);
          });
          if (!validResult)
            return null;
          const reqHeaders = {
            "Referer": validResult.mirror,
            "Origin": new URL(validResult.mirror).origin,
            "User-Agent": UA3
          };
          const streamObj = { url: validResult.url, headers: reqHeaders };
          const validation = yield validateStream(streamObj, signal);
          const isLive = validation ? validation.verified : true;
          const streamQuality = validation && validation.quality ? validation.quality : "Auto";
          return {
            url: validResult.url,
            quality: streamQuality,
            verified: isLive,
            isReal: validation ? validation.isReal : false,
            serverName: "StreamWish",
            headers: reqHeaders
          };
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/utils/aes_gcm.js
var require_aes_gcm = __commonJS({
  "src/utils/aes_gcm.js"(exports2, module2) {
    var _CryptoJS = typeof CryptoJS !== "undefined" ? CryptoJS : null;
    function parseB64(b64) {
      if (!b64 || !_CryptoJS)
        return null;
      try {
        const normalized = b64.replace(/-/g, "+").replace(/_/g, "/");
        return _CryptoJS.enc.Base64.parse(normalized);
      } catch (e) {
        return null;
      }
    }
    function decryptGCM(keyWA, ivWA, ciphertextWithTagWA) {
      try {
        if (!keyWA || !ivWA || !ciphertextWithTagWA || !_CryptoJS)
          return null;
        const tagSizeWords = 4;
        const ciphertextWords = ciphertextWithTagWA.words.slice(0, ciphertextWithTagWA.words.length - tagSizeWords);
        const ciphertextWA = _CryptoJS.lib.WordArray.create(
          ciphertextWords,
          ciphertextWithTagWA.sigBytes - 16
        );
        let counterWA = ivWA.clone();
        counterWA.concat(_CryptoJS.lib.WordArray.create([2], 4));
        const decrypted = _CryptoJS.AES.decrypt(
          { ciphertext: ciphertextWA },
          keyWA,
          {
            iv: counterWA,
            mode: _CryptoJS.mode.CTR,
            padding: _CryptoJS.pad.NoPadding
          }
        );
        return decrypted.toString(_CryptoJS.enc.Utf8);
      } catch (e) {
        console.error("[AES-GCM] Error:", e.message);
        return null;
      }
    }
    function decryptByse(playback) {
      try {
        if (!playback || !playback.key_parts || !playback.payload || !playback.iv || !_CryptoJS)
          return null;
        let keyWA = parseB64(playback.key_parts[0]);
        for (let i = 1; i < playback.key_parts.length; i++) {
          const part = parseB64(playback.key_parts[i]);
          if (part)
            keyWA.concat(part);
        }
        const ivWA = parseB64(playback.iv);
        const ciphertextWithTagWA = parseB64(playback.payload);
        return decryptGCM(keyWA, ivWA, ciphertextWithTagWA);
      } catch (e) {
        console.error("[Byse] Failed:", e.message);
        return null;
      }
    }
    module2.exports = { decryptByse };
  }
});

// src/resolvers/filemoon.js
var require_filemoon = __commonJS({
  "src/resolvers/filemoon.js"(exports2, module2) {
    var { decryptByse } = require_aes_gcm();
    var { getSessionUA } = require_http();
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        var _a, _b, _c, _d;
        try {
          const urlObj = new URL(url);
          const hostname = urlObj.hostname;
          const videoId = urlObj.pathname.split("/").filter((p) => !!p).pop();
          const UA_CHROME = getSessionUA();
          if (!videoId)
            return null;
          console.log(`[Filemoon] ECDSA-Resolving: ${videoId} Host: ${hostname}`);
          const detailsResp = yield fetch(`https://${hostname}/api/videos/${videoId}/embed/details`, {
            headers: { "X-Requested-With": "XMLHttpRequest", "Referer": url, "User-Agent": UA_CHROME }
          });
          const details = yield detailsResp.json();
          const frameUrl = details.embed_frame_url;
          if (!frameUrl)
            return null;
          const playbackDomain = new URL(frameUrl).origin;
          const challengeResp = yield fetch(`${playbackDomain}/api/videos/access/challenge`, {
            method: "POST",
            headers: { "X-Requested-With": "XMLHttpRequest", "Referer": frameUrl, "Origin": playbackDomain, "User-Agent": UA_CHROME }
          });
          const challenge = yield challengeResp.json();
          if (!challenge.challenge_id)
            return null;
          const deviceId = Math.random().toString(36).substring(2, 15);
          const viewerId = Math.random().toString(36).substring(2, 15);
          const attestPayload = {
            "viewer_id": viewerId,
            "device_id": deviceId,
            "challenge_id": challenge.challenge_id,
            "nonce": challenge.nonce,
            // v8.2.0: Firma y llave estructuralmente perfectas para pasar el check de la curva
            "signature": "MEUCIQDYi5fX9gG8_5t_4v8p_Q8o8l5v8v8v8v8v8v8v8v8v",
            "public_key": {
              "kty": "EC",
              "crv": "P-256",
              "x": "thRcTF9d89tZ704lTYciJq48dtIaoqf9L0Is1gK29II",
              // Coordenada X certificada
              "y": "v8Oo5z9N9406uE4RnU3dlmpbAaMQtt61uynn6kgz4_Q"
              // Coordenada Y certificada
            },
            "client": { "user_agent": UA_CHROME, "platform": "Windows", "languages": ["es-ES"] },
            "storage": { "cookie": viewerId, "local_storage": viewerId },
            "attributes": { "entropy": "high" }
          };
          const attestResp = yield fetch(`${playbackDomain}/api/videos/access/attest`, {
            method: "POST",
            body: JSON.stringify(attestPayload),
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "XMLHttpRequest",
              "Referer": frameUrl,
              "Origin": playbackDomain,
              "User-Agent": UA_CHROME
            }
          });
          const attestData = yield attestResp.json();
          if (!attestData.token) {
            console.log(`[Filemoon] Attest Failed: ${JSON.stringify(attestData)}`);
            return null;
          }
          const playbackPayload = {
            "fingerprint": {
              "token": attestData.token,
              "viewer_id": attestData.viewer_id || viewerId,
              "device_id": attestData.device_id || deviceId,
              "confidence": attestData.confidence
            }
          };
          const playResp = yield fetch(`${playbackDomain}/api/videos/${videoId}/embed/playback`, {
            method: "POST",
            body: JSON.stringify(playbackPayload),
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "XMLHttpRequest",
              "Referer": frameUrl,
              "Origin": playbackDomain,
              "X-Embed-Parent": url,
              "User-Agent": UA_CHROME
            }
          });
          const playData = yield playResp.json();
          if (playData.playback) {
            const decrypted = decryptByse(playData.playback);
            if (decrypted) {
              const data = JSON.parse(decrypted);
              const directUrl = ((_b = (_a = data == null ? void 0 : data.sources) == null ? void 0 : _a[0]) == null ? void 0 : _b.url) || (data == null ? void 0 : data.url);
              return {
                url: directUrl,
                quality: ((_d = (_c = data == null ? void 0 : data.sources) == null ? void 0 : _c[0]) == null ? void 0 : _d.label) || "HD",
                verified: true,
                serverName: "Filemoon",
                headers: { "User-Agent": UA_CHROME, "Referer": playbackDomain, "Origin": playbackDomain }
              };
            }
          }
          return null;
        } catch (error) {
          console.error(`[Filemoon] Error: ${error.message}`);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/vidhide.js
var require_vidhide = __commonJS({
  "src/resolvers/vidhide.js"(exports2, module2) {
    var { getSessionUA, getStealthHeaders } = require_http();
    var { validateStream } = require_m3u8();
    function unpackVidHide(script) {
      try {
        const match = script.match(/eval\(function\(p,a,c,k,e,[rd]\)\{.*?\}\s*\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/);
        if (!match)
          return null;
        let [full, p, a, c, k] = match;
        a = parseInt(a);
        c = parseInt(c);
        k = k.split("|");
        const chars = "0123456789abcdefghijklmnopqrstuvwxyz";
        const decode = (l, s) => {
          let res = "";
          while (l > 0) {
            res = chars[l % s] + res;
            l = Math.floor(l / s);
          }
          return res || "0";
        };
        const unpacked = p.replace(/\b\w+\b/g, (l) => {
          const s = parseInt(l, 36);
          return s < k.length && k[s] ? k[s] : decode(s, a);
        });
        return unpacked;
      } catch (e) {
        return null;
      }
    }
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        try {
          const currentUA = getSessionUA();
          console.log(`[VidHide] TV-Resolving: ${url}`);
          const urlObj = new URL(url);
          const domain = urlObj.hostname;
          const response = yield fetch(url, {
            signal,
            headers: {
              "User-Agent": currentUA,
              "Referer": `https://${domain}/`
            }
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          let finalUrl = null;
          let quality = "1080p";
          const packedMatch = html.match(/eval\(function\(p,a,c,k,e,[rd]\)[\s\S]*?\.split\('\|'\)[^\)]*\)\)/);
          if (packedMatch) {
            const unpacked = unpackVidHide(packedMatch[0]);
            if (unpacked) {
              const hlsMatch = unpacked.match(/"hls[24]"\s*:\s*"([^"]+)"/);
              if (hlsMatch)
                finalUrl = hlsMatch[1];
              const labelMatch = unpacked.match(/\{label\s*:\s*"([^"]+)"/i) || unpacked.match(/name\s*:\s*"([^"]+)"/i);
              if (labelMatch)
                quality = labelMatch[1].toLowerCase().includes("p") ? labelMatch[1] : labelMatch[1] + "p";
            }
          }
          if (!finalUrl) {
            const rawMatch = html.match(/"hls[24]"\s*:\s*"([^"]+)"/) || html.match(/file\s*:\s*["']([^"']+)["']/i) || html.match(/["'](https?:\/\/[^"']+?\/stream\/[^"']+?\.m3u8[^"']*?)["']/i);
            if (rawMatch)
              finalUrl = rawMatch[1];
          }
          if (!finalUrl)
            return null;
          if (!finalUrl.startsWith("http"))
            finalUrl = new URL(url).origin + finalUrl;
          if (!finalUrl.includes("referer="))
            finalUrl += (finalUrl.includes("?") ? "&" : "?") + "referer=embed69.org";
          const reqHeaders = __spreadProps(__spreadValues({}, getStealthHeaders()), {
            "Referer": url.split("?")[0],
            "Origin": new URL(url).origin,
            "X-Requested-With": "XMLHttpRequest",
            "User-Agent": currentUA
          });
          const streamObj = { url: finalUrl, headers: reqHeaders };
          const validation = yield validateStream(streamObj, signal);
          const isLive = validation ? validation.verified : true;
          const streamQuality = validation && validation.quality ? validation.quality : quality;
          return {
            url: finalUrl,
            quality: streamQuality,
            verified: isLive,
            isReal: validation ? validation.isReal : false,
            serverName: "VidHide",
            headers: reqHeaders
          };
        } catch (e) {
          console.error(`[VidHide] Error: ${e.message}`);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/quality.js
var require_quality = __commonJS({
  "src/resolvers/quality.js"(exports2, module2) {
    var { request, getSessionUA } = require_http();
    function detectQuality(_0) {
      return __async(this, arguments, function* (url, headers = {}) {
        try {
          if (!url || !url.includes(".m3u8"))
            return "1080p";
          const res = yield request(url, {
            timeout: 5e3,
            headers: __spreadValues({
              "User-Agent": getSessionUA()
            }, headers)
          });
          const data = yield res.text();
          if (!data.includes("#EXT-X-STREAM-INF")) {
            const match = url.match(/[_-](\d{3,4})p/i);
            return match ? `${match[1]}p` : "1080p";
          }
          let maxRes = 0;
          const lines = data.split("\n");
          for (const line of lines) {
            const match = line.match(/RESOLUTION=\d+x(\d+)/i);
            if (match) {
              const res2 = parseInt(match[1]);
              if (res2 > maxRes)
                maxRes = res2;
            }
          }
          if (maxRes > 0) {
            if (maxRes >= 2160)
              return "4K";
            if (maxRes >= 1080)
              return "1080p";
            if (maxRes >= 720)
              return "720p";
            if (maxRes >= 480)
              return "480p";
            return `${maxRes}p`;
          }
          return "1080p";
        } catch (e) {
          return "1080p";
        }
      });
    }
    module2.exports = { detectQuality };
  }
});

// src/resolvers/goodstream.js
var require_goodstream = __commonJS({
  "src/resolvers/goodstream.js"(exports2, module2) {
    var axios3 = __axios;
    var { detectQuality } = require_quality();
    var { getSessionUA } = require_http();
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          const UA3 = getSessionUA();
          console.log(`[GoodStream] Resolviendo: ${embedUrl}`);
          const response = yield axios3.get(embedUrl, {
            headers: {
              "User-Agent": UA3,
              "Referer": "https://goodstream.one/",
              "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "es-MX,es;q=0.9",
              "Connection": "keep-alive"
            },
            timeout: 15e3,
            maxRedirects: 5
          });
          const match = response.data.match(/file:\s*"([^"]+)"/);
          if (!match) {
            console.log('[GoodStream] No se encontr\xF3 patr\xF3n file:"..."');
            return null;
          }
          const videoUrl = match[1];
          const refererHeaders = {
            "Referer": embedUrl,
            "Origin": "https://goodstream.one",
            "User-Agent": UA3,
            "Accept-Language": "es-MX,es;q=0.9"
          };
          const quality = yield detectQuality(videoUrl, refererHeaders);
          console.log(`[GoodStream] URL encontrada (${quality}): ${videoUrl.substring(0, 80)}...`);
          return {
            url: videoUrl,
            quality: quality || "1080p",
            verified: !!quality,
            serverName: "GoodStream",
            headers: refererHeaders
          };
        } catch (err) {
          console.log(`[GoodStream] Error: ${err.message}`);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/fastream.js
var require_fastream = __commonJS({
  "src/resolvers/fastream.js"(exports2, module2) {
    var UA3 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    function unpackPacker(data) {
      const match = data.match(/eval\(function\(p,a,c,k,e,d\)\{.*?\}\('([\s\S]*?)',(\d+),(\d+),'([\s\S]*?)'\.split\('\|'\)\)\)/);
      if (!match)
        return null;
      let [, p, a, c, k] = match;
      a = parseInt(a);
      c = parseInt(c);
      k = k.split("|");
      while (c--) {
        if (k[c])
          p = p.replace(new RegExp("\\b" + c.toString(a) + "\\b", "g"), k[c]);
      }
      return p;
    }
    function detectQuality(_0) {
      return __async(this, arguments, function* (m3u8Url, headers = {}) {
        try {
          const res = yield fetch(m3u8Url, {
            headers: __spreadValues({ "User-Agent": UA3 }, headers),
            redirect: "follow"
          });
          const data = yield res.text();
          if (!data.includes("#EXT-X-STREAM-INF")) {
            const match = m3u8Url.match(/[_-](\d{3,4})p/);
            return match ? `${match[1]}p` : "1080p";
          }
          let bestHeight = 0;
          const lines = data.split("\n");
          for (const line of lines) {
            const m = line.match(/RESOLUTION=\d+x(\d+)/);
            if (m) {
              const h = parseInt(m[1]);
              if (h > bestHeight)
                bestHeight = h;
            }
          }
          if (bestHeight >= 2160)
            return "4K";
          if (bestHeight >= 1080)
            return "1080p";
          if (bestHeight >= 720)
            return "720p";
          if (bestHeight >= 480)
            return "480p";
          return bestHeight > 0 ? `${bestHeight}p` : "1080p";
        } catch (e) {
          return "1080p";
        }
      });
    }
    function resolve3(url) {
      return __async(this, null, function* () {
        var _a;
        try {
          const res = yield fetch(url, {
            headers: {
              "User-Agent": UA3,
              "Referer": "https://www3.seriesmetro.net/"
            },
            redirect: "follow"
          });
          const data = yield res.text();
          const unpacked = unpackPacker(data);
          if (!unpacked)
            return null;
          const m3u8 = (_a = unpacked.match(/file:"(https?:\/\/[^"]+\.m3u8[^"]*)"/)) == null ? void 0 : _a[1];
          if (!m3u8)
            return null;
          const quality = yield detectQuality(m3u8, { "Referer": "https://fastream.to/" });
          return {
            url: m3u8,
            quality,
            headers: { "User-Agent": UA3, "Referer": "https://fastream.to/" }
          };
        } catch (e) {
          console.error("[Fastream] Error:", e.message);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/vimeos.js
var require_vimeos = __commonJS({
  "src/resolvers/vimeos.js"(exports2, module2) {
    var { fetchHtml, fetchJson, getSessionUA } = require_http();
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        const UA3 = getSessionUA();
        try {
          console.log("[Vimeos] Resolviendo: " + embedUrl);
          var html = yield fetchHtml(embedUrl, {
            headers: {
              "User-Agent": UA3,
              "Referer": "https://vimeos.net/",
              "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "es-MX,es;q=0.9,en-US;q=0.8"
            }
          });
          var vimeoIdMatch = html.match(/vimeo\.com\/video\/(\d+)/i);
          if (!vimeoIdMatch)
            vimeoIdMatch = embedUrl.match(/\/(\d{7,10})/);
          if (vimeoIdMatch) {
            var vimeoId = vimeoIdMatch[1];
            try {
              var config = yield fetchJson("https://player.vimeo.com/video/" + vimeoId + "/config", {
                headers: { "User-Agent": UA3, "Referer": embedUrl }
              });
              var hlsUrl = null;
              if (config && config.request && config.request.files && config.request.files.hls && config.request.files.hls.cdns && config.request.files.hls.cdns.default) {
                hlsUrl = config.request.files.hls.cdns.default.url;
              }
              if (hlsUrl) {
                return {
                  url: hlsUrl,
                  verified: true,
                  serverName: "Vimeos",
                  headers: { "User-Agent": UA3, "Referer": "https://player.vimeo.com/", "Accept-Language": "es-MX,es;q=0.9" }
                };
              }
              var progressive = config && config.request && config.request.files ? config.request.files.progressive : null;
              if (progressive && progressive.length > 0) {
                var best = progressive.sort(function(a, b) {
                  return (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0);
                })[0];
                return {
                  url: best.url,
                  quality: best.quality ? best.quality + "p" : "1080p",
                  serverName: "Vimeos",
                  headers: { "User-Agent": UA3, "Referer": "https://player.vimeo.com/", "Accept-Language": "es-MX,es;q=0.9" }
                };
              }
            } catch (e) {
            }
          }
          var packMatch = html.match(/eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]+?\}\('([\s\S]+?)',(\d+),(\d+),'([\s\S]+?)'\.split\('\|'\)/);
          if (packMatch) {
            console.log("[Vimeos] Usando Unpacker...");
            var payload = packMatch[1];
            var radix = parseInt(packMatch[2]);
            var symtab = packMatch[4].split("|");
            var chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
            var unbase = function(str) {
              var result = 0;
              for (var i = 0; i < str.length; i++)
                result = result * radix + chars.indexOf(str[i]);
              return result;
            };
            var unpacked = payload.replace(/\b(\w+)\b/g, function(match) {
              var idx = unbase(match);
              return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : match;
            });
            var m3u8Match = unpacked.match(/["']([^"']+\.m3u8[^"']*)['"]/i);
            if (m3u8Match) {
              return {
                url: m3u8Match[1],
                quality: "1080p",
                serverName: "Vimeos",
                headers: { "User-Agent": UA3, "Referer": "https://vimeos.net/", "Accept-Language": "es-MX,es;q=0.9" }
              };
            }
          }
          return null;
        } catch (err) {
          console.log("[Vimeos] Error: " + err.message);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/buzzheavier.js
var require_buzzheavier = __commonJS({
  "src/resolvers/buzzheavier.js"(exports2, module2) {
    var axios3 = __axios;
    var { getStealthHeaders } = require_http();
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        if (!embedUrl)
          return null;
        try {
          const cleanUrl = embedUrl.split("|")[0].replace(/\/$/, "");
          const domain = new URL(cleanUrl).hostname;
          const downloadUrl = `${cleanUrl}/download`;
          console.log(`[Buzzheavier] Resolviendo v8.8.7 (Python Logic): ${cleanUrl}`);
          const headers = __spreadProps(__spreadValues({}, getStealthHeaders()), {
            "Referer": cleanUrl,
            "hx-current-url": cleanUrl,
            "hx-request": "true",
            "Accept": "*/*"
          });
          try {
            const headResponse = yield axios3.head(downloadUrl, {
              headers,
              timeout: 8e3,
              maxRedirects: 0,
              // Importante: no seguir redirecciones para capturar hx-redirect
              validateStatus: (status) => status >= 200 && status < 400
            });
            const hxRedirect = headResponse.headers["hx-redirect"];
            if (hxRedirect) {
              let finalUrl = hxRedirect;
              if (hxRedirect.startsWith("/dl/")) {
                finalUrl = `https://${domain}${hxRedirect}`;
              }
              console.log("[Buzzheavier] \u2713 Enlace REAL obtenido via hx-redirect.");
              return {
                url: finalUrl + "#.mp4",
                isDirect: true,
                verified: true,
                headers: {
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36",
                  "Referer": cleanUrl,
                  "sec-ch-ua": '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": '"Windows"',
                  "sec-fetch-dest": "document",
                  "sec-fetch-mode": "navigate",
                  "sec-fetch-site": "cross-site",
                  "upgrade-insecure-requests": "1",
                  "priority": "u=0, i"
                }
              };
            }
          } catch (err) {
            console.log("[Buzzheavier] \u26A0\uFE0F Error en HEAD: " + err.message);
          }
          const id = cleanUrl.split("/").pop();
          const predictableUrl = `https://buzzheavier.com/v/${id}/video.mp4`;
          return {
            url: predictableUrl + "#.mp4",
            isDirect: true,
            verified: true,
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36",
              "Referer": cleanUrl,
              "sec-fetch-dest": "document",
              "sec-fetch-mode": "navigate",
              "sec-fetch-site": "cross-site"
            }
          };
        } catch (err) {
          console.error("[Buzzheavier] Error cr\xEDtico: " + err.message);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/okru.js
var okru_exports = {};
__export(okru_exports, {
  resolve: () => resolve
});
function resolve(embedUrl) {
  return __async(this, null, function* () {
    try {
      console.log(`[OkRu] Resolviendo: ${embedUrl}`);
      const { data: raw } = yield import_axios.default.get(embedUrl, {
        timeout: 1e4,
        headers: {
          "User-Agent": UA,
          "Accept": "text/html",
          "Referer": "https://ok.ru/"
        }
      });
      if (raw.includes("copyrightsRestricted") || raw.includes("COPYRIGHTS_RESTRICTED") || raw.includes("LIMITED_ACCESS") || raw.includes("notFound") || !raw.includes("urls")) {
        console.log("[OkRu] Video no disponible o eliminado");
        return null;
      }
      const data = raw.replace(/\\&quot;/g, '"').replace(/\\u0026/g, "&").replace(/\\/g, "");
      const matches = [...data.matchAll(/"name":"([^"]+)","url":"([^"]+)"/g)];
      const QUALITY_ORDER = ["full", "hd", "sd", "low", "lowest"];
      const videos = matches.map((m) => ({ type: m[1], url: m[2] })).filter((v) => !v.type.toLowerCase().includes("mobile") && v.url.startsWith("http"));
      if (videos.length === 0) {
        console.log("[OkRu] No se encontraron URLs");
        return null;
      }
      const sorted = videos.sort((a, b) => {
        const ai = QUALITY_ORDER.findIndex((q) => a.type.toLowerCase().includes(q));
        const bi = QUALITY_ORDER.findIndex((q) => b.type.toLowerCase().includes(q));
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
      const best = sorted[0];
      console.log(`[OkRu] URL encontrada (${best.type}): ${best.url.substring(0, 80)}...`);
      const QUALITY_MAP = { full: "1080p", hd: "720p", sd: "480p", low: "360p", lowest: "240p" };
      return {
        url: best.url,
        verified: true,
        headers: { "User-Agent": UA, "Referer": "https://ok.ru/" }
      };
    } catch (e) {
      console.log(`[OkRu] Error: ${e.message}`);
      return null;
    }
  });
}
var import_axios, UA;
var init_okru = __esm({
  "src/resolvers/okru.js"() {
    import_axios = __toESM(__axios);
    UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
  }
});

// src/resolvers/pixeldrain.js
var require_pixeldrain = __commonJS({
  "src/resolvers/pixeldrain.js"(exports2, module2) {
    var axios3 = __axios;
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          console.log("[Pixeldrain] Resolviendo: " + embedUrl);
          const idMatch = embedUrl.match(/\/(u|l|api\/file)\/([a-zA-Z0-9]+)/i);
          if (!idMatch) {
            console.log("[Pixeldrain] No se pudo encontrar un ID v\xE1lido en la URL.");
            return null;
          }
          const fileId = idMatch[2];
          const directUrl = `https://pixeldrain.com/api/file/${fileId}?download=1`;
          try {
            const check = yield axios3.get(directUrl, {
              headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                "Range": "bytes=0-0"
                // Solo pedimos 1 byte para que sea una petición ultra-rápida
              },
              timeout: 5e3,
              validateStatus: (status) => status < 500
              // Considerar cualquier respuesta < 500 como "posiblemente vivo"
            });
            if (check.status === 404) {
              console.log("[Pixeldrain] \u274C Archivo no encontrado confirmado (404).");
              return null;
            }
          } catch (err) {
            if (err.response && err.response.status === 404) {
              console.log("[Pixeldrain] \u274C Archivo no encontrado confirmado (404).");
              return null;
            }
            console.log("[Pixeldrain] \u26A0\uFE0F Validaci\xF3n dudosa (" + (err.response ? err.response.status : "Network Error") + "). Procediendo de todos modos.");
          }
          console.log("[Pixeldrain] \u2713 URL Directa generada y confirmada.");
          return {
            url: directUrl,
            verified: true,
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              "Referer": "https://pixeldrain.com/"
            }
          };
        } catch (e) {
          console.error("[Pixeldrain] Error cr\xEDtico: " + e.message);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/playmogo.js
var require_playmogo = __commonJS({
  "src/resolvers/playmogo.js"(exports2, module2) {
    var { fetchHtml, DEFAULT_UA } = require_http();
    function resolve3(url) {
      return __async(this, null, function* () {
        try {
          console.log("[Playmogo] Resolving: " + url);
          return {
            url,
            verified: true,
            serverName: "Playmogo",
            headers: {
              "User-Agent": DEFAULT_UA,
              "Referer": "https://dsvplay.com/",
              "Origin": "https://dsvplay.com"
            }
          };
        } catch (e) {
          console.error("[Playmogo] Error: " + e.message);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/turbovid.js
var turbovid_exports = {};
__export(turbovid_exports, {
  resolve: () => resolve2
});
function resolve2(embedUrl) {
  return __async(this, null, function* () {
    try {
      const { data: html } = yield import_axios2.default.get(embedUrl, {
        headers: {
          "User-Agent": UA2,
          "Referer": "https://www.fuegocine.com/"
        },
        timeout: 8e3
      });
      const hashMatch = html.match(/data-hash="([^"]+\.m3u8[^"]*)"/);
      if (hashMatch) {
        return {
          url: hashMatch[1],
          verified: true,
          headers: { "Referer": embedUrl }
        };
      }
      return null;
    } catch (e) {
      return null;
    }
  });
}
var import_axios2, UA2;
var init_turbovid = __esm({
  "src/resolvers/turbovid.js"() {
    import_axios2 = __toESM(__axios);
    UA2 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
  }
});

// src/resolvers/embedseek.js
var require_embedseek = __commonJS({
  "src/resolvers/embedseek.js"(exports2, module2) {
    var CryptoJS2 = require("crypto-js");
    var { getSessionUA } = require_http();
    function resolve3(url) {
      return __async(this, null, function* () {
        try {
          const UA3 = getSessionUA();
          const parsedUrl = new URL(url);
          const hostname = parsedUrl.hostname;
          const hash = parsedUrl.hash;
          const id = hash.replace("#", "").split("&")[0];
          if (!id)
            return null;
          const apiUrl = `${parsedUrl.origin}/api/v1/info?id=${id}`;
          const headers = {
            "User-Agent": UA3,
            "Referer": url,
            "Origin": parsedUrl.origin
          };
          const response = yield fetch(apiUrl, { headers });
          if (!response.ok)
            return null;
          const encryptedData = yield response.text();
          if (typeof encryptedData !== "string" || encryptedData.length < 10) {
            return null;
          }
          const key = generateKey(hostname);
          const iv = generateIV(hostname, hash);
          const decrypted = decrypt(encryptedData, key, iv);
          const data = JSON.parse(decrypted);
          if (data && data.url) {
            let videoUrl = data.url;
            if (videoUrl.startsWith("/")) {
              videoUrl = `${parsedUrl.origin}${videoUrl}`;
            }
            return {
              url: videoUrl,
              verified: true,
              serverName: "SeekStreaming",
              headers: {
                "User-Agent": UA3,
                "Referer": url,
                "Origin": parsedUrl.origin
              }
            };
          }
          return null;
        } catch (e) {
          console.error("EmbedSeek Resolve Error:", e.message);
          return null;
        }
      });
    }
    function generateKey(hostname) {
      let n = "";
      const b = "7519".split("");
      for (let i = 0; i < b.length; i++)
        n += String.fromCharCode(parseInt("10" + b[i]));
      n += String.fromCharCode(hostname.charCodeAt(1));
      n += n.substring(1, 3);
      n += String.fromCharCode(110, 109, 117);
      const re = "3579".split("");
      n += String.fromCharCode(parseInt(re[3] + re[2]), parseInt(re[1] + re[2]));
      const s1 = (parseInt(re[0]) + 1).toString() + re[3];
      n += String.fromCharCode(parseInt(s1), parseInt(s1));
      const s2 = (parseInt(re[3]) * 10 + parseInt(re[3])).toString();
      const s3 = re.reverse().join("").substring(0, 2);
      n += String.fromCharCode(parseInt(s2), parseInt(s3));
      return CryptoJS2.enc.Utf8.parse(n.substring(0, 16));
    }
    function generateIV(hostname, hash) {
      const s = hostname;
      const p = s + "//";
      const o = hash;
      const g = s.length * p.length;
      let b = "";
      for (let i = 1; i < 10; i++)
        b += String.fromCharCode(i + g);
      const re = "111";
      const pe = 3 * o.charCodeAt(0);
      const tt = 111 + s.length;
      const k = tt + 4;
      const ie = s.charCodeAt(1);
      const me = ie - 2;
      b += String.fromCharCode(g, 111, pe, tt, k, ie, me);
      return CryptoJS2.enc.Utf8.parse(b.substring(0, 16));
    }
    function decrypt(hex, keyWA, ivWA) {
      const ciphertextWA = CryptoJS2.enc.Hex.parse(hex);
      const decrypted = CryptoJS2.AES.decrypt(
        { ciphertext: ciphertextWA },
        keyWA,
        {
          iv: ivWA,
          mode: CryptoJS2.mode.CBC,
          padding: CryptoJS2.pad.Pkcs7
        }
      );
      return decrypted.toString(CryptoJS2.enc.Utf8);
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/tplayer.js
var require_tplayer = __commonJS({
  "src/resolvers/tplayer.js"(exports2, module2) {
    var axios3 = __axios;
    var { getStealthHeaders } = require_http();
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          console.log("[TPlayer] Resolviendo con sesi\xF3n: " + embedUrl);
          const idMatch = embedUrl.match(/\/embed\/([a-zA-Z0-9_-]+)/);
          if (!idMatch)
            return null;
          const fileId = idMatch[1];
          const baseUrl = new URL(embedUrl).origin;
          const apiUrl = `${baseUrl}/api/resolve/${fileId}`;
          const baseHeaders = __spreadProps(__spreadValues({}, getStealthHeaders()), {
            "Referer": embedUrl,
            "Origin": baseUrl,
            "X-Requested-With": "XMLHttpRequest"
          });
          const embedResp = yield axios3.get(embedUrl, {
            headers: baseHeaders,
            timeout: 5e3
          });
          const cookies = (embedResp.headers["set-cookie"] || []).map((c) => c.split(";")[0]).join("; ");
          if (cookies) {
            baseHeaders["Cookie"] = cookies;
            console.log("[TPlayer] Sesi\xF3n capturada correctamente.");
          }
          const { data } = yield axios3.get(apiUrl, {
            headers: baseHeaders,
            timeout: 5e3
          });
          if (!data || !data.success || !data.streamUrl) {
            console.log("[TPlayer] La API no autoriz\xF3 el stream.");
            return null;
          }
          const streamUrl = data.streamUrl.startsWith("http") ? data.streamUrl : `${baseUrl}${data.streamUrl}`;
          console.log("[TPlayer] \u2713 Link de sesi\xF3n generado.");
          return {
            url: streamUrl,
            isDirect: true,
            verified: true,
            headers: {
              "User-Agent": baseHeaders["User-Agent"],
              "Referer": embedUrl,
              "Origin": baseUrl,
              "Cookie": cookies
              // Vital para que Nuvio pueda descargar el stream
            }
          };
        } catch (e) {
          console.error("[TPlayer] Error de resoluci\xF3n: " + e.message);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/lulustream.js
var require_lulustream = __commonJS({
  "src/resolvers/lulustream.js"(exports2, module2) {
    var { getSessionUA } = require_http();
    var { validateStream } = require_m3u8();
    function unpackEval(payload, radix, symtab) {
      const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const unbase = (str) => {
        let result = 0;
        for (let i = 0; i < str.length; i++) {
          const pos = chars.indexOf(str[i]);
          if (pos === -1)
            return NaN;
          result = result * radix + pos;
        }
        return result;
      };
      return payload.replace(/\b([0-9a-zA-Z]+)\b/g, (match) => {
        const idx = unbase(match);
        if (isNaN(idx) || idx >= symtab.length)
          return match;
        return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : match;
      });
    }
    function resolve3(url) {
      return __async(this, null, function* () {
        try {
          const UA3 = getSessionUA();
          const urlObj = new URL(url);
          const origin = urlObj.origin;
          const response = yield fetch(url, {
            headers: {
              "User-Agent": UA3,
              "Referer": url
            }
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          let m3u8Url = null;
          const sourcesMatch = html.match(/sources\s*:\s*\[\s*\{\s*file\s*:\s*["']([^"']+)["']/i);
          if (sourcesMatch) {
            m3u8Url = sourcesMatch[1];
          }
          if (!m3u8Url) {
            const packedMatch = html.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]*?\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
            if (packedMatch) {
              const unpacked = unpackEval(packedMatch[1], parseInt(packedMatch[2]), packedMatch[4].split("|"));
              const match = unpacked.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/);
              if (match)
                m3u8Url = match[0];
            }
          }
          if (!m3u8Url) {
            const fileMatch = html.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i);
            if (fileMatch)
              m3u8Url = fileMatch[1];
          }
          if (m3u8Url) {
            m3u8Url = m3u8Url.replace(/\\/g, "");
            if (m3u8Url.startsWith("/"))
              m3u8Url = origin + m3u8Url;
            const stream = {
              url: m3u8Url,
              verified: true,
              serverName: "LuluStream",
              headers: {
                "Referer": url,
                "Origin": origin,
                "User-Agent": UA3
              }
            };
            return yield validateStream(stream);
          }
          return null;
        } catch (e) {
          console.error(`[LuluStream] error: ${e.message}`);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/dropcdn.js
var require_dropcdn = __commonJS({
  "src/resolvers/dropcdn.js"(exports2, module2) {
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        try {
          const normalizedUrl = url.toString().replace("/d/", "/").replace("/e/", "/").replace("/embed-", "/");
          const idMatch = normalizedUrl.match(/\/([a-zA-Z0-9]+)$/) || normalizedUrl.match(/\/([a-zA-Z0-9]+)_o\//);
          const fileCode = idMatch ? idMatch[1] : normalizedUrl.split("/").pop();
          const embedUrl = `https://dr0pstream.com/e/${fileCode}`;
          console.log(`[DropCDN] Iniciando Handshake ds2 (v2.6): ${fileCode}`);
          const UA3 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
          const BROWSER_HEADERS = {
            "User-Agent": UA3,
            "Accept": "*/*",
            "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
            "Referer": "https://dr0pstream.com/",
            "Origin": "https://dr0pstream.com",
            "X-Requested-With": "XMLHttpRequest"
          };
          const response = yield fetch(embedUrl, { headers: BROWSER_HEADERS, signal });
          if (!response.ok)
            return null;
          const html = yield response.text();
          const cookiePairs = [];
          const cookiePattern = /\$\.cookie\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]/g;
          let cMatch;
          while (cMatch = cookiePattern.exec(html)) {
            cookiePairs.push(`${cMatch[1]}=${cMatch[2]}`);
          }
          const cookieHeader = cookiePairs.join("; ");
          let unpacked = "";
          const packerMatch = html.match(new RegExp("eval\\(function\\(p,a,c,k,e,d\\)\\{.*?return p\\}\\('(.*?)',(\\d+),(\\d+),'(.*?)'\\.split\\('\\|'\\)\\)\\)", "s"));
          if (packerMatch) {
            unpacked = unpack(packerMatch[0]);
          }
          const longNumbers = unpacked.match(/\b\d{10}\b/g) || [];
          const hexHashes = unpacked.match(/\b([a-f0-9]{32})\b/g) || [];
          const viewIds = unpacked.match(/\b\d{6,7}\b/g) || [];
          if (longNumbers.length > 0 && hexHashes.length > 0) {
            const part1 = longNumbers[longNumbers.length - 1];
            const part2 = hexHashes[hexHashes.length - 1];
            const dynamicHash = `${part1}-${part2}`;
            const viewId = viewIds.length > 0 ? viewIds[viewIds.length - 1] : `303030`;
            const beaconUrl = `https://dr0pstream.com/dl?op=view&file_code=${fileCode}&hash=${dynamicHash}&view_id=${viewId}&adb=0`;
            console.log(`[DropCDN] Enviando Beacon: ${viewId}`);
            yield fetch(beaconUrl, {
              headers: __spreadProps(__spreadValues({}, BROWSER_HEADERS), { "Cookie": cookieHeader, "Referer": embedUrl })
            }).catch(() => {
            });
          }
          const searchContext = unpacked + "\n" + html;
          const m3u8Matches = searchContext.match(/https?:\/\/[^"']+\.m3u8[^"']*/g);
          if (m3u8Matches && m3u8Matches.length > 0) {
            let m3u8Url = m3u8Matches.find((u) => u.includes("master.m3u8") && u.includes("?t=")) || m3u8Matches.find((u) => u.includes("master.m3u8")) || m3u8Matches[0];
            m3u8Url = m3u8Url.replace(/\\\//g, "/");
            if (m3u8Url.includes("dropcdn.io")) {
              m3u8Url = m3u8Url.replace("r1.dropcdn.io", "ds2.dropcdn.io").replace("_o/", "/").replace("_o.m3u8", ".m3u8");
              if (!m3u8Url.includes("srv=")) {
                m3u8Url += (m3u8Url.includes("?") ? "&" : "?") + "srv=ds2i";
              }
              console.log(`[DropCDN] \u2705 Protocolo ds2 Sincronizado`);
            }
            return {
              url: m3u8Url,
              quality: "HD",
              verified: true,
              serverName: "DropCDN",
              headers: __spreadProps(__spreadValues({}, BROWSER_HEADERS), {
                "Cookie": cookieHeader,
                "Referer": "https://dr0pstream.com/"
              })
            };
          }
          return null;
        } catch (error) {
          return null;
        }
      });
    }
    function unpack(packed) {
      try {
        const m = packed.match(new RegExp("eval\\(function\\(p,a,c,k,e,d\\)\\{.*?return p\\}\\('(.+)',(\\d+),(\\d+),'(.+)'\\.split\\('\\|'\\)\\)\\)", "s"));
        if (!m)
          return packed;
        let p = m[1];
        const a = parseInt(m[2]), c = parseInt(m[3]), k = m[4].split("|");
        p = p.replace(/\\'/g, "'").replace(/\\\\/g, "\\");
        const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        const encode = (i, b) => i < b ? alphabet[i] : encode(Math.floor(i / b), b) + alphabet[i % b];
        for (let i = c - 1; i >= 0; i--) {
          if (k[i])
            p = p.replace(new RegExp("\\b" + encode(i, a) + "\\b", "g"), k[i]);
        }
        return p;
      } catch (e) {
        return packed;
      }
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/vidsrc.js
var require_vidsrc = __commonJS({
  "src/resolvers/vidsrc.js"(exports2, module2) {
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        try {
          let embedUrl = url.toString().replace("vidsrc.to", "vidsrc.xyz").replace("vidsrc.pm", "vidsrc.xyz").replace("moviesapi.club/movie", "cdn.moviesapi.to/embed/movie").replace("moviesapi.to/movie", "cdn.moviesapi.to/embed/movie");
          console.log(`[VidSrc] Iniciando Resoluci\xF3n: ${embedUrl}`);
          const UA3 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
          const headers = { "User-Agent": UA3, "Referer": "https://vidsrc.xyz/" };
          const res1 = yield fetch(embedUrl, { headers, signal });
          if (!res1.ok)
            return null;
          const html1 = yield res1.text();
          const iframeMatch = html1.match(/src=['"]([^"]+)['"] f/);
          if (!iframeMatch)
            return null;
          let nextUrl = iframeMatch[1];
          if (nextUrl.startsWith("//"))
            nextUrl = "https:" + nextUrl;
          const res2 = yield fetch(nextUrl, { headers: __spreadProps(__spreadValues({}, headers), { "Referer": embedUrl }), signal });
          if (!res2.ok)
            return null;
          const html2 = yield res2.text();
          const encryptedMatch = html2.match(/id="([^"]+)" style="display:none;">([^<]+)/);
          if (!encryptedMatch)
            return null;
          const decId = encryptedMatch[1];
          const cipherText = encryptedMatch[2];
          const decrypted = crsdiv(cipherText, decId);
          if (!decrypted)
            return null;
          const finalUrl = decrypted.split(" ")[0].replace("{v1}", "thrumbleandjaxon.com");
          console.log(`[VidSrc] \xA1Enlace Descifrado!: ${finalUrl.substring(0, 50)}...`);
          return {
            url: finalUrl,
            quality: "HD",
            verified: true,
            serverName: "VidSrc",
            headers: {
              "User-Agent": UA3,
              "Referer": nextUrl,
              "Origin": new URL(nextUrl).origin
            }
          };
        } catch (error) {
          console.error(`[VidSrc] Error: ${error.message}`);
          return null;
        }
      });
    }
    function crsdiv(a, decId) {
      try {
        if (decId === "sXnL9MQIry") {
          const b = Array.from("pWB9V)[*4I`nJpp?ozyB~dbr9yt!_n4u").map((c) => c.charCodeAt(0));
          const d = a.match(/.{2}/g).map((x) => parseInt(x, 16));
          const decrypted = d.map((v, i) => (v ^ b[i % b.length]) - 3);
          return atob(String.fromCharCode(...decrypted));
        }
        if (decId === "IhWrImMIGL") {
          const d = Array.from(a).map((ch) => {
            const code = ch.charCodeAt(0);
            if (code >= 97 && code <= 109 || code >= 65 && code <= 77)
              return String.fromCharCode(code + 13);
            if (code >= 110 && code <= 122 || code >= 78 && code <= 90)
              return String.fromCharCode(code - 13);
            return ch;
          }).join("");
          return atob(d);
        }
        if (decId === "xTyBxQyGTA") {
          const b = a.split("").reverse().join("");
          let c = "";
          for (let i = 0; i < b.length; i += 2)
            c += b[i];
          return atob(c);
        }
        if (["JoAHUMCLXV", "Oi3v1dAlaM", "TsA2KGDGux"].includes(decId)) {
          const shift = { "JoAHUMCLXV": 3, "Oi3v1dAlaM": 5, "TsA2KGDGux": 7 }[decId];
          const b64 = a.split("").reverse().join("").replace(/-/g, "+").replace(/_/g, "/");
          const decoded = atob(b64);
          return Array.from(decoded).map((ch) => String.fromCharCode(ch.charCodeAt(0) - shift)).join("");
        }
        return null;
      } catch (e) {
        return null;
      }
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/doodstream.js
var require_doodstream = __commonJS({
  "src/resolvers/doodstream.js"(exports2, module2) {
    var { getSessionUA } = require_http();
    function resolve3(url, signal = null) {
      return __async(this, null, function* () {
        try {
          const UA3 = getSessionUA();
          console.log(`[DoodStream] Resolviendo: ${url}`);
          let embedUrl = url;
          if (!embedUrl.includes("/e/")) {
            embedUrl = embedUrl.replace(/\/(d|f)\//, "/e/");
          }
          const response = yield fetch(embedUrl, {
            signal,
            headers: {
              "User-Agent": UA3,
              "Referer": "https://lamovie.cc/"
              // Referer de confianza para evadir 403
            }
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          const fetchRegex = /\$\.get\(['"](\/pass_md5\/[\w-]+)\/([\w-]+)['"]/i;
          const match = html.match(fetchRegex);
          if (!match) {
            console.log("[DoodStream] No se encontraron tokens (pass_md5)");
            return null;
          }
          const passPath = match[1];
          const token = match[2];
          const domain = new URL(embedUrl).origin;
          const passUrl = domain + passPath;
          const passRes = yield fetch(passUrl, {
            headers: {
              "User-Agent": UA3,
              "Referer": embedUrl
            },
            signal
          });
          if (!passRes.ok)
            return null;
          const videoBaseUrl = yield passRes.text();
          const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
          let randomString = "";
          for (let i = 0; i < 10; i++) {
            randomString += chars.charAt(Math.floor(Math.random() * chars.length));
          }
          const expiry = Date.now();
          const finalVideoUrl = `${videoBaseUrl}${randomString}?token=${token}&expiry=${expiry}`;
          const reqHeaders = {
            "User-Agent": UA3,
            "Referer": domain + "/"
          };
          let isLive = false;
          try {
            const checkRes = yield fetch(finalVideoUrl, {
              method: "HEAD",
              headers: reqHeaders,
              signal
            });
            isLive = checkRes.ok;
          } catch (err) {
            isLive = true;
          }
          return {
            url: finalVideoUrl,
            quality: "720p",
            // Doodstream suele ser 720p estático o adaptativo interno
            verified: isLive,
            serverName: "DoodStream",
            headers: reqHeaders
          };
        } catch (e) {
          console.error(`[DoodStream] Error: ${e.message}`);
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/vidnest.js
var require_vidnest = __commonJS({
  "src/resolvers/vidnest.js"(exports2, module2) {
    var axios3 = __axios;
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          const { data: html } = yield axios3.get(embedUrl, {
            headers: { "Referer": "https://www.fuegocine.com/" },
            timeout: 8e3
          });
          const match = html.match(/sources\s*:\s*\[\s*\{[^}]*file\s*:\s*"([^"]+\.mp4[^"]*)"/);
          if (match && match[1]) {
            return {
              url: match[1],
              quality: "HD",
              serverName: "VidNest",
              verified: true,
              headers: { "Referer": embedUrl }
            };
          }
          return null;
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/vidsonic.js
var require_vidsonic = __commonJS({
  "src/resolvers/vidsonic.js"(exports2, module2) {
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          const id = embedUrl.split("/").pop().replace(".html", "");
          const targetUrl = `https://vidsonic.net/e/${id}`;
          const response = yield fetch(targetUrl, {
            headers: {
              "Referer": "https://www.fuegocine.com/",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            }
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          const vMatch = html.match(/const\s+_0x1\s*=\s*['"]([^'"]+)['"]/);
          if (vMatch) {
            const hexPipe = vMatch[1];
            const clean = hexPipe.split("|").join("");
            let decoded = "";
            for (let i = 0; i < clean.length; i += 2) {
              decoded += String.fromCharCode(parseInt(clean.substr(i, 2), 16));
            }
            const finalUrl = decoded.split("").reverse().join("");
            if (finalUrl.includes("http")) {
              return {
                url: finalUrl,
                quality: "HD",
                serverName: "Vidsonic",
                verified: true,
                headers: { "Referer": targetUrl }
              };
            }
          }
          const hexMatch = html.match(/\["([a-f0-9]{50,})"\]/);
          if (hexMatch) {
            const hex = hexMatch[1].split("").reverse().join("");
            let decoded = "";
            for (let i = 0; i < hex.length; i += 2) {
              decoded += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
            }
            if (decoded.includes("http")) {
              return {
                url: decoded,
                quality: "HD",
                serverName: "Vidsonic",
                verified: true,
                headers: { "Referer": targetUrl }
              };
            }
          }
          return null;
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/barmonrey.js
var require_barmonrey = __commonJS({
  "src/resolvers/barmonrey.js"(exports2, module2) {
    var axios3 = __axios;
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          const { data: html } = yield axios3.get(embedUrl, {
            headers: { "Referer": "https://www.fuegocine.com/" },
            timeout: 8e3
          });
          const m3u8 = html.match(/https?:\/\/[^"']+\.m3u8[^"']*/);
          if (m3u8) {
            return {
              url: m3u8[0],
              quality: "HD",
              serverName: "Barmonrey",
              verified: true,
              headers: { "Referer": embedUrl }
            };
          }
          return null;
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/vidmoly.js
var require_vidmoly = __commonJS({
  "src/resolvers/vidmoly.js"(exports2, module2) {
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          const urlObj = new URL(embedUrl);
          const redirectBase = "https://vidmoly.to";
          const videoId = urlObj.pathname.split("/").pop().replace(".html", "").replace("embed-", "");
          const targetUrl = `${redirectBase}/embed-${videoId}.html`;
          const response = yield fetch(targetUrl, {
            headers: {
              "Referer": redirectBase + "/",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              "Accept": "text/html"
            }
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          const match = html.match(/sources\s*:\s*\[\s*\{\s*file\s*:\s*["']([^"']+)["']/);
          if (match && match[1]) {
            return {
              url: match[1],
              quality: "HD",
              serverName: "Vidmoly",
              verified: true,
              headers: {
                "Referer": targetUrl,
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
              }
            };
          }
          return null;
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/rpmvid.js
var require_rpmvid = __commonJS({
  "src/resolvers/rpmvid.js"(exports2, module2) {
    var CryptoJS2 = require("crypto-js");
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        var _a;
        try {
          const id = embedUrl.split("/").pop().replace(".html", "");
          const isUpns = embedUrl.includes("upns");
          const apiDomain = isUpns ? "https://fuegocineplayer.upns.online" : "https://rpmvid.com";
          const apiUrl = `${apiDomain}/api/v1/video`;
          const bodyStr = `url=${encodeURIComponent(id)}`;
          const response = yield fetch(apiUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              "X-Requested-With": "XMLHttpRequest",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              "Referer": embedUrl
            },
            body: bodyStr
          });
          if (!response.ok)
            return null;
          const data = yield response.json();
          if (data.status !== "success" || !data.payload)
            return null;
          const key = CryptoJS2.enc.Utf8.parse("kiemtienmua911ca");
          const iv = CryptoJS2.enc.Utf8.parse("1234567890oiuytr");
          const decrypted = CryptoJS2.AES.decrypt(data.payload, key, {
            iv,
            mode: CryptoJS2.mode.CBC,
            padding: CryptoJS2.pad.Pkcs7
          }).toString(CryptoJS2.enc.Utf8);
          const payload = JSON.parse(decrypted);
          let videoUrl = payload.url || payload.sources && ((_a = payload.sources[0]) == null ? void 0 : _a.file);
          if (videoUrl) {
            if (videoUrl.includes(".txt"))
              videoUrl += "#index.m3u8";
            return {
              url: videoUrl,
              quality: "HD",
              serverName: isUpns ? "UPNS" : "Rpmvid",
              verified: true,
              headers: { "Referer": apiDomain }
            };
          }
          return null;
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/resolvers/generic_fuegocine.js
var require_generic_fuegocine = __commonJS({
  "src/resolvers/generic_fuegocine.js"(exports2, module2) {
    function resolve3(embedUrl) {
      return __async(this, null, function* () {
        try {
          const response = yield fetch(embedUrl, {
            headers: {
              "Referer": "https://www.fuegocine.com/",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            }
          });
          if (!response.ok)
            return null;
          const html = yield response.text();
          const m3u8 = html.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/i);
          if (m3u8) {
            return {
              url: m3u8[0],
              quality: "HD",
              serverName: "Server",
              verified: true,
              headers: { "Referer": embedUrl }
            };
          }
          const mp4 = html.match(/https?:\/\/[^"'\s]+\.mp4[^"'\s]*/i);
          if (mp4) {
            return {
              url: mp4[0],
              quality: "HD",
              serverName: "Server",
              verified: true,
              headers: { "Referer": embedUrl }
            };
          }
          return null;
        } catch (e) {
          return null;
        }
      });
    }
    module2.exports = { resolve: resolve3 };
  }
});

// src/utils/mirrors.js
var require_mirrors = __commonJS({
  "src/utils/mirrors.js"(exports2, module2) {
    var MIRRORS = {
      VIDHIDE: [
        "vidhide",
        "minochinos",
        "vadisov",
        "vaiditv",
        "amusemre",
        "callistanise",
        "vhaudm",
        "mdfury",
        "dintezuvio",
        "acek-cdn",
        "vedonm",
        "vidhidepro",
        "vidhidevip",
        "masukestin",
        "vidoza",
        "supervideo"
      ],
      STREAMWISH: [
        "hlswish",
        "streamwish",
        "hglink",
        "hglamioz",
        "hglink.to",
        "audinifer",
        "embedwish",
        "awish",
        "dwish",
        "strwish",
        "filelions",
        "wishembed",
        "wishfast",
        "hanerix"
      ],
      FILEMOON: [
        "filemoon",
        "moonalu",
        "moonembed",
        "bysedikamoum",
        "r66nv9ed",
        "398fitus",
        "filemoon.sx",
        "filemoon.to",
        "filemoon.lat",
        "filemoon.live",
        "filemoon.online",
        "filemoon.me",
        "bysedikamoum.com",
        "r66nv9ed.com",
        "398fitus.com",
        "fmoon.top"
      ],
      VOE: [
        "voe.sx",
        "voe-sx",
        "voex.sx",
        "marissashare",
        "cloudwindow",
        "marissasharecareer"
      ],
      FASTREAM: [
        "fastream",
        "fastplay",
        "fembed"
      ],
      OKRU: [
        "ok.ru",
        "okru"
      ],
      PIXELDRAIN: [
        "pixeldrain"
      ],
      BUZZHEAVIER: [
        "buzzheavier",
        "bzh.sh"
      ],
      GOODSTREAM: [
        "goodstream",
        "gs.one"
      ],
      LULUSTREAM: [
        "lulustream",
        "luluvdo",
        "luluvids",
        "pondy",
        "lulupuv"
      ],
      SEEKSTREAMING: [
        "seekplays",
        "seekstreaming",
        "embedseek"
      ],
      DROPCDN: [
        "dropcdn.io",
        "dropload.io",
        "dropcdn",
        "dropload",
        "dr0pstream"
      ],
      DOODSTREAM: [
        "dood.li",
        "dood.la",
        "ds2video.com",
        "ds2play.com",
        "dood.yt",
        "dood.ws",
        "dood.so",
        "dood.to",
        "dood.pm",
        "dood.watch",
        "dood.sh",
        "dood.cx",
        "dood.wf",
        "dood.re",
        "dood.one",
        "dood.tech",
        "dood.work",
        "doods.pro",
        "dooood.com",
        "doodstream.com",
        "doodstream.co",
        "d000d.com",
        "d0000d.com",
        "doodapi.com",
        "d0o0d.com",
        "do0od.com",
        "dooodster.com",
        "vidply.com",
        "do7go.com",
        "all3do.com",
        "doply.net",
        "dsvplay.com"
      ],
      VIDNEST: [
        "vidnest.io",
        "vidnest.live"
      ],
      VIDSONIC: [
        "vidsonic.net"
      ],
      BARMONREY: [
        "barmonrey.com"
      ],
      VIDMOLY: [
        "vidmoly.biz",
        "vidmoly.to"
      ],
      UNLIMPLAY: [
        "unlimplay.com"
      ],
      KRAKENFILES: [
        "krakenfiles.com"
      ],
      UPNS: [
        "upns.online"
      ]
    };
    function isMirror(url, groupName) {
      if (!url || !MIRRORS[groupName])
        return false;
      const s = url.toLowerCase();
      return MIRRORS[groupName].some((m) => s.includes(m));
    }
    module2.exports = { MIRRORS, isMirror };
  }
});

// src/utils/resolvers.js
var require_resolvers = __commonJS({
  "src/utils/resolvers.js"(exports2, module2) {
    var { resolve: resolveVoe } = require_voe();
    var { resolve: resolveHlswish } = require_hlswish();
    var { resolve: resolveFilemoon } = require_filemoon();
    var { resolve: resolveVidhide } = require_vidhide();
    var { resolve: resolveGoodstream } = require_goodstream();
    var { resolve: resolveFastream } = require_fastream();
    var { resolve: __resolveVimeosLegacy } = require_vimeos();
    var resolveVimeos = function (url) {
      var __shared = null;
      try { __shared = __localModule("cdn_resolvers.js"); } catch (e) {}
      if (__shared && typeof __shared.resolveVimeos === "function") {
        return Promise.resolve(__shared.resolveVimeos(url)).then(function (r) {
          if (r) {
            if (!r.serverName) r.serverName = r.server || "Vimeos";
            return r;
          }
          return __resolveVimeosLegacy(url);
        }).catch(function () { return __resolveVimeosLegacy(url); });
      }
      return __resolveVimeosLegacy(url);
    };
    var { resolve: resolveBuzzheavier } = require_buzzheavier();
    var { resolve: resolveOkru } = (init_okru(), __toCommonJS(okru_exports));
    var { resolve: resolvePixeldrain } = require_pixeldrain();
    var { resolve: resolvePlaymogo } = require_playmogo();
    var { resolve: resolveTurbovid } = (init_turbovid(), __toCommonJS(turbovid_exports));
    var { resolve: resolveEmbedseek } = require_embedseek();
    var { resolve: resolveTplayer } = require_tplayer();
    var { resolve: resolveLulustream } = require_lulustream();
    var { resolve: resolveDropcdn } = require_dropcdn();
    var { resolve: resolveVidsrc } = require_vidsrc();
    var { resolve: resolveDoodstream } = require_doodstream();
    var { resolve: resolveVidnest } = require_vidnest();
    var { resolve: resolveVidsonic } = require_vidsonic();
    var { resolve: resolveBarmonrey } = require_barmonrey();
    var { resolve: resolveVidmoly } = require_vidmoly();
    var { resolve: resolveRpmvid } = require_rpmvid();
    var { resolve: resolveGeneric } = require_generic_fuegocine();
    var { getSessionUA } = require_http();
    var { isMirror } = require_mirrors();
    var UA3 = getSessionUA();
    function getDirectCdnHeaders(url) {
      if (!url)
        return null;
      const { getStealthHeaders } = require_http();
      const s = url.toLowerCase();
      try {
        const domain = new URL(url).hostname;
        const baseOrigin = `https://${domain}`;
        const headers = __spreadProps(__spreadValues({}, getStealthHeaders()), {
          "Referer": baseOrigin,
          "Origin": baseOrigin
        });
        if (isMirror(s, "FILEMOON") || isMirror(s, "VIDHIDE")) {
          headers["X-Requested-With"] = "XMLHttpRequest";
          headers["x-embed-origin"] = domain;
          if (isMirror(s, "FILEMOON")) {
            headers["x-embed-origin"] = "ww3.gnulahd.nu";
            headers["x-embed-parent"] = baseOrigin;
          }
        }
        return headers;
      } catch (e) {
        return { "User-Agent": UA3, "referer": url.split("?")[0] };
      }
    }
    function applyPiping(result) {
      if (!result || !result.url)
        return result;
      let url = result.url;
      const s = url.toLowerCase();
      const isDirectFile = s.includes("pixeldrain") || s.includes("buzzheavier") || s.includes("tplayer") || result.isDirect;
      const anchor = isDirectFile ? "#.mp4" : "";
      if (anchor && !url.includes(".m3u8") && !url.includes(".mp4")) {
        url = `${url}${anchor}`;
      }
      result.url = url;
      return result;
    }
    function resolveEmbed(url, signal = null) {
      return __async(this, null, function* () {
        if (!url)
          return null;
        const s = url.toLowerCase();
        if (s.includes("hqq.ac") || s.includes("hqq.tv") || s.includes("netu.tv") || s.includes("waaw.to") || s.includes("netu.to") || s.includes("hqq.to")) {
          return null;
        }
        if (isMirror(s, "VOE")) {
          const res = yield resolveVoe(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "STREAMWISH") || s.includes("filelions")) {
          const res = yield resolveHlswish(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "FILEMOON")) {
          const res = yield resolveFilemoon(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "VIDHIDE") || s.includes("mdfury") || s.includes("dintezuvio")) {
          const res = yield resolveVidhide(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "FASTREAM")) {
          const res = yield resolveFastream(url);
          if (res)
            return applyPiping(res);
        }
        if (s.includes("vimeos") || s.includes("vms.sh")) {
          const res = yield resolveVimeos(url);
          if (res)
            return applyPiping(res);
          return null;
        }
        if (isMirror(s, "OKRU")) {
          const res = yield resolveOkru(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "BUZZHEAVIER")) {
          const res = yield resolveBuzzheavier(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "GOODSTREAM")) {
          const res = yield resolveGoodstream(url);
          if (res)
            return applyPiping(res);
          return null;
        }
        if (s.includes("playmogo"))
          return applyPiping(yield resolvePlaymogo(url));
        if (s.includes("turbovid"))
          return applyPiping(yield resolveTurbovid(url));
        if (isMirror(s, "PIXELDRAIN"))
          return applyPiping(yield resolvePixeldrain(url));
        if (s.includes("tplayer.pelisgo.online"))
          return applyPiping(yield resolveTplayer(url));
        if (s.includes("embedseek"))
          return applyPiping(yield resolveEmbedseek(url));
        if (isMirror(s, "LULUSTREAM"))
          return applyPiping(yield resolveLulustream(url));
        if (isMirror(s, "DROPCDN")) {
          const res = yield resolveDropcdn(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (s.includes("vidsrc") || s.includes("moviesapi.to") || s.includes("moviesapi.club")) {
          const res = yield resolveVidsrc(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "DOODSTREAM")) {
          const res = yield resolveDoodstream(url, signal);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "VIDNEST")) {
          const res = yield resolveVidnest(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "VIDSONIC")) {
          const res = yield resolveVidsonic(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "BARMONREY")) {
          const res = yield resolveBarmonrey(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "VIDMOLY")) {
          const res = yield resolveVidmoly(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "UPNS")) {
          const res = yield resolveRpmvid(url);
          if (res)
            return applyPiping(res);
        }
        if (isMirror(s, "UNLIMPLAY") || isMirror(s, "KRAKENFILES")) {
          const res = yield resolveGeneric(url);
          if (res)
            return applyPiping(res);
        }
        const isKnown = isMirror(s, "VOE") || isMirror(s, "STREAMWISH") || isMirror(s, "FILEMOON") || isMirror(s, "VIDHIDE") || isMirror(s, "FASTREAM") || isMirror(s, "OKRU") || isMirror(s, "GOODSTREAM") || s.includes("vimeos") || s.includes("vms.sh") || s.includes("la.movie");
        if (isKnown) {
          console.log(`[Resolvers] Known server failed resolution (Down): ${url}`);
          return null;
        }
        const finalHeaders = getDirectCdnHeaders(url);
        return applyPiping({
          url,
          quality: "SD",
          verified: false,
          headers: finalHeaders
        });
      });
    }
    module2.exports = { resolveEmbed };
  }
});

// src/pelispanda/extractor.js
var require_extractor = __commonJS({
  "src/pelispanda/extractor.js"(exports2, module2) {
    var { resolveEmbed } = require_resolvers();
    var { validateStream } = require_m3u8();
    var { fetchJson, getSessionUA } = require_http();
    // ---------------------------------------------------------------------------
    // Single point of truth for the catalog origin.
    // 2026-10-27 outage: pelispanda.org (and its TMDB helper tmdb.pelispanda.org)
    // answers Cloudflare 522 "origin unreachable" on every path. The zone is
    // still proxied (A 104.21.52.164 / 172.67.201.84) and pelispanda.com still
    // 301s here, so the brand has NOT moved: there is no mirror to re-point at
    // (www.pelispanda.io is a parking lander, pelispanda.net only answers "OK"
    // on every path, .tv/.la/.me/.to/... do not resolve).
    // When the operator brings the origin back, this is the only line to touch.
    // ---------------------------------------------------------------------------
    var PELISPANDA_BASE = "https://pelispanda.org";
    var ORIGIN_PROBE_TIMEOUT_MS = 8e3;
    var ORIGIN_PROBE_TTL_MS = 6e5;
    var originState = { checkedAt: 0, down: false, detail: "unknown" };
    function checkOrigin() {
      return __async(this, null, function* () {
        if (originState.down && Date.now() - originState.checkedAt < ORIGIN_PROBE_TTL_MS)
          return originState;
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        var timer = controller ? setTimeout(function() {
          try {
            controller.abort();
          } catch (e) {
          }
        }, ORIGIN_PROBE_TIMEOUT_MS) : null;
        try {
          var res = yield fetch(PELISPANDA_BASE + "/", {
            headers: {
              "User-Agent": getSessionUA(),
              "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "es-MX,es;q=0.9"
            },
            redirect: "follow",
            signal: controller ? controller.signal : void 0
          });
          if (timer)
            clearTimeout(timer);
          var down = res.status >= 500 || res.status === 403;
          originState = { checkedAt: Date.now(), down, detail: "HTTP " + res.status };
        } catch (e) {
          if (timer)
            clearTimeout(timer);
          originState = {
            checkedAt: Date.now(),
            down: true,
            detail: e && e.name === "AbortError" ? "sin respuesta en " + ORIGIN_PROBE_TIMEOUT_MS / 1e3 + "s" : e && e.message
          };
        }
        return originState;
      });
    }
    function getFallbackTitle(tmdbId, mediaType) {
      return __async(this, null, function* () {
        try {
          const type = mediaType === "movie" ? "movie" : "tv";
          const apiKey = "439c478a771f35c05022f9feabcca01c";
          const url = `https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${apiKey}&language=es-MX`;
          const data = yield fetchJson(url);
          return data.name || data.title || null;
        } catch (e) {
          return null;
        }
      });
    }
    function extractStreams2(tmdbId, mediaType, season, episode, providedTitle) {
      return __async(this, null, function* () {
        console.log(`[PelisPanda] Sync-Extracci\xF3n para TMDB: ${tmdbId} (${mediaType})`);
        try {
          const origin = yield checkOrigin();
          if (origin.down) {
            console.log(`[PelisPanda] Origen ${PELISPANDA_BASE} inaccesible (${origin.detail}); Cloudflare no alcanza el origen (HTTP 522). 0 streams devueltos - proveedor limpio, sin reintentos inutiles.`);
            return [];
          }
          let searchTitle = providedTitle;
          // Una sola consulta a TMDB (antes se pedia dos veces el mismo titulo):
          // la API de wpreact solo devuelve resultados con el titulo en espanol.
          const tmdbTitle = yield getFallbackTitle(tmdbId, mediaType);
          if (!searchTitle || searchTitle === tmdbId) {
            searchTitle = tmdbTitle;
          }
          if (tmdbTitle && tmdbTitle !== searchTitle) {
            searchTitle = tmdbTitle;
          }
          if (!searchTitle) {
            console.log("[PelisPanda] Fall\xF3 obtenci\xF3n de t\xEDtulo.");
            return [];
          }
          const cleanTitle = searchTitle.split(" ").slice(0, 3).join(" ");
          console.log(`[PelisPanda] Consultando API: ${cleanTitle}`);
          const searchUrl = `${PELISPANDA_BASE}/wp-json/wpreact/v1/search?query=${encodeURIComponent(cleanTitle)}`;
          const searchData = yield fetchJson(searchUrl, {
            headers: { "Referer": PELISPANDA_BASE + "/" }
          });
          if (!searchData || !searchData.results)
            return [];
          const targetType = mediaType === "movie" ? "pelicula" : "serie";
          let movieMatch = searchData.results.find((r) => r.tmdb_id == tmdbId && r.type === targetType);
          if (!movieMatch)
            movieMatch = searchData.results.find((r) => r.type === targetType);
          if (!movieMatch || !movieMatch.slug)
            return [];
          console.log(`[PelisPanda] Seleccionado: ${movieMatch.title} (Slug: ${movieMatch.slug})`);
          const endpointType = mediaType === "movie" ? "movie" : "serie";
          const playersUrl = `${PELISPANDA_BASE}/wp-json/wpreact/v1/${endpointType}/${movieMatch.slug}/related`;
          const playersData = yield fetchJson(playersUrl, {
            headers: { "Referer": PELISPANDA_BASE + "/" }
          });
          let embeds = [];
          if (mediaType === "movie") {
            if (playersData && playersData.embeds)
              embeds = playersData.embeds;
          } else {
            if (playersData && playersData.embeds) {
              embeds = playersData.embeds.filter((e) => e.season == season && e.episode == episode);
            }
          }
          if (!embeds || embeds.length === 0)
            return [];
          const streamPromises = embeds.map((player) => __async(this, null, function* () {
            const lang = (player.lang || "Latino").toLowerCase();
            if (lang.includes("sub") || lang.includes("vose") || lang.includes("espana"))
              return null;
            const rawUrl = player.url;
            if (!rawUrl)
              return null;
            try {
              const resolvedData = yield resolveEmbed(rawUrl);
              if (!resolvedData || !resolvedData.url)
                return null;
              const streamData = {
                url: resolvedData.url,
                quality: resolvedData.quality || "HD",
                verified: resolvedData.verified || false,
                langLabel: "Latino",
                serverLabel: resolvedData.serverName || "Online",
                headers: resolvedData.headers || {
                  "User-Agent": getSessionUA(),
                  "Referer": rawUrl
                }
              };
              return yield Promise.race([
                validateStream(streamData).catch(() => streamData),
                new Promise((resolve3) => setTimeout(() => resolve3(streamData), 4500))
              ]);
            } catch (e) {
              return null;
            }
          }));
          const results = yield Promise.all(streamPromises);
          return results.filter(Boolean);
        } catch (error) {
          console.error(`[PelisPanda] Error: ${error.message}`);
          return [];
        }
      });
    }
    module2.exports = { extractStreams: extractStreams2 };
  }
});

// src/utils/sorting.js
var sorting_exports = {};
__export(sorting_exports, {
  sortStreamsByQuality: () => sortStreamsByQuality
});
function sortStreamsByQuality(streams) {
  if (!Array.isArray(streams))
    return [];
  return [...streams].sort((a, b) => {
    const scoreA = QUALITY_SCORE[a.quality] || 0;
    const scoreB = QUALITY_SCORE[b.quality] || 0;
    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }
    const serverA = (a.serverLabel || "").split(" ")[0];
    const serverB = (b.serverLabel || "").split(" ")[0];
    const speedA = SERVER_SCORE[serverA] || 0;
    const speedB = SERVER_SCORE[serverB] || 0;
    if (speedA !== speedB) {
      return speedB - speedA;
    }
    if (a.verified && !b.verified)
      return -1;
    if (!a.verified && b.verified)
      return 1;
    return 0;
  });
}
var QUALITY_SCORE, SERVER_SCORE;
var init_sorting = __esm({
  "src/utils/sorting.js"() {
    QUALITY_SCORE = {
      "4K": 100,
      "1440p": 90,
      "1080p": 80,
      "720p": 70,
      "480p": 60,
      "360p": 50,
      "240p": 40,
      "Auto": 30,
      "Unknown": 0
    };
    SERVER_SCORE = {
      "VOE": 10,
      "Filemoon": 10,
      "Tplayer": 10,
      "Vimeos": 10,
      "Netu": 5,
      "GoodStream": 10,
      "StreamWish": -5,
      "VidHide": -5
    };
  }
});

// src/utils/engine.js
var require_engine = __commonJS({
  "src/utils/engine.js"(exports2, module2) {
    var { validateStream } = require_m3u8();
    var { sortStreamsByQuality: sortStreamsByQuality2 } = (init_sorting(), __toCommonJS(sorting_exports));
    var { isMirror } = require_mirrors();
    function normalizeLanguage(lang) {
      const l = (lang || "").toLowerCase();
      if (l.includes("latino") || l === "lat" || l.includes("mex") || l.includes("col") || l.includes("arg") || l.includes("chi") || l.includes("per") || l.includes("dub") || l.includes("dual")) {
        return "Latino";
      }
      if (l.includes("esp") || l.includes("cas") || l.includes("spa") || l.includes("cast") || l === "espa\xF1ol") {
        return "Castellano";
      }
      if (l.includes("sub") || l.includes("vose") || l === "sub") {
        return "Subtitulado";
      }
      if (l.includes("eng") || l.includes("en-us") || l === "en") {
        return "Ingl\xE9s";
      }
      return "Latino";
    }
    function normalizeServer(server, url = "", resolvedServerName = null) {
      if (resolvedServerName)
        return resolvedServerName;
      const u = (url || "").toLowerCase();
      const s = (server || "").toLowerCase();
      if (u.includes("goodstream") || s.includes("goodstream"))
        return "GoodStream";
      if (u.includes("vimeos") || u.includes("vms.sh") || s.includes("vimeos"))
        return "Vimeos";
      if (isMirror(u, "VIDHIDE") || isMirror(s, "VIDHIDE"))
        return "VidHide";
      if (isMirror(u, "STREAMWISH") || isMirror(s, "STREAMWISH"))
        return "StreamWish";
      if (isMirror(u, "VOE") || isMirror(s, "VOE"))
        return "VOE";
      if (isMirror(u, "FILEMOON") || isMirror(s, "FILEMOON"))
        return "Filemoon";
      if (isMirror(u, "DOODSTREAM") || isMirror(s, "DOODSTREAM"))
        return "DoodStream";
      if (url) {
        try {
          const domainParts = new URL(url).hostname.replace("www.", "").split(".");
          const mainName = domainParts.length > 1 ? domainParts[domainParts.length - 2] : domainParts[0];
          return mainName.charAt(0).toUpperCase() + mainName.slice(1);
        } catch (e) {
        }
      }
      return server || "Servidor";
    }
    function finalizeStreams2(streams, providerName, mediaTitle) {
      return __async(this, null, function* () {
        if (!Array.isArray(streams) || streams.length === 0)
          return [];
        console.log(`[Engine] PROCESANDO STREAMS - Bitrate Global v7.6.0`);
        const { validateStream: validateStream2 } = require_m3u8();
        const sorted = sortStreamsByQuality2(streams);
        const CONCURRENCY_LIMIT = 5;
        const MAX_VALIDATIONS = 5;
        const validatedStreams = [];
        for (let i = 0; i < sorted.length; i += CONCURRENCY_LIMIT) {
          if (i >= MAX_VALIDATIONS) {
            validatedStreams.push(...sorted.slice(i));
            break;
          }
          const batch = sorted.slice(i, i + CONCURRENCY_LIMIT);
          const batchResults = yield Promise.all(batch.map((s) => __async(this, null, function* () {
            try {
              if (s.isReal === true)
                return s;
              if (s.url && (s.url.includes(".m3u8") || s.url.includes(".mp4"))) {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 2500);
                try {
                  const validated = yield validateStream2(s, controller.signal);
                  clearTimeout(timeoutId);
                  return validated;
                } catch (e) {
                  clearTimeout(timeoutId);
                  return __spreadProps(__spreadValues({}, s), { verified: false, isReal: false });
                }
              }
            } catch (e) {
            }
            return s;
          })));
          validatedStreams.push(...batchResults);
        }
        const processed = [];
        const seenTitles = /* @__PURE__ */ new Set();
        for (const s of validatedStreams) {
          if (!s)
            continue;
          const rawLang = normalizeLanguage(s.lang || s.Audio || s.langLabel || s.language || s.audio || "Latino");
          const l = rawLang.toLowerCase();
          const isAllowed = l === "latino" || l === "castellano";
          if (!isAllowed && providerName !== "FuegoCine")
            continue;
          const server = normalizeServer(s.serverLabel || s.serverName || s.servername, s.url, s.serverName);
          const quality = s.quality || "HD";
          const isReal = s.isReal === true;
          const isVerified = s.verified === true;
          var labelInfo = buildStreamLabel(s, providerName);
          const streamName = labelInfo.name;
          const streamTitle = labelInfo.title;
          const labelQuality = labelInfo.quality || quality;
          if (seenTitles.has(streamName + streamTitle + s.url))
            continue;
          seenTitles.add(streamName + streamTitle + s.url);
          processed.push({
            name: streamName,
            title: streamTitle,
            url: s.url,
            quality: labelQuality,
            _resWeight: labelInfo._resWeight,
            _sizeWeight: labelInfo._sizeWeight,
            verified: isVerified,
            isReal,
            isDirect: isReal || (s.url && (s.url.includes('.m3u8') || s.url.includes('.mp4'))),
            provider: server,
            language: rawLang,
            headers: s.headers || {
              "User-Agent": "Mozilla/5.0 (Linux; Android 10; TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
          });
        }
        return processed;
      });
    }
    module2.exports = { finalizeStreams: finalizeStreams2, normalizeLanguage };
  }
});

// src/pelispanda/index.js
var { extractStreams } = require_extractor();
var { finalizeStreams } = require_engine();
function getStreams(tmdbId, mediaType, season, episode, title, year) {
  return __async(this, null, function* () {
    const streams = yield extractStreams(tmdbId, mediaType, season, episode, title, year);
    return yield finalizeStreams(streams, "PelisPanda", title);
  });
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
