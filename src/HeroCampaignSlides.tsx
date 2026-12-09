import { ArrowRight, BadgeCheck, BookOpen, Download, FileCheck2, ShieldCheck, ShoppingCart, Target, Trophy, Zap } from "lucide-react";
import type { ReactNode } from "react";
import Hero3D from "./Hero3D";

const goToBooks = () => document.getElementById("secs")?.scrollIntoView({ behavior: "smooth" });

function TrustPill({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#061b45]/70 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg backdrop-blur">{children}</span>;
}

export function WbcsCampaignSlide() {
  return <section className="relative isolate flex w-full min-w-0 max-w-full min-h-[330px] items-center overflow-hidden rounded-[22px] border border-white/30 bg-[#0a3977] px-5 py-8 shadow-[0_16px_38px_rgba(0,0,0,.24)] md:min-h-[390px] md:px-12">
    <img src="./hero/wbcs-kolkata.svg" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover" />
    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#061b48]/95 via-[#073c7a]/82 to-[#073c7a]/10" />
    <div className="w-full min-w-0" style={{width:"calc(100vw - 140px)",maxWidth:650}}>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-100/40 bg-sky-100/15 px-3 py-1 text-xs font-extrabold uppercase tracking-[.14em] text-sky-100"><Trophy size={15}/> West Bengal Civil Services</div>
      <h2 className="text-3xl font-black leading-[1.05] text-white md:text-[50px]">Dream Big.<br/><span className="text-amber-300">Prepare for WBCS.</span></h2>
      <p className="mt-3 w-full min-w-0 max-w-full whitespace-normal text-sm font-semibold leading-6 text-blue-50 md:text-lg">WBCS and WBPSC PDFs for Prelims, Mains, syllabus and previous-year practice.</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold"><TrustPill><BookOpen size={14}/> Prelims &amp; Mains</TrustPill><TrustPill><FileCheck2 size={14}/> Previous Year</TrustPill><TrustPill><Target size={14}/> Mock Test</TrustPill></div>
      <button onClick={goToBooks} className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ffdf75] to-[#f5aa00] px-6 py-3 text-sm font-black text-[#08234f] shadow-[0_7px_0_#986000,0_14px_24px_rgba(0,0,0,.25)] transition hover:-translate-y-0.5">Explore WBCS PDFs <ArrowRight size={18}/></button>
    </div>
  </section>;
}

export function PoliceCampaignSlide() {
  return <section className="relative isolate flex w-full min-w-0 max-w-full min-h-[330px] items-center overflow-hidden rounded-[22px] border border-white/20 bg-[#08265f] px-5 py-8 shadow-[0_16px_38px_rgba(0,0,0,.28)] md:min-h-[390px] md:px-12">
    <img src="./hero/police-recruitment.svg" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover" />
    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#061638]/95 via-[#08295e]/80 to-[#071b42]/20" />
    <div className="w-full min-w-0" style={{width:"calc(100vw - 140px)",maxWidth:650}}>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-amber-300/15 px-3 py-1 text-xs font-extrabold uppercase tracking-[.14em] text-amber-200"><ShieldCheck size={15}/> West Bengal Police Recruitment</div>
      <h2 className="text-3xl font-black leading-[1.05] text-white md:text-[48px]">Your Uniform Dream.<br/><span className="text-amber-300">Start Preparing Today.</span></h2>
      <p className="mt-3 w-full min-w-0 max-w-full whitespace-normal text-sm font-semibold leading-6 text-blue-50 md:text-lg">WB Police and Kolkata Police PDFs, practice sets and previous-year questions.</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold"><TrustPill><FileCheck2 size={14}/> Previous Year</TrustPill><TrustPill><Target size={14}/> Mock Test</TrustPill><TrustPill><BookOpen size={14}/> Practice Set</TrustPill></div>
      <button onClick={goToBooks} className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ffda65] to-[#f5a900] px-6 py-3 text-sm font-black text-[#09234e] shadow-[0_7px_0_#9c5d00,0_14px_24px_rgba(0,0,0,.28)] transition hover:-translate-y-0.5">Explore Police Exam PDFs <ArrowRight size={18}/></button>
    </div>
    <div className="absolute bottom-4 right-5 hidden items-center gap-2 rounded-2xl border border-white/25 bg-[#061b45]/70 px-4 py-3 text-xs font-bold text-white backdrop-blur md:flex"><BadgeCheck className="text-amber-300"/> Prepare • Practice • Progress</div>
  </section>;
}

export function IcdsCampaignSlide() {
  return <section className="relative isolate flex w-full min-w-0 max-w-full min-h-[330px] items-center overflow-hidden rounded-[22px] border border-white/30 bg-[#d9f1ff] px-5 py-8 shadow-[0_16px_38px_rgba(0,0,0,.22)] md:min-h-[390px] md:px-12">
    <img src="./hero/icds-wbssc-prep.svg" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover" />
    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#082d50]/95 via-[#0d4265]/82 to-[#0d4265]/15" />
    <div className="w-full min-w-0" style={{width:"calc(100vw - 140px)",maxWidth:660}}>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200/60 bg-emerald-400/20 px-3 py-1 text-xs font-extrabold uppercase tracking-[.12em] text-emerald-100"><BookOpen size={15}/> WBSSC • ICDS • State Exams</div>
      <h2 className="text-3xl font-black leading-[1.05] text-white md:text-[46px]">From Your District<br/><span className="text-[#a7f3c6]">To Your Government Job Goal.</span></h2>
      <p className="mt-3 w-full min-w-0 max-w-full whitespace-normal text-sm font-semibold leading-6 text-white/90 md:text-lg">ICDS Supervisor, WBSSC and Clerkship PDFs with syllabus-based practice material.</p>
      <div className="mt-4 grid max-w-[470px] grid-cols-2 gap-2 text-xs font-bold text-white sm:grid-cols-4"><span className="rounded-lg bg-white/15 px-2 py-2">✓ Chapter-wise PDF</span><span className="rounded-lg bg-white/15 px-2 py-2">✓ Question Bank</span><span className="rounded-lg bg-white/15 px-2 py-2">✓ Practice Set</span><span className="rounded-lg bg-white/15 px-2 py-2">✓ Mock Test</span></div>
      <button onClick={goToBooks} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-black text-[#07527b] shadow-[0_7px_0_#8ac4d8,0_14px_24px_rgba(0,0,0,.2)] transition hover:-translate-y-0.5">Find Your Exam PDFs <ArrowRight size={18}/></button>
    </div>
  </section>;
}

export function ComboCampaignSlide() {
  return <section className="relative isolate flex w-full min-w-0 max-w-full min-h-[330px] items-center overflow-hidden rounded-[22px] border border-amber-300/40 bg-[#071a50] px-5 py-8 shadow-[0_16px_38px_rgba(0,0,0,.3)] md:min-h-[390px] md:px-12">
    <img src="./hero/combo-pdf-offer.svg" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover" />
    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#07183f]/95 via-[#09245c]/80 to-transparent" />
    <div className="w-full min-w-0" style={{width:"calc(100vw - 140px)",maxWidth:620}}>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-1.5 text-xs font-black uppercase tracking-[.14em] text-white shadow-lg"><Trophy size={15}/> Exam Preparation Combo</div>
      <h2 className="text-3xl font-black leading-[1.05] text-white md:text-[48px]">All Your Exam Prep.<br/><span className="text-amber-300">One Smart PDF Bundle.</span></h2>
      <p className="mt-3 w-full min-w-0 max-w-full whitespace-normal text-sm font-semibold leading-6 text-blue-50 md:text-lg">PDF books, mock tests and question banks for West Bengal recruitment exams.</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold"><TrustPill><Zap size={14}/> Instant Download</TrustPill><TrustPill><ShieldCheck size={14}/> Secure Payment</TrustPill><TrustPill><Download size={14}/> PDF Access</TrustPill></div>
      <button onClick={goToBooks} className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ffe58a] to-[#f6ad00] px-7 py-3 text-sm font-black text-[#0a2455] shadow-[0_7px_0_#9b6200,0_14px_24px_rgba(0,0,0,.3)] transition hover:-translate-y-0.5"><ShoppingCart size={18}/> Shop PDF Books <ArrowRight size={18}/></button>
    </div>
    <div className="absolute bottom-4 right-5 hidden rounded-xl border border-white/20 bg-[#06163d]/75 px-4 py-2 text-xs font-bold text-amber-100 backdrop-blur md:block">Choose the right PDFs for your exam</div>
  </section>;
}

export function PdfBookCampaignSlide({ book }: { book?: any }) {
  return <section className="relative isolate flex w-full min-w-0 max-w-full min-h-[330px] items-center overflow-hidden rounded-[22px] border border-amber-300/30 bg-gradient-to-br from-[#071638] via-[#073b83] to-[#0b1f57] px-5 py-7 shadow-[0_16px_38px_rgba(0,0,0,.3)] md:min-h-[390px] md:px-10">
    <div className="absolute inset-0 -z-10 opacity-30" style={{backgroundImage:"radial-gradient(circle at 75% 45%,#38bdf8 0,transparent 32%),linear-gradient(135deg,transparent 40%,#f5c04a 100%)"}}/>
    <div className="mx-auto grid w-full max-w-[1100px] items-center gap-2 md:grid-cols-[1fr_.95fr]">
      <div className="w-full min-w-0" style={{width:"calc(100vw - 140px)",maxWidth:520}}>
        <div className="mb-2 inline-flex rounded-full border border-amber-200/40 bg-amber-200/10 px-3 py-1 text-xs font-extrabold tracking-wider text-amber-200">3D PDF BOOK PREVIEW</div>
        <h2 className="text-2xl font-black leading-tight text-white md:text-[44px]">Flip Through the Pages.<br/><span className="text-amber-300">See Inside the PDF Book.</span></h2>
        <p className="mt-3 w-full min-w-0 max-w-full whitespace-normal text-sm leading-6 text-blue-100 md:text-base">Open the WBCS PDF cover and preview chapters, previous-year questions, practice sets and mock tests.</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-white"><span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5">Real 3D Page Flip</span><span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5">Inside Page Preview</span></div>
      </div>
      <Hero3D title="WBCS 2026" book={{...book,cover_title:book?.cover_title||"WBCS 2026",cover_sub:book?.cover_sub||"Prelims & Mains\nWest Bengal Civil Services",cover_badge:book?.cover_badge||"3D PDF BOOK",inside_label:"INSIDE THE PDF",inside_title:"Previous Year + Practice",labels:["Syllabus & Notes","Mock Test","Question Bank"]}}/>
    </div>
  </section>;
}
