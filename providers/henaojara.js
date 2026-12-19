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
var streamLabels = (function(){try{return __localModule("stream_labels.js")}catch(e){return null}})();
var buildStreamLabel = streamLabels ? streamLabels.buildStreamLabel : function(s,pn) {
 var q = s.quality||"HD", sr = s.serverName||s.serverLabel||s.servername||"";
 var l = s.lang||s.language||s.audio||"Latino", r = s.isReal===true;
 return {name: pn+" - "+q+(r?" ✅":""), title: l+" - "+sr, quality: q, _resWeight:0, _sizeWeight:0};
};

/**
 * Per-CDN hotlink rules, verified live (2026-10) with a header-matrix probe:
 *  - vimeos.* / vms.sh : a request carrying ANY Referer/Origin is answered
 *    with 403; the very same URL with no Referer returns the HLS manifest.
 *  - mp4upload.com     : only its own direct URL is accepted as Referer
 *    (a site Referer and no-Referer both return 403).
 * Everything else keeps the headers the resolver produced.
 */
function sanitizePlaybackHeaders(url, headers) {
  var h = {};
  var src = headers || {};
  for (var k in src) { if (Object.prototype.hasOwnProperty.call(src, k)) h[k] = src[k]; }
  var u = String(url || "").toLowerCase();
  if (/vimeos\.|vms\.sh/.test(u)) {
    delete h.Referer; delete h.referer; delete h.Origin; delete h.origin;
  } else if (/mp4upload\.com/.test(u)) {
    h.Referer = String(url || "");
  }
  return h;
}

const cheerio = require("cheerio");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const HTML_HEADERS_RESOLVER = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
};

// Hosts that are genuinely dead or always fail. StreamWish/Filemoon/MixDrop
// are now resolved inline OR emitted as isEmbed:true for NuvioTV extractors.
const SKIP_HOSTS = [
    "luluvdo.com",      // Lulustream — files expire within hours
    "lulustream.com",
    "embedsb.com", "streamsb.net",  // Dead hosts
    "hqq.tv",
    "my.mail.ru",
    "terabox.com",
    "1fichier.com",
];

// Embed hosts NuvioTV's CloudStream extractors can handle natively.
// These are emitted as isEmbed:true when our lightweight resolver can't extract a direct URL.
const EMBED_SAFE_PATTERNS = [
    "mp4upload.com", "streamtape.com", "yourupload.com",
    "ok.ru", "odnoklassniki.ru", "uqload.is", "uqload.co",
    // StreamWish mirrors — NuvioTV extractors handle these
    "streamwish.to", "strwish.com", "embedwish.com", "awish.pro",
    "wishfast.top", "sfastwish.com", "hanerix.com", "hglink.to",
    "dhcplay.com", "hlswish.com",
    // Filemoon clones — NuvioTV extractors handle these
    "filemoon", "bysesukior", "moonembed", "fmoon",
    // VidHide aliases
    "vidhide", "filelions", "movearnpre",
    // MixDrop — NuvioTV extractors handle this
    "mixdrop",
];

async function fetchText(url, headers = HTML_HEADERS_RESOLVER) {
    try {
        const resp = await fetch(url, { headers });
        if (resp.status === 404) return "DEAD";
        const text = await resp.text();
        const lower = text.toLowerCase();
        if (lower.includes("file was deleted") || 
            lower.includes("no longer exists") || 
            lower.includes("file not found") || 
            lower.includes("content restricted") ||
            lower.includes("file was locked") ||
            text.length < 100) {
            return "DEAD";
        }
        return text;
    } catch (e) { return null; }
}

