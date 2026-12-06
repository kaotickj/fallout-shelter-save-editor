"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const codec = new Function(fs.readFileSync(require.resolve("../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const {inspect, prepare, prepareRestore} = require("../js/family-timers.js")(codec);
const starter = fs.readFileSync(require.resolve("../presets/PlannerStarter.json"), "utf8");

function fixture() {
  const startingPlan = planner.edit(newVault.starterPlan(starter), {action:"add",
    room:{type:"power", row:0, col:10, size:1, level:1}});
  const plan = planner.edit(startingPlan, {action:"add",
    room:{type:"living", row:0, col:13, size:1, level:1}});
  const {save} = newVault.compile(starter, plan, {vaultNumber:"123", slot:3, date:new Date("2026-12-04T16:48:00Z")});
  const room = save.vault.rooms.find(room => room.type === "LivingQuarters");
  const [father, mother, child] = save.dwellers.dwellers;
  Object.assign(father, {name:"Lee", lastName:"Vale"});
  Object.assign(mother, {name:"Nora", lastName:"Vale", pregnant:true});
  Object.assign(child, {name:"Avery", lastName:"Vale"});
  child.relations.ascendants = [1, 2, -1, -1, -1, -1];
  for (const dweller of [father, mother, child]) dweller.assigned = true;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item => item.dwellerId > 3);
  room.children = [{dwellerID:3, taskID:12, notificationID:-1}];
  room.partners = [{m:1, f:2, t:11, s:"RaisingBaby", pendingChildren:0, fatherId:1,
    ascendants:[1, 2, -1, -1, -1, -1], maleName:"Lee", maleLast:"Vale", femaleName:"Nora", femaleLast:"Vale",
    childColor:mother.skinColor, childHairColor:mother.hairColor, childRarity:0, childStat:[1], notificationID:-1, templateID:-1}];
  save.taskMgr.time = 70.25;
  save.timeMgr.time = 70.25;
  save.taskMgr.id = 12;
  save.taskMgr.tasks.push(
    {id:11, startTime:2.25, endTime:190.25, paused:false, rescheduleToOldest:true},
    {id:12, startTime:29.15, endTime:200.5, paused:false, rescheduleToOldest:true});
  codec.setInteger(save.timeMgr, "timeSaveDate", 638987654321012345n);
  return {save, room, mother, child};
}

