"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const planner = require("../js/vault-plan.js");

const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const codec = vm.runInNewContext(read("js/save-json.js") + "\nsaveJSON;");
const newVault = require("../js/new-vault.js")(planner, codec);
const text = read("presets/PlannerStarter.json");
const starter = codec.parse(text);
const starterPlan = newVault.starterPlan(text);
const trainingRooms = [
  ["weight", "Gym"], ["armory", "Armory"], ["fitness", "SuperRoom2"], ["lounge", "Bar"],
  ["classroom", "Classroom"], ["athletics", "Dojo"], ["game", "Casino"]
];
const workshops = [
  ["weapon", "WeaponFactory"], ["outfit", "OutfitFactory"], ["theme", "DesignFactory"]
];
const additionalRooms = [
  ["barber", [2], [1, 2], {
    type:"BarberShop", class:"Training", slots:[], dwellerWithPendingCompleteTraining:[]
  }],
  ["decoration", [3], [1], {
    type:"DecorationFactory", class:"Crafting", IngredientItemIds:[], CraftingItemId:null, CompletedTime:0
  }],
  ["radio", [1, 2, 3], [1, 2, 3], {
    type:"Radio", class:"Facility", newDwellerReady:false, onlyIncreaseHappiness:false
  }],
  ["overseer", [2], [1, 2, 3], {type:"Overseer", class:"Quest"}]
];
const date = new Date("2026-12-04T16:48:00.000Z");
const options = {vaultNumber:"123", slot:3, date};
const add = (plan, type, row, col, size = 1, level = 1) =>
  planner.edit(plan, {action:"add", room:{type, row, col, size, level}});
const normal = (plan, overrides) => newVault.compile(text, plan, {...options, ...overrides});

assert.equal(starter.deviceName, "");
assert.equal(Object.hasOwn(starter.vault, "lunchboxRandomGenerator"), false);
assert.equal(starterPlan.rooms.length, 4);
assert.equal(starter.dwellers.dwellers.length, 7);
assert(starter.dwellers.dwellers.every(dweller => dweller.lastName === "Starter"));
assert.equal(new Set(starter.dwellers.dwellers.map(dweller => dweller.name)).size, 7);

let plan = add(starterPlan, "power", 0, 10);
plan = add(plan, "living", 0, 13);
plan = add(plan, "diner", 1, 10);
plan = add(plan, "water", 2, 10);
plan = add(plan, "elevator", 3, 9);
const result = normal(plan);
assert.equal(result.filename, "Vault3.sav");
const save = result.save;
assert.equal(save.vault.VaultMode, "Normal");
assert.equal(save.vault.VaultName, "123");
assert.deepEqual(save.vault.rooms.slice(0, starter.vault.rooms.length), starter.vault.rooms);
assert.deepEqual(save.dwellers, starter.dwellers);
assert.deepEqual(save.dwellerSpawner, starter.dwellerSpawner);
assert.deepEqual(save.taskMgr, starter.taskMgr);
assert.deepEqual(save.vault.storage, starter.vault.storage);
assert.deepEqual(save.vault.rocks, starter.vault.rocks);
assert.deepEqual(Array.from(save.vault.rooms.slice(5), room => [room.type, room.row, room.col, room.deserializeID]), [
  ["Geothermal",0,10,6], ["LivingQuarters",0,13,7], ["Cafeteria",1,10,8], ["WaterPlant",2,10,9], ["Elevator",3,9,10]
]);
assert.equal(save.constructMgr.roomDeserializeID, 10);
for (const room of save.vault.rooms.slice(5)) {
  assert.equal(room.currentStateName, "Idle");
  assert.equal(room.rushTask, -1);
  assert.equal(room.dwellers.length + room.deadDwellers.length + room.mrHandyList.length, 0);
}
assert.deepEqual(Object.keys(save.vault.rooms[5].storage.resources), Object.keys(starter.vault.storage.resources));
assert.equal(save.vault.rooms[5].ExperienceRewardIsDirty, false);
assert.deepEqual(save.vault.rooms[6].partners, []);
assert.equal(save.vault.rooms[9].withHole, false);
const expectedTime = BigInt(date.getTime() - date.getTimezoneOffset() * 60000) * 10000n + 621355968000000000n;
const exact = codec.parse(codec.stringify(save));
assert.equal(codec.exactInteger(exact.timeMgr, "timeSaveDate"), expectedTime);
assert.equal(codec.exactInteger(exact.timeMgr, "timeGameBegin"), expectedTime - 200000000n);
assert.equal(codec.exactInteger(exact.vault.emergencyData, "lastWaveTime"), expectedTime - 210000000n);
assert.equal(codec.exactInteger(exact.StatsWindow.vaultData, "measuringSince"), expectedTime - 210000000n);
assert.equal(codec.stringify(normal(plan, {mode:"Normal"}).save), codec.stringify(save));

