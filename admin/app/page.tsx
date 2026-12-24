import {local,session} from '../lib/db'
import {redirect} from 'next/navigation'
import Admin from './admin'
export default async function Page({searchParams}:{searchParams:Promise<{module?:string}>}){
 const module=(await searchParams).module
 if(!await session())redirect('/login'+(module?'?module='+encodeURIComponent(module):''))
 return <main className="adminShell"><div className="stripe"/><Admin local={local} site={process.env.PUBLIC_SITE_URL!}/></main>
}
