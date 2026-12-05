"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const {codec, overseerOps} = new Function(read("js/save-json.js") + "\n" + read("js/overseer-ops.js") +
  "\nreturn {codec: saveJSON, overseerOps};")();
const {inspectMoves, prepareMove} = require("../js/dweller-admission.js")(codec, overseerOps);
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const starter = read("presets/PlannerStarter.json");

function room(save, type) {
  return save.vault.rooms.find(candidate => candidate.type === type);
}

function fixture() {
  let plan = newVault.starterPlan(starter);
  for (const [type, row, col] of [["power", 0, 10], ["living", 0, 13], ["diner", 1, 10], ["water", 2, 10]]) {
    plan = planner.edit(plan, {action:"add", room:{type, row, col, size:1, level:1}});
  }
  const {save} = newVault.compile(starter, plan, {vaultNumber:"123", slot:3, date:new Date("2026-12-04T16:48:00Z")});
  const power = room(save, "Geothermal");
  power.dwellers = [1, 2];
  power.currentStateName = "Working";
  power.currentState = {taskId:12, notificationId:"-1"};
  room(save, "Cafeteria").dwellers = [3];
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId > 3);
  codec.setInteger(save.timeMgr, "timeSaveDate", 638790000000000123n);
  return save;
}

function rejectUnchanged(save, ids, target, reason) {
  const before = codec.stringify(save);
  assert.throws(() => prepareMove(save, ids, target), reason);
  assert.equal(codec.stringify(save), before);
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const power = room(save, "Geothermal"), diner = room(save, "Cafeteria"), water = room(save, "WaterPlant");
  const view = inspectMoves(save);
  assert.deepEqual(view.people.map(person => [person.id, person.roomId]), [
    [1, power.deserializeID], [2, power.deserializeID], [3, diner.deserializeID]
  ]);
  assert.equal(view.rooms.find(candidate => candidate.id === water.deserializeID).remaining, 2);

  // This selection empties the Diner and fills the destination to capacity.
  const result = prepareMove(save, [3, 1], water.deserializeID);
  assert.deepEqual(result.assignments.map(row => [row.id, row.fromRoomId, row.roomId, row.stat, row.score]), [
    [1, power.deserializeID, water.deserializeID, "Perception", view.people[0].stats.Perception],
    [3, diner.deserializeID, water.deserializeID, "Perception", view.people[2].stats.Perception]
  ]);
  assert.equal(result.before, before);
  assert.equal(codec.stringify(save), before);
  const expected = codec.parse(before);
  room(expected, "Geothermal").dwellers = [2];
  room(expected, "Cafeteria").dwellers = [];
  room(expected, "WaterPlant").dwellers = [1, 3];
  assert.equal(result.after, codec.stringify(expected), "only affected room rosters change, even on a working source");
  assert.equal(inspectMoves(codec.parse(result.after)).rooms.find(candidate => candidate.id === water.deserializeID).remaining, 0);
}

{
  const save = fixture();
  const power = room(save, "Geothermal"), water = room(save, "WaterPlant");
  const target = water.deserializeID;
  rejectUnchanged(save, [], target, /Select at least one/);
  rejectUnchanged(save, [1, 1], target, /distinct/);
  rejectUnchanged(save, [1], power.deserializeID, /already works/);
  rejectUnchanged(save, [1, 2, 3], target, /enough open worker slots/);
  rejectUnchanged(save, [4], target, /unavailable/);
  rejectUnchanged(save, [1], room(save, "LivingQuarters").deserializeID, /supported destination/);
  water.power = false;
  rejectUnchanged(save, [1], target, /supported destination/);
  water.power = true;
  power.currentStateName = "RoomRushing";
  rejectUnchanged(save, [1], target, /unavailable/);
  power.currentStateName = "Idle";
  save.vault.emergencyData.active = true;
  rejectUnchanged(save, [1], target, /vault incident/);
  save.vault.emergencyData.active = false;
  save.vault.VaultMode = "Survival";
  rejectUnchanged(save, [1], target, /Normal vaults/);
}

{
  const blocked = (configure) => {
    const save = fixture();
    configure(save, save.dwellers.dwellers[0]);
    const target = room(save, "WaterPlant").deserializeID;
    assert.ok(inspectMoves(save).people.every(person => person.id !== 1));
    rejectUnchanged(save, [1], target, /unavailable/);
  };
  blocked(save => room(save, "Cafeteria").dwellers.push(1));
  blocked(save => room(save, "Cafeteria").deadDwellers.push(1));
  blocked(save => save.vault.wasteland.teams.push({dwellers:[1]}));
  blocked(save => save.dwellerSpawner.dwellersWaiting.push({charType:"Dweller", dwellerId:1, newDweller:true}));
  blocked(save => room(save, "LivingQuarters").children.push({dwellerID:1}));
  blocked(save => room(save, "LivingQuarters").partners.push({m:1, f:2}));
  blocked(save => {
    const training = room(save, "Cafeteria");
    training.class = "Training";
    training.type = "Gym";
    training.slots = [{dwellerID:1}, {dwellerID:-2}];
  });
  blocked((_, dweller) => { dweller.savedRoom = 6; });
  blocked((_, dweller) => { dweller.pregnant = true; });
  blocked((_, dweller) => { dweller.equippedPet = {id:"test-pet"}; });
  blocked((_, dweller) => { dweller.health.healthValue = 0; });
  blocked((_, dweller) => { dweller.dwellerRoom = 6; });
  blocked(save => {
    const id = room(save, "Geothermal").deserializeID;
    save.happinessManager = {rooms:[id], ["room" + id]:[{type:3, rh:0, in:true, dc:1}]};
  });
}

{
  const save = fixture();
  save.happinessManager = {dwellers:[1], dweller1:[{type:2,rh:0,in:true}]};
  const destination = room(save, "WaterPlant");
  assert.equal(inspectMoves(save).people.find(person => person.id === 1).hasRoomHappiness, true);
  rejectUnchanged(save, [1], destination.deserializeID, /saved happiness effect/);
  destination.type = "Energy2";
  const changed = codec.parse(prepareMove(save, [1], destination.deserializeID).after);
  assert.deepEqual(room(changed, "Energy2").dwellers, [1]);
  assert.deepEqual(changed.happinessManager, save.happinessManager);
}

console.log("PASS: resident room moves, exact roster edits, destination capacity and dependency guards");
