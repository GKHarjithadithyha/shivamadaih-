const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
async function main(){
 const browser=await chromium.launch({channel:'chrome'})
 const baseURL='http://127.0.0.1:3000'
 fs.mkdirSync('.local',{recursive:true})
 try{
 const p=await browser.newPage({baseURL,isMobile:true,hasTouch:true,deviceScaleFactor:3,viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(8000)
 const snap=name=>p.screenshot({path:'.local/mobile-'+name+'.png',scale:'css'})
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&innerWidth<=screen.width+1),p.url())
 await p.goto('/',{waitUntil:'networkidle'})
 console.log('Initial resources',await p.evaluate(()=>({portrait:document.querySelector('.leader').currentSrc,bytes:performance.getEntriesByType('resource').reduce((sum,e)=>sum+e.transferSize,0),photos:performance.getEntriesByType('resource').filter(e=>e.name.includes('/api/media')).length})))
 await snap('home')
 await p.locator('.hamb').tap()
 await p.locator('nav button').tap()
 await snap('menu')
 await p.locator('nav a[href="/gallery"]').tap()
 await p.waitForURL('**/gallery')
 if(await p.locator('article').count()){
 await p.waitForFunction(()=>document.querySelector('article img')?.naturalWidth)
 await snap('gallery')
 await p.locator('article img').first().tap()
 await p.locator('dialog img').first().tap()
 await p.waitForFunction(()=>document.querySelector('.viewer img')?.naturalWidth)
 await snap('viewer')
 if(await p.locator('.viewer button:visible').count()){
 const prior=await p.locator('.viewer img').getAttribute('src')
 const client=await p.context().newCDPSession(p)
 for(const [type,x] of [['touchStart',310],['touchMove',215],['touchMove',80],['touchEnd',0]]){
 await client.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:330}]:[]})
 }
 await p.waitForFunction(src=>document.querySelector('.viewer img').getAttribute('src')!==src,prior)
 await p.locator('[aria-label="Previous"]').tap()
 assert.equal(await p.locator('.viewer img').getAttribute('src'),prior)
 }
 await p.setViewportSize({width:844,height:390})
 await snap('landscape')
 await p.locator('[data-close]').tap()
 await p.keyboard.press('Escape')
 }
 for(const [width,height] of [[320,568],[360,740],[390,844],[430,932],[844,390],[768,1024]]){
 await p.setViewportSize({width,height})
 for(const url of ['/','/kn','/services','/kn/services','/works','/gallery','/admin']){
 await p.goto(url)
 await fit()
 if(url==='/kn/services'){
 await p.locator('.issueGrid button').first().tap()
 await p.locator('textarea').fill('Example')
 await p.locator('.switch [lang=en]').tap()
 assert.equal(await p.locator('textarea').inputValue(),'Example')
 assert(await p.locator('textarea').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=16))
 await fit()
 }
 }
 console.log(width,height,'OK')
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
