"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const overseerCatalog = new Function(read("js/overseer-catalog.js") + "\nreturn overseerCatalog;")();
const catalog = require("../js/dweller-batch-catalog.js").choices(overseerCatalog);
const {prepare} = require("../js/dweller-batch.js")(codec);

function fixture() {
  const save = codec.parse(read("presets/PlannerStarter.json"));
  save.dwellerSpawner.dwellersWaiting = [];
  codec.setInteger(save.timeMgr, "timeSaveDate", 638790000000000123n);
  return save;
}

function expectRejected(save, ids, fields, message) {
  const before = codec.stringify(save);
  assert.throws(() => prepare(save, ids, fields, catalog), message);
  assert.equal(codec.stringify(save), before, "a blocked batch must leave the entire input intact");
}

{
  const save = fixture();
  const first = save.dwellers.dwellers[0];
  first.equipedOutfit.hasBeenAssigned = true;
  first.equipedWeapon.hasRandonWeaponBeenAssigned = true;
  const before = codec.stringify(save);
  const prepared = prepare(save, [1, 2], {surname:"  Test-Surname  ", level:3, outfit:"LabCoat", weapon:"032Pistol"}, catalog);
  assert.equal(prepared.before, before);
  assert.equal(codec.stringify(save), before);
  assert.deepEqual(prepared.rows.map(row => [row.id, row.changes.length]), [[1, 4], [2, 4]]);

  const expected = codec.parse(before);
  for (const row of expected.dwellers.dwellers.slice(0, 2)) {
    row.lastName = "Test-Surname";
    row.experience.currentLevel = 3;
    row.experience.experienceValue = 16200;
    row.equipedOutfit.id = "LabCoat";
    row.equipedWeapon.id = "032Pistol";
  }
  assert.equal(prepared.after, codec.stringify(expected), "only requested fields and their required XP value should change");

  const second = prepare(codec.parse(prepared.after), [1], {level:5}, catalog);
  const repeat = codec.parse(second.after).dwellers.dwellers[0];
  assert.equal(repeat.experience.currentLevel, 5);
  assert.equal(repeat.experience.experienceValue, 40500);
  assert.equal(repeat.health.lastLevelUpdated, 1, "the game must apply health growth on its next load");
  expectRejected(codec.parse(second.after), [1], {level:4}, /high as the current level/i);
  expectRejected(codec.parse(second.after), [1], {level:51}, /whole level/i);
}

expectRejected(fixture(), [2, 1], {surname:"Guarded", outfit:"WeddingDress"}, /outfit is unavailable/i);
const roundedId = codec.parse(codec.stringify(fixture()).replace('"serializeId":2,', '"serializeId":2.000000000000000001,'));
expectRejected(roundedId, [1, 2], {surname:"Guarded"}, /invalid dweller ID/i);
assert.deepEqual(catalog.outfits.find(item => item.id === "BusinessSuit").genders, [2]);
assert.deepEqual(catalog.outfits.find(item => item.id === "LabCoat").genders, [1, 2]);
assert.ok(!catalog.outfits.some(item => item.id === "AlienSpaceSuitEnemy"));
assert.ok(catalog.weapons.some(item => item.id === "Fist"));
assert.ok(!catalog.weapons.some(item => item.id === "PoliceBaton"));

{
  const older = fixture();
  older.appVersion = " 2.5.0";
  expectRejected(older, [1], {level:2}, /2\.7\.0/);
  expectRejected(older, [1], {weapon:"032Pistol"}, /2\.7\.0/);
  assert.equal(codec.parse(prepare(older, [1], {surname:"Test-Surname"}, catalog).after).dwellers.dwellers[0].lastName, "Test-Surname");
}

for (const edit of [
  row => { row.experience.needLvUp = true; },
  row => { row.experience.experienceValue = 3601; },
  row => { row.experience.wastelandExperience = 20; },
  row => { row.pendingExperienceReward = 10; }
]) {
  const save = fixture();
  edit(save.dwellers.dwellers[1]);
  expectRejected(save, [1, 2], {surname:"Guarded", level:3}, /pending experience or level-up/i);
}

for (const excludeSecond of [
  save => { save.dwellers.dwellers[2].serializeId = 2; },
  save => { save.dwellerSpawner.dwellersWaiting.push({charType:"Dweller", dwellerId:2}); },
  save => { save.vault.rooms.push({type:"LivingQuarters", children:[{dwellerID:2}]}); },
  save => { save.vault.wasteland.teams.push({dwellers:[2], actors:[]}); }
]) {
  const save = fixture();
  excludeSecond(save);
  expectRejected(save, [1, 2], {surname:"Guarded"}, /dweller #2 is unavailable/i);
}

{
  const save = fixture();
  delete save.dwellers.dwellers[0].equipedWeapon;
  const prepared = prepare(save, [1], {weapon:"032Pistol"}, catalog);
  assert.deepEqual(codec.parse(prepared.after).dwellers.dwellers[0].equipedWeapon,
    {id:"032Pistol", type:"Weapon", hasBeenAssigned:false, hasRandonWeaponBeenAssigned:false});
}

console.log("PASS: exact atomic batch edits, level and XP rules, gear compatibility, and resident eligibility");
