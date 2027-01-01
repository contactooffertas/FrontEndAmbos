import test from "node:test";
import assert from "node:assert/strict";
import {lodgingFavoritesKey,parseLodgingFavorites,toggleLodgingFavorite} from "../app/lib/lodgingFavorites.ts";
import {generalLodgingSeo,lodgingSeo} from "../app/lib/hospedajeSeo.ts";
const first="abcdef1234567890abcdef12",second="0123456789abcdef01234567";
test("existing favorites survive, are unique, and stay account-scoped",()=>{
 assert.equal(lodgingFavoritesKey("u1"),"rm-lodging-favorites:u1");
 assert.notEqual(lodgingFavoritesKey("u1"),lodgingFavoritesKey("u2"));
 assert.equal(lodgingFavoritesKey(),"rm-lodging-favorites:guest");
 assert.deepEqual(parseLodgingFavorites(JSON.stringify([first,second,first,"bad",null])),[first,second]);
 assert.deepEqual(parseLodgingFavorites("bad"),[]);
 assert.deepEqual(toggleLodgingFavorite([first],second),[second,first]);
 assert.deepEqual(toggleLodgingFavorite([second,first],first),[second]);
});
test("general SEO title has no student restriction; student title retains the year",()=>{
 assert.equal(generalLodgingSeo.title,"Hospedajes en Rosario");
 assert.match(lodgingSeo(new Date("2027-01-01T15:00:00Z")).title,/estudiantes.*2027/);
});
