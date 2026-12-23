const {chromium}=require('playwright'),assert=require('assert/strict'),sharp=require('sharp')
;(async()=>{
const browser=await chromium.launch({channel:'chrome'})
try{
const page=await browser.newPage()
for(const [w,h] of [[1440,900],[1280,800],[820,1100],[390,844],[320,700]]){
 await page.setViewportSize({width:w,height:h})
 for(const l of ['','kn']){
 await page.goto('http://127.0.0.1:3000/'+l)
 await page.waitForTimeout(460)
 const info=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.lang,document.querySelector('.leader').naturalWidth,document.querySelectorAll('.entry').length])
 console.log(w,l,info)
 const img=await page.screenshot({path:'.local/home'+w+l+'.png'})
 await sharp(img).resize({width:Math.min(800,w)}).toFile('.local/preview'+w+l+'.png')
 assert(info[0]<=w+1&&info[1]===(l||'en')&&info[2]>0&&info[3]===9)
 }
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
