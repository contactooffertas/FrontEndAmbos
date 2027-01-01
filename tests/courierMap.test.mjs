import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingRoad,meters} from '../app/lib/courierMap.ts';
test('remaining route shrinks as courier moves and is identified as approximate off-road',()=>{
 const route=[[-60.65,-32.95],[-60.65,-32.949],[-60.65,-32.948],[-60.65,-32.947]];
 const start=remainingRoad(route[0],route,route[3]),later=remainingRoad(route[2],route,route[3]);
 assert.equal(start.road,true);assert.equal(later.road,true);
 assert.ok(later.distance<start.distance/2);
 assert.equal(remainingRoad(route[3],route,route[3]).distance,0);
 const off=remainingRoad([-60.66,-32.948],route,route[3]);assert.equal(off.road,false);
 assert.equal(off.distance,meters([-60.66,-32.948],route[3]));
});
