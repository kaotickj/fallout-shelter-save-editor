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

const roomAt = (save, row, col) => save.vault.rooms.find(room => room.row === row && room.col === col);
const roomById = (save, id) => save.vault.rooms.find(room => room.deserializeID === id);

function fixture() {
  const rooms = [
    {type:"power", row:0, col:10, size:2, level:1},
    {type:"living", row:0, col:16, size:2, level:1},
    {type:"storage", row:1, col:10, size:2, level:2},
    {type:"water", row:2, col:3, size:1, level:2},
    {type:"water", row:2, col:6, size:1, level:1}
  ];
  const plan = rooms.reduce((draft, room) => planner.edit(draft, {action:"add", room}), newVault.starterPlan(starter));
  const {save} = newVault.compile(starter, plan, {vaultNumber:"642", slot:3, date:new Date("2026-12-05T16:00:00Z")});
  const dweller = save.dwellers.dwellers[0];
  const power = roomAt(save, 0, 10);
  const living = roomAt(save, 0, 16);
  const storage = roomAt(save, 1, 10);
  const water = roomAt(save, 2, 6);
  const workerId = dweller.serializeId;
  const taskId = 81;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item => item.dwellerId !== workerId);
  power.dwellers.push(workerId);
  power.currentStateName = "Working";
  power.currentState = {taskId, notificationId:"-1"};
  save.taskMgr.tasks.push(codec.parse('{"id":81,"startTime":189.000012345678901,"endTime":191.000012345678902,"rescheduleToOldest":true,"paused":false}'));
  power.storage.resources = codec.parse('{"Energy":1.017123456789012345678}');
  power.numberOfProductionCycle = 8;
  dweller.savedRoom = power.deserializeID;
  dweller.pendingExperienceReward = 15;
  save.happinessManager["room" + power.deserializeID] = [{amount:0.5}];
  save.objectiveMgr.roomUpgradeCheck = {usedWeapons:[power.deserializeID], amount:2};
  save.testPreserve = codec.parse('{"huge":9007199254740995,"fraction":0.333333333333333333337}');
  return {save, power, living, storage, water, taskId};
}

function upgradeExactly(save, room, toLevel) {
  const before = codec.stringify(save);
  const report = edits.inspect(save).roomEdits[room.deserializeID];
  assert.equal(report.canUpgrade, true);
  assert.equal(report.upgradeReason, "");
  const expected = codec.parse(before);
  roomById(expected, room.deserializeID).level = toLevel;
  const result = edits.prepareUpgrade(save, room.deserializeID);
  assert.equal(result.before, before);
  assert.equal(result.after, codec.stringify(expected), "only the selected upgrade level changes, preserving exact numbers");
  assert.equal(codec.stringify(save), before, "preview leaves the source save intact");
  assert.equal(result.source.level, toLevel - 1);
  assert.deepEqual(result.destination, {...result.source, level:toLevel});
  return codec.parse(result.after);
}

for (const mode of ["Normal", "Survival"]) {
  const {save, power, storage, living} = fixture();
  save.vault.VaultMode = mode;
  assert.throws(() => edits.prepare(save, power.deserializeID, 1, 0), /worker assignment/);
  const upgradedPower = upgradeExactly(save, power, 2);
  assert.equal(roomById(upgradedPower, power.deserializeID).currentState.taskId, power.currentState.taskId);
  assert.equal(roomById(upgradedPower, power.deserializeID).mergeLevel, 2);
  const maxedPower = upgradeExactly(upgradedPower, roomById(upgradedPower, power.deserializeID), 3);
  assert.equal(edits.inspect(maxedPower).roomEdits[power.deserializeID].canUpgrade, false);
  assert.throws(() => edits.prepareUpgrade(maxedPower, power.deserializeID), /maximum upgrade level/);
  upgradeExactly(save, storage, 3);
  upgradeExactly(save, living, 2);
}

function refuses(key, pattern, setup = () => {}) {
  const context = fixture();
  setup(context);
  const {save} = context;
  const id = context[key].deserializeID;
  const before = codec.stringify(save);
  const report = edits.inspect(save).roomEdits[id];
  assert.equal(report.canUpgrade, false);
  assert.match(report.upgradeReason, pattern);
  assert.throws(() => edits.prepareUpgrade(save, id), pattern);
  assert.equal(codec.stringify(save), before);
}

refuses("water", /would merge with an adjacent room/);
refuses("power", /unsupported upgrade record/, ({power}) => { power.level = 4; });
refuses("power", /resolve the vault incident/i, ({save}) => { save.vault.emergencyData.active = true; });
refuses("power", /connected, powered/, ({power}) => { power.power = false; });
refuses("storage", /connected, powered/, ({storage}) => { storage.col = 18; });
refuses("storage", /facility must be idle/, ({storage}) => { storage.currentStateName = "Working"; });
refuses("living", /active pairing/, ({living}) => { living.partners.push({s:"MakingBaby"}); });
refuses("power", /clear assigned decorations/i, ({power}) => { power.assignedDecoration = ".321"; });
refuses("power", /rush timer/, ({power}) => { power.rushTask = 17; });
refuses("power", /production timer/, ({power}) => { power.currentState.taskId = 777; });
refuses("power", /production timer/, ({save, taskId}) => { save.taskMgr.pausedTasks.push({id:taskId}); });
refuses("power", /production timer/, ({power, water}) => { water.rushTask = power.currentState.taskId; });
refuses("power", /worker assignment/, ({save, power}) => {
  save.dwellerSpawner.dwellersWaiting.push({charType:"Dweller", dwellerId:power.dwellers[0]});
});
refuses("power", /worker assignment/, ({save, water}) => {
  save.dwellers.dwellers[0].savedRoom = water.deserializeID;
});
refuses("power", /unsupported upgrade record/, ({power}) => { power.type = "MedBay"; });

{
  const {save, storage} = fixture();
  storage.assignedDecoration = "..";
  upgradeExactly(save, storage, 3);
  const entrance = roomAt(save, 0, 3);
  assert.throws(() => edits.prepareUpgrade(save, entrance.deserializeID), /upgrades support/i);
  assert.throws(() => edits.prepareUpgrade(save, 500), /select a room/i);
  save.vault.VaultMode = "Unknown";
  assert.throws(() => edits.prepareUpgrade(save, storage.deserializeID), /Normal and Survival Fallout Shelter 2\.7\.0/);
}

console.log("PASS: existing-vault room upgrades, exact level-only patch, retained production and capacity records, and eligibility guards");
