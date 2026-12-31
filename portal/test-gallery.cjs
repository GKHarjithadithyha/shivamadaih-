const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.env.GALLERY_TEST_URL||'http://127.0.0.1:3000'

async function check(){
 const manifest=await (await fetch(base+'/gallery/manifest.json')).json()
 const ids=manifest.albums.flatMap(album=>album.photos)
 assert.deepEqual(manifest.albums.map(album=>album.photos.length),[10,10,10])
 assert.equal(new Set(ids).size,30)
 assert.equal(manifest.images.filter(i=>i.location&&i.locationKn).length,5)
 for(const id of ids){
   for(const suffix of ['','-sm']){
     const res=await fetch(base+'/gallery/'+id+suffix+'.webp')
     assert.equal(res.status,200,id)
     assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii',8,12),'WEBP')
   }
 }
 console.log('All 60 public assets passed')
 // Editorial gallery pages: ten bundled photographs plus the ones in their own folder.
 const totals={}
 for(const [path,folder] of [['works','completed-works'],['inaugurations','inaugurations'],['meetings','public-meetings']]){
   const added=await (await fetch(base+'/gallery/'+folder+'/manifest.json')).json()
   for(const {id} of added){
     for(const size of ['full','thumbs']){
       const res=await fetch(base+'/gallery/'+folder+'/'+size+'/'+id+'.webp')
       assert.equal(res.status,200,id)
       assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii',8,12),'WEBP')
     }
   }
   totals[path]=10+added.length
   console.log(folder,'assets passed:',added.length*2)
 }
 const browser=await chromium.launch({channel:'chrome'})
 try{
   for(const width of [390,1440]){
     const page=await browser.newPage({viewport:{width,height:860},reducedMotion:'reduce',hasTouch:width<500})
     page.setDefaultTimeout(10000)
     for(const lang of ['', '/kn']){
       await page.goto(base+lang+'/',{waitUntil:'networkidle'})
       assert.equal(await page.locator('.photoStrip').count(),3)
       assert.equal(await page.locator('.photoStrip .photoPlace').count(),5)
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
       const photo=page.locator(width<=700?'.showcase .slide':'.photoStrip button').first()
       await photo.scrollIntoViewIfNeeded()
       await page.waitForFunction(img=>img.naturalWidth>0,await photo.locator('img').elementHandle())
       await photo.click()
       await page.waitForFunction(()=>document.querySelector('dialog[open] .viewer img')?.naturalWidth>0)
     }
     // Editorial galleries show twelve, then twelve more at a time, until all are listed.
     for(const [path,total] of Object.entries(totals)){
       await page.goto(base+'/'+path,{waitUntil:'networkidle'})
       const tiles=page.locator('.editorialGrid button')
       assert.equal(await tiles.count(),Math.min(12,total),path)
       for(let shown=12;shown<total;){
         await page.locator('.editorialMore').click()
         shown=Math.min(shown+12,total)
         assert.equal(await tiles.count(),shown,path)
       }
       assert.equal(await page.locator('.editorialMore').count(),0,path)
     }
     await page.goto(base+'/gallery',{waitUntil:'networkidle'})
     assert.equal(await page.locator('.albumGrid article').count(),3,'gallery')
     console.log(width,'bilingual homepage, viewer, listings and gallery passed')
     await page.close()
   }
 }finally{await browser.close()}
}
check().catch(error=>{console.error(error);process.exitCode=1})
