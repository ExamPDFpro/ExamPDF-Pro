import type {CSSProperties} from 'react';
export default function HeroBooks({brand='ExamPDF Pro',book={}}:{brand?:string;book?:any}){
 const coverStyle:CSSProperties=book?.cover_image?{backgroundImage:`linear-gradient(180deg,rgba(7,31,83,.12),rgba(7,31,83,.48)),url("${String(book.cover_image).replace(/"/g,'%22')}")`,backgroundSize:'cover',backgroundPosition:'center'}:{};
 return <div className="epp-hero-books" aria-hidden="true">
  <div className="epp-hero-book epp-hero-book-blue" style={coverStyle}><span className="epp-book-kicker">WEST BENGAL EXAMS</span><strong>{book?.cover_title||'EXAM PREPARATION GUIDE'}</strong><i>EXAM READY</i><small>{brand}</small></div>
  <div className="epp-hero-book epp-hero-book-green"><span className="epp-book-kicker">STUDY SMART</span><strong>MOCK TESTS &amp; PRACTICE SETS</strong><i>UPDATED 2026</i><small>{brand}</small></div>
 </div>;
}