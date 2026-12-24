import {residentAction} from '../../lib/workflow'
import {asset,db,key,load,local,put,root,sign} from '../../lib/db'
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
 const bucket=sign(process.env.VERCEL?req.headers.get('x-vercel-forwarded-for')||'anon':'local')
 if(local){
 const recent=(limits.get(bucket)||[]).filter(n=>n>Date.now()-60000)
 if(recent.length>=(15))return json({},429)
 limits.set(bucket,[...recent,Date.now()])
 }else{
 const {data,error}=await db().rpc('permit_request',{bucket,cap:15})
 if(error||!data)return json({},429)
 }
 const form=await req.formData(),action=form.get('action'),b=JSON.parse(String(form.get('body'))),file=form.get('file')
 if(['submit','contact','challenge','verify','track','respond'].includes(String(action)))return await residentAction(String(action),b,file,saveImage)
 return json({},404)
 }catch(e){return json({error:'Check fields, permissions and storage configuration.'},400)}
}
