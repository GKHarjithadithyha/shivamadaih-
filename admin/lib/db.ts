import fs from 'node:fs/promises'
import path from 'node:path'
import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto'
import {cookies} from 'next/headers'
import {createClient} from '@supabase/supabase-js'
import {v2 as cloud} from 'cloudinary'
import {Data,Row} from './shared'
const env=process.env
export const local=env.LOCAL_ONLY==='1'&&!env.VERCEL
export const root=path.resolve(process.cwd(),'..','private-media')
export const key=()=>randomBytes(12).toString('hex')
export const client=()=>createClient(env.SUPABASE_URL!,env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}})
export async function db(){
 const token=(await cookies()).get('office')?.value
 if(!token||local)throw Error()
 return createClient(env.SUPABASE_URL!,env.SUPABASE_PUBLISHABLE_KEY!,{accessToken:async()=>token})
}
const folder=path.resolve('../portal/.local')
export async function put(kind:string,r:Row){
 if(local){
 await fs.mkdir(folder,{recursive:true})
 const file=path.join(folder,kind+'-'+r.id+'.json')
 const tmp=file+key()+'.tmp'
 await fs.writeFile(tmp,JSON.stringify({kind,r}))
 await fs.rename(tmp,file);return
 }
 const {error}=await (await db()).from('records').upsert({kind,id:r.id,body:r})
 if(error)throw error
}
export async function load(privateData=false):Promise<Data>{
 const d:Data={images:[],albums:[],projects:[],news:[],profile:[],tickets:[],audit:[],posts:[],departments:[],books:[],settings:[],challenges:[]}
 const merge=(kind:string,r:Row)=>{const i=d[kind].findIndex(x=>x.id===r.id);if(i<0)d[kind].push(r);else d[kind][i]=r}
 if(local){
 try{Object.assign(d,JSON.parse(await fs.readFile(path.join(root,'gallery.json'),'utf8')))}catch(e:any){if(e.code!=='ENOENT')throw e}
 await fs.mkdir(folder,{recursive:true})
 for(const file of await fs.readdir(folder)){
 if(!file.endsWith('.json')||(!privateData&&/^(tickets|audit|departments|challenges)-/.test(file)))continue
 const {kind,r}=JSON.parse(await fs.readFile(path.join(folder,file),'utf8'));merge(kind,r)
 }
 }else if(env.SUPABASE_URL){
 for(let n=0;;n+=500){
 const {data,error}=await (await db()).from('records').select('kind,body').in('kind',Object.keys(d).filter(k=>privateData||!['tickets','audit','departments','challenges'].includes(k))).order('kind').order('id').range(n,n+499)
 if(error)throw error
 for(const row of data)merge(row.kind,row.body)
 if(data.length<500)break
 }}
 for(const rows of Object.values(d))rows.sort((a,b)=>String(b.updated||'').localeCompare(a.updated||''))
 return d
}
export function sign(s:string){return createHmac('sha256',env.SESSION_SECRET!).update(s).digest('hex')}
export async function session(){
 const token=(await cookies()).get('office')?.value
 if(!token)return null
 if(local){
   const [user,exp,sig]=token.split('.')
   if(user!=='abc'||!Number.isFinite(+exp)||+exp<Date.now()||sig!==sign(user+'.'+exp))return null
   return {user,role:'admin',expires:+exp}
 }
 const {data,error}=await client().auth.getUser(token)
 if(error||!data.user||data.user.id!==env.ADMIN_USER_ID)return null
 const check=await (await db()).rpc('is_portal_admin')
 if(check.error||check.data!==true)return null
 return {user:data.user.id,role:'admin',expires:JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).exp*1000}
}
export async function asset(id:string,bytes?:Buffer){
 if(local){await fs.mkdir(root,{recursive:true});const p=path.join(root,id+'.webp');return bytes?fs.writeFile(p,bytes):fs.readFile(p)}
 const public_id='office/'+id
 if(bytes){await cloud.uploader.upload('data:image/webp;base64,'+bytes.toString('base64'),{public_id,type:'authenticated',overwrite:false});return}
 const res=await fetch(cloud.url(public_id+'.webp',{type:'authenticated',secure:true,sign_url:true}),{cache:'no-store'})
 if(!res.ok)throw Error()
 return Buffer.from(await res.arrayBuffer())
}
