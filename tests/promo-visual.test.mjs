import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignClosed,campaignMascot,campaignUrgency,campaignVisuals,secondsRemaining} from '../app/lib/promoVisual.ts';
const now=Date.parse('2027-01-01T00:00:00Z'),hour=3600000;
const campaign=(type,status,time,visuals)=>({id:'test',type,status,test:false,visuals,serverNow:now,live_starts_at:new Date(time).toISOString(),ends_at:new Date(time).toISOString()});
for(const type of ['BLACK','CYBER']){
 for(const [status,stage] of [['COUNTDOWN_24H','start'],['LIVE','end']]){
 test(type+' '+stage+' exact two-hour switch',()=>{
  const c=campaign(type,status,now+2*hour);
  assert.equal(campaignUrgency(c,now-1),null);
  assert.equal(campaignUrgency(c,now),stage);
  assert.equal(campaignMascot(c,now),'/assets/campaigns/capi-reloj.webp');
  assert.equal(campaignUrgency(c,now+2*hour),null);
  assert.equal(campaignUrgency({...c,pausedAt:new Date(now).toISOString()},now),null);
  assert.equal(secondsRemaining({...c,pausedAt:new Date(now).toISOString()},now+hour),3600);
 });
 }
}
test('start-only and end-only visual choice',()=>{
 for(const [window,status,expected] of [['start','LIVE',null],['end','COUNTDOWN_24H',null],['start','COUNTDOWN_24H','start'],['end','LIVE','end']]){
 const c=campaign('BLACK',status,now+hour,{normal:'capi-celebra',urgent:'capi-cyber',window});
 assert.equal(campaignUrgency(c,now),expected);
 assert.equal(campaignMascot(c,now),'/assets/campaigns/'+(expected?'capi-cyber':'capi-celebra')+'.webp');
 }
});
test('legacy campaign defaults and no invalid duplicates',()=>{
 assert.equal(campaignVisuals({type:'BLACK'}).normal,'capi-black');
 assert.equal(campaignVisuals({type:'CYBER'}).normal,'capi-cyber');
 const v=campaignVisuals({type:'BLACK',visuals:{normal:'capi-reloj',urgent:'capi-reloj',window:'end'}});
 assert.equal(v.urgent,'capi-celebra');
 assert.equal(campaignUrgency(campaign('CYBER','ENDED',now+hour),now),null);
});

test('the final zero clamps permanently instead of wrapping to another day',()=>{
 const c=campaign('CYBER','LIVE',now+hour);
 assert.equal(secondsRemaining(c,now+hour-1),1);
 assert.equal(secondsRemaining(c,now+hour),0);
 assert.equal(secondsRemaining(c,now+hour+24*hour),0);
 assert.equal(campaignClosed(c,now+hour),true);
 assert.equal(campaignClosed({...c,pausedAt:new Date(now).toISOString()},now+hour),true);
});
test('zero before launch is not the final zero; a real future deadline remains separate',()=>{
 const c={...campaign('BLACK','COUNTDOWN_24H',now+hour),ends_at:new Date(now+2*hour).toISOString()};
 assert.equal(secondsRemaining(c,now+hour),0);
 assert.equal(campaignClosed(c,now+hour),false);
 assert.equal(secondsRemaining({...c,status:'LIVE'},now+hour),3600);
 assert.equal(campaignClosed(c,now+2*hour),true);
});
