"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const planner = require("../js/vault-plan.js");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const {codec, overseer} = new Function(read("js/save-json.js") + "\n" + read("js/overseer-ops.js") +
  "\nreturn {codec:saveJSON, overseer:overseerOps};")();
const admission = require("../js/dweller-admission.js")(codec, overseer);
const crew = require("../js/new-vault-assignments.js")(admission);
const newVault = require("../js/new-vault.js")(planner, codec, crew);
const starterText = read("presets/PlannerStarter.json");
const starter = newVault.starterPlan(starterText);
const options = {vaultNumber:"369", slot:3, date:new Date("2026-12-05T17:00:00Z")};

function add(plan, type, row, col, size = 1, level = 1) {
  return planner.edit(plan, {action:"add", room:{type, row, col, size, level}});
}

let plan = add(starter, "water", 2, 10);
plan = add(plan, "power", 0, 10, 2, 2);
plan = add(plan, "living", 0, 16);
plan = add(plan, "diner", 1, 10);
const id = type => plan.rooms.find(room => room.type === type).id;
const roomNamed = (save, type) => save.vault.rooms.find(room => room.type === type);
const assign = (dwellerId, roomType) => ({dwellerId, roomId:id(roomType)});
const normal = (assignments, draft = plan, text = starterText) => newVault.compile(text, draft, {...options, assignments}).save;
const survival = (assignments, draft = plan, text = starterText) =>
  newVault.compile(text, draft, {...options, mode:"Survival", assignments}).save;

const draft = planner.decode(JSON.stringify(plan));
const view = newVault.assignmentOptions(starterText, plan);
assert.deepEqual([view.population, view.capacity, view.remaining], [0, 8, 8]);
assert.deepEqual(view.people.map(person => person.id), [1, 2, 3, 4, 5, 6, 7]);
assert.ok(view.people.every(person => person.name.endsWith(" Starter") && person.stats.Strength >= 1));
assert.deepEqual(view.rooms.map(room => [room.id, room.stat, room.remaining]), [
  [id("power"), "Strength", 4], [id("diner"), "Agility", 2], [id("water"), "Perception", 2]
]);
assert.ok(!view.rooms.some(room => room.id === id("living")));
assert.deepEqual(newVault.assignmentOptions(starterText, plan, {mode:"Survival"}), view);
assert.throws(() => newVault.assignmentOptions(starterText, plan, {mode:"Experimental"}), /Choose Normal or Survival/);

const defaultSave = normal([]);
assert.notEqual(id("water"), roomNamed(defaultSave, "WaterPlant").deserializeID, "draft and saved IDs must differ in the fixture");
const expected = codec.parse(codec.stringify(defaultSave));
expected.dwellerSpawner.dwellersWaiting = expected.dwellerSpawner.dwellersWaiting.filter(entry => ![1, 3, 4, 5].includes(entry.dwellerId));
roomNamed(expected, "Geothermal").dwellers.push(1, 3);
roomNamed(expected, "Cafeteria").dwellers.push(4);
roomNamed(expected, "WaterPlant").dwellers.push(5);
const assignments = [assign(5, "water"), assign(3, "power"), assign(4, "diner"), assign(1, "power")];
const assigned = normal(assignments);
assert.equal(codec.stringify(assigned), codec.stringify(expected), "only room rosters and the waiting queue change");
assert.deepEqual(plan, draft, "layout is unchanged by assignment export");
assert.deepEqual(assignments, [assign(5, "water"), assign(3, "power"), assign(4, "diner"), assign(1, "power")]);
assert.deepEqual(normal().dwellerSpawner.dwellersWaiting.map(entry => entry.dwellerId), [1, 2, 3, 4, 5, 6, 7]);
const fullRoster = [1, 2, 3, 4].map(id => assign(id, "power")).concat([assign(5, "diner"), assign(6, "water"), assign(7, "water")]);
assert.deepEqual(normal(fullRoster).dwellerSpawner.dwellersWaiting, []);

