const {chromium}=require('playwright'),assert=require('node:assert/strict'),sharp=require('sharp')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const [width,height] of [[1440,900],[768,1024],[390,844],[320,568]]){
 const p=await b.newPage({viewport:{width,height},hasTouch:width<900})
 p.setDefaultTimeout(10000)
 const movies=[]
 p.on('request',r=>{if(r.url().endsWith('.mp4'))movies.push(r.url())})
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.goto('http://127.0.0.1:3000/'+(width===320?'kn':''),{waitUntil:'networkidle'})
 assert.equal(movies.length,0)
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.waitForFunction(()=>{const v=document.querySelector('video');return !v.paused&&v.currentTime>.25&&v.muted&&v.loop&&v.playsInline})
 assert(movies[0].endsWith(width<=700?'flags-mobile.mp4':'flags.mp4'))
 const toggle=p.locator('.filmToggle')
 await toggle.click()
 await p.waitForFunction(()=>document.querySelector('video').paused)
 const pic=await p.screenshot({path:'.local/hero-'+width+'.png'})
 await sharp(pic).resize(Math.min(760,width)).toFile('.local/film'+width+'.png')
 await toggle.click()
 await p.waitForFunction(()=>!document.querySelector('video').paused)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await p.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
 await p.waitForFunction(()=>document.querySelector('video').paused)
 console.log(width,'passed')
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
