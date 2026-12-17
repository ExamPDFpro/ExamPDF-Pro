import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import FinalFrontend from "./FinalFrontend";
import { Bell, BookOpen, ChevronRight, ClipboardCheck, FileText, Headphones, Heart, Home, Languages, Mail, Menu, Search, ShieldCheck, ShoppingCart, User, X } from "lucide-react";
import { supabase, PRODUCT_COLS, pub, fnErr, type Product } from "./lib/supabase";
import Preview from "./Preview";
import Checkout from "./Checkout";
import CartPage from "./CartPage";
import { loadSaved, storeSaved } from "./lib/savedForLater";
import HeroBooks from "./HeroBooks";
import HeroSlideshow from "./HeroSlideshow";
import { WbcsCampaignSlide, PdfBookCampaignSlide } from "./HeroCampaignSlides";
import { tilt, untilt } from "./lib/fx";
import BookCover from "./BookCover";
import { Auth, Account } from "./Account";
const Admin = lazy(() => import("./Admin"));
import { ReviewsSection, ReviewModal } from "./Reviews";
import BrandLogoMark from "./BrandLogoMark";
import { DEFAULT_PAGES, DEFAULT_TEXTS } from "./lib/defaults";
import { useT, useLang, setLang, LANGS, dyn, dynGroup, locItem, setOverrides, en, type Key, type Lang } from "./i18n";
import SocialIcons from "./SocialIcons";
import PdfPage from "./PdfPage";
import StoreListing from "./StoreListing";
import ContentListing from "./ContentListing";
import ContentHomeSections from "./ContentHomeSections";
import ExamUpdatesPanel from "./ExamUpdatesPanel";
import HomepageOfferBanner from "./HomepageOfferBanner";
import ProductRecommendations from "./ProductRecommendations";
const AffiliateApply = lazy(() => import("./AffiliateApply"));
import { captureRef } from "./lib/affiliate";
const AffiliateDashboard = lazy(() => import("./AffiliateDashboard"));
import CallWidget from "./CallWidget";
const PasswordRecovery = lazy(() => import("./PasswordRecovery"));
import PushToggle from "./PushToggle";
import NoticeBar from "./NoticeBar";
import { loadCart, stampCart } from "./lib/cartExpiry";
import { pdfRouteSlug } from "./lib/share";

const DEFAULT_CATS = [
  { id: "upsc", name: "UPSC" }, { id: "ssc", name: "SSC CGL" }, { id: "railway", name: "Railway" },
  { id: "banking", name: "Banking IBPS" }, { id: "neet", name: "NEET" }, { id: "ctet", name: "CTET" },
  { id: "wbcs", name: "WBCS" }, { id: "police", name: "WB Police" },
];
const FONTS: Record<string, string> = { sans: "ui-sans-serif, system-ui, sans-serif", serif: 'Georgia, "Times New Roman", serif', mono: "ui-monospace, Menlo, Consolas, monospace" };
type Modal = { t: "preview" | "cart" | "checkout" | "auth" | "account" | "review" | "page" | "affiliate"; page?: any; p?: Product; existing?: { id: string; total: number } } | null;

