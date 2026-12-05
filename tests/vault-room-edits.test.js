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
const edits = require("../js/vault-room-move.js")(planner, codec, geometry, newVault);
const starter = read("presets/PlannerStarter.json");
const build = {type:"storage", row:1, col:10, size:2, level:2};

function fixture(extra = []) {
  const rooms = [
    {type:"power", row:0, col:10, size:1, level:1},
    {type:"living", row:0, col:13, size:1, level:1},
    {type:"diner", row:1, col:6, size:1, level:1},
    {type:"water", row:2, col:3, size:1, level:2},
    {type:"water", row:2, col:6, size:1, level:1},
    ...extra
  ];
  const plan = rooms.reduce((draft, room) => planner.edit(draft, {action:"add", room}), newVault.starterPlan(starter));
  const {save} = newVault.compile(starter, plan, {
    vaultNumber:"642", slot:3, date:new Date("2026-12-05T15:45:00Z")
  });
  save.unrelated = codec.parse('{"highPrecision":9007199254740993,"fraction":0.123456789012345678901}');
  return save;
}

function room(save, id) {
  return save.vault.rooms.find(record => record.deserializeID === id);
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const inspected = edits.inspect(save);
  assert.deepEqual(inspected.buildOptions.map(item => item.type).sort(),
    ["bottler", "diner", "elevator", "garden", "living", "medbay", "power", "purification",
      "reactor", "science", "storage", "water"]);
  assert.ok(inspected.roomEdits[8].canRemove);
  assert.ok(!inspected.roomEdits[3].canRemove);
  assert.deepEqual(inspected.roomEdits[9].mergeTargets, [10]);
  assert.deepEqual(inspected.roomEdits[10].mergeTargets, [9]);

  const built = edits.prepareBuild(save, build);
  const expected = codec.parse(before);
  expected.constructMgr.roomDeserializeID = 11;
  expected.vault.rooms.push({
    emergencyDone:false, type:"Storage", class:"Facility", mergeLevel:2, row:1, col:10, power:true,
    roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level:2, dwellers:[],
    deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
    roomVisibility:false, roomOutline:false
  });
  assert.equal(built.before, before);
  assert.equal(built.after, codec.stringify(expected), "build appends exactly one native room and advances only its allocator");
  assert.equal(built.destination.id, 11);
  assert.equal(built.destination.width, 6);

  const merged = edits.prepareMerge(codec.parse(built.after), 10, 9);
  Object.assign(room(expected, 10), {col:3, mergeLevel:2, level:2});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 9)), 1);
  assert.equal(merged.before, built.after);
  assert.equal(merged.after, codec.stringify(expected), "merge retains the selected ID and higher upgrade, removes only the partner");
  assert.deepEqual([merged.source.id, merged.other.id, merged.destination.id, merged.destination.width], [10, 9, 10, 6]);

  const removed = edits.prepareRemove(codec.parse(merged.after), 8);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 8)), 1);
  assert.equal(removed.before, merged.after);
  assert.equal(removed.after, codec.stringify(expected), "removal splices only the selected room");
  assert.equal(removed.source.id, 8);
  assert.equal(codec.stringify(save), before, "previews never mutate the original save");
}

{
  const save = fixture();
  const expectations = {
    power:["Geothermal", "Production"],
    diner:["Cafeteria", "Production"],
    water:["WaterPlant", "Production"],
    living:["LivingQuarters", "Facility"],
    elevator:["Elevator", "Utility"]
  };
  for (const [type, fields] of Object.entries(expectations)) {
    const result = edits.prepareBuild(save, {...build, type, size:1, level:1});
    const created = room(codec.parse(result.after), 11);
    assert.deepEqual([created.type, created.class], fields);
    if (created.class === "Production") {
      const keys = Object.keys(save.vault.storage.resources);
      const empty = Object.fromEntries(keys.map(key => [key, 0]));
      assert.deepEqual(created.storage, {resources:empty, bonus:empty});
    }
    if (type === "living") assert.deepEqual([created.partners, created.children], [[], []]);
    if (type === "elevator") assert.equal(created.withHole, false);
  }
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const roomTypes = [
    ["reactor", "Energy2", "Production"], ["garden", "Hydroponic", "Production"],
    ["purification", "Water2", "Production"], ["bottler", "NukaCola", "Production"],
    ["medbay", "MedBay", "Consumable"], ["science", "ScienceLab", "Consumable"]
  ];
  const emptyResources = Object.fromEntries(Object.keys(save.vault.storage.resources).map(key => [key, 0]));
  for (const [type, nativeType, roomClass] of roomTypes) {
    for (const size of [1, 2, 3]) {
      for (const level of [1, 2, 3]) {
        const expected = codec.parse(before);
        expected.constructMgr.roomDeserializeID = 11;
        expected.vault.rooms.push({
          emergencyDone:false, type:nativeType, class:roomClass, mergeLevel:size, row:1, col:10, power:true,
          roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level, dwellers:[],
          deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
          roomVisibility:false, roomOutline:false, storage:{resources:emptyResources, bonus:{...emptyResources}},
          numberOfProductionCycle:0, ExperienceRewardIsDirty:false
        });
        const built = edits.prepareBuild(save, {...build, type, size, level});
        assert.equal(built.before, before);
        assert.equal(built.after, codec.stringify(expected), `${type} appends one room and advances its allocator`);
        assert.deepEqual([built.destination.type, built.destination.width, built.destination.level],
          [nativeType, size * 3, level]);
      }
    }
  }
  assert.equal(codec.stringify(save), before, "new room previews preserve the original vault");
}

