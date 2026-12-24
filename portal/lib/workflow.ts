import {z} from 'zod'
import {cookies} from 'next/headers'
import {randomInt} from 'node:crypto'
import {Data,Row} from './shared'
import {issues} from './prd'
import {key,local,load,db,put,root,sign} from './db'
import fs from 'node:fs/promises'
import path from 'node:path'
const short=z.string().trim().max(200),txt=z.string().trim().max(5000),id=z.string().regex(/^[a-f0-9]{24}$/)
const mobile=z.string().regex(/^[6-9]\d{9}$/)
const fileId=z.array(id).max(100)
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const denied=()=>json({},403)
const proof=(token:string,expiry:string)=>sign('resident:'+token+':'+expiry)
export async function verified(token:string){
 const [exp,sig]=((await cookies()).get('resident')?.value||'').split('.')
 return +exp>Date.now()&&sig===proof(token,exp)
}
async function message(phone:string,payload:any){
 if(local)return
 const url=process.env.OFFICE_MESSAGE_WEBHOOK
 if(!url?.startsWith('https://')||!process.env.MESSAGE_TOKEN)throw Error('Messaging unavailable')
 const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+process.env.MESSAGE_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({phone,...payload}),signal:AbortSignal.timeout(8000),redirect:'error'})
 if(!response.ok)throw Error()
}
function resident(r:Row){
 return {status:r.status,history:r.history||[{date:r.created,status:r.status}],feedback:r.feedback||[],resolution:r.resolution}
}
export async function residentAction(action:string,b:any,file:any,save:any){
 const now=new Date().toISOString()
 if(action==='submit'||action==='contact'){
 const info=z.object({name:short.min(1),mobile,ward:short.min(1),landmark:short.optional(),category:z.enum([...issues,'Water supply','Sanitation','Healthcare']),description:txt.min(5),consent:z.literal(true)}).parse(b)
 const ref=key(),attachment=file instanceof File&&file.size?(await save(file,true)).id:undefined
 await put('tickets',{...info,ref,id:sign(ref),attachment,updated:now,created:now,status:'Received',history:[{status:'Received',date:now}],type:action})
 return json({ref})
 }
 const token=sign(id.parse(b.ref)),d=await load(true),r=d.tickets.find(x=>x.id===token)
 if(action==='challenge'){
 const challenge=key(),code=String(randomInt(100000,1000000))
 if(r&&r.mobile===mobile.parse(b.mobile)){
 await put('challenges',{id:challenge,token,digest:sign(challenge+code),expires:Date.now()+300000,attempts:0})
 await message(r.mobile,{type:'otp',code,expiresInMinutes:5})
 return json({challenge,...(local?{demo:code}:{})})
 }
 return json({challenge})
 }
 if(!r)return denied()
 if(action==='verify'){
 const c=d.challenges.find(x=>x.id===b.challenge&&x.token===token)
 if(!c||c.expires<Date.now()||c.attempts>=5)return denied()
 const ok=c.digest===sign(c.id+String(b.code))
 await put('challenges',{...c,attempts:c.attempts+1,expires:ok?0:c.expires})
 if(!ok)return denied()
 const exp=String(Date.now()+900000)
 ;(await cookies()).set('resident',exp+'.'+proof(token,exp),{httpOnly:true,path:'/',sameSite:'strict',secure:!local,maxAge:900})
 return json(resident(r))
 }
 if(!await verified(token))return denied()
 if(action==='track')return json(resident(r))
 if(!['Resolved','Closed'].includes(r.status))return denied()
 const choice=z.enum(['feedback','reopen','confirm']).parse(b.choice)
 const note=txt.parse(b.note)
 if(choice!=='confirm'&&!note)return json({},400)
 const status=choice==='confirm'?'Closed':choice==='reopen'?'Reopened':r.status
 const next={...r,status,updated:now,history:[...resident(r).history,...(status===r.status?[]:[{date:now,status}])],feedback:[...(r.feedback||[]),{date:now,note,choice}]}
 await put('tickets',next)
 return json(resident(next))
}
export async function pdf(name:string,bytes?:Buffer){
 if(!/^[a-f0-9]{24}$/.test(name))throw Error()
 if(local){
 const f=path.join(root,name+'.pdf')
 if(bytes){await fs.writeFile(f,bytes);return}
 return fs.readFile(f)
 }
 const bucket=db().storage.from('publications')
 if(bytes){const {error}=await bucket.upload(name+'.pdf',bytes,{contentType:'application/pdf'});if(error)throw error;return}
 const {data,error}=await bucket.download(name+'.pdf')
 if(error)throw error
 return Buffer.from(await data.arrayBuffer())
}
