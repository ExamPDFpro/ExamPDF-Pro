/* Connects the approved static design to the Admin panel.
   Rule: if Admin has saved data for a part, it replaces the demo; if not, the design stays exactly as supplied. */

export const normUrl = (v?: string) => {
  const x = String(v || "").trim();
  return !x ? "" : /^(https?:|mailto:|tel:|#)/i.test(x) ? x : "https://" + x;
};

const PALETTE = [["#1d3a8a", "#4d77e0"], ["#7a1d1d", "#e5533d"], ["#0b6b3a", "#35c36d"], ["#6a1fa0", "#c05bff"], ["#0b4d9c", "#2a9df4"], ["#8a4b00", "#f0a020"]];

export function applyOverlay(doc: Document, d: any, s: Record<string, any>, post: (type: string, extra?: any) => void) {
  const $ = (q: string) => doc.querySelector(q) as HTMLElement | null;
  const $$ = (q: string) => Array.from(doc.querySelectorAll(q)) as HTMLElement[];
  const gone = (q: string) => $$(q).forEach(e => { e.style.display = "none"; });
  const text = (q: string, v: any) => { const e = $(q); if (e && v !== undefined && v !== null && String(v).trim() !== "") e.textContent = String(v); };
  const keepIcon = (e: HTMLElement | null, v: any) => {
    if (!e || !v || !String(v).trim()) return;
    Array.from(e.childNodes).forEach(n => { if (n.nodeType === 3) n.remove(); });
    e.append(doc.createTextNode(" " + String(v)));
  };
  const shown = (key: string) => { const r = (d.storeSections || []).find((x: any) => x.key === key); return !r || r.is_visible !== false; };

  /* ---- announcement bar ---- */
  const an = s.announcement || {};
  if (an.is_visible && String(an.text || "").trim()) {
    const bar = doc.createElement(an.link ? "a" : "div") as HTMLElement;
    if (an.link) { (bar as HTMLAnchorElement).href = normUrl(an.link); (bar as HTMLAnchorElement).target = "_blank"; (bar as HTMLAnchorElement).rel = "noopener"; }
    bar.textContent = String(an.text);
    bar.style.cssText = "display:block;background:#ffca28;color:#08235d;text-align:center;font:600 13px/1.4 Poppins,sans-serif;padding:7px 12px;text-decoration:none";
    doc.body.insertBefore(bar, doc.body.firstChild);
  }

  /* ---- brand + free text edited in Admin > Frontend Text ---- */
  const logo = $(".head .logo span b"); if (logo && s.brand?.title) logo.textContent = s.brand.title;
  text(".head .logo span small", s.brand?.tagline);
  const f = s.frontend_text || {};
  const bar = $$(".topbar .wrap > span");
  keepIcon(bar[0] || null, f.topbar_1); keepIcon(bar[1] || null, f.topbar_2); keepIcon(bar[2] || null, f.topbar_3);
  text("#h1 .ln:nth-child(1) span", f.hero_line1); text("#h1 .ln:nth-child(2) span", f.hero_line2);
  text(".banner-in .bn", f.hero_bn);
  const heroBtn = $(".banner-in .btn.gold"); if (heroBtn && f.hero_button) { Array.from(heroBtn.childNodes).forEach(n => { if (n.nodeType === 3) n.remove(); }); heroBtn.insertBefore(doc.createTextNode(String(f.hero_button) + " "), heroBtn.firstChild); }
  const stats = $$(".stats > div");
  (f.stats || []).forEach((st: any, i: number) => {
    const box = stats[i]; if (!box || !String(st?.value || "").trim()) return;
    const b = box.querySelector("b") as HTMLElement | null; const small = box.querySelector("small");
    const m = /^([\d.]+)(.*)$/.exec(String(st.value).trim());
    if (b) { if (m) { b.dataset.n = m[1]; b.dataset.s = m[2]; if (m[1].includes(".")) b.dataset.d = String(m[1].split(".")[1].length); else delete b.dataset.d; } b.textContent = String(st.value).trim(); }
    if (small && st.label) small.textContent = String(st.label);
  });
  text(".ft-newsin h3", f.newsletter_title); text(".ft-newsin p", f.newsletter_text);
  text(".ft-brand > p", f.footer_about); text(".ft-help p", f.help_text);
  text(".ft-copy span:first-child", f.copyright || s.footer?.copyright || s.footer?.text);

  /* ---- contact line in footer help box ---- */
  const c = s.contact || {};
  const bits = [c.phone ? "Call: " + c.phone : "", c.email && !/example\.com$/i.test(c.email) ? "Email: " + c.email : ""].filter(Boolean);
  const help = $(".ft-help");
  if (help && bits.length) { const p = doc.createElement("p"); p.textContent = bits.join("  |  "); p.style.cssText = "margin-top:8px;font-size:13px;opacity:.9"; help.insertBefore(p, help.querySelector("a")); }

  /* ---- footer pages (Admin > Footer & Pages). Design links stay; Admin pages with content/link are wired or added. ---- */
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

  /* ---- Popular Exams = Admin categories ---- */
  const cats = d.categories || [];
  const makeExam = (cat: any, i: number) => {
    const b = doc.createElement("button"); b.type = "button"; b.className = "exam"; b.dataset.f = cat.name; b.dataset.slug = cat.slug || cat.id;
    const p = PALETTE[i % PALETTE.length]; b.style.setProperty("--a", p[0]); b.style.setProperty("--b", p[1]);
    const ic = doc.createElement("i"); ic.textContent = String(cat.name || "EX").split(/\s+/).map((x: string) => x[0]).join("").slice(0, 4).toUpperCase();
    const sp = doc.createElement("span"), st = doc.createElement("b"), sm = doc.createElement("small");
    st.textContent = cat.name; sm.textContent = cat.description && String(cat.description).length <= 34 ? cat.description : "Browse related PDFs"; sp.append(st, sm); b.append(ic, sp); return b;
  };
  const grid = $("#exams > .exams"), more = $("#exmore .exams");
  if (cats.length) { if (grid) grid.replaceChildren(...cats.slice(0, 5).map(makeExam)); if (more) more.replaceChildren(...cats.slice(5).map((x: any, i: number) => makeExam(x, i + 5))); }

  /* ---- Special offer + countdown (Admin > Homepage UI) ---- */
  const o = s.homepage_ui?.offer;
  if (o) {
    const ended = o.end_at && new Date(o.end_at).getTime() <= Date.now();
    if (o.visible === false || !shown("offers") || ended) gone("#offers");
    else {
      const tag = $("#offers .tag"); if (tag && o.badge) tag.textContent = String(o.badge);
      const h2 = $("#offers .pane h2");
      if (h2 && o.title) { const m = /^(.*?)(\d+\s*%\s*OFF.*)$/i.exec(String(o.title)); h2.textContent = ""; if (m) { h2.append(doc.createTextNode(m[1])); const em = doc.createElement("em"); em.className = "shim"; em.textContent = m[2]; h2.append(em); } else h2.textContent = String(o.title); }
      text("#offers .pane p", o.subtitle);
      const grab = $("#grab"); if (grab && o.button) { Array.from(grab.childNodes).forEach(n => { if (n.nodeType === 3) n.remove(); }); grab.insertBefore(doc.createTextNode(String(o.button) + " "), grab.firstChild); }
    }
  } else if (!shown("offers")) gone("#offers");

  /* ---- hide sections Admin switched off (Section Store) ---- */
  if (!shown("featured")) gone("#featured");
  if (!shown("latest")) gone("#latest");
  if (!shown("combo")) gone("#mock .combo");
  if (!shown("mock_tests")) gone("#mock .mock");
  [["question_bank", 0], ["previous_papers", 1], ["syllabus", 2]].forEach(([k, i]: any) => { if (!shown(k)) { const t = $$("#tools .tile")[i]; if (t) t.style.display = "none"; } });

  /* ---- Mock test / study tiles when Admin has published content ---- */
  const rows = d.contentItems || [];
  const find = (k: string) => rows.filter((x: any) => String(x.type_key || "").toLowerCase().replace(/[- ]/g, "_").includes(k));
  [["question_bank", "question_bank", 0], ["previous_papers", "previous", 1], ["syllabus", "syllabus", 2]].forEach(([key, match, i]: any) => {
    const list = find(match); const tile = $$("#tools .tile")[i]; if (!tile || !list.length) return;
    const cfg = (d.storeSections || []).find((x: any) => x.key === key);
    const h = tile.querySelector("h3"), p = tile.querySelector("p"), b = tile.querySelector("button");
    if (h) h.textContent = cfg?.title || list[0].title; if (p) p.textContent = list[0].summary || list[0].title;
    if (b) { b.textContent = cfg?.view_all_label || "View All"; b.setAttribute("data-content", key); }
  });
  const mock = find("mock"), mp = $("#mock .mock");
  if (mp && mock.length) { const ul = mp.querySelector("ul"); if (ul) { ul.replaceChildren(); mock.slice(0, 5).forEach((x: any) => { const li = doc.createElement("li"); li.textContent = x.title; ul.append(li); }); } mp.querySelector("[data-quiz]")?.setAttribute("data-content", "mock_tests"); }
  const combo = (d.comboProduct || null), cp = $("#mock .combo");
  if (cp && combo) { text("#mock .combo h2", combo.title); text("#mock .combo p", combo.description); text("#mock .combo .cprice", "\u20B9" + combo.selling_price); cp.querySelector("[data-add]")?.setAttribute("data-add", combo.id); }

  /* ---- Blog tab, reviews ---- */
  if ((d.blogs || []).length) {
    const ul = $("#tab-bl"); if (ul) { ul.replaceChildren(); d.blogs.forEach((x: any) => { const li = doc.createElement("li"); li.dataset.t = x.t; li.dataset.d = x.d; li.dataset.tag = x.tag || "BLOG"; li.dataset.x = x.x || ""; li.dataset.url = x.url || ""; const sp = doc.createElement("span"), mk = doc.createElement("i"), tm = doc.createElement("time"); mk.className = "new b"; mk.textContent = "BLOG"; sp.append(mk, doc.createTextNode(x.t || "")); tm.textContent = x.d || ""; li.append(sp, tm); ul.append(li); }); }
  }
  const slider = $("#slider");
  if (slider && (d.reviews || []).length) {
    slider.replaceChildren();
    d.reviews.forEach((r: any) => {
      const card = doc.createElement("div"); card.className = "review";
      const av = doc.createElement("div"); av.className = "avatar"; av.textContent = String(r.author || "S").trim().charAt(0).toUpperCase();
      const st = doc.createElement("div"); st.className = "rate"; st.style.justifyContent = "center"; st.textContent = "\u2605".repeat(Math.max(0, Math.min(5, r.rating)));
      const q = doc.createElement("q"); q.textContent = r.comment; const b = doc.createElement("b"); b.textContent = r.author;
      card.append(av, st, q, b); slider.append(card);
    });
  }

  /* ---- Hero slider (Admin > Hero Slideshow). Rows without an image keep the built-in design hero. ---- */
  const slides = d.heroSlides || [];
  const banner = $("#banner");
  if (banner && slides.length) {
    let idx = 0; const hs = s.hero_slider || {};
    const show = (n: number) => {
      idx = (n + slides.length) % slides.length; const sl = slides[idx];
      const mob = doc.defaultView?.matchMedia("(max-width:640px)").matches;
      const img = (mob && sl.image_mobile_url) || sl.image_desktop_url || sl.image_mobile_url;
      banner.style.backgroundImage = "linear-gradient(90deg,rgba(4,20,68,.35),rgba(4,20,68,.05)),url(" + JSON.stringify(img) + ")";
      banner.style.backgroundSize = "cover"; banner.style.backgroundPosition = "center";
      let layer = $("#epp-admin-hero-copy");
      if (!layer) { layer = doc.createElement("div"); layer.id = "epp-admin-hero-copy"; layer.style.cssText = "position:absolute;z-index:8;left:5%;bottom:12%;max-width:58%;color:#fff;text-shadow:0 2px 10px #00143d"; banner.append(layer); }
      layer.replaceChildren();
      if (sl.title) { const h = doc.createElement("h2"); h.textContent = sl.title; h.style.cssText = "font-size:clamp(20px,4vw,42px);font-weight:900;line-height:1.05"; layer.append(h); }
      if (sl.subtitle) { const p = doc.createElement("p"); p.textContent = sl.subtitle; p.style.cssText = "margin-top:8px;font-size:clamp(12px,1.6vw,18px)"; layer.append(p); }
      if (sl.button_text && sl.button_url) { const a = doc.createElement("a"); a.textContent = sl.button_text; a.href = sl.button_url; if (sl.open_in_new_tab) { a.target = "_blank"; a.rel = "noopener"; } a.style.cssText = "display:inline-block;margin-top:12px;padding:9px 16px;border-radius:24px;background:#ffca28;color:#08235d;font-weight:800;text-decoration:none"; layer.append(a); }
    };
    banner.querySelectorAll(".banner-in,.hero-book,canvas,svg.sky").forEach(e => ((e as HTMLElement).style.display = "none"));
    show(0);
    if (slides.length > 1) {
      if (hs.show_arrows !== false || hs.show_dots !== false) {
        const ctl = doc.createElement("div"); ctl.style.cssText = "position:absolute;z-index:10;right:16px;bottom:12px;display:flex;gap:7px;align-items:center";
        const mk = (t: string, fn: () => void) => { const b = doc.createElement("button"); b.type = "button"; b.textContent = t; b.style.cssText = "border:0;border-radius:50%;width:30px;height:30px;background:#073b9b;color:#fff;font-size:18px;cursor:pointer"; b.addEventListener("click", fn); return b; };
        if (hs.show_arrows !== false) ctl.append(mk("<", () => show(idx - 1)), mk(">", () => show(idx + 1)));
        banner.append(ctl);
      }
      if (hs.autoplay !== false) {
        let paused = false; if (hs.pause_on_hover !== false) { banner.addEventListener("mouseenter", () => { paused = true; }); banner.addEventListener("mouseleave", () => { paused = false; }); }
        doc.defaultView?.setInterval(() => { if (!paused) show(idx + 1); }, Math.max(2, Number(hs.seconds || slides[0].seconds || 5)) * 1000);
      }
    }
  }
}

/* Replaces the design's cover renderer so an uploaded cover image fills the same 3:4 book frame. */
export const COVER_FN = "const cover = d => d.cover ? '<div class=\"cover\" style=\"--c1:' + d.c1 + ';--c2:' + d.c2 + '\"><img src=\"' + String(d.cover).replace(/\"/g, '%22') + '\" alt=\"\" loading=\"lazy\" decoding=\"async\" style=\"position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit\"></div>' : '<div class=\"cover\" style=\"--c1:' + d.c1 + ';--c2:' + d.c2 + '\"><i>' + d.tag + '</i><strong>' + d.sub + '</strong><em>ExamPDF Pro</em></div>';";
