export const sections=['works','inaugurations','meetings','upcoming']
export const titles=['Completed Works','Functions & Inaugurations','Public Meetings','Upcoming Projects']
export const titlesKn=['ಪೂರ್ಣಗೊಂಡ ಕಾಮಗಾರಿಗಳು','ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಉದ್ಘಾಟನೆಗಳು','ಜನಸಭೆಗಳು','ಮುಂಬರುವ ಯೋಜನೆಗಳು']
export const issues=['Roads','Water','Electricity','Streetlights','Garbage','Drainage and sewage','Public infrastructure','Health','Education','Government schemes','Other']
export const issuesKn=['ರಸ್ತೆಗಳು','ನೀರು','ವಿದ್ಯುತ್','ಬೀದಿ ದೀಪಗಳು','ಕಸ','ಚರಂಡಿ ಮತ್ತು ಒಳಚರಂಡಿ','ಸಾರ್ವಜನಿಕ ಮೂಲಸೌಕರ್ಯ','ಆರೋಗ್ಯ','ಶಿಕ್ಷಣ','ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು','ಇತರೆ']
export const stages=['Received','Under Review','Forwarded','Acknowledged','Officer Assigned','Action in Progress','Resolved','Closed','Reopened']
export const stagesKn=['ಸ್ವೀಕರಿಸಲಾಗಿದೆ','ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ','ರವಾನಿಸಲಾಗಿದೆ','ಸ್ವೀಕೃತಿ ದೃಢಪಟ್ಟಿದೆ','ಅಧಿಕಾರಿ ನಿಯೋಜನೆ','ಕ್ರಮ ಪ್ರಗತಿಯಲ್ಲಿದೆ','ಪರಿಹರಿಸಲಾಗಿದೆ','ಮುಕ್ತಾಯ','ಮರು ತೆರೆಯಲಾಗಿದೆ']
export const tags=[...issues,'Functions','Inaugurations','Cultural events','Ceremonies','Site visits','Public discussions','Meetings with officials','Resident interactions','Resolutions']
export const tagsKn=[...issuesKn,'ಕಾರ್ಯಕ್ರಮಗಳು','ಉದ್ಘಾಟನೆಗಳು','ಸಾಂಸ್ಕೃತಿಕ ಕಾರ್ಯಕ್ರಮಗಳು','ಸಮಾರಂಭಗಳು','ಸ್ಥಳ ಭೇಟಿ','ಸಾರ್ವಜನಿಕ ಚರ್ಚೆಗಳು','ಅಧಿಕಾರಿಗಳ ಸಭೆ','ಜನ ಸಂಪರ್ಕ','ಪರಿಹಾರಗಳು']
export const roles=['admin','editor','officer','editor+officer']
export function rights(role:string){return {admin:role==='admin',edit:['admin','editor','editor+officer'].includes(role),cases:['admin','staff','officer','editor+officer'].includes(role)}}
export const caseAccess=(auth:{role:string,user:string},ticket:any)=>!!ticket&&(auth.role==='admin'||(rights(auth.role).cases&&ticket.assigned===auth.user))
export const translated=(en:string[],kn:string[],s:string,k:boolean)=>k?kn[en.indexOf(s)]||s:s
