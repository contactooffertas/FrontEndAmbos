// Keep the existing storage keys so already saved accommodation is preserved.
export const lodgingFavoritesKey=(userId?:string)=>"rm-lodging-favorites:"+(userId||"guest");
export const LODGING_FAVORITES_EVENT="rm-lodging-favorites-changed";
export function parseLodgingFavorites(raw:string|null):string[]{
 try{const values:unknown=JSON.parse(raw||"[]");return Array.isArray(values)?Array.from(new Set(values.filter((id):id is string=>typeof id==="string"&&/^[a-f0-9]{24}$/i.test(id)))).slice(0,80):[];}catch{return [];}
}
export function toggleLodgingFavorite(ids:string[],id:string){return ids.includes(id)?ids.filter(value=>value!==id):[id,...ids].slice(0,80);}