{
  const save = fixture();
  const old = room(save, 10);
  const used = codec.parse(codec.stringify(old).replace('"numberOfProductionCycle":0', '"numberOfProductionCycle":12.00'));
  used.ExperienceRewardIsDirty = true;
  room(save, 9).numberOfProductionCycle = 7;
  save.vault.rooms.splice(save.vault.rooms.indexOf(old), 1, used);
  save.dwellers.dwellers[0].pendingExperienceReward = 15;
  const merged = edits.prepareMerge(save, 10, 9);
  const expected = codec.parse(merged.before);
  Object.assign(room(expected, 10), {col:3, mergeLevel:2, level:2});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 9)), 1);
  assert.equal(merged.after, codec.stringify(expected), "merging previously used rooms preserves the selected room's history and dweller XP");

  const removed = edits.prepareRemove(codec.parse(merged.after), 10);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 10)), 1);
  assert.equal(removed.after, codec.stringify(expected), "removing a previously used room leaves dweller XP unchanged");
}

function refuses(operation, pattern, setup = () => {}, extra = []) {
  const save = fixture(extra);
  setup(save);
  const before = codec.stringify(save);
  assert.throws(() => operation(save), pattern);
  assert.equal(codec.stringify(save), before);
}

const buildAt = details => save => edits.prepareBuild(save, {...build, ...details});
const merge = (save, first = 10, second = 9) => edits.prepareMerge(save, first, second);
const remove = save => edits.prepareRemove(save, 8);
refuses(buildAt({type:"entrance"}), /supported room type/);
refuses(buildAt({size:4}), /supported room size/);
refuses(buildAt({type:"elevator", level:2}), /supported room size/);
refuses(buildAt({row:1, col:24}), /beyond the vault grid/);
refuses(buildAt({row:1, col:7}), /overlaps another room/);
refuses(buildAt({row:0, col:0}), /rocks or reserved terrain/);
refuses(buildAt({}), /rocks or reserved terrain/, save => save.vault.rocks.push({r:1,c:10}));
refuses(buildAt({row:2, col:18}), /Connect the destination/);
refuses(buildAt({type:"power", row:0, col:19, size:1, level:1}), /room it can merge with/, undefined,
  [{type:"power", row:0, col:16, size:1, level:1}]);
refuses(buildAt({type:"medbay", col:13, size:1, level:2}), /room it can merge with/, undefined,
  [{type:"medbay", row:1, col:10, size:1, level:2}]);
refuses(buildAt({}), /destination floor with no assigned robot/, save => room(save, 8).mrHandyList.push(55));
refuses(buildAt({}), /Resolve the vault incident/, save => { save.vault.emergencyData.active = true; });
refuses(buildAt({}), /room ID counter/, save => { save.constructMgr.roomDeserializeID = 8; });
refuses(buildAt({}), /room ID counter/, save => { save.dwellers.dwellers[0].savedRoom = 11; });
refuses(buildAt({}), /resource ledger/, save => { save.vault.storage.resources = null; });

refuses(merge, /adjacent room of the same type/, save => {
  room(save, 9).type = "Cafeteria";
});
refuses(merge, /at most three units/, save => {
  room(save, 9).mergeLevel = 3;
  room(save, 9).col = 10;
  room(save, 10).col = 19;
});
refuses(merge, /touch another room it can merge with/, save => {
  const added = {...room(save, 9), col:0, deserializeID:11};
  save.vault.rooms.push(added);
});
refuses(merge, /unsupported saved state/, save => { room(save, 9).unsupported = true; });
refuses(remove, /disconnect another room/, save => {
  save.vault.rooms.push(newVault.createRoom({type:"storage", row:1, col:3, size:1, level:1}, 11, []));
});
refuses(remove, /worker assignment|vacate the room/i, save => room(save, 8).dwellers.push(1));
refuses(remove, /worker assignment/, save => room(save, 8).deadDwellers.push(1));
refuses(remove, /patrol layout/, save => room(save, 4).mrHandyList.push(55));
refuses(remove, /rush timer/, save => { room(save, 8).rushTask = 10; });
refuses(remove, /unexpected production task/, save => { room(save, 8).currentState.taskId = 10; });
refuses(remove, /powered/, save => { room(save, 8).power = false; });
refuses(remove, /Resolve the vault incident/, save => { save.vault.emergencyData.active = true; });
refuses(remove, /assigned decorations/, save => { room(save, 8).assignedDecoration = "123"; });
refuses(remove, /Repair the room/, save => { room(save, 8).roomHealth.damageValue = 1; });
refuses(remove, /stored production and bonus/, save => { room(save, 8).storage.bonus.Food = 1; });
refuses(remove, /stored production and bonus/, save => {
  room(save, 8).storage.resources = codec.parse('{"Food":1e-1000}');
});
refuses(remove, /production history/, save => { room(save, 8).numberOfProductionCycle = 2.5; });
refuses(remove, /still references/, save => { save.dwellers.actors.push({savedRoom:8}); });
refuses(remove, /still references/, save => { save.happinessManager.rooms = [8]; });
refuses(remove, /still references/, save => { save.happinessManager.room8 = []; });
refuses(remove, /still references/, save => { save.objectiveMgr.example = {requirements:[{usedWeapons:[8]}]}; });

console.log("PASS: loaded-vault build, merge and removal, exact export, and destructive edit guards");
