import type {Campaign,CampaignImage,CampaignVisuals} from "./promo";

export type CampaignVisual = Pick<Campaign,"id"|"type"|"status"|"test"|"live_starts_at"|"ends_at"|"serverNow"|"visuals"> & {pausedAt?:string};
export const campaignImages: {id:CampaignImage;label:string}[]=[
 {id:"capi-celebra",label:"Capi festejando"},
 {id:"capi-black",label:"Capi con anteojos negros"},
 {id:"capi-cyber",label:"Capi con anteojos celestes"},
 {id:"capi-reloj",label:"Capi mirando el reloj"}
];
export const campaignImageUrl=(id:CampaignImage)=>"/assets/campaigns/"+id+".webp";
export function campaignVisuals(c:Pick<Campaign,"type"|"visuals">):CampaignVisuals{
  const valid=(id:unknown):id is CampaignImage=>campaignImages.some(item=>item.id===id);
  const normal=valid(c.visuals?.normal)?c.visuals.normal:c.type==="BLACK"?"capi-black":"capi-cyber";
  const urgent=valid(c.visuals?.urgent)&&c.visuals.urgent!==normal?c.visuals.urgent:normal==="capi-reloj"?"capi-celebra":"capi-reloj";
  const window=c.visuals?.window;
  return {normal,urgent,window:window==="start"||window==="end"||window==="both"?window:"both"};
}

export function campaignClosed(c:CampaignVisual,now:number):boolean {
  const end=Date.parse(c.ends_at);
  return c.status==="ENDED"||!Number.isFinite(end)||now>=end;
}

export function secondsRemaining(c:CampaignVisual, now:number) {
  if(campaignClosed(c,now))return 0;
  const target=c.status==="LIVE"?c.ends_at:c.live_starts_at;
  const end=target?Date.parse(target):NaN;
  return Number.isFinite(end)?Math.max(0,Math.ceil((end-now)/1000)):0;
}

export function campaignUrgency(c:CampaignVisual,now:number):"start"|"end"|null{
  if(c.pausedAt||campaignClosed(c,now))return null;
  const {window}=campaignVisuals(c);
  const stage=c.status==="COUNTDOWN_24H"?"start":c.status==="LIVE"?"end":null;
  if(!stage||(window!=="both"&&window!==stage))return null;
  const target=stage==="start"?c.live_starts_at:c.ends_at;
  const remaining=target?Date.parse(target)-now:NaN;
  return remaining>0&&remaining<=2*60*60*1000?stage:null;
}
export function campaignMascot(c:CampaignVisual, now:number) {
  const visual=campaignVisuals(c);
  return campaignImageUrl(campaignUrgency(c,now)?visual.urgent:visual.normal);
}

export function campaignAlertKey(c:CampaignVisual) {
  if(c.test||c.pausedAt||campaignClosed(c,c.serverNow)||!["RECRUITING","COUNTDOWN_24H","LIVE"].includes(c.status))return null;
  return "rm-campaign-alert:v1:"+c.id+":"+(c.status==="LIVE"?"live":"upcoming");
}

