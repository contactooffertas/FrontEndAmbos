// The server's per-account cutoff wins over a stale response or socket event.
export type ClearCutoffs = Map<string,number>;
export function rememberClearCutoff(cutoffs:ClearCutoffs,id:string,value?:string|null):number {
  const parsed=value?Date.parse(value):NaN;
  const before=cutoffs.get(id) || 0;
  const cutoff=Number.isFinite(parsed)?Math.max(before,parsed):before;
  if(cutoff)cutoffs.set(id,cutoff);
  return cutoff;
}
export function afterClear(cutoffs:ClearCutoffs,id:string,createdAt:string):boolean {
  const cutoff=cutoffs.get(id)||0;
  return !cutoff || Date.parse(createdAt)>cutoff;
}
type ClearMessage={createdAt:string};
export function visibleChatMessages<T extends ClearMessage>(cutoffs:ClearCutoffs,id:string,items:T[],serverCutoff?:string|null):T[] {
  rememberClearCutoff(cutoffs,id,serverCutoff);
  return items.filter(item=>afterClear(cutoffs,id,item.createdAt));
}
type ClearConversation={_id:string;clearedAt?:string|null;lastMessage?:ClearMessage|null;unreadCount:number};
export function withoutClearedPreview<T extends ClearConversation>(cutoffs:ClearCutoffs,item:T):T {
  const cutoff=rememberClearCutoff(cutoffs,item._id,item.clearedAt);
  if(!cutoff)return item;
  if(!item.lastMessage || !afterClear(cutoffs,item._id,item.lastMessage.createdAt)){
    return {...item,clearedAt:new Date(cutoff).toISOString(),lastMessage:null,unreadCount:0};
  }
  return {...item,clearedAt:new Date(cutoff).toISOString()};
}
