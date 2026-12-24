export const paths=['','about','constituency','works','inaugurations','meetings','gallery','news','services','contact','privacy','accessibility','admin','upcoming','publication']
export const names=['Home','About','Constituency','Completed Works','Functions & Inaugurations','Public Meetings','Gallery','News & Media','Complaints','Contact','Privacy policy','Accessibility','Admin Sign In','Upcoming Projects','Kannada Book']
export const tamil=['முகப்பு','அறிமுகம்','தொகுதி','வளர்ச்சிப் பணிகள்','திறப்பு விழாக்கள்','மக்கள் சந்திப்புகள்','படத்தொகுப்பு','செய்திகள்','மக்கள் சேவைகள்','தொடர்பு','தனியுரிமை','அணுகல்தன்மை','அலுவலக உள்நுழைவு']
export const categories=['Work','Inauguration','Public Meeting','Needs Review']
export const topics=['Roads','Water supply','Electricity','Sanitation','Healthcare','Education','Government schemes','Other']
export const statuses=['Submitted','Under Review','In Progress','Resolved']
export const phases=['Proposed','Approved','Ongoing','Completed']
export const media=['Newspaper','Press release','Announcement','Interview','Video','Social media']
export const fields=['MLA','Constituency','Introduction','Biography','Education','Political journey','Public service','Timeline','Vision','Overview','Villages and wards','Institutions','Infrastructure','Address','Phone','Email','Hours','Social link','Completed projects','Ongoing projects','Villages and wards served','Public meetings conducted','Designation','Office jurisdiction']
export type Row={id:string,[key:string]:any}
export type Data=Record<string,Row[]>
export function visible(d:Data){
 const ok=new Map(d.images.filter(i=>i.approved&&i.category!==categories[3]).map(i=>[i.id,i.category]))
 const clean=(r:Row)=>({...r,photos:(r.photos||[]).filter((id:string)=>ok.has(id)&&(r.kind!=='album'||ok.get(id)===r.category))})
 return {posts:d.posts.filter(p=>p.published).map(clean).filter(p=>p.photos.length),books:d.books.filter(b=>b.published).map(clean),settings:d.settings.map(r=>({id:r.id,photos:r.photos.filter((id:string)=>ok.has(id)),logo:ok.has(r.logo)?r.logo:'',son:ok.has(r.son)?r.son:''})),albums:d.albums.filter(a=>a.published).map(a=>clean({...a,kind:'album'})).filter(a=>a.photos.length),projects:d.projects.filter(p=>p.published).map(clean),news:d.news.filter(n=>n.published).map(clean),profile:d.profile.map(clean)}
}
export const kannada=['ಮುಖಪುಟ','ಪರಿಚಯ','ಕ್ಷೇತ್ರ','ಪೂರ್ಣಗೊಂಡ ಕಾಮಗಾರಿಗಳು','ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಉದ್ಘಾಟನೆಗಳು','ಜನಸಭೆಗಳು','ಚಿತ್ರಸಂಪುಟ','ಸುದ್ದಿ','ದೂರುಗಳು','ಸಂಪರ್ಕ','ಗೌಪ್ಯತೆ','ಸುಲಭ ಪ್ರವೇಶ','ಕಚೇರಿ ಪ್ರವೇಶ','ಮುಂಬರುವ ಯೋಜನೆಗಳು','ಕನ್ನಡ ಪುಸ್ತಕ']