function normalizeExtractedUrl(value) {
    if (!value || typeof value !== "string") return null;
    return value.replace(/\\u0026/g, "&").replace(/\\\//g, "/").replace(/&amp;/g, "&")
        .replace(/%3A/gi, ":").replace(/%2F/gi, "/").replace(/%3F/gi, "?").replace(/%3D/gi, "=").trim();
}

function findFirstUrl(payload, patterns) {
    if (!payload || typeof payload !== "string") return null;
    for (const pattern of patterns) {
        try {
            const match = payload.match(pattern);
            if (match && match[1]) { const c = normalizeExtractedUrl(match[1]); if (c) return c; }
        } catch (_e) {}
    }
    return null;
}

function isLikelyVideoUrl(url) {
    if (!url || typeof url !== "string") return false;
    const lower = url.toLowerCase();
    for (const p of ["cloudflareinsights","google-analytics","googletagmanager","facebook.net","beacon.min.js",".js?","analytics","pixel","bigbuckbunny","test-videos","sample-video","placeholder"]) {
        if (lower.includes(p)) return false;
    }
    return /\.(mp4|m3u8)$/i.test(url) || lower.includes("video") || lower.includes("stream") || lower.includes(".mp4") || lower.includes(".m3u8");
}

// ─── StreamWish resolver (lightweight — full resolution done by NuvioTV) ─────

const STREAMWISH_MIRRORS = ["streamwish", "strwish", "embedwish", "awish", "wishfast",
    "sfastwish", "hanerix", "hglink", "dwish", "wishembed", "hlswish", "dhcplay"];

function isStreamWish(url) {
    const u = (url || "").toLowerCase();
    return STREAMWISH_MIRRORS.some(m => u.includes(m));
}

async function resolveStreamwish(embedUrl) {
    try {
        const rawId = embedUrl.split("/").pop().replace(/\.html$/, "");
        const mirrors = [
            `https://hanerix.com/e/${rawId}`,
            `https://embedwish.com/e/${rawId}`,
            `https://streamwish.to/e/${rawId}`,
            `https://strwish.com/e/${rawId}`,
            embedUrl,
        ];
        for (const mirror of mirrors) {
            try {
                const resp = await fetch(mirror, {
                    headers: { "User-Agent": UA, "Referer": mirror }
                });
                if (!resp.ok) continue;
                const html = await resp.text();
                if (html.length < 500) continue;

                // Try /dl API
                const hashMatch = html.match(/[0-9a-f]{32}/i);
                if (hashMatch) {
                    const origin = new URL(mirror).origin;
                    const dlUrl = `${origin}/dl?op=view&file_code=${rawId}&hash=${hashMatch[0]}&embed=1&hls4=1`;
                    const dlResp = await fetch(dlUrl, {
                        headers: { "User-Agent": UA, "Referer": mirror, "X-Requested-With": "XMLHttpRequest" }
                    });
                    if (dlResp.ok) {
                        const dlText = await dlResp.text();
                        const m = dlText.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/);
                        if (m) return m[0];
                    }
                }
                // Try file: key in eval-unpacked JS
                const m3 = html.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/i);
                if (m3) return m3[0];
            } catch (_) {}
        }
    } catch (_) {}
    return null;
}

// ─── Filemoon resolver ─────────────────────────────────────────────────────

const FILEMOON_MIRRORS = ["filemoon", "bysesukior", "moonembed", "fmoon", "bysedikamoum"];

function isFilemoon(url) {
    const u = (url || "").toLowerCase();
    return FILEMOON_MIRRORS.some(m => u.includes(m));
}

