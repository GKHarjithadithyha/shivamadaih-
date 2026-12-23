'use client'
import {useState} from 'react'
import {Landmark,Eye,EyeOff,ArrowLeft,ArrowRight,ShieldCheck} from 'lucide-react'
import {api} from './widgets'

export default function OfficeAccess({local,recovery,done,message,reset}:{local:boolean,recovery:any,done:()=>Promise<void>,message:string,reset:()=>void}){
 const [show,S]=useState(false),[busy,B]=useState(false),[forgot,F]=useState(false),[error,E]=useState('')
 const title=recovery?'Set a password':forgot?'Reset your password':'Admin sign in'
 return <div className="access">
 <div className="loginPanel">
 <div className="officeBrand"><Landmark/> R. Shivamadaiah</div>
 <div><span className="officeLabel">Office portal</span><h1>{title}</h1>
 <p>{forgot?'Enter your office email to request a reset link.':recovery?'Use at least 12 characters.':'For authorised office staff. Your role determines which records you can access.'}</p></div>
 <form onSubmit={async e=>{
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.currentTarget))
 B(true);E('')
 try{
 if(recovery){await api('password',{...recovery,...values});reset();S(false);return}
 if(forgot){await api('recover',values);F(false);E('Check your office email for a reset link.');return}
 await api('login',values);await done()
 }catch(err){E(String(err).includes('429')?'Too many attempts. Try again in a minute.':recovery?'This link is invalid or has expired.':forgot?'Recovery is unavailable. Please try again later.':'Sign-in failed. Check your credentials and office access.')}
 finally{B(false)}
 }}>
 {!local&&!recovery&&<label>Office email<input type="email" autoComplete="username" required name="email"/></label>}
 {!forgot&&<div className="passField"><label>{recovery?'New password':'Password'}<input key={String(!!recovery)} type={show?'text':'password'} name="password" required minLength={recovery?12:1} autoComplete={recovery?'new-password':'current-password'}/></label><button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>S(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>}
 {(error||message)&&<p role="alert" className="notice">{error||message}</p>}
 <button className="btn" disabled={busy}>{busy?'Please wait…':recovery?'Save password':forgot?'Send recovery link':'Sign in'} <ArrowRight size={18}/></button>
 {!local&&!recovery&&<button type="button" onClick={()=>{F(!forgot);E('')}}>{forgot?'Back to sign in':'Forgot password?'}</button>}
 </form>
 <div className="accessFoot"><a href="/"><ArrowLeft size={17}/> Public website</a>{local&&<span><ShieldCheck size={16}/> Local preview</span>}</div>
 </div></div>
}
