import './style.css'
import './prd.css'
import {headers} from 'next/headers'
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',interactiveWidget:'resizes-content'} as const
export default async function Layout({children}:{children:React.ReactNode}){
 return <html lang={(await headers()).get('x-language')||'en'}><body>{children}</body></html>
}
