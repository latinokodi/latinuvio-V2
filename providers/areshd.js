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
  __define("title_match.js", function (module, exports) {
/**
 * title_match.js — shared, QuickJS-safe title matching (ported from the
 * advanced reference providers). Self-contained: no external deps, only the
 * global `fetch` for TMDB multi-locale + alternative-title harvesting.
 *
 * Fixes the "wrong title" class of bug: naive substring matches (e.g. "Origen"
 * picking "Los miserables. El origen") are replaced by a Jaccard (word-set)
 * similarity + year/season/sequel penalty, an exact/alias match is preferred,
 * and short/generic queries stop matching much-longer unrelated titles.
 *
 * Adds (vs the original): alternative_titles + translations harvest (with CJK
 * drop for Latino sites), trailing-digit/season suffix strip, word-ratio
 * (token set) matching, and slug-variant generation for multi-locale search.
 *
 * Usage:
 *   const { getTMDBTitles, calculateTitleSimilarity, pickBestTitleMatch,
 *           stripNumberSuffix, tokenSubsetMatch, slugify, buildSlugVariants } = __localModule("title_match.js");
 */

function normalizeTitle(title) {
  if (!title) return "";
  return title.toLowerCase()
    .replace(/\b(the|a|an|el|la|los|las|de|del|y|un|una|le|les|un)\b/g, " ")
    .replace(/[:\-–—_]/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ").trim();
}

/** Strip a trailing all-digit token (site appends season/sequel: "The Matrix 1"). */
function stripNumberSuffix(title) {
  if (!title) return title;
  return String(title).replace(/\s*\d+\s*$/, "").trim();
}

/** Strip a trailing roman-numeral token (common for sequels in some catalogs). */
function stripRomanSuffix(title) {
  if (!title) return title;
  return String(title).replace(/\s+(?:iv|vi|iii|ii|ix|v|viii|vii|i)\s*$/i, "").trim();
}

/** Word-ratio (token set) containment: are ALL significant query words present? */
function tokenSubsetMatch(query, candidate) {
  const q = query.split(/\s+/).filter(w => w.length > 2);
  const c = new Set((candidate || "").split(/\s+/).filter(Boolean));
  if (!q.length) return false;
  return q.every(w => c.has(w));
}

/** Jaccard (word-set) similarity, in [0,1]. */
function calculateTitleSimilarity(title1, title2) {
  const n1 = normalizeTitle(title1), n2 = normalizeTitle(title2);
  if (n1 === n2) return 1;
  const w1 = n1.split(/\s+/).filter(Boolean), w2 = n2.split(/\s+/).filter(Boolean);
  if (!w1.length || !w2.length) return 0;
  const s2 = new Set(w2);
  const inter = w1.filter((w) => s2.has(w)).length;
  const union = new Set([...w1, ...w2]).size;
  const extra = w2.filter((w) => !new Set(w1).has(w)).length;
  let score = inter / union - extra * 0.05;
  if (w1.every((w) => s2.has(w))) score += 0.2; // query fully contained
  // A single-word query shouldn't grab a multi-word title (e.g. "matrix" → "matrix reloaded").
  if (w1.length === 1 && w2.length > 1) score -= 0.4;
  return score;
}

/**
 * Pick the best match from candidate objects [{title, year?, url?}] against a
 * list of media titles (+ optional year/season). Prefers exact and alias
 * matches; penalizes year mismatch, wrong season and wrong sequel.
 */
function pickBestTitleMatch(mediaTitles, year, candidates, mediaType, season) {
  if (!candidates || !candidates.length) return null;
  const titles = (mediaTitles || []).map(t => String(t)).concat((mediaTitles || []).map(t => stripNumberSuffix(t)));
  let best = null, bestScore = 0;
  for (const c of candidates) {
    if (!c.title) continue;
    let score = 0;
    for (const mt of titles) {
      let s = calculateTitleSimilarity(mt, c.title);
      // exact / full-word-subset bonus (helps cross-locale site titles)
      if (normalizeTitle(mt) === normalizeTitle(c.title)) s = 1;
      else if (tokenSubsetMatch(mt, c.title)) s = Math.max(s, 0.85);
      // trailing-digit strip equality ("the matrix 1" vs "the matrix")
      if (normalizeTitle(stripNumberSuffix(mt)) === normalizeTitle(stripNumberSuffix(c.title))) s = Math.max(s, 0.9);
      if (s > score) score = s;
    }
    if (year && c.year) {
      const dy = Math.abs(parseInt(year, 10) - parseInt(c.year, 10));
      // sequel mismatch: candidate ends with a trailing digit that isn't this year
      const trailing = String(c.title).match(/\s*(\d+)\s*$/);
      if (trailing && String(year) !== trailing[1]) score -= 0.25;
      if (dy === 0) score += 0.2;
      else if (dy <= 1) score += 0.1;
      else if (dy > 5) score -= 0.3;
    }
    if (mediaType === "tv" && season) {
      const tl = String(c.title).toLowerCase();
      if (tl.includes(`season ${season}`) || tl.includes(`s${season}`) || tl.includes(`temporada ${season}`)) score += 0.5;
      const m = tl.match(/season\s*(\d+)|s(\d+)|temporada\s*(\d+)/i);
      if (m && parseInt(m[1] || m[2] || m[3], 10) !== parseInt(season, 10)) score -= 0.8;
    }
    if (score > bestScore && score > 0.3) { bestScore = score; best = c; }
  }
  return best;
}

/** Drop CJK/Japanese rows (Latino catalogs rarely carry kanji titles; keep the localized name). */
function isCjk(s) {
  return /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(s || "");
}

/**
 * Harvest multi-locale titles (es-MX/es-ES/en-US) + original_title +
 * alternative_titles (Latin) + translations, dropping CJK rows. Returns
 * { titles:[], year, imdb_id, original } or null.
 */
async function getTMDBTitles(tmdbId, mediaType, key, ua) {
  try {
    const titles = new Set(); let year = "", imdb_id = null, original = "";
    const type = mediaType === "tv" ? "tv" : "movie";
    const langs = ["es-MX", "es-ES", "en-US"];
    for (const lang of langs) {
      const url = `https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${key}&language=${lang}`;
      const res = await fetch(url, { headers: { "User-Agent": ua } }).then(r => r.json());
      const t = type === "movie" ? (res.title || res.original_title) : (res.name || res.original_name);
      if (t && !isCjk(t)) titles.add(t);
      const orig = res.original_title || res.original_name;
      if (orig && !isCjk(orig)) { titles.add(orig); if (!original) original = orig; }
      if (!imdb_id && res.imdb_id) imdb_id = res.imdb_id;
      if (!year) year = (res.release_date || res.first_air_date || "").substring(0, 4);
    }
    // alternative_titles (Latin locales) + translations — cross-language recall
    try {
      const alt = await fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/alternative_titles?api_key=${key}`, { headers: { "User-Agent": ua } }).then(r => r.json());
      for (const t of (alt.titles || [])) if (t.title && !isCjk(t.title)) titles.add(t.title);
    } catch (e) {}
    try {
      const tr = await fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/translations?api_key=${key}`, { headers: { "User-Agent": ua } }).then(r => r.json());
      for (const t of (tr.translations || [])) {
        const d = t.data || {};
        const n = d.title || d.name;
        if (n && !isCjk(n)) titles.add(n);
      }
    } catch (e) {}
    return titles.size ? { titles: Array.from(titles), year, imdb_id, original } : null;
  } catch (e) { return null; }
}

/** Slugify a title for /movies/<slug>, /search?q= etc. */
function slugify(title) {
  return String(title || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim().replace(/\s+/g, "-");
}

/** Build a handful of candidate slugs from a set of titles (multi-locale recall). */
function buildSlugVariants(titles, year) {
  const out = [];
  const seen = new Set();
  for (const t of titles) {
    if (!t) continue;
    const base = slugify(stripNumberSuffix(t));
    const full = slugify(t);
    for (const v of [base, full]) {
      if (v && v.length > 2 && !seen.has(v)) { seen.add(v); out.push(v); }
    }
    if (year && !seen.has(slugify(t) )) out.push(slugify(t));
  }
  // also the bare original title (no year)
  return out;
}

module.exports = {
  normalizeTitle, calculateTitleSimilarity, pickBestTitleMatch, getTMDBTitles,
  stripNumberSuffix, stripRomanSuffix, tokenSubsetMatch, slugify, buildSlugVariants, isCjk,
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
 * AresHD Provider for Luvio
 * Resolves embed URLs from player.areshd.com into direct HLS/MP4 streams.
 *
 * Resolver implementations adapted from nuvio-providers-latino-v2.
 */
var streamLabels = (function(){try{return __localModule("stream_labels.js")}catch(e){return null}})();
var titleMatch = (function(){try{return __localModule("title_match.js")}catch(e){return null}})();
var buildStreamLabel = streamLabels ? streamLabels.buildStreamLabel : function(s,pn) {
 var q = s.quality||"HD", sr = s.serverName||s.serverLabel||s.servername||"";
 var l = s.lang||s.language||s.audio||"Latino", r = s.isReal===true;
 return {name: pn+" - "+q+(r?" ✅":""), title: l+" - "+sr, quality: q, _resWeight:0, _sizeWeight:0};
};

const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
const BASE_URL = "https://areshd.com";

// Chrome UA pool — matches reference providers
const UA_POOL = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
];
const UA = UA_POOL[Math.floor(Math.random() * UA_POOL.length)];

const HEADERS = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9",
    "Connection": "keep-alive"
};

// ─── Mirror domain lists (from reference nuvio-providers-latino-v2) ───────────

const MIRRORS = {
    STREAMWISH: ["hlswish", "streamwish", "hglink", "hglamioz", "audinifer",
                 "embedwish", "awish", "dwish", "strwish", "wishembed", "wishfast", "hanerix"],
    VIDHIDE:    ["vidhide", "minochinos", "vadisov", "vaiditv", "amusemre",
                 "callistanise", "vhaudm", "mdfury", "dintezuvio", "acek-cdn",
                 "vedonm", "vidhidepro", "vidhidevip", "masukestin", "filelions"],
    FILEMOON:   ["filemoon", "moonalu", "moonembed", "bysedikamoum", "r66nv9ed",
                 "398fitus", "bysejikuar", "fmoon"],
    VOE:        ["voe.sx", "voe-sx", "voex.sx", "marissashare", "cloudwindow",
                 "marissasharecareer"],
    DOODSTREAM:  ["doodstream", "dood.", "d000d", "d0000d", "doodapi", "d0o0d",
                  "do0od", "dooodster", "do7go", "ds2play", "ds2video"],
    STREAMTAPE:  ["streamtape"],
};

function isMirror(url, group) {
    const u = (url || "").toLowerCase();
    return (MIRRORS[group] || []).some(m => u.includes(m));
}

// ─── Packer / crypto helpers ──────────────────────────────────────────────────

/** Dean Edwards packer decoder (used by StreamWish, VidHide, FileMoon) */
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

function b64decode(s) {
    try { return typeof atob !== "undefined" ? atob(s) : Buffer.from(s, "base64").toString("utf8"); }
    catch { return null; }
}

// ─── StreamWish resolver ──────────────────────────────────────────────────────
// Strategy: race across known mirrors, use /dl?op=view&hash= API or unpack eval()
// Reference: fuegocine.js hlswish.js (lines 766-899)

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
        console.log(`[AresHD:StreamWish] Race-resolving: ${rawId} (${mirrors.length} mirrors)`);

        const result = await new Promise((resolve) => {
            let resolved = false;
            let pending = mirrors.length;

            mirrors.forEach(async (mirror) => {
                try {
                    const mirrorOrigin = new URL(mirror).origin;
                    const resp = await fetch(mirror, {
                        headers: { "Referer": mirror, "User-Agent": UA }
                    });
                    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                    const html = await resp.text();

                    // Skip Vite SPA — requires browser JS
                    if (html.includes("__vite_is_modern_browser") || html.length < 500) {
                        throw new Error("SPA/skeleton page");
                    }

                    let m3u8Url = null;

                    // Method 1: extract hash → call /dl?op=view API
                    const hashMatch = html.match(/[0-9a-f]{32}/i);
                    if (hashMatch) {
                        const dlUrl = `${mirrorOrigin}/dl?op=view&file_code=${rawId}&hash=${hashMatch[0]}&embed=1&referer=&adb=1&hls4=1`;
                        const dlResp = await fetch(dlUrl, {
                            headers: { "User-Agent": UA, "Referer": mirror, "X-Requested-With": "XMLHttpRequest" }
                        });
                        if (dlResp.ok) {
                            const dlText = await dlResp.text();
                            const m = dlText.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/);
                            if (m) m3u8Url = m[0];
                        }
                    }

                    // Method 2: unpack eval()
                    if (!m3u8Url) {
                        const evalStr = html.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[\s\S]*?\}\s*\('[\s\S]+?',\s*\d+,\s*\d+,\s*'[\s\S]+?'\.split\('\|'\)/);
                        if (evalStr) {
                            const unpacked = evalUnpack(evalStr[0]);
                            if (unpacked) {
                                const m = unpacked.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/);
                                if (m) m3u8Url = m[0];
                            }
                        }
                    }

                    // Method 3: direct file: key
                    if (!m3u8Url) {
                        const fileMatch = html.match(/file\s*:\s*["']([^"']+)["']/i);
                        if (fileMatch) m3u8Url = fileMatch[1];
                    }

                    // Method 4: bare m3u8
                    if (!m3u8Url) {
                        const bare = html.match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i);
                        if (bare) m3u8Url = bare[0];
                    }

                    if (m3u8Url && !resolved) {
                        resolved = true;
                        m3u8Url = m3u8Url.replace(/\\/g, "");
                        if (m3u8Url.startsWith("/")) m3u8Url = mirrorOrigin + m3u8Url;
                        resolve({ url: m3u8Url, mirror });
                    }
                } catch (e) {
                    // silent — try next mirror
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
            headers: { "Referer": result.mirror, "Origin": new URL(result.mirror).origin, "User-Agent": UA }
        };
    } catch (e) {
        console.log(`[AresHD:StreamWish] Error: ${e.message}`);
        return null;
    }
}

