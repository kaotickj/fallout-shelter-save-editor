"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const codec = new Function(fs.readFileSync(require.resolve("../js/save-json.js"),"utf8") + "\nreturn saveJSON;")();
const health = require("../js/save-health.js")(codec);
const starter = fs.readFileSync(require.resolve("../presets/PlannerStarter.json"),"utf8");

// Related records deliberately share numeric IDs in separate registries.
const save = codec.parse(starter);
const [entrance] = save.vault.rooms;
save.dwellers.actors.push({serializeId:1, savedRoom:"1"});
entrance.mrHandyList.push(1);
save.dwellerSpawner.dwellersWaiting.push({charType:"2", serializeId:"1"});
save.vault.wasteland.teams.push({dwellers:[2], actors:[]});
save.vault.rooms.push(codec.parse(`{"deserializeID":9007199254740993,"type":"Gym","class":"Training",
  "slots":[{"dwellerID":-2,"taskID":-2}],"dwellerWithPendingCompleteTraining":[3]}`));
const training = save.vault.rooms.at(-1);
codec.setInteger(save.dwellers.dwellers[2], "savedRoom", 9007199254740993n);
save.vault.rooms.push({deserializeID:23,type:"LivingQuarters",children:[{dwellerID:7,taskID:501}]});
save.taskMgr.pausedTasks.push({id:501});
const original = codec.stringify(save);
assert.deepEqual(health.inspect(save), {total:0,issues:[],unavailable:[]},
  "recognize returning expedition members, distinct ID namespaces, exact saved room IDs, empty slots and paused tasks");
assert.equal(codec.stringify(save), original);

// Every reported reference includes a precise, stable JSON pointer.
save.dwellers.actors.push({serializeId:"1"});
save.dwellers.dwellers.push({serializeId:1});
save.vault.rooms.push({deserializeID:23});
save.taskMgr.tasks.push({id:"501"});
entrance.dwellers.push(1, 83);
entrance.deadDwellers.push(1);
codec.setInteger(save.dwellers.dwellers[2], "savedRoom", 9007199254740992n);
training.slots.push({dwellerID:14,taskID:202});
save.vault.wasteland.teams.push({dwellers:[2], actors:[82]});
save.dwellerSpawner.dwellersWaiting.push({charType:"Dweller", dwellerId:40000});
const report = health.inspect(save);
const byPath = new Map(report.issues.map(issue => [issue.path, issue]));
assert.equal(report.total, 12);
for (const [path, code] of [
  ["/dwellers/actors/1/serializeId","duplicate-id"],
  ["/dwellers/dwellers/7/serializeId","duplicate-id"],
  ["/taskMgr/pausedTasks/0/id","duplicate-id"],
  ["/vault/rooms/7/deserializeID","duplicate-id"],
  ["/vault/rooms/0/deadDwellers/0","multiple-owners"],
  ["/vault/rooms/0/dwellers/1","missing-reference"],
  ["/vault/rooms/5/slots/1/dwellerID","missing-reference"],
  ["/vault/rooms/5/slots/1/taskID","missing-reference"],
  ["/vault/wasteland/teams/1/dwellers/0","multiple-owners"],
  ["/vault/wasteland/teams/1/actors/0","missing-reference"],
  ["/dwellerSpawner/dwellersWaiting/8/dwellerId","invalid-reference"]
]) assert.equal(byPath.get(path)?.code, code, path);
assert.equal(byPath.get("/dwellers/dwellers/2/savedRoom").message, "Missing room 9007199254740992.");

// A partial registry cannot establish that a reference is absent. Keep
// scanning the other declared structures.
const partial = codec.parse(starter);
delete partial.taskMgr.pausedTasks;
partial.vault.rooms[0].rushTask = 600;
partial.vault.rooms[0].dwellers.push(666);
partial.dwellerSpawner.dwellersWaiting.push({charType:"FutureActor"});
const incomplete = health.inspect(partial);
assert.deepEqual(incomplete.unavailable, ["Paused tasks","Unknown entrance record types"]);
assert.equal(incomplete.total, 1);
assert.equal(incomplete.issues[0].message, "Missing dweller 666.");

