import {verified} from '../../../lib/workflow'
import {asset,load} from '../../../lib/db'
import {visible} from '../../../lib/shared'
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,id=q.get('id')||''
 if(!/^[a-f0-9]{24}$/.test(id))return new Response(null,{status:404})
 const d=await load(q.has('evidence'))
 const allowed=Object.values(visible(d)).flat().some(r=>r.photos.includes(id))||
 (q.has('evidence')&&await verified(d.tickets.find(t=>t.resolution===id)?.id||''))
 if(!allowed)return new Response(null,{status:404})
 const b=await asset(id+(q.has('small')?'-sm':''))
 return new Response(new Uint8Array(b as Buffer),{headers:{'Content-Type':'image/webp','Cache-Control':'private,no-store'}})
}

