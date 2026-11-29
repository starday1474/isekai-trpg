#!/usr/bin/env node
// tools/build.js — bundles the ES-module sources into one self-contained index.html.
// No dependencies. Usage:  node tools/build.js [--out index.html] [--inject test.js]
//
// How: start at app.js, follow `import {..} from "./x.js"` depth-first (the same
// order the browser evaluates ES modules), strip import lines and `export`
// keywords, and put every module inside ONE function scope:
//   (function(){ "use strict"; ...modules... })();
// so nothing leaks onto window. Top-level names must therefore be unique across
// modules — the build checks this. CSS from dev.html's <link> is inlined too.
// --inject appends a test script *inside* that scope (used by tests/run.sh only).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(ROOT, opt("--out", "index.html"));
const INJECT = opt("--inject", null);

const IMPORT_RE = /^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";[ \t]*$/gm;
const order = [], seen = new Set();
function visit(file) {
  if (seen.has(file)) return; seen.add(file);
  const src = fs.readFileSync(file, "utf8");
  for (const m of src.matchAll(IMPORT_RE)) visit(path.resolve(path.dirname(file), m[2]));
  order.push(file);
}
visit(path.join(ROOT, "app.js"));

const declared = new Map();
const DECL_RE = /^(?:export\s+)?(?:async\s+)?(?:function\*?\s+|class\s+|const\s+|let\s+|var\s+)([A-Za-z_$][\w$]*)/gm;
const parts = order.map(file => {
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  let src = fs.readFileSync(file, "utf8");
  if (/^\s*import\s(?![^\n]*\bfrom\s*"\.)/m.test(src)) throw new Error(`${rel}: only relative named imports are supported`);
  if (/^export\s+(default|\{|\*)/m.test(src)) throw new Error(`${rel}: use \`export function/const/let\` only`);
  src = src.replace(IMPORT_RE, "").replace(/^export\s+/gm, "");
  for (const m of src.matchAll(DECL_RE)) {
    if (declared.has(m[1])) throw new Error(`top-level name '${m[1]}' in ${rel} also declared in ${declared.get(m[1])}`);
    declared.set(m[1], rel);
  }
  return `/* ===== ${rel} ===== */\n${src.trim()}\n`;
});

let js = parts.join("\n");
if (INJECT) js += `\n/* ===== injected test ===== */\n${fs.readFileSync(path.resolve(INJECT), "utf8")}\n`;
js = `(function(){\n"use strict";\n${js}})();`;
if (js.includes("</script")) throw new Error("bundle contains </script");

const dev = fs.readFileSync(path.join(ROOT, "dev.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "styles/app.css"), "utf8");
let html = dev
  .replace(/<link rel="stylesheet" href="styles\/app\.css">/, () => `<style>\n${css}</style>`)
  .replace(/<script type="module" src="app\.js"><\/script>/, () => `<script>\n${js}\n</script>`);
if (html.includes('src="app.js"') || html.includes("styles/app.css")) throw new Error("dev.html placeholders not found");
html = html.replace(/<!--DEV-->[\s\S]*?<!--\/DEV-->\n?/g, "");
html = html.replace(/^<!doctype html>\n/i, m => m + "<!-- 자동 생성 파일: 직접 고치지 말고 소스를 고친 뒤 `node tools/build.js` 를 실행하세요. -->\n");
fs.writeFileSync(OUT, html);
console.error(`built ${path.relative(process.cwd(), OUT)}: ${order.length} modules, ${Buffer.byteLength(html)} bytes`);
