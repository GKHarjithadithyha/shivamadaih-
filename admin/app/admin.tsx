'use client'
import {useEffect,useState} from 'react'
import OfficeAccess from './office-access'
import {LayoutDashboard,Layers,MessagesSquare,Images,Home,BookOpen,Newspaper,GalleryHorizontal,Archive,Settings,Users,Building2,LogOut,ExternalLink,Menu,ArrowUpRight,Landmark} from 'lucide-react'
import {stages,tags} from '../lib/prd'
import {Editor} from './editor'
import {rights,sections,titles,issues} from '../lib/prd'
import {api,photo} from './widgets'
import {categories,fields,media,phases,statuses,Row} from '../lib/shared'
const controls:Record<string,[string,typeof Home]>={
 overview:['Dashboard',LayoutDashboard],profile:['Homepage & About',Home],posts:['Portfolio',Layers],images:['Media library',Images],albums:['Albums',GalleryHorizontal],tickets:['Complaints',MessagesSquare],books:['Publication',BookOpen],news:['News',Newspaper],projects:['Project archive',Archive],settings:['Settings',Settings],departments:['Departments',Building2],story:['Public story',Newspaper]
}
export default function Admin({local,site}:{local:boolean,site:string}){
 const [d,D]=useState<any>(),[tab,T]=useState('overview'),[r,R]=useState<any>(),[msg,M]=useState(''),[busy,B]=useState(false),[filter,F]=useState(''),[limit,L]=useState(24)
 const [checking,check]=useState(true),[filters,filterBy]=useState<Record<string,string>>({}),[collection,U]=useState('works'),[drawer,G]=useState(false),[view,J]=useState('')

 useEffect(()=>{if(!d)return;const timeout=setTimeout(()=>{D(null);R(null);T('overview');M('Session expired. Please sign in again.')},Math.max(0,d.expires-Date.now()));return()=>clearTimeout(timeout)},[d])
 async function refresh(){try{D(await api('dashboard'))}catch(e){if(String(e).includes('401')){D(null);R(null);T('overview')}throw e}}
 useEffect(()=>{refresh().catch(()=>{}).finally(()=>check(false))},[])
 async function run(fn:()=>Promise<void>){M('');B(true);try{await fn();await refresh();R(null);M('Saved')}catch{M('Check your login, file size and fields. Publishing requires approved photos in the same category.')}finally{B(false)}}
 useEffect(()=>{
 if(!d)return
 const k=new URLSearchParams(location.search).get('module')
 if(k&&modules.includes(k))change(k)
 },[d?.user])
 if(checking)return <div className="access" role="status">Checking staff access…</div>
 if(!d)return <><p role="alert">{msg}</p><OfficeAccess local={local}/></>
 const admin=d.role==='admin', overview=tab==='overview',ticket=tab==='tickets',image=tab==='images',profile=tab==='profile',album=tab==='albums',project=tab==='projects'
 const set=(k:string,v:any)=>R({...r,[k]:v})
 function field(k:string,label=k,opts?:string[],type='text'){
 const props={value:r[k]||'',onChange:(e:any)=>set(k,e.target.value)}
 return <label key={k}>{label}{opts?<select {...props}>{opts.map(o=><option key={o}>{o}</option>)}</select>:type==='area'?<textarea {...props}/>:<input type={type} {...props}/>}</label>
 }
 const access=rights(d.role)
 const modules=['overview',...(access.cases?['tickets']:[]),...(access.edit?['posts','images','profile','books','news']:[]),...(admin?['albums','projects','departments','settings']:[])]
 const list:Row[]=overview?d.audit:tab==='posts'?d.posts.filter((a:Row)=>(filter==='draft'||a.section===collection)):d[tab]||[]
 const used=image&&r?['profile','albums','projects','posts','news','books','settings'].flatMap(k=>d[k].filter((x:Row)=>x.photos?.includes(r.id)).map((x:Row)=>k+' · '+(x.title||x.id))):[]
 const newer=['posts','tickets','story','books','departments','settings'].includes(tab)
 const start=(i:any)=>R(ticket?{...i,category:issues.includes(i.category)?i.category:'Other',assigned:i.assigned||'',notes:i.notes||'',department:i.department||'',reference:i.reference||'',forwarded:i.forwarded||'',update:'',updateKn:''}:i)
 
 const filterOptions:Record<string,string[]>=ticket?{status:stages,category:issues,department:d.departments.map((v:Row)=>v.name)}:tab==='posts'?{visibility:['Published','Draft'],tag:tags}:image?{category:categories,approval:['Approved','Pending']}:{}
 const matching=list.filter(i=>Object.entries(filters).every(([k,v])=>!v||(k==='tag'?i.tags?.includes(v):k==='visibility'?(i.published?'Published':'Draft')===v:k==='approval'?(i.approved?'Approved':'Pending')===v:i[k]===v))).filter(i=>filter==='pending cases'?!['Closed','Resolved'].includes(i.status):[i.name,i.id,i.title,i.titleKn,i.tags?.join(" "),i.ref,i.department,i.role,i.published?"published":"draft",i.status,i.category,i.action,i.exact?'exact':'',i.near?'near':'',i.approved?'approved':'pending'].join(' ').toLowerCase().includes(filter.toLowerCase()))
 const change=(k:string)=>{G(false);filterBy({});J('');T(k);R(k==='books'?d.books[0]||{photos:[],summary:'',summaryKn:''}:k==='settings'?d.settings[0]||{}:k==='profile'?d.profile[0]||{values:{},photos:[]}:null);F('');L(24);M('');window.scrollTo({top:0,behavior:'instant'});history.replaceState(history.state,'','/?module='+k)}
 const resolved=d.tickets.filter((i:Row)=>i.status==='Resolved').length
 function exportData(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(d.tickets,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='private-report.json';a.click();URL.revokeObjectURL(url)
 }
 const counts:any[]=[...(access.edit?[['Photographs',d.images.length,'images'],['Completed',d.posts.filter((i:Row)=>i.section==='works').length,'posts','works'],['Upcoming',d.posts.filter((i:Row)=>i.section==='upcoming').length,'posts','upcoming'],['Drafts',d.posts.filter((i:Row)=>!i.published).length,'posts','draft']]:[]),...(access.cases?[['Received',d.tickets.filter((i:Row)=>i.status==='Received').length,'tickets','Received'],['Pending cases',d.tickets.filter((i:Row)=>!['Resolved','Closed'].includes(i.status)).length,'tickets','pending cases'],['Resolved',resolved,'tickets','Resolved']]:[])]
 const navigate=(module:string,q?:string)=>{change(module);if(sections.includes(q||''))U(q!);else if(q)F(q)}
 const requested=new URLSearchParams(window.location.search).get('module')
 const denied=requested&&!modules.includes(requested)
 return <>
 <div className="officeTop"><a className="officeBrand" href="/"><Landmark/> Office portal</a><div className="topActions"><span>{d.role}</span><a href={site}><ExternalLink size={16}/> View public site</a><button onClick={async()=>{await api('logout');location.replace('/login')}}><LogOut size={16}/> Sign out</button></div></div>
 <div className="office">
 <button className="drawerBtn btn" aria-expanded={drawer} aria-controls="office-menu" onClick={()=>G(!drawer)}><Menu size={18}/> Office menu</button>
 <aside id="office-menu" className={drawer?'drawer':''}>{modules.map(k=>{const [name,Icon]=controls[k];return <button key={k} className={k===tab?'active':''} onClick={()=>change(k)}><Icon size={18}/>{name}</button>})}</aside>
 <div className="min-w-0 workspace">
 {denied?<div className="box"><h2>Access denied</h2><button className="btn" onClick={()=>change('overview')}>Back to dashboard</button></div>:<>
 <div className="workspaceTitle"><div><span className="officeLabel">{local?'Local preview':'Staff access'}</span><h1>{controls[tab][0]}</h1></div>{overview&&<div className="toolbar">{access.edit&&<button className="btn" onClick={()=>{change('posts');R({section:collection,title:'',titleKn:'',description:'',descriptionKn:'',photos:[],tags:[]})}}>New post</button>}{access.cases&&<button className="btn outlineBtn" onClick={()=>change('tickets')}>Open inbox</button>}</div>}</div>
 <p role="status">{busy?msg||'Processing…':msg}</p>
 {overview&&<><div className="statGrid">{counts.map(([k,v,module,q])=><button key={k} onClick={()=>navigate(module,q)}><span>{k}<ArrowUpRight size={17}/></span><strong>{v}</strong></button>)}</div>
 {access.edit&&<><h3>Recent media</h3><div className="picks">{d.images.slice(0,4).map((i:Row)=><img key={i.id} alt={i.name} src={photo(i.id,true)}/>)}</div></>}{admin&&<h3>Recent activity</h3>}</>}
 {!r&&!overview&&<>
 {tab==='posts'&&<div className="toolbar filters">{sections.map((k,i)=><button key={k} aria-pressed={collection===k} onClick={()=>{U(k);F('')}}>{titles[i]}</button>)}</div>}
 <div className="toolbar"><input aria-label="Search records" placeholder={ticket?"Search ID, name or department":"Search records"} value={filter} onChange={e=>F(e.target.value)}/>
 {Object.entries(filterOptions).map(([name,options])=><select key={name} aria-label={name} value={filters[name]||''} onChange={e=>{filterBy({...filters,[name]:e.target.value});L(24)}}><option value="">All · {name}</option>{options.map(o=><option key={o}>{o}</option>)}</select>)}
 {(filter||Object.values(filters).some(Boolean))&&<button onClick={()=>{filterBy({});F('')}}>Clear filters</button>}
 {image?<label>Upload photos (4 MB each)<input type="file" accept="image/*" multiple disabled={busy} onChange={e=>{const files=Array.from(e.target.files||[]);run(async()=>{for(const [index,file] of files.entries()){M('Upload '+(index+1)+' / '+files.length);await api('upload',{},file)}})}}/></label>:ticket?<button className="btn" onClick={exportData}>Export private report</button>:<button className="btn" onClick={()=>R(tab==='posts'?{section:collection,title:'',titleKn:'',description:'',descriptionKn:'',photos:[],tags:[]}:tab==='departments'?{name:'',contact:'',coverage:'',category:'Other'}:{title:'',photos:[],published:false,category:album?categories[0]:project?'Infrastructure':media[0],...(project?{status:phases[0]}:{})})}>Create</button>}</div></>}
 {r&&newer?<Editor key={tab} tab={tab} record={r} d={d} finish={async note=>{await refresh();change(['story','books','settings'].includes(tab)?'overview':tab);M(note)}} cancel={()=>change(['story','books','settings'].includes(tab)?'overview':tab)} story={record=>{T('story');R(record)}}/>:r?<form className="box grid gap-4" onSubmit={e=>{e.preventDefault();run(()=>api(tab,r))}}>
 {ticket?<><h3>{r.name} · {r.mobile} · {r.ward}</h3><p>{r.type} · {r.category} · {r.created}</p><p>{r.description}</p>{r.attachment&&<img src={photo(r.attachment)} alt="Supporting evidence" className="max-h-96"/>}{field('status','Status',statuses)}{field('assigned','Assigned office user UUID')}{field('notes','Internal notes',undefined,'area')}</>:image?<><h3>{r.name}</h3><p>Used in {used.length} records</p>{used.map(x=><p key={x}>{x}</p>)}{admin&&!used.length&&<button type="button" onClick={()=>{if(confirm('Retire this image from the library? Originals remain private.'))run(()=>api('removeMedia',{id:r.id}))}}>Retire image</button>}<img src={photo(r.id)} alt={r.name} className="max-h-96"/><p>CLIP {r.score} · {r.stamp} (unverified)</p>{(r.exact||r.near)&&<><p>{r.exact?'Exact':'Possible'} duplicate</p><img src={photo(r.exact||r.near,true)} alt="Compare"/></>}{field('category','Category',categories)}{field('location','Public area or venue · English')}{field('locationKn','Public area or venue · ಕನ್ನಡ')}<label><input type="checkbox" disabled={r.category===categories[3]} checked={!!r.approved} onChange={e=>set('approved',e.target.checked)}/> Approve for publication</label></>:<>
 {profile?<div className="grid gap-4 md:grid-cols-2">{fields.flatMap(k=>[k,k+'Kn'].map(s=><label key={s}>{k} {s===k?'(English)':s===k+'Kn'?'(ಕನ್ನಡ)':'(தமிழ்)'}<textarea value={r.values[s]||''} onChange={e=>set('values',{...r.values,[s]:e.target.value})}/></label>))}</div>:<>
 {field('title','Title')}{field('titleKn','Title · ಕನ್ನಡ')}{field('titleTa','Title · தமிழ்')}{field('category','Category',album?categories.slice(0,3):project?undefined:media)}
 {field('description','Description',undefined,'area')}{field('descriptionKn','Description · ಕನ್ನಡ',undefined,'area')}{field('descriptionTa','Description · தமிழ்',undefined,'area')}
 {field('location','Location')}{field('locationKn','Location · ಕನ್ನಡ')}{field('locationTa','Location · தமிழ்')}
 {project&&<>{field('status','Status',phases)}{field('budget','Sanctioned budget (INR)')}{field('start','Start date',undefined,'date')}</>}
 {field('date',project?'Completion date':'Verified date',undefined,'date')}{field('link','Source (HTTPS)',undefined,'url')}
 <label><input type="checkbox" checked={!!r.published} onChange={e=>set('published',e.target.checked)}/> Approve and publish</label></>}
 <h3>{profile?'Approved portrait':'Photos · first is cover'}</h3><div className="flex flex-wrap gap-3">{r.photos.map((id:string,i:number)=><div key={id}><img width="130" src={photo(id,true)} alt="Selected"/><button type="button" onClick={()=>set('photos',r.photos.filter((s:string)=>s!==id))}>Remove</button> {i>0&&<button type="button" onClick={()=>set('photos',[id,...r.photos.filter((s:string)=>s!==id)])}>Cover</button>}</div>)}</div>
 <details><summary>Choose approved images</summary><div className="flex flex-wrap">{d.images.filter((i:Row)=>i.approved&&!r.photos.includes(i.id)&&(!album||r.category===i.category)).map((i:Row)=><button type="button" key={i.id} onClick={()=>set('photos',profile?[i.id]:[...r.photos,i.id])}><img loading="lazy" width="120" src={photo(i.id,true)} alt={i.name}/></button>)}</div></details></>}
 {profile&&<><label><input type="checkbox" checked={!!r.published} onChange={e=>set("published",e.target.checked)}/> Approve and publish</label><div className="toolbar"><button type="button" aria-pressed={view==='phone'} onClick={()=>J('phone')}>Phone preview</button><button type="button" aria-pressed={view==='desktop'} onClick={()=>J('desktop')}>Desktop preview</button>{view&&<button type="button" onClick={()=>J('')}>Close preview</button>}</div>{view&&<div className={view==='phone'?'mx-auto max-w-sm grid gap-5':'dual'}>{['','Kn'].map(l=><article key={l} lang={l?'kn':'en'} className="box break-words">{r.photos[0]&&<img className="max-h-64" src={photo(r.photos[0],true)} alt=""/>}<h3>{r.values['MLA'+l]||'R. Shivamadaiah'}</h3>{fields.slice(1).map(f=><p key={f}>{r.values[f+l]}</p>)}</article>)}</div>}</>}<button disabled={busy} className="btn">Save</button><button type="button" onClick={()=>change(profile?'overview':tab)}>Cancel</button></form>:<>
 {!matching.length&&!overview&&<p className="empty">No records to show.</p>}
 <div className="cards">{matching.slice(0,limit).map(i=><button key={i.id} className="box text-left" disabled={overview||(image&&!admin)} onClick={()=>{window.scrollTo(0,0);start({...i,title:i.title||''})}}>
 {(image||i.photos?.length>0)&&<img loading="lazy" className="cover" src={photo(image?i.id:i.photos[0],true)} alt={i.name||i.category}/>}
 {overview?i.action+' · '+i.updated+' · '+i.user:<>{i.title||i.name||i.category||i.ref||i.id} · {i.role||i.status||(image?i.approved?'Approved':'Pending':i.published?'Published':'Draft')} {ticket&&<p>{i.ref} · {i.category} · {i.department||'Unassigned'}</p>}{image&&i.category} {album&&i.photos.length+' photos'} {i.exact?'Exact duplicate':i.near?'Similar':''}</>}</button>)}</div>{matching.length>limit&&<button onClick={()=>L(limit+24)}>Load more</button>}</>}
 </>}
 </div></div></>
}

