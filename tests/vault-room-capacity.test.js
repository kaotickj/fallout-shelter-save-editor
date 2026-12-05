"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const {project, read:readCapacity} = require("../js/vault-room-capacity.js")(codec);

const storage = (level, mergeLevel = 1) => ({type:"Storage", level, mergeLevel});
const living = (level, mergeLevel = 1) => ({type:"LivingQuarters", level, mergeLevel});
const fixture = ({rooms = [], items = [], dwellers = [], queue = [], teams = []} = {}) => ({
  vault: {rooms, inventory:{items}, wasteland:{teams}},
  dwellers: {dwellers},
  dwellerSpawner: {dwellersWaiting:queue}
});

for (const [makeRoom, matrix, base, unit] of [
  [storage, [[10, 20, 30], [15, 35, 75], [25, 55, 125]], 10, "inventory slots"],
  [living, [[8, 18, 28], [10, 22, 34], [12, 26, 40]], 0, "dweller places"]
]) {
  for (const [level, widths] of matrix.entries()) {
    for (const [size, contribution] of widths.entries()) {
      const room = makeRoom(level + 1, size + 1);
      const total = base + contribution;
      const save = fixture({rooms:[room]});
      assert.deepEqual(project(save, room.type, [room], room), {before:total, after:total, used:0, unit});
    }
  }
}

{
  const first = storage(1), second = storage(2);
  const items = Array.from({length:20}, () => ({id:"Wonderglue", type:"Junk"}));
  items[0].extraData = {isRecipe:true}; // Only Weapon and Outfit records may be recipes.
  items.push({id:"Ultracite", type:"Junk"}, {id:"outfit", type:"Outfit", extraData:{isRecipe:true}},
    {id:"weapon", type:"Weapon", extraData:{isRecipe:true}});
  const save = fixture({rooms:[first, second, {type:"UltraciteMining", level:3, mergeLevel:1}], items});
  const before = codec.stringify(save);
  const calculate = readCapacity(save, "Storage");
  assert.deepEqual(calculate([first], first), {before:35, after:35, used:20, unit:"inventory slots"});
  assert.deepEqual(calculate([first, second], storage(2, 2)), {before:35, after:45, used:20, unit:"inventory slots"});
  assert.deepEqual(calculate([second]), {before:35, after:20, used:20, unit:"inventory slots"});
  assert.equal(codec.stringify(save), before, "projections leave the working inventory unchanged");

  items.push({id:"Outfit", type:"Outfit"});
  assert.throws(() => project(save, "Storage", [second]), /20 inventory slots for 21 stored items/);

  items.push(...Array.from({length:25}, () => ({id:"ToyCar", type:"Junk"})));
  assert.equal(project(save, "Storage", [first], first).used, 46, "a pure move preserves pre-existing overflow");
  assert.equal(project(save, "Storage", [first, second], storage(2, 2)).after, 45, "a capacity increase also preserves overflow");
}

{
  const first = living(1), second = living(2);
  const dwellers = Array.from({length:10}, (_, serializeId) => ({serializeId}));
  dwellers[0].IsEvictedWaitingForFollowers = true;
  dwellers[1].health = {healthValue:0}; // Remains part of the population.
  const queue = [{charType:"Dweller", dwellerId:7}, {charType:"Dweller", dwellerId:8}, {charType:"MrHandy"}];
  const save = fixture({rooms:[first, second], dwellers, queue, teams:[{dwellers:[8]}]});
  const calculate = readCapacity(save, "LivingQuarters");
  assert.deepEqual(calculate([second]), {before:18, after:8, used:8, unit:"dweller places"});
  assert.deepEqual(calculate([first, second], living(2, 2)), {before:18, after:22, used:8, unit:"dweller places"});
  queue.shift();
  assert.throws(() => project(save, "LivingQuarters", [second]), /8 dweller places for 9 residents/);
  queue.push({charType:"Dweller", dwellerId:8});
  assert.throws(() => readCapacity(save, "LivingQuarters"), /duplicate dweller reference/);
}

{
  const rooms = Array.from({length:5}, () => living(3, 3));
  const extra = living(1);
  const dwellers = Array.from({length:199}, (_, serializeId) => ({serializeId}));
  const save = fixture({rooms:[...rooms, extra], dwellers});
  assert.deepEqual(project(save, "LivingQuarters", [extra]), {before:200, after:200, used:199, unit:"dweller places"});
  assert.throws(() => project(save, "LivingQuarters", [rooms[0]]), /168 dweller places for 199 residents/);
}

{
  const ambiguous = codec.parse('{"type":"Storage","level":1.0000000000000000001,"mergeLevel":1}');
  assert.throws(() => readCapacity(fixture({rooms:[ambiguous]}), "Storage"), /unsupported level or width/);
  assert.throws(() => readCapacity(fixture({items:[null]}), "Storage"), /unsupported item record/);
}

console.log("PASS: exact facility capacity tables, inventory exemptions, occupancy, cap and overflow guards");
