import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from './lib/supabase';
import { PoliceCampaignSlide, IcdsCampaignSlide, ComboCampaignSlide } from './HeroCampaignSlides';
type Slide={id:string;slide_type:string;title:string|null;subtitle:string|null;image_desktop_url:string|null;image_mobile_url:string|null;button_text:string|null;button_url:string|null;open_in_new_tab:boolean;seconds:number|null};
export default function HeroSlideshow({defaultHero,pdfBookHero}:{defaultHero:ReactNode;pdfBookHero:ReactNode}){
 const [slides,setSlides]=useState<Slide[]>([]),[settings,setSettings]=useState<any>({autoplay:true,seconds:5,pause_on_hover:true,show_arrows:true,show_dots:true,loop:true}),[index,setIndex]=useState(0),[paused,setPaused]=useState(false);
 useEffect(()=>{let alive=true;(async()=>{const [s,w]=await Promise.all([supabase.from('hero_slides').select('id,slide_type,title,subtitle,image_desktop_url,image_mobile_url,button_text,button_url,open_in_new_tab,seconds').eq('is_active',true).order('position').order('created_at'),supabase.from('website_settings').select('value').eq('key','hero_slider').maybeSingle()]);if(!alive)return;if(!s.error)setSlides((s.data||[]) as Slide[]);if(w.data?.value)setSettings((x:any)=>({...x,...w.data.value}));})();return()=>{alive=false;};},[]);
 const builtins:Slide[]=[
  {id:'__fallback-new-design',slide_type:'new_design',title:null,subtitle:null,image_desktop_url:null,image_mobile_url:null,button_text:null,button_url:null,open_in_new_tab:false,seconds:null},
  {id:'__fallback-pdf-book',slide_type:'pdf_book',title:null,subtitle:null,image_desktop_url:null,image_mobile_url:null,button_text:null,button_url:null,open_in_new_tab:false,seconds:null},
  {id:'__campaign-police',slide_type:'police_campaign',title:'WB Police & Kolkata Police',subtitle:'Recruitment preparation',image_desktop_url:null,image_mobile_url:null,button_text:null,button_url:null,open_in_new_tab:false,seconds:5},
  {id:'__campaign-icds',slide_type:'icds_campaign',title:'ICDS & WBSSC',subtitle:'West Bengal state recruitment exams',image_desktop_url:null,image_mobile_url:null,button_text:null,button_url:null,open_in_new_tab:false,seconds:5},
  {id:'__campaign-combo',slide_type:'combo_campaign',title:'PDF Combo Offer',subtitle:'Exam preparation resources',image_desktop_url:null,image_mobile_url:null,button_text:null,button_url:null,open_in_new_tab:false,seconds:5}
 ];
 const referenceSlide=slides.find(s=>s.slide_type==='new_design')||builtins[0];
 const configuredSlides=slides.filter(s=>s.id!==referenceSlide.id);
 const missing=builtins.filter(b=>b.slide_type!=='new_design'&&!configuredSlides.some(s=>s.slide_type===b.slide_type)).slice(0,Math.max(0,5-configuredSlides.length));
 const effectiveSlides=[referenceSlide,...configuredSlides,...missing].slice(0,5);
 const count=effectiveSlides.length;
 const current=effectiveSlides[index];
 useEffect(()=>{setIndex(0);},[count]);
 useEffect(()=>{if(!settings.autoplay||paused||count<2)return;const ms=Math.max(1,Number(current?.seconds||settings.seconds||5))*1000;const timer=window.setTimeout(()=>setIndex(i=>settings.loop?(i+1)%count:Math.min(i+1,count-1)),ms);return()=>window.clearTimeout(timer);},[index,count,settings,paused,current]);
 const go=(n:number)=>setIndex(i=>{const next=i+n;if(settings.loop)return (next+count)%count;return Math.max(0,Math.min(count-1,next));});
 if(!count)return <>{defaultHero}</>;
 const active=effectiveSlides[index];
 let content:ReactNode;
 if(active.slide_type==='new_design')content=defaultHero;
 else if(active.slide_type==='pdf_book')content=pdfBookHero;
 else if(active.slide_type==='police_campaign')content=<PoliceCampaignSlide/>;
 else if(active.slide_type==='icds_campaign')content=<IcdsCampaignSlide/>;
 else if(active.slide_type==='combo_campaign')content=<ComboCampaignSlide/>;
 else content=<section className="exam-hero relative isolate flex min-h-[300px] items-center overflow-hidden bg-gradient-to-br from-royal/40 via-navy to-navy px-4 py-8 md:min-h-[390px] md:py-12">
  {active.image_desktop_url&&<picture className="absolute inset-0 -z-10"><source media="(max-width: 767px)" srcSet={active.image_mobile_url||active.image_desktop_url}/><img src={active.image_desktop_url} alt="" className="h-full w-full object-cover"/></picture>}
  <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#07132c]/90 via-[#07132c]/65 to-[#07132c]/25"/>
  <div className="mx-auto w-full max-w-[1100px]"><div className="max-w-2xl">{active.title&&<h2 className="text-3xl font-black md:text-5xl">{active.title}</h2>}{active.subtitle&&<p className="mt-3 text-sm leading-7 text-white/80 md:text-lg">{active.subtitle}</p>}{active.button_text&&active.button_url&&<a href={active.button_url} target={active.open_in_new_tab?'_blank':undefined} rel={active.open_in_new_tab?'noopener noreferrer':undefined} className="btn-gold mt-5 inline-block">{active.button_text}</a>}</div></div>
 </section>;
 return <div data-active-slide={active.slide_type} data-slide-index={index} onMouseEnter={()=>settings.pause_on_hover&&setPaused(true)} onMouseLeave={()=>setPaused(false)} className="relative">
  {content}
  {count>1&&settings.show_arrows&&<><button type="button" aria-label="Previous hero slide" onClick={()=>go(-1)} className="absolute left-2 top-1/2 z-20 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full border border-white/50 bg-[#062b70]/65 text-white shadow-lg backdrop-blur md:left-4"><ChevronLeft size={22}/></button><button type="button" aria-label="Next hero slide" onClick={()=>go(1)} className="absolute right-2 top-1/2 z-20 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full border border-white/50 bg-[#062b70]/65 text-white shadow-lg backdrop-blur md:right-4"><ChevronRight size={22}/></button></>}
  {count>1&&settings.show_dots&&<div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-2">{effectiveSlides.map((s,i)=><button key={s.id} type="button" aria-label={'Go to hero slide '+(i+1)} onClick={()=>setIndex(i)} className={'h-2.5 rounded-full border border-white/60 transition-all '+(i===index?'w-7 bg-gold':'w-2.5 bg-white/50')}/>)}</div>}
 </div>;
}
