import {headers} from 'next/headers'
export default async function Loading(){
 const kn=(await headers()).get('x-language')==='kn'
 return <main className="wrap inner" role="status">{kn?'ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…':'Loading…'}</main>
}
