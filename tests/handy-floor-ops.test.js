"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const ops = new Function("saveJSON", read("js/handy-ops.js") + "\nreturn handyOps;")(codec);
const planner = require("../js/vault-plan.js");
const generator = require("../js/new-vault.js")(planner, codec);

function actor(id, room) {
  return {characterType:2, actorDataId:null, serializeId:id, name:"Synthetic Mr. Handy", canCollect:true,
    willGoToWasteland:false, equipment:{storage:{resources:{Nuka:0}, bonus:{}}, inventory:{items:[]},
      dwellers:[], mrHandyList:[], questClues:[], collectedThemes:{themeList:[]}},
    health:1000, death:false, savedRoom:room, MrHandyVariantID:"MrHandy"};
}

function fixture() {
  const starter = read("presets/PlannerStarter.json");
  let plan = generator.starterPlan(starter);
  for (const room of [{type:"power", row:0, col:10}, {type:"living", row:0, col:13},
    {type:"diner", row:1, col:10}, {type:"water", row:2, col:10}]) {
    plan = planner.edit(plan, {action:"add", room:{...room, size:1, level:1}});
  }
  const {save} = generator.compile(starter, plan, {vaultNumber:"639", slot:3, date:new Date("2026-12-04T16:48:00Z")});
  save.dwellers.actors = [actor(1, 6), actor(2, 9)];
  save.dwellers.mrhId = 3;
  roomOf(save, 6).mrHandyList = [1];
  roomOf(save, 9).mrHandyList = [2];
  save.handyFloorSynthetic = codec.parse('{"id":1,"large":9007199254740993,"fraction":0.12345678901234567}');
  return save;
}

function roomOf(save, id) {
  return save.vault.rooms.find(room => room.deserializeID === id);
}

function addRoom(save, id, templateId, row, col) {
  const template = roomOf(save, templateId);
  const room = {...template, deserializeID:id, row, col, mrHandyList:[]};
  save.vault.rooms.push(room);
  return room;
}

function rejects(mutator, message, destinationId = 8) {
  const save = fixture();
  mutator(save);
  const before = codec.stringify(save);
  assert.throws(() => ops.prepareFloorMove(save, 0, destinationId), message);
  assert.equal(codec.stringify(save), before);
}

{
  const save = fixture(), before = codec.stringify(save);
  const view = ops.inspectFloorMove(save, 0);
  assert.equal(view.report.eligible, true, JSON.stringify(view.report.issues));
  assert.deepEqual(view.destinations, [{row:1, roomId:8, label:"Floor 2 (column 11)"}]);
  const plan = ops.prepareFloorMove(save, 0, 8);
  assert.equal(plan.source.roomId, 6);
  assert.equal(plan.destination.roomId, 8);
  assert.equal(plan.before, before);
  const expected = codec.parse(before);
  expected.dwellers.actors[0].savedRoom = 8;
  roomOf(expected, 6).mrHandyList = [];
  roomOf(expected, 8).mrHandyList = [1];
  assert.equal(plan.after, codec.stringify(expected), "only its saved room and both room memberships change");
  assert.equal(codec.stringify(save), before);
  assert.deepEqual(ops.inspectFloorMove(codec.parse(plan.after), 0).destinations.map(room => room.roomId), [6]);
}

// A robot on a disconnected portion of a floor still uses its only slot.
{
  const save = fixture();
  roomOf(save, 9).mrHandyList = [];
  const isolatedRoom = addRoom(save, 10, 8, 1, 16);
  isolatedRoom.mrHandyList = [2];
  save.dwellers.actors[1].savedRoom = 10;
  const view = ops.inspectFloorMove(save, 0);
  assert.deepEqual(view.destinations.map(room => room.roomId), [9]);
  assert.throws(() => ops.prepareFloorMove(save, 0, 8), /available floor/);
}

// Separate reachable patrol clusters on one floor keep separate labels.
{
  const save = fixture();
  addRoom(save, 10, 6, 0, 16);
  addRoom(save, 11, 3, 0, 19);
  addRoom(save, 12, 4, 1, 19);
  addRoom(save, 13, 6, 1, 20);
  addRoom(save, 14, 6, 1, 13);
  const view = ops.inspectFloorMove(save, 0);
  assert.deepEqual(view.destinations.map(room => [room.roomId, room.label]),
    [[8, "Floor 2 (column 11)"], [13, "Floor 2 (column 21)"]]);
  assert.equal(ops.prepareFloorMove(save, 0, 13).destination.roomId, 13);
}

rejects(() => {}, /available floor/, 6);
rejects(() => {}, /available floor/, 9);
rejects(save => { save.vault.VaultMode = "Survival"; }, /Normal Fallout Shelter/);
rejects(save => { save.seasonId = "SyntheticSeason"; }, /Normal Fallout Shelter/);
rejects(save => { save.vault.emergencyData.active = true; }, /vault incident/);
rejects(save => { delete save.vault.emergencyData; }, /vault incident/);
rejects(save => { roomOf(save, 4).col = 8; }, /reachable production room/);
rejects(save => { roomOf(save, 8).col = 11; }, /reachable production room/);
rejects(save => { roomOf(save, 8).power = false; }, /reachable production room/);
rejects(save => { roomOf(save, 8).currentStateName = "Building"; }, /reachable production room/);
rejects(save => { roomOf(save, 8).col = 9; }, /overlapping rooms/);
rejects(save => { addRoom(save, 10, 8, 25, 10); }, /unsupported geometry/);
rejects(save => { roomOf(save, 8).mergeLevel = 4; }, /unsupported geometry/);
rejects(save => { roomOf(save, 8).type = "UnknownRoom"; }, /unsupported geometry/);
rejects(save => { save.vault.rocks.push({r:1,c:10}); }, /overlaps saved terrain/);
rejects(save => { save.vault.rocks = {}; }, /unsupported terrain/);
rejects(save => { save.dwellers.actors[0].savedRoom = 8; }, /do not agree/);
rejects(save => { save.dwellers.actors[0].equipment.storage.resources.Water = 3; }, /carries a resource/);
rejects(save => { roomOf(save, 7).mrHandyList = [3]; }, /confirmed, reachable room/);

console.log("PASS: exact Mr. Handy floor reassignment, full-floor capacity, connectivity and terrain guards");
