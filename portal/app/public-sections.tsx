'use client'
import {Row,Data,fields,paths,kannada,names} from '../lib/shared'
import {sections,titles,titlesKn} from '../lib/prd'
import {Collection,Rich} from './collection'
import {Gallery,Form,photo} from './widgets'
import dynamic from 'next/dynamic'
const Complaints=dynamic(()=>import('./complaints'),{ssr:false,loading:()=> <p role="status">Loading… / ಲೋಡ್ ಆಗುತ್ತಿದೆ…</p>})
import {ArrowRight,FilePenLine,SearchCheck,MapPin} from 'lucide-react'
export function PageSections({data,kn,page,local}:{data:Data,kn:boolean,page:number,local:boolean}){
 const t=(a:string,b:string)=>kn?b:a
 const p=data.profile[0],settings=data.settings[0],book=data.books[0]
 const biography=t(
   'Shri R. Shivamadaiah is a former Zilla Panchayat Member of Bengaluru Urban district and a political figure associated with the Yeshwanthpur Assembly constituency in Karnataka.',
   'ಶ್ರೀ ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರು ಬೆಂಗಳೂರು ನಗರ ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿಯ ಮಾಜಿ ಸದಸ್ಯರು ಹಾಗೂ ಕರ್ನಾಟಕದ ಯಶವಂತಪುರ ವಿಧಾನಸಭಾ ಕ್ಷೇತ್ರದೊಂದಿಗೆ ನಂಟು ಹೊಂದಿರುವ ರಾಜಕಾರಣಿ.'
 )
 const v=(i:number)=>p?.values[fields[i]+(kn?'Kn':'')]||p?.values[fields[i]]||(i===3?biography:'')
 const org=v(0)||t('R. Shivamadaiah','ಆರ್. ಶಿವಮಾದಯ್ಯ')
 const n=kn?kannada:names
 const route=(i:number)=>(kn?'/kn':'')+'/'+paths[i]
 const idx=[3,4,5,12]
 const about=<div className="aboutRow"><div className="portraits"><img loading="lazy" alt={org} src={p?.photos?.[0]?photo(p.photos[0],true):'/mla-640.webp'}/>{settings?.son&&<img loading="lazy" alt={t('Son of R. Shivamadaiah','ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರ ಪುತ್ರ')} src={photo(settings.son,true)}/>}</div><div><small>{n[1]}</small><h2>{org}</h2>{[3,4,5,6,7,8].filter(i=>v(i)).map(i=><div key={i}><h3>{t(fields[i],['ಜೀವನ ಪರಿಚಯ','ಶಿಕ್ಷಣ','ರಾಜಕೀಯ ಪಯಣ','ಸಾರ್ವಜನಿಕ ಸೇವೆ','ಸಾಧನೆಗಳು','ದೂರದೃಷ್ಟಿ'][i-3])}</h3><Rich text={v(i)}/></div>)}{!v(3)&&<a className="link" href={route(3)}>{t('Explore Our Work','ನಮ್ಮ ಕಾರ್ಯಗಳು')} <ArrowRight/></a>}</div></div>
 const rows=(i:number):Row[]=>[...data.posts.filter(r=>r.section===sections[idx.indexOf(i)]),...data.projects.filter(r=>i===(r.status==='Completed'?3:12)),...data.albums.filter(a=>a.category===({3:'Work',4:'Inauguration',5:'Public Meeting'} as any)[i]).map(a=>({...a,title:a.title||n[i],titleKn:a.titleKn||titlesKn[idx.indexOf(i)]}))]
 const links=<div className="toolbar"><a className="btn" href={route(8)+'#submit'}><FilePenLine size={19}/>{t('Raise a Complaint','ದೂರು ಸಲ್ಲಿಸಿ')}</a><a className="btn outlineBtn" href={route(8)+'#track'}><SearchCheck/>{t('Track My Complaint','ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ')}</a></div>
 const stories=data.posts.filter(r=>r.story)
 const publication=book?.document?<div className="aboutRow">{book.photos[0]&&<img className="max-h-80" src={photo(book.photos[0])} alt={n[13]}/>}<div><h2>{n[13]}</h2><Rich text={kn?book.summaryKn:book.summary}/><div className="toolbar"><a className="btn" href="/api/book" target="_blank" rel="noopener">{t('Read online','ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಓದಿ')}</a><a className="btn outlineBtn" href="/api/book?download=1">{t('Download PDF','ಪಿಡಿಎಫ್ ಡೌನ್‌ಲೋಡ್')}</a></div></div></div>:<p className="empty">{t('The Kannada edition is not available yet.','ಕನ್ನಡ ಆವೃತ್ತಿ ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ.')}</p>
 const contact=<div className="contactBlock">{v(13)&&<p><MapPin/>{v(13)}</p>}{v(16)&&<p>{v(16)}</p>}{v(14)&&<a href={'tel:'+v(14)}>{v(14)}</a>}{v(15)&&<a href={'mailto:'+v(15)}>{v(15)}</a>}{v(17)&&<a href={v(17)}>{t('Social media','ಸಾಮಾಜಿಕ ಜಾಲತಾಣ')} ↗</a>}</div>
 const map=(a:string)=>a?<iframe loading="lazy" title={n[page]} width="100%" height="360" src={'https://maps.google.com/maps?output=embed&q='+encodeURIComponent(a)}/>:null
 function sectionPhotos(i:number,home:boolean){
 const entries=rows(i)
 const albums=entries.filter(r=>r.curated)
 const rest=entries.filter(r=>!r.curated)
 return <>
 {albums.map(album=><Gallery key={album.id} rows={[album]} inline slide={home} ta={kn} kn={kn}/>)}
 {(!albums.length||rest.length>0)&&<Collection rows={rest} kn={kn} home={home}/>}
 </>
 }
 if(page===0)return <div className="wrap">
 {idx.map(i=><section key={i} id={paths[i]}><div className="sectionHead"><h2>{n[i]}</h2><a className="link" href={route(i)}>{t('View all','ಎಲ್ಲವನ್ನೂ ನೋಡಿ')} <ArrowRight/></a></div>
 {sectionPhotos(i,true)}
 </section>)}
 <section id="complaints"><h2>{n[8]}</h2>{links}{stories.length>0&&<Collection rows={stories} kn={kn} home/>}</section>
 {book?.document&&<section id="publication">{publication}</section>}
 <section><h2>{n[9]}</h2>{contact}<a className="link" href={route(9)}>{t('Contact the office','ಕಚೇರಿ ಸಂಪರ್ಕ')} <ArrowRight/></a>{map(v(13))}</section></div>
 return <>
 {page===1&&about}
 {page===2&&<>{map(v(1))}{[9,10,11,12].map(i=><Rich key={i} text={v(i)}/>)}</>}
 {idx.includes(page)&&sectionPhotos(page,false)}
 {page===6&&<Gallery rows={data.albums} ta={kn} kn={kn}/>}
 {page===7&&<Gallery rows={data.news} ta={kn} kn={kn} kind="news"/>}
 {page===8&&<><Complaints kn={kn} local={local} office={org+' '+v(23)}/>{stories.length>0&&<Collection rows={stories} kn={kn}/>}<a href="https://www.myscheme.gov.in/" className="link">myScheme ↗</a></>}
 {page===9&&<>{contact}<div className="grid gap-6 md:grid-cols-2"><Form mode="contact" ta={kn} kn={kn} local={local}/>{map(v(13))}</div></>}
 {page===10&&<p>{t('Authorised staff handle your request privately. Keep your ID and code confidential. Contact the office for corrections or removal.','ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ನಿಮ್ಮ ಮನವಿಯನ್ನು ಗೌಪ್ಯವಾಗಿ ನಿರ್ವಹಿಸುತ್ತಾರೆ. ಸಂಖ್ಯೆ ಮತ್ತು ಕೋಡ್ ರಹಸ್ಯವಾಗಿಡಿ. ತಿದ್ದುಪಡಿಗೆ ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.')}</p>}
 {page===11&&<p>{t('Use A+ to enlarge text, Tab to navigate and arrow keys to change photos.','ಅಕ್ಷರ ಹಿಗ್ಗಿಸಲು A+, ಸಂಚಾರಕ್ಕೆ Tab ಮತ್ತು ಚಿತ್ರಗಳಿಗೆ ಬಾಣದ ಕೀಗಳನ್ನು ಬಳಸಿ.')}</p>}
 {page===13&&publication}</>
}