const expectedSurvival = codec.parse(codec.stringify(expected));
expectedSurvival.vault.VaultMode = "Survival";
const survivalSave = survival(assignments);
assert.equal(codec.stringify(survivalSave), codec.stringify(expectedSurvival));
assert.deepEqual(survival(fullRoster).dwellerSpawner.dwellersWaiting, []);
assert.throws(() => survival([assign(1, "power"), assign(1, "water")]), /at most one room/);
assert.throws(() => survival([assign(1, "water"), assign(2, "water"), assign(3, "water")]), /worker slots/);
assert.throws(() => survival([assign(1, "power")], planner.edit(plan, {action:"remove", id:id("living")})), /Living Quarters/);
assert.throws(() => admission.inspect(survivalSave), /Normal vaults/);

assert.throws(() => normal([assign(1, "power"), assign(1, "water")]), /at most one room/);
assert.throws(() => normal([assign(55, "water")]), /waiting at the entrance/);
assert.throws(() => normal([{dwellerId:"1", roomId:id("water")}]), /waiting at the entrance/);
assert.throws(() => normal([assign(1, "living")]), /eligible production room/);
assert.throws(() => normal([{dwellerId:2, roomId:99}]), /eligible production room/);
assert.throws(() => normal([assign(1, "water"), assign(2, "water"), assign(3, "water")]), /worker slots/);
assert.throws(() => normal([assign(1, "power")], planner.edit(plan, {action:"remove", id:id("living")})), /Living Quarters/);
assert.throws(() => normal(null), /starting dweller assignments/i);
const modifiedStarter = codec.parse(starterText);
modifiedStarter.dwellerSpawner.dwellersWaiting[0].newDweller = false;
assert.throws(() => normal([assign(1, "power")], plan, codec.stringify(modifiedStarter)), /waiting at the entrance/);
const casualty = codec.parse(starterText);
casualty.dwellers.dwellers[0].health.permaDeath = true;
assert.throws(() => survival([assign(1, "power")], plan, codec.stringify(casualty)), /waiting at the entrance/);

let medical = add(starter, "living", 0, 10);
medical = add(medical, "medbay", 1, 10, 2, 2);
medical = add(medical, "science", 2, 10, 1, 3);
const medicalOptions = newVault.assignmentOptions(starterText, medical);
assert.deepEqual(medicalOptions.rooms.map(room => [room.stat, room.capacity]), [["Intelligence", 4], ["Intelligence", 2]]);
const medicalSave = normal([{dwellerId:5, roomId:medicalOptions.rooms[0].id}, {dwellerId:7, roomId:medicalOptions.rooms[1].id}], medical);
assert.deepEqual(roomNamed(medicalSave, "MedBay").dwellers, [5]);
assert.deepEqual(roomNamed(medicalSave, "ScienceLab").dwellers, [7]);
medicalSave.vault.VaultMode = "Survival";
const survivalMedical = survival([{dwellerId:5, roomId:medicalOptions.rooms[0].id}, {dwellerId:7, roomId:medicalOptions.rooms[1].id}], medical);
assert.equal(codec.stringify(survivalMedical), codec.stringify(medicalSave));

const training = add(plan, "weight", 1, 13, 2, 2);
const trainingId = training.rooms.find(room => room.type === "weight").id;
assert.deepEqual(newVault.assignmentOptions(starterText, training).rooms, view.rooms);
assert.throws(() => normal([{dwellerId:1, roomId:trainingId}], training), /eligible production room/);

const workshop = add(plan, "weapon", 1, 13, 3);
const workshopId = workshop.rooms.find(room => room.type === "weapon").id;
assert.deepEqual(newVault.assignmentOptions(starterText, workshop).rooms, view.rooms);
assert.throws(() => normal([{dwellerId:1, roomId:workshopId}], workshop), /eligible production room/);

const office = add(plan, "overseer", 1, 13, 2);
const officeId = office.rooms.find(room => room.type === "overseer").id;
assert.deepEqual(newVault.assignmentOptions(starterText, office).rooms, view.rooms);
assert.throws(() => normal([{dwellerId:1, roomId:officeId}], office), /eligible production room/);

console.log("PASS: Normal and Survival starting crew, exact room rosters and queue, worker and population limits");
