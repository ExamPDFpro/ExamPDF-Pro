import { useEffect, useState } from "react";
import { ChevronRight, Gift } from "lucide-react";
type OfferConfig={visible?:boolean;badge?:string;title?:string;subtitle?:string;button?:string;link?:string;discount_pct?:number|string;start_at?:string;end_at?:string};
export default function HomepageOfferBanner({config={},visibility={}}:{config?:OfferConfig;visibility?:{desktop?:boolean;mobile?:boolean}}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id);},[]);
 if(config.visible!==true)return null;
 const start=config.start_at?new Date(config.start_at).getTime():0;
 const end=config.end_at?new Date(config.end_at).getTime():0;
 const waiting=!!start&&now<start;
 const target=waiting?start:end;
 const remaining=target?Math.max(0,target-now):0;
 const days=Math.floor(remaining/86400000),hours=Math.floor(remaining%86400000/3600000),mins=Math.floor(remaining%3600000/60000),secs=Math.floor(remaining%60000/1000);
 const expired=!!end&&now>end;
 const link=config.link||"#/section/offers";
 const className="epp-offer-strip mx-auto max-w-[1240px]"+(visibility.desktop===false?" epp-hide-desktop":"")+(visibility.mobile===false?" epp-hide-mobile":"");
 const title=config.title||(config.discount_pct?"Flat "+config.discount_pct+"% OFF":"Flat 70% OFF");
 return <a className={className} href={link} onClick={e=>{if(link.startsWith("#/")){e.preventDefault();window.location.hash=link;window.location.reload();}}}>
  <span className="epp-offer-badge"><Gift size={14}/>{config.badge||"SPECIAL DISCOUNT"}</span>
  <span className="epp-offer-copy"><strong>{title}</strong><small>{config.subtitle||"Limited Time Offer — Prepare smarter for your next West Bengal exam."}</small></span>
  {target>0&&!expired&&<span className="epp-offer-countdown" aria-label={waiting?"Offer starts in":"Offer ends in"}>{days>0&&<b><strong>{days}</strong><small>Days</small></b>}<b><strong>{String(hours).padStart(2,"0")}</strong><small>Hrs</small></b><b><strong>{String(mins).padStart(2,"0")}</strong><small>Min</small></b><b><strong>{String(secs).padStart(2,"0")}</strong><small>Sec</small></b></span>}
  <span className="epp-offer-cta">{expired?"Offer Ended":config.button||"Grab Now"} <ChevronRight size={17}/></span>
 </a>;
}
