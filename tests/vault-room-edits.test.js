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
const specialtyRooms = [
  ["reactor", "Energy2", "Production", "Energy"], ["garden", "Hydroponic", "Production", "Food"],
  ["purification", "Water2", "Production", "Water"], ["bottler", "NukaCola", "Production", "Food"],
  ["medbay", "MedBay", "Consumable", "StimPack"], ["science", "ScienceLab", "Consumable", "RadAway"]
];
const trainingRooms = [
  ["weight", "Gym", "Weight room", "Strength"], ["armory", "Armory", "Armory", "Perception"],
  ["fitness", "SuperRoom2", "Fitness room", "Endurance"], ["lounge", "Bar", "Lounge", "Charisma"],
  ["classroom", "Classroom", "Classroom", "Intelligence"], ["athletics", "Dojo", "Athletics room", "Agility"],
  ["game", "Casino", "Game room", "Luck"]
];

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
      "reactor", "science", "storage", "water", ...trainingRooms.map(([type]) => type)].sort());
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
  const emptyResources = Object.fromEntries(Object.keys(save.vault.storage.resources).map(key => [key, 0]));
  for (const [type, nativeType, roomClass] of specialtyRooms) {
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
  const before = codec.stringify(save);
  const {buildOptions} = edits.inspect(save);
  for (const [type, nativeType, label, stat] of trainingRooms) {
    assert.deepEqual(buildOptions.find(item => item.type === type),
      {type, label:`${label} (${stat})`, maxSize:3, maxLevel:3});
    for (const size of [1, 2, 3]) {
      for (const level of [1, 2, 3]) {
        const expected = codec.parse(before);
        expected.constructMgr.roomDeserializeID = 11;
        expected.vault.rooms.push({
          emergencyDone:false, type:nativeType, class:"Training", mergeLevel:size, row:1, col:10, power:true,
          roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level, dwellers:[],
          deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
          roomVisibility:false, roomOutline:false, slots:[], dwellerWithPendingCompleteTraining:[]
        });
        const built = edits.prepareBuild(save, {...build, type, size, level});
        assert.equal(built.before, before);
        assert.equal(built.after, codec.stringify(expected), `${type} appends only its native training room and advances its allocator`);
        assert.deepEqual([built.destination.type, built.destination.label, built.destination.width, built.destination.level],
          [nativeType, label, size * 3, level]);
      }
    }
    const built = edits.prepareBuild(save, {...build, type});
    const report = edits.inspect(codec.parse(built.after));
    assert.equal(report.rooms.find(room => room.id === 11).movable, false);
    const {canMerge, canRemove, canUpgrade} = report.roomEdits[11];
    assert.deepEqual([canMerge, canRemove, canUpgrade], [false, false, false]);
  }
  assert.equal(codec.stringify(save), before, "training room previews preserve the original vault");
}

function specialtyPair(type) {
  return [
    {type, row:1, col:10, size:1, level:1},
    {type, row:1, col:13, size:2, level:2}
  ];
}

