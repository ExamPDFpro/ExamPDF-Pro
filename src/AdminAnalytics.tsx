import { useEffect,useState } from 'react';
import { supabase } from './lib/supabase';
const iso=(d:Date)=>{const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10);};
const input='rounded-lg border border-white/15 bg-[#08142e] px-3 py-2 text-sm text-white';
const money=(n:any)=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
export default function AdminAnalytics({say}:{say:(s:string)=>void}){
 const today=new Date(),[from,setFrom]=useState(iso(new Date(today.getTime()-29*86400000))),[to,setTo]=useState(iso(today)),[data,setData]=useState<any>(null),[products,setProducts]=useState<any[]>([]),[sales,setSales]=useState<any>(null),[aff,setAff]=useState<any>(null),[busy,setBusy]=useState(false);
 const load=async()=>{
  if(from>to){say('শুরুর তারিখ শেষ তারিখের পরে হতে পারবে না।');return;}
  setBusy(true);
  const [a,p,s,f]=await Promise.all([
   supabase.rpc('admin_traffic_report',{p_from:from,p_to:to}),
   supabase.rpc('admin_product_performance',{p_from:from,p_to:to,p_limit:100,p_offset:0}),
   supabase.rpc('admin_sales_report',{p_from:from,p_to:to}),
   supabase.rpc('admin_affiliate_click_report',{p_from:from,p_to:to})
  ]);
  setBusy(false);
  const err=[a.error,p.error,s.error,f.error].find(Boolean);
  if(err){say('Analytics load হয়নি: '+err.message);return;}
  setData(a.data);setProducts(p.data?.rows||[]);setSales(s.data);setAff(f.data);
 };
 useEffect(()=>{void load();},[]);
 const Box=({title,value,sub}:{title:string;value:any;sub?:string})=><div className="admin-panel p-4"><p className="text-xs text-white/55">{title}</p><p className="mt-1 text-2xl font-black">{value}</p>{sub&&<p className="mt-1 text-xs text-white/45">{sub}</p>}</div>;
 const Table=({title,heads,rows}:{title:string;heads:string[];rows:any[][]})=><div className="admin-panel mb-4 p-4"><h3 className="mb-3 font-bold text-gold">{title}</h3>{rows.length?<div className="overflow-x-auto"><table className="w-full min-w-[500px] text-sm"><thead><tr>{heads.map(h=><th key={h} className="px-2 py-2 text-left text-xs text-white/50">{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i} className="border-t border-white/10">{r.map((v,j)=><td key={j} className="px-2 py-2">{v}</td>)}</tr>)}</tbody></table></div>:<p className="py-3 text-center text-xs text-white/45">এই সময়সীমায় তথ্য নেই।</p>}</div>;
 return <section><div className="mb-4"><h2 className="text-2xl font-black">Visitor & Business Analytics</h2><p className="text-xs text-white/55">Visitor, traffic source, device, product conversion, affiliate click ও আসল sales report.</p></div>
  <div className="admin-panel mb-4 flex flex-wrap items-end gap-3 p-4"><label><span className="mb-1 block text-xs text-white/55">From</span><input className={input} type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label><span className="mb-1 block text-xs text-white/55">To</span><input className={input} type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button className="btn-gold" disabled={busy} onClick={()=>void load()}>{busy?'Loading…':'Apply Filter'}</button></div>
  {busy&&!data?<p className="py-8 text-center text-sm text-white/60">Loading analytics…</p>:data&&<>
   <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Box title="Views" value={data.range_totals?.views||0}/><Box title="Visitors (exact)" value={data.range_unique_visitors_exact||0}/><Box title="Sessions" value={data.range_totals?.sessions||0}/><Box title="Real Orders" value={sales?.totals?.orders||0} sub="Test & staff orders excluded"/></div>
   <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Box title="Revenue" value={money(sales?.totals?.revenue)}/><Box title="Affiliate Clicks" value={aff?.total_clicks||0}/><Box title="Mobile Views" value={data.devices?.mobile||0}/><Box title="Desktop Views" value={data.devices?.desktop||0}/></div>
   <Table title="Traffic Sources" heads={['Source','Views']} rows={Object.entries(data.referrers||{}).map(([k,v])=>[k,Number(v)])}/>
   <Table title="Top Pages" heads={['Page','Views','Visitors']} rows={(data.top_pages||[]).map((x:any)=>[x.path,x.views,x.visitors])}/>
   <Table title="Top Referrer Websites" heads={['Website','Views']} rows={(data.top_referrer_sites||[]).map((x:any)=>[x.host,x.views])}/>
   <Table title="Product Performance" heads={['Product','Views','Affiliate Clicks','Sales','Revenue']} rows={products.map(x=>[x.title,x.views,x.affiliate_clicks,x.sales,money(x.revenue)])}/>
   <Table title="Sales by Day" heads={['Date','Orders','Revenue']} rows={(sales?.daily||[]).map((x:any)=>[String(x.day),x.orders,money(x.revenue)])}/>
   <Table title="Affiliate Clicks by Affiliate" heads={['Affiliate','Clicks','Unique Sessions','Sales']} rows={(aff?.by_affiliate||[]).map((x:any)=>[x.name,x.clicks,x.unique_sessions,x.sales])}/>
   <p className="mb-4 text-xs text-white/40">{data.note||'Counts only tracked traffic.'}</p>
  </>}
 </section>;
}
