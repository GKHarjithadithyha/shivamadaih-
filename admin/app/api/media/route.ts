import {session,load,asset} from '../../../lib/db'
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,id=q.get('id')||''
 if(!/^[a-f0-9]{24}$/.test(id))return new Response(null,{status:404})
 if(!await session())return new Response(null,{status:401})
 const d=await load(true)
 const allowed=d.images.some(i=>!i.deleted&&i.id===id)||d.tickets.some(t=>t.attachment===id||t.resolution===id)
 if(!allowed)return new Response(null,{status:404})
 const b=await asset(id+(q.has('small')?'-sm':''))
 return new Response(new Uint8Array(b as Buffer),{headers:{'Content-Type':'image/webp','Cache-Control':'private,no-store'}})
}

