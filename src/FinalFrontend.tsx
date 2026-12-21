import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase, PRODUCT_COLS, pub, fnErr, type Product } from "./lib/supabase";
import Preview from "./Preview";
import Checkout from "./Checkout";
import CartPage from "./CartPage";
import FinalAuth from "./FinalAuth";
import { Account } from "./Account";
import PasswordRecovery from "./PasswordRecovery";
import PhonePasswordRecovery from "./PhonePasswordRecovery";
import { captureRef } from "./lib/affiliate";
import { applyOverlay, normUrl, COVER_FN } from "./finalOverlay";

type Category = { id: string; name: string; slug?: string; description?: string; image_url?: string; sort_order?: number };
type Modal = "auth" | "account" | "cart" | "checkout" | "preview" | null;
declare global { interface Window { __EPP_INITIAL_DATA?: any } }

const colors = [["#0a2f8f","#2f7bff"],["#0b3d73","#2a9df4"],["#0b6b3a","#35c36d"],["#4b1aa8","#9b5cff"],["#1a2a8c","#5a5cff"],["#0a5a4a","#17b8a0"],["#1b7a2a","#7ad24a"],["#6a1fa0","#c05bff"]];

export default function FinalFrontend() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [raw, setRaw] = useState("");
  const [srcDoc, setSrcDoc] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [contentItems, setContentItems] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [heroSlides,setHeroSlides]=useState<any[]>([]);
  const [storeSections,setStoreSections]=useState<any[]>([]);
  const [placements,setPlacements]=useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [owned, setOwned] = useState<string[]>([]);
  const [cart, setCart] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("epp_final_cart") || "[]"); } catch { return []; } });
  const [saved, setSaved] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("epp_final_saved") || "[]"); } catch { return []; } });
  const [modal, setModal] = useState<Modal>(null);
  const [authMode,setAuthMode]=useState<"login"|"signup">("login");
  const [selected, setSelected] = useState<Product | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [toast, setToast] = useState("");
  const [pageId, setPageId] = useState("");
  const [loaded, setLoaded] = useState(false);

  const say = useCallback((message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2800); }, []);

  useEffect(() => { captureRef(); }, []);

  useEffect(() => {
    let alive = true;
    fetch("/final-frontend.html").then(r => { if (!r.ok) throw new Error("Final frontend file could not be loaded."); return r.text(); })
      .then(v => { if (alive) setRaw(v); }).catch(e => say(e.message));
    const load = async () => {
      const [p,c,w,ci,rv,hs,ss,pp] = await Promise.all([
        supabase.from("pdf_products").select(PRODUCT_COLS).eq("is_published",true).eq("is_active",true).eq("is_demo",false).order("created_at",{ascending:false}),
        supabase.from("exam_categories").select("id,name,slug,description,image_url,sort_order,is_hidden").eq("is_hidden",false).order("sort_order"),
        supabase.from("website_settings").select("key,value"),
        supabase.from("content_items").select("id,type_key,title,slug,summary,body,file_url,external_url,cover_url,exam_name,tags,published_at,sort_order,is_featured,is_demo,status").eq("status","published").eq("is_demo",false).order("published_at",{ascending:false}),
        supabase.from("reviews").select("product_id,rating,author_name,comment,created_at").eq("status","published").limit(300),
        supabase.from("hero_slides").select("id,slide_type,title,subtitle,image_desktop_url,image_mobile_url,button_text,button_url,open_in_new_tab,position,is_active,seconds,starts_at,ends_at").eq("is_active",true).order("position"),
        supabase.from("store_sections").select("key,title,subtitle,mode,source,home_limit,is_visible,home_order,view_all_label").order("home_order"),
        supabase.from("product_placements").select("product_id,section_key,position").in("section_key",["featured","latest","offers","combo"]).order("position")
      ]);
      if (!alive) return;
      if (p.error) say("PDF catalogue could not load: " + p.error.message);
      if (c.error) say("Exam categories could not load: " + c.error.message);
      setProducts((p.data || []) as Product[]);
      setCategories((c.data || []) as Category[]);
      setSettings(Object.fromEntries((w.data || []).map((x:any) => [x.key,x.value])));
      setContentItems(ci.data || []);
      setReviews(rv.data || []);
      setHeroSlides(hs.data || []);
      setStoreSections(ss.data || []);
      setPlacements(pp.data || []);
      setLoaded(true);
    };
    void load();
    supabase.auth.getSession().then(({data}) => { if (alive) setUser(data.session?.user ?? null); });
    const {data: auth} = supabase.auth.onAuthStateChange((_event,session) => setUser(session?.user ?? null));
    return () => { alive = false; auth.subscription.unsubscribe(); };
  }, [say]);

  useEffect(() => { localStorage.setItem("epp_final_cart",JSON.stringify(cart)); },[cart]);
  useEffect(() => { localStorage.setItem("epp_final_saved",JSON.stringify(saved)); },[saved]);
  useEffect(()=>{const badge=frame.current?.contentDocument?.querySelector("#cc");if(badge)badge.textContent=String(cart.length);},[cart.length]);
  useEffect(()=>{const win=frame.current?.contentWindow as any;const doc=frame.current?.contentDocument;if(win){win.EP_saved=new Set(saved);try{win.localStorage.setItem("ep_saved",JSON.stringify(saved));}catch{}}doc?.querySelectorAll("[data-save]").forEach((b:any)=>b.setAttribute("aria-pressed",String(saved.includes(b.getAttribute("data-save")||""))));},[saved]);
  useEffect(() => {
    if (!user) { setOwned([]); return; }
    supabase.from("purchases").select("product_id").eq("user_id",user.id).then(({data}) => setOwned((data || []).map((x:any)=>x.product_id)));
  },[user?.id,modal]);

  const categoryById = useMemo(() => new Map(categories.map(c => [c.id,c])),[categories]);
  const reviewStats = useMemo(() => {
    const map = new Map<string,{sum:number;count:number}>();
    reviews.forEach((r:any) => { const v=map.get(r.product_id)||{sum:0,count:0}; v.sum+=Number(r.rating)||0; v.count++; map.set(r.product_id,v); });
    return map;
  },[reviews]);

  const featuredOrder=useMemo(()=>new Map(placements.filter(x=>x.section_key==="featured").map(x=>[x.product_id,x.position])),[placements]);
  const latestOrder=useMemo(()=>new Map(placements.filter(x=>x.section_key==="latest").map(x=>[x.product_id,x.position])),[placements]);
  const books = useMemo(() => products.map((p,i) => {
    const cat = categoryById.get(p.category_id || "");
    const rating = reviewStats.get(p.id);
    const pair = colors[i % colors.length];
    return {
      id:p.id, featured:!!p.is_featured||featuredOrder.has(p.id), tag:cat?.name || p.exam_name || "PDF",
      sub:[p.language,p.edition].filter(Boolean).join(" Ã‚Â· ") || p.format || "PDF eBook",
      t:String(p.title||"PDF").replace(/[_-]+/g," ").replace(/\s+/g," ").trim(), s:p.language ? "(" + p.language + ")" : "",
      c1:pair[0],c2:pair[1],
      r:rating?.count ? Number((rating.sum/rating.count).toFixed(1)) : "New",
      n:rating?.count ? String(rating.count) : "0",
      p:Number(p.selling_price),o:Number(p.original_price),cover:p.cover_url || "",slug:p.slug || ""
    };
  }),[products,categoryById,reviewStats,featuredOrder]);

  const publicContent = useMemo(() => contentItems.filter(x => !x.is_demo),[contentItems]);
  const updates = publicContent.filter(x => /update|notification|notice|result/i.test(String(x.type_key || "")));
  const blogs = publicContent.filter(x => /blog|article|news/i.test(String(x.type_key || "")));
  const featuredBooks=useMemo(()=>books.filter(b=>b.featured).sort((a,b)=>(featuredOrder.get(a.id)??9999)-(featuredOrder.get(b.id)??9999)),[books,featuredOrder]);
  const latestProducts=useMemo(()=>[...products].sort((a,b)=>(latestOrder.get(a.id)??9999)-(latestOrder.get(b.id)??9999)),[products,latestOrder]);
  const latestBooks=useMemo(()=>latestProducts.map(p=>books.find(b=>b.id===p.id)).filter(Boolean).slice(0,6),[latestProducts,books]);
  const activeHeroSlides=useMemo(()=>heroSlides.filter(x=>(!x.starts_at||new Date(x.starts_at).getTime()<=Date.now())&&(!x.ends_at||new Date(x.ends_at).getTime()>Date.now())&&(x.image_desktop_url||x.image_mobile_url)),[heroSlides]);
  const offer = settings.homepage_ui?.offer || {};
  const initialData = useMemo(() => ({
    books,featuredBooks,latestBooks,heroSlides:activeHeroSlides,storeSections,
    categories:categories.map(c=>({id:c.id,name:c.name,slug:c.slug||c.id,description:c.description||"",image_url:c.image_url||""})),
    reviews:reviews.map(x=>({author:x.author_name||"Student",comment:x.comment||"",rating:Number(x.rating)||0})),
    updates:updates.map(x=>({t:x.title,d:x.published_at?new Date(x.published_at).toLocaleDateString("en-IN"):"",url:x.external_url||"",c:"",x:x.summary||"",tag:x.exam_name||"Exam"})),
    blogs:blogs.map(x=>({t:x.title,d:x.published_at?new Date(x.published_at).toLocaleDateString("en-IN"):"",url:x.external_url||"",c:"b",x:x.summary||"",tag:x.exam_name||"Blog"})),
    offerEndAt:offer.end_at||null,offerVisible:!!offer.visible&&!!offer.end_at&&new Date(offer.end_at).getTime()>Date.now(),offerTitle:offer.title||"Special Offers",offerDiscount:Number(offer.discount_pct||0),
    brand:settings.brand||{},contact:settings.contact||{},social:settings.social||{},
    comboProduct:products.find(p=>p.product_type==="combo"&&!p.is_demo)||null,
    latestIds:latestBooks.map((x:any)=>x.id),
    dailyQs:((settings.frontend_text?.daily_questions)||[]).map((q:any)=>({q:String(q?.q||"").trim(),o:(q?.o||[]).map((v:any)=>String(v||"").trim()).filter(Boolean),a:Number(q?.a)||0,e:String(q?.e||"").trim()})).filter((q:any)=>q.q&&q.o.length>=2&&q.a>=0&&q.a<q.o.length),
    cfg:{updates:updates.slice(0,8).map(x=>({t:x.title,d:x.published_at?new Date(x.published_at).toLocaleDateString("en-IN"):"",url:x.external_url||"",c:""})),
      whatsappNumber:String((settings.social?.whatsapp||"").replace(/\D/g,"")||(settings.contact?.phone||"").replace(/\D/g,"")),
      social:Object.fromEntries(["youtube","telegram","whatsapp","facebook","linkedin"].map(x=>[x,normUrl(settings.social?.[x])]))},
    contentItems:publicContent.map(x=>({id:x.id,type_key:x.type_key,title:x.title,slug:x.slug||"",summary:x.summary||"",file_url:x.file_url||"",external_url:x.external_url||"",exam_name:x.exam_name||"",published_at:x.published_at||""})),
    contentTypes:[...new Set(publicContent.map(x=>x.type_key))]
  }),[books,featuredBooks,latestBooks,activeHeroSlides,storeSections,categories,updates,blogs,offer,settings,publicContent,reviews]);

  useEffect(() => {
    if (!raw || !loaded) return;
    window.__EPP_INITIAL_DATA = initialData;
    let html = raw;
    html = html.replace("const get = id => BOOKS.find(b => b.id === id);", "const get = id => BOOKS.find(b => b.id === id) || BOOKS[0];");
    html = html.replace(/const cover = d => `[^`]*`;/, () => COVER_FN);
    html = html.replace(/const QS = (\[[\s\S]*?\n\]);/, (_m, demo) => "const QS = (((window.parent||{}).__EPP_INITIAL_DATA||{}).dailyQs||[]).length ? ((window.parent||{}).__EPP_INITIAL_DATA).dailyQs : " + demo + ";");
    html = html.replace(/const BOOKS\s*=\s*(\[[\s\S]*?\n\]);/, (_m, demo) => "const BOOKS = (d => { const r = [...(((window.parent||{}).__EPP_INITIAL_DATA||{}).books||[])].sort((a,b)=>(b.featured?1:0)-(a.featured?1:0)); return [...r, ...d.slice(Math.min(r.length,d.length))]; })(" + demo + ");");
    html = html.replace("['ntpc', 'cgl', 'life', 'prelim', 'icds', 'tet'].map(get)", "(()=>{const has=id=>BOOKS.some(b=>b.id===id);const L=(((window.parent||{}).__EPP_INITIAL_DATA||{}).latestIds||[]).filter(has);for(const id of ['ntpc','cgl','life','prelim','icds','tet'])if(L.length<6&&has(id)&&!L.includes(id))L.push(id);return L})().map(get)");
    html = html.replace("const end = Date.now() + ((2 * 24 + 12) * 3600 + 45 * 60 + 30) * 1000", "const end = (((window.parent||{}).__EPP_INITIAL_DATA||{}).offerEndAt ? new Date(((window.parent||{}).__EPP_INITIAL_DATA||{}).offerEndAt).getTime() : Date.now() + ((2 * 24 + 12) * 3600 + 45 * 60 + 30) * 1000)");
    { const at = html.indexOf("window.EP_CONFIG"); const close = at > -1 ? html.indexOf("</script>", at) : -1;
      if (close > -1) html = html.slice(0, close + 9) + "<script>(function(){var P=((window.parent||{}).__EPP_INITIAL_DATA||{}).cfg||{},c=window.EP_CONFIG;if(!c)return;if(P.updates&&P.updates.length)c.updates=P.updates;if(P.whatsappNumber)c.whatsappNumber=P.whatsappNumber;if(P.social)for(var k in P.social)if(P.social[k])c.social[k]=P.social[k];})();</script>" + html.slice(close + 9); }
    setSrcDoc(html);
  },[raw,loaded,initialData]);

  const add = useCallback((id:string) => {
    captureRef(id);
    const actualId = id==="combo" ? products.find(p=>p.product_type==="combo"&&!p.is_demo)?.id : id;
    if (!actualId) { say("This offer is not configured as a published product yet."); return; }
    const p=products.find(x=>x.id===actualId);
    if (!p) { say("Coming soon."); return; }
    if (owned.includes(actualId)) { say("You already own this PDF."); return; }
    setCart(c=>c.includes(actualId)?c:[...c,actualId]); setModal("cart");
  },[products,owned,say]);

  const openPreview = useCallback((id:string) => {
    captureRef(id);
    const p=products.find(x=>x.id===id);
    if(!p){say("Coming soon.");return;}
    setSelected(p);setModal("preview");
  },[products,say]);

  const subscribe = useCallback(async(email:string) => {
    const v=email.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)){say("Please enter a valid email address.");return;}
    const {error}=await supabase.from("newsletter_subscribers").insert({email:v,status:"active",source:"final-frontend"});
    if(error?.code==="23505")say("This email is already subscribed.");
    else if(error)say("Subscription failed: "+error.message);
    else say("Subscribed successfully.");
  },[say]);

  const onFrameLoad = useCallback(() => {
    const doc=frame.current?.contentDocument;
    if(!doc)return;
    const send=(type:string,extra:any={})=>window.postMessage({source:"epp-final-frame",type,...extra},"*");
    doc.addEventListener("click",(event:any)=>{
      const t=event.target as Element|null;if(!t)return;
      const saveBtn=t.closest("[data-save]");
      if(saveBtn){event.preventDefault();event.stopImmediatePropagation();const pid=String(saveBtn.getAttribute("data-save")||"");if(pid){const win=doc.defaultView as any;const set: Set<string>=win?.EP_saved instanceof Set?win.EP_saved:new Set<string>();const active=!set.has(pid);if(active)set.add(pid);else set.delete(pid);if(win){win.EP_saved=set;try{win.localStorage.setItem("ep_saved",JSON.stringify([...set]));}catch{}}saveBtn.setAttribute("aria-pressed",String(active));send("save",{id:pid,saved:active});}return;}
      const addBtn=t.closest("[data-add]");
      if(addBtn){event.preventDefault();event.stopImmediatePropagation();send("add",{id:addBtn.getAttribute("data-add")});return;}
      const prevBtn=t.closest("[data-prev]");
      if(prevBtn){event.preventDefault();event.stopImmediatePropagation();send("preview",{id:prevBtn.getAttribute("data-prev")});return;}
      if(t.closest("#cartbtn")){event.preventDefault();event.stopImmediatePropagation();send("cart");return;}
      if(t.closest('a[href="#affiliate"], [data-affiliate]')){event.preventDefault();event.stopImmediatePropagation();send("affiliate");return;}
      if(t.closest(".acts .btn.plain:not(#cartbtn)")){event.preventDefault();event.stopImmediatePropagation();send("account");return;}
      if(t.closest(".acts .btn.orange")){event.preventDefault();event.stopImmediatePropagation();send("register");return;}
      if(t.closest("#checkout")){event.preventDefault();event.stopImmediatePropagation();send("checkout");return;}
      const pickBtn=t.closest("[data-pick]");
      if(pickBtn){event.preventDefault();event.stopImmediatePropagation();send("preview",{id:pickBtn.getAttribute("data-pick")});return;}
      const productCard=t.closest(".pcard");
      if(productCard&&!t.closest("button")){const productId=String(productCard.id||"").replace(/^p-/,"");if(productId){event.preventDefault();event.stopImmediatePropagation();send("preview",{id:productId});return;}}
      const contentBtn=t.closest("[data-content]");
      if(contentBtn){event.preventDefault();event.stopImmediatePropagation();send("content",{key:contentBtn.getAttribute("data-content")});return;}
      const sectionBtn=t.closest("[data-section]");
      if(sectionBtn){event.preventDefault();event.stopImmediatePropagation();send("section",{key:sectionBtn.getAttribute("data-section")});return;}
      const exam=t.closest(".exam");
      if(exam){event.preventDefault();event.stopImmediatePropagation();send("category",{slug:exam.getAttribute("data-slug")||exam.getAttribute("data-f")||""});return;}
      if(t.closest("[data-quiz]")){event.preventDefault();event.stopImmediatePropagation();send("content",{key:"mock_tests"});return;}
    },true);
    doc.addEventListener("submit",(event:any)=>{
      const f=event.target as HTMLFormElement;
      if(f?.classList?.contains("sub-form")){event.preventDefault();event.stopImmediatePropagation();send("newsletter",{email:(f.querySelector("input") as HTMLInputElement)?.value||""});}
    },true);

    const win=doc.defaultView as any;if(win){win.EP_saved=new Set(saved);try{win.localStorage.setItem("ep_saved",JSON.stringify(saved));}catch{}}
    doc.querySelectorAll("[data-save]").forEach((b:any)=>b.setAttribute("aria-pressed",String(saved.includes(b.getAttribute("data-save")||""))));
    const badge=doc.querySelector("#cc");if(badge)badge.textContent=String(cart.length);
    applyOverlay(doc,initialData,settings,send);
  },[initialData,settings,products,cart.length,saved]);

  useEffect(()=>{
    const onMessage=(event:MessageEvent)=>{
      if(event.data?.source!=="epp-final-frame")return;
      const {type,id,email}=event.data;
      if(type==="add")add(String(id||""));
      else if(type==="preview")openPreview(String(id||""));
      else if(type==="cart")setModal("cart");
      else if(type==="save"){const pid=String(id||"");if(pid){const active=!!event.data.saved;setSaved(s=>active?(s.includes(pid)?s:[...s,pid]):s.filter(x=>x!==pid));}}
      else if(type==="page")setPageId(String(event.data.id||""));
      else if(type==="affiliate"){window.location.hash="#affiliate";window.location.reload();}
      else if(type==="account"){setAuthMode("login");setModal(user?"account":"auth");}
      else if(type==="register"){setAuthMode("signup");setModal("auth");}
      else if(type==="checkout"){if(user)setModal("checkout");else{setAuthMode("login");setPendingCheckout(true);setModal("auth");}}
      else if(type==="newsletter")void subscribe(email||"");
      else if(type==="mock-test")say("Mock tests will appear here after Admin publishes the test content.");
      else if(type==="category"){const slug=String(event.data.slug||"");if(slug){window.location.hash="#/category/"+encodeURIComponent(slug);window.location.reload();}}
      else if(type==="content"){const key=String(event.data.key||"");if(key){window.location.hash="#/content/"+encodeURIComponent(key);window.location.reload();}}
      else if(type==="section"){const key=String(event.data.key||"");if(key){window.location.hash="#/section/"+encodeURIComponent(key);window.location.reload();}}
    };
    window.addEventListener("message",onMessage);
    return()=>window.removeEventListener("message",onMessage);
  },[add,openPreview,user,subscribe,say]);

  const cartProducts=cart.map(id=>products.find(p=>p.id===id)).filter(Boolean) as Product[];
  const savedProducts=saved.map(id=>products.find(p=>p.id===id)).filter(Boolean) as Product[];
  const catName=(p:Product)=>categoryById.get(p.category_id||"")?.name||p.exam_name||"PDF";
  const download=async(p:Product)=>{
    const {data,error}=await supabase.functions.invoke("download-pdf",{body:{product_id:p.id}});
    if(error||!data?.url){say((await fnErr(error,data))||"Download could not be started.");return;}
    window.location.href=data.url;
  };
  const checkout=()=>{if(!user){setAuthMode("login");setPendingCheckout(true);setModal("auth");}else setModal("checkout");};
  const authDone=()=>{setModal(pendingCheckout?"checkout":null);setPendingCheckout(false);};

  if(!loaded||!srcDoc)return <div className="grid min-h-screen place-items-center bg-[#eef5ff] text-[#0a1f6e]"><div className="text-center"><div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700"/><b>Loading ExamPDF ProÃ¢â‚¬Â¦</b></div></div>;
  return <div className="relative min-h-screen bg-white">
    <iframe ref={frame} title="ExamPDF Pro final frontend" srcDoc={srcDoc} onLoad={onFrameLoad} className="block h-screen min-h-[600px] w-full border-0"/>
    {pageId&&(()=>{const pg=(settings.pages?.items||[]).find((x:any)=>x.id===pageId);return pg?<div className="fixed inset-0 z-[110] grid place-items-center bg-black/60 p-4" onClick={()=>setPageId("")}><div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 text-[#0a1f6e]" onClick={e=>e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">{pg.label}</h2><button className="text-2xl leading-none" onClick={()=>setPageId("")} aria-label="Close">&times;</button></div><div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{pg.content}</div></div></div>:null;})()}
    {toast&&<div className="fixed bottom-5 left-1/2 z-[120] -translate-x-1/2 rounded-xl bg-[#092a78] px-4 py-2 text-sm font-semibold text-white shadow-xl">{toast}</div>}
    {modal==="auth"&&<FinalAuth initialMode={authMode} onClose={()=>{setModal(null);setPendingCheckout(false);}} onDone={authDone}/>}
    {modal==="account"&&user&&<Account user={user} say={say} onClose={()=>setModal(null)} onPay={()=>setModal("checkout")}/>}
    {modal==="cart"&&<CartPage items={cartProducts} saved={savedProducts} catName={catName} onRemove={id=>setCart(c=>c.filter(x=>x!==id))} onSave={id=>{setCart(c=>c.filter(x=>x!==id));setSaved(s=>s.includes(id)?s:[...s,id]);}} onRestore={id=>{setSaved(s=>s.filter(x=>x!==id));setCart(c=>c.includes(id)?c:[...c,id]);}} onRemoveSaved={id=>setSaved(s=>s.filter(x=>x!==id))} onCheckout={checkout} onClose={()=>setModal(null)}/>}
    {modal==="preview"&&selected&&<Preview p={selected} brand="ExamPDF Pro" cat={catName(selected)} url={selected.preview_enabled&&selected.preview_pdf_path?pub("pdf-previews",selected.preview_pdf_path):""} owned={owned.includes(selected.id)} onClose={()=>setModal(null)} onBuy={()=>{setCart(c=>c.includes(selected.id)?c:[...c,selected.id]);if(user)setModal("checkout");else{setAuthMode("login");setPendingCheckout(true);setModal("auth");}}} onAdd={()=>add(selected.id)} inCart={cart.includes(selected.id)} onViewCart={()=>setModal("cart")} onDownload={()=>void download(selected)}/>}
    {modal==="checkout"&&user&&<Checkout items={cartProducts} user={user} say={say} onClose={()=>setModal(null)} onDone={()=>setCart([])} onOrders={()=>setModal("account")}/>}
    <PasswordRecovery/>
    <PhonePasswordRecovery/>
  </div>;
}
