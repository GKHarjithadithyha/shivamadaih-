const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {chromium}=require('../portal/node_modules/playwright')
process.chdir(__dirname)
const pub='http://127.0.0.1:3000',admin='http://127.0.0.1:3001'
const env=fs.readFileSync('../admin/.env.local','utf8')
assert(env.includes('LOCAL_ONLY=1')&&fs.readFileSync('../portal/.env.local','utf8').includes('LOCAL_ONLY=1'))
const password=env.match(/^LOCAL_PASSWORD=(.+)$/m)[1]
const marker='Test-'+crypto.randomUUID().replace(/[0-9]/g,'x'),ids=new Set()
let cookie='',resident=''
async function call(base,action,body={},status=200,anon=false){
 const f=new FormData()
 f.set('action',action);f.set('body',JSON.stringify(body))
 const r=await fetch(base+'/api',{method:'POST',headers:{origin:base,cookie:anon?'':base===admin?cookie:resident},body:f})
 assert.equal(r.status,status,action+' returned '+r.status)
 const c=r.headers.get('set-cookie')?.split(';')[0]
 if(c){if(base===admin)cookie=c;else resident=c}
 return r.json()
}
async function main(){
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({reducedMotion:'reduce'})
 p.setDefaultTimeout(12000)
 await p.goto(pub,{waitUntil:'networkidle'})
 for(const width of [320,360,390,430,768,1024,1440]){
   await p.setViewportSize({width,height:860})
   for(const lang of ['kn','en']){
     await p.locator('button[lang="'+lang+'"]').click()
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+width)
     assert.equal(await p.locator('a[href*="undefined"],a[href*="/admin"]').count(),0)
     assert.equal(await p.locator('.photoStrip').count(),3)
   }
 }
 console.log('Home, seven widths, both languages passed')
 await p.goto(pub+'/services',{waitUntil:'networkidle'})
 await p.locator('#case .issueGrid button').first().click()
 await p.locator('#case textarea').first().fill(marker)
 await p.locator('button[lang="kn"]').click()
 assert.equal(await p.locator('#case textarea').first().inputValue(),marker)
 console.log('Unsent bilingual complaint passed')
 await call(pub,'dashboard',{},404)
 await call(admin,'dashboard',{},401)
 await call(admin,'login',{password:'wrong'},401)
 await call(admin,'login',{password})
 await call(admin,'dashboard',{},401)
 await call(admin,'login',{password,code:fs.readFileSync('../admin/.local/code.txt','utf8')})
 const dashboard=()=>call(admin,'dashboard')
 const data=await dashboard()
 assert.equal(data.role,'admin')
 const photo=data.images.find(i=>i.approved).id
 const post={section:'upcoming',title:marker,titleKn:'ಪರೀಕ್ಷೆ',description:'QA',descriptionKn:'ಪರೀಕ್ಷೆ',tags:['Roads'],photos:[photo],published:true}
 const {id}=await call(admin,'posts',post);ids.add(id)
 const has=async path=>(await (await fetch(pub+path)).text()).includes(marker)
 assert(await has('/upcoming'))
 const current=async()=>(await dashboard()).posts.find(x=>x.id===id)
 await call(admin,'posts',{...await current(),section:'works',photos:[]},400)
 assert(await has('/upcoming'))
 await call(admin,'posts',{...await current(),section:'works',published:false})
 assert(!await has('/upcoming')&&!await has('/works'))
 await call(admin,'posts',{...await current(),published:true})
 assert(await has('/works'))
 await p.goto(pub+'/works',{waitUntil:'networkidle'})
 await p.locator('.filters button').filter({hasText:'Roads'}).first().click()
 await p.locator('.post').filter({hasText:marker}).click()
 await p.locator('button[lang="kn"]').click()
 assert.equal(await p.locator('article.detail h2').innerText(),post.titleKn)
 await p.locator('article.detail button.link').first().click()
 assert.equal(await p.locator('.filters [aria-pressed=true]').count(),1)
 await call(admin,'posts',{...await current(),delete:true})
 assert(!await has('/works'))
 console.log('Private login, publishing, failure, completion draft, publishing and deletion passed')
 const mobile='9000000000'
 const {ref}=await call(pub,'submit',{name:marker,mobile,category:'Roads',ward:'QA',description:marker,consent:true})
 const ticket=(await dashboard()).tickets.find(t=>t.ref===ref);ids.add(ticket.id)
 await call(pub,'track',{ref},403)
 const {challenge,demo}=await call(pub,'challenge',{ref,mobile});ids.add(challenge)
 await call(pub,'verify',{ref,challenge,code:demo})
 await call(pub,'track',{ref},403,true)
 await call(admin,'tickets',{...ticket,status:'Resolved',notes:marker,assigned:'',department:'',reference:'',forwarded:'',update:'QA complete',updateKn:''})
 const result=await call(pub,'track',{ref})
 assert(!JSON.stringify(result).includes(marker))
 assert.equal(result.status,'Resolved')
 const story={...post,caseId:ticket.id,redacted:true,permission:true,story:true,section:'works'}
 const draft=await call(admin,'story',story);ids.add(draft.id)
 assert(!await has('/works'))
 const review=(await dashboard()).posts.find(x=>x.id===draft.id)
 assert(!review.published&&!review.caseId)
 await call(admin,'posts',{...review,published:true},400)
 await call(admin,'posts',{...review,published:true,permission:true,redacted:true},403)
 await call(admin,'posts',{...review,published:true,reviewed:true,redacted:true,permission:true})
 assert(await has('/works'))
 const live=(await dashboard()).posts.find(x=>x.id===draft.id)
 await call(admin,'posts',{...live,delete:true})
 console.log('Separate story approval and deletion passed')
 assert.equal((await call(pub,'respond',{ref,choice:'reopen',note:'Retry'})).status,'Reopened')
 assert(!await has('/services'))
 console.log('Private tracking, internal notes, resolution and reopening passed')
 }finally{
 await b.close()
 const dir='../portal/.local/'
 for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.json'))){
   const {kind,r}=JSON.parse(fs.readFileSync(dir+name))
   if((kind==='audit'&&ids.has(r.target))||(['tickets','posts','challenges'].includes(kind)&&ids.has(r.id))||r.title===marker||r.name===marker)fs.unlinkSync(dir+name)
 }
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
