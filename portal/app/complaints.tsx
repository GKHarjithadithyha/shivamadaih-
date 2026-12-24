'use client'
import {useEffect,useState} from 'react'
import {issues,issuesKn,stages,stagesKn,translated} from '../lib/prd'
import {api,photo} from './widgets'
import {Construction,Droplet,Zap,Lightbulb,Trash2,Waves,Building,HeartPulse,GraduationCap,Landmark,MoreHorizontal,LocateFixed,Camera,ImagePlus,Check} from 'lucide-react'
export default function Complaints({kn,local,office}:{kn:boolean,local:boolean,office:string}){
 const t=(en:string,k:string)=>kn?k:en
 const [step,S]=useState(0),[b,B]=useState<any>({}),[file,F]=useState<File>(),[preview,P]=useState(''),[busy,W]=useState(false),[error,E]=useState(''),[result,R]=useState<any>(),[copied,C]=useState(false)
 const set=(k:string,v:any)=>B((old:any)=>({...old,[k]:v}))
 const issue=(s:string)=>translated(issues,issuesKn,s,kn)
 const status=(s:string)=>translated(stages,stagesKn,s,kn)
 function go(i:number){E('');S(i);document.getElementById('case')?.scrollIntoView()}
 useEffect(()=>{if(location.hash==='#track')S(5)},[])
 useEffect(()=>{if(!file){P('');return}const url=URL.createObjectURL(file);P(url);return()=>URL.revokeObjectURL(url)},[file])
 useEffect(()=>{if(step!==7)return;const timer=setTimeout(()=>{R(null);B({ref:b.ref});go(5);E('expired')},900000);return()=>clearTimeout(timer)},[step])
 const track=t('Track My Complaint','ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ'),submit=t('Raise a Complaint','ದೂರು ಸಲ್ಲಿಸಿ')
 const labels=[t('Choose an issue','ಸಮಸ್ಯೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ'),t('Description & location','ವಿವರಣೆ ಮತ್ತು ಸ್ಥಳ'),t('Contact information','ಸಂಪರ್ಕ ಮಾಹಿತಿ'),t('Review your complaint','ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ'),t('Complaint received','ದೂರು ಸ್ವೀಕರಿಸಲಾಗಿದೆ'),track,t('Verify your mobile','ಮೊಬೈಲ್ ಪರಿಶೀಲಿಸಿ'),t('Complaint timeline','ದೂರಿನ ಪ್ರಗತಿ')]
 function input(k:string,label:string,pattern?:string){
 return <label>{label}<input name={k} autoComplete={({mobile:'tel-national',name:'name',code:'one-time-code'} as Record<string,string>)[k]||'off'} autoCapitalize="none" spellCheck={false} enterKeyHint={k==='code'?'done':'next'} required={k!=='landmark'} inputMode={k==='mobile'||k==='code'?'numeric':'text'} maxLength={k==='mobile'?10:k==='code'?6:200} pattern={pattern} value={b[k]||''} onChange={e=>set(k,e.target.value)} onInvalid={()=>E(k)}/>{error===k&&<span className="error">{t('Check this field.','ಈ ವಿವರವನ್ನು ಪರಿಶೀಲಿಸಿ.')}</span>}</label>
 }
 async function send(action:string,choice=''){
 if(busy)return
 W(true);E('')
 try{
 const data=await api(action,action==='submit'?b:{ref:b.ref,mobile:b.mobile,challenge:b.challenge,code:b.code,choice,note:b.note||''},action==='submit'?file:undefined)
 if(action==='submit'){B({ref:data.ref,mobile:b.mobile});F(undefined);go(4)}
 else if(action==='challenge'){B({...b,...data,code:''});go(6)}
 else{R(data);set('note','');go(7)}
 }catch(e){E(String(e).includes('429')?'limit':step>=5?'access':'failed')}finally{W(false)}
 }
 function locate(){
 if(!navigator.geolocation){E('gps');return}
 navigator.geolocation.getCurrentPosition(p=>{set('ward',p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6));E('')},()=>E('gps'),{timeout:10000})
 }
 function upload(camera:boolean){
 return <label className="btn outlineBtn cursor-pointer">{camera?<Camera/>:<ImagePlus/>}{camera?t('Take photo','ಫೋಟೋ ತೆಗೆಯಿರಿ'):t('Choose from gallery','ಚಿತ್ರ ಆಯ್ಕೆಮಾಡಿ')}<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" capture={camera?'environment':undefined} onChange={e=>{const f=e.target.files?.[0];if(f&&f.size<=4000000){F(f);E('')}else if(f)E('file');e.target.value=''}}/></label>
 }
 return <div id="case" className="case">
 <div className="toolbar">{[0,5].map(i=><button key={i} className={'btn '+((step>=5)===(i===5)?'':'outlineBtn')} onClick={()=>{if(step===7||step===4&&i===0){R(null);B({});C(false)}go(i);history.replaceState(null,'',i?'#track':'#submit')}}>{i?track:submit}</button>)}</div>
 {local&&<p className="notice">{t('Local preview. Use sample details only. Messages are not sent.','ಸ್ಥಳೀಯ ಪರೀಕ್ಷೆ. ಮಾದರಿ ಮಾಹಿತಿ ಮಾತ್ರ ಬಳಸಿ. ಸಂದೇಶ ಕಳುಹಿಸಲಾಗುವುದಿಲ್ಲ.')}</p>}
 <form className="box grid gap-5" onSubmit={e=>{e.preventDefault();if(step===1||step===2)go(step+1);else if(step===3)send('submit');else if(step===5)send('challenge');else if(step===6)send('verify')}}>
 {step<4&&<small>{step+1} / 4</small>}<h2>{labels[step]}</h2>
 {step===0&&<div className="issueGrid">{[Construction,Droplet,Zap,Lightbulb,Trash2,Waves,Building,HeartPulse,GraduationCap,Landmark,MoreHorizontal].map((Icon,i)=><button key={i} type="button" onClick={()=>{set('category',issues[i]);go(1)}}><Icon/>{issue(issues[i])}</button>)}</div>}
 {step===1&&<><strong>{issue(b.category)}</strong>
 <label>{t('Describe the issue','ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ')}<textarea name="description" required minLength={5} maxLength={4000} value={b.description||''} onChange={e=>set('description',e.target.value)} onInvalid={()=>E('description')}/>{error==='description'&&t('Enter at least five characters.','ಕನಿಷ್ಠ ಐದು ಅಕ್ಷರಗಳನ್ನು ನಮೂದಿಸಿ.')}</label>
 {input('ward',t('Location or ward','ಸ್ಥಳ ಅಥವಾ ವಾರ್ಡ್'))}<button type="button" className="link" onClick={locate}><LocateFixed/>{t('Use my location','ನನ್ನ ಸ್ಥಳ ಬಳಸಿ')}</button>
 {error==='gps'&&<p>{t('Enter a location manually.','ಸ್ಥಳವನ್ನು ನೀವೇ ನಮೂದಿಸಿ.')}</p>}
 {input('landmark',t('Nearby landmark (optional)','ಹತ್ತಿರದ ಗುರುತು (ಐಚ್ಛಿಕ)'))}
 <p>{t('Optional photo · up to 4 MB','ಐಚ್ಛಿಕ ಫೋಟೋ · 4 MB ವರೆಗೆ')}</p><div className="toolbar attachments">{upload(true)}{upload(false)}</div>
 {error==='file'&&t('Choose a smaller file.','ಚಿಕ್ಕ ಫೈಲ್ ಆಯ್ಕೆಮಾಡಿ.')}
 {preview&&<><img className="max-h-56" src={preview} alt={t('Attachment','ಲಗತ್ತು')}/><button type="button" onClick={()=>F(undefined)}>{t('Remove photo','ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ')}</button></>}</>}
 {step===2&&<>{input('name',t('Full name','ಪೂರ್ಣ ಹೆಸರು'))}{input('mobile',t('Mobile number · 10 digits','ಮೊಬೈಲ್ ಸಂಖ್ಯೆ · 10 ಅಂಕೆಗಳು'),'[6-9][0-9]{9}')}
 <p>{office} · {t('The office will review this report and route it to the responsible department.','ಕಚೇರಿ ಈ ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖೆಗೆ ರವಾನಿಸುತ್ತದೆ.')}</p>
 <label><input type="checkbox" required checked={!!b.consent} onChange={e=>set('consent',e.target.checked)}/> {t('I consent to the processing of my details for this complaint.','ದೂರಿಗಾಗಿ ನನ್ನ ಮಾಹಿತಿಯನ್ನು ಬಳಸಲು ಒಪ್ಪುತ್ತೇನೆ.')}</label></>}
 {step===3&&<><strong>{issue(b.category)}</strong><p>{b.description}</p><p>{b.ward} {b.landmark}</p><p>{b.name} · {b.mobile}</p>{preview&&<img className="max-h-48" src={preview} alt=""/>}</>}
 {step===4&&<><Check/><p>{t('Keep this office ID private. A department reference is issued separately.','ಕಚೇರಿಯ ಈ ಸಂಖ್ಯೆಯನ್ನು ಗೌಪ್ಯವಾಗಿಡಿ. ಇಲಾಖೆಯ ಸಂಖ್ಯೆ ಪ್ರತ್ಯೇಕವಾಗಿದೆ.')}</p><strong className="break-all">{b.ref}</strong><div className="toolbar"><button type="button" className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(b.ref);C(true)}catch{E('copy')}}}>{copied?t('Copied','ನಕಲಿಸಲಾಗಿದೆ'):t('Copy ID','ಸಂಖ್ಯೆ ನಕಲಿಸಿ')}</button><a href="#track" className="link" onClick={()=>go(5)}>{track}</a></div></>}
 {step===5&&<>{input('ref',t('Office complaint ID','ಕಚೇರಿ ದೂರು ಸಂಖ್ಯೆ'),'[a-f0-9]{24}')}{input('mobile',t('Registered mobile','ನೋಂದಾಯಿತ ಮೊಬೈಲ್'),'[6-9][0-9]{9}')}</>}
 {step===6&&<>{local&&b.demo&&<p className="notice">Demo OTP · {b.demo}</p>}{input('code',t('Six-digit code · valid for 5 minutes','ಆರು ಅಂಕೆಯ ಕೋಡ್ · 5 ನಿಮಿಷ ಮಾನ್ಯ'),'[0-9]{6}')}<button type="button" onClick={()=>go(5)}>{t('Change details or request another code','ವಿವರ ಬದಲಿಸಿ ಅಥವಾ ಹೊಸ ಕೋಡ್ ಪಡೆಯಿರಿ')}</button></>}
 {step===7&&result&&<><p>{t('Office complaint ID','ಕಚೇರಿ ದೂರು ಸಂಖ್ಯೆ')} · <span className="break-all">{b.ref}</span></p>
 <strong>{t('Current status','ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ')} · {status(result.status)}</strong>
 <ol className="timeline">{[...result.history].reverse().map((h:any,i:number)=><li key={i}><strong>{status(h.status)}</strong> · {new Date(h.date).toLocaleDateString(kn?'kn-IN':'en-IN')}<p>{kn?h.updateKn||h.update:h.update||h.updateKn}</p>{h.department&&<p>{h.department} · {h.forwarded} {h.reference&&t('Department ref. ','ಇಲಾಖೆ ಸಂಖ್ಯೆ ')+h.reference}</p>}</li>)}</ol>
 {result.resolution&&<img className="max-h-80" alt={status('Resolved')} src={photo(result.resolution)+'&evidence=1'}/>}
 {result.feedback.map((f:any,i:number)=><p key={i}>{f.note}</p>)}
 {['Resolved','Closed'].includes(result.status)&&<><label>{t('Feedback or reason to reopen','ಅಭಿಪ್ರಾಯ ಅಥವಾ ಮತ್ತೆ ತೆರೆಯಲು ಕಾರಣ')}<textarea value={b.note||''} onChange={e=>set('note',e.target.value)}/></label><div className="toolbar">{['confirm','feedback','reopen'].map((c,i)=>c==='confirm'&&result.status==='Closed'?null:<button key={c} disabled={busy||(i>0&&!b.note?.trim())} className="btn outlineBtn" type="button" onClick={()=>send('respond',c)}>{[t('Confirm resolution','ಪರಿಹಾರ ದೃಢೀಕರಿಸಿ'),t('Give feedback','ಅಭಿಪ್ರಾಯ ನೀಡಿ'),t('Reopen issue','ಮತ್ತೆ ತೆರೆಯಿರಿ')][i]}</button>)}</div></>}</>}
 <div role="alert" className="error">{error==='copy'?t('Select the ID above and copy it manually.','ಮೇಲಿನ ದೂರು ಸಂಖ್ಯೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ನಕಲಿಸಿ.'):error==='limit'?t('Please wait one minute.','ಒಂದು ನಿಮಿಷ ಕಾಯಿರಿ.'):['access','expired'].includes(error)?t('Invalid or expired access. Check your details and request a new code.','ಪ್ರವೇಶ ಅಮಾನ್ಯ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ. ಹೊಸ ಕೋಡ್ ಪಡೆಯಿರಿ.'):error==='failed'?t('Could not save. Check your entries and retry.','ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'):''}</div>
 <div className="toolbar">{step>0&&step<4&&<button type="button" className="btn outlineBtn" onClick={()=>go(step-1)}>{t('Back & edit','ಹಿಂದೆ ಹೋಗಿ')}</button>}
 {[1,2,3,5,6].includes(step)&&<button type="submit" className="btn" disabled={busy}>{busy?'…':step===3?t('Submit complaint','ದೂರು ಸಲ್ಲಿಸಿ'):step===5?t('Send code','ಕೋಡ್ ಕಳುಹಿಸಿ'):step===6?t('Verify','ಪರಿಶೀಲಿಸಿ'):t('Continue','ಮುಂದುವರಿಸಿ')}</button>}</div></form></div>
}
