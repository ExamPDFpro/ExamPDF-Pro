import { useEffect, useState } from "react";
import { BookOpenCheck, ClipboardCheck, FileText, GraduationCap, Newspaper, ScrollText, Sparkles } from "lucide-react";
import BookCover from "./BookCover";
import { supabase } from "./lib/supabase";

type TypeRow={key:string;label:string;plural_label:string;description:string|null;home_limit:number;sort_order:number};
type Item={id:string;type_key:string;title:string;slug:string;summary:string|null;cover_url:string|null;file_url:string|null;external_url:string|null;data:Record<string,any>;is_demo?:boolean};
type Placement="all"|"mock_test"|"resources"|"other";
const icons:Record<string,any>={mock_test:ClipboardCheck,question_bank:BookOpenCheck,previous_paper:FileText,syllabus:GraduationCap,free_material:Sparkles,blog:Newspaper};
const themes:Record<string,string>={mock_test:"blue",question_bank:"green",previous_paper:"orange",syllabus:"cyan",free_material:"emerald",blog:"violet"};
export default function ContentHomeSections({visibility={},placement="all"}:{visibility?:Record<string,{desktop?:boolean;mobile?:boolean}>;placement?:Placement}){
 const [groups,setGroups]=useState<{type:TypeRow;items:Item[]}[]>([]);
 useEffect(()=>{let live=true;(async()=>{
  const [t,i]=await Promise.all([
   supabase.from("content_types").select("key,label,plural_label,description,home_limit,sort_order").eq("is_active",true).order("sort_order"),
   supabase.from("content_items").select("id,type_key,title,slug,summary,cover_url,file_url,external_url,data,is_demo").eq("status","published").order("is_featured",{ascending:false}).order("sort_order").order("published_at",{ascending:false}).limit(200)
  ]);
  if(!live||t.error||i.error)return;
  setGroups((t.data||[]).filter((type:any)=>type.key!=="exam_update").map((type:any)=>({type,items:(i.data||[]).filter((x:any)=>x.type_key===type.key).slice(0,type.home_limit>0?type.home_limit:undefined)})).filter(x=>x.items.length));
 })();return()=>{live=false;};},[]);
 const mock=groups.filter(g=>g.type.key==="mock_test");
 const resources=groups.filter(g=>["question_bank","previous_paper","syllabus","free_material"].includes(g.type.key));
 const blogs=groups.filter(g=>g.type.key==="blog");
 const other=groups.filter(g=>!["mock_test","question_bank","previous_paper","syllabus","free_material","blog"].includes(g.type.key));
 const coverHue:Record<string,number>={mock_test:218,question_bank:145,previous_paper:28,syllabus:272,free_material:165,blog:205};
 const card=(type:TypeRow,item:Item)=> <a key={item.id} href={item.external_url||("#/content/"+type.key)} target={item.external_url?"_blank":undefined} rel={item.external_url?"noopener noreferrer":undefined} className="epp-content-item">
  {item.cover_url?<div className="epp-content-cover"><img src={item.cover_url} alt="" loading="lazy"/></div>:<div className="epp-content-cover"><BookCover title={item.title} category={type.label} hue={coverHue[type.key]||218} ready="EXAM READY"/></div>}
  <span className="epp-content-item-copy"><strong>{item.title}</strong>{item.is_demo&&<small className="epp-demo-label">DEMO PREVIEW</small>}{item.summary&&<small>{item.summary}</small>}<em>{type.key==="mock_test"?"Explore Test":type.key==="question_bank"?"Practice Now":type.key==="previous_paper"?"View Paper":type.key==="syllabus"?"View Details":"Read More"} →</em></span>
 </a>;
 const render=(g:{type:TypeRow;items:Item[]})=>{const Icon=icons[g.type.key]||ScrollText;return <section key={g.type.key} className={"epp-content-section epp-content-"+(themes[g.type.key]||"blue")+" type-"+g.type.key+(visibility[g.type.key]?.desktop===false?" epp-hide-desktop":"")+(visibility[g.type.key]?.mobile===false?" epp-hide-mobile":"")}>
  <div className="epp-content-section-head"><span><Icon size={21}/></span><div><h2>{g.type.label}</h2>{g.type.description&&<p>{g.type.description}</p>}</div><a href={"#/content/"+g.type.key}>View All →</a></div>
  <div className="epp-content-items">{g.items.map(x=>card(g.type,x))}</div>
 </section>;};
 if(placement==="mock_test")return <div className="epp-content-home epp-content-mock-only">{mock.map(render)}</div>;
 if(placement==="resources")return <div className="epp-content-home epp-content-resources-only"><div className="epp-resource-feature-grid">{resources.map(render)}</div></div>;
 if(placement==="other")return <div className="epp-content-home epp-content-other-only">{other.map(render)}{blogs.map(render)}</div>;
 return <div className="epp-content-home mx-auto max-w-[1240px] px-3"><div className="epp-content-feature-grid">{mock.map(render)}{resources.map(render)}</div>{other.map(render)}{blogs.map(render)}</div>;
}
