'use client'
import {useEffect,useState} from 'react'
import {Editor} from './editor'
import {rights,sections,titles,issues} from '../lib/prd'
import {api,photo} from './widgets'
import {categories,fields,media,phases,statuses,Row} from '../lib/shared'
export default function Admin({local}:{local:boolean}){
 const [d,D]=useState<any>(),[tab,T]=useState('overview'),[r,R]=useState<any>(),[msg,M]=useState(''),[busy,B]=useState(false),[filter,F]=useState(''),[limit,L]=useState(24)
 const [collection,U]=useState('works'),[show,H]=useState(false),[drawer,G]=useState(false),[recover,Y]=useState<any>(),[view,J]=useState('')
 useEffect(()=>{const params=new URLSearchParams(location.hash.slice(1));if(params.has('access_token')){Y({access:params.get('access_token'),refresh:params.get('refresh_token')});history.replaceState(null,'','/admin')}},[])
 useEffect(()=>{if(!d)return;const timeout=setTimeout(()=>{D(null);R(null);T('overview');M('Session expired. Please sign in again.')},Math.max(0,d.expires-Date.now()));return()=>clearTimeout(timeout)},[d])
 async function refresh(){try{D(await api('dashboard'))}catch(e){if(String(e).includes('401')){D(null);R(null);T('overview')}throw e}}
 useEffect(()=>{refresh().catch(()=>{})},[])
 async function run(fn:()=>Promise<void>){M('');B(true);try{await fn();await refresh();R(null);M('Saved')}catch{M('Check your login, file size and fields. Publishing requires approved photos in the same category.')}finally{B(false)}}
 if(recover)return <form className="box" onSubmit={async e=>{e.preventDefault();try{await api('password',{...recover,password:new FormData(e.currentTarget).get('password')});Y(null);M('Password saved. Sign in.')}catch{M('Expired invitation or invalid password.')}}}><label>New password<input name="password" type="password" required minLength={12}/></label><button className="btn">Set password</button>{msg}</form>
 if(!d)return <form className="box max-w-lg grid gap-4" onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));run(()=>api('login',body))}}>
 {local?<p>Local office preview · use LOCAL_PASSWORD from .env.local</p>:<label>Office email<input type="email" autoComplete="username" name="email" required/></label>}
 <label>Password<input type={show?'text':'password'} name="password" autoComplete="current-password" required/></label><button type="button" onClick={()=>H(!show)}>{show?'Hide':'Show'} password</button>{!local&&<button type="button" onClick={async e=>{const email=(e.currentTarget.form!.elements.namedItem('email') as HTMLInputElement).value;await api('recover',{email});M('Check your email for recovery instructions.')}}>Forgot password?</button>}<button className="btn" disabled={busy}>Sign in</button><p>{msg}</p></form>
 const admin=d.role==='admin', overview=tab==='overview',ticket=tab==='tickets',image=tab==='images',profile=tab==='profile',album=tab==='albums',project=tab==='projects'
 const set=(k:string,v:any)=>R({...r,[k]:v})
 function field(k:string,label=k,opts?:string[],type='text'){
 const props={value:r[k]||'',onChange:(e:any)=>set(k,e.target.value)}
 return <label key={k}>{label}{opts?<select {...props}>{opts.map(o=><option key={o}>{o}</option>)}</select>:type==='area'?<textarea {...props}/>:<input type={type} {...props}/>}</label>
 }
 const access=rights(d.role)
 const modules=['overview',...(access.edit?['posts','images','profile','books','news']:[]),...(admin?['albums','projects','settings','staff','departments']:[]),...(access.cases?['tickets']:[])]
 const list:Row[]=overview?d.audit:tab==='posts'?d.posts.filter((a:Row)=>(filter==='draft'||a.section===collection)):d[tab]||[]
 const used=image&&r?['profile','albums','projects','posts','news','books','settings'].flatMap(k=>d[k].filter((x:Row)=>x.photos?.includes(r.id)).map((x:Row)=>k+' · '+(x.title||x.id))):[]
 const newer=['posts','tickets','story','books','staff','departments','settings'].includes(tab)
 const start=(i:any)=>R(ticket?{...i,category:issues.includes(i.category)?i.category:'Other',assigned:i.assigned||'',notes:i.notes||'',department:i.department||'',reference:i.reference||'',forwarded:i.forwarded||'',update:'',updateKn:''}:i)
 
 const matching=list.filter(i=>filter==='pending cases'?!['Closed','Resolved'].includes(i.status):[i.name,i.id,i.title,i.titleKn,i.tags?.join(" "),i.ref,i.department,i.role,i.published?"published":"draft",i.status,i.category,i.action,i.exact?'exact':'',i.near?'near':'',i.approved?'approved':'pending'].join(' ').toLowerCase().includes(filter.toLowerCase()))
 const change=(k:string)=>{G(false);J('');T(k);R(k==='books'?d.books[0]||{photos:[],summary:'',summaryKn:''}:k==='settings'?d.settings[0]||{}:k==='profile'?d.profile[0]||{values:{},photos:[]}:null);F('');L(24);M('')}
 const total=d.tickets.length,resolved=d.tickets.filter((i:Row)=>i.status==='Resolved').length
 function exportData(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(d.tickets,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='private-report.json';a.click();URL.revokeObjectURL(url)
 }
 const counts:any[]=[...(access.edit?[['Photographs',d.images.length,'images'],['Completed',d.posts.filter((i:Row)=>i.section==='works').length,'posts','works'],['Upcoming',d.posts.filter((i:Row)=>i.section==='upcoming').length,'posts','upcoming'],['Drafts',d.posts.filter((i:Row)=>!i.published).length,'posts','draft']]:[]),...(access.cases?[['Received',d.tickets.filter((i:Row)=>i.status==='Received').length,'tickets','Received'],['Pending cases',d.tickets.filter((i:Row)=>!['Resolved','Closed'].includes(i.status)).length,'tickets','pending cases'],['Resolved',resolved,'tickets','Resolved']]:[])]
 return <><div className="toolbar"><button className="drawerBtn btn" aria-expanded={drawer} aria-controls="office-menu" onClick={()=>G(!drawer)}>Office menu</button><strong>{d.role}</strong><a className="link" href="/">View public site</a><button onClick={async()=>{await api('logout');location.reload()}}>Sign out</button></div>
 <div className="office"><aside id="office-menu" className={drawer?'drawer':''}>{modules.map(k=><button key={k} className={k===tab?'active':''} onClick={()=>change(k)}>{({overview:'Dashboard',posts:'Portfolio',tickets:'Complaints',books:'Publication',profile:'Homepage & About',projects:'Project archive',albums:'Albums',images:'Images',staff:'Users'} as any)[k]||k}</button>)}</aside>
 <div className="min-w-0"><p role="status">{busy?msg||'Processing…':msg}</p>
 {overview&&<><div className="cards">{counts.map(([k,v,module,q])=><button key={k} className="box text-left" onClick={()=>{change(module);if(sections.includes(q))U(q);else if(q)F(q)}}>{k}<h2>{v}</h2></button>)}</div>
 {access.edit&&<><h3>Recent media</h3><div className="picks">{d.images.slice(0,4).map((i:Row)=><img key={i.id} alt={i.name} src={photo(i.id,true)}/>)}</div></>}{admin&&<h3>Recent activity</h3>}</>}
 {!r&&!overview&&<>
 {tab==='posts'&&<div className="toolbar filters">{sections.map((k,i)=><button key={k} aria-pressed={collection===k} onClick={()=>{U(k);F('')}}>{titles[i]}</button>)}</div>}
 <div className="toolbar"><input placeholder="Filter records" value={filter} onChange={e=>F(e.target.value)}/>
 {image?<label>Upload photos (4 MB each)<input type="file" accept="image/*" multiple disabled={busy} onChange={e=>{const files=Array.from(e.target.files||[]);run(async()=>{for(const [index,file] of files.entries()){M('Upload '+(index+1)+' / '+files.length);await api('upload',{},file)}})}}/></label>:ticket?<button className="btn" onClick={exportData}>Export private report</button>:tab==='staff'&&local?<p>Preview accounts only. Live invitations require Supabase.</p>:<button className="btn" onClick={()=>R(tab==='posts'?{section:collection,title:'',titleKn:'',description:'',descriptionKn:'',photos:[],tags:[]}:tab==='departments'?{name:'',contact:'',coverage:'',category:'Other'}:tab==='staff'?{role:'editor'}:{title:'',photos:[],published:false,category:album?categories[0]:project?'Infrastructure':media[0],...(project?{status:phases[0]}:{})})}>Create</button>}</div></>}
 {r&&newer?<Editor key={tab} tab={tab} record={r} d={d} finish={async note=>{await refresh();change(['story','books','settings'].includes(tab)?'overview':tab);M(note)}} cancel={()=>change(['story','books','settings'].includes(tab)?'overview':tab)} story={record=>{T('story');R(record)}}/>:r?<form className="box grid gap-4" onSubmit={e=>{e.preventDefault();run(()=>api(tab,r))}}>
 {ticket?<><h3>{r.name} · {r.mobile} · {r.ward}</h3><p>{r.type} · {r.category} · {r.created}</p><p>{r.description}</p>{r.attachment&&<img src={photo(r.attachment)} alt="Supporting evidence" className="max-h-96"/>}{field('status','Status',statuses)}{field('assigned','Assigned office user UUID')}{field('notes','Internal notes',undefined,'area')}</>:image?<><h3>{r.name}</h3><p>Used in {used.length} records</p>{used.map(x=><p key={x}>{x}</p>)}{admin&&!used.length&&<button type="button" onClick={()=>{if(confirm('Retire this image from the library? Originals remain private.'))run(()=>api('removeMedia',{id:r.id}))}}>Retire image</button>}<img src={photo(r.id)} alt={r.name} className="max-h-96"/><p>CLIP {r.score} · {r.stamp} (unverified)</p>{(r.exact||r.near)&&<><p>{r.exact?'Exact':'Possible'} duplicate</p><img src={photo(r.exact||r.near,true)} alt="Compare"/></>}{field('category','Category',categories)}<label><input type="checkbox" disabled={r.category===categories[3]} checked={!!r.approved} onChange={e=>set('approved',e.target.checked)}/> Approve for publication</label></>:<>
 {profile?<div className="grid gap-4 md:grid-cols-2">{fields.flatMap(k=>[k,k+'Kn'].map(s=><label key={s}>{k} {s===k?'(English)':s===k+'Kn'?'(ಕನ್ನಡ)':'(தமிழ்)'}<textarea value={r.values[s]||''} onChange={e=>set('values',{...r.values,[s]:e.target.value})}/></label>))}</div>:<>
 {field('title','Title')}{field('titleKn','Title · ಕನ್ನಡ')}{field('titleTa','Title · தமிழ்')}{field('category','Category',album?categories.slice(0,3):project?undefined:media)}
 {field('description','Description',undefined,'area')}{field('descriptionKn','Description · ಕನ್ನಡ',undefined,'area')}{field('descriptionTa','Description · தமிழ்',undefined,'area')}
 {field('location','Location')}{field('locationKn','Location · ಕನ್ನಡ')}{field('locationTa','Location · தமிழ்')}
 {project&&<>{field('status','Status',phases)}{field('budget','Sanctioned budget (INR)')}{field('start','Start date',undefined,'date')}</>}
 {field('date',project?'Completion date':'Verified date',undefined,'date')}{field('link','Source (HTTPS)',undefined,'url')}
 <label><input type="checkbox" checked={!!r.published} onChange={e=>set('published',e.target.checked)}/> Approve and publish</label></>}
 <h3>{profile?'Approved portrait':'Photos · first is cover'}</h3><div className="flex flex-wrap gap-3">{r.photos.map((id:string,i:number)=><div key={id}><img width="130" src={photo(id,true)} alt="Selected"/><button type="button" onClick={()=>set('photos',r.photos.filter((s:string)=>s!==id))}>Remove</button> {i>0&&<button type="button" onClick={()=>set('photos',[id,...r.photos.filter((s:string)=>s!==id)])}>Cover</button>}</div>)}</div>
 <details><summary>Choose approved images</summary><div className="flex flex-wrap">{d.images.filter((i:Row)=>i.approved&&!r.photos.includes(i.id)&&(!album||r.category===i.category)).map((i:Row)=><button type="button" key={i.id} onClick={()=>set('photos',profile?[i.id]:[...r.photos,i.id])}><img loading="lazy" width="120" src={photo(i.id,true)} alt={i.name}/></button>)}</div></details></>}
 {profile&&<><button type="button" onClick={()=>J(view?'':'preview')}>Preview both languages</button>{view&&<div className="dual">{['','Kn'].map(l=><article key={l}><h3>{r.values['MLA'+l]||'R. Shivamadaiah'}</h3>{fields.slice(1).map(f=><p key={f}>{r.values[f+l]}</p>)}</article>)}</div>}</>}<button disabled={busy} className="btn">Save</button><button type="button" onClick={()=>change(profile?'overview':tab)}>Cancel</button></form>:<>
 <div className="cards">{matching.slice(0,limit).map(i=><button key={i.id} className="box text-left" disabled={overview||(tab==='staff'&&local)||(image&&!admin)} onClick={()=>{window.scrollTo(0,0);start({...i,title:i.title||''})}}>
 {(image||i.photos?.length>0)&&<img loading="lazy" className="cover" src={photo(image?i.id:i.photos[0],true)} alt={i.name||i.category}/>}
 {overview?i.action+' · '+i.updated+' · '+i.user:<>{i.title||i.name||i.category||i.ref||i.id} · {i.role||i.status||(image?i.approved?'Approved':'Pending':i.published?'Published':'Draft')} {image&&i.category} {album&&i.photos.length+' photos'} {i.exact?'Exact duplicate':i.near?'Similar':''}</>}</button>)}</div>{matching.length>limit&&<button onClick={()=>L(limit+24)}>Load more</button>}</>}
 </div></div></>
}

