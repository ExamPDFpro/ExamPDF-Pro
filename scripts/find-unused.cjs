const fs = require("fs"), path = require("path");
const src = path.join(process.cwd(), "src");
const exts = [".tsx", ".ts", ".css", ""];
const seen = new Set();
const resolve = (from, spec) => {
  if (!spec.startsWith(".")) return null;
  const base = path.resolve(path.dirname(from), spec);
  for (const e of exts) { if (fs.existsSync(base + e) && fs.statSync(base + e).isFile()) return base + e; }
  for (const e of [".tsx", ".ts"]) { const i = path.join(base, "index" + e); if (fs.existsSync(i)) return i; }
  return null;
};
const walk = f => {
  if (seen.has(f)) return; seen.add(f);
  if (!/\.(tsx?|jsx?)$/.test(f)) return;
  const t = fs.readFileSync(f, "utf8");
  const re = /(?:import|export)[^'"`;]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;
  let m; while ((m = re.exec(t))) { const r = resolve(f, m[1] || m[2] || m[3]); if (r) walk(r); }
};
walk(path.join(src, "main.tsx"));
const all = []; const scan = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); e.isDirectory() ? scan(p) : all.push(p); });
scan(src);
const dead = all.filter(p => !seen.has(p) && /\.(tsx?|css)$/.test(p));
console.log("REACHABLE", [...seen].filter(p => /\.(tsx?)$/.test(p)).length, "TOTAL", all.length);
console.log("UNUSED:\n" + dead.map(p => path.relative(src, p) + " " + fs.statSync(p).size).join("\n"));
