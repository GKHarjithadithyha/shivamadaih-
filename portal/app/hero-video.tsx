'use client'
import {useEffect,useRef,useState} from 'react'

export default function HeroVideo(){
 const video=useRef<HTMLVideoElement>(null)
 const [enabled,setEnabled]=useState(false)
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
 return <video className="flagsFilm" ref={video} muted playsInline loop preload="none" poster="/flags.webp" aria-hidden="true"/>
}