if (require.main === module) {
  const {save} = fixture();
  const original = codec.stringify(save);
  assert.deepEqual(inspect(save).map(({id, kind, remaining, reason}) => [id, kind, remaining, reason]),
    [[2, "birth", 120, ""], [3, "growth", 130.25, ""]]);
  for (const [kind, id, taskId, seconds] of [["birth", 2, 11, 30], ["growth", 3, 12, 1]]) {
    const change = prepare(save, kind, id, seconds);
    const expected = codec.parse(original);
    expected.taskMgr.tasks.find(task => task.id === taskId).endTime = 70.25 + seconds;
    assert.equal(change.before, original);
    assert.equal(change.after, codec.stringify(expected), "only the owned endTime may change");
    assert.equal(inspect(codec.parse(change.after)).find(row => row.kind === kind).remaining, seconds);
    assert.equal(codec.stringify(save), original);
  }

  for (const [edit, kind, id, reason] of [
    [({save}) => { save.appVersion = "2.6.0"; }, "birth", 2, /2\.7\.0/],
    [({save}) => { save.seasonId = "Seasonal"; }, "birth", 2, /Normal vaults/],
    [({save}) => { save.vault.emergencyData.active = true; }, "birth", 2, /incident/],
    [({save}) => { save.taskMgr.time = -1; }, "birth", 2, /task clock/],
    [({mother}) => { mother.babyReady = true; }, "birth", 2, /already ready/],
    [({room}) => { room.partners = []; }, "birth", 2, /game-created pregnancy/],
    [({room}) => { room.partners[0].s = "MakingBaby"; }, "birth", 2, /game-created pregnancy/],
    [({room}) => { room.partners[0].pendingChildren = 42; }, "birth", 2, /game-created pregnancy/],
    [({save}) => { save.objectiveMgr.taskID = 11; }, "birth", 2, /unique active timer/],
    [({save}) => { save.vault.rooms[0].currentState.taskId = 12; }, "growth", 3, /unique active timer/],
    [({room}) => { room.children.push({...room.children[0]}); }, "growth", 3, /unique active timer/],
    [({save}) => { save.taskMgr.pausedTasks.push({id:12}); }, "growth", 3, /unique active timer/],
    [({save}) => { save.taskMgr.tasks.push({id:"12"}); }, "growth", 3, /unique active timer/],
    [({save}) => { save.taskMgr.tasks.find(task => task.id === 12).endTime = 70.25; }, "growth", 3, /unique active timer/],
    [({save}) => { save.dwellerSpawner.dwellersWaiting.push({dwellerId:2, charType:"Dweller"}); }, "birth", 2, /living resident/],
    [({save}) => { save.vault.wasteland.teams.push({dwellers:[3]}); }, "growth", 3, /living resident/],
    [({child}) => { child.health.healthValue = 0; }, "growth", 3, /living resident/],
    [({child}) => { child.babyReady = true; }, "growth", 3, /conflicting/]
  ]) {
    const data = fixture();
    edit(data);
    const before = codec.stringify(data.save);
    assert.throws(() => prepare(data.save, kind, id, 1), reason);
    assert.equal(codec.stringify(data.save), before);
  }

  for (const seconds of [0, -1, 0.9, 120, 121, "5", Infinity]) {
    assert.throws(() => prepare(save, "birth", 2, seconds), /whole seconds/);
  }
  assert.throws(() => prepare(save, "growth", 300, 1), /Select a saved pregnancy/);

  const imported = codec.parse(original.replace('"endTime":190.25', '"endTime":190.2500000000000000001'));
  const shortened = codec.parse(prepare(imported, "birth", 2, 1).after);
  const current = codec.parse(prepare(shortened, "growth", 3, 7).after);
  current.vault.VaultName = "999";
  const currentText = codec.stringify(current);
  const importedText = codec.stringify(imported);
  assert.deepEqual(inspect(current, imported).map(row => [row.kind, row.restoreAvailable]),
    [["birth", true], ["growth", true]]);
  const restored = prepareRestore(current, imported, "birth", 2);
  assert.equal(restored.before, currentText);
  assert.equal(restored.after, currentText.replace('"id":11,"startTime":2.25,"endTime":71.25',
    '"id":11,"startTime":2.25,"endTime":190.2500000000000000001'));
  assert.equal(codec.stringify(current), currentText);
  assert.equal(codec.stringify(imported), importedText);
  assert.deepEqual(inspect(codec.parse(restored.after), imported).map(row => [row.kind, row.restoreAvailable]),
    [["birth", false], ["growth", true]]);
  assert.throws(() => prepareRestore(imported, imported, "birth", 2), /no matching, changed value/);
  for (const change of [
    candidate => { candidate.taskMgr.time -= 0.25; },
    candidate => { candidate.timeMgr.time -= 0.25; },
    candidate => { codec.setInteger(candidate.timeMgr, "timeGameBegin", 638980000000000123n); },
    candidate => { candidate.taskMgr.tasks.find(task => task.id === 11).startTime += 1; },
    candidate => { candidate.vault.rooms.find(room => room.type === "LivingQuarters").partners[0].pendingChildren = 1; }
  ]) {
    const candidate = codec.parse(currentText);
    change(candidate);
    assert.equal(inspect(candidate, imported)[0].restoreAvailable, false);
    assert.throws(() => prepareRestore(candidate, imported, "birth", 2), /no matching, changed value/);
  }
  console.log("PASS: native family task ownership, exact timer edits and baseline restore, invalid family preservation");
}

module.exports = {codec, fixture};
