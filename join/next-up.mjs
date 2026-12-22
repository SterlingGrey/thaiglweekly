import {episodeTiming} from './schedule-time.mjs';

// One decision for the dashboard, the continue page and the email.
// Playback requires a visit to the provider. Never infer a link from a date.
export function episodeLink(s, n){
 const map=s.listing, ep=map?.episodes[n];
 if(!ep || s.id==='built-in-love'&&n===10)return null;
 return {name:map.name,url:ep.url,access:ep.access,checked:map.checked};
}
export function seriesDestination(s){
 const p=s.platforms[0];
 if(!p)return null;
 const url=new URL(p.url);
 return url.hostname.includes('youtube.')||url.hostname==='youtu.be'||(url.hostname==='wetv.vip'&&url.pathname.split('/').length>4)?null:p;
}
export function nextUp(s,seen,at=Date.now()){
 const max=s.announced?0:s.total_episodes;
 const n=Array.from({length:max||0},(_,i)=>i+1).find(i=>!seen.includes(i));
 const high=Math.max(0,...seen);
 const gap=!!n&&high>n;
 const row=s.episodes.find(x=>x.number===n),time=row&&episodeTiming(row);
 const direct=episodeLink(s,n);
 let status='progress';
 if(s.announced)status='premiere';
 else if(!max)status='unknown';
 else if(!n)status='finished';
 else if(s.id==='built-in-love'&&n===10)status='disputed';
 else if(direct)status='listed';
 else if(time?.instant&&Date.parse(time.instant)>Number(at))status='later';
 else if(time&&!time.instant&&time.date>=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(at))status='later';
 else if(!time&&s.listing&&!gap)status='pending';
 const ready=status==='progress'||status==='listed';
 return {s,n,seen,max,high,gap,time,direct,status,ready};
}
