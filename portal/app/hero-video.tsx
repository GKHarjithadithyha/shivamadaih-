'use client'
import {useEffect,useRef,useState} from 'react'
import {Pause,Play} from 'lucide-react'

export default function HeroVideo({kn}:{kn:boolean}){
 const video=useRef<HTMLVideoElement>(null)
 const [enabled,setEnabled]=useState(false)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
   const motion=matchMedia('(prefers-reduced-motion: reduce)')
   const sync=()=>setEnabled(!motion.matches&&!(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData)
   sync()
   motion.addEventListener('change',sync)
   return ()=>motion.removeEventListener('change',sync)
 },[])
 useEffect(()=>{
   const node=video.current!
   if(!enabled){node.pause();return}
   if(!node.src)node.src=matchMedia('(max-width: 700px)').matches?'/flags-mobile.mp4':'/flags.mp4'
   let current=true,visible=true
   function update(){
     if(!visible||document.hidden){node.pause();return}
     node.muted=true
     node.play().catch(err=>{if(current&&err.name!=='AbortError')setEnabled(false)})
   }
   const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()})
   observer.observe(node)
   document.addEventListener('visibilitychange',update)
   return ()=>{current=false;observer.disconnect();document.removeEventListener('visibilitychange',update)}
 },[enabled])
 const label=enabled?(kn?'ಹಿನ್ನೆಲೆ ವೀಡಿಯೊ ವಿರಾಮಗೊಳಿಸಿ':'Pause background video'):(kn?'ಹಿನ್ನೆಲೆ ವೀಡಿಯೊ ಪ್ಲೇ ಮಾಡಿ':'Play background video')
 return <>
 <video className="flagsFilm" ref={video} muted playsInline loop preload="none" poster="/flags.webp" aria-hidden="true" onError={()=>setFailed(true)}/>
 {!failed&&<button type="button" className="filmToggle" aria-label={label} title={label} onClick={()=>setEnabled(!enabled)}>{enabled?<Pause size={18}/>:<Play size={18}/>}</button>}
 </>
}
