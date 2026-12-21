const fs = require("fs");
const must = (c, m) => { if (!c) throw new Error("ANCHOR: " + m); };

/* ---------- finalOverlay.ts ---------- */
let o = fs.readFileSync("src/finalOverlay.ts", "utf8").replace(/\r\n/g, "\n");
const a = o.indexOf("  /* ---- footer pages (Admin > Footer & Pages) ---- */");
const b = o.indexOf("  /* ---- Popular Exams = Admin categories ---- */");
must(a > 0 && b > a, "footer block");
const footer = `  /* ---- footer pages (Admin > Footer & Pages). Design links stay; Admin pages with content/link are wired or added. ---- */
  const pages = (s.pages?.items || []).filter((x: any) => x.show !== false && (String(x.content || "").trim() || String(x.url || "").trim()));
  const wire = (a: HTMLAnchorElement, x: any) => {
    if (/^https?:/i.test(x.url || "")) { a.href = x.url; a.target = "_blank"; a.rel = "noopener"; }
    else if (/^#/.test(x.url || "")) a.href = x.url;
    else if (x.content) { a.href = "#top"; a.addEventListener("click", ev => { ev.preventDefault(); post("page", { id: x.id }); }); }
  };
  const addPages = (selector: string, groups: string[]) => {
    const nav = $(selector); if (!nav) return;
    pages.filter((x: any) => groups.includes(x.group)).forEach((x: any) => {
      const label = String(x.label || "").trim().toLowerCase();
      let a = Array.from(nav.querySelectorAll("a")).find(e => (e.textContent || "").trim().toLowerCase() === label) as HTMLAnchorElement | undefined;
      if (!a) { a = doc.createElement("a"); a.textContent = x.label; nav.append(a); }
      wire(a, x);
    });
  };
  addPages('.ft-grid nav[aria-label="Quick links"]', ["quick"]);
  addPages('.ft-grid nav[aria-label="Support"]', ["support", "legal"]);
  if (f.hide_affiliate_link !== true) {
    const q = $('.ft-grid nav[aria-label="Quick links"]');
    if (q) { const a = doc.createElement("a"); a.href = "#affiliate"; a.setAttribute("data-affiliate", ""); a.textContent = String(f.affiliate_label || "Affiliate Program"); q.append(a); }
  }

  /* ---- navigation labels, planner/story headings, FAQ ---- */
  $$("#nav > a").forEach((a, i) => { const v = (f.nav || [])[i]; if (v && String(v).trim()) { const t = Array.from(a.childNodes).find(n => n.nodeType === 3); if (t) t.textContent = String(v); else a.prepend(doc.createTextNode(String(v))); } });
  text("#planner h2", f.planner_title); text("#planner .sh small", f.planner_sub);
  text(".stext .kick", f.story_kicker); text(".stext h2", f.story_title);
  (f.story_steps || []).forEach((st: any, i: number) => { const li = $$("#steps li")[i]; if (!li) return; if (st?.t) { const b = li.querySelector("b"); if (b) b.textContent = st.t; } if (st?.d) { const p = li.querySelector("p"); if (p) p.textContent = st.d; } });
  const faqs = (f.faq || []).filter((x: any) => String(x?.q || "").trim() && String(x?.a || "").trim());
  const faqBox = $("#faq");
  if (faqBox && faqs.length) {
    faqBox.querySelectorAll("details").forEach(e => e.remove());
    faqs.forEach((x: any, i: number) => { const d = doc.createElement("details"); if (i === 0) d.open = true; const sm = doc.createElement("summary"); sm.textContent = x.q; const p = doc.createElement("p"); p.textContent = x.a; d.append(sm, p); faqBox.append(d); });
  }

`;
o = o.slice(0, a) + footer + o.slice(b);
o += `
/* Replaces the design's cover renderer so an uploaded cover image fills the same 3:4 book frame. */
export const COVER_FN = "const cover = d => d.cover ? '<div class=\\"cover\\" style=\\"--c1:' + d.c1 + ';--c2:' + d.c2 + '\\"><img src=\\"' + String(d.cover).replace(/\\"/g, '%22') + '\\" alt=\\"\\" loading=\\"lazy\\" decoding=\\"async\\" style=\\"position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit\\"></div>' : '<div class=\\"cover\\" style=\\"--c1:' + d.c1 + ';--c2:' + d.c2 + '\\"><i>' + d.tag + '</i><strong>' + d.sub + '</strong><em>ExamPDF Pro</em></div>';";
`;
fs.writeFileSync("src/finalOverlay.ts", o);

/* ---------- FinalFrontend.tsx ---------- */
let x = fs.readFileSync("src/FinalFrontend.tsx", "utf8").replace(/\r\n/g, "\n");
must(x.includes('import { applyOverlay, normUrl } from "./finalOverlay";'), "import");
x = x.replace('import { applyOverlay, normUrl } from "./finalOverlay";', 'import { applyOverlay, normUrl, COVER_FN } from "./finalOverlay";');
const k = "    latestIds:latestBooks.map((x:any)=>x.id),";
must(x.includes(k), "latestIds");
x = x.replace(k, k + `
    dailyQs:((settings.frontend_text?.daily_questions)||[]).map((q:any)=>({q:String(q?.q||"").trim(),o:(q?.o||[]).map((v:any)=>String(v||"").trim()).filter(Boolean),a:Number(q?.a)||0,e:String(q?.e||"").trim()})).filter((q:any)=>q.q&&q.o.length>=2&&q.a>=0&&q.a<q.o.length),`);
const m = "    html = html.replace(/const BOOKS";
must(x.includes(m), "BOOKS replace");
x = x.replace(m, `    html = html.replace(/const cover = d => \`[^\`]*\`;/, () => COVER_FN);
    html = html.replace(/const QS = (\\[[\\s\\S]*?\\n\\]);/, (_m, demo) => "const QS = (((window.parent||{}).__EPP_INITIAL_DATA||{}).dailyQs||[]).length ? ((window.parent||{}).__EPP_INITIAL_DATA).dailyQs : " + demo + ";");
` + m);
fs.writeFileSync("src/FinalFrontend.tsx", x);
console.log("PATCHED overlay + FinalFrontend");