const survival = (draft, overrides) => newVault.compile(text, draft, {...options, mode:"Survival", ...overrides});
const survivalResult = survival(plan);
assert.equal(survivalResult.filename, "Vault3.sav");
const expectedSurvival = codec.parse(codec.stringify(save));
expectedSurvival.vault.VaultMode = "Survival";
assert.equal(codec.stringify(survivalResult.save), codec.stringify(expectedSurvival));
assert.deepEqual(survivalResult.save.dwellerSpawner.dwellersWaiting, starter.dwellerSpawner.dwellersWaiting);
assert.equal(survivalResult.save.seasonId, "");
assert.equal(starter.vault.VaultMode, "Normal");

assert.throws(() => normal(planner.newPlan()), /starter elevators/);
assert.throws(() => normal(add(starterPlan, "power", 24, 0)), /Connect every room/);
assert.throws(() => normal(add(starterPlan, "living", 0, 0)), /reserved terrain/);
assert.throws(() => normal(add(add(starterPlan, "power", 0, 10), "power", 0, 13)), /same type/);
assert.throws(() => normal(add(add(add(starterPlan, "elevator", 3, 9), "power", 3, 6), "living", 3, 3)), /crosses rock/i);
assert.throws(() => normal(starterPlan, {vaultNumber:"12"}), /three-digit/);
assert.throws(() => normal(starterPlan, {slot:4}), /Normal vault slot/);
assert.throws(() => survival(starterPlan, {slot:4}), /Survival vault slot/);
assert.throws(() => survival(starterPlan, {mode:"Experimental"}), /Choose Normal or Survival/);
assert.throws(() => survival(starterPlan, {mode:null}), /Choose Normal or Survival/);
const seasonalStarter = codec.parse(text);
seasonalStarter.vault.seasonId = "Enclave_26_10";
assert.throws(() => newVault.compile(codec.stringify(seasonalStarter), starterPlan, {...options, mode:"Survival"}), /starter could not be verified/);
assert.throws(() => normal(starterPlan, {assignments:null}), /assignments are invalid/);
assert.equal(normal(starterPlan).save.vault.rooms.length, 5, "each export starts with a fresh template");
assert.deepEqual(newVault.buildTypes, [
  "elevator", "living", "power", "diner", "water", "storage",
  "reactor", "garden", "purification", "bottler", "medbay", "science",
  ...trainingRooms.map(([draftType]) => draftType),
  ...workshops.map(([draftType]) => draftType),
  ...additionalRooms.map(([draftType]) => draftType)
]);

for (const [draftType, nativeType] of Object.entries({
  power:"Geothermal", living:"LivingQuarters", diner:"Cafeteria", water:"WaterPlant", storage:"Storage"
})) {
  for (const size of [1, 2, 3]) {
    for (const level of [1, 2, 3]) {
      const compiled = normal(add(starterPlan, draftType, 0, 10, size, level)).save;
      assert.equal(compiled.vault.rooms.length, 6);
      const added = compiled.vault.rooms[5];
      assert.deepEqual([added.type,added.mergeLevel,added.level,added.deserializeID], [nativeType,size,level,6]);
      assert.equal(compiled.constructMgr.roomDeserializeID, 6);
      assert.deepEqual(compiled.vault.storage, starter.vault.storage);
      if (draftType === "storage") {
        const elevator = starter.vault.rooms.find(room => room.type === "Elevator");
        assert.deepEqual(Object.keys(added).sort(), Object.keys(elevator).filter(key => key !== "withHole").sort());
        assert.equal(added.class, "Facility");
        assert.equal(added.currentStateName, "Idle");
        assert.deepEqual(added.currentState, {});
        assert.deepEqual(compiled.vault.inventory, starter.vault.inventory);
        assert.deepEqual(compiled.unlockableMgr, starter.unlockableMgr);
      }
    }
  }
}

