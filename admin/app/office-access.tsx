'use client'
import {useState} from 'react'
import {api} from './widgets'
export default function OfficeAccess({local}:{local:boolean}){
 const [challenge,C]=useState(false),[show,S]=useState(false),[busy,B]=useState(false),[error,E]=useState('')
 return <main className="adminShell"><div className="stripe"/><form className="box grid gap-5 mx-auto my-12 max-w-md" onSubmit={async e=>{
   e.preventDefault()
   if(busy)return
   B(true);E('')
   try{
     const result=await api('login',Object.fromEntries(new FormData(e.currentTarget)))
     if(result.challenge)C(true)
     else location.assign('/'+location.search)
   }catch{C(false);E('Sign-in failed. Check your credentials and request a fresh code.')}
   finally{B(false)}
 }}>
 <h1>Office sign in</h1>
 {!local&&<label>Email<input required autoComplete="username" type="email" name="email"/></label>}
 <label>Password<input name="password" required autoComplete="current-password" type={show?'text':'password'}/></label>
 <button type="button" onClick={()=>S(!show)}>{show?'Hide':'Show'} password</button>
 {(!local||challenge)&&<label>{local?'Local verification code from admin/.local/code.txt':'Authenticator code'}<input name="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}"/></label>}
 <p role="alert">{error}</p><button className="btn" disabled={busy}>{busy?'Checking…':local&&!challenge?'Request code':'Sign in'}</button>
 </form></main>
}
