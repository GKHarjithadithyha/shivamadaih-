const fs=require('fs'),assert=require('assert/strict'),{request}=require('playwright')
const u='http://127.0.0.1:3000'
const env=fs.readFileSync('.env.local','utf8')
assert(env.includes('LOCAL_ONLY=1'))
const ids=new Set(),media=new Set()
async function test(){
 const office=await request.newContext({baseURL:u,extraHTTPHeaders:{origin:u},timeout:95000})
 const citizen=await request.newContext({baseURL:u})
 const post=async(action,body={},file,status=200)=>{
 const response=await office.post('/api',{multipart:{action,body:JSON.stringify(body),...(file?{file:{name:'test-illustration.webp',mimeType:'image/webp',buffer:fs.readFileSync('public/hero.webp')}}:{})}})
 assert.equal(response.status(),status,action)
 const result=await response.json()
 if(result.id)ids.add(result.id)
 return result
 }
 try{
 await post('login',{password:env.match(/LOCAL_PASSWORD=(\w+)/)[1]})
 const {id}=await post('upload',{},true)
 media.add(id)
 const d=await post('dashboard')
 const i=d.images.find(x=>x.id===id)
 console.log('Local AI upload',i.category,i.score)
 assert.equal(typeof i.score,'number')
 const a={category:'Work',published:true,title:'Temporary illustration',photos:[id]}
 await post('albums',a,false,400)
 await post('images',{id,category:'Needs Review',approved:true})
 assert(!(await post('dashboard')).images.find(x=>x.id===id).approved)
 await post('images',{id,category:'Work',approved:true})
 const get=async()=> (await citizen.get('/api/media?id='+id)).status()
 assert.equal(await get(),404)
 const album=await post('albums',a)
 assert.equal(await get(),200)
 await post('albums',{...a,id:album.id,published:false})
 assert.equal(await get(),404)
 const project=await post('projects',{...a,published:false,status:'Approved',budget:'100',date:'2026-01-01'})
 await post('projects',{...a,id:project.id,published:false,status:'Completed'})
 await post('news',{...a,published:false,category:'Announcement'})
 await post('logout')
 console.log('Approval gate, private draft, release, withdrawal, project and news edits OK')
 }finally{
 await citizen.dispose();await office.dispose()
 for(const filename of fs.readdirSync('.local').filter(n=>n.endsWith('.json'))){
 const path='.local/'+filename
 const {kind,r}=JSON.parse(fs.readFileSync(path))
 if(ids.has(r.id)||(kind==='audit'&&ids.has(r.target)))fs.unlinkSync(path)
 }
 for(const id of media)for(const suffix of ['','-sm'])fs.unlinkSync('../private-media/'+id+suffix+'.webp')
 }
}
test().catch(e=>{console.error(e);process.exitCode=1})
