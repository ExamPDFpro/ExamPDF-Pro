import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

type Slide={id:string;slide_type:'new_design'|'pdf_book'|'image';title:string|null;subtitle:string|null;image_desktop_url:string|null;image_mobile_url:string|null;button_text:string|null;button_url:string|null;open_in_new_tab:boolean;position:number;is_active:boolean;seconds:number|null;starts_at:string|null;ends_at:string|null};
const input='w-full rounded-lg border border-white/15 bg-[#08142e] px-3 py-2 text-sm text-white';
const empty=()=>({slide_type:'image' as const,title:'',subtitle:'',image_desktop_url:'',image_mobile_url:'',button_text:'',button_url:'',open_in_new_tab:false,is_active:true,seconds:null as number|null});
export default function AdminHeroSlides({say,canEdit=true,canDelete=true}:{say:(s:string)=>void;canEdit?:boolean;canDelete?:boolean}){
 const [slides,setSlides]=useState<Slide[]>([]),[form,setForm]=useState<any>(empty()),[editing,setEditing]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const [settings,setSettings]=useState<any>({autoplay:true,seconds:5,pause_on_hover:true,show_arrows:true,show_dots:true,loop:true});
 const [desktop,setDesktop]=useState<File|null>(null),[mobile,setMobile]=useState<File|null>(null);
 const load=async()=>{
  const [s,w]=await Promise.all([supabase.from('hero_slides').select('*').order('position').order('created_at'),supabase.from('website_settings').select('value').eq('key','hero_slider').maybeSingle()]);
  if(s.error){say('Hero slides লোড হয়নি: '+s.error.message);return;}
  setSlides((s.data||[]) as Slide[]);if(w.data?.value)setSettings((x:any)=>({...x,...w.data.value}));
 };
 useEffect(()=>{void load();},[]);
 const upload=async(file:File,kind:string)=>{
  const ext=(file.name.split('.').pop()||'webp').replace(/[^a-z0-9]/gi,'').toLowerCase();
  const path='hero/'+Date.now()+'-'+kind+'.'+ext;
  const {error}=await supabase.storage.from('covers').upload(path,file,{upsert:false,contentType:file.type||'image/webp'});
  if(error)throw error;
  return supabase.storage.from('covers').getPublicUrl(path).data.publicUrl;
 };
 const save=async(e:React.FormEvent)=>{
  e.preventDefault();if(!canEdit)return;setBusy(true);
  try{
   const row:any={...form};
   if(desktop)row.image_desktop_url=await upload(desktop,'desktop');
   if(mobile)row.image_mobile_url=await upload(mobile,'mobile');
   for(const k of ['title','subtitle','button_text','button_url','image_desktop_url','image_mobile_url'])row[k]=row[k]?.trim()||null;
   if(!row.title&&!row.image_desktop_url){say('Slide-এর Title অথবা Desktop Image দিন।');setBusy(false);return;}
   if(editing){const {error}=await supabase.from('hero_slides').update(row).eq('id',editing);if(error)throw error;}
   else {const {error}=await supabase.from('hero_slides').insert({...row,position:slides.length+1});if(error)throw error;}
   say('Hero slide সংরক্ষিত হয়েছে।');setForm(empty());setEditing(null);setDesktop(null);setMobile(null);await load();
  }catch(err:any){say('Slide সংরক্ষণ হয়নি: '+(err?.message||'Unknown error'));}finally{setBusy(false);}
 };
 const edit=(s:Slide)=>{setEditing(s.id);setForm({...s});setDesktop(null);setMobile(null);window.scrollTo({top:0,behavior:'smooth'});};
 const move=async(index:number,delta:number)=>{
  const next=[...slides],j=index+delta;if(j<0||j>=next.length)return;
  [next[index],next[j]]=[next[j],next[index]];
  const ids=next.map(x=>x.id);const {error}=await supabase.rpc('admin_reorder_hero_slides',{p_ids:ids});
  if(error)say('Slide order বদলানো যায়নি: '+error.message);else await load();
 };
 const toggle=async(s:Slide)=>{const {error}=await supabase.from('hero_slides').update({is_active:!s.is_active}).eq('id',s.id);if(error)say(error.message);else await load();};
 const remove=async(s:Slide)=>{if(!canDelete||s.slide_type!=='image'||!window.confirm('এই Hero Slide মুছবেন?'))return;const {error}=await supabase.from('hero_slides').delete().eq('id',s.id);if(error)say(error.message);else{say('Slide মুছে ফেলা হয়েছে।');await load();}};
 const saveSettings=async()=>{const {error}=await supabase.from('website_settings').upsert({key:'hero_slider',value:settings},{onConflict:'key'});if(error)say('Slider settings সংরক্ষণ হয়নি: '+error.message);else say('Slider timing ও settings সংরক্ষিত হয়েছে।');};
 const field=(name:string,value:any)=>setForm((s:any)=>({...s,[name]:value}));
 return <section>
  <div className="mb-4"><h2 className="text-2xl font-black">Hero Slideshow Management</h2><p className="text-xs text-white/55">শুধু Hero Banner slide হবে। Homepage-এর অন্য কোনো section বা design পরিবর্তন হবে না।</p></div>
  <div className="admin-panel mb-4 p-4"><h3 className="mb-3 font-bold text-gold">Slider Timing & Behaviour</h3><div className="grid gap-3 sm:grid-cols-2">
   <label><span className="mb-1 block text-xs text-white/60">Slide duration</span><select className={input} disabled={!canEdit} value={settings.seconds} onChange={e=>setSettings((s:any)=>({...s,seconds:Number(e.target.value)}))}>{[1,2,3,5,8,10].map(n=><option key={n} value={n}>{n} seconds</option>)}</select></label>
   <label><span className="mb-1 block text-xs text-white/60">Custom duration (1–120 sec)</span><input className={input} disabled={!canEdit} type="number" min="1" max="120" step="0.5" value={settings.seconds} onChange={e=>setSettings((s:any)=>({...s,seconds:Number(e.target.value)}))}/></label>
  </div><div className="mt-3 flex flex-wrap gap-4 text-sm">{[['autoplay','Auto play'],['pause_on_hover','Pause on hover'],['show_arrows','Show arrows'],['show_dots','Show dots'],['loop','Loop slides']].map(([k,t])=><label key={k} className="flex items-center gap-2"><input type="checkbox" disabled={!canEdit} checked={!!settings[k]} onChange={e=>setSettings((s:any)=>({...s,[k]:e.target.checked}))}/>{t}</label>)}</div><button className="btn-gold mt-4" disabled={!canEdit} onClick={()=>void saveSettings()}>Save Slider Settings</button></div>
  <form onSubmit={save} className="admin-panel mb-4 space-y-3 p-4"><fieldset disabled={!canEdit} className="contents"><div className="flex items-center justify-between"><h3 className="font-bold text-gold">{editing?'Edit Slide':'Add New Slide'}</h3>{editing&&<button type="button" className="btn-blue !py-1" onClick={()=>{setEditing(null);setForm(empty());setDesktop(null);setMobile(null);}}>Cancel</button>}</div>
   <div className="grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs text-white/60">Slide type</span><select className={input} value={form.slide_type} disabled={!!editing&&form.slide_type!=='image'} onChange={e=>field('slide_type',e.target.value)}><option value="image">Admin image slide</option><option value="new_design">Built-in: Approved New Hero</option><option value="pdf_book">Built-in: PDF Book Hero</option></select></label><label><span className="mb-1 block text-xs text-white/60">Slide title</span><input className={input} maxLength={120} value={form.title||''} onChange={e=>field('title',e.target.value)}/></label></div>
   <label className="block"><span className="mb-1 block text-xs text-white/60">Subtitle</span><textarea className={input} rows={2} maxLength={240} value={form.subtitle||''} onChange={e=>field('subtitle',e.target.value)}/></label>
   <div className="grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs text-white/60">Desktop image upload</span><input className={input} type="file" accept="image/*" onChange={e=>setDesktop(e.target.files?.[0]||null)}/><input className={input+' mt-2'} placeholder="Or desktop image URL" value={form.image_desktop_url||''} onChange={e=>field('image_desktop_url',e.target.value)}/></label><label><span className="mb-1 block text-xs text-white/60">Mobile image upload (optional)</span><input className={input} type="file" accept="image/*" onChange={e=>setMobile(e.target.files?.[0]||null)}/><input className={input+' mt-2'} placeholder="Or mobile image URL" value={form.image_mobile_url||''} onChange={e=>field('image_mobile_url',e.target.value)}/></label></div>
   <div className="grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs text-white/60">Button text</span><input className={input} maxLength={40} value={form.button_text||''} onChange={e=>field('button_text',e.target.value)}/></label><label><span className="mb-1 block text-xs text-white/60">Button URL</span><input className={input} placeholder="/section/example or https://" value={form.button_url||''} onChange={e=>field('button_url',e.target.value)}/></label></div>
   <div className="grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs text-white/60">Override duration (optional)</span><input className={input} type="number" min="1" max="120" step="0.5" value={form.seconds??''} onChange={e=>field('seconds',e.target.value===''?null:Number(e.target.value))}/></label><label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" checked={!!form.open_in_new_tab} onChange={e=>field('open_in_new_tab',e.target.checked)}/> Open button in new tab</label></div>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.is_active} onChange={e=>field('is_active',e.target.checked)}/> Slide active</label>
   <button className="btn-gold" disabled={busy||!canEdit}>{busy?'Saving…':editing?'Save Changes':'Add Slide'}</button></fieldset>
  </form>
  <div className="admin-panel overflow-hidden"><div className="border-b border-white/10 p-3 font-bold">Slides ({slides.length})</div>{slides.map((s,i)=><div key={s.id} className="flex flex-wrap items-center gap-3 border-b border-white/10 p-3 last:border-0"><div className="h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-white/5">{s.image_desktop_url&&<img src={s.image_desktop_url} alt="" className="h-full w-full object-cover"/>}</div><div className="min-w-[160px] flex-1"><p className="font-semibold">{s.title||s.slide_type}</p><p className="text-[11px] text-white/45">{s.slide_type} · {s.seconds||settings.seconds}s · {s.is_active?'Active':'Disabled'}</p></div><div className="flex flex-wrap gap-1"><button className="btn-blue !px-2 !py-1" disabled={!canEdit||i===0} onClick={()=>void move(i,-1)}>↑</button><button className="btn-blue !px-2 !py-1" disabled={!canEdit||i===slides.length-1} onClick={()=>void move(i,1)}>↓</button><button className="btn-blue !px-2 !py-1" disabled={!canEdit} onClick={()=>void toggle(s)}>{s.is_active?'Disable':'Enable'}</button><button className="btn-blue !px-2 !py-1" disabled={!canEdit} onClick={()=>edit(s)}>Edit</button>{s.slide_type==='image'&&<button className="rounded-lg border border-red-400/30 px-2 py-1 text-xs text-red-300" disabled={!canDelete} onClick={()=>void remove(s)}>Delete</button>}</div></div>)}</div>
 </section>;
}