// ─── VidHide resolver ─────────────────────────────────────────────────────────
// Reference: fuegocine.js vidhide.js (lines 1078-1178)

async function resolveVidhide(embedUrl) {
    try {
        console.log(`[AresHD:VidHide] Resolving: ${embedUrl}`);
        const origin = new URL(embedUrl).origin;
        const res = await fetch(embedUrl, {
            headers: { "User-Agent": UA, "Referer": `${origin}/` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();

        let finalUrl = null;

        // Unpack eval() packer → find hls4/hls2 key
        const packedMatch = html.match(/eval\(function\(p,a,c,k,e,[rd]\)[\s\S]*?\.split\('\|'\)[^\)]*\)\)/);
        if (packedMatch) {
            const unpacked = evalUnpack(packedMatch[0]);
            if (unpacked) {
                const hlsMatch = unpacked.match(/"hls[24]"\s*:\s*"([^"]+)"/);
                if (hlsMatch) finalUrl = hlsMatch[1];
                if (!finalUrl) {
                    const m3 = unpacked.match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i);
                    if (m3) finalUrl = m3[0];
                }
            }
        }

        // Fallback: raw hls4/file/stream patterns
        if (!finalUrl) {
            const rawMatch = html.match(/"hls[24]"\s*:\s*"([^"]+)"/)
                         || html.match(/file\s*:\s*["']([^"']+)["']/i)
                         || html.match(/["'](https?:\/\/[^"']+?\/stream\/[^"']+?\.m3u8[^"']*?)["']/i);
            if (rawMatch) finalUrl = rawMatch[1];
        }

        if (!finalUrl) return null;
        if (!finalUrl.startsWith("http")) finalUrl = origin + finalUrl;

        return {
            url: finalUrl,
            server: "VidHide",
            quality: "1080p",
            headers: { "User-Agent": UA, "Referer": `${origin}/`, "Origin": origin, "X-Requested-With": "XMLHttpRequest" }
        };
    } catch (e) {
        console.log(`[AresHD:VidHide] Error: ${e.message}`);
        return null;
    }
}

