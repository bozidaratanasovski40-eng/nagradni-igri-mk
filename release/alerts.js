import OneSignal from '@onesignal/capacitor-plugin';
let ready;
export function init(){
  return ready ??= Promise.resolve(OneSignal.initialize(APP_ID));
}
let off=false;
export function disabled(){return off;}
export async function toggle(enable){
  await init();
  off=!enable;
  if(!enable){
    await OneSignal.User.pushSubscription.optOut();
    return false;
  }
  if(!await OneSignal.Notifications.requestPermission(false)) return false;
  await OneSignal.User.pushSubscription.optIn();
  return true;
}
