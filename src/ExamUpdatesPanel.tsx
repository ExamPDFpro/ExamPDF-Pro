import { useEffect, useState } from "react";
import { BellRing, BookOpen, CalendarDays, ChevronRight, Landmark, Megaphone, ShieldCheck, TrainFront } from "lucide-react";
import { supabase } from "./lib/supabase";
import PushToggle from "./PushToggle";

type UpdateItem = { id:string; title:string; summary:string|null; slug:string; external_url:string|null; exam_name?:string|null; data:Record<string,any>; published_at:string|null; is_demo?:boolean; is_featured?:boolean; sort_order?:number };
const dateText=(value?:string|null)=>{if(!value)return "Date TBA";const d=new Date(value.length===10?value+"T00:00:00":value);return Number.isNaN(d.getTime())?"Date TBA":d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});};
const badgeTone=(v:string)=>({important:"important",new:"new",coming:"soon",soon:"soon",update:"update"}[v.toLowerCase()]||"update");
function ExamMark({item}:{item:UpdateItem}){
 const name=String(item.exam_name||item.data?.organisation||item.title).toLowerCase();
 const mark=name.includes("police")?<ShieldCheck/>:name.includes("rail")||name.includes("ntpc")?<TrainFront/>:name.includes("tet")||name.includes("teacher")?<BookOpen/>:name.includes("ssc")?<Landmark/>:<Landmark/>;
 const label=String(item.data?.logo_text||item.exam_name||item.title.split(/\\s+/)[0]).slice(0,13);
 const src=String(item.data?.exam_logo_url||"");
 return <span className="epp-live-exam-mark">{src?<img src={src} alt=""/>:<>{mark}<b>{label}</b></>}</span>;
}
export default function ExamUpdatesPanel({visibility,say}:{visibility?:{desktop?:boolean;mobile?:boolean};say:(s:string)=>void}) {
 const [items,setItems] = useState<UpdateItem[]>([]);
 useEffect(() => {
  let live=true;
  supabase.from("content_items").select("id,title,summary,slug,external_url,exam_name,data,published_at,is_demo,is_featured,sort_order")
   .eq("type_key","exam_update").eq("status","published")
   .order("is_featured",{ascending:false}).order("sort_order").order("published_at",{ascending:false}).limit(5)
   .then(({data,error})=>{if(live&&!error)setItems((data||[]) as UpdateItem[]);});
  return()=>{live=false;};
 },[]);
 const hidden=(visibility?.desktop===false?" epp-hide-desktop":"")+(visibility?.mobile===false?" epp-hide-mobile":"");
 return <section className={"epp-live-exams mx-auto"+hidden} aria-label="Live exam notifications">
  <div className="epp-live-exams-head">
   <div className="epp-live-megaphone"><Megaphone/></div>
   <div className="epp-live-title"><h2><span>Live Exam</span> Notifications</h2><p>Stay Updated with Latest Exam News</p></div>
   <span className="epp-live-pill"><i/>Live</span>
  </div>
  <div className="epp-live-rows">
   {items.length?items.map((item)=>{
    const badge=String(item.data?.badge_label||item.data?.kind||(item.is_featured?"Featured":"Update"));
    const tone=badgeTone(String(item.data?.badge_tone||badge));
    const date=item.data?.important_date||item.published_at;
    const url=item.external_url||item.data?.official_url||"";
    return <a key={item.id} href={url||"#/content/exam_update"} target={url?"_blank":undefined} rel={url?"noopener noreferrer":undefined} className="epp-live-row">
      <ExamMark item={item}/>
      <span className="epp-live-divider"/>
      <span className="epp-live-copy"><strong>{item.title}</strong><span className={"epp-live-status "+tone}>{tone==="important"?"!":tone==="new"?"★":tone==="soon"?"◷":"↻"} {badge}</span><em>{item.summary||item.data?.kind||"Exam notification"}</em>{item.is_demo&&<small className="epp-live-demo">DEMO SAMPLE</small>}</span>
      <span className="epp-live-date"><CalendarDays/>{dateText(date)}</span>
      <span className="epp-live-arrow"><ChevronRight/></span>
    </a>;
   }):<div className="epp-live-empty"><BellRing/><strong>No published exam notifications yet</strong><span>Admin-published notices will appear here.</span></div>}
  </div>
  <div className="epp-live-subscribe">
   <BellRing className="epp-live-subscribe-icon"/>
   <div><strong>Get Instant Updates</strong><span>Turn on Notifications for Exam Alerts</span></div>
   <PushToggle cl="epp-live-subscribe-btn" say={say} onLabel="Subscribe Now" offLabel="Notifications On"/>
  </div>
 </section>;
}
