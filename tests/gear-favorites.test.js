"use strict";

const assert = require("node:assert/strict");
const gear = require("../js/gear-favorites.js");

const outfit = [
  {id:"jumpsuit", name:"Vault Suit"},
  {id:"Unique:Gear", name:"Wastelánd Gear", label:"Wastelánd Gear (female model)"},
  {id:"WandererArmor", name:"Leather Armor"}
];
const weapon = [{id:"Unique:Gear", name:"Hunting Rifle"}, {id:"PipePistol", name:"Pipe Pistol"}];
const values = new Map([
  ["fsse-dweller-loadout-v1:preserved", "{\"name\":\"Preserved\"}"],
  [gear.prefix + "outfit:unknown", "1"],
  [gear.prefix + "weapon:PipePistol", "corrupt"]
]);
const storage = {
  get length() { return values.size; },
  key: index => [...values.keys()][index] ?? null,
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key)
};
const store = gear.create(() => storage, {outfit, weapon});
assert.deepEqual(store.list(), {outfit:new Set(), weapon:new Set()});
assert.throws(() => store.toggle("toString", "Unique:Gear"), /Choose a catalog/);
assert.throws(() => store.toggle("outfit", "missing"), /Choose a catalog/);
store.toggle("outfit", "Unique:Gear");
assert.equal(values.get(gear.prefix + "outfit:Unique:Gear"), "1");
assert.deepEqual(gear.create(() => storage, {outfit, weapon}).list(), {
  outfit:new Set(["Unique:Gear"]), weapon:new Set()
});

const starred = store.list().outfit;
const ids = (...args) => gear.choices(outfit, starred, ...args).map(row => row.id);
assert.deepEqual(ids("", false), ["Unique:Gear", "WandererArmor", "jumpsuit"], "favorited items sort ahead of stock gear");
assert.deepEqual(ids("female wasteland", false), ["Unique:Gear"], "search is accent-insensitive and order-independent");
assert.deepEqual(ids("WANDERERarmor", false), ["WandererArmor"], "search also accepts IDs");
assert.deepEqual(ids("jumpsuit", true), [], "search and favorites filters intersect");
assert.deepEqual(ids("jumpsuit", true, "jumpsuit"), ["jumpsuit"], "an active selection remains available when filtered");
assert.deepEqual(ids("", true), ["Unique:Gear"]);
store.toggle("weapon", "Unique:Gear");
store.toggle("outfit", "Unique:Gear");
assert.deepEqual(store.list(), {outfit:new Set(), weapon:new Set(["Unique:Gear"])});
assert.ok(values.has("fsse-dweller-loadout-v1:preserved"));

const denied = gear.create(() => { throw Error("storage blocked"); }, {outfit, weapon});
assert.throws(() => denied.list(), /could not be read/);
assert.throws(() => denied.toggle("weapon", "PipePistol"), /could not be updated/);

console.log("PASS: isolated equipment favorites, search, existing selection, and unavailable storage");
