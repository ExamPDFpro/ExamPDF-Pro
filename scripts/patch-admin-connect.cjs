const fs = require("fs");
const f = "src/FinalFrontend.tsx";
let s = fs.readFileSync(f, "utf8");
const nl = s.includes("\r\n") ? "\r\n" : "\n";
s = s.replace(/\r\n/g, "\n");
const must = (cond, msg) => { if (!cond) throw new Error("ANCHOR: " + msg); };

/* 1. imports */
must(s.includes('import { captureRef } from "./lib/affiliate";'), "import");
s = s.replace('import { captureRef } from "./lib/affiliate";', 'import { captureRef } from "./lib/affiliate";\nimport { applyOverlay, normUrl } from "./finalOverlay";');

/* 2. replace old disabled population block */
const a = s.indexOf("    return; // exact approved design");
const b = s.indexOf("  },[initialData,products,settings.brand,cart.length]);");
must(a > 0 && b > a, "population block");
s = s.slice(0, a) + "    applyOverlay(doc,initialData,settings,send);\n  },[initialData,settings,products,cart.length,saved]);" + s.slice(b + "  },[initialData,products,settings.brand,cart.length]);".length);

/* 3. extra data for the overlay */
const k = "    brand:settings.brand||{},contact:settings.contact||{},social:settings.social||{},";
must(s.includes(k), "initialData brand");
s = s.replace(k, k + `
    offerEndAt:offer.end_at||null,
    comboProduct:products.find(p=>p.product_type==="combo"&&!p.is_demo)||null,
    latestIds:latestBooks.map((x:any)=>x.id),
    cfg:{updates:updates.slice(0,8).map(x=>({t:x.title,d:x.published_at?new Date(x.published_at).toLocaleDateString("en-IN"):"",url:x.external_url||"",c:""})),
      whatsappNumber:String((settings.social?.whatsapp||"").replace(/\\D/g,"")||(settings.contact?.phone||"").replace(/\\D/g,"")),
      social:Object.fromEntries(["youtube","telegram","whatsapp","facebook","linkedin"].map(x=>[x,normUrl(settings.social?.[x])]))},`);

/* 4. html preparation: merge Admin products, countdown, ring, config */
const g = 'html = html.replace("const get = id => BOOKS.find(b => b.id === id);", "const get = id => BOOKS.find(b => b.id === id) || BOOKS[0];");';
must(s.includes(g), "get anchor");
s = s.replace(g, g + `
    html = html.replace(/const BOOKS\\s*=\\s*(\\[[\\s\\S]*?\\n\\]);/, (_m, demo) => "const BOOKS = (d => { const r = [...(((window.parent||{}).__EPP_INITIAL_DATA||{}).books||[])].sort((a,b)=>(b.featured?1:0)-(a.featured?1:0)); return [...r, ...d.slice(Math.min(r.length,d.length))]; })(" + demo + ");");
    html = html.replace("['ntpc', 'cgl', 'life', 'prelim', 'icds', 'tet'].map(get)", "(()=>{const has=id=>BOOKS.some(b=>b.id===id);const L=(((window.parent||{}).__EPP_INITIAL_DATA||{}).latestIds||[]).filter(has);for(const id of ['ntpc','cgl','life','prelim','icds','tet'])if(L.length<6&&has(id)&&!L.includes(id))L.push(id);return L})().map(get)");
    html = html.replace("const end = Date.now() + ((2 * 24 + 12) * 3600 + 45 * 60 + 30) * 1000", "const end = (((window.parent||{}).__EPP_INITIAL_DATA||{}).offerEndAt ? new Date(((window.parent||{}).__EPP_INITIAL_DATA||{}).offerEndAt).getTime() : Date.now() + ((2 * 24 + 12) * 3600 + 45 * 60 + 30) * 1000)");
    { const at = html.indexOf("window.EP_CONFIG"); const close = at > -1 ? html.indexOf("</script>", at) : -1;
      if (close > -1) html = html.slice(0, close + 9) + "<script>(function(){var P=((window.parent||{}).__EPP_INITIAL_DATA||{}).cfg||{},c=window.EP_CONFIG;if(!c)return;if(P.updates&&P.updates.length)c.updates=P.updates;if(P.whatsappNumber)c.whatsappNumber=P.whatsappNumber;if(P.social)for(var k in P.social)if(P.social[k])c.social[k]=P.social[k];})();</script>" + html.slice(close + 9); }`);

/* 5. footer page modal */
must(s.includes('const [toast, setToast] = useState("");'), "toast state");
s = s.replace('const [toast, setToast] = useState("");', 'const [toast, setToast] = useState("");\n  const [pageId, setPageId] = useState("");');
const m = '      else if(type==="affiliate")';
must(s.includes(m), "message handler");
s = s.replace(m, '      else if(type==="page")setPageId(String(event.data.id||""));\n' + m);
const t = "    {toast&&<div";
must(s.includes(t), "toast jsx");
s = s.replace(t, `    {pageId&&(()=>{const pg=(settings.pages?.items||[]).find((x:any)=>x.id===pageId);return pg?<div className="fixed inset-0 z-[110] grid place-items-center bg-black/60 p-4" onClick={()=>setPageId("")}><div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 text-[#0a1f6e]" onClick={e=>e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">{pg.label}</h2><button className="text-2xl leading-none" onClick={()=>setPageId("")} aria-label="Close">&times;</button></div><div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{pg.content}</div></div></div>:null;})()}
` + t);

fs.writeFileSync(f, s.replace(/\n/g, nl));
console.log("PATCHED FinalFrontend.tsx");