// ─── Filemoon / Byse resolver ─────────────────────────────────────────────────
// Reference: fuegocine.js filemoon.js (lines 964-1076) + aes_gcm.js (lines 901-962)
// Filemoon now uses an ECDSA challenge API with AES-GCM encrypted playback response.
// CryptoJS is required for decryption; if unavailable we fall back to old eval() method.

function aesGcmDecrypt(playback) {
    try {
        // Attempt Node.js native crypto (available in Luvio's QuickJS? Unlikely.)
        // Fall through to CryptoJS if available
        if (typeof CryptoJS !== "undefined") {
            const parseB64 = (b64) => {
                const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
                return CryptoJS.enc.Base64.parse(norm);
            };
            let keyWA = parseB64(playback.key_parts[0]);
            for (let i = 1; i < playback.key_parts.length; i++) {
                const part = parseB64(playback.key_parts[i]);
                if (part) keyWA.concat(part);
            }
            const ivWA = parseB64(playback.iv);
            const ctWA = parseB64(playback.payload);
            const tagSizeWords = 4;
            const ctWords = ctWA.words.slice(0, ctWA.words.length - tagSizeWords);
            const ctNoTag = CryptoJS.lib.WordArray.create(ctWords, ctWA.sigBytes - 16);
            let counter = ivWA.clone();
            counter.concat(CryptoJS.lib.WordArray.create([2], 4));
            const dec = CryptoJS.AES.decrypt(
                { ciphertext: ctNoTag }, keyWA,
                { iv: counter, mode: CryptoJS.mode.CTR, padding: CryptoJS.pad.NoPadding }
            );
            return dec.toString(CryptoJS.enc.Utf8);
        }
    } catch (e) {
        console.log("[AresHD:Filemoon] AES-GCM decrypt failed:", e.message);
    }
    return null;
}

