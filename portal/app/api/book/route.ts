import {pdf} from '../../../lib/workflow'
import {load} from '../../../lib/db'
export async function GET(req:Request){
 const book=(await load()).books.find(x=>x.published&&x.document)
 if(!book)return new Response(null,{status:404})
 return new Response(new Uint8Array(await pdf(book.document) as Buffer),{headers:{'Content-Type':'application/pdf','Content-Disposition':(new URL(req.url).searchParams.has('download')?'attachment':'inline')+'; filename="Kannada-book.pdf"','Content-Security-Policy':"sandbox",'Cache-Control':'private,no-store'}})
}