const crowded = codec.parse(starter);
crowded.vault.rooms[0].dwellers = Array(200).fill(100);
const crowdedReport = health.inspect(crowded);
assert.equal(crowdedReport.total, 200);
assert.equal(crowdedReport.issues.length, 80);
crowded.vault.rooms[0].dwellers = Array(50001).fill(100);
assert.deepEqual(health.inspect(crowded).unavailable, ["Room rosters"]);

const fixable = codec.parse(starter);
const first = fixable.vault.rooms[0];
first.dwellers = [1, 953, 1, 954];
first.deadDwellers = [2, 2];
first.mrHandyList = [1, 865];
fixable.dwellers.actors.push({serializeId:1, savedRoom:865});
fixable.vault.rooms[1].dwellers = [1]; // Multiple rooms need human review.
fixable.vault.rooms[1].rushTask = 767; // Tasks are outside the repair allowlist.
fixable.dwellerSpawner.dwellersWaiting.push({charType:"Dweller", dwellerId:953});
codec.setInteger(fixable.dwellers.dwellers[0], "savedRoom", 9007199254740993n);
codec.setInteger(fixable.timeMgr, "timeSaveDate", 638790000000000123n);
const fixableBefore = codec.stringify(fixable);
assert.deepEqual(health.inspectRepairs(fixable).repairs.map(({type, count}) => [type, count]), [
  ["missing-members", 3], ["repeated-members", 2], ["remembered-rooms", 2]
]);
const missing = health.prepareRepair(fixable, "missing-members");
const cleaned = codec.parse(missing.after);
assert.deepEqual(missing.rows.map(row => row.id), ["953", "954", "865"]);
assert.deepEqual(cleaned.vault.rooms[0].dwellers, [1, 1]);
assert.deepEqual(cleaned.vault.rooms[0].mrHandyList, [1]);
const repeated = health.prepareRepair(cleaned, "repeated-members");
const remembered = health.prepareRepair(codec.parse(repeated.after), "remembered-rooms");
assert.deepEqual(remembered.rows.map(row => row.id), ["9007199254740993", "865"]);
const expected = codec.parse(fixableBefore);
expected.vault.rooms[0].dwellers = [1];
expected.vault.rooms[0].deadDwellers = [2];
expected.vault.rooms[0].mrHandyList = [1];
expected.dwellers.actors[0].savedRoom = -1;
expected.dwellers.dwellers[0].savedRoom = -1;
assert.equal(remembered.after, codec.stringify(expected), "only the links offered for repair change");
assert.equal(codec.stringify(fixable), fixableBefore);
assert.equal(health.inspectRepairs(expected).repairs.length, 0);
assert.equal(health.inspect(expected).total, 3, "cross-room, expedition and task checks remain advisory");

const incompleteRepair = codec.parse(fixableBefore);
delete incompleteRepair.dwellers.dwellers;
assert.deepEqual(health.inspectRepairs(incompleteRepair).repairs.map(({type, count}) => [type, count]), [
  ["missing-members", 1], ["remembered-rooms", 1]
]);
incompleteRepair.vault.rooms[1].deserializeID = incompleteRepair.vault.rooms[0].deserializeID;
assert.deepEqual(health.inspectRepairs(incompleteRepair).repairs, []);
const noncanonical = codec.parse(fixableBefore.replace("[1,953,1,954]", "[1.0,953,1,954]"));
assert.deepEqual(health.prepareRepair(noncanonical, "missing-members").rows.map(row => row.id), ["865"]);
fixable.vault.emergencyData.active = true;
assert.match(health.inspectRepairs(fixable).restriction, /incident/);
assert.throws(() => health.prepareRepair(fixable, "missing-members"), /incident/);
fixable.vault.emergencyData.active = false;
fixable.seasonId = "Season";
assert.throws(() => health.prepareRepair(fixable, "missing-members"), /Normal/);

console.log("PASS: typed save health, exact repair previews, ambiguous and incomplete registries, runtime guards");
