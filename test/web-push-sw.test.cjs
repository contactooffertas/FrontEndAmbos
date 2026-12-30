const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/sw.js'),'utf8');
function harness(){
 const events={},notices=[],requests=[],windows=[],opened=[];
 const registration={
  pushManager:{getSubscription:async()=>({endpoint:'current-endpoint'})},
  showNotification:async(title,options)=>{const i=notices.findIndex(n=>n.tag===options.tag);const n={title,...options,close(){notices.splice(notices.indexOf(n),1)}};if(i>=0)notices[i]=n;else notices.push(n)},
  getNotifications:async q=>notices.filter(n=>!q?.tag||q.tag===n.tag)
 };
 const clientApi={matchAll:async()=>windows,openWindow:async url=>opened.push(url),claim:async()=>{}};
 const self={addEventListener:(name,fn)=>events[name]=fn,registration,location:{origin:'https://www.rosariomarket.com.ar'},navigator:{setAppBadge:async()=>{}}};
 vm.runInNewContext(source,{self,clients:clientApi,URL,Date,console,fetch:async (...args)=>{requests.push(args);return {ok:true}}});
 async function event(name,details){let job;events[name]({...details,waitUntil:p=>{job=p}});await job;}
 const push=payload=>event('push',{data:{json:()=>payload}});
 return {push,event,notices,requests,windows,opened}
}
test('message appears when no windows exist, receipt follows display and duplicate tag is silent',async()=>{
 const h=harness();
 const packet={title:'Ana',body:'Hola',type:'chat_message',tag:'msg1',messageId:'msg1',url:'/chatpage?conversationId=abc',webDelivery:{endpoint:'current-endpoint'}};
 await h.push(packet);await h.push(packet);
 assert.equal(h.notices.length,1);assert.equal(h.notices[0].renotify,false);assert.equal(h.requests.length,2);
 assert.match(h.requests[0][0],/web-delivery$/);
 await h.event('notificationclick',{notification:h.notices[0]});
 assert.equal(h.opened[0],'https://www.rosariomarket.com.ar/chatpage?conversationId=abc');
});
test('reaction opens exact chat and never confirms message delivery',async()=>{
 const h=harness();
 await h.push({title:'Reacción',body:'Ana reaccionó 👍',type:'reaction',tag:'react',subscriptionEndpoint:'current-endpoint',url:'/chatpage?conversationId=abc'});
 assert.equal(h.notices.length,1);assert.equal(h.requests.length,0);
 await h.event('notificationclick',{notification:h.notices[0]});
 assert.equal(h.opened[0],'https://www.rosariomarket.com.ar/chatpage?conversationId=abc');
});
test('expired endpoint cannot reveal a private message; malformed payload does not crash',async()=>{
 const h=harness();await h.push({type:'reaction',subscriptionEndpoint:'old-endpoint',title:'Private'});
 assert.equal(h.notices.length,0);await h.push(null);assert.equal(h.notices.length,1);
});
test('chat notification cannot navigate off-site',async()=>{
 const h=harness();await h.push({type:'reaction',subscriptionEndpoint:'current-endpoint',url:'https://untrusted.invalid/'});
 await h.event('notificationclick',{notification:h.notices[0]});
 assert.equal(h.opened[0],'https://www.rosariomarket.com.ar/');
});
test('small notification badge is a transparent brand asset; identical chat focuses without reload',async()=>{
 const h=harness();let focused=0,navigated=0;
 h.windows.push({url:'https://www.rosariomarket.com.ar/chatpage?conversationId=abc&producto=123',focus:async()=>{focused++},navigate:async()=>{navigated++}});
 await h.push({title:'Mensaje',body:'Hola',type:'chat_message',tag:'test-msg',messageId:'test-msg',url:'/chatpage?conversationId=abc'});
 assert.equal(h.notices[0].badge,'/assets/notification-badge.png');
 assert.equal(h.notices[0].icon,'/assets/offerton-192.png');
 await h.event('notificationclick',{notification:h.notices[0]});
 assert.equal(focused,1);assert.equal(navigated,0);
});
