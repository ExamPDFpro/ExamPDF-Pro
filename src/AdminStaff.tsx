import { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { useT } from './i18n';

const input = 'w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm';
const label = 'mb-1 block text-xs text-white/60';
type Permission={key:string;label:string;grp:string;sort_order:number};
type Grant={view:boolean;edit:boolean;delete:boolean;publish:boolean};
const empty:Grant={view:false,edit:false,delete:false,publish:false};
const actions:(keyof Grant)[]=['view','edit','delete','publish'];
const actionLabel:Record<keyof Grant,string>={view:'View',edit:'Edit',delete:'Delete',publish:'Publish'};

export default function AdminStaff({ say, myId }: { say: (s: string) => void; myId: string }) {
  const t=useT();
  const [people,setPeople]=useState<any[]>([]),[email,setEmail]=useState(''),[role,setRole]=useState('subadmin');
  const [factors,setFactors]=useState<any[]>([]),[enr,setEnr]=useState<any>(null),[code,setCode]=useState('');
  const [catalog,setCatalog]=useState<Permission[]>([]),[selected,setSelected]=useState(''),[grants,setGrants]=useState<Record<string,Grant>>({});
  const [isSuper,setIsSuper]=useState(false),[canManage,setCanManage]=useState(false),[saving,setSaving]=useState(false);
  const loadP=async()=>{
    const {data,error}=await supabase.rpc('staff_people');
    if(error){say('Staff list লোড হয়নি: '+error.message);return;}
    const list=(data||[]) as any[];setPeople(list);
    if(!selected){const first=list.find(p=>p.id!==myId);if(first)setSelected(first.id);}
    else if(!list.some(p=>p.id===selected))setSelected(list.find(p=>p.id!==myId)?.id||'');
  };
  const loadMeta=async()=>{
    const [me,cat]=await Promise.all([supabase.rpc('my_permissions'),supabase.from('permission_catalog').select('key,label,grp,sort_order').order('sort_order')]);
    if(me.error)say(me.error.message);
    setIsSuper(!!me.data?.is_super);
    setCanManage(!!me.data?.is_super||(!me.data?.restricted&&me.data?.role==='admin'));
    setCatalog((cat.data||[]) as Permission[]);
  };
  const loadGrants=async(target:string)=>{
    if(!target||!canManage)return;
    const {data,error}=await supabase.rpc('list_staff_permissions',{p_target:target});
    if(error){say('Permission list লোড হয়নি: '+error.message);return;}
    const next:Record<string,Grant>={};
    for(const x of (data||[]) as any[])next[x.perm]={view:!!x.view,edit:!!x.edit,delete:!!x.delete,publish:!!x.publish};
    setGrants(next);
  };
  useEffect(()=>{void loadMeta();void loadP();void loadF();},[]);
  useEffect(()=>{if(selected&&canManage)void loadGrants(selected);},[selected,canManage]);
  const loadF=async()=>{const {data}=await supabase.auth.mfa.listFactors();setFactors((data?.totp||[]).filter((f:any)=>f.status==='verified'));};
  const apply=async()=>{
    const {error}=await supabase.rpc('admin_set_role',{p_email:email.trim(),p_role:role});
    if(error){say(error.message);return;}
    say('Staff role আপডেট হয়েছে।');setEmail('');await loadP();
  };
  const saveGrant=async(key:string)=>{
    if(!selected||!canManage)return;
    const g=grants[key]||empty;setSaving(true);
    const {error}=await supabase.rpc('admin_set_permission',{p_target:selected,p_perm:key,p_view:g.view,p_edit:g.edit,p_delete:g.delete,p_publish:g.publish});
    setSaving(false);
    if(error){say('Permission সংরক্ষণ হয়নি: '+error.message);return;}
    say('Permission সংরক্ষিত হয়েছে।');
  };
  const revokeAll=async()=>{
    if(!selected||!canManage||!window.confirm('এই Staff-এর সব Permission প্রত্যাহার করবেন?'))return;
    const {error}=await supabase.rpc('admin_revoke_all_permissions',{p_target:selected});
    if(error)say(error.message);else{setGrants({});say('সব Permission প্রত্যাহার হয়েছে।');}
  };
  const toggleDisabled=async(p:any)=>{if(p.id===myId)return;const {error}=await supabase.from('profiles').update({is_disabled:!p.is_disabled}).eq('id',p.id);if(error)say(error.message);else{say(p.is_disabled?'Staff account চালু হয়েছে।':'Staff account বন্ধ হয়েছে।');await loadP();}};
  const setFlags=async(p:any,superFlag:boolean,restricted:boolean)=>{
    const {error}=await supabase.rpc('super_set_admin_flags',{p_target:p.id,p_super:superFlag,p_restricted:restricted});
    if(error)say(error.message);else{say('Admin status আপডেট হয়েছে।');await loadP();}
  };
  const start=async()=>{const {data,error}=await supabase.auth.mfa.enroll({factorType:'totp'});if(error){say(error.message);return;}setEnr(data);};
  const verify=async()=>{const ch=await supabase.auth.mfa.challenge({factorId:enr.id});if(ch.error){say(t('ad.mfa.bad'));return;}const v=await supabase.auth.mfa.verify({factorId:enr.id,challengeId:ch.data.id,code:code.trim()});if(v.error){say(t('ad.mfa.bad'));return;}setEnr(null);setCode('');say(t('ad.mfa.enabled'));loadF();};
  const off=async()=>{if(!window.confirm(t('ad.confirm')))return;const {error}=await supabase.auth.mfa.unenroll({factorId:factors[0].id});if(error)say(error.message);else{say(t('ad.mfa.disabled'));loadF();}};
  const on=factors.length>0;
  const grouped=useMemo(()=>catalog.reduce((a,p)=>{(a[p.grp]??=[]).push(p);return a;},{} as Record<string,Permission[]>),[catalog]);
  return <>
    <h2 className="mb-4 text-2xl font-black">{t('ad.tab.staff')}</h2>
    <div className="admin-panel mb-4 p-4"><h3 className="mb-1 font-bold text-gold">{t('ad.mfa.title')}</h3><p className="mb-3 text-xs text-white/55">{t('ad.mfa.help')}</p>
      <p className={`mb-3 text-sm ${on?'text-green-300':'text-gold'}`}>{on?t('ad.mfa.on'):t('ad.mfa.off')}</p>
      {!on&&!enr&&<><p className="mb-3 text-xs text-white/60">{t('ad.mfa.warn')}</p><button className="btn-gold" onClick={start}>{t('ad.mfa.enable')}</button></>}
      {enr&&<div className="max-w-sm"><p className="mb-2 text-sm">{t('ad.mfa.scan')}</p><img src={enr.totp.qr_code} alt="QR" className="mb-2 h-44 w-44 rounded bg-white p-1"/><p className="mb-1 text-xs text-white/55">{t('ad.mfa.secret')}</p><p className="mb-3 select-all break-all rounded bg-white/5 p-2 font-mono text-xs">{enr.totp.secret}</p><input className={input} inputMode="numeric" maxLength={6} placeholder={t('ad.mfa.code')} value={code} onChange={e=>setCode(e.target.value.replace(/\\D/g,''))}/><button className="btn-gold mt-3" disabled={code.length!==6} onClick={verify}>{t('ad.mfa.confirm')}</button></div>}
      {on&&<button className="btn-blue" onClick={off}>{t('ad.mfa.turnoff')}</button>}
    </div>
    {canManage&&<div className="admin-panel mb-4 p-4"><h3 className="mb-1 font-bold text-gold">Staff & Role Management</h3><p className="mb-3 text-xs text-white/55">শুধু আগে থেকে Sign up করা account-এর role পরিবর্তন করা যাবে।</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]"><label><span className={label}>{t('ad.st.email')}</span><input className={input} type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label><span className={label}>{t('ad.st.role')}</span><select className={input} value={role} onChange={e=>setRole(e.target.value)}>{['subadmin','admin','customer'].map(r=><option key={r} value={r}>{t(`ad.st.r.${r}` as any)}</option>)}</select></label>
      <button className="btn-gold self-end" disabled={!email.trim()} onClick={apply}>{t('ad.st.apply')}</button></div>
      <div className="mt-4 space-y-2">{people.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-3 text-sm">
        <button className="text-left" onClick={()=>setSelected(p.id)}><b>{p.email}</b><span className="ml-2 text-xs text-gold">{p.role}{p.is_super?' · Super Admin':''}{p.admin_restricted?' · Restricted':''}</span>{p.is_disabled&&<span className="ml-2 text-xs text-red-300">Disabled</span>}</button>
        <div className="flex flex-wrap gap-2">{canManage&&p.id!==myId&&<button className="btn-blue !py-1" onClick={()=>void toggleDisabled(p)}>{p.is_disabled?'Enable Staff':'Disable Staff'}</button>}{p.role==='admin'&&isSuper&&p.id!==myId&&<><button className="btn-blue !py-1" onClick={()=>setFlags(p,!p.is_super,p.admin_restricted)}>{p.is_super?'Remove Super Admin':'Make Super Admin'}</button><button className="btn-blue !py-1" onClick={()=>setFlags(p,p.is_super,!p.admin_restricted)}>{p.admin_restricted?'Unrestrict':'Restrict'}</button></>}</div>
      </div>)}</div>
    </div>}
    {canManage&&<div className="admin-panel p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-gold">Role-based Permission Matrix</h3><p className="text-xs text-white/50">প্রতিটি Staff-এর View, Edit, Delete ও Publish আলাদাভাবে নির্ধারণ করুন।</p></div><button className="btn-blue !py-1.5" disabled={!selected} onClick={revokeAll}>Revoke All</button></div>
      <label className="mb-3 block"><span className={label}>Staff নির্বাচন করুন</span><select className={input} value={selected} onChange={e=>setSelected(e.target.value)}>{people.filter(p=>p.id!==myId).map(p=><option key={p.id} value={p.id}>{p.email} · {p.role}</option>)}</select></label>
      {Object.entries(grouped).map(([grp,items])=><div key={grp} className="mb-4 overflow-x-auto"><h4 className="mb-2 text-sm font-bold text-white/80">{grp}</h4><table className="w-full min-w-[560px] text-sm"><thead className="text-xs text-white/50"><tr><th className="py-2 text-left">Permission</th>{actions.map(a=><th key={a} className="px-2 py-2">{actionLabel[a]}</th>)}<th className="px-2">Save</th></tr></thead><tbody>{items.map(p=>{const g=grants[p.key]||empty;return <tr key={p.key} className="border-t border-white/10"><td className="py-2 pr-3"><b>{p.label}</b><p className="text-[10px] text-white/40">{p.key}</p></td>{actions.map(a=><td key={a} className="px-2 text-center"><input aria-label={p.label+' '+a} type="checkbox" checked={!!g[a]} disabled={saving||(!isSuper&&a!=='view'&&!((grants[p.key]||empty).view))} onChange={e=>setGrants(s=>({...s,[p.key]:{...(s[p.key]||empty),[a]:e.target.checked}}))}/></td>)}<td className="px-2"><button className="btn-gold !px-2 !py-1 text-xs" disabled={saving} onClick={()=>void saveGrant(p.key)}>Save</button></td></tr>})}</tbody></table></div>)}
    </div>}
  </>;
}
