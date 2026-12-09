"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const {codec, geometry} = new Function(
  read("js/save-json.js") + "\n" + read("js/handy-ops.js") +
  "\nreturn {codec:saveJSON,geometry:handyOps};")();
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const move = require("../js/vault-room-move.js")(planner, codec, geometry);

function fixture({bridge = false} = {}) {
  const starter = read("presets/PlannerStarter.json");
  const rooms = [
    {type:"power", row:0, col:10, size:2, level:2},
    {type:"diner", row:1, col:6, size:1, level:1},
    {type:"storage", row:1, col:10, size:1, level:1},
    {type:"water", row:2, col:6, size:1, level:1},
    {type:"living", row:2, col:10, size:1, level:1}
  ];
  if (bridge) rooms.push({type:"storage", row:0, col:16, size:1, level:1});
  const plan = rooms.reduce((draft, room) => planner.edit(draft, {action:"add", room}), newVault.starterPlan(starter));
  const {save} = newVault.compile(starter, plan, {
    vaultNumber:"642", slot:3, date:new Date("2026-12-05T15:45:00Z")
  });
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  power.dwellers.push(1);
  power.currentStateName = "Working";
  power.currentState = {taskId:11, notificationId:"-1"};
  power.storage.resources.Energy = 2.75;
  power.unknownPrecision = codec.parse('{"ticks":9007199254740993,"fraction":0.123456789012345678901}');
  save.taskMgr.tasks.push({id:11, paused:false, startTime:20, endTime:110, rescheduleToOldest:true});
  save.taskMgr.id = 11;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== 1);
  save.unknownPayload = codec.parse('{"other":9007199254740995}');
  return {save, power};
}

{
  const {save, power} = fixture();
  const before = codec.stringify(save);
  const {rooms, terrain} = move.inspect(save);
  const source = rooms.find(room => room.id === power.deserializeID);
  assert.deepEqual(source, {id:6, row:0, col:10, width:6, type:"Geothermal",
    label:"Power generator", movable:true, reason:"", level:2, size:2});
  assert.equal(rooms.find(room => room.type === "Storage").movable, true);
  assert.equal(rooms.some(room => room.type === "FakeWasteland"), false);
  assert.ok(terrain.some(tile => tile.kind === "rock"));
  assert.ok(terrain.some(tile => tile.kind === "reserved" && tile.row === 0 && tile.col === 0));

  const prepared = move.prepare(save, source.id, 1, 13);
  assert.equal(prepared.before, before);
  assert.deepEqual(prepared.source, source);
  assert.deepEqual(prepared.destination, {...source, row:1, col:13});
  assert.equal(codec.stringify(save), before);
  const expected = codec.parse(before);
  const sameRoom = expected.vault.rooms.find(room => room.deserializeID === source.id);
  sameRoom.row = 1;
  sameRoom.col = 13;
  assert.equal(prepared.after, codec.stringify(expected), "the entire exact save changes only two coordinates");
  assert.ok(move.inspect(codec.parse(prepared.after)).rooms.find(room => room.id === source.id).movable);
}

function refuses(pattern, {setup, target = [1, 13], choose, bridge} = {}) {
  const {save, power} = fixture({bridge});
  if (setup) setup(save, power);
  const before = codec.stringify(save);
  assert.throws(() => move.prepare(save, choose ?? power.deserializeID, ...target), pattern);
  assert.equal(codec.stringify(save), before);
}

refuses(/different location/, {target:[0,10]});
refuses(/beyond the vault grid/, {target:[1,21]});
refuses(/beyond the vault grid/, {target:[NaN,13]});
refuses(/overlaps another room/, {target:[1,8]});
refuses(/reserved terrain/, {target:[0,0]});
refuses(/rocks or reserved terrain/, {setup:save => save.vault.rocks.push({r:1,c:13})});
refuses(/Connect the destination/, {target:[2,18]});
refuses(/disconnect another room/, {bridge:true});
refuses(/room it can merge with/, {setup:(save,power) => save.vault.rooms.push({
  ...power, row:1, col:19, deserializeID:21, mergeLevel:1, dwellers:[], currentStateName:"Idle", currentState:{}
})});
refuses(/ordinary production rooms/, {choose:1});
refuses(/Normal and Survival Fallout Shelter 2\.7\.0/, {setup:save => { save.seasonId = "season"; }});
refuses(/Resolve the vault incident/, {setup:save => { save.vault.emergencyData.active = true; }});
refuses(/powered/, {setup:(_,power) => { power.power = false; }});
refuses(/rush timer/, {setup:(_,power) => { power.rushTask = 9; }});
refuses(/worker assignment/, {setup:save => save.dwellerSpawner.dwellersWaiting.push({charType:"Dweller",dwellerId:1})});
refuses(/worker assignment/, {setup:save => { save.dwellers.dwellers[0].pregnant = true; }});
refuses(/worker assignment/, {setup:save => { save.vault.rooms[1].dwellers.push(1); }});
refuses(/production timer/, {setup:(_,power) => { power.currentState.taskId = 42; }});
refuses(/production timer/, {setup:save => save.taskMgr.pausedTasks.push({
  id:11, paused:true, startTime:20, endTime:110
})});
refuses(/patrol layout/, {setup:(_,power) => power.mrHandyList.push(55)});
refuses(/destination floor with no assigned robot/, {
  setup:save => save.vault.rooms.find(room => room.type === "Cafeteria").mrHandyList.push(55)
});

console.log("PASS: loaded-vault room moves, exact fields, layout, personnel and timer guards");
