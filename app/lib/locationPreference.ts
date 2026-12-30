// Store only the user's location choice, never cached coordinates.
export type LocationPreference = "granted" | "denied" | "off" | null;
export const LOCATION_PREFERENCE_KEY = "rm_nearby_location_v1";
export const LOCATION_PREFERENCE_EVENT = "rm-location-preference";
export function getLocationPreference(): LocationPreference {
  try {
    const value=localStorage.getItem(LOCATION_PREFERENCE_KEY);
    return value==="granted"||value==="denied"||value==="off"?value:null;
  } catch {return null;}
}
export function setLocationPreference(value:Exclude<LocationPreference,null>, notify=false) {
  try {localStorage.setItem(LOCATION_PREFERENCE_KEY,value);}catch{}
  if(notify && typeof window!=="undefined")window.dispatchEvent(new Event(LOCATION_PREFERENCE_EVENT));
}
export function locationAutoDecision(permission:PermissionState|"unknown",preference:LocationPreference,native:boolean,legacyOptIn:boolean):"start"|"denied"|"idle" {
  if(preference==="off")return "idle";
  if(permission==="denied")return "denied";
  if(permission==="granted")return "start";
  if(preference==="denied")return "denied";
  // Android WebView can report 'prompt' even when Android already allows GPS.
  // A successful previous fix or existing native opt-in is required in that case.
  if(preference==="granted" && (native||permission==="unknown"))return "start";
  if(native&&legacyOptIn&&preference===null)return "start";
  return "idle";
}
