"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const {codec, overseerOps} = new Function(read("js/save-json.js") + "\n" + read("js/overseer-ops.js") +
  "\nreturn {codec: saveJSON, overseerOps};")();
const {inspect, prepare, inspectStaffing, prepareStaffing} = require("../js/dweller-admission.js")(codec, overseerOps);
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const starter = read("presets/PlannerStarter.json");

const destinations = {
  living: {type:"living", row:0, col:13, size:1, level:1},
  power: {type:"power", row:0, col:10, size:1, level:1},
  diner: {type:"diner", row:1, col:10, size:1, level:1},
  water: {type:"water", row:2, col:10, size:1, level:1}
};

function fixture(...types) {
  let plan = newVault.starterPlan(starter);
  for (const type of types) plan = planner.edit(plan, {action:"add", room:destinations[type]});
  return newVault.compile(starter, plan, {vaultNumber:"123", slot:3, date:new Date("2026-12-04T16:48:00Z")}).save;
}

function rejectUnchanged(save, ids, request, message) {
  const before = codec.stringify(save);
  assert.throws(() => prepare(save, ids, request), message);
  assert.equal(codec.stringify(save), before);
}

const manual = {mode:"room", roomId:6};
const special = {mode:"special"};

{
  const save = fixture("power", "living");
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  assert.equal(power.deserializeID, manual.roomId);
  // Actor and dweller IDs are separate. The actor still belongs in the queue.
  save.dwellerSpawner.dwellersWaiting.splice(1, 0, {newDweller:true, charType:"MrHandy", serializeId:1});
  codec.setInteger(save.timeMgr, "timeSaveDate", 638790000000000123n);
  const before = codec.stringify(save);
  const view = inspect(save);
  assert.deepEqual([view.population, view.capacity, view.remaining], [0, 8, 8]);
  assert.deepEqual(view.people.map(person => person.id), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(view.rooms, [{id:6, name:"Power Generator", row:0, col:10, stat:"Strength",
    capacity:2, occupancy:0, remaining:2}]);

  const result = prepare(save, [3, 1], manual);
  assert.deepEqual(result.assignments.map(row => [row.id, row.roomId, row.stat, row.score]),
    [1, 3].map(id => [id, power.deserializeID, "Strength", view.people[id - 1].stats.Strength]));
  assert.equal(result.before, before);
  assert.equal(codec.stringify(save), before);
  const expected = codec.parse(before);
  expected.dwellerSpawner.dwellersWaiting.splice(3, 1);
  expected.dwellerSpawner.dwellersWaiting.splice(0, 1);
  expected.vault.rooms.find(room => room.type === "Geothermal").dwellers.push(1, 3);
  assert.equal(result.after, codec.stringify(expected), "only the two targeted arrays may change");
  const afterView = inspect(codec.parse(result.after));
  assert.deepEqual([afterView.population, afterView.capacity, afterView.rooms[0].remaining], [2, 8, 0]);

  const legacy = codec.parse(before);
  assert.equal(overseerOps.acceptWaiting(legacy), 7);
  assert.deepEqual(legacy.dwellerSpawner.dwellersWaiting, [expected.dwellerSpawner.dwellersWaiting[0]]);
  assert.deepEqual(legacy.vault.rooms, save.vault.rooms);
}

{
  const save = fixture("power", "living", "diner", "water");
  // The first three recruits compete for two Power slots. Assigning the first to food
  // yields a better total than taking each recruit's strongest stat in queue order.
  const specialValues = [[10, 9, 1], [10, 1, 1], [10, 1, 1], [1, 9, 10], [1, 1, 10]];
  for (const [index, values] of specialValues.entries()) {
    const {stats} = save.dwellers.dwellers[index].stats;
    [1, 6, 2].forEach((stat, i) => { stats[stat].value = values[i]; });
  }
  save.dwellers.dwellers[0].stats.stats[1].mod = 10;
  const result = prepare(save, [1, 2, 3, 4, 5], special);
  assert.deepEqual(result.assignments.map(row => [row.id, row.roomName, row.score]), [
    [1, "Diner", 9], [2, "Power Generator", 10], [3, "Power Generator", 10],
    [4, "Water Treatment", 10], [5, "Water Treatment", 10]
  ]);
  assert.deepEqual(prepare(save, [5, 2, 1, 4, 3], special), result);
  rejectUnchanged(save, [1, 2, 3, 4, 5, 6, 7], special, /enough open worker slots/);

  for (const dweller of save.dwellers.dwellers) {
    for (const stat of [1, 2, 6]) dweller.stats.stats[stat].value = 4;
  }
  assert.deepEqual(prepare(save, [4, 3, 2, 1], special).assignments.map(row => row.roomName),
    ["Power Generator", "Power Generator", "Diner", "Diner"], "ties follow queue and map order");
}

{
  const save = fixture("power", "living", "diner", "water");
  const [power, diner, water] = save.vault.rooms.filter(room => room.class === "Production");
  for (const [type, room, stat, name] of [
    ["Energy2", power, "Strength", "Nuclear Reactor"], ["Water2", water, "Perception", "Water Purification"],
    ["Hydroponic", diner, "Agility", "Garden"], ["NukaCola", power, "Endurance", "Nuka-Cola Bottler"],
    ["MedBay", water, "Intelligence", "Medbay"], ["ScienceLab", water, "Intelligence", "Science Lab"]
  ]) {
    room.type = type;
    const destination = inspect(save).rooms.find(candidate => candidate.id === room.deserializeID);
    assert.deepEqual([destination.name, destination.stat], [name, stat]);
  }
  const first = save.dwellers.dwellers[0];
  const second = save.dwellers.dwellers[1];
  first.stats.stats[3].value = 10;
  second.stats.stats[5].value = 10;
  assert.deepEqual(prepare(save, [2, 1], special).assignments.map(row => [row.roomName, row.stat, row.score]),
    [["Nuka-Cola Bottler", "Endurance", 10], ["Science Lab", "Intelligence", 10]]);
}

{
  const save = fixture("power", "living");
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  const living = save.vault.rooms.find(room => room.type === "LivingQuarters");
  power.level = 3;
  power.mergeLevel = 3;
  living.level = 2;
  living.mergeLevel = 3;
  save.dwellerSpawner.dwellersWaiting[0].newDweller = false;
  save.vault.wasteland.teams = [{dwellers:[1]}];
  save.dwellerSpawner.dwellersWaiting.splice(1, 1);
  save.dwellers.dwellers[1].IsEvictedWaitingForFollowers = true;
  save.dwellerSpawner.dwellersWaiting.splice(1, 1);
  power.currentStateName = "Working";
  // A room worker and the returning explorer count. The evicted dweller does not.
  power.dwellers = [3];
  const view = inspect(save);
  assert.equal(view.population, 2);
  assert.equal(view.capacity, 34);
  assert.equal(view.rooms[0].capacity, 6);
  assert.equal(view.rooms[0].remaining, 5);
  assert.deepEqual(view.people.map(person => person.id), [4, 5, 6, 7]);
  const admitted = prepare(save, [4, 5, 6, 7], manual);
  assert.deepEqual(codec.parse(admitted.after).vault.rooms.find(room => room.type === "Geothermal").dwellers, [3, 4, 5, 6, 7]);
}

{
  const save = fixture("power", "living");
  rejectUnchanged(save, [], manual, /Select at least one/);
  rejectUnchanged(save, [1, 1], manual, /distinct/);
  rejectUnchanged(save, [99], manual, /unavailable/);
  rejectUnchanged(save, [1, 2, 3], manual, /chosen room/);
  rejectUnchanged(save, [1], {mode:"room", roomId:2}, /production room/);
  rejectUnchanged(save, [1], {}, /Choose a room/);
  rejectUnchanged(fixture("power"), [1], manual, /population capacity/);

  save.vault.emergencyData.active = true;
  rejectUnchanged(save, [1], manual, /vault incident/);
  save.vault.emergencyData.active = false;
  save.seasonId = "season";
  rejectUnchanged(save, [1], manual, /Normal vaults/);
  save.seasonId = "";
  save.vault.seasonId = "season";
  rejectUnchanged(save, [1], manual, /Normal vaults/);
  delete save.vault.seasonId;
  save.appVersion = "2.6.0";
  rejectUnchanged(save, [1], manual, /2\.7\.0/);
  save.appVersion = "2.7.0";

  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  power.power = false;
  rejectUnchanged(save, [1], manual, /production room/);
  power.power = true;
  power.dwellers = [1, 1];
  rejectUnchanged(save, [2], manual, /room occupant/);
  power.dwellers = [];
  save.dwellerSpawner.dwellersWaiting[1].dwellerId = 1;
  rejectUnchanged(save, [1], manual, /duplicate dweller reference/);
  save.dwellerSpawner.dwellersWaiting[1].dwellerId = 2;
  const malformed = codec.parse(codec.stringify(save).replace('"dwellerId":1', '"dwellerId":1.0'));
  rejectUnchanged(malformed, [1], manual, /unknown or duplicate/);
}

{
  const save = fixture("power", "living");
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  const living = save.vault.rooms.find(room => room.type === "LivingQuarters");
  power.dwellers = [1];
  power.deadDwellers = [2];
  living.children = [{dwellerID:3}];
  save.dwellers.dwellers[3].pregnant = true;
  save.dwellers.dwellers[4].savedRoom = power.deserializeID;
  save.dwellers.dwellers[5].equippedPet = {id:"pet"};
  save.dwellers.dwellers[6].health.healthValue = 0;
  assert.equal(inspect(save).people.length, 0);
  rejectUnchanged(save, [1, 2], manual, /unavailable/);
}

{
  const save = fixture("power", "living", "diner", "water");
  const [power, diner, water] = save.vault.rooms.filter(room => room.class === "Production");
  const living = save.vault.rooms.find(room => room.type === "LivingQuarters");
  water.power = false;
  power.dwellers.push(4);
  living.children = [{dwellerID:5}];
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(row => [2, 3, 7].includes(row.dwellerId));
  save.vault.wasteland.teams.push({dwellers:[6], actors:[]});
  save.dwellers.dwellers[6].pregnant = true;
  const values = [[10, 9], [10, 1], [4, 8]];
  values.forEach(([strength, agility], index) => {
    const {stats} = save.dwellers.dwellers[index].stats;
    stats[1].value = strength;
    stats[6].value = agility;
  });

  const before = codec.stringify(save);
  assert.deepEqual(inspectStaffing(save).people.map(({id, waiting}) => [id, waiting]), [[1, false], [2, true], [3, true]]);
  const plan = prepareStaffing(save);
  assert.equal(plan.admitted, 2);
  assert.deepEqual(plan.assignments.map(row => [row.id, row.roomId, row.score]), [
    [1, diner.deserializeID, 9], [2, power.deserializeID, 10], [3, diner.deserializeID, 8]
  ], "fill all three openings and maximize combined SPECIAL without moving the existing worker");
  const next = codec.parse(plan.after);
  assert.deepEqual(next.vault.rooms.find(room => room.type === "Geothermal").dwellers, [4, 2]);
  assert.deepEqual(next.dwellerSpawner.dwellersWaiting.map(row => row.dwellerId), [7]);
  assert.equal(codec.stringify(save), before, "planning never mutates the original");

  const single = prepareStaffing(save, power.deserializeID);
  assert.deepEqual(single.assignments.map(row => row.id), [1], "an unassigned resident wins a SPECIAL tie with a recruit");
  assert.equal(single.admitted, 0);
  assert.throws(() => prepareStaffing(save, water.deserializeID), /open worker slots/);
}

{
  const save = fixture("power");
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  assert.throws(() => prepareStaffing(save), /vault is full/);
  save.dwellerSpawner.dwellersWaiting.shift();
  const plan = prepareStaffing(save, power.deserializeID);
  assert.deepEqual(plan.assignments.map(row => row.id), [1], "unassigned residents do not require new places");
  assert.equal(plan.admitted, 0);
  assert.equal(codec.stringify(codec.parse(plan.after).dwellerSpawner.dwellersWaiting),
    codec.stringify(save.dwellerSpawner.dwellersWaiting));
}

console.log("PASS: selected entrance admissions and automatic staffing, optimal SPECIAL fitting, exact edits and capacity guards");
