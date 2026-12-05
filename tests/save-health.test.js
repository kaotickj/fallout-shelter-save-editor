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

console.log("PASS: typed save-health references, separate ID namespaces, exact IDs, incomplete checks and bounded output");
