'use client'
import {useState,useEffect} from 'react'
import {Landmark,Menu,X,ArrowRight,ChevronDown,FilePenLine,SearchCheck,Construction} from 'lucide-react'
import {Data,fields,names,kannada,paths} from '../lib/shared'
import {PageSections} from './public-sections'
import {photo} from './widgets'
import dynamic from 'next/dynamic'
const Admin=dynamic(()=>import('./admin'))
export default function Portal({page,kn:initial,data,local}:{page:number,ta:boolean,kn:boolean,data:Data,local:boolean}){
 const [signed,A]=useState(false)
 const [kn,K]=useState(initial),[menu,M]=useState(false),[more,B]=useState(false),[large,L]=useState(false)
 const t=(en:string,k:string)=>kn?k:en
 const p=data.profile[0],settings=data.settings[0]
 const v=(i:number)=>p?.values[fields[i]+(kn?'Kn':'')]||p?.values[fields[i]]||''
 const org=v(0)||t('R. Shivamadaiah','ಆರ್. ಶಿವಮಾದಯ್ಯ')
 const n=kn?kannada:names
 const route=(i:number,k=kn)=>(k?'/kn':'')+(i?'/'+paths[i]:'')||'/'
 const nav=(i:number)=><a key={i} href={route(i)} aria-current={page===i?'page':undefined}>{n[i]}</a>
 useEffect(()=>{
 if(!menu&&!more)return
 const close=()=>{M(false);B(false)}
 const outside=(event:Event)=>{if(!(event.target as HTMLElement).closest('header'))close()}
 const keyboard=(event:KeyboardEvent)=>{if(event.key==='Escape'){close();document.querySelector<HTMLButtonElement>('.hamb')?.focus()}}
 const resize=window.matchMedia('(max-width:1270px)')
 resize.addEventListener('change',close)
 document.addEventListener('pointerdown',outside)
 document.addEventListener('keydown',keyboard)
 return ()=>{resize.removeEventListener('change',close);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',keyboard)}
 },[menu,more])
 function language(k:boolean){K(k);history.replaceState(history.state,'',route(page,k)+location.search+location.hash);M(false);B(false)}
 useEffect(()=>{document.documentElement.lang=kn?'kn':'en';document.title=n[page]+' | '+org},[kn,page])
 useEffect(()=>{if(page!==12)fetch('/api/session',{cache:'no-store'}).then(r=>A(r.ok)).catch(()=>{})},[page])
 const logo=settings?.logo?<img src={photo(settings.logo,true)} alt="" width="52"/>:<span><Landmark size={30}/></span>
 return <>
 <a className="sr-only focus:not-sr-only" href="#main">{t('Skip to content','ವಿಷಯಕ್ಕೆ ಹೋಗಿ')}</a>
 <header><div className="stripe"/><div className="wrap flex items-center justify-between gap-3"><a className="brand" href={route(0)}>{logo}<div>{org}<em>{v(1)||t('Public service portal','ಜನಸೇವಾ ತಾಣ')}</em></div></a>
 <nav id="main-nav" aria-label={t('Main navigation','ಮುಖ್ಯ ಮೆನು')} className={menu?'open':''}>{nav(0)}{nav(1)}<div className="relative"><button className={[3,4,5,13].includes(page)?'selected':''} aria-expanded={more} onClick={()=>B(!more)}>{t('Our Work','ನಮ್ಮ ಕಾರ್ಯಗಳು')}<ChevronDown size={15}/></button>{more&&<div className="drop">{[3,4,5,13,6,7].map(nav)}</div>}</div>{nav(8)}{nav(14)}{nav(9)}</nav>
 <div className="switch"><button className={kn?'chosen':''} onClick={()=>language(true)} lang="kn">ಕನ್ನಡ</button><button className={!kn?'chosen':''} onClick={()=>language(false)} lang="en">English</button></div>
 <button className="hamb" aria-label={t('Menu','ಮೆನು')} aria-controls="main-nav" aria-expanded={menu} onClick={()=>{M(!menu);B(false)}}>{menu?<X/>:<Menu/>}</button></div></header>
 <main id="main" inert={menu}>
 {page===0?<><div className="mast">
 <svg className="ribbons" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
 <path fill="#FF9933" d="M280 650C525 365 684 473 1040 25V600Z"/>
 <path fill="white" d="M288 650C510 403 714 486 1040 125V600Z"/>
 <path fill="#138808" d="M300 650C504 438 732 503 1040 208V650Z"/>
 </svg>
 <picture className="portraitSource"><source media="(max-width:700px)" srcSet={p?.photos?.[0]?photo(p.photos[0],true):'/mla-640.webp'}/><img className="leader" alt={v(0)||org} src={p?.photos?.[0]?photo(p.photos[0]):'/mla-963.webp'} srcSet={p?.photos?.[0]?undefined:'/mla-480.webp 480w, /mla-963.webp 963w'} sizes="(max-width:700px) 92vw, 48vw" width="963" height="1280" fetchPriority="high" decoding="async"/></picture>
 <div className="wrap"><div className="intro">

 {v(22)&&<small>{v(22)}</small>}
 <h1>{org}</h1>
 {v(1)&&<h3>{v(1)}</h3>}
 <p>{v(2)||t('Explore local projects, report a concern or check how your complaint is progressing.','ಸ್ಥಳೀಯ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ, ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ ಅಥವಾ ನಿಮ್ಮ ದೂರಿನ ಪ್ರಗತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.')}</p>
 <div className="actions"><a className="btn" href="#works"><Construction size={18}/>{t('Explore Our Work','ನಮ್ಮ ಕಾರ್ಯಗಳು')}<ArrowRight size={18}/></a><a className="btn outlineBtn" href={route(8)+'#submit'}><FilePenLine size={18}/>{t('Raise a Complaint','ದೂರು ಸಲ್ಲಿಸಿ')}</a></div>
 <a className="link" href={route(8)+'#track'}><SearchCheck/>{t('Track My Complaint','ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ')}</a>
 </div></div></div>
 <PageSections {...{data,kn,page,local}}/></>:<div className="wrap inner"><small>{org}</small><h1>{n[page]}</h1>
 {page===12?<Admin local={local}/>:<PageSections {...{data,kn,page,local}}/>}</div>}</main>
 <footer inert={menu}><div className="wrap"><a className="brand" href={route(0)}>{logo}{org}</a><p>{v(13)} {v(14)} {v(15)} {v(16)}</p><div className="flex flex-wrap gap-5 my-7">{[0,1,2,3,4,5,13,6,7,8,14,9,10,11].map(nav)}<a href={route(12)}>{signed?t("Admin Dashboard","ಆಡಳಿತ ಫಲಕ"):n[12]}</a></div><button onClick={()=>{document.documentElement.style.fontSize=large?'100%':'120%';L(!large)}}>A+</button><hr/><p className="mt-5">© {new Date().getFullYear()} {org} · Designed and Developed by SEEABLE Hub</p></div></footer></>
}

