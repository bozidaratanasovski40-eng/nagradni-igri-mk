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
      alerts.textContent=subscribed?'Исклучи известувања':'Вклучи известувања';
      notice.textContent=subscribed?'Избравте известувања за нови проверени игри. Проверете ги и дозволите на уредот.':'Со вклучување, OneSignal ќе го регистрира уредот за известувања за нови проверени игри.';
    }
    display();
    alerts.onclick=async()=>{
      alerts.disabled=true;
      try {
        const accepted=await module.toggle(!subscribed);
        subscribed=accepted;
        localStorage.setItem('dobivka.alerts',accepted?'yes':'no');
        display();
        if(!accepted && !module.disabled()) notice.textContent='Дозволете известувања во поставките на уредот.';
      } catch { notice.textContent='Промената не успеа. Обидете се повторно.'; }
      finally { alerts.disabled=false; }
    };
  }).catch(()=>{});
}
