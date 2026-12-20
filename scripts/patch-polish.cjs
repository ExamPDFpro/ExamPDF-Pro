const fs = require("fs");
const rd = f => fs.readFileSync(f, "utf8");
let o = rd("src/finalOverlay.ts");
o = o.replace('sm.textContent = cat.description || "Browse related PDFs";', 'sm.textContent = cat.description && String(cat.description).length <= 34 ? cat.description : "Browse related PDFs";');
fs.writeFileSync("src/finalOverlay.ts", o);

let x = rd("src/FinalFrontend.tsx");
const a = x.length;
x = x.replace('n:rating?.count ? String(rating.count) : "",', 'n:rating?.count ? String(rating.count) : "0",');
x = x.replace('.eq("status","published").limit(1000)', '.eq("status","published").limit(300)');
fs.writeFileSync("src/FinalFrontend.tsx", x);

let h = rd("index.html");
if (!h.includes('rel="preload" href="/final-frontend.html"')) {
  h = h.replace("</head>", '  <link rel="preload" href="/final-frontend.html" as="fetch" crossorigin="anonymous">\n</head>');
  fs.writeFileSync("index.html", h);
}
fs.mkdirSync("legacy", { recursive: true });
if (fs.existsSync("src/AdminContent.tsx")) fs.renameSync("src/AdminContent.tsx", "legacy/AdminContent.tsx");
console.log("done", a - x.length, h.includes("preload"));
