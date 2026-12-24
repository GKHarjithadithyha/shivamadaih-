export const photo=(id:string,small=false)=>'/api/media?id='+id+(small?'&small=1':'')
export async function api(action:string,body:any={},file?:File){
 const f=new FormData();f.set('action',action);f.set('body',JSON.stringify(body));if(file)f.set('file',file)
 const res=await fetch('/api',{method:'POST',body:f})
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}
