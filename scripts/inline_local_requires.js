#!/usr/bin/env node
/**
 * inline_local_requires.js — make the manifest providers self-contained.
 *
 * Nuvio's plugin runtime (QuickJS) only resolves `cheerio` and `crypto-js`
 * through require(); a relative `require('./provider_helpers.js')` throws
 * "Module './provider_helpers.js' is not available". Node's test harness does
 * resolve them, so the breakage is invisible outside the app.
 *
 * This post-processor inlines every relative `require('./x.js')` dependency
 * (transitively) into the provider file itself: each helper module is wrapped
 * in a tiny define() and `require('./x.js')` becomes `__localModule('x.js')`.
 * Non-relative requires (crypto-js, cheerio) are left untouched.
 *
 * Idempotent: files with no relative requires are skipped.
 *
 *   node scripts/inline_local_requires.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PROVIDERS_DIR = path.join(ROOT, 'providers');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

const LOCAL_RE = /require\(\s*(['"])\.\/([A-Za-z0-9_\-]+?)(?:\.js)?\1\s*\)/g;

function canonical(name) {
  return /\.js$/.test(name) ? name : name + '.js';
}

function findLocalDeps(src) {
  const out = [];
  let m;
  LOCAL_RE.lastIndex = 0;
  while ((m = LOCAL_RE.exec(src))) {
    const n = canonical(m[2]);
    if (out.indexOf(n) === -1) out.push(n);
  }
  return out;
}

function transformRequires(src) {
  return src.replace(LOCAL_RE, (_, q, name) => `__localModule(${JSON.stringify(canonical(name))})`);
}

function collectClosure(entryNames) {
  const order = [];
  const seen = new Set();
  function visit(name) {
    if (seen.has(name)) return;
    seen.add(name);
    const file = path.join(PROVIDERS_DIR, name);
    if (!fs.existsSync(file)) throw new Error('missing local module: ' + name);
    const src = fs.readFileSync(file, 'utf8');
    for (const dep of findLocalDeps(src)) visit(dep);
    order.push({ name, src });
  }
  entryNames.forEach(visit);
  return order;
}

function buildPreamble(modules) {
  const outs = [];
  outs.push('// --- local helper modules inlined (Nuvio QuickJS only resolves cheerio / crypto-js) ---');
  outs.push('var __localModule = (function () {');
  outs.push('  var __defs = {};');
  outs.push('  function __localModule(name) { return __defs[name]; }');
  outs.push('  function __define(name, factory) {');
  outs.push('    var mod = { exports: {} };');
  outs.push('    factory(mod, mod.exports);');
  outs.push('    __defs[name] = mod.exports;');
  outs.push('  }');
  for (const m of modules) {
    outs.push(`  __define(${JSON.stringify(m.name)}, function (module, exports) {`);
    outs.push(transformRequires(m.src));
    outs.push('  });');
  }
  outs.push('  return __localModule;');
  outs.push('})();');
  return outs.join('\n');
}

let changed = 0, skipped = 0;
const files = [...new Set(MANIFEST.scrapers.map((s) => s.filename))];
for (const rel of files) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { console.warn('missing provider file:', rel); continue; }
  const src = fs.readFileSync(file, 'utf8');
  const deps = findLocalDeps(src);
  if (!deps.length) { skipped++; continue; }
  const sideEffects = deps.filter((d) => ['stream_labels.js', 'title_match.js'].includes(d));
  // Only inline when the provider actually depends on a local module. (The
  // guarded stream_labels/title_match look-ups are harmless but inlining them
  // restores the label/title helpers in the app as well.)
  const closure = collectClosure(deps);
  const out = buildPreamble(closure) + '\n' + transformRequires(src);
  fs.writeFileSync(file, out, 'utf8');
  changed++;
  console.log('inlined', rel, '<-', closure.map((c) => c.name).join(', '));
}
console.log(`done: ${changed} changed, ${skipped} skipped (no relative requires)`);
