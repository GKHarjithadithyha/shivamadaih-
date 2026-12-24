'use client'
import {useState,useEffect,useRef} from 'react'
import {MapPin,ArrowRight,ChevronLeft,ChevronRight,X,ZoomIn,Images} from 'lucide-react'
import {categories,phases,topics,statuses,media,Row} from '../lib/shared'
export const photo=(id:string,small=false)=>/^(work|meeting|inauguration)-\d{2}$/.test(id)
 ? '/gallery/'+id+(small?'-sm':'')+'.webp'
 : '/api/media?id='+id+(small?'&small=1':'')
export async function api(action:string,body:any={},file?:File){
 const f=new FormData();f.set('action',action);f.set('body',JSON.stringify(body));if(file)f.set('file',file)
 const res=await fetch('/api',{method:'POST',body:f})
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}
export function Form({ta,kn=false,mode,local}:{ta:boolean,kn?:boolean,mode:string,local:boolean}){
 const t=(a:string,b:string)=>ta?b:a
 const [result,set]=useState(''),[busy,wait]=useState(false)
 const track=mode==='track'
 return <form className="box grid gap-4" onSubmit={async e=>{
 e.preventDefault();const el=e.currentTarget,f=new FormData(el),file=f.get('file')
 wait(true);set('')
 try{const res=await api(mode,{...Object.fromEntries(f),consent:f.has('consent')},file instanceof File?file:undefined)
 set(track?t(res.status,[(kn?'ಸಲ್ಲಿಸಲಾಗಿದೆ':'சமர்ப்பிக்கப்பட்டது'),(kn?'ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ':'பரிசீலனையில்'),(kn?'ಪ್ರಗತಿಯಲ್ಲಿದೆ':'நடவடிக்கையில்'),(kn?'ಪರಿಹರಿಸಲಾಗಿದೆ':'தீர்வு காணப்பட்டது')][statuses.indexOf(res.status)]):t('Keep this private reference number',(kn?'ಈ ಖಾಸಗಿ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆಯನ್ನು ಉಳಿಸಿ':'இந்த ரகசிய எண்ணைச் சேமிக்கவும்'))+' • '+res.ref);if(!track)el.reset()
 }catch(err){set(String(err).includes('429')?t('Please wait a minute.',(kn?'ಒಂದು ನಿಮಿಷ ಕಾಯಿರಿ.':'ஒரு நிமிடம் காத்திருக்கவும்.')):track?t('Check the reference and mobile number.',(kn?'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ಮತ್ತು ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ.':'எண் மற்றும் கைபேசி எண்ணைச் சரிபார்க்கவும்.')):t('Unable to submit. Check the fields or contact the office.',(kn?'ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.':'சமர்ப்பிக்க இயலவில்லை. விவரங்களைச் சரிபார்க்கவும்.')))}finally{wait(false)}
 }}>
 {local&&<p className="notice">{t('Local test only. Use sample details. Nothing is sent to an office.',(kn?'ಸ್ಥಳೀಯ ಪರೀಕ್ಷೆ ಮಾತ್ರ. ಮಾದರಿ ವಿವರಗಳನ್ನು ಬಳಸಿ.':'உள்ளூர் சோதனை மட்டும். மாதிரி விவரங்களைப் பயன்படுத்தவும்.'))}</p>}
 {track?<label>{t('Reference number',(kn?'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ':'குறிப்பு எண்'))}<input name="ref" required pattern="[a-f0-9]{24}"/></label>:<label>{t('Full name',(kn?'ಪೂರ್ಣ ಹೆಸರು':'முழுப் பெயர்'))}<input name="name" required maxLength={200}/></label>}
 <label>{t('Mobile number (10 digits)',(kn?'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (10 ಅಂಕೆಗಳು)':'கைபேசி எண் (10 இலக்கங்கள்)'))}<input name="mobile" inputMode="numeric" pattern="[6-9][0-9]{9}" required/></label>
 {!track&&<>
 <label>{t('Village or ward',(kn?'ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್':'கிராமம் அல்லது வார்டு'))}<input name="ward" required/></label>
 <label>{t('Category',(kn?'ವರ್ಗ':'பிரிவு'))}<select name="category" defaultValue={mode==='contact'?'Other':'Roads'}>{topics.map((v,i)=><option key={v} value={v}>{t(v,[(kn?'ರಸ್ತೆಗಳು':'சாலைகள்'),(kn?'ಕುಡಿಯುವ ನೀರು':'குடிநீர்'),(kn?'ವಿದ್ಯುತ್':'மின்சாரம்'),(kn?'ನೈರ್ಮಲ್ಯ':'சுகாதாரம்'),(kn?'ಆರೋಗ್ಯ':'மருத்துவம்'),(kn?'ಶಿಕ್ಷಣ':'கல்வி'),(kn?'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು':'அரசுத் திட்டங்கள்'),(kn?'ಇತರೆ':'மற்றவை')][i])}</option>)}</select></label>
 <label>{t('Describe your request',(kn?'ಮನವಿಯ ವಿವರ':'கோரிக்கை விவரம்'))}<textarea required name="description" minLength={5} maxLength={4000}/></label>
 <label>{t('Supporting photo (optional, up to 4 MB)',(kn?'ಫೋಟೋ (ಐಚ್ಛಿಕ, 4 MB ವರೆಗೆ)':'புகைப்படம் (விருப்பம், 4 MB வரை)'))}<input type="file" accept="image/jpeg,image/webp,image/png" name="file"/></label>
 <label><input type="checkbox" name="consent" required/> {t('I consent to the office using my details to respond to this request.',(kn?'ಈ ಮನವಿಗೆ ಪ್ರತಿಕ್ರಿಯಿಸಲು ಕಚೇರಿ ನನ್ನ ವಿವರಗಳನ್ನು ಬಳಸಲು ಒಪ್ಪುತ್ತೇನೆ.':'இக்கோரிக்கைக்காக எனது விவரங்களைப் பயன்படுத்த ஒப்புக்கொள்கிறேன்.'))}</label></>}
 <button className="btn" disabled={busy}>{busy?'…':track?t('Check status',(kn?'ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ':'நிலை அறிய')):t('Submit',(kn?'ಸಲ್ಲಿಸಿ':'சமர்ப்பிக்க'))} <ArrowRight/></button>
 <strong role="status" className="break-all">{result}</strong></form>
}
// Browser lazy loading can request the entire photo grid several screens ahead.
function Thumbnail({id,alt,cover=false}:{id:string,alt:string,cover?:boolean}){
 const img=useRef<HTMLImageElement>(null)
 const [ready,setReady]=useState(false)
 useEffect(()=>{
 const element=img.current
 if(!element||!('IntersectionObserver' in window)){setReady(true);return}
 const observer=new IntersectionObserver(entries=>{
 if(entries.some(entry=>entry.isIntersecting)){setReady(true);observer.disconnect()}
 },{rootMargin:'180px 0px'})
 observer.observe(element)
 return ()=>observer.disconnect()
 },[])
 return <img ref={img} className={cover?'cover':'thumb'} decoding="async" loading="lazy" alt={alt} src={ready?photo(id,true):undefined}/>
}
function PhotoStrip({children,duplicate,kn,open}:{duplicate:React.ReactNode,children:React.ReactNode,kn:boolean,open:boolean}){
 const track=useRef<HTMLDivElement>(null)
 const hold=useRef(0)
 const [reduced,reduce]=useState(true)
 useEffect(()=>{
   const motion=matchMedia('(prefers-reduced-motion: reduce)')
   const sync=()=>reduce(motion.matches)
   sync()
   motion.addEventListener('change',sync)
   return ()=>motion.removeEventListener('change',sync)
 },[])
 function move(direction:number){
   const el=track.current
   if(!el||el.children.length<2)return
   hold.current=performance.now()+1300
   const width=el.children[1].getBoundingClientRect().left-el.children[0].getBoundingClientRect().left
   const end=el.scrollWidth-el.clientWidth
   if(!reduced){
     const cycle=width*el.children.length/2
     if(direction<0&&el.scrollLeft<width)el.scrollLeft+=cycle
     if(direction>0&&el.scrollLeft+width>end)el.scrollLeft-=cycle
   }
   const left=direction>0&&el.scrollLeft>=end-2?0:direction<0&&el.scrollLeft<=2?end:el.scrollLeft+direction*width
   el.scrollTo({left,behavior:reduced?'instant':'smooth'})
 }
 useEffect(()=>{
   if(open||reduced)return
   const el=track.current!
   let frame=0,last=0,x=el.scrollLeft,cycle=0
   function measure(){
     const first=el.children[0],copy=el.children[el.children.length/2]
     if(copy)cycle=copy.getBoundingClientRect().left-first.getBoundingClientRect().left
   }
   const size=new ResizeObserver(measure)
   size.observe(el)
   const hover=matchMedia('(hover: hover)')
   function tick(now:number){
     frame=requestAnimationFrame(tick)
     const dt=Math.min(now-last,50)
     last=now
     if(!cycle||document.hidden||now<hold.current||el.matches(':active, :has(:focus-visible)')||(hover.matches&&el.matches(':hover'))){
       x=el.scrollLeft
       return
     }
     if(Math.abs(el.scrollLeft-x)>1)x=el.scrollLeft
     x=(x+dt*0.034)%cycle
     el.scrollLeft=x
   }
   const observer=new IntersectionObserver(([entry])=>{
     cancelAnimationFrame(frame)
     if(entry.isIntersecting){last=performance.now();frame=requestAnimationFrame(tick)}
   })
   observer.observe(el)
   return ()=>{observer.disconnect();size.disconnect();cancelAnimationFrame(frame)}
 },[open,reduced])
 return <>
 <div className="photoControls">
 <button aria-label={kn?'ಹಿಂದಿನ ಚಿತ್ರ':'Previous photo'} onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
 <button aria-label={kn?'ಮುಂದಿನ ಚಿತ್ರ':'Next photo'} onClick={()=>move(1)}><ChevronRight size={18}/></button>
 </div>
 <div ref={track} className="work-grid photoStrip" onTouchStart={()=>hold.current=Infinity}
 onTouchEnd={()=>hold.current=performance.now()+1600} onTouchCancel={()=>hold.current=performance.now()+1600}
 onWheel={()=>hold.current=performance.now()+1200}>
 {children}{!reduced&&duplicate}
 </div>
 </>
}
export function Gallery({rows,inline=false,slide=false,ta,kn=false,kind='albums',fixed=''}:{rows:Row[],inline?:boolean,slide?:boolean,ta:boolean,kn?:boolean,kind?:string,fixed?:string}){
 const t=(a:string,b:string)=>ta?b:a
 const [cat,C]=useState(fixed),[limit,L]=useState(12),[selection,I]=useState<Row>(),[idx,N]=useState(-1),[zoom,Z]=useState(false)
 const [filters,F]=useState<Record<string,string>>({}),[q,Q]=useState(''),[reverse,R]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null),touch=useRef<{x:number,y:number}|null>(null)
 const album=kind==='albums',news=kind==='news'
 const val=(r:Row,k:string)=>ta&&r[k+(kn?'Kn':'Ta')]||r[k]||''
 const cats=album?categories.slice(0,3):news?media:Array.from(new Set(rows.map(r=>r.category)))
 const name=(s:string)=>ta?([...categories,...phases,...media].includes(s)?[(kn?'ಅಭಿವೃದ್ಧಿ ಕಾರ್ಯಗಳು':'வளர்ச்சிப் பணிகள்'),(kn?'ಉದ್ಘಾಟನೆ':'திறப்பு விழா'),(kn?'ಜನಸಭೆ':'மக்கள் சந்திப்பு'),(kn?'ಪರಿಶೀಲನೆ':'சரிபார்ப்பு'),(kn?'ಪ್ರಸ್ತಾವಿತ':'முன்மொழிவு'),(kn?'ಅನುಮೋದಿತ':'ஒப்புதல்'),(kn?'ಪ್ರಗತಿಯಲ್ಲಿದೆ':'நடைபெறுகிறது'),(kn?'ಪೂರ್ಣಗೊಂಡಿದೆ':'நிறைவு'),(kn?'ಪತ್ರಿಕೆ':'நாளிதழ்'),(kn?'ಪತ್ರಿಕಾ ಪ್ರಕಟಣೆ':'செய்திக் குறிப்பு'),(kn?'ಪ್ರಕಟಣೆ':'அறிவிப்பு'),(kn?'ಸಂದರ್ಶನ':'நேர்காணல்'),(kn?'ವೀಡಿಯೊ':'காணொளி'),(kn?'ಸಾಮಾಜಿಕ ಜಾಲತಾಣ':'சமூக ஊடகம்')][[...categories,...phases,...media].indexOf(s)]:s):s
 const year=(r:Row)=>[r.start,r.date].filter(Boolean).map(v=>v.slice(0,4))
 const item=rows.find(r=>r.id===selection?.id)
 const list=rows.filter(r=>(!cat||r.category===cat)&&Object.entries(filters).every(([k,v])=>!v||(k==='year'?year(r).includes(v):r[k]===v))&&[r.title,r.titleTa,r.titleKn,r.locationKn,r.descriptionKn,r.location,r.locationTa,r.description,r.descriptionTa,r.category].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>(reverse?1:-1)*String(a.date||a.start||'').localeCompare(b.date||b.start||''))
 function caption(row:Row,id:string){
   const place=row.places?.[id]
   return place?<span className="photoPlace"><MapPin size={15}/>{val(place,'location')}</span>:null
 }
 function thumbnails(copy=false){
   return list[0].photos.map((id:string,i:number)=><button key={id} aria-hidden={copy||undefined} tabIndex={copy?-1:0} onClick={()=>{I(list[0]);N(i);Z(false)}}><Thumbnail id={id} alt={name(list[0].category)+' '+(i+1)}/>{caption(list[0],id)}</button>)
 }
 function step(n:number){if(item){N((idx+n+item.photos.length)%item.photos.length);Z(false)}}
 useEffect(()=>{if(item){dialog.current?.showModal();dialog.current?.querySelector<HTMLButtonElement>('[data-close]')?.focus()}},[item,idx])
 return <>
 {inline&&list.length?<><div className="flex items-center gap-3 mb-4 text-sm">{list[0].draft&&<span className="rounded-full bg-orange-100 px-3 py-1">{kn?'ಸ್ಥಳೀಯ ಪೂರ್ವವೀಕ್ಷಣೆ':ta?'உள்ளூர் முன்னோட்டம்':'Local preview'}</span>}{list[0].photos.length} {kn?'ಚಿತ್ರಗಳು':ta?'படங்கள்':'photos'}</div>
 {slide?<PhotoStrip duplicate={thumbnails(true)} kn={kn} open={!!item}>{thumbnails()}</PhotoStrip>:<div className="work-grid">{thumbnails()}</div>}</>:<>
 {!fixed&&<div className={album?"albumFilters":"flex gap-3 flex-wrap mb-7"}>
 {album?['',...cats].map((s,i)=><button key={s} aria-pressed={cat===s} className={cat===s?'btn':'btn outlineBtn'} onClick={()=>{C(s);L(12)}}>{i===0?t('All Activities',(kn?'ಎಲ್ಲವೂ':'அனைத்தும்')):t(['','Development Works','Inaugurations','Public Meetings'][i],name(s))}</button>):<>
 <input className="grow" aria-label="Search" placeholder={t('Search…',(kn?'ಹುಡುಕಿ…':'தேடல்…'))} value={q} onChange={e=>Q(e.target.value)}/>
 <select aria-label="Category" value={cat} onChange={e=>C(e.target.value)}><option value="">{t('All categories',(kn?'ಎಲ್ಲಾ ವರ್ಗಗಳು':'அனைத்துப் பிரிவுகள்'))}</option>{cats.map(s=><option value={s} key={s}>{name(s)}</option>)}</select>
 {news?<button className="btn outlineBtn" onClick={()=>R(!reverse)}>{reverse?t('Oldest first',(kn?'ಹಳೆಯವು ಮೊದಲು':'பழையவை முதலில்')):t('Newest first',(kn?'ಹೊಸವು ಮೊದಲು':'புதியவை முதலில்'))}</button>:['location','year','status'].map((k,i)=><select aria-label={k} key={k} onChange={e=>F({...filters,[k]:e.target.value})}><option value="">{t(['Location','Year','Status'][i],[(kn?'ಸ್ಥಳ':'இடம்'),(kn?'ವರ್ಷ':'ஆண்டு'),(kn?'ಸ್ಥಿತಿ':'நிலை')][i])}</option>{(k==='status'?phases:Array.from(new Set(rows.flatMap(r=>k==='year'?year(r):[r[k]]).filter(Boolean)))).map(v=><option key={v} value={v}>{name(v)}</option>)}</select>)}</>}
 </div>}
 {!list.length&&<p className="empty"><Images/>{t('No published entries match this selection.',(kn?'ಈ ಆಯ್ಕೆಗೆ ಯಾವುದೇ ಪ್ರಕಟಿತ ದಾಖಲೆಗಳಿಲ್ಲ.':'இந்தப் பிரிவில் பதிவுகள் இல்லை.'))}</p>}
 <div className="cards">{list.slice(0,limit).map(r=><article key={r.id} className="box">
 {r.photos.length>0&&<button className="block w-full" onClick={()=>{I(r);N(-1)}}><Thumbnail cover id={r.photos[0]} alt={val(r,'title')||name(r.category)}/></button>}
 {r.draft&&<div className="text-sm mb-2">{kn?'ಕರಡು':ta?'வரைவு':'Draft'} · {r.photos.length} {kn?'ಚಿತ್ರಗಳು':ta?'படங்கள்':r.photos.length===1?'photo':'photos'}</div>}
 <small>{name(r.category)} {r.status&&' • '+name(r.status)}</small>
 <h3>{val(r,'title')||name(r.category)}</h3><p>{[val(r,'location'),r.start&&t('Start ',(kn?'ಆರಂಭ ':'தொடக்கம் '))+r.start,r.date&&(!album&&!news?t('Completion ',(kn?'ಮುಕ್ತಾಯ ':'நிறைவு ')):'')+r.date,r.budget&&'₹'+r.budget].filter(Boolean).join(' · ')}</p>
 <p>{val(r,'description')}</p>{r.link&&<a href={r.link}>{t('View source',(kn?'ಮೂಲ':'ஆதாரம்'))}</a>}
 {r.photos.length>0&&<button className="link" onClick={()=>{I(r);N(-1)}}>{t('View album',(kn?'ಚಿತ್ರಸಂಪುಟ ನೋಡಿ':'படங்களைப் பார்க்க'))} ({r.photos.length}) <ArrowRight/></button>}</article>)}</div>
 {list.length>limit&&<button className="btn mt-6" onClick={()=>L(limit+12)}>{t('Load more',(kn?'ಇನ್ನಷ್ಟು':'மேலும்'))}</button>}
 </>}
 <dialog aria-label={kn?'ಚಿತ್ರಸಂಪುಟ':'Gallery'} ref={dialog} onClose={()=>I(undefined)} onKeyDown={e=>{if(idx>=0&&e.key==='ArrowRight')step(1);if(idx>=0&&e.key==='ArrowLeft')step(-1)}}>
 {item&&<><div className="viewerTools flex items-center justify-between p-4"><strong aria-live="polite">{val(item,'title')||name(item.category)} {idx>=0&&(idx+1)+' / '+item.photos.length}{idx>=0&&caption(item,item.photos[idx])}</strong>
 {idx>=0&&<button aria-label={kn?"ಹಿಗ್ಗಿಸಿ":"Zoom"} onClick={()=>Z(!zoom)}><ZoomIn/></button>}<button data-close aria-label={kn?"ಮುಚ್ಚಿ":"Close"} onClick={()=>idx>=0&&!inline?N(-1):dialog.current?.close()}><X/></button></div>
 {idx<0?<div className="cards">{item.photos.map((p:string,i:number)=><button className="placeTile" key={p} onClick={()=>{N(i);Z(false)}}><img src={photo(p,true)} loading="lazy" alt={name(item.category)+' '+(i+1)}/>{caption(item,p)}</button>)}</div>:<div className={item.photos.length===1?"viewer single":"viewer"}>
 <button hidden={item.photos.length===1} aria-label={kn?"ಹಿಂದಿನ":"Previous"} onClick={()=>step(-1)}><ChevronLeft/></button><div className="overflow-auto" onTouchStart={e=>{touch.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null}} onTouchCancel={()=>touch.current=null} onTouchEnd={e=>{
 const start=touch.current;touch.current=null
 if(!start||zoom||item.photos.length<2)return
 const dx=start.x-e.changedTouches[0].clientX,dy=start.y-e.changedTouches[0].clientY
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)step(Math.sign(dx))
 }}><img className={zoom?'zoom':''} key={item.photos[idx]} src={photo(item.photos[idx])} alt={val(item,'title')||name(item.category)||t('Photo','ಚಿತ್ರ')}/></div><button hidden={item.photos.length===1} aria-label={kn?"ಮುಂದಿನ":"Next"} onClick={()=>step(1)}><ChevronRight/></button></div>}</>}
 </dialog></>
}

