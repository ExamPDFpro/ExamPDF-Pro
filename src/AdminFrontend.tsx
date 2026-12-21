import { Plus, Save, Trash2 } from 'lucide-react';

const input = 'w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm';
const label = 'mb-1 block text-xs text-white/60';

const TEXT_FIELDS: [string, string, string][] = [
  ['topbar_1', 'Top bar - first text', "West Bengal's No.1 Exam PDF Platform"],
  ['topbar_2', 'Top bar - second text', 'Trusted by 10+ Lakh+ Students'],
  ['topbar_3', 'Top bar - third text', '24x7 Support'],
  ['hero_line1', 'Hero heading - line 1', 'Your Success'],
  ['hero_line2', 'Hero heading - line 2 (gold)', 'Our Mission'],
  ['hero_bn', 'Hero Bengali line', ''],
  ['hero_button', 'Hero button text', 'Start Your Preparation'],
  ['planner_title', 'Study Planner heading', 'Study Planner'],
  ['planner_sub', 'Study Planner sub-heading', 'Plan your days before the exam'],
  ['story_kicker', '"How it works" small title', 'How it works'],
  ['story_title', '"How it works" heading', 'From first page to final score'],
  ['newsletter_title', 'Newsletter heading', 'Never miss an exam update'],
  ['newsletter_text', 'Newsletter text', 'Get West Bengal exam notifications, new PDFs and offers in your inbox.'],
  ['footer_about', 'Footer about text', 'Study material, mock tests and previous year papers made for West Bengal students.'],
  ['help_text', 'Footer "Need help?" text', 'Our team answers students 24x7. Message us and we reply fast.'],
  ['copyright', 'Footer copyright line', 'c 2026 ExamPDF Pro. All Rights Reserved.'],
  ['affiliate_label', 'Footer affiliate link text', 'Affiliate Program'],
];
const NAV_DEFAULT = ['Home', 'All WB Exams', 'PDF Books', 'Mock Test', 'Offers', 'Exam Updates & Blog', 'More'];

