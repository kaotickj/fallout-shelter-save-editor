"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const ops = require("../js/activity-timer-ops.js")(codec);

function fixture() {
  const starter = read("presets/PlannerStarter.json");
  const rooms = [
    {type: "weapon", row: 1, col: 0, size: 3, level: 1},
    {type: "weight", row: 1, col: 10, size: 1, level: 1}
  ];
  const plan = rooms.reduce((draft, room) => planner.edit(draft, {action: "add", room}), newVault.starterPlan(starter));
  const {save, filename} = newVault.compile(starter, plan, {
    vaultNumber: "647", slot: 3, date: new Date("2026-12-05T17:00:00Z")
  });
  const workshop = save.vault.rooms.find(room => room.type === "WeaponFactory");
  const gym = save.vault.rooms.find(room => room.type === "Gym");
  const [crafter, trainee] = save.dwellers.dwellers;
  const stat = trainee.stats.stats[1];
  crafter.assigned = trainee.assigned = true;
  crafter.savedRoom = trainee.savedRoom = -1;
  const activeIds = new Set([crafter.serializeId, trainee.serializeId]);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => !activeIds.has(entry.dwellerId));
  for (const [room, resident] of [[workshop, crafter], [gym, trainee]]) {
    room.power = true;
    room.currentStateName = "Working";
    room.dwellers.push(resident.serializeId);
  }
  save.taskMgr.time = 30;
  const activeTask = () => {
    const id = ++save.taskMgr.id;
    save.taskMgr.tasks.push(codec.parse(`{"id":${id},"paused":false,"startTime":20.0123456789012345678,"endTime":35,"rescheduleToOldest":true}`));
    return id;
  };
  workshop.currentState = {taskId: activeTask(), notificationId: "-1"};
  workshop.CraftingItemId = "BBGun";
  workshop.IngredientItemIds = ["ToyCar"];
  workshop.CompletedTime = 17;
  gym.slots = [{dwellerID: trainee.serializeId, needLvUp: false, taskID: activeTask()}];
  stat.value = 3;
  stat.exp = 20000;
  save.exactPassThrough = codec.parse('{"ticks":9007199254740993,"fraction":0.123456789012345678901}');
  return {save, filename, workshop, gym, trainee, stat};
}

function checkExact({save, workshop, trainee}, row, percent, craftingProgress, trainingXP) {
  const before = codec.stringify(save);
  const expected = codec.parse(before);
  if (craftingProgress !== null) expected.vault.rooms.find(room => room.deserializeID === workshop.deserializeID).CompletedTime = craftingProgress;
  if (trainingXP !== null) expected.dwellers.dwellers.find(dweller => dweller.serializeId === trainee.serializeId).stats.stats[1].exp = trainingXP;
  const edit = ops.prepare(save, row.key, percent);
  assert.equal(edit.before, before);
  assert.equal(edit.after, codec.stringify(expected), "only the chosen native saved progress field changes");
  assert.equal(codec.stringify(save), before, "preview leaves the loaded save untouched");
  return edit;
}

