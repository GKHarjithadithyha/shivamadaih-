export function Rich({text}:{text:string}){
 return <div className="rich">{(text||'').split(/\n\s*\n/).map((paragraph,i)=>/^[-*] /.test(paragraph)?<ul key={i}>{paragraph.split('\n').map((l,j)=><li key={j}>{l.replace(/^[-*] /,'')}</li>)}</ul>:<p key={i}>{paragraph.split(/(\*\*.*?\*\*)/g).map((part,k)=>part.startsWith('**')?<strong key={k}>{part.slice(2,-2)}</strong>:part)}</p>)}</div>
}
