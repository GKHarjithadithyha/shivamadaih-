// Explicit, private one-way seed. No local approvals are transferred.
const fs=require('node:fs'), path=require('node:path')
const cloud=require('cloudinary').v2
const {createClient}=require('@supabase/supabase-js')
const env=process.env
if(env.LOCAL_ONLY||!env.CLOUDINARY_URL||!env.SUPABASE_SERVICE_ROLE_KEY||process.argv[2]!=='--private-import')throw Error('Configure hosting credentials and explicitly request --private-import.')
const client=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY)
const root=path.resolve('../private-media')
const gallery=JSON.parse(fs.readFileSync(path.join(root,'gallery.json')))
async function main(){
 for(const kind of ['images','albums']){
 for(const body of gallery[kind]){
 if(body.approved||body.published)throw Error('Expected unapproved seed data')
 if(kind==='images')for(const suffix of ['','-sm']){
 const name=body.id+suffix
 await cloud.uploader.upload(path.join(root,name+'.webp'),{type:'authenticated',public_id:'office/'+name,overwrite:false,resource_type:'image'})
 }
 const {error}=await client.from('records').upsert({id:body.id,kind,body},{ignoreDuplicates:true})
 if(error)throw error
 console.log(kind,body.id)
 }
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
