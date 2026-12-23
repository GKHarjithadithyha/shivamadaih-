import {session} from '../../../lib/db'
export async function GET(){
 return new Response(null,{status:await session()?204:401,headers:{'Cache-Control':'private,no-store'}})
}
