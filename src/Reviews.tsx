import { useState } from 'react';
import { Star, X } from 'lucide-react';
import { supabase, type Product } from './lib/supabase';
import { useT, dyn, en, type Key } from './i18n';
import { LEGACY_DEFAULTS } from './lib/defaults';
export const Stars = ({ n, size = 16 }: { n: number; size?: number }) => <span className="inline-flex gap-0.5" aria-label={`${n} star`}>{[1, 2, 3, 4, 5].map(i => <Star key={i} size={size} className={i <= n ? 'fill-gold text-gold' : 'text-white/25'} />)}</span>;
const txt = (key: string, v: string | undefined, tkey: Key) => dyn(key, !v || LEGACY_DEFAULTS.has(v) ? en[tkey] : v, tkey);
function ReviewCard({review,productTitle}:{review:any;productTitle?:string}) {
  const [expanded,setExpanded]=useState(false);
  const comment=String(review.comment||'');
  return <div className="rv-card card bg-white/[.04] p-4"><Stars n={review.rating}/><p className="mt-2 text-sm leading-6 text-white/85" style={expanded?undefined:{display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:4,overflow:'hidden'}}>“{comment}”</p>{comment.length>0&&<button type="button" className="mt-1 text-xs font-bold text-blue-600 underline" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Less':'More'}</button>}<div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs"><b className="text-gold">{review.author_name}</b>{productTitle&&<span className="truncate text-white/50">{productTitle}</span>}</div></div>;
}
export function ReviewsSection({ T, reviews, products, onWrite }: { T: any; reviews: any[]; products: Product[]; onWrite: () => void }) {
  useT(); const sub = txt('rev.sub', T.reviews_sub, 'rev.sub');
  return <section id="reviews" className="mx-auto max-w-[1100px] px-4 py-8">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="exam-section-title text-xl font-black">{txt('rev.title', T.reviews_title, 'rev.title')}</h2>{sub && <p className="mt-1 text-sm text-white/60">{sub}</p>}</div><button className="btn-gold" onClick={onWrite}>{txt('rev.button', T.reviews_button, 'rev.button')}</button></div>
    {reviews.length === 0 ? <p className="rounded-xl border border-white/10 bg-white/[.03] p-6 text-center text-sm text-white/60">{txt('rev.empty', T.reviews_empty, 'rev.empty')}</p> :
      reviews.length >= 4 ? <ReviewSlider reviews={reviews} products={products} /> :
      <div className="grid gap-4 md:grid-cols-3">{reviews.map(r => { const pd = products.find(p => p.id === r.product_id); return <ReviewCard key={r.id} review={r} productTitle={pd?.title}/>; })}</div>}
  </section>;
}
/** 4 or more reviews: a slow right-to-left slider. Pauses on hover and while touched. Fewer than 4 keep the original static grid. */
function ReviewSlider({ reviews, products }: { reviews: any[]; products: Product[] }) {
  const [hold, setHold] = useState(false);
  const card = (r: any, k: string) => { const pd = products.find(p => p.id === r.product_id); return <ReviewCard key={k} review={r} productTitle={pd?.title}/>; };
  return <div className="rv-marquee" onTouchStart={() => setHold(true)} onTouchEnd={() => setHold(false)} onTouchCancel={() => setHold(false)}>
    <div className={`rv-track${hold ? ' rv-hold' : ''}`} style={{ animationDuration: `${Math.max(24, reviews.length * 7)}s` }}>
      {reviews.map(r => card(r, r.id))}
      <div className="contents" aria-hidden="true">{reviews.map(r => card(r, 'c' + r.id))}</div>
    </div></div>;
}
export function ReviewModal({ user, products, say, onClose }: { user: any; products: Product[]; say: (s: string) => void; onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState((user?.email || '').split('@')[0]), [rating, setRating] = useState(5), [text, setText] = useState(''), [pid, setPid] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (text.trim().length < 3) { say(t('rev.short')); return; } setBusy(true);
    const { error } = await supabase.from('reviews').insert({ user_id: user.id, author_name: name.trim().slice(0, 60) || 'Student', rating, comment: text.trim(), product_id: pid || null });
    setBusy(false);
    if (error) { say(/row-level security|policy/i.test(error.message) ? t('rev.limit') : t('err.generic')); return; }
    say(t('rev.thanks')); onClose();
  }
  return <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/80 p-3"><form onSubmit={submit} className="card w-full max-w-md bg-navy p-5">
    <div className="mb-4 flex items-center justify-between"><div><span className="text-xs uppercase tracking-widest text-gold">{t('rev.feedback')}</span><h2 className="text-xl font-bold">{t('rev.modal')}</h2></div><button type="button" onClick={onClose} aria-label={t('common.close')}><X /></button></div>
    <label className="mb-3 block text-sm">{t('rev.name')}<input required maxLength={60} value={name} onChange={e => setName(e.target.value)} className="input mt-1" /></label>
    <div className="mb-3 text-sm">{t('rev.rating')}<div className="mt-1 flex gap-1">{[1, 2, 3, 4, 5].map(i => <button type="button" key={i} onClick={() => setRating(i)} aria-label={`${i} star`}><Star size={28} className={i <= rating ? 'fill-gold text-gold' : 'text-white/25'} /></button>)}</div></div>
    <label className="mb-3 block text-sm">{t('rev.pdf')}<select value={pid} onChange={e => setPid(e.target.value)} className="input mt-1"><option value="">{t('rev.nopdf')}</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    <label className="block text-sm">{t('rev.text')}<textarea required minLength={3} maxLength={1000} rows={4} value={text} onChange={e => setText(e.target.value)} className="input mt-1" placeholder={t('rev.ph')} /></label>
    <button disabled={busy} className="btn-gold mt-4 w-full">{busy ? t('rev.submitting') : t('rev.submit')}</button>
    <p className="mt-2 text-center text-[11px] text-white/45">{t('rev.note')}</p></form></div>;
}
