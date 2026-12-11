import { useEffect, useState } from "react";
import { Save, Smartphone, Tag } from "lucide-react";
import { supabase } from "./lib/supabase";

const sectionIds=["popular_exams","featured","latest","best_selling","offers","offer_banner","combo","exam_updates","mock_tests","question_bank","previous_papers","syllabus","blog","free_material","student_reviews"];
const sectionLabels:any={popular_exams:"Popular Exams",featured:"Featured PDFs",latest:"Latest PDFs",best_selling:"Best Selling",offers:"Special Offers",offer_banner:"Discount Banner",combo:"Combo Offers",exam_updates:"Exam Updates",mock_tests:"Online Mock Test",question_bank:"Question Bank",previous_papers:"Previous Year Papers",syllabus:"Syllabus & Exam Pattern",blog:"Blog",free_material:"Free Study Material",student_reviews:"Student Reviews"};
const defaults:any={section_devices:Object.fromEntries(sectionIds.map(id=>[id,{desktop:true,mobile:true}])),offer:{visible:false,badge:"Special Discount",title:"Flat 70% OFF",subtitle:"Limited Time Offer!",button:"Grab Now",link:"#/section/offers",discount_pct:70,start_at:"",end_at:""},mobile_nav:{items:[
 {id:"home",label:"Home",visible:true,target:"home"},
 {id:"books",label:"Books",visible:true,target:"books"},
 {id:"mock_test",label:"Mock Test",visible:true,target:"mock_test"},
 {id:"updates",label:"Updates",visible:true,target:"updates"},
 {id:"account",label:"Account",visible:true,target:"account"}
]}};
const input="admin-input w-full rounded-lg border border-white/15 bg-[#08142e] px-3 py-2 text-sm text-white";
export default function AdminHomepageUI({say,canEdit=true}:{say:(s:string)=>void;canEdit?:boolean}){
 const [value,setValue]=useState<any>(defaults),[busy,setBusy]=useState(false),[customSections,setCustomSections]=useState<any[]>([]);
 useEffect(()=>{let live=true;Promise.all([supabase.from("website_settings").select("value").eq("key","homepage_ui").maybeSingle(),supabase.from("store_sections").select("key,title").order("home_order")]).then(([settings,sections])=>{if(!live)return;if(!settings.error&&settings.data?.value)setValue((v:any)=>({...defaults,...settings.data!.value,offer:{...defaults.offer,...settings.data!.value.offer},mobile_nav:{...defaults.mobile_nav,...settings.data!.value.mobile_nav}}));if(!sections.error)setCustomSections((sections.data||[]) as any[]);});return()=>{live=false;};},[]);
 const setOffer=(key:string,v:any)=>setValue((x:any)=>({...x,offer:{...x.offer,[key]:v}}));
 const setItem=(i:number,key:string,v:any)=>setValue((x:any)=>({...x,mobile_nav:{...x.mobile_nav,items:x.mobile_nav.items.map((it:any,j:number)=>j===i?{...it,[key]:v}:it)}}));
 const moveItem=(i:number,dir:-1|1)=>setValue((x:any)=>{const items=[...(x.mobile_nav?.items||defaults.mobile_nav.items)],j=i+dir;if(j<0||j>=items.length)return x;[items[i],items[j]]=[items[j],items[i]];return {...x,mobile_nav:{...x.mobile_nav,items}};});
 const setSection=(id:string,device:string,v:boolean)=>setValue((x:any)=>({...x,section_devices:{...defaults.section_devices,...x.section_devices,[id]:{...defaults.section_devices[id],...(x.section_devices?.[id]||{}),[device]:v}}}));
 const sectionRows=[...sectionIds.map(id=>({id,label:sectionLabels[id]})),...customSections.filter(x=>!sectionIds.includes(x.key)).map(x=>({id:x.key,label:x.title}))];
 const save=async()=>{if(!canEdit)return;setBusy(true);const {error}=await supabase.from("website_settings").upsert({key:"homepage_ui",value},{onConflict:"key"});setBusy(false);say(error?"Homepage settings save হয়নি: "+error.message:"Homepage UI settings সংরক্ষিত হয়েছে ✓");};
 return <section className="space-y-4">
  <div><h2 className="text-2xl font-black">Homepage UI Management</h2><p className="text-xs text-white/55">Reference Homepage-এর Offer Banner ও Mobile Bottom Navigation এখান থেকে নিয়ন্ত্রণ করুন।</p></div>
  <fieldset disabled={!canEdit} className="admin-panel space-y-3 p-4">
   <h3 className="flex items-center gap-2 font-bold text-gold"><Tag size={17}/> Special Offer Banner</h3>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!value.offer?.visible} onChange={e=>setOffer("visible",e.target.checked)}/> Show offer banner</label>
   <div className="grid gap-3 sm:grid-cols-2">
    <label><span className="mb-1 block text-xs text-white/60">Badge text</span><input className={input} value={value.offer?.badge||""} onChange={e=>setOffer("badge",e.target.value)}/></label>
    <label><span className="mb-1 block text-xs text-white/60">Main heading</span><input className={input} value={value.offer?.title||""} onChange={e=>setOffer("title",e.target.value)}/></label>
    <label><span className="mb-1 block text-xs text-white/60">Subtitle</span><input className={input} value={value.offer?.subtitle||""} onChange={e=>setOffer("subtitle",e.target.value)}/></label>
    <label><span className="mb-1 block text-xs text-white/60">Button text</span><input className={input} value={value.offer?.button||""} onChange={e=>setOffer("button",e.target.value)}/></label>
    <label className="sm:col-span-2"><span className="mb-1 block text-xs text-white/60">Button link</span><input className={input} value={value.offer?.link||""} onChange={e=>setOffer("link",e.target.value)} placeholder="#/section/offers or https://..."/></label>
    <label><span className="mb-1 block text-xs text-white/60">Discount percentage</span><input type="number" min="0" max="100" className={input} value={value.offer?.discount_pct??70} onChange={e=>setOffer("discount_pct",e.target.value)}/></label>
    <label><span className="mb-1 block text-xs text-white/60">Offer starts at (optional)</span><input type="datetime-local" className={input} value={value.offer?.start_at||""} onChange={e=>setOffer("start_at",e.target.value)}/></label>
    <label><span className="mb-1 block text-xs text-white/60">Offer ends at (optional)</span><input type="datetime-local" className={input} value={value.offer?.end_at||""} onChange={e=>setOffer("end_at",e.target.value)}/></label>
   </div>
  </fieldset>
  <fieldset disabled={!canEdit} className="admin-panel p-4">
   <h3 className="mb-3 flex items-center gap-2 font-bold text-gold"><Smartphone size={17}/> Mobile Bottom Navigation</h3>
   <p className="mb-3 text-xs text-white/45">Menu label, visibility ও নির্দিষ্ট Homepage destination নিয়ন্ত্রণ করুন।</p>
   <div className="space-y-3">{(value.mobile_nav?.items||defaults.mobile_nav.items).map((it:any,i:number)=><div key={it.id} className="grid items-end gap-2 rounded-lg border border-white/10 p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
    <label><span className="mb-1 block text-xs text-white/60">Menu label</span><input className={input} value={it.label} onChange={e=>setItem(i,"label",e.target.value)}/></label>
    <label><span className="mb-1 block text-xs text-white/60">Destination</span><select className={input} value={it.target} onChange={e=>setItem(i,"target",e.target.value)}><option value="home">Homepage</option><option value="books">PDF Books</option><option value="mock_test">Mock Test</option><option value="updates">Exam Updates</option><option value="account">Account</option></select></label>
    <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={it.visible!==false} onChange={e=>setItem(i,"visible",e.target.checked)}/> Visible</label>
    <div className="flex items-center gap-1 pb-1"><button type="button" disabled={!i||!canEdit} className="rounded border border-white/15 px-2 py-1 text-xs disabled:opacity-30" onClick={()=>moveItem(i,-1)} aria-label="Move menu up">↑</button><button type="button" disabled={i===(value.mobile_nav?.items||defaults.mobile_nav.items).length-1||!canEdit} className="rounded border border-white/15 px-2 py-1 text-xs disabled:opacity-30" onClick={()=>moveItem(i,1)} aria-label="Move menu down">↓</button></div>
   </div>)}</div>
  </fieldset>
  <fieldset disabled={!canEdit} className="admin-panel p-4">
   <h3 className="mb-2 font-bold text-gold">Desktop / Mobile Section Visibility</h3>
   <p className="mb-3 text-xs text-white/45">প্রতিটি Homepage Section Desktop ও Mobile-এ আলাদাভাবে Show/Hide করুন। Section-এর order ও product limit Section Store থেকে নিয়ন্ত্রণ হবে।</p>
   <div className="grid gap-2 sm:grid-cols-2">{sectionRows.map(row=><div key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2">
    <strong className="text-xs">{row.label}</strong><div className="flex gap-3 text-xs"><label className="flex items-center gap-1"><input type="checkbox" checked={value.section_devices?.[row.id]?.desktop!==false} onChange={e=>setSection(row.id,"desktop",e.target.checked)}/> Desktop</label><label className="flex items-center gap-1"><input type="checkbox" checked={value.section_devices?.[row.id]?.mobile!==false} onChange={e=>setSection(row.id,"mobile",e.target.checked)}/> Mobile</label></div>
   </div>)}</div>
  </fieldset>  <button className="btn-gold" disabled={!canEdit||busy} onClick={()=>void save()}><Save size={15} className="mr-1 inline"/>{busy?"Saving…":"Save Homepage UI"}</button>
 </section>;
}
