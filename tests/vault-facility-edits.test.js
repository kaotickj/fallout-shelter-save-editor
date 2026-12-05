"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const {codec, geometry} = new Function(
  read("js/save-json.js") + "\n" + read("js/handy-ops.js") + "\nreturn {codec:saveJSON,geometry:handyOps};")();
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const edits = require("../js/vault-room-move.js")(planner, codec, geometry, newVault);
const starter = read("presets/PlannerStarter.json");

function fixture() {
  const rooms = [
    {type:"power", row:0, col:10, size:2, level:1},
    {type:"storage", row:1, col:10, size:1, level:1},
    {type:"storage", row:1, col:13, size:1, level:2},
    {type:"living", row:2, col:10, size:1, level:1},
    {type:"living", row:2, col:13, size:1, level:2}
  ];
  const plan = rooms.reduce((draft, room) => planner.edit(draft, {action:"add", room}), newVault.starterPlan(starter));
  const {save} = newVault.compile(starter, plan, {
    vaultNumber:"642", slot:3, date:new Date("2026-12-05T17:03:00Z")
  });
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  const dweller = save.dwellers.dwellers[0];
  dweller.savedRoom = power.deserializeID;
  power.dwellers.push(dweller.serializeId);
  save.dwellerSpawner.dwellersWaiting.shift();
  save.vault.inventory.items.push({id:"jumpsuit", type:"Outfit", hasBeenAssigned:false});
  save.unrelatedNumbers = codec.parse('{"ticks":9007199254740993,"fraction":0.123456789012345678905}');
  return save;
}

const roomAt = (save, type, col) => save.vault.rooms.find(room => room.type === type && room.col === col);
const byId = (save, id) => save.vault.rooms.find(room => room.deserializeID === id);
const remove = (save, room) => save.vault.rooms.splice(save.vault.rooms.indexOf(room), 1);

function checkPrepared(save, prepare, expectedChange, capacity) {
  const original = codec.stringify(save);
  const result = prepare(save);
  assert.equal(result.before, original);
  assert.equal(codec.stringify(save), original, "preparation preserves the working save");
  const expected = codec.parse(original);
  expectedChange(expected);
  assert.equal(result.after, codec.stringify(expected));
  assert.deepEqual(result.capacity, capacity);
  return result;
}

for (const {type, before, merged, remaining, unit} of [
  {type:"Storage", before:35, merged:45, remaining:20, unit:"inventory slots"},
  {type:"LivingQuarters", before:18, merged:22, remaining:8, unit:"dweller places"}
]) {
  const save = fixture();
  const left = roomAt(save, type, 10).deserializeID;
  const right = roomAt(save, type, 13).deserializeID;
  const inspect = edits.inspect(save);
  assert.equal(inspect.rooms.find(room => room.id === right).movable, true);
  assert.deepEqual(inspect.roomEdits[right].mergeTargets, [left]);
  assert.equal(inspect.roomEdits[right].canRemove, true);

  checkPrepared(save, current => edits.prepare(current, right, 0, 16), expected => {
    Object.assign(byId(expected, right), {row:0, col:16});
  }, {before, after:before, used:1, unit});
  const merge = checkPrepared(save, current => edits.prepareMerge(current, right, left), expected => {
    Object.assign(byId(expected, right), {col:10, mergeLevel:2});
    remove(expected, byId(expected, left));
  }, {before, after:merged, used:1, unit});
  assert.deepEqual([merge.destination.id, merge.destination.level, merge.destination.size], [right, 2, 2]);
  checkPrepared(save, current => edits.prepareRemove(current, right), expected => {
    remove(expected, byId(expected, right));
  }, {before, after:remaining, used:1, unit});
}

function refused(save, operation, reason) {
  const before = codec.stringify(save);
  assert.throws(operation, reason);
  assert.equal(codec.stringify(save), before, "the rejected edit preserves the working save");
}

