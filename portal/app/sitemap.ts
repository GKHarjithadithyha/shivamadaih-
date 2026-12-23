import {paths} from '../lib/shared'
export default function sitemap(){return paths.filter(p=>p!=='admin').flatMap(p=>['','/kn'].map(l=>({url:(process.env.SITE_URL||'http://localhost:3000')+l+(p?'/'+p:'')})))}