async function resolveFilemoon(embedUrl) {
    try {
        const resp = await fetch(embedUrl, {
            headers: { "User-Agent": UA, "Referer": embedUrl }
        });
        if (!resp.ok) return null;
        const html = await resp.text();

        // Direct video URL in page
        const m3 = html.match(/https?:\/\/[^"'\s]+\.(?:m3u8|mp4)[^"'\s]*/i);
        if (m3) return m3[0];

        // file: "..." in JS
        const fileMatch = html.match(/file\s*:\s*["']([^"']+)["']/i);
        if (fileMatch && /\.(?:m3u8|mp4)/i.test(fileMatch[1])) return fileMatch[1];
    } catch (_) {}
    return null;
}

async function resolveUrl(serverName, embedUrl) {
    if (!embedUrl) return null;
    if (embedUrl.includes("mega.nz") || embedUrl.includes("mega.co")) return null;
    const name = serverName.toLowerCase();
    let resolved = null;
    try {
        // New resolvers for previously-skipped hosts
        if (isStreamWish(embedUrl)) {
            resolved = await resolveStreamwish(embedUrl);
            if (resolved) return resolved;
        }
        if (isFilemoon(embedUrl)) {
            resolved = await resolveFilemoon(embedUrl);
            if (resolved) return resolved;
        }
        // Existing resolvers
        if (name.includes("yourupload")) {
            const html = await fetchText(embedUrl);
            if (html === "DEAD") return "DEAD";
            if (html) { const m = /property\s*=\s*"og:video"/g.exec(html); if (m) { const v = /content\s*=\s*"(\S+)"/g.exec(html.substring(m.index)); if (v) resolved = v[1]; } }
        } else if (name.includes("mp4upload")) {
            const html = await fetchText(embedUrl);
            if (html === "DEAD") return "DEAD";
            if (html) { const m = /<script(?:.|\n)+?src:(?:.|\n)*?"(.+?\.mp4)"/g.exec(html); if (m) resolved = m[1]; }
        } else if (name.includes("voe")) {
            let html = await fetchText(embedUrl);
            if (html === "DEAD") return "DEAD";
            if (html) { const r = html.match(/window\.location\.href\s*=\s*['"](https?:\/\/[^'"]+)['"]]/i); if (r) html = await fetchText(r[1]); }
            if (html === "DEAD") return "DEAD";
            if (html) resolved = findFirstUrl(html, [/sources?\s*:\s*\[\s*\{[^}]*src\s*:\s*["']([^"']+)["']/i, /"file"\s*:\s*"([^"]+)"/i, /(https?:\/\/[^\s"'<>]+\.(?:mp4|m3u8)[^\s"'<>]*)/i]);
            if (!isLikelyVideoUrl(resolved)) resolved = null;
        } else if (name.includes("vidhide")) {
            const html = await fetchText(embedUrl);
            if (html === "DEAD") return "DEAD";
            if (html) resolved = findFirstUrl(html, [/sources?\s*:\s*\[\s*\{[^}]*(?:file|src)\s*:\s*["'](https?:\/\/[^"']+)["']/i, /"file"\s*:\s*"([^"]+)"/i, /"source"\s*:\s*"([^"]+)"/i, /file\s*:\s*'([^']+)'/i]);
            if (!isLikelyVideoUrl(resolved)) resolved = null;
        } else if (name.includes("okru") || name.includes("ok.ru") || name.includes("odnoklassniki")) {
            const html = await fetchText(embedUrl);
            if (html === "DEAD") return "DEAD";
            if (html) resolved = findFirstUrl(html, [/"metadata"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]+)"/i, /flashvars\s*=\s*\{[^}]*src\s*:\s*"([^"]+)"/i, /videoUrl\s*=\s*"([^"]+)"/i]);
            if (!isLikelyVideoUrl(resolved)) resolved = null;
        } else if (name.includes("uqload")) {
            const html = await fetchText(embedUrl, { "Referer": BASE_URL + "/" });
            if (html === "DEAD") return "DEAD";
            if (html) {
                const symMatch = html.match(/,\d+,'([\s\S]+?)'\.split\('\|'\)/);
                if (symMatch) {
                    const symbols = symMatch[1].split('|');
                    let slug = null;
                    for (const sym of symbols) {
                        if (sym.endsWith('_n') && sym.length > 5) { slug = sym.replace('_n', ''); break; }
                    }
                    if (!slug) {
                        for (const sym of symbols) {
                            if (sym.endsWith('_sli') && sym.length > 6) { slug = sym.replace('_sli', ''); break; }
                        }
                    }
                    if (slug) resolved = `https://strm1.uqload.is/hls/${slug}/master.m3u8`;
                }
            }
        } else if (name.includes("streamtape")) {
            const html = await fetchText(embedUrl, { "Referer": BASE_URL + "/" });
            if (html === "DEAD") return "DEAD";
            if (html) {
                const linkMatch = html.match(/getElementById\(['"]robotlink['"]\)\.innerHTML\s*=\s*(['"][^'"]+['"])\s*\+\s*\((['"][^'"]+['"])\)(?:\.substring\((\d+)\))?(?:\.substring\((\d+)\))?/);
                if (linkMatch) {
                    const prefix = linkMatch[1].replace(/['"]/g, '');
                    let mainStr = linkMatch[2].replace(/['"]/g, '');
                    const sub1 = linkMatch[3] ? parseInt(linkMatch[3], 10) : 0;
                    const sub2 = linkMatch[4] ? parseInt(linkMatch[4], 10) : 0;
                    if (sub1) mainStr = mainStr.substring(sub1);
                    if (sub2) mainStr = mainStr.substring(sub2);
                    const finalPath = prefix + mainStr;
                    if (finalPath.startsWith('//')) {
                        resolved = `https:${finalPath}`;
                    } else if (finalPath.startsWith('/streamtape.com/')) {
                        resolved = `https:/${finalPath}`;
                    } else {
                        resolved = `https://streamtape.com${finalPath.startsWith('/') ? '' : '/'}${finalPath}`;
                    }
                } else {
                    const rb = html.match(/id=["']robotlink["'][^>]*>([^<]+)</);
                    if (rb) {
                        const path = rb[1].trim();
                        if (path.startsWith('//')) {
                            resolved = `https:${path}`;
                        } else if (path.startsWith('/streamtape.com/')) {
                            resolved = `https:/${path}`;
                        } else {
                            resolved = `https://streamtape.com${path.startsWith('/') ? '' : '/'}${path}`;
                        }
                    }
                }
                if (resolved && !resolved.includes('streamtape')) resolved = null;
            }
        } else if (name.includes("filemoon")) {
            resolved = null;
        } else if (name.includes("streamwish") || name === "sw") {
            const html = await fetchText(embedUrl);
            if (html === "DEAD") return "DEAD";
            if (html) {
                const m = html.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/i);
                if (m && !m[1].startsWith("blob:")) { resolved = m[1]; }
                else {
                    resolved = findFirstUrl(html, [/(https?:[^\s"']+\.m3u8[^\s"']*)/i, /file\s*:\s*["'](https?:[^\s"']+)["']/i, /"file"\s*:\s*"([^"]+)"/i]);
                    if (!resolved || resolved.startsWith("blob:") || !isLikelyVideoUrl(resolved)) resolved = null;
                }
            }
        } else if (name.includes("pdrain") || name.includes("pixeldrain")) {
            const mm = /(.+?:\/\/.+?)\/.+?\/(.+?)(?:\?embed)?$/.exec(embedUrl);
            if (mm) resolved = `${mm[1]}/api/file/${mm[2]}`;
        } else if (name.includes("hls")) {
            if (embedUrl.includes("/play/") || embedUrl.includes("/m3u8/")) resolved = embedUrl.replace("/play/", "/m3u8/");
        }
    } catch (err) {}
    if (resolved && (resolved.includes("mega.nz") || resolved.includes("mega.co"))) return null;
    return resolved;
}

const TMDB_KEY = "439c478a771f35c05022f9feabcca01c";
const BASE_URL = "https://ww1.henaojara.net";

const HEADERS = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
    "Referer": BASE_URL + "/"
};

function cleanTitle(title) {
    if (!title) return "";
    return title.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

async function getTmdbTitles(tmdbId, type) {
    let titleEsES = null;
    let titleEsMX = null;
    let titleOriginal = null;
    let titleEn = null;
    let year = null;
    
    try {
        const res = await fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${TMDB_KEY}&language=es-ES`).then(r => r.json());
        titleEsES = type === "movie" ? res.title : res.name;
        titleOriginal = type === "movie" ? res.original_title : res.original_name;
        const dateStr = type === "movie" ? res.release_date : res.first_air_date;
        if (dateStr) {
            year = dateStr.split("-")[0];
        }
    } catch (e) {
        console.error("[Henaojara] TMDB es-ES error:", e.message);
    }
    
    try {
        const res = await fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${TMDB_KEY}&language=es-MX`).then(r => r.json());
        titleEsMX = type === "movie" ? res.title : res.name;
    } catch (e) {
        console.error("[Henaojara] TMDB es-MX error:", e.message);
    }
    
    try {
        const res = await fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${TMDB_KEY}&language=en-US`).then(r => r.json());
        titleEn = type === "movie" ? res.title : res.name;
    } catch (e) {
        console.error("[Henaojara] TMDB en-US error:", e.message);
    }
    
    return { titleEsES, titleEsMX, titleOriginal, titleEn, year };
}

function generateQueries(info) {
    const queries = [];
    const addQuery = (q) => {
        if (!q) return;
        const cleanQ = q.replace(/[,;.:!\?]/g, "").replace(/\s+/g, " ").trim();
        queries.push(cleanQ);
        
        const stripped = cleanQ.replace(/^(the|los|las|el|la|lo|un|una|unos|unas)\s+/i, "");
        if (stripped !== cleanQ) {
            queries.push(stripped);
        }
    };
    
    if (info.titleEsMX) addQuery(info.titleEsMX);
    if (info.titleEsES && info.titleEsES !== info.titleEsMX) addQuery(info.titleEsES);
    if (info.titleEn) addQuery(info.titleEn);
    if (info.titleOriginal) addQuery(info.titleOriginal);
    
    return [...new Set(queries)];
}

async function searchOnSite(query) {
    try {
        const url = `${BASE_URL}/animes?buscar=${encodeURIComponent(query).replaceAll('%20', '+')}`;
        const res = await fetch(url, { headers: HEADERS });
        if (!res.ok) return [];
        const html = await res.text();
        const $ = cheerio.load(html);
        const results = [];
        
        $("#m > section > div > article").each((i, el) => {
            const a = $(el).find("a");
            let href = a.attr("href") || "";
            if (href.startsWith("./")) {
                href = href.replace("./", "/");
            }
            if (!href.startsWith("/anime/")) return;
            const slug = href.replace("/anime/", "");
            const title = $(el).find("h3").text().trim() || $(el).find("figure > a > img").attr("alt") || "";
            const type = $(el).find("figure > a > b").text().trim();
            
            if (slug) {
                results.push({ slug, title, type });
            }
        });
        return results;
    } catch (e) {
        console.error(`[Henaojara] Search site error for "${query}":`, e.message);
        return [];
    }
}

const getServerTitle = (serverDomain) => {
    const cleanDom = serverDomain.replace("bysesukior", "Filemoon").replace("movearnpre", "Vidhide")
        .replace("luluvdo", "Lulustream").replace("dhcplay", "Streamwish").replace("listeamed", "Vidguard")
        .replace("rpmvip", "RPMshare").replace("yourupload", "YourUpload").replace("mp4upload", "MP4Upload")
        .replace("pdrain", "PDrain").replace("hls", "HLS")
        .replace(".com", "").replace(".net", "").replace(".org", "").replace(".top", "")
        .replace(".to", "").replace(".ac", "").replace(".sx", "").replace(".ps", "");
    return cleanDom.charAt(0).toUpperCase() + cleanDom.slice(1);
};

const hex2a = (hex) => {
    var str = '';
    for (var i = 0; i < hex.length; i += 2) {
        str += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
    }
    return str;
};

async function getStreams(tmdbId, mediaType, season, episode) {
    console.log(`[Henaojara] Resolving TMDB ID: ${tmdbId}, Season: ${season}, Episode: ${episode}`);
    
    const info = await getTmdbTitles(tmdbId, mediaType);
    if (!info.titleEsES && !info.titleEsMX && !info.titleOriginal && !info.titleEn) {
        console.log("[Henaojara] Failed to fetch titles from TMDB.");
        return [];
    }

    const uniqueQueries = generateQueries(info);
    let matchedAnime = null;
    let bestScore = -1;

    for (const q of uniqueQueries) {
        console.log(`[Henaojara] Searching with query: "${q}"`);
        const results = await searchOnSite(q);
        
        for (const res of results) {
            let score = 0;
            const cleanedResult = cleanTitle(res.title);
            
            const matchTitles = [info.titleEsMX, info.titleEsES, info.titleOriginal, info.titleEn].filter(Boolean);
            for (const t of matchTitles) {
                const cleanedT = cleanTitle(t);
                if (cleanedResult === cleanedT) {
                    score = Math.max(score, 100);
                } else if (cleanedResult.includes(cleanedT) || cleanedT.includes(cleanedResult)) {
                    score = Math.max(score, 50);
                }
            }

            const normType = res.type.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const isPelicula = normType.includes("pelicula");
            const isEspecial = normType.includes("especial");
            const isMovieType = isPelicula || isEspecial;
            if (mediaType === "movie" && isPelicula) {
                score += 15; // strong bonus — real movies must outrank specials/OVAs
            } else if (mediaType === "movie" && isEspecial) {
                score += 5; // lower bonus so real movies outrank OVA specials
            } else if (mediaType === "movie" && !isMovieType) {
                score = Math.max(score - 20, 0); // penalise TV series when searching for a movie
            } else if (mediaType === "tv" && !isMovieType) {
                score += 10;
            }

            // Prefer entries whose slug does NOT contain season/arc suffixes
            // when the request is for Season 1 (episode == 1).
            // This prevents S4 arcs (e.g. "hashira-geiko-hen") from outscoring S1 root entries.
            if (mediaType === "tv" && season === 1) {
                // Match arc keywords mid-slug (e.g. "-hen-") OR at end of slug (e.g. "-hen")
                const arcSuffixes = [/-(arc|hen|kai|part|temporada|season)(-|$)/i, /season[\s-]\d+/i];
                const hasSuffix = arcSuffixes.some(re => re.test(res.slug));
                if (!hasSuffix) score += 8; // slight bonus for clean root slug
            }

            console.log(`  - Candidate: "${res.title}" (${res.type}) -> Score: ${score} -> ${res.slug}`);
            if (score > bestScore && score >= 40) {
                bestScore = score;
                matchedAnime = res;
            }
        }
        if (bestScore >= 100) break;
    }

    if (!matchedAnime) {
        console.log("[Henaojara] No matching anime found on site.");
        return [];
    }

    console.log(`[Henaojara] Matched Anime: "${matchedAnime.title}" (Score: ${bestScore}) -> ${matchedAnime.slug}`);

    const epNum = mediaType === "movie" ? 1 : episode;
    const urlsToTry = [
        `${BASE_URL}/ver/${matchedAnime.slug}-${epNum}`,
        `${BASE_URL}/ver/${matchedAnime.slug}`
    ];

    let episodeHtml = null;
    let successfulUrl = null;

    for (const url of urlsToTry) {
        try {
            const res = await fetch(url, { headers: HEADERS });
            if (res.ok) {
                episodeHtml = await res.text();
                successfulUrl = url;
                break;
            }
        } catch (e) {
            console.error(`[Henaojara] Error fetching ${url}:`, e.message);
        }
    }

    if (!episodeHtml) {
        console.log(`[Henaojara] Episode page not found.`);
        return [];
    }

    const $ = cheerio.load(episodeHtml);
    const serversDIV = $("div.dwn");
    const downloadObj = JSON.parse(serversDIV.attr("data-dwn") || "null");

    const encryptValue = $(".opt").attr("data-encrypt");
    let serverHtml = null;
    if (encryptValue) {
        try {
            const postRes = await fetch(`${BASE_URL}/hj`, {
                headers: {
                    "accept": "*/*",
                    "accept-language": "es-ES,es;q=0.9,en;q=0.8",
                    "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
                    "x-requested-with": "XMLHttpRequest",
                    "Referer": successfulUrl
                },
                body: `acc=opt&i=${encryptValue}`,
                method: "POST"
            });
            if (postRes.ok) {
                serverHtml = await postRes.text();
            }
        } catch (e) {
            console.error("[Henaojara] Failed fetching `/hj` servers:", e.message);
        }
    }

    const candidates = [];

    if (serverHtml) {
        const $2 = cheerio.load(serverHtml);
        $2("li").each((_, el) => {
            const hex = $2(el).attr("encrypt");
            if (hex) {
                try {
                    const dec = hex2a(hex);
                    const sURL = new URL(dec);
                    candidates.push({
                        server: getServerTitle(sURL.hostname),
                        url: dec
                    });
                } catch (e) {}
            }
        });
    }

    if (downloadObj) {
        for (const s of downloadObj) {
            try {
                const sURL = new URL(s);
                candidates.push({
                    server: getServerTitle(sURL.hostname),
                    url: s
                });
            } catch (e) {}
        }
    }

    const streams = [];
    for (const c of candidates) {
        const serverName = c.server;
        const embedUrl = c.url;
        if (!embedUrl) continue;

        // Skip Mega and known unresolvable/React-SPA hosts
        if (embedUrl.includes("mega.nz") || embedUrl.includes("mega.co")) continue;
        try {
            const embedHost = new URL(embedUrl).hostname;
            if (SKIP_HOSTS.some(h => embedHost.includes(h))) {
                console.log(`[Henaojara] Skipping unresolvable host: ${embedHost}`);
                continue;
            }
        } catch (_) {}

        console.log(`[Henaojara] Resolving server ${serverName}: ${embedUrl}`);
        const resolved = await resolveUrl(serverName, embedUrl);

        if (resolved === "DEAD") {
            console.log(`[Henaojara] Stream is dead/deleted: ${embedUrl}`);
            continue;
        }

        if (resolved) {
            streams.push({
                provider: "Henaojara",
                title: `${serverName} \xB7 Direct`,
                url: resolved,
                quality: "720p",
                headers: sanitizePlaybackHeaders(resolved, {
                    "Referer": BASE_URL + "/",
                    "User-Agent": UA
                })
            });
        } else {
            // Emit as embed — SKIP_HOSTS already filtered out truly dead hosts.
            // NuvioTV's CloudStream extractors will handle the resolution.
            const isEmbedSafe = EMBED_SAFE_PATTERNS.some(h => embedUrl.includes(h));
            if (isEmbedSafe) {
                streams.push({
                    provider: "Henaojara",
                    title: `${serverName} (Embed)`,
                    url: embedUrl,
                    quality: "720p",
                    isEmbed: true,
                    headers: {
                        "Referer": BASE_URL + "/",
                        "User-Agent": UA
                    }
                });
            } else {
                console.log(`[Henaojara] Dropping non-resolvable embed: ${embedUrl}`);
            }
        }
    }

    console.log(`[Henaojara] Resolved ${streams.length} streams.`);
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
