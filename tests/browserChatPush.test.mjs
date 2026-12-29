import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserChatPushStatus,syncBrowserChatPush} from '../app/lib/browserChatPush.ts';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function browser(permission='granted',existing=true){
  const calls={prompt:0,subscribe:0,requests:[]};
  const subscription={endpoint:'https://push.invalid/device',toJSON:()=>({endpoint:'https://push.invalid/device',keys:{p256dh:'pub',auth:'auth'}})};
  const registration={pushManager:{getSubscription:async()=>existing?subscription:null,subscribe:async()=>{calls.subscribe++;return subscription;}}};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{serviceWorker:{ready:Promise.resolve(registration),register:async()=>registration}}});
  globalThis.Notification={permission,requestPermission:async()=>{calls.prompt++;Notification.permission='granted';return 'granted'}};
  globalThis.window={isSecureContext:true,Notification,PushManager:function(){},atob};
  globalThis.localStorage={getItem:()=> 'session'};
  globalThis.fetch=async(url,init)=>{calls.requests.push({url,init});return {ok:true}};
  return calls;
}
test('already granted browser repairs subscription on login without requesting offer consent',async()=>{
  const calls=browser('granted',false);
  assert.equal(await syncBrowserChatPush('session'),'active');
  assert.equal(calls.prompt,0);
  assert.equal(calls.subscribe,1);
  assert.equal(calls.requests.length,1);
  assert.match(calls.requests[0].url,/\/chat\/browser-push$/);
  assert.equal(calls.requests[0].init.headers.Authorization,'Bearer session');
  assert.ok(!calls.requests.some(r=>r.url.includes('/tracking/interest')));
});
test('default permission is only requested with a user action',async()=>{
  const calls=browser('default');
  assert.equal(await syncBrowserChatPush('session'),'prompt');
  assert.equal(calls.prompt,0);
  assert.equal(await syncBrowserChatPush('session',true),'active');
  assert.equal(calls.prompt,1);
});
test('native app is not registered as a web browser',async()=>{
  const calls=browser();
  window.RosarioMarketPush={};
  assert.equal(browserChatPushStatus(),'native');
  assert.equal(await syncBrowserChatPush('session',true),'native');
  assert.equal(calls.requests.length,0);
});
test('stale session cannot bind browser subscription to a different account',async()=>{
  const calls=browser();
  assert.equal(await syncBrowserChatPush('old-session'),'checking');
  assert.equal(calls.requests.length,0);
});
test('browser push posts chat metadata even if incoming app message arrives while site is closed',async()=>{
  const listeners={},shown=[],posts=[];
  const self={location:{origin:'https://www.rosariomarket.com.ar'},registration:{showNotification:async(title,options)=>shown.push({title,options})},addEventListener:(event,handler)=>{listeners[event]=handler}};
  const clients={matchAll:async()=>[{postMessage:x=>posts.push(x)}]};
  vm.runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,clients,console,URL});
  let pending;
  listeners.push({data:{json:()=>({title:'Mensaje de Ana',body:'Hola',type:'chat_message',messageId:'123',conversationId:'456',url:'/chatpage?conversationId=456',badgeCount:2})},waitUntil:p=>{pending=p;}});
  await pending;
  assert.equal(shown[0].options.data.notificationType,'chat_message');
  assert.equal(posts[0].messageId,'123');
  assert.equal(shown[0].options.body,'Hola');
});
test('closed browser opens exact conversation from notification',async()=>{
  const listeners={},opened=[];
  const self={location:{origin:'https://www.rosariomarket.com.ar'},registration:{},addEventListener:(event,handler)=>{listeners[event]=handler}};
  const clients={matchAll:async()=>[],openWindow:async url=>opened.push(url)};
  vm.runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,clients,console,URL});
  let pending;
  listeners.notificationclick({notification:{data:{notificationType:'chat_message',url:'/chatpage?conversationId=456'},close(){}},waitUntil:p=>{pending=p;}});
  await pending;
  assert.equal(opened[0],'https://www.rosariomarket.com.ar/chatpage?conversationId=456');
});
