// Run on the office workstation, never inside serverless functions.
const {createClient}=require('@supabase/supabase-js')
const cloud=require('cloudinary').v2, fs=require('fs/promises'), path=require('path')
const exec=require('util').promisify(require('child_process').execFile)
const env=process.env
if(env.LOCAL_ONLY||!env.CLOUDINARY_URL||!env.SUPABASE_SERVICE_ROLE_KEY)throw Error('Missing production configuration')
const client=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY)
async function run(){
 const rows=[]
 for(let offset=0;;offset+=500){
 const {data,error}=await client.from('records').select('body').eq('kind','images').order('id').range(offset,offset+499)
 if(error)throw error
 rows.push(...data.map(r=>r.body))
 if(data.length<500)break
 }
 const folder=await fs.mkdtemp(path.resolve('../private-media/worker-'))
 try{
 for(const image of rows){
 if(image.approved||image.score!=null||image.category!=='Needs Review'||!image.updated||!/^[a-f0-9]{24}$/.test(image.id))continue
 const url=cloud.url('office/'+image.id+'.webp',{type:'authenticated',secure:true,sign_url:true})
 const response=await fetch(url)
 if(!response.ok)throw Error('Cannot read private image')
 const file=path.join(folder,image.id+'.webp')
 await fs.writeFile(file,Buffer.from(await response.arrayBuffer()))
 const result=await exec(path.resolve('../.venv/Scripts/python.exe'),[path.resolve('../upload_clip.py'),file])
 const guess=JSON.parse(result.stdout)
 const near=rows.find(i=>i.id!==image.id&&i.hash&&(BigInt(i.hash)^BigInt(guess.hash)).toString(2).replaceAll('0','').length<=24)?.id
 const {error}=await client.from('records').update({body:{...image,...guess,near}}).eq('kind','images').eq('id',image.id).eq('body->>updated',image.updated)
 if(error)throw error
 Object.assign(image,guess)
 console.log(image.id,guess.category)
 await fs.unlink(file)
 }
 }finally{await fs.rm(folder,{recursive:true,force:true})}
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