async function resolveFilemoon(embedUrl) {
    try {
        const urlObj = new URL(embedUrl);
        const hostname = urlObj.hostname;
        const videoId = urlObj.pathname.split("/").filter(Boolean).pop();
        if (!videoId) return null;

        console.log(`[AresHD:FileMoon] ECDSA-resolving: ${videoId} @ ${hostname}`);

        // Step 1: get embed details (frame URL)
        const detailsRes = await fetch(`https://${hostname}/api/videos/${videoId}/embed/details`, {
            headers: { "X-Requested-With": "XMLHttpRequest", "Referer": embedUrl, "User-Agent": UA }
        });
        if (!detailsRes.ok) throw new Error(`details HTTP ${detailsRes.status}`);
        const details = await detailsRes.json();
        const frameUrl = details.embed_frame_url;
        if (!frameUrl) throw new Error("No embed_frame_url");

        const playbackDomain = new URL(frameUrl).origin;

        // Step 2: get challenge
        const challengeRes = await fetch(`${playbackDomain}/api/videos/access/challenge`, {
            method: "POST",
            headers: { "X-Requested-With": "XMLHttpRequest", "Referer": frameUrl, "Origin": playbackDomain, "User-Agent": UA }
        });
        const challenge = await challengeRes.json();
        if (!challenge.challenge_id) throw new Error("No challenge_id");

        const deviceId = Math.random().toString(36).substring(2, 15);
        const viewerId = Math.random().toString(36).substring(2, 15);

        // Step 3: attest (structurally valid EC key to pass curve check)
        const attestPayload = {
            viewer_id: viewerId, device_id: deviceId,
            challenge_id: challenge.challenge_id, nonce: challenge.nonce,
            signature: "MEUCIQDYi5fX9gG8_5t_4v8p_Q8o8l5v8v8v8v8v8v8v8v8v",
            public_key: {
                kty: "EC", crv: "P-256",
                x: "thRcTF9d89tZ704lTYciJq48dtIaoqf9L0Is1gK29II",
                y: "v8Oo5z9N9406uE4RnU3dlmpbAaMQtt61uynn6kgz4_Q"
            },
            client: { user_agent: UA, platform: "Windows", languages: ["es-ES"] },
            storage: { cookie: viewerId, local_storage: viewerId },
            attributes: { entropy: "high" }
        };
        const attestRes = await fetch(`${playbackDomain}/api/videos/access/attest`, {
            method: "POST",
            body: JSON.stringify(attestPayload),
            headers: {
                "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest",
                "Referer": frameUrl, "Origin": playbackDomain, "User-Agent": UA
            }
        });
        const attestData = await attestRes.json();
        if (!attestData.token) {
            console.log(`[AresHD:FileMoon] Attest failed: ${JSON.stringify(attestData)}`);
            return null;
        }

        // Step 4: request playback
        const playbackPayload = {
            fingerprint: {
                token: attestData.token,
                viewer_id: attestData.viewer_id || viewerId,
                device_id: attestData.device_id || deviceId,
                confidence: attestData.confidence
            }
        };
        const playRes = await fetch(`${playbackDomain}/api/videos/${videoId}/embed/playback`, {
            method: "POST",
            body: JSON.stringify(playbackPayload),
            headers: {
                "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest",
                "Referer": frameUrl, "Origin": playbackDomain,
                "X-Embed-Parent": embedUrl, "User-Agent": UA
            }
        });
        const playData = await playRes.json();

        if (playData.playback) {
            const decrypted = aesGcmDecrypt(playData.playback);
            if (decrypted) {
                const data = JSON.parse(decrypted);
                const directUrl = data?.sources?.[0]?.url || data?.url;
                if (directUrl) {
                    return {
                        url: directUrl,
                        server: "FileMoon",
                        quality: data?.sources?.[0]?.label || "HD",
                        headers: { "User-Agent": UA, "Referer": playbackDomain, "Origin": playbackDomain }
                    };
                }
            }
        }

        // Fallback: look for bare m3u8 in the response
        const playText = JSON.stringify(playData);
        const m3 = playText.match(/https?:\\?\/\\?\/[^"\\]+\.m3u8[^"\\]*/i);
        if (m3) return { url: m3[0].replace(/\\/g, ""), server: "FileMoon", quality: "HD", headers: { Referer: embedUrl } };

    } catch (e) {
        console.log(`[AresHD:FileMoon] Error: ${e.message}`);
    }
    return null;
}