{
  const save = fixture();
  const storage = roomAt(save, "Storage", 13).deserializeID;
  const item = save.vault.inventory.items[0];
  save.vault.inventory.items = Array.from({length:21}, () => ({...item}));
  const eligibility = edits.inspect(save).roomEdits[storage];
  assert.equal(eligibility.canRemove, false);
  assert.match(eligibility.removeReason, /20 inventory slots for 21 stored items/);
  assert.equal(eligibility.canMerge, true, "a capacity-safe merge is independent of removal eligibility");
  refused(save, () => edits.prepareRemove(save, storage), /20 inventory slots for 21 stored items/);

  save.vault.inventory.items.push(...Array.from({length:20}, () => ({...item})));
  const moved = edits.prepare(save, storage, 0, 16);
  assert.deepEqual(moved.capacity, {before:35, after:35, used:41, unit:"inventory slots"});
}

{
  const save = fixture();
  const dwelling = roomAt(save, "LivingQuarters", 13).deserializeID;
  const sample = save.dwellers.dwellers[1];
  for (let id = 8; id <= 15; id++) save.dwellers.dwellers.push({...sample, serializeId:id});
  const eligibility = edits.inspect(save).roomEdits[dwelling];
  assert.equal(eligibility.canRemove, false);
  assert.match(eligibility.removeReason, /8 dweller places for 9 residents/);
  assert.equal(eligibility.canMerge, true);
  refused(save, () => edits.prepareRemove(save, dwelling), /8 dweller places for 9 residents/);
}

{
  const save = fixture();
  const dwelling = roomAt(save, "LivingQuarters", 13);
  const {deserializeID:id} = dwelling;
  dwelling.partners.push({m:1, f:2, s:"Idle"});
  refused(save, () => edits.prepareRemove(save, id), /child or partnership/);
  refused(save, () => edits.prepareMerge(save, id, roomAt(save, "LivingQuarters", 10).deserializeID), /child or partnership/);
  dwelling.partners.length = 0;
  dwelling.children.push({dwellerID:2, taskID:5, notificationID:-1});
  save.dwellerSpawner.dwellersWaiting.shift();
  dwelling.assignedDecoration = "123";
  checkPrepared(save, current => edits.prepare(current, id, 0, 16), expected => {
    Object.assign(byId(expected, id), {row:0, col:16});
  }, {before:18, after:18, used:2, unit:"dweller places"});
  dwelling.partners.push({m:1, f:3, s:"MakingBaby"});
  refused(save, () => edits.prepare(save, id, 0, 16), /finish active pairing/i);
}

{
  const save = fixture();
  const storage = roomAt(save, "Storage", 13);
  const {deserializeID:id} = storage;
  const dweller = save.dwellers.dwellers[0];
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  power.dwellers.length = 0;
  storage.dwellers.push(dweller.serializeId);
  dweller.savedRoom = id;
  refused(save, () => edits.prepareRemove(save, id), /vacate the room/i);
  checkPrepared(save, current => edits.prepare(current, id, 0, 16), expected => {
    Object.assign(byId(expected, id), {row:0, col:16});
  }, {before:35, after:35, used:1, unit:"inventory slots"});
  dweller.savedRoom = power.deserializeID;
  refused(save, () => edits.prepare(save, id, 0, 16), /worker assignment/);
}

{
  const save = fixture();
  const {deserializeID:id} = roomAt(save, "Storage", 10);
  refused(save, () => edits.prepareRemove(save, id), /disconnect another room/);
  refused(save, () => edits.prepare(save, id, 0, 16), /disconnect another room/);
  const partner = roomAt(save, "Storage", 13);
  partner.unknownLocation = {col:13};
  refused(save, () => edits.prepare(save, partner.deserializeID, 0, 16), /unsupported saved state/);
  delete partner.unknownLocation;
  partner.assignedDecoration = "124";
  refused(save, () => edits.prepareRemove(save, partner.deserializeID), /clear assigned decorations/i);
}

console.log("PASS: exact Storage and Living Quarters moves, merges and removals, capacity and facility state guards");