function LegacyApp() {
  if (window.location.hash === "#admin") return <Suspense fallback={null}><Admin /></Suspense>;
  if (window.location.hash === "#affiliate") return <Suspense fallback={null}><AffiliateDashboard /></Suspense>;
  const [user, setUser] = useState<any>(null), [products, setProducts] = useState<Product[]>([]), [cats, setCats] = useState<any[]>([]);
  const [best, setBest] = useState<string[]>([]), [site, setSite] = useState<Record<string, any>>({}), [owned, setOwned] = useState<string[]>([]), [storeSections,setStoreSections] = useState<any[]>([]), [routeProduct,setRouteProduct] = useState<Product|null>(null);
  const [cart, setCart] = useState<string[]>(() => loadCart()), [savedIds, setSavedIds] = useState<string[]>(() => loadSaved());
  const [likes, setLikes] = useState<Record<string, number>>({}), [myLikes, setMyLikes] = useState<string[]>([]), [reviews, setReviews] = useState<any[]>([]);
  const [q, setQ] = useState(""), [cat, setCat] = useState<string | null>(null), [modal, setModal] = useState<Modal>(null), [toast, setToast] = useState(""), [newsletterEmail,setNewsletterEmail]=useState(""), [newsletterBusy,setNewsletterBusy]=useState(false);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2800); };
  const subscribeNewsletter=async(e:any)=>{e.preventDefault();const email=newsletterEmail.trim().toLowerCase();if(!email)return;setNewsletterBusy(true);const {error}=await supabase.from("newsletter_subscribers").insert({email,status:"active",source:"footer"});setNewsletterBusy(false);if(error?.code==="23505"){say("এই Email আগে থেকেই Subscribe করা আছে।");return;}if(error){say("Subscribe করা যায়নি: "+error.message);return;}setNewsletterEmail("");say("ধন্যবাদ! Update পাওয়ার জন্য Subscribe হয়েছে।");};
  const t = useT(), lang = useLang(), [loaded, setLoaded] = useState(false), routeSlug = pdfRouteSlug(), routeSection = /^#\/section\/([^/?#]+)/.exec(window.location.hash)?.[1] || null, routeContent = /^#\/content\/([^/?#]+)/.exec(window.location.hash)?.[1] || null, routeSearch = /^#\/search\/([^/?#]+)/.exec(window.location.hash)?.[1] || null, routeCategory = /^#\/category\/([^/?#]+)/.exec(window.location.hash)?.[1] || null, routePage = /^#\/page\/([^/?#]+)/.exec(window.location.hash)?.[1] || null, routeExams = window.location.hash==="#/exams";

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: s } = supabase.auth.onAuthStateChange((_, ses) => setUser(ses?.user ?? null));
    return () => s.subscription.unsubscribe();
  }, []);
  useEffect(() => { (async () => {
    const [p, c, w, b, h] = await Promise.all([
      supabase.from("pdf_products").select(PRODUCT_COLS).eq("is_published", true).eq("is_active", true).order("created_at", { ascending: false }),
      supabase.from("exam_categories").select("id,name,slug,image_url,sort_order,is_hidden").order("sort_order"),
      supabase.from("website_settings").select("*"), supabase.rpc("best_selling_products", { p_limit: 8 }), supabase.rpc("store_home")]);
    setProducts((p.data as any) || []); setCats(c.data || []); setStoreSections(Array.isArray(h.data)?h.data:[]);
    const sm = Object.fromEntries((w.data || []).map((r: any) => [r.key, r.value])); setOverrides(sm.i18n); setSite(sm); setBest((b.data || []).map((r: any) => r.product_id)); setLoaded(true);
  })(); }, []);
  useEffect(() => { if (!user) { setOwned([]); return; } supabase.from("purchases").select("product_id").eq("user_id", user.id).then(({ data }) => setOwned((data || []).map((r: any) => r.product_id))); }, [user, modal]);
  useEffect(() => { (async () => {
    const [r, l] = await Promise.all([supabase.from("reviews").select("id,author_name,rating,comment,product_id,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(12), supabase.rpc("product_like_counts")]);
    setReviews(r.data || []); setLikes(Object.fromEntries((l.data || []).map((x: any) => [x.product_id, Number(x.likes)])));
  })(); }, []);
  useEffect(() => { if (!user) { setMyLikes([]); return; } supabase.from("pdf_likes").select("product_id").eq("user_id", user.id).then(({ data }) => setMyLikes((data || []).map((r: any) => r.product_id))); }, [user]);
  const toggleLike = async (id: string) => {
    if (!user) { setModal({ t: "auth" }); return; }
    const on = myLikes.includes(id);
    setMyLikes(on ? myLikes.filter((x) => x !== id) : [...myLikes, id]); setLikes((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + (on ? -1 : 1)) }));
    const { error } = on ? await supabase.from("pdf_likes").delete().eq("user_id", user.id).eq("product_id", id) : await supabase.from("pdf_likes").insert({ user_id: user.id, product_id: id });
    if (error) { setMyLikes(on ? [...myLikes, id] : myLikes.filter((x) => x !== id)); setLikes((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + (on ? 1 : -1)) })); say(error.message); }
  };
  useEffect(() => { localStorage.setItem("cart", JSON.stringify(cart)); stampCart(cart); }, [cart]);
  useEffect(() => { storeSaved(savedIds); }, [savedIds]);

  useEffect(() => {   // apply admin design settings (colors, font, animations)
    const t = site.theme || {}, st = document.documentElement.style;
    const rgb = (h: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(" ") : null; };
    (["navy", "royal", "gold"] as const).forEach((k) => { const v = rgb(t[k]); if (v) st.setProperty("--c-" + k, v); else st.removeProperty("--c-" + k); });
    st.setProperty("--font", FONTS[t.font] || FONTS.sans);
    document.documentElement.classList.toggle("no-anim", t.animations === false);
  }, [site]);
  useEffect(() => {   // website name + favicon from admin settings
    const b = site.brand || {};
    if (b.title) document.title = b.title + (b.tagline ? " – " + b.tagline : "");
    if (b.favicon_url) { let l = document.querySelector("link[rel='icon']") as HTMLLinkElement | null; if (!l) { l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); } l.href = b.favicon_url; }
  }, [site]);
  // Add to Cart opens the full-screen Cart page straight away (no sticky bar on browsing pages).
  const add = (p: Product) => { if (p.is_demo) return say("This is a demo preview. Real PDF files have not been uploaded yet."); if (owned.includes(p.id)) return say(t("cart.owned")); if (!cart.includes(p.id)) { setCart([...cart, p.id]); setSavedIds((s) => s.filter((x) => x !== p.id)); } setModal({ t: "cart" }); };
  const saveLater = (id: string) => { setCart((c) => c.filter((x) => x !== id)); setSavedIds((s) => (s.includes(id) ? s : [...s, id])); };
  const restoreSaved = (id: string) => { setSavedIds((s) => s.filter((x) => x !== id)); if (owned.includes(id)) return say(t("cart.owned")); setCart((c) => (c.includes(id) ? c : [...c, id])); };
  const download = async (p: Product) => { const { data, error } = await supabase.functions.invoke("download-pdf", { body: { product_id: p.id } }); if (error || !data?.url) return say((await fnErr(error, data)) || t("dl.failed")); window.location.href = data.url; };
  const buy = (p: Product) => { if (p.is_demo) return say("This is a demo preview. Real PDF files have not been uploaded yet."); setModal(user ? { t: "checkout", p } : { t: "auth", p }); };
  const prods = useMemo(() => products.map((p) => ({ ...p, ...locItem(p as any, ["title", "description"]) }) as Product), [products, lang]);
  const cartItems = cart.map((id) => prods.find((p) => p.id === id)).filter(Boolean) as Product[];
  const cn = (c: any) => dyn("cat." + c.id, c.name);
  const T: any = { ...DEFAULT_TEXTS, ...(site.texts || {}) }, F: any = site.footer || {}, H: any = site.homepage_ui || {};
  const mobileNavDefaults:any[]=[{id:"home",label:"Home",visible:true,target:"home"},{id:"books",label:"Books",visible:true,target:"books"},{id:"mock_test",label:"Mock Test",visible:true,target:"mock_test"},{id:"updates",label:"Updates",visible:true,target:"updates"},{id:"account",label:"Account",visible:true,target:"account"}];
  const mobileNavItems=(H.mobile_nav?.items?.length?H.mobile_nav.items:mobileNavDefaults).map((d:any)=>({...mobileNavDefaults.find(x=>x.id===d.id),...d})).filter((x:any)=>x.id&&x.visible!==false); const [activeMobileNav,setActiveMobileNav]=useState("home");
  // Keep all eight core exam chips, while honoring Admin renames, visibility and order.
  // The seed migration assigns core categories sort_order 1..8, so a renamed category
  // remains attached to its original slot instead of creating a duplicate default chip.
  const coreCats = DEFAULT_CATS.map((d, i) =>
    cats.find((c) => c.sort_order === i + 1) ||
    cats.find((c) => c.name?.trim().toLowerCase() === d.name.toLowerCase()) || d
  );
  const coreIds = new Set(coreCats.map((c) => c.id));
  const displayCats = [...coreCats, ...cats.filter((c) => !coreIds.has(c.id))]
    .filter((c) => c.is_hidden !== true)
    .sort((a, b) => {
      const aOrder = Number(a.sort_order) > 0 ? Number(a.sort_order) : 1000 + coreCats.indexOf(a);
      const bOrder = Number(b.sort_order) > 0 ? Number(b.sort_order) : 1000 + coreCats.indexOf(b);
      return aOrder - bOrder;
    });
  const desktopNavDefaults:any[] = [
    {id:"home",label:"Home",visible:true,target:"home",items:[]},
    {id:"exams",label:"All WB Exams",visible:true,target:"exams",items:[]},
    {id:"books",label:"PDF Books",visible:true,target:"books",items:[
      {label:"Featured PDFs",target:"#/section/featured"},
      {label:"Best Selling",target:"#/section/best_selling"},
      {label:"Latest PDFs",target:"#/section/latest"},
      {label:"All PDFs",target:"#/section/all"}
    ]},
    {id:"mock_test",label:"Mock Test",visible:true,target:"mock_test",items:[
      {label:"Online Mock Test",target:"#/content/mock_test"},
      {label:"Question Bank",target:"#/section/question_bank"},
      {label:"Practice Test",target:"#/section/mock_tests"}
    ]},
    {id:"offers",label:"Offers",visible:true,target:"offers",items:[
      {label:"Special Offers",target:"#/section/offers"},
      {label:"Combo Offers",target:"#/section/combo"}
    ]},
    {id:"updates",label:"Exam Updates & Blog",visible:true,target:"updates",items:[
      {label:"Exam Updates",target:"#/content/exam_update"},
      {label:"Blog",target:"#/content/blog"}
    ]},
    {id:"more",label:"More",visible:true,target:"more",items:[
      {label:"About Us",target:"#/page/about"},
      {label:"Help Center",target:"#/page/help"},
      {label:"FAQ",target:"#/page/faq"},
      {label:"Contact Us",target:"#/page/contact"}
    ]}
  ];
  const desktopNavItems = (H.desktop_nav?.items?.length ? H.desktop_nav.items : desktopNavDefaults).filter((x:any)=>x.visible!==false);
  const [openNav,setOpenNav] = useState<string|null>(null), [mobileMenuOpen,setMobileMenuOpen] = useState(false);
  const navChildren = (item:any) => item.id==="exams"
    ? [...displayCats.map((c:any)=>({label:cn(c),target:"#/category/"+(c.slug||c.id)})),...(item.items||[])]
    : (item.items||[]);
  const goNavTarget = (target:string) => {
    if(/^https?:\/\//i.test(target||"")) { window.location.href=target; return; }
    if(target?.startsWith("#/")) { window.location.hash=target; window.location.reload(); return; }
    if(target==="home") { setCat(null); setQ(""); window.scrollTo({top:0,behavior:"smooth"}); }
    else if(target==="exams") document.getElementById("secs")?.scrollIntoView({behavior:"smooth"});
    else if(target==="books") document.getElementById("products")?.scrollIntoView({behavior:"smooth"});
    else if(target==="mock_test") document.querySelector(".section-mock_tests")?.scrollIntoView({behavior:"smooth"});
    else if(target==="offers") document.querySelector(".section-offers")?.scrollIntoView({behavior:"smooth"});
    else if(target==="updates") document.querySelector(".epp-updates-panel")?.scrollIntoView({behavior:"smooth"});
    else if(target==="more") document.querySelector(".site-footer")?.scrollIntoView({behavior:"smooth"});
  };
  const filtering = !!q || !!cat;
  const activeCategory = displayCats.find((c) => c.id === cat);
  const shown = useMemo(() => prods.filter((p) => {
    const categoryMatch = !cat || p.category_id === cat || (!!activeCategory && (p.title + " " + (p.description || "")).toLowerCase().includes(activeCategory.name.toLowerCase()));
    const queryMatch = !q || (p.title + " " + (p.description || "")).toLowerCase().includes(q.toLowerCase());
    return categoryMatch && queryMatch;
  }), [prods, q, cat, activeCategory]);
  const bestP = best.map((id) => prods.find((p) => p.id === id)).filter(Boolean) as Product[];
  const pct = (p: Product) => (p.original_price > 0 ? Math.round(100 * (1 - p.selling_price / p.original_price)) : 0);
  const offers = [...prods].filter((p) => pct(p) > 0).sort((a, b) => pct(b) - pct(a)).slice(0, 4);

  const Card = (p: Product) => {
    const category = (() => { const c = displayCats.find((x) => x.id === p.category_id); return c ? cn(c) : t("card.cat"); })();
    const hue = [218, 258, 188, 28, 342, 46, 202, 278][Math.abs((p.title || "PDF").split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % 8];
    return <article key={p.id} onPointerMove={tilt} onPointerLeave={untilt} className="card exam-card group overflow-hidden text-left transition-transform duration-150">
      <button type="button" onClick={() => { if (p.slug) { window.location.hash = "#/pdf/" + encodeURIComponent(p.slug); window.location.reload(); } else setModal({ t: "preview", p }); }} className="block w-full text-left">
        <div className="exam-cover bk-on relative aspect-[3/4] overflow-hidden" style={{ ["--bh" as any]: hue, background: `linear-gradient(155deg,hsl(${hue} 70% 42%),hsl(${hue} 65% 15%))` }}>
          <BookCover title={p.title} category={category} hue={hue} url={p.cover_url} ready={t("card.ready")} />
          <span className="absolute right-2 top-2 z-[2] rounded-md bg-amber-300 px-2 py-0.5 text-[10px] font-black text-blue-950">{t("card.pdf")}</span>{p.is_demo&&<span className="absolute left-2 top-2 z-[3] rounded-md bg-rose-600 px-2 py-0.5 text-[9px] font-black tracking-wide text-white">DEMO</span>}
          {T.likes_enabled !== false && <span role="button" tabIndex={0} aria-label={t("card.love")} onClick={(e) => { e.stopPropagation(); toggleLike(p.id); }} onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); toggleLike(p.id); } }} className="absolute right-2 top-9 z-[3] flex cursor-pointer items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[11px] font-bold text-blue-900"><Heart size={13} className={myLikes.includes(p.id) ? "fill-red-500 text-red-500" : "text-blue-700"} />{likes[p.id] || 0}</span>}
        </div>
        <div className="exam-meta"><h3 className="line-clamp-2 min-h-[38px] text-[13px] font-semibold leading-5 sm:text-sm">{p.title}</h3>
          <p className="mt-1 text-[10px] font-medium text-blue-700">PDF Download Now!</p>
          {(p as any).rating ? <p className="mt-1 text-[11px] text-amber-500">★ {(p as any).rating} ({(p as any).rating_count||0})</p> : <p className="mt-1 text-[11px] text-slate-400">☆ No reviews yet</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5"><span className="text-lg font-black text-blue-900">₹{p.selling_price}</span>
            {pct(p) > 0 && <><s className="text-xs text-slate-400">₹{p.original_price}</s><span className="rounded bg-amber-300 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-950">{t("card.off", { n: pct(p) })}</span></>}</div>
        </div>
      </button>
      <div className="exam-actions grid grid-cols-2 gap-2 px-2 pb-3"><button type="button" className="btn-outline" onClick={() => add(p)} disabled={!!p.is_demo}>{p.is_demo ? "DEMO" : "ADD"}</button><button type="button" className="btn-primary" onClick={() => buy(p)} disabled={!!p.is_demo}>{p.is_demo ? "PREVIEW" : "BUY"}</button></div>
    </article>;
  };
  const Sec = (title: string, list: Product[], desc?: string, sectionKey?: string) => {
    const isOffer = ["offers","special_offers","special-offers"].includes(sectionKey||"");
    if (isOffer) return <HomepageOfferBanner key="homepage-special-discount" config={{visible:H.offer?.visible!==false,badge:"Special Discount",title:"Flat 70% OFF",subtitle:"Limited Time Offer!",button:"Grab Now",link:"#/section/offers",discount_pct:70,...(H.offer||{})}} visibility={H.section_devices?.offer_banner||{}}/>;
    if (!list.length) return null;
    return <section id={sectionKey==="featured"?"products":undefined} key={sectionKey||title} className={"home-product-section mx-auto max-w-[1100px] px-4 py-4 section-"+(sectionKey||"standard")+(H.section_devices?.[sectionKey||""]?.desktop===false?" epp-hide-desktop":"")+(H.section_devices?.[sectionKey||""]?.mobile===false?" epp-hide-mobile":"")}><div className="section-heading mb-3 flex items-center justify-between gap-3"><div className="min-w-0"><h2 className="exam-section-title text-base font-extrabold md:text-lg">{title}</h2>{desc && <p className="mt-0.5 text-xs text-slate-500">{desc}</p>}</div>{sectionKey&&<button className="text-xs font-bold text-blue-700" onClick={()=>{window.location.hash="#/section/"+sectionKey;window.location.reload();}}>View All →</button>}</div><div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5 [perspective:1100px]">{list.map(Card)}</div></section>;
  };

  const cfg = site.sections || {};
  const S = (id: string, tkey: Key, list: Product[]) => Sec(dyn("sec." + id, cfg.titles?.[id] || en[tkey], tkey), cfg.limits?.[id] ? list.slice(0, cfg.limits[id]) : list, cfg.descs?.[id] ? dyn("secdesc." + id, cfg.descs[id]) : undefined, ({best:"best_selling",featured:"featured",latest:"latest",offers:"offers"} as any)[id]);
  const secMap: Record<string, any> = { featured: S("featured", "sec.featured", prods.filter((p) => p.is_featured).sort((a, b) => (a.featured_order || 0) - (b.featured_order || 0))), latest: S("latest", "sec.latest", prods.slice(0, 4)), best: S("best", "sec.best", bestP), offers: S("offers", "sec.offers", offers) };
  const secOrder = [...["best", "featured", "latest", "offers"].filter((x) => !(cfg.order || []).includes(x)), ...(cfg.order || [])].filter((id: string, i: number, a: string[]) => secMap[id] && a.indexOf(id) === i && !(cfg.hidden || []).includes(id));
  const homeSections = storeSections.length ? storeSections.map((s:any)=>{const items=(s.items||[]).map((x:any)=>({...x,selling_price:x.price,original_price:x.original_price||0,cover_url:x.cover_url,is_featured:false,featured_order:0,description:"",category_id:null} as Product));return Sec(s.title,items,s.subtitle,s.key);}) : secOrder.map((id:string)=><div key={id}>{secMap[id]}</div>);
  const comboHomeSection = homeSections.find((node:any)=>String(node?.props?.className||"").includes("section-combo"));
  const regularHomeSections = homeSections.filter((node:any)=>node!==comboHomeSection);
  const m = modal, pp = m?.p ? prods.find((x) => x.id === m.p!.id) || m.p : undefined;
  const routePdf = routeSlug ? prods.find((x) => x.slug === routeSlug) || routeProduct || undefined : undefined;
  useEffect(() => { if(!routeSlug){setRouteProduct(null);return;}if(!loaded)return;if(prods.some(x=>x.slug===routeSlug)){setRouteProduct(null);return;}let live=true;supabase.from("pdf_products").select(PRODUCT_COLS).eq("slug",routeSlug).eq("is_published",true).eq("is_active",true).eq("is_demo",false).maybeSingle().then(({data}:any)=>{if(live)setRouteProduct(data||null);});return()=>{live=false;};},[routeSlug,prods,loaded]);
  useEffect(() => { if (routePdf) captureRef(routePdf.id); }, [routePdf?.id]);
  useEffect(() => {
    try {
      const getId=(key:string,store:Storage)=>{let v=store.getItem(key);if(!v){v=crypto.randomUUID().replace(/-/g,'');store.setItem(key,v);}return v;};
      const vid=getId('epp_vid',localStorage),sid=getId('epp_sid',sessionStorage);
      const width=window.innerWidth,device=width<768?'mobile':width<1024?'tablet':'desktop';
      supabase.rpc('track_visit',{p_vid:vid,p_sid:sid,p_path:window.location.pathname,p_ref:document.referrer||null,p_device:device,p_product:routePdf?.id||null}).then(({error})=>{if(error)console.warn('Visitor tracking failed:',error.message);},()=>undefined);
    } catch { /* visitor tracking must never interrupt shopping */ }
  }, [routeSlug,routePdf?.id]);
  const heroT = dynGroup("hero", { title: { v: site.hero?.title || "India\u2019s Exam Preparation Hub for West Bengal", tkey: "hero.title" }, highlight: { v: site.hero?.highlight || "West Bengal", tkey: "hero.highlight" }, text: { v: site.hero?.text || "PDF Books, Mock Tests, Question Banks and Previous Year Papers \u2014 all in one place.", tkey: "hero.text" } });
  return (
    <div className="epp-reference-theme min-h-screen">
      {H.topbar?.visible!==false&&<div className="epp-top-strip"><span>{H.topbar?.left||"West Bengal’s No.1 Exam PDF Platform"}</span><span className="epp-top-trust">⭐ {H.topbar?.trust||"Trusted by 10+ Lakh+ Students"}</span><div><a href={H.topbar?.support_link||"#/page/contact"} onClick={e=>{const target=H.topbar?.support_link||"#/page/contact";if(target.startsWith("#/")){e.preventDefault();goNavTarget(target);}}}>{H.topbar?.support||"24x7 Support"}</a><a href={H.topbar?.download_link||"#/page/contact"} onClick={e=>{const target=H.topbar?.download_link||"#/page/contact";if(target.startsWith("#/")){e.preventDefault();goNavTarget(target);}}}>{H.topbar?.download||"Download App"}</a><a className="epp-top-whatsapp" href={H.topbar?.whatsapp_link||site.social?.whatsapp||"#/page/contact"} onClick={e=>{const target=H.topbar?.whatsapp_link||site.social?.whatsapp||"#/page/contact";if(target.startsWith("#/")){e.preventDefault();goNavTarget(target);}}}>{H.topbar?.whatsapp||"WhatsApp"}</a></div></div>}
      <NoticeBar notice={site.notice} />
      <header className="epp-header sticky top-0 z-30">
        <div className="epp-header-main mx-auto flex max-w-[1200px] items-center gap-5 px-4 py-3">
          <div className="epp-mobile-brand-group"><button type="button" className="epp-mobile-menu-button" aria-label="Open menu" aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(v=>!v)}>{mobileMenuOpen?<X size={23}/>:<Menu size={23}/>}</button><a href="/" onClick={(e)=>{e.preventDefault();setCat(null);setQ("");window.scrollTo({top:0,behavior:"smooth"});}} className="epp-brand shrink-0" aria-label="ExamPDF Pro Home">
            {site.brand?.logo_url ? <img src={site.brand.logo_url} alt="ExamPDF Pro" className="epp-brand-image" /> : <BrandLogoMark className="epp-brand-mark" />}
            <span className="epp-brand-copy"><strong>{site.brand?.title ? site.brand.title : <><span>ExamPDF</span><span className="epp-brand-pro"> Pro</span></>}</strong><small>{dyn("brand.tagline", site.brand?.tagline || "Dream Big... Prepare Better...", "brand.tagline")}</small></span>
          </a></div>
          {site.header?.show_search !== false && <form className="epp-search relative ml-auto flex min-w-0 flex-1 items-center" onSubmit={(e)=>{e.preventDefault();if(q.trim()){window.location.hash="#/search/"+encodeURIComponent(q.trim());window.location.reload();}}}>
            <Search className="epp-search-icon" />
            <input aria-label="Search PDFs" className="input" placeholder={dyn("hdr.search", "Search WBCS, WB Police, ICDS PDFs...", "hdr.search")} value={q} onChange={(e)=>setQ(e.target.value)} />
            <button type="submit" className="epp-search-submit">Search</button>
          </form>}
          <div className="epp-header-actions flex shrink-0 items-center gap-2">
            {site.header?.show_cart !== false && <button aria-label={t("hdr.cart")} onClick={() => setModal({ t: "cart" })} className="epp-header-icon relative"><ShoppingCart />{cart.length > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{cart.length}</span>}</button>}
            {site.header?.show_account !== false && <><button aria-label={user ? "Account" : "Login"} onClick={() => setModal({ t: user ? "account" : "auth" })} className="epp-header-auth"><User /><span>{user ? "Account" : "Login"}</span></button>{!user && <button aria-label="Register" onClick={() => setModal({ t: "auth" })} className="epp-header-register">Register</button>}</>}
          </div>
        </div>
        <nav className="epp-nav mx-auto flex max-w-[1200px] items-stretch justify-between gap-1 overflow-x-auto px-4 text-sm font-bold" aria-label="Main navigation">
          {desktopNavItems.map((item:any)=>{
            const children=navChildren(item);
            return <div key={item.id} className={"epp-nav-item"+(openNav===item.id?" is-open":"")} onMouseEnter={()=>setOpenNav(item.id)} onMouseLeave={()=>setOpenNav(null)}>
              <button type="button" aria-haspopup={children.length?"menu":undefined} aria-expanded={children.length?openNav===item.id:undefined} onClick={()=>children.length?setOpenNav(openNav===item.id?null:item.id):goNavTarget(item.target)}>
                {item.label}{children.length>0&&<ChevronRight className="epp-nav-chevron" size={13}/>}
              </button>
              {children.length>0&&<div className="epp-nav-dropdown" role="menu">
                {children.map((child:any,i:number)=><button key={child.target+"-"+i} type="button" role="menuitem" onClick={()=>{setOpenNav(null);goNavTarget(child.target);}}>{child.label}</button>)}
              </div>}
            </div>;
          })}
        </nav>
      </header>
      {mobileMenuOpen&&<div className="epp-mobile-menu-drawer"><div className="epp-mobile-menu-head"><strong>ExamPDF Pro Menu</strong><button type="button" aria-label="Close menu" onClick={()=>setMobileMenuOpen(false)}><X size={18}/></button></div>{desktopNavItems.map((item:any)=><div key={item.id} className="epp-mobile-menu-group"><button type="button" onClick={()=>{if(navChildren(item).length){setOpenNav(openNav===item.id?null:item.id);}else{setMobileMenuOpen(false);goNavTarget(item.target);}}}>{item.label}<ChevronRight size={15}/></button>{openNav===item.id&&navChildren(item).map((child:any,i:number)=><button type="button" className="epp-mobile-menu-child" key={item.id+"-"+i} onClick={()=>{setMobileMenuOpen(false);setOpenNav(null);goNavTarget(child.target);}}>{child.label}</button>)}</div>)}</div>}

      {routeSearch ? <StoreListing sectionKey="" initialSearch={decodeURIComponent(routeSearch)} onOpen={slug=>{window.location.hash="#/pdf/"+encodeURIComponent(slug);window.location.reload();}} onAdd={p=>add({id:p.id,title:p.title,slug:p.slug,selling_price:p.price,original_price:p.original_price,cover_url:p.cover_url,is_demo:p.is_demo} as Product)} onBuy={p=>buy({id:p.id,title:p.title,slug:p.slug,selling_price:p.price,original_price:p.original_price,cover_url:p.cover_url,is_demo:p.is_demo} as Product)}/> : routeCategory ? <StoreListing key={routeCategory} sectionKey="" initialCategory={decodeURIComponent(routeCategory)} initialCategoryLabel={displayCats.find((c:any)=>(c.slug||c.id)===decodeURIComponent(routeCategory))?.name||"Exam PDFs"} demoProducts={products.filter((p:any)=>{const c=displayCats.find((x:any)=>(x.slug||x.id)===decodeURIComponent(routeCategory));const label=String(c?.name||routeCategory).toLowerCase(),slug=decodeURIComponent(routeCategory).replace(/-/g," ").toLowerCase(),text=[p.title,p.exam_name,...(p.tags||[])].filter(Boolean).join(" ").toLowerCase();return !!p.is_demo&&(p.category_id===c?.id||text.includes(label)||text.includes(slug));})} onOpen={slug=>{window.location.hash="#/pdf/"+encodeURIComponent(slug);window.location.reload();}} onAdd={p=>add({id:p.id,title:p.title,slug:p.slug,selling_price:p.price,original_price:p.original_price,cover_url:p.cover_url,is_demo:p.is_demo} as Product)} onBuy={p=>buy({id:p.id,title:p.title,slug:p.slug,selling_price:p.price,original_price:p.original_price,cover_url:p.cover_url,is_demo:p.is_demo} as Product)}/> : routePage ? (()=>{const page=(site.pages?.items||[]).find((x:any)=>x.id===decodeURIComponent(routePage))||DEFAULT_PAGES.find((x:any)=>x.id===decodeURIComponent(routePage));return <main className="epp-listing mx-auto min-h-[60vh] max-w-[900px] px-4 py-8"><button className="mb-4 text-xs font-bold text-blue-700" onClick={()=>{window.location.hash="";window.location.reload();}}>← Home</button><h1 className="mb-4 text-2xl font-black">{page?.label||"Information"}</h1><div className="whitespace-pre-line text-sm leading-7 text-slate-700">{page?.content?.trim()?page.content:"Information will be updated soon."}</div></main>;})() : routeExams ? <main className="epp-listing mx-auto min-h-[60vh] max-w-[1100px] px-4 py-8"><button className="mb-3 text-xs font-bold text-blue-700" onClick={()=>{window.location.hash="";window.location.reload();}}>← Home</button><h1 className="mb-5 text-2xl font-black">All WB Exams</h1><div className="epp-all-exams-grid grid grid-cols-2 gap-3 md:grid-cols-5">{displayCats.map((c:any,i:number)=><button key={c.id} className="epp-exam-tile" onClick={()=>{window.location.hash="#/category/"+encodeURIComponent(c.slug||c.id);window.location.reload();}}>{c.image_url?<img src={c.image_url} alt=""/>:<span className="epp-exam-emoji">{["🏛️","👮","📘","🎓","🚆"][i%5]}</span>}<span><strong>{cn(c)}</strong><small>{c.description||"Exam PDFs & Mock Tests"}</small></span></button>)}</div></main> : routeContent ? <ContentListing typeKey={decodeURIComponent(routeContent)}/> : routeSection ? <StoreListing sectionKey={decodeURIComponent(routeSection)==="all"?"":decodeURIComponent(routeSection)} onOpen={slug=>{window.location.hash="#/pdf/"+encodeURIComponent(slug);window.location.reload();}} onAdd={p=>add({id:p.id,title:p.title,slug:p.slug,selling_price:p.price,original_price:p.original_price,cover_url:p.cover_url,is_demo:p.is_demo} as Product)} onBuy={p=>buy({id:p.id,title:p.title,slug:p.slug,selling_price:p.price,original_price:p.original_price,cover_url:p.cover_url,is_demo:p.is_demo} as Product)}/> : routeSlug ? (loaded ? <><PdfPage p={routePdf} category={routePdf ? (() => { const c = displayCats.find((x) => x.id === routePdf.category_id); return c ? cn(c) : undefined; })() : undefined} owned={!!routePdf && owned.includes(routePdf.id)} brand={site.brand?.title || "ExamPDF Pro"} onBuy={() => routePdf && buy(routePdf)} onAdd={() => routePdf && add(routePdf)} onDownload={() => routePdf && download(routePdf)} onPreview={() => routePdf && setModal({ t: "preview", p: routePdf })} />{routePdf&&<ProductRecommendations categorySlug={displayCats.find((x)=>x.id===routePdf.category_id)?.slug} currentId={routePdf.id}/>}</> : <p className="py-16 text-center text-white/60">{t("common.loading")}</p>) : <>
      <div className="epp-hero-layout mx-auto grid max-w-[1240px] items-stretch gap-3 px-3">
        <div className="epp-hero-main min-w-0">
          <HeroSlideshow
            defaultHero={<WbcsCampaignSlide/>}
            pdfBookHero={<PdfBookCampaignSlide book={site.book}/>}
          />
        </div>
      </div>

      <ExamUpdatesPanel visibility={H.section_devices?.exam_updates} say={say}/>

      <div className="epp-trust mx-auto flex max-w-[1100px] flex-wrap justify-center gap-2 px-4 pt-2">{(site.trust?.items || ["100% Exam Focused","Updated Content","Instant Download","Affordable Price"]).map((x: string, i: number) => [x, i] as const).filter(([x]) => x).map(([x, i]) => <span key={i}>{dyn("trust." + i, x, ("trust." + (i + 1)) as Key)}</span>)}</div>
      <section id="secs" className={"epp-popular mx-auto max-w-[1240px] px-3 pt-4"+(H.section_devices?.popular_exams?.desktop===false?" epp-hide-desktop":"")+(H.section_devices?.popular_exams?.mobile===false?" epp-hide-mobile":"")}>
        <div className="epp-section-bar"><div><span className="epp-section-emoji">🏆</span><div><h2>{dyn("sec.popular", T.popular_title, "sec.popular")==="Popular"?"Popular Exams":dyn("sec.popular", T.popular_title, "sec.popular")}</h2><p>Choose your West Bengal exam</p></div></div><button onClick={()=>{window.location.hash="#/exams";window.location.reload();}}>View All Exams <ChevronRight size={15}/></button></div>
        <div className="epp-exam-grid">
          {displayCats.slice(0,5).map((c,i) => <button key={c.id} onClick={() => {window.location.hash="#/category/"+encodeURIComponent(c.slug||c.id);window.location.reload();}} className="epp-exam-tile">
            {c.image_url ? <img src={c.image_url} alt="" /> : <span className="epp-exam-emoji">{["🏛️","👮","📘","🎓","🚂","📋","📚","🛡️"][i%8]}</span>}
            <span><strong>{cn(c)}</strong><small>{c.description||["West Bengal Civil Services","Constable & SI","Class 10","Class 12","NTPC / Group D"][i%5]}</small></span><ChevronRight size={16}/>
          </button>)}
        </div>
      </section>

      {filtering ? (shown.length ? Sec(t("sec.results"), shown) : <p className="py-10 text-center text-white/60">{t("sec.nothing")}</p>) : <>
        {regularHomeSections}
        <div className="epp-combo-mock-grid">{comboHomeSection}<ContentHomeSections visibility={H.section_devices||{}} placement="mock_test"/></div>
        <ContentHomeSections visibility={H.section_devices||{}} placement="resources"/>
        <div className="epp-home-bottom-grid"><ContentHomeSections visibility={H.section_devices||{}} placement="other"/>{!T.reviews_hidden && <div className={"epp-home-reviews"+(H.section_devices?.student_reviews?.desktop===false?" epp-hide-desktop":"")+(H.section_devices?.student_reviews?.mobile===false?" epp-hide-mobile":"")}><ReviewsSection T={T} reviews={reviews} products={prods} onWrite={() => (user ? setModal({ t: "review" }) : setModal({ t: "auth" }))} /></div>}</div>
        {products.length === 0 && loaded && <p className="py-10 text-center text-white/60">{t("sec.empty")}</p>}</>}
      </>}