for (const [type, nativeType, roomClass, resource] of specialtyRooms) {
  const save = fixture(specialtyPair(type));
  const [left, right] = save.vault.rooms.filter(record => record.type === nativeType);
  const id = right.deserializeID;
  const leftId = left.deserializeID;
  right.numberOfProductionCycle = 9;
  right.ExperienceRewardIsDirty = true;
  save.vault.storage.resources[resource] = 23;
  const before = codec.stringify(save);
  const info = edits.inspect(save);
  assert.equal(info.rooms.find(record => record.id === id).movable, true, `${type} can move`);
  assert.deepEqual(info.roomEdits[id].mergeTargets, [leftId], `${type} can merge with its neighbor`);
  assert.equal(info.roomEdits[id].canUpgrade, true);
  assert.equal(info.roomEdits[id].canRemove, true);

  const merged = edits.prepareMerge(save, id, leftId);
  const expected = codec.parse(before);
  Object.assign(room(expected, id), {col:10, mergeLevel:3});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, leftId)), 1);
  assert.equal(merged.before, before);
  assert.equal(merged.after, codec.stringify(expected), `${type} merge keeps the selected room and its history`);
  assert.deepEqual([merged.destination.id, merged.destination.width, merged.destination.level], [id, 9, 2]);
  assert.equal(room(expected, id).class, roomClass);

  const upgraded = edits.prepareUpgrade(codec.parse(merged.after), id);
  room(expected, id).level = 3;
  assert.equal(upgraded.before, merged.after);
  assert.equal(upgraded.after, codec.stringify(expected), `${type} upgrade changes only the room level`);
  assert.throws(() => edits.prepareUpgrade(codec.parse(upgraded.after), id), /maximum upgrade level/);

  const removed = edits.prepareRemove(codec.parse(upgraded.after), id);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, id)), 1);
  assert.equal(removed.before, upgraded.after);
  assert.equal(removed.after, codec.stringify(expected), `${type} removal changes only the room list, keeping vault-wide stock`);
  assert.equal(codec.stringify(save), before, "previews leave the source vault intact");

  const resident = save.dwellers.dwellers[0];
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item => item.dwellerId !== resident.serializeId);
  right.dwellers.push(resident.serializeId);
  right.currentStateName = "Working";
  right.currentState = {taskId:81, notificationId:"-1"};
  right.storage.resources = codec.parse(`{"${resource}":1.01234567890123456789}`);
  save.taskMgr.tasks.push({id:81, startTime:20, endTime:110, rescheduleToOldest:true, paused:false});
  const staffedBefore = codec.stringify(save);
  const staffedExpected = codec.parse(staffedBefore);
  const moved = edits.prepare(save, id, 2, 10);
  Object.assign(room(staffedExpected, id), {row:2, col:10});
  assert.equal(moved.before, staffedBefore);
  assert.equal(moved.after, codec.stringify(staffedExpected), `${type} move keeps its ID, worker, timer and stored production`);
  assert.deepEqual([moved.destination.id, moved.destination.width, moved.destination.level], [id, 6, 2]);
  const movedSave = codec.parse(moved.after);
  movedSave.dwellers.dwellers[0].savedRoom = id;
  staffedExpected.dwellers.dwellers[0].savedRoom = id;
  const upgradedStaffed = edits.prepareUpgrade(movedSave, id);
  room(staffedExpected, id).level = 3;
  assert.equal(upgradedStaffed.after, codec.stringify(staffedExpected), `${type} staffed upgrade preserves production`);
  assert.throws(() => edits.prepareRemove(save, id), /Vacate the room/);
  assert.throws(() => edits.prepareMerge(save, id, leftId), /Vacate the room/);
  assert.equal(codec.stringify(save), staffedBefore, "staffed previews and rejected edits leave the save intact");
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
refuses(buildAt({type:"weight", col:13, size:1, level:2}), /room it can merge with/, undefined,
  [{type:"weight", row:1, col:10, size:1, level:2}]);
refuses(buildAt({type:"athletics", row:1, col:7, size:1}), /overlaps another room/);
refuses(buildAt({type:"fitness", row:1, col:24, size:1}), /beyond the vault grid/);
refuses(buildAt({type:"classroom", row:2, col:18, size:1}), /Connect the destination/);
refuses(buildAt({type:"game", size:4}), /supported room size/);
refuses(buildAt({type:"armory", level:4}), /supported room size/);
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

for (const [type, nativeType, , resource] of specialtyRooms.filter(([, , roomClass]) => roomClass === "Consumable")) {
  const pair = specialtyPair(type);
  const at = (save, col) => save.vault.rooms.find(room => room.type === nativeType && room.col === col);
  const removeConsumable = save => edits.prepareRemove(save, at(save, 13).deserializeID);
  const mergeConsumables = save => edits.prepareMerge(save, at(save, 13).deserializeID, at(save, 10).deserializeID);
  refuses(removeConsumable, /stored production and bonus/, save => { at(save, 13).storage.resources[resource] = 1; }, pair);
  refuses(mergeConsumables, /stored production and bonus/, save => { at(save, 10).storage.bonus[resource] = 1; }, pair);
  refuses(removeConsumable, /unsupported room or upgrade record/, save => { at(save, 13).class = "Production"; }, pair);
  refuses(mergeConsumables, /still references/, save => { save.dwellers.dwellers[0].savedRoom = at(save, 10).deserializeID; }, pair);
  refuses(save => edits.prepareUpgrade(save, at(save, 10).deserializeID), /would merge with an adjacent room/, undefined, pair);
  refuses(save => edits.prepare(save, at(save, 13).deserializeID, 1, planner.cols - 5), /beyond the vault grid/, undefined, pair);
}

console.log("PASS: loaded-vault room edits, exact work and training room builds, and layout, worker and destructive edit guards");
