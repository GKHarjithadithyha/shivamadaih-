import {notFound,redirect} from 'next/navigation'
import {load,local,galleryDrafts} from '../../lib/db'
import {visible,paths,kannada,tamil,names} from '../../lib/shared'
import Portal from '../portal'
export const dynamic='force-dynamic'
type Props={params:Promise<{slug?:string[]}>}
async function route(p:Props){
 const parts=(await p.params).slug||[], kn=parts[0]==='kn',ta=kn||parts[0]==='ta'
 const s=parts.slice(ta?1:0),page=paths.indexOf(s[0]||'')
 if(page<0||s.length>1)notFound()
 return {page,ta,kn}
}
export async function generateMetadata(p:Props){
 const {page,ta,kn}=await route(p)
 const title=(kn?kannada:ta?tamil:names)[page]+' | R. Shivamadaiah'
 const u=process.env.SITE_URL||'http://localhost:3000',suffix=paths[page]?'/'+paths[page]:''
 return {title,description:kn?'ಕ್ಷೇತ್ರದ ಅಭಿವೃದ್ಧಿ ಮತ್ತು ನಾಗರಿಕ ಸೇವೆಗಳು':ta?'தொகுதி வளர்ச்சி மற்றும் மக்கள் சேவைகள்':'Explore constituency development, community activities and citizen services.',alternates:{languages:{kn:u+'/kn'+suffix,en:u+(suffix||'/')}},openGraph:{title,locale:kn?'kn_IN':ta?'ta_IN':'en_IN',images:[u+'/mla-963.webp']},robots:{index:!local&&page!==12}}
}
export default async function Page(p:Props){
 const args=await route(p)
 if(args.ta&&!args.kn)redirect('/'+paths[args.page])
 const records=await load()
 const data=visible(records)
 if(args.page===6)data.albums.push(...galleryDrafts(records))
 if(args.page===0||args.page===3)data.albums.push(...galleryDrafts(records).filter(a=>a.curated&&a.category==='Work'))
 return <Portal {...args} data={data} local={local}/>
}

