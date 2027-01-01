import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingRoad,meters,bothRated} from '../app/lib/courierMap.ts';
test('remaining route shrinks along street geometry, never shortcuts across blocks',()=>{
 const route=[[-60.65,-32.95],[-60.65,-32.949],[-60.649,-32.949],[-60.648,-32.949]];
 const start=remainingRoad(route[0],route,route[3]),later=remainingRoad(route[2],route,route[3]);
 assert.equal(start.road,true);assert.equal(later.road,true);
 assert.ok(later.distance<start.distance/2);
 assert.equal(remainingRoad(route[3],route,route[3]).distance,0);
 const off=remainingRoad([-60.66,-32.948],route,route[3]);assert.equal(off.road,false);assert.deepEqual(off.points,[]);
 assert.equal(off.distance,meters([-60.66,-32.948],route[3]));
 const gps=[-60.6501,-32.9495],remaining=remainingRoad(gps,route,route[3]);
 assert.equal(remaining.road,true);assert.equal(remaining.points[0][0],-60.65);assert.notDeepEqual(remaining.points[0],gps);
});
test('Return to trips only after both reviews are saved on confirmed delivery',()=>{
 const review={createdAt:'2027-01-01T05:00:00Z'},senderReview={createdAt:'2027-01-01T05:01:00Z'};
 assert.equal(bothRated({state:'delivered',review}),false);
 assert.equal(bothRated({state:'delivered',senderReview}),false);
 assert.equal(bothRated({state:'delivery_reported',review,senderReview}),false);
 assert.equal(bothRated({state:'delivered',review,senderReview}),true);
});
