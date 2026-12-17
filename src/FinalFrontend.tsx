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
        supabase.from("reviews").select("product_id,rating,author_name,comment,created_at").eq("status","published").limit(1000),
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
      n:rating?.count ? String(rating.count) : "",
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
    contentItems:publicContent.map(x=>({id:x.id,type_key:x.type_key,title:x.title,slug:x.slug||"",summary:x.summary||"",file_url:x.file_url||"",external_url:x.external_url||"",exam_name:x.exam_name||"",published_at:x.published_at||""})),
    contentTypes:[...new Set(publicContent.map(x=>x.type_key))]
  }),[books,featuredBooks,latestBooks,activeHeroSlides,storeSections,categories,updates,blogs,offer,settings,publicContent,reviews]);

  useEffect(() => {
    if (!raw || !loaded) return;
    window.__EPP_INITIAL_DATA = initialData;
    let html = raw;
    html = html.replace(/window\.EP_CONFIG\s*=\s*\{[\s\S]*?\n\};/,
      "window.EP_CONFIG = window.parent.__EPP_INITIAL_DATA ? { updates: [...(window.parent.__EPP_INITIAL_DATA.updates || []), ...(window.parent.__EPP_INITIAL_DATA.blogs || [])], social: window.parent.__EPP_INITIAL_DATA.social || {}, whatsappNumber: String(window.parent.__EPP_INITIAL_DATA.contact?.phone || '').replace(/\\D/g,'') } : { updates: [], social: {} };");
    html = html.replace(/const BOOKS\s*=\s*(\[[\s\S]*?\n\]);/, () => "const BOOKS = (() => { const d = window.parent.__EPP_INITIAL_DATA || {}; return [...(d.featuredBooks || []), ...(d.books || []).filter(b => !b.featured)]; })();");
    html = html.replace("const get = id => BOOKS.find(b => b.id === id);", "const get = id => BOOKS.find(b => b.id === id) || BOOKS[0];");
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
    // Populate the approved static design with live Supabase data.
    const data=initialData;
    const examGrid=doc.querySelector("#exams > .exams");
    const extraGrid=doc.querySelector("#exmore .exams");
    const makeExam=(c:any)=>{
      const b=doc.createElement("button");b.type="button";b.className="exam";b.dataset.f=c.name;b.dataset.slug=c.slug||c.id;
      b.style.setProperty("--a","#123f9b");b.style.setProperty("--b","#2384f2");
      const i=doc.createElement("i");i.textContent=String(c.name||"EX").split(/\s+/).map((x:string)=>x[0]).join("").slice(0,4).toUpperCase();
      const span=doc.createElement("span"),strong=doc.createElement("b"),small=doc.createElement("small");
      strong.textContent=c.name;small.textContent=c.description||"Browse related PDFs";span.append(strong,small);b.append(i,span);return b;
    };
    if(examGrid&&data.categories.length)examGrid.replaceChildren(...data.categories.slice(0,5).map(makeExam));
    if(extraGrid&&data.categories.length)extraGrid.replaceChildren(...data.categories.slice(5).map(makeExam));

    doc.querySelectorAll("#feat .pcard").forEach((card:any)=>{
      const id=String(card.id||"").replace(/^p-/,"");
      const p=products.find(x=>x.id===id);
      if(p?.cover_url){const box=card.querySelector(".cover");if(box){box.replaceChildren();const img=doc.createElement("img");img.src=p.cover_url;img.alt=p.title;img.loading="lazy";img.style.width="100%";img.style.height="100%";img.style.objectFit="contain";box.append(img);}}
    });
    doc.querySelectorAll("#ring .cover").forEach((box:any,i:number)=>{
      const p=latestProducts[i];if(p?.cover_url){box.replaceChildren();const img=doc.createElement("img");img.src=p.cover_url;img.alt=p.title;img.loading="lazy";img.style.width="100%";img.style.height="100%";img.style.objectFit="contain";box.append(img);}
    });

    const sectionVisible=(key:string)=>{const row=data.storeSections.find((x:any)=>x.key===key);return !row||row.is_visible!==false;};
    const fillNews=(selector:string,items:any[],badge:string)=>{
      const ul=doc.querySelector(selector);if(!ul)return;
      ul.replaceChildren();
      items.forEach((item:any)=>{
        const li=doc.createElement("li");li.dataset.t=item.t;li.dataset.d=item.d;li.dataset.tag=item.tag||badge;li.dataset.x=item.x||"";li.dataset.url=item.url||"";
        const span=doc.createElement("span"),mark=doc.createElement("i"),time=doc.createElement("time");
        mark.className=badge==="BLOG"?"new b":"new";mark.textContent=badge;span.append(mark,doc.createTextNode(item.t||""));
        time.textContent=item.d||"";li.append(span,time);ul.append(li);
      });
    };
    fillNews("#tab-ex",data.updates||[],"NEW");
    fillNews("#tab-bl",data.blogs||[],"BLOG");
    const ticker=doc.querySelector("#utick");
    if(ticker){ticker.replaceChildren();const rows=[...(data.updates||[]),...(data.blogs||[])];if(rows.length){rows.slice(0,8).forEach((item:any)=>{const li=doc.createElement("li");const a=doc.createElement("a");a.textContent=item.t||"Exam update";a.href=item.url||"#news";li.append(a);ticker.append(li);});}else{const li=doc.createElement("li");li.textContent="No new exam updates right now.";ticker.append(li);}}
    doc.querySelector("#featured .view")?.setAttribute("data-section","featured");
    doc.querySelector("#latest .view")?.setAttribute("data-section","latest");
    const contentRows=data.contentItems||[];
    const findContent=(key:string)=>contentRows.filter((x:any)=>String(x.type_key||"").toLowerCase().replace(/[- ]/g,"_").includes(key));
    const resources:[string,string,number][]=[["question_bank","question_bank",0],["previous_papers","previous",1],["syllabus","syllabus",2]];
    const tileNodes=doc.querySelectorAll("#tools .tile");
    resources.forEach(([sectionKey,match,index])=>{
      const rows=findContent(match);
      const tile=tileNodes[index] as HTMLElement|undefined;
      if(!tile)return;
      if(!rows.length||!sectionVisible(sectionKey)){tile.remove();return;}
      const config=data.storeSections.find((x:any)=>x.key===sectionKey);
      const heading=tile.querySelector("h3"),summary=tile.querySelector("p"),button=tile.querySelector("button");
      if(heading)heading.textContent=config?.title||rows[0].title;
      if(summary)summary.textContent=rows[0].summary||rows[0].title;
      if(button){button.textContent=config?.view_all_label||"View All";button.setAttribute("data-content",sectionKey);}
    });
    const mockRows=findContent("mock");
    const mockPanel=doc.querySelector("#mock .mock");
    if(mockPanel){
      if(!mockRows.length||!sectionVisible("mock_tests"))(mockPanel as HTMLElement).hidden=true;
      else{
        const list=mockPanel.querySelector("ul");if(list){list.replaceChildren();mockRows.slice(0,5).forEach((x:any)=>{const li=doc.createElement("li");li.textContent=x.title;list.append(li);});}
        const start=mockPanel.querySelector("[data-quiz]");if(start)start.setAttribute("data-content","mock_tests");
      }
    }
    const comboProduct=products.find(p=>p.product_type==="combo"&&!p.is_demo);
    const comboPanel=doc.querySelector("#mock .combo");
    if(comboPanel){
      if(!comboProduct||!sectionVisible("combo"))(comboPanel as HTMLElement).hidden=true;
      else{
        const heading=comboPanel.querySelector("h2"),desc=comboPanel.querySelector("p"),price=comboPanel.querySelector(".cprice"),button=comboPanel.querySelector("[data-add]");
        if(heading)heading.textContent=comboProduct.title;
        if(desc)desc.textContent=comboProduct.description||"Combo preparation pack";
        if(price)price.textContent="?"+comboProduct.selling_price;
        if(button)button.setAttribute("data-add",comboProduct.id);
      }
    }
    const featureView=doc.querySelector("#featured .view");if(featureView)featureView.addEventListener("click",()=>window.parent.postMessage({source:"epp-final-frame",type:"section",key:"featured"},"*"));
    const latestView=doc.querySelector("#latest .view");if(latestView)latestView.addEventListener("click",()=>window.parent.postMessage({source:"epp-final-frame",type:"section",key:"latest"},"*"));
    const offerTitle=doc.querySelector("#offers .pane h2");
    const offerText=doc.querySelector("#offers .pane p");
    if(offerTitle&&data.offerTitle)offerTitle.textContent=data.offerTitle+(data.offerDiscount>0?" - "+data.offerDiscount+"% OFF":"");
    if(offerText)offerText.textContent=data.offerEndAt?"Limited time offer":"Current offer";
    const offerSection=doc.querySelector("#offers");if(offerSection&&!data.offerVisible)(offerSection as HTMLElement).hidden=true;

    const hide=(selector:string)=>{const el=doc.querySelector(selector);if(el)(el as HTMLElement).hidden=true;};
    const newsPanel=doc.querySelector("#news .panel");
    const reviewPanel=doc.querySelector("#news .rv-wrap");
    if(!data.updates.length&&!data.blogs.length&&newsPanel)(newsPanel as HTMLElement).hidden=true;
    if(!data.reviews.length&&reviewPanel)(reviewPanel as HTMLElement).hidden=true;
    if(!data.reviews.length&&!data.updates.length&&!data.blogs.length)hide("#news");
    const reviewSlider=doc.querySelector("#slider");
    if(reviewSlider){
      reviewSlider.replaceChildren();
      data.reviews.forEach((r:any)=>{
        const card=doc.createElement("div");card.className="review";
        const avatar=doc.createElement("div");avatar.className="avatar";avatar.textContent=String(r.author||"S").trim().charAt(0).toUpperCase();
        const stars=doc.createElement("div");stars.className="rate";stars.style.justifyContent="center";stars.textContent="\u2605".repeat(Math.max(0,Math.min(5,r.rating)));
        const quote=doc.createElement("q");quote.textContent=r.comment;
        const author=doc.createElement("b");author.textContent=r.author;
        card.append(avatar,stars,quote,author);reviewSlider.append(card);
      });
    }
    const avatarStrip=doc.querySelector(".avs");if(avatarStrip){avatarStrip.replaceChildren();const label=doc.createElement("em");label.textContent=data.reviews.length+" published student reviews";avatarStrip.append(label);}
    if(!data.contentTypes.some((x:string)=>/mock/i.test(x)))hide("#mock .mock");
    if(!data.contentTypes.some((x:string)=>/question|previous|syllabus|study_material/i.test(x)))hide("#tools");
    if(!data.featuredBooks.length||!sectionVisible("featured"))hide("#featured");
    if(!data.latestBooks.length||!sectionVisible("latest"))hide("#latest");
    if(!sectionVisible("offers")||!data.offerVisible)hide("#offers");
    if(!data.contentTypes.some((x:string)=>/mock/i.test(x))&&!products.some(p=>p.product_type==="combo"&&!p.is_demo))hide("#mock");
    if(!products.length){["#featured","#latest"].forEach(hide);}
    if(!sectionVisible("combo")||!products.some(p=>p.product_type==="combo"&&!p.is_demo))hide("#mock .combo");
    if(!sectionVisible("mock_tests"))hide("#mock .mock");
    const tiles=doc.querySelectorAll("#tools .tile");
    [["question_bank",0],["previous_papers",1],["syllabus",2]].forEach(([key,index]:any)=>{if(!sectionVisible(key))tiles[index]?.remove();});
    if(!doc.querySelector("#tools .tile"))hide("#tools");
    const slides=data.heroSlides||[];
    if(slides.length){
      const banner=doc.querySelector("#banner") as HTMLElement|null;
      if(banner){
        let index=0;
        const showSlide=(n:number)=>{
          index=(n+slides.length)%slides.length;const slide=slides[index];
          const mobile=doc.defaultView?.matchMedia("(max-width:640px)").matches;
          const image=(mobile&&slide.image_mobile_url)||slide.image_desktop_url||slide.image_mobile_url;
          banner.style.backgroundImage="linear-gradient(90deg,rgba(4,20,68,.35),rgba(4,20,68,.05)),url("+JSON.stringify(image)+")";
          banner.style.backgroundSize="cover";banner.style.backgroundPosition="center";
          let layer=doc.querySelector("#epp-admin-hero-copy") as HTMLElement|null;
          if(!layer){layer=doc.createElement("div");layer.id="epp-admin-hero-copy";layer.style.cssText="position:absolute;z-index:8;left:5%;bottom:12%;max-width:58%;color:white;text-shadow:0 2px 10px #00143d";banner.append(layer);}
          layer.replaceChildren();
          if(slide.title){const h=doc.createElement("h2");h.textContent=slide.title;h.style.cssText="font-size:clamp(20px,4vw,42px);font-weight:900;line-height:1.05";layer.append(h);}
          if(slide.subtitle){const p=doc.createElement("p");p.textContent=slide.subtitle;p.style.cssText="margin-top:8px;font-size:clamp(12px,1.6vw,18px)";layer.append(p);}
          if(slide.button_text&&slide.button_url){const a=doc.createElement("a");a.textContent=slide.button_text;a.href=slide.button_url;a.style.cssText="display:inline-block;margin-top:12px;padding:9px 16px;border-radius:24px;background:#ffca28;color:#08235d;font-weight:800;text-decoration:none";if(slide.open_in_new_tab){a.target="_blank";a.rel="noopener noreferrer";}layer.append(a);}
        };
        showSlide(0);
        if(slides.length>1){
          const controls=doc.createElement("div");controls.style.cssText="position:absolute;z-index:10;right:16px;bottom:12px;display:flex;gap:7px;align-items:center";
          const prev=doc.createElement("button"),next=doc.createElement("button"),dots=doc.createElement("span");
          [prev,next].forEach(b=>{b.type="button";b.style.cssText="border:0;border-radius:50%;width:30px;height:30px;background:#073b9b;color:white;font-size:18px;cursor:pointer";});
          prev.textContent="<";next.textContent=">";dots.style.cssText="display:flex;gap:5px";
          const drawDots=()=>{dots.replaceChildren();slides.forEach((_,i)=>{const d=doc.createElement("button");d.type="button";d.style.cssText="width:8px;height:8px;border:0;border-radius:50%;background:"+(i===index?"#ffd34e":"#ffffff99");d.addEventListener("click",()=>showSlide(i));dots.append(d);});};
          prev.addEventListener("click",()=>{showSlide(index-1);drawDots();});next.addEventListener("click",()=>{showSlide(index+1);drawDots();});
          controls.append(prev,dots,next);banner.append(controls);drawDots();
          const delay=Number(settings.hero_slider?.seconds||slides[index].seconds||5);
          doc.defaultView?.setInterval(()=>{showSlide(index+1);drawDots();},Math.max(1,delay)*1000);
        }
      }
    }
    const logo=doc.querySelector(".logo span b");if(logo&&settings.brand?.title)logo.textContent=settings.brand.title;
    const subtitle=doc.querySelector(".logo span small");if(subtitle&&settings.brand?.tagline)subtitle.textContent=settings.brand.tagline;
    const cc=doc.querySelector("#cc");if(cc)cc.textContent=String(cart.length);
  },[initialData,products,settings.brand,cart.length]);

  useEffect(()=>{
    const onMessage=(event:MessageEvent)=>{
      if(event.data?.source!=="epp-final-frame")return;
      const {type,id,email}=event.data;
      if(type==="add")add(String(id||""));
      else if(type==="preview")openPreview(String(id||""));
      else if(type==="cart")setModal("cart");
      else if(type==="save"){const pid=String(id||"");if(pid){const active=!!event.data.saved;setSaved(s=>active?(s.includes(pid)?s:[...s,pid]):s.filter(x=>x!==pid));}}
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
// Keeps the approved storefront data presentation fixes in sync with production.
