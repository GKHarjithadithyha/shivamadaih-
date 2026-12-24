'use client'
import {useState,useRef,useEffect} from 'react'
import {Row} from '../lib/shared'
import {tags,tagsKn,translated} from '../lib/prd'
import {photo,Gallery} from './widgets'
import {ArrowRight} from 'lucide-react'
export function Rich({text}:{text:string}){
 return <div className="rich">{(text||'').split(/\n\s*\n/).map((paragraph,i)=>/^[-*] /.test(paragraph)?<ul key={i}>{paragraph.split('\n').map((l,j)=><li key={j}>{l.replace(/^[-*] /,'')}</li>)}</ul>:<p key={i}>{paragraph.split(/(\*\*.*?\*\*)/g).map((part,k)=>part.startsWith('**')?<strong key={k}>{part.slice(2,-2)}</strong>:part)}</p>)}</div>
}
export function Collection({rows,kn,home=false}:{rows:Row[],kn:boolean,home?:boolean}){
 const trigger=useRef<HTMLButtonElement>(null)
 const [tag,T]=useState(''),[max,M]=useState(12),[openId,O]=useState<string>(),button=useRef<HTMLButtonElement>(null),pos=useRef(0)
 const t=(en:string,k:string)=>kn?k:en
 const label=(v:string)=>translated(tags,tagsKn,v,kn)
 const val=(r:Row,k:string)=>kn&&r[k+'Kn']||r[k]||''
 const open=rows.find(r=>r.id===openId)
 const filtered=rows.filter(r=>!tag||r.tags?.includes(tag))
 useEffect(()=>{if(open)button.current?.focus()},[open])
 return <>
 <div hidden={!!open}>
 {rows.some(r=>r.tags?.length)&&<div className="toolbar filters">{Array.from(new Set<string>(rows.flatMap(r=>r.tags||[]))).map(s=><button key={s} aria-pressed={tag===s} onClick={()=>{T(tag===s?'':s);M(12)}}>{label(s)}</button>)}{tag&&<button onClick={()=>T('')}>{t('Clear filters','ಆಯ್ಕೆ ತೆರವುಗೊಳಿಸಿ')}</button>}</div>}
 {!filtered.length&&<p className="empty">{rows.length?t('No matches. Try another tag.','ಹೊಂದಾಣಿಕೆ ಇಲ್ಲ. ಬೇರೆ ಟ್ಯಾಗ್ ಪ್ರಯತ್ನಿಸಿ.'):t('No published entries yet. Please check back later.','ಇನ್ನೂ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ. ನಂತರ ಪರಿಶೀಲಿಸಿ.')}</p>}
 <div className="portfolio">{filtered.slice(0,home?3:max).map(r=><button key={r.id} className="post" onClick={event=>{trigger.current=event.currentTarget;pos.current=window.scrollY;O(r.id)}}>
 {r.photos?.[0]&&<img loading="lazy" src={photo(r.photos[0],true)} alt=""/>}
 <span>{r.draft?t('Local preview','ಸ್ಥಳೀಯ ಪೂರ್ವವೀಕ್ಷಣೆ'):r.tags?.map(label).join(' · ')}</span>
 <strong>{val(r,'title')}</strong><p>{val(r,'description').replaceAll('**','').slice(0,145)}</p><span>{t('View details','ವಿವರ ನೋಡಿ')} <ArrowRight size={17}/></span></button>)}</div>
 {!home&&max<filtered.length&&<button className="btn" onClick={()=>M(max+12)}>{t('Load more','ಇನ್ನಷ್ಟು')}</button>}
 </div>
 {open&&<article className="detail"><button className="link" ref={button} onClick={()=>{O(undefined);requestAnimationFrame(()=>{trigger.current?.focus({preventScroll:true});window.scrollTo({top:pos.current,behavior:'instant'})})}}>← {t('Back to list','ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ')}</button>
 <h2>{val(open,'title')}</h2><strong>{open.tags?.map(label).join(' · ')}</strong>
 <Rich text={val(open,'description')}/>
 {open.photos?.length>0&&<Gallery rows={[open]} inline ta={kn} kn={kn}/>}</article>}</>
}
