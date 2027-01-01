import type {Coordinates,Job,StreetRoute} from "./courier";
export function meters(a:Coordinates,b:Coordinates){
 const rad=Math.PI/180,dLat=(b[1]-a[1])*rad,dLng=(b[0]-a[0])*rad;
 const x=Math.sin(dLat/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dLng/2)**2;
 return 6371000*2*Math.asin(Math.sqrt(Math.min(1,x)));
}
export const bothRated=(job:Job|null|undefined)=>job?.state==="delivered"&&!!job.review?.createdAt&&!!job.senderReview?.createdAt;
export const isStreetRoute=(route:StreetRoute|null|undefined):route is StreetRoute=>route?.method==="osm-road"&&Array.isArray(route.coordinates)&&route.coordinates.length>=2;
// The line always follows the provider geometry. The GPS marker remains at its
// actual position; never connect it diagonally across blocks to the destination.
export function remainingRoad(position:Coordinates,route:Coordinates[],target:Coordinates){
 let best=Infinity,index=0,projected:Coordinates=route[0]||target;
 const scale=Math.cos(position[1]*Math.PI/180);
 for(let i=0;i<route.length-1;i++){
  const a=route[i],b=route[i+1],dx=(b[0]-a[0])*scale,dy=b[1]-a[1],den=dx*dx+dy*dy;
  const fraction=den?Math.max(0,Math.min(1,((position[0]-a[0])*scale*dx+(position[1]-a[1])*dy)/den)):0;
  const point:Coordinates=[a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction];
  const distance=meters(position,point);if(distance<best){best=distance;index=i;projected=point;}
 }
 if(best>90||route.length<2)return {points:[] as Coordinates[],distance:meters(position,target),road:false};
 const points=[projected,...route.slice(index+1)];
 return {points,distance:points.slice(1).reduce((sum,p,i)=>sum+meters(points[i],p),0),road:true};
}