// ─── VOE resolver ─────────────────────────────────────────────────────────────
// Reference: fuegocine.js voe.js (lines 648-764)
// Strategy: follow redirect → parse <script type="application/json"> → ROT13+base64 decode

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

async function resolveVoe(embedUrl) {
    try {
        console.log(`[AresHD:VOE] Resolving: ${embedUrl}`);
        let res = await fetch(embedUrl, { headers: { "User-Agent": UA } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let html = await res.text();

        // Handle JS redirect page (permanentToken)
        if (html.includes("window.location.href") && html.length < 2000) {
            const rm = html.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/i);
            if (rm) {
                const next = await fetch(rm[1], { headers: { "User-Agent": UA } });
                if (next.ok) html = await next.text();
            }
        }

        // New VOE format: <script type="application/json"> with multi-stage encoded payload
        const jsonMatch = html.match(/<script type="application\/json">([\s\S]*?)<\/script>/);
        if (jsonMatch) {
            try {
                const parsed = JSON.parse(jsonMatch[1].trim());
                let encText = Array.isArray(parsed) ? parsed[0] : parsed;
                if (typeof encText === "string") {
                    // ROT13
                    let decoded = encText.replace(/[a-zA-Z]/g, (c) => {
                        const code = c.charCodeAt(0);
                        const limit = c <= "Z" ? 90 : 122;
                        const shifted = code + 13;
                        return String.fromCharCode(limit >= shifted ? shifted : shifted - 26);
                    });
                    // Strip noise characters
                    for (const n of ["@$", "^^", "~@", "%?", "*~", "!!", "#&"]) {
                        decoded = decoded.split(n).join("");
                    }
                    const b64_1 = localAtob(decoded);
                    if (b64_1) {
                        let shifted = "";
                        for (let j = 0; j < b64_1.length; j++) {
                            shifted += String.fromCharCode(b64_1.charCodeAt(j) - 3);
                        }
                        const reversed = shifted.split("").reverse().join("");
                        const decrypted = localAtob(reversed);
                        if (decrypted) {
                            const data = JSON.parse(decrypted);
                            if (data?.source) {
                                return { url: data.source, server: "VOE", quality: "1080p", headers: { "User-Agent": UA, "Referer": embedUrl } };
                            }
                        }
                    }
                }
            } catch (ex) {
                console.log(`[AresHD:VOE] JSON decode failed: ${ex.message}`);
            }
        }

        // Fallback: bare m3u8
        const m3 = html.match(/["'](https?:\/\/[^"']+?\.m3u8[^"']*?)["']/i);
        if (m3) return { url: m3[1], server: "VOE", quality: "1080p", headers: { "Referer": embedUrl, "User-Agent": UA } };

    } catch (e) {
        console.log(`[AresHD:VOE] Error: ${e.message}`);
    }
    return null;
}

// ─── Doodstream resolver ──────────────────────────────────────────────────────
// Reference: fuegocine.js doodstream.js (lines 2167-2249)
// Key insight from reference: use /e/ endpoint with a trusted Referer to bypass 403

async function resolveDoodstream(embedUrl) {
    try {
        // Normalize to /e/ endpoint
        let url = embedUrl.replace(/\/(d|f)\//, "/e/");
        console.log(`[AresHD:Dood] Resolving: ${url}`);

        // Use a known trusted referer (lamovie.cc per reference provider)
        const res = await fetch(url, {
            headers: { "User-Agent": UA, "Referer": "https://lamovie.cc/" }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();

        const match = html.match(/\$\.get\(['"]\/pass_md5\/([\w-]+)\/([\w-]+)['"]/i)
                   || html.match(/pass_md5\/([\w\/-]+)/i);
        if (!match) { console.log("[AresHD:Dood] No pass_md5 token"); return null; }

        const passPath = match[1];
        const token   = match[2] || passPath.split("/").pop();
        const domain  = new URL(url).origin;
        const passRes = await fetch(`${domain}/pass_md5/${passPath}/${token}`, {
            headers: { "User-Agent": UA, "Referer": url }
        });
        if (!passRes.ok) throw new Error(`pass_md5 HTTP ${passRes.status}`);
        const base = (await passRes.text()).trim();

        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
        let rand = "";
        for (let i = 0; i < 10; i++) rand += chars[Math.floor(Math.random() * chars.length)];

        const finalUrl = `${base}${rand}?token=${token}&expiry=${Date.now()}`;
        return {
            url: finalUrl,
            server: "DoodStream",
            quality: "720p",
            headers: { "User-Agent": UA, "Referer": `${domain}/` }
        };
    } catch (e) {
        console.log(`[AresHD:Dood] Error: ${e.message}`);
        return null;
    }
}

// ─── StreamTape resolver ─────────────────────────────────────────────────────
// StreamTape builds the video URL by concatenating two JS string fragments

async function resolveStreamtape(embedUrl) {
    try {
        console.log(`[AresHD:StreamTape] Resolving: ${embedUrl}`);
        const res = await fetch(embedUrl, {
            headers: { "User-Agent": UA, "Referer": "https://streamtape.com/" }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();

        // StreamTape's anti-scrape trick: two consecutive JS assignments that concat
        // document.getElementById('ideoooolink').innerHTML = "/..." + "...mp4?..."
        const linkMatch = html.match(/innerHTML\s*=\s*["']([^"']+)["']\s*\+\s*(?:["'][^"']*["']\s*\+\s*)?["']([^"']+)["']/i);
        if (linkMatch) {
            const url = `https:${linkMatch[1]}${linkMatch[2]}`;
            return {
                url,
                server: "StreamTape",
                quality: "720p",
                headers: { "User-Agent": UA, "Referer": "https://streamtape.com/" }
            };
        }

        // Fallback: direct mp4 CDN link
        const mp4 = html.match(/https?:\/\/(?:cdn|streamtape)\.streamtape\.com\/[^"'<\s]+\.mp4[^"'<\s]*/i);
        if (mp4) return { url: mp4[0], server: "StreamTape", quality: "720p", headers: { "Referer": "https://streamtape.com/" } };

    } catch (e) {
        console.log(`[AresHD:StreamTape] Error: ${e.message}`);
    }
    return null;
}

// ─── Waaw / Netu resolver ─────────────────────────────────────────────────────
// waaw.to redirects /f/ → /e/ when in a frame context; /e/ returns a JWPlayer page

async function resolveWaaw(embedUrl) {
    try {
        // waaw.to/f/ID self-redirects to /e/ in iframe context; fetch /e/ directly
        const eUrl = embedUrl.replace(/\/f\//, "/e/");
        console.log(`[AresHD:Waaw] Resolving: ${eUrl}`);

        const res = await fetch(eUrl, {
            headers: { "User-Agent": UA, "Referer": BASE_URL + "/" }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();

        // Look for m3u8
        const m3 = html.match(/https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*/i);
        if (m3) return { url: m3[0], server: "Waaw", quality: "720p", headers: { "User-Agent": UA, "Referer": eUrl } };

        // JWPlayer file key
        const file = html.match(/file\s*:\s*["']([^"']+)["']/i);
        if (file) return { url: file[1], server: "Waaw", quality: "720p", headers: { "User-Agent": UA, "Referer": eUrl } };

    } catch (e) {
        console.log(`[AresHD:Waaw] Error: ${e.message}`);
    }
    return null;
}

// ─── Embed URL router ─────────────────────────────────────────────────────────

async function resolveEmbed(embedUrl) {
    if (isMirror(embedUrl, "STREAMWISH")) return resolveStreamwish(embedUrl);
    if (isMirror(embedUrl, "VIDHIDE"))    return resolveVidhide(embedUrl);
    if (isMirror(embedUrl, "FILEMOON"))   return resolveFilemoon(embedUrl);
    if (isMirror(embedUrl, "VOE"))        return resolveVoe(embedUrl);
    if (isMirror(embedUrl, "DOODSTREAM")) return resolveDoodstream(embedUrl);
    if (isMirror(embedUrl, "STREAMTAPE")) return resolveStreamtape(embedUrl);
    const u = embedUrl.toLowerCase();
    if (u.includes("waaw.to") || u.includes("netu.tv")) return resolveWaaw(embedUrl);
    console.log(`[AresHD] No resolver for: ${embedUrl}`);
    return null;
}

// ─── AresHD scraping ──────────────────────────────────────────────────────────

async function getTMDBInfo(id, type) {
    try {
        if (titleMatch && titleMatch.getTMDBTitles) {
            return await titleMatch.getTMDBTitles(id, type, TMDB_API_KEY, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36");
        }
        const url = `https://api.themoviedb.org/3/${type}/${id}?api_key=${TMDB_API_KEY}&language=es-MX`;
        const res = await fetch(url, { headers: HEADERS }).then(r => r.json());
        const titles = [];
        const t = type === "movie" ? (res.title || res.original_title) : (res.name || res.original_name);
        if (t) titles.push(t);
        if (res.original_title || res.original_name) titles.push(res.original_title || res.original_name);
        return { titles, year: (res.release_date || res.first_air_date || "").substring(0, 4) };
    } catch (e) {
        console.log(`[AresHD] TMDB Error: ${e.message}`);
        return null;
    }
}

async function searchAres(query) {
    try {
        const url = `${BASE_URL}/search/${encodeURIComponent(query).replace(/%20/g, "+")}`;
        const html = await fetch(url, { headers: HEADERS }).then(r => r.text());
        const matches = [];
        const regex = /<a class="Posters-link".*?href="([^"]+)".*?<img alt="([^"]+)"/gs;
        let m;
        while ((m = regex.exec(html)) !== null) {
            matches.push({
                url: m[1].startsWith("http") ? m[1] : `${BASE_URL}${m[1]}`,
                title: m[2].trim()
            });
        }
        return matches;
    } catch (e) {
        console.log(`[AresHD] Search Error: ${e.message}`);
        return [];
    }
}

/**
 * Extract and fully resolve all streams from an AresHD page.
 * Each data-tr points to player.areshd.com/player.php?h=... which contains
 * `var url = 'EMBED_URL'` — we resolve that embed to a direct m3u8/mp4.
 */
async function extractStreams(pageUrl) {
    try {
        const html = await fetch(pageUrl, { headers: HEADERS }).then(r => r.text());

        // Parse language tab headers
        const langMatches = [...html.matchAll(/<li class="pres"><a class="playr">([^<]+)<\/a><\/li>/g)];
        const languages = langMatches.map(m => {
            const l = m[1].toLowerCase();
            if (l.includes("latino")) return "Lat";
            if (l.includes("castellano") || l.includes("español")) return "Esp";
            if (l.includes("subtitulado") || l.includes("vose")) return "Vose";
            return "?";
        });

        // Parse server blocks per language
        const blockMatches = [...html.matchAll(/<ul class="TbVideoNv nav nav-tabs hide" role="tablist">(.*?)<\/ul>/gs)];
        const promises = [];

        blockMatches.forEach((block, index) => {
            const lang = languages[index] || "?";
            const serverMatches = [...block[1].matchAll(/<li class="pres" data-tr="([^"]+)".*?a class="playr">([^<]+)<\/a>/g)];

            serverMatches.forEach(m => {
                const aresPlayerUrl = m[1];
                const serverName    = m[2].trim();
                if (serverName.toLowerCase().includes("youtube")) return;

                const p = (async () => {
                    try {
                        // Step 1: fetch AresHD player page → extract real embed URL
                        const playerRes = await fetch(aresPlayerUrl, {
                            headers: { ...HEADERS, Referer: pageUrl }
                        });
                        const playerHtml = await playerRes.text();
                        const urlMatch = playerHtml.match(/var\s+url\s*=\s*'([^']+)'/i)
                                      || playerHtml.match(/var\s+url\s*=\s*"([^"]+)"/i);
                        if (!urlMatch) return null;

                        const embedUrl = urlMatch[1];

                        // Step 2: resolve embed → direct stream
                        const resolved = await resolveEmbed(embedUrl);
                        if (resolved?.url) {
                            return {
                                provider: "AresHD",
                                title: `${serverName} (${lang})`,
                                url: resolved.url,
                                quality: resolved.quality || "HD",
                                headers: resolved.headers || { Referer: embedUrl }
                            };
                        }
                        console.log(`[AresHD] Unresolved: ${serverName} (${lang}) — ${embedUrl}`);
                    } catch (e) {
                        console.log(`[AresHD] Failed ${aresPlayerUrl}: ${e.message}`);
                    }
                    return null;
                })();

                promises.push(p);
            });
        });

        const settled = await Promise.all(promises);
        return settled.filter(Boolean);

    } catch (e) {
        console.log(`[AresHD] Extract Error: ${e.message}`);
        return [];
    }
}

// ─── Main export ──────────────────────────────────────────────────────────────

async function getStreams(id, type, season, episode) {
    console.log(`[AresHD] Resolving: ${type} ${id}`);
    const info = await getTMDBInfo(id, type);
    if (!info) return [];

    const cands = [];
    for (const t of (info.titles || [info.title])) {
        const results = await searchAres(t);
        if (results && results.length) for (const r of results) cands.push(r);
    }
    if (cands.length === 0) return [];

    let target = cands[0];
    if (titleMatch && titleMatch.pickBestTitleMatch) {
        const best = titleMatch.pickBestTitleMatch(info.titles, info.year, cands, type, season);
        if (best) target = best; else return [];
    }
    let url = target.url;

    if (type === "tv") {
        const name = url.match(/\/serie\/([^/]+)/)?.[1];
        if (name) {
            url = `${BASE_URL}/episodio/${name}-temporada-${season}-episodio-${episode}`;
        } else {
            const seriesHtml = await fetch(url, { headers: HEADERS }).then(r => r.text());
            const epRegex = new RegExp(`"slug":"([^"]*${season}-episodio-${episode}[^"]*)"`, "i");
            const epMatch = seriesHtml.match(epRegex);
            if (!epMatch) return [];
            url = `${BASE_URL}/episodio/${epMatch[1]}`;
        }
    }

    return await extractStreams(url);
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
