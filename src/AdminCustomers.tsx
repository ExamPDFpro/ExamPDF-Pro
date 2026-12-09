import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

type Customer = { id:string; email:string|null; created_at:string; is_disabled:boolean; orders:number; purchases:number };
const input = 'w-full rounded-lg border border-white/15 bg-[#08142e] px-3 py-2 text-sm text-white outline-none focus:border-gold';
export default function AdminCustomers({ say, canEdit=true }: { say:(s:string)=>void; canEdit?:boolean }) {
  const [rows,setRows]=useState<Customer[]>([]),[search,setSearch]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(0),[total,setTotal]=useState(0),[busy,setBusy]=useState(false);
  const pageSize=20;
  const load=async()=>{
    setBusy(true);
    const {data,error}=await supabase.rpc('staff_customer_list',{p_search:query||null,p_limit:pageSize,p_offset:page*pageSize});
    setBusy(false);
    if(error){say('Customer তালিকা লোড হয়নি: '+error.message);return;}
    const result=data||{};
    setRows((result.rows||[]) as Customer[]);
    setTotal(Number(result.total||0));
  };
  useEffect(()=>{void load();},[query,page]);
  const runSearch=(e:React.FormEvent)=>{e.preventDefault();setPage(0);setQuery(search.trim());};
  const toggle=async(c:Customer)=>{
    if(!canEdit)return;
    const {error}=await supabase.rpc('staff_set_customer_disabled',{p_user:c.id,p_disabled:!c.is_disabled});
    if(error){say('Customer status পরিবর্তন হয়নি: '+error.message);return;}
    say(c.is_disabled?'Customer account চালু হয়েছে।':'Customer account বন্ধ হয়েছে।');
    await load();
  };
  const pages=Math.max(1,Math.ceil(total/pageSize));
  return <section>
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-2xl font-black">Customer Management</h2><p className="text-xs text-white/55">Search, pagination এবং customer account চালু/বন্ধ করুন।</p></div>
      <span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/60">মোট Customer: {total.toLocaleString('en-IN')}</span>
    </div>
    <form onSubmit={runSearch} className="admin-panel mb-4 flex flex-wrap gap-2 p-3">
      <input className={input+' min-w-[220px] flex-1'} type="search" placeholder="Email দিয়ে Customer খুঁজুন…" value={search} onChange={e=>setSearch(e.target.value)}/>
      <button className="btn-gold" type="submit">Search</button>
      <button className="btn-blue" type="button" onClick={()=>{setSearch('');setPage(0);setQuery('');}}>Reset</button>
    </form>
    <div className="admin-panel overflow-hidden">
      {busy?<p className="p-6 text-center text-sm text-white/60">Loading…</p>:rows.length===0?<p className="p-6 text-center text-sm text-white/60">কোনো Customer পাওয়া যায়নি।</p>:
      <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
        <thead className="bg-white/5 text-xs text-white/55"><tr><th className="p-3">Customer</th><th className="p-3">Joined</th><th className="p-3">Orders</th><th className="p-3">PDFs</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
        <tbody>{rows.map(c=><tr key={c.id} className="border-t border-white/10">
          <td className="p-3 font-semibold">{c.email||'—'}</td><td className="p-3 text-xs text-white/60">{c.created_at?new Date(c.created_at).toLocaleDateString('en-IN'):'—'}</td>
          <td className="p-3 tabular-nums">{c.orders}</td><td className="p-3 tabular-nums">{c.purchases}</td>
          <td className="p-3"><span className={c.is_disabled?'text-red-300':'text-emerald-300'}>{c.is_disabled?'Disabled':'Active'}</span></td>
          <td className="p-3">{canEdit?<button disabled={busy} onClick={()=>void toggle(c)} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs">{c.is_disabled?'Enable':'Disable'}</button>:<span className="text-xs text-white/40">View only</span>}</td>
        </tr>)}</tbody>
      </table></div>}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white/55">
      <span>Page {Math.min(page+1,pages)} / {pages}</span>
      <div className="flex gap-2"><button className="btn-blue !py-1.5" disabled={page===0||busy} onClick={()=>setPage(p=>Math.max(0,p-1))}>Previous</button><button className="btn-blue !py-1.5" disabled={page+1>=pages||busy} onClick={()=>setPage(p=>p+1)}>Next</button></div>
    </div>
  </section>;
}
