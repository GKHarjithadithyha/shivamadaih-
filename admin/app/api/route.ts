import {manage} from '../../lib/workflow'
import {rights} from '../../lib/prd'
import {asset,client,key,load,local,put,root,session,sign} from '../../lib/db'
import {categories,fields,topics,media,statuses,phases,Row} from '../../lib/shared'
import {cookies} from 'next/headers'
import {z} from 'zod'
import {createHash,randomInt} from 'node:crypto'
import sharp from 'sharp'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import path from 'node:path'
const bodyLocation=(s:unknown)=>z.string().trim().max(160).optional().parse(s)
const limits=new Map<string,number[]>()
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const str=z.string().trim().min(1).max(200)
const id=z.string().regex(/^[a-f0-9]{24}$/)
const date=z.union([z.literal(''),z.iso.date()]).optional()
const url=z.union([z.literal(''),z.url({protocol:/^https$/})]).optional()
const record=z.object({title:str.or(z.literal('')),titleKn:z.string().max(200).optional(),titleTa:z.string().max(200).optional(),description:z.string().max(8000).optional(),descriptionKn:z.string().max(8000).optional(),descriptionTa:z.string().max(8000).optional(),location:z.string().max(200).optional(),locationKn:z.string().max(200).optional(),locationTa:z.string().max(200).optional(),category:str,date,start:date,budget:z.string().regex(/^\d{0,14}(\.\d{1,2})?$/).optional(),status:z.enum(phases).optional(),photos:z.array(id).max(500),published:z.boolean(),link:url})
async function saveImage(file:File,privateFile=false){
 if(!file.size||file.size>4e6)throw Error()
 const bytes=Buffer.from(await file.arrayBuffer())
 const img=sharp(bytes,{limitInputPixels:40000000}).rotate()
 const meta=await img.metadata()
 if(!['jpeg','png','webp','heif'].includes(meta.format||''))throw Error()
 const k=key()
 await asset(k,await img.clone().resize(1680,1680,{fit:'inside',withoutEnlargement:true}).webp().toBuffer())
 if(!privateFile)await asset(k+'-sm',await img.resize(480,480,{fit:'inside',withoutEnlargement:true}).webp().toBuffer())
 return {id:k,sha:createHash('sha256').update(bytes).digest('hex')}
}
export async function POST(req:Request){
 try{
 const origin=req.headers.get('origin')
 if(!origin||origin!==process.env.SITE_URL||!process.env.SESSION_SECRET||+(req.headers.get('content-length')||0)>4400000)return json({},403)
 const auth=await session()
 const bucket=sign(auth?.user|| (process.env.VERCEL?req.headers.get('x-vercel-forwarded-for')||'anon':'local'))
 if(local){
 const recent=(limits.get(bucket)||[]).filter(n=>n>Date.now()-60000)
 if(recent.length>=(auth?150:15))return json({},429)
 limits.set(bucket,[...recent,Date.now()])
 }else{
 if(!auth&&+(req.headers.get('content-length')||0)>8192)return json({},403)
 }
 const form=await req.formData(),action=form.get('action'),b=JSON.parse(String(form.get('body'))),file=form.get('file')
 const updated=new Date().toISOString()
 const jar=await cookies()
 if(action==='login'){
   let token=''
   if(local){
     if(!process.env.LOCAL_PASSWORD||b.password!==process.env.LOCAL_PASSWORD)return json({},401)
     const fs=await import('node:fs/promises')
     const otp=path.resolve('.local/code.txt')
     await fs.mkdir(path.dirname(otp),{recursive:true})
     if(!b.code){
       const code=String(randomInt(100000,1000000))
       await fs.writeFile(otp,code)
       return json({challenge:true})
     }
     const once=otp+key()
     await fs.rename(otp,once)
     try{
       if(Date.now()-(await fs.stat(once)).mtimeMs>300000||b.code!==await fs.readFile(once,'utf8'))return json({},401)
     }finally{await fs.unlink(once)}
     const base='abc.'+(Date.now()+3600000)
     token=base+'.'+sign(base)
   }else{
     const supa=client()
     const login=await supa.auth.signInWithPassword({email:z.email().parse(b.email),password:z.string().parse(b.password)})
     if(!login.data.user||login.data.user.id!==process.env.ADMIN_USER_ID)return json({},401)
     const factor=(await supa.auth.mfa.listFactors()).data?.totp[0]
     if(!factor||!/^\d{6}$/.test(b.code))return json({},401)
     const check=await supa.auth.mfa.challengeAndVerify({factorId:factor.id,code:b.code})
     if(check.error||!check.data.access_token)return json({},401)
     token=check.data.access_token
   }
   jar.set('office',token,{httpOnly:true,secure:!local,sameSite:'strict',path:'/',maxAge:3600})
   return json({ok:true})
 }
 if(action==='logout'){jar.delete('office');return json({ok:true})}
 if(!auth)return json({},401)
 const d=await load(true)
 d.images=d.images.filter(i=>!i.deleted)
 d.posts=d.posts.filter(i=>!i.deleted)
 const result=await manage(String(action),b,file,auth,d,saveImage)
 if(result)return result
 let kind=String(action),r:Row
 {
 if(!rights(auth.role).admin&&!(rights(auth.role).edit&&['profile','news','upload'].includes(kind)))return json({},403)
 if(kind==='upload'&&file instanceof File){
 kind='images'
 const image=await saveImage(file)
 let guess:any={category:'Needs Review'}
 if(local){
 const result=await promisify(execFile)(path.resolve('../.venv/Scripts/python.exe'),[path.resolve('../upload_clip.py'),path.join(root,image.id+'.webp')],{timeout:90000})
 guess=JSON.parse(result.stdout)}
 const exact=d.images.find(i=>i.sha===image.sha)?.id
 const near=guess.hash&&d.images.find(i=>i.hash&&(BigInt(i.hash)^BigInt(guess.hash)).toString(2).replaceAll('0','').length<=24)?.id
 r={...image,...guess,exact,near,name:file.name.slice(0,160),approved:false}
 }else if(kind==='images'){
 const old=d.images.find(i=>i.id===b.id)
 if(!old||!categories.includes(b.category))throw Error()
 r={...old,location:bodyLocation(b.location),locationKn:bodyLocation(b.locationKn),category:b.category,approved:b.approved===true&&b.category!==categories[3]}
 }else if(kind==='profile'){
 const values=z.record(z.string(),z.string().max(6000)).parse(b.values)
 for(const field of ['Social link','Social linkTa','Social linkKn'])url.parse(values[field])
 const photos=z.array(id).max(1).parse(b.photos);if(photos.some(p=>!d.images.find(i=>i.id===p&&i.approved)))throw Error()
 r={id:'profile',published:b.published===true,values:Object.fromEntries(Object.entries(values).filter(([k])=>fields.includes(k.replace(/(Ta|Kn)$/,'')))),photos}
 }else if(['projects','news','albums'].includes(kind)){
 const info=record.parse(b)
 if(kind==='projects'&&(!info.title||!info.status||(info.start&&info.date&&info.start>info.date)))throw Error()
 if(kind==='news'&&(!info.title||!media.includes(info.category)))throw Error()
 if(kind==='albums'&&(!categories.slice(0,3).includes(info.category)||!info.photos.length))throw Error()
 if(info.published&&info.photos.some(p=>!d.images.some(i=>i.id===p&&i.approved&&i.category!==categories[3]&&(kind!=='albums'||i.category===info.category))))throw Error()
 const old=d[kind].find(i=>i.id===b.id)
 r={id:old?.id||key(),curated:old?.curated,...info}
 }else throw Error()
 }
 await put('audit',{id:key(),user:auth.user,action:kind,target:r.id,updated})
 await put(kind,{...r,updated})
 return json({ok:true,id:r.id})
 }catch(e){return json({error:'Check fields, permissions and storage configuration.'},400)}
}
