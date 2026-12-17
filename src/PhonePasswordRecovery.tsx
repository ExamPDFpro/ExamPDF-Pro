import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

function readToken() {
  const hash=window.location.hash;
  const q=hash.includes("?")?hash.slice(hash.indexOf("?")+1):"";
  return new URLSearchParams(q).get("token")||"";
}

export default function PhonePasswordRecovery() {
  const [token,setToken]=useState(readToken);
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    const update=()=>{setToken(readToken());setMessage("");};
    window.addEventListener("hashchange",update);
    return()=>window.removeEventListener("hashchange",update);
  },[]);
  if(!token)return null;
  async function submit(e:React.FormEvent){
    e.preventDefault();setMessage("");
    if(password.length<8){setMessage("Use at least 8 characters.");return;}
    if(password!==confirm){setMessage("The passwords do not match.");return;}
    setBusy(true);
    const {data,error}=await supabase.functions.invoke("complete-password-reset",{body:{token,password}});
    setBusy(false);
    if(error||!data?.ok){setMessage(data?.error||error?.message||"This reset link is invalid or has expired.");return;}
    setMessage("Password updated. You can now log in with your new password.");
    setPassword("");setConfirm("");
    window.history.replaceState(null,"",window.location.pathname+window.location.search);
    setToken("");
  }
  return <div className="fixed inset-0 z-[130] flex items-center justify-center bg-[#02091b]/90 p-3">
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-white/15 bg-[#071b4a] p-6 text-white shadow-2xl">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-[#ffd34e]">ExamPDF Pro</p>
      <h2 className="mt-1 text-2xl font-black">Choose a new password</h2>
      <p className="mt-2 text-sm text-white/60">This phone reset link can only be used once and expires after 30 minutes.</p>
      <label className="mt-4 block text-sm font-semibold">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3.5 py-3 text-base text-slate-900"/></label>
      <label className="mt-3 block text-sm font-semibold">Confirm new password<input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3.5 py-3 text-base text-slate-900"/></label>
      {message&&<p role="status" className="mt-3 rounded-lg bg-white/10 p-3 text-sm text-[#ffe18a]">{message}</p>}
      <button disabled={busy} className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#ffca28] to-[#ff8b00] px-4 py-3 font-black text-[#09245d] disabled:opacity-60">{busy?"Updating…":"Update password"}</button>
    </form>
  </div>;
}
