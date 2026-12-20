import { Save } from 'lucide-react';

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
  ['newsletter_title', 'Newsletter heading', 'Never miss an exam update'],
  ['newsletter_text', 'Newsletter text', 'Get West Bengal exam notifications, new PDFs and offers in your inbox.'],
  ['footer_about', 'Footer about text', 'Study material, mock tests and previous year papers made for West Bengal students.'],
  ['help_text', 'Footer "Need help?" text', 'Our team answers students 24x7. Message us and we reply fast.'],
  ['copyright', 'Footer copyright line', 'c 2026 ExamPDF Pro. All Rights Reserved.'],
];

export default function AdminFrontend({ settings, setSettings, saveSettings, saving }: any) {
  const F = settings.frontend_text || {};
  const set = (k: string, v: any) => setSettings((s: any) => ({ ...s, frontend_text: { ...(s.frontend_text || {}), [k]: v } }));
  const stats: { value: string; label: string }[] = [0, 1, 2, 3].map(i => (F.stats || [])[i] || { value: '', label: '' });
  const setStat = (i: number, patch: any) => set('stats', stats.map((x, j) => j === i ? { ...x, ...patch } : x));
  return <>
    <h2 className="mb-1 text-2xl font-black">Frontend Text</h2>
    <p className="mb-4 text-xs text-white/50">Leave a box empty to keep the original design text. Whatever you type here replaces it on the website.</p>
    <div className="admin-panel mb-4 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {TEXT_FIELDS.map(([k, name, ph]) => <label key={k}><span className={label}>{name}</span><input className={input} placeholder={ph} value={F[k] || ''} onChange={e => set(k, e.target.value)} /></label>)}
      </div>
    </div>
    <div className="admin-panel mb-4 p-4">
      <h3 className="mb-1 font-bold text-gold">Numbers strip (4 boxes)</h3>
      <p className="mb-3 text-xs text-white/50">Example value: 10 Lakh+ , 12k+ , 4.8 , 24x7</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {stats.map((st, i) => <div key={i} className="grid grid-cols-[110px_1fr] gap-2">
          <label><span className={label}>Value {i + 1}</span><input className={input} value={st.value} onChange={e => setStat(i, { value: e.target.value })} /></label>
          <label><span className={label}>Label {i + 1}</span><input className={input} value={st.label} onChange={e => setStat(i, { label: e.target.value })} /></label>
        </div>)}
      </div>
    </div>
    <button className="btn-gold" disabled={saving} onClick={() => saveSettings(['frontend_text'])}><Save size={15} className="mr-1 inline" /> Save Frontend Text</button>
  </>;
}