export default function AdminFrontend({ settings, setSettings, saveSettings, saving }: any) {
  const F = settings.frontend_text || {};
  const set = (k: string, v: any) => setSettings((s: any) => ({ ...s, frontend_text: { ...(s.frontend_text || {}), [k]: v } }));
  const list = (k: string, n = 0): any[] => { const a = F[k] || []; return n ? Array.from({ length: n }, (_, i) => a[i] || {}) : a; };
  const patch = (k: string, i: number, p: any, n = 0) => { const a = [...list(k, n)]; a[i] = { ...(a[i] || {}), ...p }; set(k, a); };
  const nav: string[] = NAV_DEFAULT.map((_, i) => (F.nav || [])[i] || '');
  const faq = list('faq'), dq = list('daily_questions'), steps = list('story_steps', 3), stats = list('stats', 4);
  const card = 'admin-panel mb-4 p-4';
  return <>
    <h2 className="mb-1 text-2xl font-black">Frontend Text</h2>
    <p className="mb-4 text-xs text-white/50">Leave a box empty to keep the original design text. Whatever you type here replaces it on the website.</p>

    <div className={card}><div className="grid gap-3 sm:grid-cols-2">
      {TEXT_FIELDS.map(([k, name, ph]) => <label key={k}><span className={label}>{name}</span><input className={input} placeholder={ph} value={F[k] || ''} onChange={e => set(k, e.target.value)} /></label>)}
      <label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" checked={F.hide_affiliate_link === true} onChange={e => set('hide_affiliate_link', e.target.checked)} /> Hide the footer affiliate link</label>
    </div></div>

    <div className={card}><h3 className="mb-1 font-bold text-gold">Menu names (top navigation)</h3>
      <p className="mb-3 text-xs text-white/50">Only the names change. Dropdown contents stay as designed.</p>
      <div className="grid gap-3 sm:grid-cols-4">{NAV_DEFAULT.map((d, i) => <label key={i}><span className={label}>Menu {i + 1}</span><input className={input} placeholder={d} value={nav[i]} onChange={e => { const a = [...nav]; a[i] = e.target.value; set('nav', a); }} /></label>)}</div></div>

    <div className={card}><h3 className="mb-1 font-bold text-gold">Numbers strip (4 boxes)</h3>
      <p className="mb-3 text-xs text-white/50">Example value: 10 Lakh+ , 12k+ , 4.8 , 24x7</p>
      <div className="grid gap-3 sm:grid-cols-2">{stats.map((st: any, i: number) => <div key={i} className="grid grid-cols-[110px_1fr] gap-2">
        <label><span className={label}>Value {i + 1}</span><input className={input} value={st.value || ''} onChange={e => patch('stats', i, { value: e.target.value }, 4)} /></label>
        <label><span className={label}>Label {i + 1}</span><input className={input} value={st.label || ''} onChange={e => patch('stats', i, { label: e.target.value }, 4)} /></label></div>)}</div></div>

    <div className={card}><h3 className="mb-1 font-bold text-gold">"How it works" steps</h3>
      <div className="grid gap-3 sm:grid-cols-3">{steps.map((st: any, i: number) => <div key={i} className="space-y-2">
        <label><span className={label}>Step {i + 1} title</span><input className={input} value={st.t || ''} onChange={e => patch('story_steps', i, { t: e.target.value }, 3)} /></label>
        <label><span className={label}>Step {i + 1} text</span><textarea rows={3} className={input} value={st.d || ''} onChange={e => patch('story_steps', i, { d: e.target.value }, 3)} /></label></div>)}</div></div>

    <div className={card}><h3 className="mb-1 font-bold text-gold">Common questions (FAQ)</h3>
      <p className="mb-3 text-xs text-white/50">If you add at least one question, these replace the design's FAQ.</p>
      {faq.map((x: any, i: number) => <div key={i} className="mb-2 rounded-xl border border-white/10 p-3"><div className="grid gap-2">
        <label><span className={label}>Question</span><input className={input} value={x.q || ''} onChange={e => patch('faq', i, { q: e.target.value })} /></label>
        <label><span className={label}>Answer</span><textarea rows={2} className={input} value={x.a || ''} onChange={e => patch('faq', i, { a: e.target.value })} /></label></div>
        <button className="mt-2 text-xs text-red-300" onClick={() => set('faq', faq.filter((_: any, j: number) => j !== i))}><Trash2 size={13} className="mr-1 inline" />Delete</button></div>)}
      <button className="btn-gold" onClick={() => set('faq', [...faq, { q: '', a: '' }])}><Plus size={14} className="mr-1 inline" />Add question</button></div>

    <div className={card}><h3 className="mb-1 font-bold text-gold">Question of the Day</h3>
      <p className="mb-3 text-xs text-white/50">Add questions with 2 to 4 options. One question is shown each day. If the list is empty, the design's built-in questions are used.</p>
      {dq.map((x: any, i: number) => { const o = [0, 1, 2, 3].map(j => (x.o || [])[j] || ''); return <div key={i} className="mb-2 rounded-xl border border-white/10 p-3"><div className="grid gap-2">
        <label><span className={label}>Question</span><input className={input} value={x.q || ''} onChange={e => patch('daily_questions', i, { q: e.target.value })} /></label>
        <div className="grid gap-2 sm:grid-cols-2">{o.map((v: string, j: number) => <label key={j}><span className={label}>Option {j + 1}</span><input className={input} value={v} onChange={e => { const n = [...o]; n[j] = e.target.value; patch('daily_questions', i, { o: n }); }} /></label>)}</div>
        <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
          <label><span className={label}>Correct option</span><select className={input} value={x.a ?? 0} onChange={e => patch('daily_questions', i, { a: Number(e.target.value) })}>{[0, 1, 2, 3].map(j => <option key={j} value={j}>Option {j + 1}</option>)}</select></label>
          <label><span className={label}>Explanation (shown after answering)</span><input className={input} value={x.e || ''} onChange={e => patch('daily_questions', i, { e: e.target.value })} /></label></div></div>
        <button className="mt-2 text-xs text-red-300" onClick={() => set('daily_questions', dq.filter((_: any, j: number) => j !== i))}><Trash2 size={13} className="mr-1 inline" />Delete</button></div>; })}
      <button className="btn-gold" onClick={() => set('daily_questions', [...dq, { q: '', o: ['', '', '', ''], a: 0, e: '' }])}><Plus size={14} className="mr-1 inline" />Add question</button></div>

    <button className="btn-gold" disabled={saving} onClick={() => saveSettings(['frontend_text'])}><Save size={15} className="mr-1 inline" /> Save Frontend Text</button>
  </>;
}
