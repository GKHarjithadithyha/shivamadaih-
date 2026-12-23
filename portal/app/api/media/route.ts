import {verified} from '../../../lib/workflow'
import {caseAccess,rights} from '../../../lib/prd'
import {asset,load,session,galleryDrafts} from '../../../lib/db'
import {visible} from '../../../lib/shared'
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,id=q.get('id')||''
 if(!/^[a-f0-9]{24}$/.test(id))return new Response(null,{status:404})
 const auth=await session(),d=await load(!!auth||q.has('evidence'))
 const allowed=Object.values(visible(d)).flat().some(r=>r.photos.includes(id))||galleryDrafts(d).some(a=>a.photos.includes(id))||
 (auth&&((rights(auth.role).admin&&d.images.some(i=>i.id===id&&!i.deleted))||((rights(auth.role).edit||rights(auth.role).cases)&&d.images.some(i=>i.id===id&&i.approved))||d.tickets.some(t=>caseAccess(auth,t)&&(t.attachment===id||t.resolution===id))))||
 (q.has('evidence')&&await verified(d.tickets.find(t=>t.resolution===id)?.id||''))
 if(!allowed)return new Response(null,{status:404})
 const b=await asset(id+(q.has('small')?'-sm':''))
 return new Response(new Uint8Array(b as Buffer),{headers:{'Content-Type':'image/webp','Cache-Control':'private,no-store'}})
}

