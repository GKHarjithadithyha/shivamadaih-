'use client'
import {useState} from 'react'
import {sections,titles,tags,tagsKn,rights,issues,stages} from '../lib/prd'
import {Rich} from './collection'
import {Row} from '../lib/shared'
import {photo,api} from './widgets'
export function Editor({d,tab,record,finish,cancel,story}:{d:any,tab:string,record:any,finish:(msg:string)=>void,cancel:()=>void,story:(r:any)=>void}){
 const [r,R]=useState<any>(record),[file,F]=useState<File>(),[busy,W]=useState(false),[msg,M]=useState(''),[complete,C]=useState(false),[preview,P]=useState(''),[seen,V]=useState<string[]>([]),[search,Q]=useState('')
 const access=rights(d.role)
 const post=tab==='posts'||tab==='story',ticket=tab==='tickets',book=tab==='books'
 const images=d.images.filter((i:Row)=>i.approved)
 const set=(k:string,v:any)=>{R({...r,[k]:v});V([]);M('')}
 const move=(i:number,j:number)=>{const a=[...r.photos];a.splice(j,0,a.splice(i,1)[0]);set('photos',a)}
 const field=(s:string,k:string,type='text',opts:string[]=[])=>{
 const props={value:r[k]||'',onChange:(e:any)=>set(k,e.target.value),id:k}
 return <label key={k}>{s}{type==='select'?<select {...props}><option value="">Choose</option>{opts.map(v=><option key={v}>{v}</option>)}</select>:type==='area'?<textarea {...props}/>:<input type={type} {...props}/>}</label>
 }
 const check=(k:string,label:string)=><label><input type="checkbox" checked={!!r[k]} onChange={e=>R({...r,[k]:e.target.checked})}/> {label}</label>
 const upload=(label:string,accept:string)=><label>{label}<input type="file" accept={accept} onChange={e=>F(e.target.files?.[0])}/></label>
 const picker=(key:string,label:string)=><label>{label}<select value={r[key]||''} onChange={e=>set(key,e.target.value)}><option value="">None</option>{images.map((i:Row)=><option key={i.id} value={i.id}>{i.name}</option>)}</select>{r[key]&&<img width="120" src={photo(r[key],true)} alt=""/>}</label>
 const media=(book||post)&&<><strong>{book?'Cover':'Photographs · first is cover'}</strong>
 <div className="picks">{r.photos?.map((id:string,i:number)=><div key={id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',String(i))} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const j=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(j)&&r.photos[j])move(j,i)}}>
 <img src={photo(id,true)} alt={'Photo '+(i+1)}/>
 {i>0&&<><button onClick={()=>move(i,0)}>Set cover</button><button onClick={()=>move(i,i-1)}>Move up</button></>}
 {i<r.photos.length-1&&<button onClick={()=>move(i,i+1)}>Move down</button>}
 <button onClick={()=>set('photos',r.photos.filter((s:string)=>s!==id))}>Remove from post</button>
 </div>)}</div>
 <details><summary>Choose approved photos ({images.length})</summary><input placeholder="Search filenames" value={search} onChange={e=>Q(e.target.value)}/><div className="picks">{images.filter((i:Row)=>!r.photos.includes(i.id)&&i.name.toLowerCase().includes(search.toLowerCase())).map((i:Row)=><button key={i.id} onClick={()=>set('photos',book?[i.id]:[...r.photos,i.id])}><img loading="lazy" src={photo(i.id,true)} alt={i.name}/>{i.name}</button>)}</div>{!images.length&&<p>Use the media library to upload and approve photographs first.</p>}</details></>
 async function save(extra:any={}){
 W(true);M('')
 try{
 const result=await api(tab,{...r,...extra},file)
 finish(result.warning||'Saved')
 }catch(e){M(String(e).includes('409')?'This record has changed. Reopen it to avoid overwriting newer work.':'Save failed. Check fields, media approvals and permissions, then retry. Your changes are still here.')}finally{W(false)}
 }
 const watch=(lang:string)=>{P(lang);V([...new Set([...seen,lang])])}
 const actions=<div className="toolbar savebar">
 {complete?<><button className="btn" onClick={()=>save({section:'works',published:true})}>Publish to Completed Works</button><button className="btn outlineBtn" onClick={()=>save({section:'works',published:false})}>Save completed draft</button><button onClick={()=>{C(false);R(record)}}>Cancel completion</button></>:<>
 {post||book?<><button className="btn outlineBtn" onClick={()=>save({published:false})}>{record.published?'Unpublish':'Save draft'}</button>
 {tab!=='story'&&(!r.story||access.admin)&&<button className="btn" disabled={r.story&&seen.length<2} onClick={()=>save({published:true,reviewed:seen.length===2})}>{record.published?'Update publication':'Publish'}</button>}
 {post&&r.id&&r.section==='upcoming'&&access.admin&&<button className="btn" onClick={()=>{C(true);window.scrollTo(0,0)}}>Mark as Completed</button>}
 {post&&r.id&&<button className="error" onClick={()=>{if(confirm('Permanently delete this post? Its photos and any private complaint remain intact.'))save({delete:true})}}>Delete post</button>}</>:<button className="btn" onClick={()=>save()}>Save</button>}
 <button onClick={cancel}>Cancel</button></>}</div>
 return <fieldset disabled={busy} className="box grid gap-4 min-w-0">
 {post&&<>
 <h2>{complete?'Review completion':titles[sections.indexOf(r.section)]}</h2>
 {complete&&<p className="notice">The existing listing is unchanged until you save. Review all four fields below.</p>}
 {r.story&&<><p className="notice">Public story draft. Exclude all identifying details, personal addresses, private evidence and internal notes. Use only separately approved media.</p>{check('redacted','I reviewed this copy and removed private information.')}{check('permission','I confirmed permission to reuse every selected photo.')}</>}
 {media}
 <div className="dual">{field('Title','title')}{field('ಶೀರ್ಷಿಕೆ','titleKn')}{field('Description','description','area')}{field('ವಿವರಣೆ','descriptionKn','area')}</div>
 <p>Separate paragraphs with a blank line. Start list items with “- ”. Use **bold** for emphasis.</p>
 <strong>Tags</strong><div className="toolbar filters">{tags.map((tag,i)=><button aria-pressed={r.tags.includes(tag)} key={tag} onClick={()=>set('tags',r.tags.includes(tag)?r.tags.filter((a:string)=>a!==tag):[...r.tags,tag])}>{tag} · {tagsKn[i]}</button>)}</div>
 <div className="toolbar"><button onClick={()=>watch('en')}>Preview English</button><button onClick={()=>watch('kn')}>ಕನ್ನಡ ಪೂರ್ವವೀಕ್ಷಣೆ</button></div>
 {preview&&<article className="box"><h3>{preview==='kn'?r.titleKn:r.title}</h3><Rich text={preview==='kn'?r.descriptionKn:r.description}/><div className="picks">{r.photos.map((id:string)=><img key={id} alt="" src={photo(id,true)}/>)}</div></article>}
 </>}
 {ticket&&<><h3>{r.name} · {r.mobile}</h3><p>{r.ref} · {r.created} · {r.ward} {r.landmark}</p><p>{r.description}</p>
 {r.attachment&&<img className="max-h-72" src={photo(r.attachment)} alt="Private evidence"/>}
 <details><summary>Recorded timeline and feedback</summary>{[...(r.history||[]),...(r.feedback||[])].map((a,i)=><p key={i}>{a.date} · {a.status||a.choice} {a.update} {a.updateKn} {a.note}</p>)}</details>
 <details><summary>Internal history</summary>{r.internal?.map((a:any,i:number)=><p key={i}>{a.date} · {a.user} · {a.status} · {a.department} {a.reference} · {a.notes}</p>)}</details>
 {field('Category','category','select',issues)}{field('Responsible department','department','select',d.departments.map((a:Row)=>a.name))}
 {field('Forwarded on','forwarded','date')}{field('External department reference','reference')}
 {access.admin&&field('Assigned office user','assigned','select',d.staff.filter((a:Row)=>rights(a.role).cases).map((a:Row)=>a.id))}
 {field('Status','status','select',stages)}
 {['Acknowledged','Officer Assigned'].includes(r.status)&&check('confirm','This event has been confirmed by the authority.')}
 {field('Public update or resolution remarks','update','area')}{field('ನಿವಾಸಿಗೆ ಮಾಹಿತಿ','updateKn','area')}{field('Internal notes · private','notes','area')}
 {r.resolution&&<img src={photo(r.resolution)} className="max-h-60" alt="Resolution"/>}
 {r.status==='Resolved'&&upload('Permitted photo for verified resident only','image/jpeg,image/png,image/webp')}
 {['Resolved','Closed'].includes(record.status)&&<button className="link" onClick={()=>story({caseId:record.id,section:'works',tags:['Resolutions'],photos:[],title:'',titleKn:'',description:'',descriptionKn:'',story:true})}>Create Public Story</button>}</>}
 {tab==='departments'&&<>{field('Department','name')}{field('Issue','category','select',issues)}{field('Coverage areas','coverage')}{field('Private staff contact','contact')}</>}
 {tab==='staff'&&<>{r.id?<strong>{r.id}</strong>:field('Office email for invitation','email','email')}{field('Permissions','role','select',['admin','editor','officer','editor+officer'])}{r.id&&<button onClick={()=>{if(confirm('Revoke staff access?'))save({revoke:true})}}>Revoke access</button>}</>}
 {book&&<>{media}{field('English summary','summary','area')}{field('ಕನ್ನಡ ಸಾರಾಂಶ','summaryKn','area')}{upload('Approved Kannada PDF · maximum 4 MB','application/pdf')}{r.document&&check('remove','Remove current edition on save')}</>}
 {tab==='settings'&&<>{picker('logo','Approved logo for header and footer')}{picker('son','Approved son portrait')}</>}
 <p role="status" className="error">{busy?'Saving…':msg}</p>{actions}
 </fieldset>
}