<footer className="site-footer mt-10 border-t border-gold/30 px-4 pt-8 text-sm text-white/60 max-md:pb-14">
        {(() => {
          const go = (c: string | null, query?: string) => { if (routeSlug) { history.replaceState(null, "", location.pathname + location.search); location.reload(); return; } setCat(c); if (query !== undefined) setQ(query); document.getElementById("secs")?.scrollIntoView({ behavior: "smooth" }); };
          const cl = "block py-1 text-left hover:text-gold";
          // Footer list is pinned to the original six links (UPSC, SSC, Railway, Banking, NEET, WBCS), independent of the chip order.
          const footPick = (re: RegExp) => cats.find((c) => re.test(String(c.name || "")));
          const footCats: any[] = [
            footPick(/^upsc$/i) || DEFAULT_CATS[0], footPick(/^ssc/i) || DEFAULT_CATS[1], footPick(/^railway/i) || DEFAULT_CATS[2],
            footPick(/^banking/i) || DEFAULT_CATS[3], footPick(/^neet$/i) || { ...DEFAULT_CATS[4], search: "NEET" }, footPick(/^wbcs$/i) || DEFAULT_CATS[6],
          ];
          const pages = (site.pages?.items ?? DEFAULT_PAGES).filter((x: any) => x.show !== false);
          const pk = (id: string) => (("page." + id) in en ? ("page." + id) : undefined) as Key | undefined;
          const PageLinks = ({ g }: { g: string }) => <>{pages.filter((x: any) => x.group === g).map((x: any) => /^https?:\/\//.test(x.url || "")
            ? <a key={x.id} href={x.url} target="_blank" rel="noopener noreferrer" className={cl}>{dyn(`page.${x.id}.label`, x.label, pk(x.id))}</a>
            : <button key={x.id} className={cl} onClick={() => setModal({ t: "page", page: x })}>{dyn(`page.${x.id}.label`, x.label, pk(x.id))}</button>)}</>;
          return <div className="mx-auto grid max-w-[1100px] grid-cols-2 gap-6 pb-6 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1.2fr]">
            <div className="col-span-2 md:col-span-1">
              <p className="epp-footer-brand flex items-center gap-2 text-lg font-black"><BrandLogoMark className="epp-footer-brand-mark"/><span>{site.brand?.title || <><b>ExamPDF</b><em> Pro</em></>}</span></p>
              <p className="mt-1 text-xs text-white/50">{dyn("brand.tagline", site.brand?.tagline || "Dream Big... Prepare Better...", "brand.tagline")}</p>
              <p className="mt-3 max-w-[230px] text-xs leading-5">{dyn("foot.about", F.support || en["foot.about"], "foot.about")}</p>
              {F.logo_url && <img src={F.logo_url} alt="" className="my-2 h-8" />}
              <SocialIcons site={site} />
            </div>
            <div><p className="mb-2 font-bold text-gold">{dyn("foot.quick", F.quick_title || en["foot.quick"], "foot.quick")}</p>
              <button className={cl} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>{t("common.home")}</button>
              <button className={cl} onClick={() => go(null)}>{t("foot.allpdfs")}</button><button className={cl} onClick={() => go(null)}>{t("foot.popular")}</button><PageLinks g="quick" />
              <button className={cl} onClick={() => setModal({ t: "affiliate" })}>{t("foot.affiliate")}</button><button className={cl} onClick={() => { window.location.hash = "affiliate"; window.location.reload(); }}>{t("foot.affdash")}</button><PushToggle cl={cl} say={say} /></div>
            <div><p className="mb-2 font-bold text-gold">{dyn("foot.cats", F.cats_title || en["foot.cats"], "foot.cats")}</p>{footCats.map((c: any) => <button key={c.id} className={cl} onClick={() => (c.search ? go(null, c.search) : go(c.id))}>{String(c.name).replace(/ CGL| IBPS|\s*\(All India\)/g, "")}</button>)}</div>
            <div><p className="mb-2 font-bold text-gold">{dyn("foot.support", F.support_title || en["foot.support"], "foot.support")}</p>
              {site.contact?.email ? <a className={cl} href={`mailto:${site.contact.email}`}><Mail className="mr-2 inline h-4 w-4" />{t("foot.contact")}</a> : <span className={cl}><Mail className="mr-2 inline h-4 w-4" />{t("foot.contact")}</span>}
              <PageLinks g="support" />
              {(site.contact?.email || site.contact?.phone) && <p className="mt-2 text-xs text-white/50">{site.contact?.email}{site.contact?.email && site.contact?.phone ? " • " : ""}{site.contact?.phone}</p>}</div>
            {F.newsletter_visible!==false && <div><p className="mb-2 font-bold text-gold">{F.newsletter_title||"Subscribe for Updates"}</p><p className="mb-2 text-xs text-white/55">{F.newsletter_text||"Get new exam alerts and PDF updates."}</p><form onSubmit={subscribeNewsletter} className="space-y-2"><input type="email" required maxLength={254} className="input w-full !py-2 text-sm" placeholder="Enter your email" value={newsletterEmail} onChange={e=>setNewsletterEmail(e.target.value)}/><button type="submit" disabled={newsletterBusy} className="btn-gold w-full !py-2">{newsletterBusy?"Subscribing…":"Subscribe"}</button></form></div>}
            <div><p className="mb-2 font-bold text-gold">{dyn("foot.legal", F.legal_title || en["foot.legal"], "foot.legal")}</p>
              <PageLinks g="legal" />
              {F.show_language !== false && <><p className="mb-1 mt-4 flex items-center gap-2 font-bold text-gold"><Languages className="h-4 w-4" />{t("common.language")}</p>
              <select className="input !py-2 text-sm" value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t("common.language")}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></>}</div>
          </div>;
        })()}
        <div className="-mx-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/20 px-4 py-4 text-xs">
          <span>{F.copyright ? dyn("foot.copyright.custom", F.copyright) : t("foot.copyright", { year: new Date().getFullYear(), name: site.brand?.title || "ExamPDF Pro" })}</span>
          <span><ShieldCheck className="mr-1 inline h-4 w-4 text-gold" />{F.secure_text === undefined ? t("foot.secure") : dyn("foot.secure", F.secure_text, "foot.secure")}</span>
        </div>
      </footer>
      <div className="epp-mobile-nav-spacer" aria-hidden="true"/>
      <nav className="epp-mobile-bottom-nav" aria-label="Mobile navigation">
        {mobileNavItems.map((it:any)=> <button key={it.id} className={activeMobileNav===it.target?"active":""} onClick={()=>{setActiveMobileNav(it.target);
          if(it.target==="home"){setCat(null);setQ("");window.scrollTo({top:0,behavior:"smooth"});}
          else if(it.target==="books"){document.getElementById("products")?.scrollIntoView({behavior:"smooth"});}
          else if(it.target==="mock_test")document.querySelector(".type-mock_test")?.scrollIntoView({behavior:"smooth"});
          else if(it.target==="updates")document.querySelector(".epp-updates-panel")?.scrollIntoView({behavior:"smooth"});
          else if(it.target==="account")setModal({t:user?"account":"auth"});
        }}><span>{it.id==="home"?<Home size={19}/>:it.id==="books"?<BookOpen size={19}/>:it.id==="mock_test"?<ClipboardCheck size={19}/>:it.id==="updates"?<Bell size={19}/>:<User size={19}/>}</span><b>{it.label}</b></button>)}
      </nav>
      {cart.length > 0 && <div className="h-20" />}

      {m?.t === "preview" && pp && <Preview p={pp} brand={site.brand?.title || "ExamPDF Pro"} cat={(() => { const c = displayCats.find((x) => x.id === pp.category_id); return c ? cn(c) : undefined; })()} url={pp.preview_enabled && pp.preview_pdf_path ? pub("pdf-previews", pp.preview_pdf_path) : ""}
        owned={owned.includes(pp.id)} onClose={() => setModal(null)} onBuy={() => buy(pp)} onAdd={() => add(pp)} inCart={cart.includes(pp.id)} onViewCart={() => setModal({ t: "cart" })} onDownload={() => download(pp)} />}
      {m?.t === "review" && user && <ReviewModal user={user} products={prods} say={say} onClose={() => setModal(null)} />}
      {m?.t === "page" && m.page && <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/80 p-3" onClick={() => setModal(null)}><div className="card max-h-[88vh] w-full max-w-2xl overflow-y-auto bg-navy p-5" onClick={(e) => e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold text-gold">{dyn(`page.${m.page.id}.label`, m.page.label, (("page." + m.page.id) in en ? "page." + m.page.id : undefined) as Key | undefined)}</h2><button onClick={() => setModal(null)} aria-label={t("common.close")}><X /></button></div><div className="whitespace-pre-line text-sm leading-7 text-white/80">{m.page.content?.trim() ? dyn(`page.${m.page.id}.content`, m.page.content) : t("page.soon")}</div></div></div>}
      {m?.t === "cart" && <CartPage items={cartItems} saved={savedIds.map((id) => prods.find((p) => p.id === id)).filter((p): p is Product => !!p && !owned.includes(p.id))}
        catName={(p) => { const c = displayCats.find((x) => x.id === p.category_id); return c ? cn(c) : t("card.cat"); }}
        onRemove={(id) => setCart(cart.filter((x) => x !== id))} onSave={saveLater} onRestore={restoreSaved} onRemoveSaved={(id) => setSavedIds((s) => s.filter((x) => x !== id))}
        onCheckout={() => setModal(user ? { t: "checkout" } : { t: "auth" })} onClose={() => setModal(null)} />}
      {m?.t === "affiliate" && <Suspense fallback={null}><AffiliateApply onClose={() => setModal(null)} say={say} /></Suspense>}
      {m?.t === "auth" && <Auth onClose={() => setModal(null)} onDone={() => setModal(m.p || cart.length ? { t: "checkout", p: m.p } : null)} />}
      {m?.t === "checkout" && user && <Checkout items={m.existing ? [] : m.p ? [m.p] : cartItems} existing={m.existing} user={user} say={say} onClose={() => setModal(null)} onOrders={() => setModal({ t: "account" })}
        onDone={() => { if (!m.p && !m.existing) setCart([]); }} />}
      {m?.t === "account" && user && <Account user={user} say={say} onClose={() => setModal(null)} onPay={(o) => setModal({ t: "checkout", existing: o })} />}
      <Suspense fallback={null}><PasswordRecovery /></Suspense>
      <CallWidget phone={site.contact?.phone} hide={!!modal} />
      {toast && <div className="fixed bottom-24 left-1/2 z-[95] -translate-x-1/2 w-max max-w-[92vw] rounded-2xl text-center text-sm bg-gold lg:bottom-4 px-4 py-2 font-semibold text-navy shadow-xl">{toast}</div>}
    </div>
  );
}


export default function App(){
  const [route,setRoute]=useState(window.location.hash);
  useEffect(()=>{const update=()=>setRoute(window.location.hash);window.addEventListener("hashchange",update);return()=>window.removeEventListener("hashchange",update);},[]);
  const legacy = route==="#admin"||route==="#affiliate"||/^#\/(pdf|section|content|category|page|search)\//.test(route);
  return legacy ? <LegacyApp/> : <FinalFrontend/>;
}