const workRooms = [
  ["reactor", "Energy2", "Production"], ["garden", "Hydroponic", "Production"],
  ["purification", "Water2", "Production"], ["bottler", "NukaCola", "Production"],
  ["medbay", "MedBay", "Consumable"], ["science", "ScienceLab", "Consumable"]
];
for (const [draftType, type, roomClass] of workRooms) {
  for (const size of [1, 2, 3]) {
    for (const level of [1, 2, 3]) {
      const layout = add(starterPlan, draftType, 0, 10, size, level);
      const blueprint = JSON.stringify(layout);
      assert.equal(JSON.stringify(planner.decode(blueprint)), blueprint, "added type round-trips in a blueprint");

      const compiled = normal(layout).save;
      const expected = normal(add(starterPlan, "power", 0, 10, size, level)).save;
      Object.assign(expected.vault.rooms[5], {type, class:roomClass});
      assert.equal(codec.stringify(compiled), codec.stringify(expected),
        "the native work room differs only by room type and class");
    }
  }
}

for (const [draftType, type] of trainingRooms) {
  for (const size of [1, 2, 3]) {
    for (const level of [1, 2, 3]) {
      const layout = add(starterPlan, draftType, 0, 10, size, level);
      const compiled = normal(planner.decode(JSON.stringify(layout))).save;
      const expected = normal(add(starterPlan, "storage", 0, 10, size, level)).save;
      Object.assign(expected.vault.rooms[5], {
        type, class:"Training", slots:[], dwellerWithPendingCompleteTraining:[]
      });
      assert.equal(codec.stringify(compiled), codec.stringify(expected),
        `${draftType} exports an idle native training room at size ${size} and level ${level}`);
    }
  }
}

for (const [draftType, type] of workshops) {
  for (const level of [1, 2, 3]) {
    const layout = add(starterPlan, draftType, 0, 10, 3, level);
    const compiled = normal(planner.decode(JSON.stringify(layout))).save;
    const expected = normal(add(starterPlan, "storage", 0, 10, 3, level)).save;
    Object.assign(expected.vault.rooms[5], {
      type, class:"Crafting", IngredientItemIds:[], CraftingItemId:null, CompletedTime:0
    });
    assert.equal(codec.stringify(compiled), codec.stringify(expected),
      `${draftType} exports exactly one empty native workshop at level ${level}`);
  }
  assert.throws(() => add(starterPlan, draftType, 0, 10, 2), /room size or upgrade level/);
  assert.throws(() => add(starterPlan, draftType, 0, 10, 3, 4), /room size or upgrade level/);
  assert.throws(() => add(starterPlan, draftType, 0, 18, 3), /extend beyond the planning grid/);
}

