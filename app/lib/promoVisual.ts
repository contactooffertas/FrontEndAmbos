import type {Campaign} from "./promo";

export type CampaignVisual = Pick<Campaign,"id"|"type"|"status"|"test"|"live_starts_at"|"ends_at"|"serverNow"> & {pausedAt?:string};

export function secondsRemaining(c:CampaignVisual, now:number) {
  const target=c.status==="LIVE"?c.ends_at:c.live_starts_at;
  const end=target?Date.parse(target):NaN;
  return Number.isFinite(end)?Math.max(0,Math.ceil((end-now)/1000)):0;
}

export function campaignMascot(c:CampaignVisual, now:number) {
  if(c.type==="BLACK")return "/assets/campaigns/black.webp";
  const start=c.live_starts_at?Date.parse(c.live_starts_at):NaN;
  const remaining=start-now;
  return c.status==="COUNTDOWN_24H"&&Number.isFinite(start)&&remaining>0&&remaining<2*60*60*1000
    ?"/assets/campaigns/cyber-clock.webp"
    :"/assets/campaigns/cyber.webp";
}

export function campaignAlertKey(c:CampaignVisual) {
  if(c.test||c.pausedAt||!["RECRUITING","COUNTDOWN_24H","LIVE"].includes(c.status))return null;
  return "rm-campaign-alert:v1:"+c.id+":"+(c.status==="LIVE"?"live":"upcoming");
}
