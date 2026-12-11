import { useEffect, useState } from "react";
import { Bell, CalendarDays, ChevronRight } from "lucide-react";
import { supabase } from "./lib/supabase";

type UpdateItem = { id:string; title:string; summary:string|null; slug:string; external_url:string|null; data:Record<string,any>; published_at:string|null; is_demo?:boolean };
export default function ExamUpdatesPanel({visibility}:{visibility?:{desktop?:boolean;mobile?:boolean}}) {
  const [items,setItems] = useState<UpdateItem[]>([]);
  useEffect(() => {
    let live = true;
    supabase.from("content_items").select("id,title,summary,slug,external_url,data,published_at,is_demo")
      .eq("type_key","exam_update").eq("status","published")
      .order("is_featured",{ascending:false}).order("sort_order").order("published_at",{ascending:false}).limit(6)
      .then(({data,error}) => { if(live && !error) setItems((data||[]) as UpdateItem[]); });
    return () => { live=false; };
  },[]);
  return <aside className={"epp-updates-panel"+(visibility?.desktop===false?" epp-hide-desktop":"")+(visibility?.mobile===false?" epp-hide-mobile":"")} aria-label="Latest exam updates">
    <div className="epp-updates-head"><span><Bell size={17}/> Exam Updates</span><a href="#/content/exam_update">View All <ChevronRight size={14}/></a></div>
    <div className="epp-updates-list">
      {items.length ? items.map((item,i)=><a key={item.id} href={item.external_url||("#/content/exam_update")} target={item.external_url?"_blank":undefined} rel={item.external_url?"noopener noreferrer":undefined} className="epp-update-row">
        <b className={i===0?"is-new":""}>{i===0?"NEW":String(item.data?.kind||"UPDATE").slice(0,7).toUpperCase()}</b>
        <span><strong>{item.title}</strong>{item.is_demo&&<em>DEMO</em>}<small>{item.data?.important_date ? new Date(item.data.important_date+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : item.summary||"West Bengal exam notification"}</small></span>
      </a>) : <div className="epp-update-empty"><CalendarDays size={22}/><span>New West Bengal exam notifications will appear here.</span></div>}
    </div>
  </aside>;
}
