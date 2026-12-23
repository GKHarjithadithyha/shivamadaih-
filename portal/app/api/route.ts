import {manage,residentAction} from '../../lib/workflow'
import {rights} from '../../lib/prd'
import {asset,db,key,load,local,put,root,session,sign} from '../../lib/db'
import {categories,fields,topics,media,statuses,phases,Row} from '../../lib/shared'
import {cookies} from 'next/headers'
import {z} from 'zod'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import path from 'node:path'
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
 const {data,error}=await db().rpc('permit_request',{bucket,cap:auth?150:15})
 if(error||!data)return json({},429)
 }
 const form=await req.formData(),action=form.get('action'),b=JSON.parse(String(form.get('body'))),file=form.get('file')
 const updated=new Date().toISOString()
 if(action==='recover'){
 if(!local)await db().auth.resetPasswordForEmail(z.email().parse(b.email),{redirectTo:process.env.SITE_URL+'/admin'})
 return json({ok:true})
 }
 if(action==='password'){
 if(local)return json({},403)
 const client=db()
 const {data,error}=await client.auth.setSession({access_token:b.access,refresh_token:b.refresh})
 if(error||!data.user||!(await db().from('office_roles').select('id').eq('id',data.user.id).single()).data)return json({},403)
 if((await client.auth.updateUser({password:z.string().min(12).parse(b.password)})).error)throw Error()
 return json({ok:true})
 }
 if(action==='login'){
 let user=''
 if(local){if(process.env.LOCAL_PASSWORD&&b.password===process.env.LOCAL_PASSWORD)user='abc';else if(process.env.LOCAL_EDITOR_PASSWORD&&b.password===process.env.LOCAL_EDITOR_PASSWORD)user='def';else if(process.env.LOCAL_OFFICER_PASSWORD&&b.password===process.env.LOCAL_OFFICER_PASSWORD)user='ace'}
 else{
 const client=db(),{data}=await client.auth.signInWithPassword({email:b.email,password:b.password})
 if(data.user&&(await db().from('office_roles').select('role').eq('id',data.user.id).single()).data)user=data.user.id
 }
 if(!user)return json({},401)
 const value=user+'.'+(Date.now()+3600000)
 ;(await cookies()).set('office',value+'.'+sign(value),{httpOnly:true,secure:!local,sameSite:'strict',path:'/',maxAge:3600})
 return json({ok:true})
 }
 if(action==='logout'){(await cookies()).delete('office');return json({ok:true})}
 if(['submit','contact','challenge','verify','track','respond'].includes(String(action)))return await residentAction(String(action),b,file,saveImage)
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
 r={...old,category:b.category,approved:b.approved===true&&b.category!==categories[3]}
 }else if(kind==='profile'){
 const values=z.record(z.string(),z.string().max(6000)).parse(b.values)
 for(const field of ['Social link','Social linkTa','Social linkKn'])url.parse(values[field])
 const photos=z.array(id).max(1).parse(b.photos);if(photos.some(p=>!d.images.find(i=>i.id===p&&i.approved)))throw Error()
 r={id:'profile',values:Object.fromEntries(Object.entries(values).filter(([k])=>fields.includes(k.replace(/(Ta|Kn)$/,'')))),photos}
 }else if(['projects','news','albums'].includes(kind)){
 const info=record.parse(b)
 if(kind==='projects'&&(!info.title||!info.status||(info.start&&info.date&&info.start>info.date)))throw Error()
 if(kind==='news'&&(!info.title||!media.includes(info.category)))throw Error()
 if(kind==='albums'&&(!categories.slice(0,3).includes(info.category)||!info.photos.length))throw Error()
 if(info.published&&info.photos.some(p=>!d.images.some(i=>i.id===p&&i.approved&&i.category!==categories[3]&&(kind!=='albums'||i.category===info.category))))throw Error()
 r={id:d[kind].find(i=>i.id===b.id)?.id||key(),...info}
 }else throw Error()
 }
 await put('audit',{id:key(),user:auth.user,action:kind,target:r.id,updated})
 await put(kind,{...r,updated})
 return json({ok:true,id:r.id})
 }catch(e){return json({error:'Check fields, permissions and storage configuration.'},400)}
}
