import {tr} from "./language.mjs";
const options=document.querySelector('#options');
document.querySelector('#settings').onclick=()=>options.showModal();
const alerts=document.querySelector('#alerts');
const notice=document.querySelector('#notice');
if(window.Capacitor?.isNativePlatform?.()) {
  import('./native-alerts.js').then(async module=>{
    let subscribed=localStorage.getItem('dobivka.alerts')==='yes';
    if(subscribed) await module.init();
    function display(){
      alerts.hidden=false;
      alerts.textContent=subscribed?tr('Исклучи известувања','Çaktivizo njoftimet'):tr('Вклучи известувања','Aktivizo njoftimet');
      notice.textContent=subscribed?tr('Избравте известувања за нови игри и објави за добитници. Проверете ги и дозволите на уредот.','Zgjodhët njoftime për lojëra të reja dhe fitues. Kontrolloni lejet e pajisjes.'):tr('Со вклучување, OneSignal ќе го регистрира уредот за известувања за нови игри и објави за добитници.','Me aktivizimin, OneSignal do të regjistrojë pajisjen për njoftime për lojëra të reja dhe fitues.');
    }
    display();
    alerts.onclick=async()=>{
      alerts.disabled=true;
      try {
        const accepted=await module.toggle(!subscribed);
        subscribed=accepted;
        localStorage.setItem('dobivka.alerts',accepted?'yes':'no');
        display();
        if(!accepted && !module.disabled()) notice.textContent=tr('Дозволете известувања во поставките на уредот.','Lejoni njoftimet te cilësimet e pajisjes.');
      } catch { notice.textContent=tr('Промената не успеа. Обидете се повторно.','Ndryshimi dështoi. Provo përsëri.'); }
      finally { alerts.disabled=false; }
    };
  }).catch(()=>{});
}
