self.addEventListener('push',event=>{
 const count=event.data?.json()?.count;
 if(Number.isInteger(count)&&count>0)event.waitUntil(self.registration.showNotification('Добивка · Admin',{
   body:'Нови објави за одобрување · '+count,tag:'pending-review',icon:'/icon-192.png'
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/admin.html'));
});