function tests() {
  const original = fixture();
  const [craft, train] = ops.inspect(original.save).filter(row => !row.reason);
  assert.equal(craft.recipe, "BBGun");
  assert.equal(train.special, "Strength");
  const craftEdit = checkExact(original, craft, 25, 1295.25, null);
  assert.equal(craftEdit.preview.targetRemaining, 25);
  const trainingEdit = checkExact(original, train, 25, null, 30600);
  assert.equal(trainingEdit.preview.targetRemaining, 25);
  checkExact(original, train, 100, null, 14400);
  checkExact(original, craft, 100, 0, null);
  assert.equal(ops.prepare(original.save, train.key, 0.01).preview.target < 36000, true);

  for (const [type, id, total] of [
    ["WeaponFactory", "BBGun", 1727], ["OutfitFactory", "LabCoat", 5183],
    ["DesignFactory", "LivingQuartersRailroad", 287971]
  ]) {
    const current = fixture();
    current.workshop.type = type;
    current.workshop.CraftingItemId = id;
    const row = ops.inspect(current.save).find(row => row.recipe === id);
    assert.equal(row.reason, "");
    checkExact(current, row, 50, total / 2, null);
  }

  for (const [index, type, special] of [
    [1, "Gym", "Strength"], [2, "Armory", "Perception"], [3, "SuperRoom2", "Endurance"],
    [4, "Bar", "Charisma"], [5, "Classroom", "Intelligence"], [6, "Dojo", "Agility"], [7, "Casino", "Luck"]
  ]) {
    const current = fixture();
    current.gym.type = type;
    const stat = current.trainee.stats.stats[index];
    stat.value = 1;
    stat.exp = 0;
    const row = ops.inspect(current.save).find(row => row.special === special);
    assert.equal(row.reason, "");
    assert.equal(ops.prepare(current.save, row.key, 50).preview.target, 1800);
  }

  function blocked(row, change, pattern) {
    const current = fixture();
    change(current);
    const snapshot = codec.stringify(current.save);
    assert.match(ops.inspect(current.save).find(other => other.key === row.key).reason, pattern);
    assert.throws(() => ops.prepare(current.save, row.key, 25), pattern);
    assert.equal(codec.stringify(current.save), snapshot);
  }
  blocked(craft, ({workshop}) => { workshop.CraftingItemId = "UnrecognizedRecipe"; }, /verified base work/);
  blocked(craft, ({workshop}) => { workshop.CompletedTime = 1727; }, /finished crafts/);
  blocked(craft, ({save, workshop}) => {
    const task = save.taskMgr.tasks.find(task => task.id === workshop.currentState.taskId);
    save.taskMgr.pausedTasks.push({...task, paused: true});
  }, /paused, shared/);
  blocked(craft, ({save, workshop}) => { save.vault.roomConsumption.taskIdOnline = workshop.currentState.taskId; }, /paused, shared/);
  blocked(craft, ({save}) => { save.taskMgr.time = 36; }, /saved clock/);
  blocked(train, ({gym}) => { gym.slots[0].needLvUp = true; }, /pending training/);
  blocked(train, ({stat}) => { stat.value = 10; }, /maxed SPECIAL/);
  blocked(train, ({stat}) => { stat.exp = 36000; }, /pending training/);
  blocked(train, ({gym}) => { gym.slots.push({...gym.slots[0]}); }, /one valid resident/);
  blocked(train, ({gym}) => { gym.power = false; }, /powered state/);
  blocked(train, ({trainee}) => { trainee.WillGoToWasteland = true; }, /one valid resident/);
  blocked(train, ({trainee}) => { trainee.health.permaDeath = true; }, /one valid resident/);
  for (const [change, pattern] of [
    [({save, trainee}) => save.vault.wasteland.teams.push({dwellers: [String(trainee.serializeId)]}), /invalid expedition/],
    [({save, trainee}) => save.vault.rooms[0].dwellers.push(String(trainee.serializeId)), /invalid room assignment/],
    [({workshop, trainee}) => { workshop.type = "LivingQuarters"; workshop.children = [{dwellerID: String(trainee.serializeId)}]; }, /invalid nursery/],
    [({gym, trainee}) => { gym.dwellerWithPendingCompleteTraining = codec.parse(`[${trainee.serializeId}.0]`); }, /invalid pending training/]
  ]) {
    const current = fixture();
    change(current);
    const snapshot = codec.stringify(current.save);
    assert.throws(() => ops.prepare(current.save, train.key, 25), pattern);
    assert.equal(codec.stringify(current.save), snapshot);
  }
  assert.throws(() => ops.prepare(original.save, craft.key, 0), /0.01 to 100/);
  assert.throws(() => ops.prepare(original.save, craft.key, 100.01), /0.01 to 100/);
  assert.throws(() => ops.prepare({...original.save, seasonId: "synthetic-season"}, craft.key, 25), /Normal Fallout Shelter/);
  assert.throws(() => ops.prepare({...original.save, vault: {...original.save.vault, emergencyData: {active: true}}}, train.key, 25), /vault incident/);
  console.log("Crafting and SPECIAL training timer tests passed.");
}

if (require.main === module) tests();
module.exports = {codec, fixture, ops};
