import './style.css'
import './prd.css'
import {headers} from 'next/headers'
export default async function Layout({children}:{children:React.ReactNode}){
 return <html lang={(await headers()).get('x-language')||'en'}><body>{children}</body></html>
}
