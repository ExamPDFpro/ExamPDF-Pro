import React from "react";
export default function BrandLogoMark({className=""}:{className?:string}){
 return <svg className={className} viewBox="0 0 76 66" role="img" aria-label="ExamPDF Pro book and crown logo" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id="eppBookBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#39a5ff"/><stop offset=".55" stopColor="#0861d8"/><stop offset="1" stopColor="#052e88"/></linearGradient>
   <linearGradient id="eppBookPage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff"/><stop offset="1" stopColor="#dcecff"/></linearGradient>
  </defs>
  <path d="M20 17 13 5l13 6 11-9 11 9 14-6-7 13-17 5z" fill="#ffc928" stroke="#d99000" strokeWidth="1.4" strokeLinejoin="round"/>
  <circle cx="13" cy="5" r="3" fill="#ffdf59"/><circle cx="37" cy="2.5" r="3" fill="#ffdf59"/><circle cx="62" cy="5" r="3" fill="#ffdf59"/>
  <path d="M7 24c10-5 20-4 30 3 10-7 21-8 32-3v31c-12-5-22-4-32 4-10-8-21-9-30-4z" fill="url(#eppBookBlue)" stroke="#073d9b" strokeWidth="2" strokeLinejoin="round"/>
  <path d="M12 27c8-3 16-2 23 3v24c-8-5-15-6-23-3z" fill="url(#eppBookPage)" stroke="#a8d4ff" strokeWidth="1.3"/>
  <path d="M64 27c-8-3-16-2-23 3v24c8-5 15-6 23-3z" fill="url(#eppBookPage)" stroke="#a8d4ff" strokeWidth="1.3"/>
  <path d="M38 27v31M17 33c5-1 10 0 14 3M17 39c5-1 10 0 14 3M17 45c5-1 10 0 14 3M59 33c-5-1-10 0-14 3M59 39c-5-1-10 0-14 3M59 45c-5-1-10 0-14 3" fill="none" stroke="#1c69cf" strokeWidth="1.8" strokeLinecap="round"/>
  <path d="M7 57c10-4 21-3 31 5 10-8 22-9 31-5" fill="none" stroke="#f5b81b" strokeWidth="3" strokeLinecap="round"/>
 </svg>
}