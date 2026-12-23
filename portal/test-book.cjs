const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict')
const base='http://127.0.0.1:3000',env=fs.readFileSync('.env.local','utf8')
async function run(){
 const book='.local/books-book.json'
 assert(env.includes('LOCAL_ONLY=1')&&!fs.existsSync(book),'Only test on a fresh local publication module')
 const browser=await chromium.launch({channel:'chrome'}),prior=new Set(fs.readdirSync('.local'))
 try{
 const p=await browser.newPage()
 await p.setContent('<h1>Temporary publication test</h1>')
 const bytes=await p.pdf()
 const post=async(action,body,upload=false)=>{
 const result=await p.request.post(base+'/api',{headers:{Origin:base},multipart:{action,body:JSON.stringify(body),...(upload?{file:{buffer:bytes,mimeType:'application/pdf',name:'temporary.pdf'}}:{})}})
 assert.equal(result.status(),200)
 }
 await post('login',{password:env.match(/LOCAL_PASSWORD=(\w+)/)[1]})
 const sample={summary:'Temporary publication test',summaryKn:'ಪರೀಕ್ಷೆ',photos:[],published:false}
 await post('books',sample,true)
 assert.equal((await p.request.get(base+'/api/book')).status(),404)
 await post('books',{...sample,published:true})
 await p.goto(base+'/kn/publication')
 assert.equal(await p.locator('a[download],a[href="/api/book?download=1"]').count(),1)
 assert.deepEqual(await (await p.request.get(base+'/api/book')).body(),bytes)
 assert.match((await p.request.get(base+'/api/book?download=1')).headers()['content-disposition'],/attachment/)
 await post('books',sample)
 assert.equal((await p.request.get(base+'/api/book')).status(),404)
 console.log('Private draft, Kannada page, PDF reading, download, withdrawal OK')
 }finally{
 await browser.close()
 if(fs.existsSync(book)){
 const r=JSON.parse(fs.readFileSync(book)).r
 if(r.summary==='Temporary publication test'&&/^[a-f0-9]{24}$/.test(r.document)){
 fs.unlinkSync('../private-media/'+r.document+'.pdf')
 fs.unlinkSync(book)
 }}
 for(const name of fs.readdirSync('.local'))if(!prior.has(name)&&name.startsWith('audit-')&&JSON.parse(fs.readFileSync('.local/'+name)).r.target==='book')fs.unlinkSync('.local/'+name)
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
