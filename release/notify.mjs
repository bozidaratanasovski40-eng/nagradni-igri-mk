import {rewards} from '../service/rewards.mjs';
import {execFileSync} from 'node:child_process';
import {category} from '../public/search.mjs';
const current=JSON.parse(execFileSync('git',['show','HEAD:public/campaigns.json']));
const before=JSON.parse(execFileSync('git',['show',process.env.BEFORE+':public/campaigns.json']));
const now=new Date(), opts={timeZone:'Europe/Skopje'};
const date=now.toLocaleDateString('en-CA',opts);
const clock=now.toLocaleTimeString('en-GB',{...opts,hour:'2-digit',minute:'2-digit'});
const added=rewards("campaigns",current).filter(g=>!before.some(old=>old.id===g.id) && g.checked && category(g,date,clock)==='active');
if(added.length && process.env.ONESIGNAL_APP_ID && process.env.ONESIGNAL_KEY){
  const text=added.length===1?added[0].title:'Нови наградни игри · '+added.length;
  const response=await fetch('https://api.onesignal.com/notifications?c=push',{
    method:'POST',headers:{Authorization:'Key '+process.env.ONESIGNAL_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({app_id:process.env.ONESIGNAL_APP_ID,included_segments:['Subscribed Users'],
      target_channel:'push',headings:{en:'Добивка'},contents:{en:text},
      idempotency_key:process.env.NOTICE_ID})
  });
  if(!response.ok || !(await response.json()).id) throw Error('Check OneSignal delivery and subscribers');
} else console.log('No new active reviewed games or notifications disabled.');
