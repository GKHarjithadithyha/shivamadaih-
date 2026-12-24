'use strict';
// Run in the Next.js project root with Node 20.12+ or Node 22+.
// clean: local files only. buckets: dry run unless --apply. Never prints credentials.
let fs, spawnSync;
const ref='tohzrgilkuztwgdrplvk';
const origin='https://'+ref+'.supabase.co';
const specs=[['public-portfolio',true,5],['profile-images',true,5],['website-assets',true,5],['publications',true,25],['original-photos',false,15],['complaint-evidence',false,10],['resolution-evidence',false,10]];
function check(ok,msg){if(!ok)throw Object.assign(new Error(msg),{safe:true})}
function read(f){
 const s=fs.lstatSync(f,{throwIfNoEntry:false});
 if(!s)return '';
 check(s.isFile()&&s.nlink===1,'Unexpected file type: '+f);
 return fs.readFileSync(f,'utf8')
}
function git(...args){return spawnSync('git',args,{encoding:'utf8'})}
function clean(){
 const src=read('.env.example');
 const keys=new Set(['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY','SUPABASE_PROJECT_REF','DATABASE_URL','SUPABASE_DB_SSL_ROOT_CERT','APP_URL']);
 for(const m of src.matchAll(/^[ \t]*#?[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z_0-9]*)[ \t]*=/gm))keys.add(m[1]);
 const ignore=read('.gitignore');
 const rules=['.env','.env.*','!.env.example','*.pem','*.crt'].join('\n')+'\n';
 if(!ignore.endsWith(rules))fs.appendFileSync('.gitignore','\n'+rules);
 fs.writeFileSync('.env.example',Array.from(keys,k=>k+'=').join('\n')+'\n');
 console.log('Rebuilt .env.example with empty values only. Original comments removed. .env.local unchanged.');
 if(git('rev-parse','--is-inside-work-tree').status!==0){console.log('Git checks unavailable. Review before committing.');return}
 const local=git('ls-files','--','.env','.env.*');
 check(local.status===0,'Git tracking check failed.');
 if(local.stdout.split(/\r?\n/).some(x=>x&&x!=='.env.example'))console.warn('REVIEW: another env file is tracked. Do not push.');
 const history=git('log','--all','-1','--format=%H','--','.env.example');
 console.log('Example file in local Git history:',history.status!==0?'unknown':history.stdout.trim()?'yes, check exposure':'not found');
 check(git('check-ignore','-q','--no-index','.env.local').status===0,'Review .gitignore before committing.');
 console.log('Ignore check passed. Review staged changes separately. No commits or history edits made.');
}
async function buckets(apply){
 const {parseEnv}=await import('node:util');
 check(typeof parseEnv==='function','Use Node 22 or newer.');
 const e=parseEnv(read('.env.local'));
 check(e.SUPABASE_PROJECT_REF===ref&&e.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')===origin,'Verify project URL and reference in .env.local.');
 check(e.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'),'Set a new server secret in .env.local first.');
 const {pathToFileURL}=await import('node:url');
 const {createClient}=await import(pathToFileURL(require.resolve('@supabase/supabase-js',{paths:[process.cwd()]})).href);
 const storage=createClient(origin,e.SUPABASE_SECRET_KEY,{auth:{autoRefreshToken:false,persistSession:false}}).storage;
 const list=async()=>{const r=await storage.listBuckets();check(!r.error&&Array.isArray(r.data),'Cannot list buckets. Verify the key and connection.');return r.data};
 const existing=await list();
 for(const [name,pub,mb] of specs){
  if(existing.some(b=>b.name===name))continue;
  console.log(apply?'Creating':'Missing',name);
  if(!apply)continue;
  const allowedMimeTypes=['image/jpeg','image/png','image/webp'];
  if(name==='publications')allowedMimeTypes.push('application/pdf');
  const r=await storage.createBucket(name,{public:pub,fileSizeLimit:mb*1024*1024,allowedMimeTypes});
  check(!r.error,'Creation failed for '+name+'. Check dashboard limits and permissions. Safe to retry.');
 }
 const after=apply?await list():existing;
 for(const [name,pub] of specs){
  const b=after.find(x=>x.name===name);
  if(b)check(b.public===pub,'VISIBILITY MISMATCH: '+name+'. Stop uploads and review manually.');
 }
 check(specs.every(([name])=>after.some(b=>b.name===name)),'Buckets still missing. Use buckets --apply after rotation to create them.');
 console.log('Seven bucket names and visibility verified. Check sizes, MIME rules and policies separately. No files uploaded.');
}
(async()=>{
 fs=await import('node:fs');
 ({spawnSync}=await import('node:child_process'));
 check(read('package.json'),'Run from the backend folder containing package.json.');
 const mode=process.argv.slice(2).join(' ');
 if(mode==='clean')clean();
 else if(['buckets','buckets --apply'].includes(mode))await buckets(mode.endsWith('--apply'));
 else console.log('node portal-setup.cjs clean | buckets | buckets --apply');
})().catch(e=>{console.error(e.safe?e.message:'Setup stopped. Check Node, project dependencies and file permissions.');process.exitCode=1});