for (const [draftType, sizes, levels, fields] of additionalRooms) {
  for (const size of sizes) {
    for (const level of levels) {
      const layout = add(starterPlan, draftType, 0, 10, size, level);
      const compiled = normal(planner.decode(JSON.stringify(layout))).save;
      const expected = normal(add(starterPlan, "storage", 0, 10, size, level)).save;
      Object.assign(expected.vault.rooms[5], fields);
      assert.equal(codec.stringify(compiled), codec.stringify(expected),
        `${draftType} adds exactly one idle native room at size ${size} and level ${level}`);
    }
  }
  assert.throws(() => add(starterPlan, draftType, 0, 10, sizes[0] - 1), /room size or upgrade level/);
  assert.throws(() => add(starterPlan, draftType, 0, 10, sizes.at(-1) + 1), /room size or upgrade level/);
}
for (const level of [2, 3]) {
  const layout = add(starterPlan, "decoration", 0, 10, 3, level);
  const blueprint = JSON.stringify(layout);
  const decoded = planner.decode(blueprint);
  assert.equal(JSON.stringify(decoded), blueprint, `Decoration Workshop level ${level} round-trips as a blueprint`);
  assert.deepEqual(newVault.layoutRules(text).review(decoded).issues, [{
    roomId:5, message:"Playable export supports this room at level 1 on Steam 2.7.0."
  }]);
  assert.throws(() => normal(decoded), /Decoration workshop.*Playable export supports this room at level 1/);
}
assert.throws(() => add(starterPlan, "barber", 0, 10, 2, 3), /room size or upgrade level/);
assert.throws(() => add(starterPlan, "decoration", 0, 10, 3, 4), /room size or upgrade level/);
assert.throws(() => add(starterPlan, "overseer", 0, 10, 2, 4), /room size or upgrade level/);
const offices = add(add(starterPlan, "overseer", 1, 10, 2), "overseer", 2, 10, 2);
const officeBlueprint = planner.decode(JSON.stringify(offices));
assert.equal(JSON.stringify(officeBlueprint), JSON.stringify(offices), "duplicate offices round-trip as a draft blueprint");
assert.deepEqual(newVault.layoutRules(text).review(officeBlueprint).issues, [5, 6].map(roomId => ({
  roomId, message:"Only one Overseer's Office can be built in a playable vault."
})));
assert.throws(() => normal(officeBlueprint), /Only one Overseer's Office/);
assert.throws(() => add(starterPlan, "radio", 0, 10, 1, 4), /room size or upgrade level/);
const adjacentRadio = add(add(starterPlan, "radio", 0, 10), "radio", 0, 13);
assert.throws(() => normal(adjacentRadio), /same type and level/);
const mergedRadio = planner.edit(adjacentRadio, {action:"merge", id:5, other:6});
assert.equal(normal(mergedRadio).save.vault.rooms[5].mergeLevel, 2);

const adjacentTraining = add(add(starterPlan, "weight", 0, 10, 1, 2), "weight", 0, 13, 2, 2);
assert.throws(() => normal(adjacentTraining), /same type and level/);
const [first, second] = adjacentTraining.rooms.filter(room => room.type === "weight");
const mergedTraining = planner.edit(adjacentTraining, {action:"merge", id:first.id, other:second.id});
assert.equal(normal(mergedTraining).save.vault.rooms[5].mergeLevel, 3);
assert.throws(() => normal(add(starterPlan, "fitness", 24, 0)), /Connect every room/);
assert.throws(() => normal(add(starterPlan, "athletics", 0, 0)), /reserved terrain/);
assert.throws(() => add(starterPlan, "game", 0, 10, 4), /room size or upgrade level/);
assert.throws(() => add(starterPlan, "armory", 0, 10, 1, 4), /room size or upgrade level/);

const differentLevels = add(add(starterPlan, "power", 0, 10, 1, 3), "power", 0, 13, 2, 2);
assert.equal(normal(differentLevels).save.vault.rooms.length, 7);
const aboveMergeLimit = add(add(starterPlan, "living", 0, 10, 2, 2), "living", 0, 16, 2, 2);
assert.equal(normal(aboveMergeLimit).save.vault.rooms.length, 7);
const stillMergeable = add(add(starterPlan, "diner", 0, 10, 2, 3), "diner", 0, 16, 1, 3);
assert.throws(() => normal(stillMergeable), /same type and level/);
const fourthFloor = add(add(starterPlan, "elevator", 3, 9), "power", 3, 10, 2);
assert.throws(() => normal(add(fourthFloor, "living", 3, 16, 3, 3)), /rock at floor 4, column 23/i);

const rules = newVault.layoutRules(text);
assert.equal(rules.terrain.filter(tile => tile.kind === "rock").length, starter.vault.rocks.length);
assert.deepEqual(rules.terrain.filter(tile => tile.kind === "reserved"), [
  {row:0,col:0,kind:"reserved"}, {row:0,col:1,kind:"reserved"}, {row:0,col:2,kind:"reserved"}
]);
assert.deepEqual(rules.review(plan).issues, []);
const adjacent = add(add(starterPlan, "power", 0, 10), "power", 0, 13);
assert.deepEqual(rules.review(adjacent).issues.map(issue => issue.roomId), [5, 6]);
const moved = planner.edit(starterPlan, {action:"remove", id:3});
const coversElevator = add(moved, "living", 1, 7);
const warnings = rules.review(coversElevator).issues;
assert(warnings.some(issue => issue.roomId === null && /floor 2/.test(issue.message)));
assert(warnings.some(issue => issue.roomId === 3 && /covers a required starter elevator/i.test(issue.message)));
console.log("PASS: exact Normal and Survival new-vault exports, starter state and placement guards");
