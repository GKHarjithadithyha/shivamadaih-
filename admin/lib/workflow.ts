import {z} from 'zod'
import {cookies} from 'next/headers'
import {randomInt} from 'node:crypto'
import {Data,Row} from './shared'
import {issues,stages,sections,tags,rights,caseAccess} from './prd'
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
export async function pdf(name:string,bytes?:Buffer){
 if(!/^[a-f0-9]{24}$/.test(name))throw Error()
 if(local){
 const f=path.join(root,name+'.pdf')
 if(bytes){await fs.writeFile(f,bytes);return}
 return fs.readFile(f)
 }
 const bucket=(await db()).storage.from('publications')
 if(bytes){const {error}=await bucket.upload(name+'.pdf',bytes,{contentType:'application/pdf'});if(error)throw error;return}
 const {data,error}=await bucket.download(name+'.pdf')
 if(error)throw error
 return Buffer.from(await data.arrayBuffer())
}
export async function manage(action:string,b:any,file:FormDataEntryValue|null,auth:any,d:Data,save:any){
 const {admin,edit,cases}=rights(auth.role),now=new Date().toISOString()
 const allowed=(photos:string[])=>photos.every(k=>d.images.some(i=>i.id===k&&i.approved&&i.category!=='Needs Review'))
 async function write(kind:string,r:Row,event=action){
 await put(kind,{...r,updated:now})
 await put('audit',{id:key(),user:auth.user,target:r.id,action:event,updated:now})
 return json({ok:true,id:r.id})
 }
 if(action==='dashboard'){
 const safe:any={...d,role:auth.role,user:auth.user,expires:auth.expires,staff:[] as any[],challenges:[],audit:admin?d.audit.slice(0,50):[],tickets:d.tickets.filter(t=>caseAccess(auth,t)),departments:cases?d.departments:[]}
 if(!edit)for(const k of ['projects','albums','profile','news','books','settings'])safe[k]=[]
 if(!admin)safe.images=d.images.filter(i=>i.approved&&i.category!=='Needs Review')
 if(!edit)safe.posts=[]
 safe.staff=[{id:auth.user,role:'admin'}]
 return json(safe)
 }
 if(action==='departments'){
 if(!admin)return denied()
 return write(action,{id:d.departments.find(x=>x.id===b.id)?.id||key(),...z.object({name:short.min(1),coverage:short,contact:short,category:z.enum(issues)}).parse(b)})
 }
 if(action==='settings'){
 if(!admin)return denied()
 const [logo,son]=[b.logo||'',b.son||''],photos=fileId.parse([logo,son].filter(Boolean))
 if(!allowed(photos))throw Error()
 return write(action,{id:'office',published:b.published===true,logo,son,photos})
 }
 if(action==='books'){
 if(!edit)return denied()
 const info=z.object({summary:txt,summaryKn:txt,photos:fileId.max(1),published:z.boolean()}).parse(b)
 if(!allowed(info.photos))throw Error()
 let document=b.remove?'':d.books[0]?.document
 if(file instanceof File&&file.size){
 const bytes=Buffer.from(await file.arrayBuffer())
 if(bytes.length>4000000||bytes.subarray(0,5).toString()!=='%PDF-')throw Error()
 document=key();await pdf(document,bytes)
 }
 if(info.published&&(!document||!info.summary||!info.summaryKn))throw Error()
 return write(action,{...info,id:'book',document})
 }
 if(action==='tickets'){
 const old=d.tickets.find(t=>t.id===b.id)
 if(!old||!caseAccess(auth,old))return denied()
 if(b.updated!==old.updated)return json({},409)
 const change=z.object({status:z.enum(stages),category:z.enum(issues),assigned:short,notes:txt,department:short,reference:short,forwarded:short,update:txt,updateKn:txt}).parse(b)
 if(!admin&&change.assigned!==(old.assigned||''))return denied()
 if(change.assigned&&change.assigned!==auth.user)return denied()
 const {status,department,reference,forwarded,update,updateKn}=change
 if(status==='Acknowledged'&&!resident(old).history.some((h:any)=>h.status==='Forwarded'))throw Error()
 if(status==='Forwarded'&&(!department||!z.iso.date().safeParse(forwarded).success||forwarded>now.slice(0,10)))throw Error()
 if(status!==old.status&&['Acknowledged','Officer Assigned'].includes(status)&&!b.confirm)throw Error()
 if(['Action in Progress','Resolved'].includes(status)&&!update&&!updateKn&&old.status!==status)throw Error()
 if(status==='Closed'&&old.status!=='Resolved'&&old.status!=='Closed')throw Error()
 if(status==='Reopened'&&!['Closed','Resolved','Reopened'].includes(old.status))throw Error()
 const event={date:now,status,update,updateKn,...(status==='Forwarded'?{department,reference,forwarded}:{})}
 const resolution=status==='Resolved'&&file instanceof File&&file.size?(await save(file,true)).id:old.resolution
 const next={...old,...change,resolution,history:[...resident(old).history,...(status!==old.status||update||updateKn?[event]:[])],internal:[...(old.internal||[]),{date:now,user:auth.user,...change}]}
 const result=await write('tickets',next,status)
 if(!local&&status!==old.status&&status==='Resolved'){
 try{await message(old.mobile,{type:'resolved',channels:['sms','whatsapp'],link:process.env.PUBLIC_SITE_URL+'/services#track'})}catch{return json({ok:true,warning:'Saved. Notification delivery unavailable.'})}
 }
 return result
 }
 if(action==='posts'||action==='story'){
 const story=action==='story',old=d.posts.find(x=>x.id===b.id)
 if(story?!caseAccess(auth,d.tickets.find(c=>c.id===b.caseId&&['Resolved','Closed'].includes(c.status))):!edit)return denied()
 if(story&&old)return denied()
 if(!story&&b.id&&(!old||b.updated!==old.updated||old.deleted))return json({},409)
 if(b.delete&&old)return write('posts',{id:old.id,deleted:true,published:false,photos:[]},'Deleted post')
 const info=z.object({title:short,titleKn:short,description:txt,descriptionKn:txt,photos:fileId,tags:z.array(z.enum(tags)).max(tags.length),section:z.enum(sections),published:z.boolean()}).parse(b)
 if(!allowed(info.photos))throw Error()
 if(old&&old.section!==info.section&&!(admin&&old.section==='upcoming'&&info.section==='works'))return denied()
 if(story){info.section='works';info.published=false}
 if(story||old?.story){
 if(info.section!=='works'||!b.permission||!b.redacted||[info.title,info.titleKn,info.description,info.descriptionKn].some(t=>/\d{8}|@/.test(t)))throw Error()
 if(info.published&&(!admin||!b.reviewed))return denied()
 }
 if(info.published&&(!info.photos.length||!info.tags.length||!info.title||!info.titleKn||!info.description||!info.descriptionKn))throw Error()
 return write('posts',{...info,id:old?.id||key(),story:story||!!old?.story},info.published?'Published post':'Saved draft')
 }
 if(action==='removeMedia'){
 if(!admin)return denied()
 const img=d.images.find(i=>i.id===b.id)
 if(!img||Object.values(d).flat().some(r=>r.photos?.includes(img.id)))throw Error()
 return write('images',{id:img.id,deleted:true,approved:false,category:'Needs Review'},'Retired media')
 }
 return null
}
