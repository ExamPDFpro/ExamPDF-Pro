import { useState } from "react";
import { X } from "lucide-react";
import { supabase } from "./lib/supabase";

type Mode = "login" | "signup" | "forgot";
const emailLike = (v:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const phoneLike = (v:string) => /^\+?[1-9]\d{7,14}$/.test(v.replace(/[\s()-]/g,""));
const normalizePhone = (v:string) => {
  const s=v.trim().replace(/[^\d+]/g,"");
  if(/^\d{10}$/.test(s))return "+91"+s;
  if(/^91\d{10}$/.test(s))return "+"+s;
  return s;
};

export default function FinalAuth({onClose,onDone,initialMode="login"}:{onClose:()=>void;onDone:()=>void;initialMode?:"login"|"signup"}) {
  const [mode,setMode]=useState<Mode>(initialMode);
  const [identifier,setIdentifier]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const isMail=emailLike(identifier);
  const isPhone=phoneLike(normalizePhone(identifier));
  const validIdentifier=isMail||isPhone;

  async function submit(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setMessage("");
    try {
      if(!validIdentifier)throw new Error("Enter a valid email address or mobile number.");
      if(mode==="forgot") {
        if(isMail) {
          const {error}=await supabase.auth.resetPasswordForEmail(identifier.trim().toLowerCase(),{redirectTo:window.location.origin+"/"});
          if(error)throw error;
          setMessage("If an account exists for this email, a password-reset link has been sent.");
        } else {
          const {data,error}=await supabase.functions.invoke("request-password-reset",{body:{phone:normalizePhone(identifier)}});
          if(error||!data?.ok)throw new Error(data?.error||error?.message||"Phone password reset could not be sent.");
          setMessage(data.message||"If an account exists for this number, a reset link has been sent.");
        }
        return;
      }
      if(password.length<8)throw new Error("Use a password with at least 8 characters.");
      if(mode==="signup") {
        if(password!==confirm)throw new Error("The passwords do not match.");
        const body:any={identifier: isMail?identifier.trim().toLowerCase():normalizePhone(identifier),password};
        const created=await supabase.functions.invoke("register-user",{body});
        if(created.error||!created.data?.ok)throw new Error(created.data?.error||created.error?.message||"Registration is not ready yet. Please try again later.");
      }
      const credentials=isMail?{email:identifier.trim().toLowerCase(),password}:{email:normalizePhone(identifier).replace(/\D/g,"")+"@phone.exampdfpro.com",password};
      const {error}=await supabase.auth.signInWithPassword(credentials);
      if(error)throw error;
      onDone();
    } catch(e:any) {
      const raw=String(e?.message||"Something went wrong.");
      setMessage(/already|registered|exists/i.test(raw)?"An account may already exist. Try logging in instead.":raw);
    } finally {setBusy(false);}
  }

  const title=mode==="login"?"Welcome back":mode==="signup"?"Create your account":"Reset your password";
  return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#02091b]/85 p-3 backdrop-blur-sm">
    <form onSubmit={submit} className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#071b4a] p-5 text-white shadow-2xl sm:p-7">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-lg p-1 text-white/70 hover:bg-white/10"><X/></button>
      <div className="mb-5 pr-8"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#ffd34e]">ExamPDF Pro</p><h2 className="mt-1 text-2xl font-black">{title}</h2><p className="mt-1 text-sm text-white/60">{mode==="signup"?"Register with your email or mobile number and set a password.":mode==="forgot"?"Enter the email address or phone number registered to your account.":"Sign in with the same email or phone number and password."}</p></div>
      <label className="block text-sm font-semibold">Email address or phone number
        <input required autoComplete="username" value={identifier} onChange={e=>setIdentifier(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3.5 py-3 text-base text-slate-900 outline-none focus:border-[#ffd34e]" placeholder="Email or 10-digit mobile number"/>
      </label>
      {mode!=="forgot"&&<label className="mt-3 block text-sm font-semibold">Password
        <input required minLength={8} type="password" autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3.5 py-3 text-base text-slate-900 outline-none focus:border-[#ffd34e]" placeholder="At least 8 characters"/>
      </label>}
      {mode==="signup"&&<label className="mt-3 block text-sm font-semibold">Confirm password
        <input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3.5 py-3 text-base text-slate-900 outline-none focus:border-[#ffd34e]" placeholder="Re-enter password"/>
      </label>}
      {message&&<p role="status" className="mt-3 rounded-lg border border-[#ffd34e]/30 bg-[#ffd34e]/10 p-3 text-sm text-[#ffe18a]">{message}</p>}
      <button disabled={busy} className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#ffca28] to-[#ff8b00] px-4 py-3 font-black text-[#09245d] shadow-lg disabled:opacity-60">{busy?"Please wait…":mode==="login"?"Login":mode==="signup"?"Create account":"Send reset link"}</button>
      <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">
        {mode==="login"?<><button type="button" onClick={()=>{setMode("signup");setMessage("");}} className="text-[#ffdb69] underline">Create account</button><button type="button" onClick={()=>{setMode("forgot");setMessage("");}} className="text-white/70 underline">Forgot password?</button></>:<button type="button" onClick={()=>{setMode("login");setMessage("");}} className="text-[#ffdb69] underline">Back to Login</button>}
      </div>
      {mode==="signup"&&<p className="mt-3 text-[11px] leading-relaxed text-white/45">No confirmation link is sent during registration. Use an email or phone number you control, because password recovery is delivered to that contact.</p>}
    </form>
  </div>;
}
