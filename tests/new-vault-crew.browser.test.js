"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {decrypt} = require("./admission.browser.test.js");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const control = (page, name) => page.locator("#plan-" + name);
const dweller = (page, id) => control(page, "starting-dweller-" + id);
const place = (type, savedType, row, col, size, level, workers = [], roomClass = "Production") =>
  ({type, savedType, row, col, size, level, workers, roomClass});

const fixtures = {
  production: [
    place("reactor", "Energy2", 0, 10, 2, 3, [1, 2]),
    place("living", "LivingQuarters", 0, 16, 1, 1, [], "Facility"),
    place("garden", "Hydroponic", 0, 19, 1, 2, [3]),
    place("purification", "Water2", 1, 6, 1, 1, [4]),
    place("bottler", "NukaCola", 1, 10, 1, 1, [6])
  ],
  consumables: [
    place("power", "Geothermal", 0, 10, 2, 3, [1, 2]),
    place("living", "LivingQuarters", 0, 16, 1, 1, [], "Facility"),
    place("medbay", "MedBay", 1, 10, 2, 2, [5], "Consumable"),
    place("science", "ScienceLab", 2, 10, 1, 2, [7], "Consumable")
  ]
};

async function addRoom(page, room) {
  await control(page, "type").selectOption(room.type);
  for (const [field, value] of [["row", room.row + 1], ["col", room.col + 1], ["size", room.size], ["level", room.level]]) {
    const input = control(page, field);
    if (await input.isEnabled()) await input.fill(String(value));
    else assert.equal(await input.inputValue(), String(value), "the fixed plan field has the expected value");
  }
  await control(page, "add").click();
  return Number(await control(page, "selected").inputValue());
}

async function download(page, button, filename) {
  const pending = page.waitForEvent("download");
  await control(page, button).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

function verify(bytes, fixture, vaultNumber, mode) {
  const save = codec.parse(decrypt(bytes));
  const base = codec.parse(read("presets/PlannerStarter.json"));
  const rooms = save.vault.rooms;
  assert.equal(save.vault.VaultName, vaultNumber);
  assert.equal(save.vault.VaultMode, mode);
  assert.equal(save.seasonId, "");
  assert.ok(!save.vault.seasonId, "the playable export is nonseasonal");
  assert.deepEqual(rooms.slice(0, base.vault.rooms.length), base.vault.rooms);
  assert.equal(rooms.length, base.vault.rooms.length + fixture.length);
  assert.equal(new Set(rooms.map(room => room.deserializeID)).size, rooms.length);
  const assigned = new Set(fixture.flatMap(placement => placement.workers));
  for (const placement of fixture) {
    const room = rooms.find(entry => entry.row === placement.row && entry.col === placement.col);
    assert.ok(room, "the requested native footprint exists");
    assert.deepEqual([room.type, room.class, room.mergeLevel, room.level],
      [placement.savedType, placement.roomClass, placement.size, placement.level]);
    assert.deepEqual(room.dwellers, placement.workers);
    assert.equal(room.power, true);
    assert.deepEqual(room.currentState, {});
    assert.equal(room.currentStateName, "Idle");
  }
  assert.deepEqual(save.dwellerSpawner.dwellersWaiting,
    base.dwellerSpawner.dwellersWaiting.filter(entry => !assigned.has(entry.dwellerId)));
  assert.deepEqual(save.dwellers, base.dwellers);
  assert.deepEqual(save.taskMgr, base.taskMgr);
  assert.deepEqual(save.vault.storage, base.vault.storage);
  assert.deepEqual(save.vault.rocks, base.vault.rocks);
  assert.deepEqual(save.unlockableMgr, base.unlockableMgr);
}

async function draftFixture(page, name, vaultNumber, mode) {
  if (!(await control(page, "load-starter").isVisible()))
    await page.getByRole("button", {name:"New Vault", exact:true}).click();
  await control(page, "load-starter").click();
  await control(page, "playable-mode").selectOption(mode);
  const fixture = fixtures[name];
  const ids = {};
  for (const room of fixture) ids[room.type] = await addRoom(page, room);
  for (const room of fixture) {
    for (const worker of room.workers) await dweller(page, worker).selectOption(String(ids[room.type]));
  }
  await control(page, "vault-number").fill(vaultNumber);
  await control(page, "vault-slot").selectOption("3");
  return ids;
}

async function exportFixture(page, name, vaultNumber, mode = "Normal") {
  const ids = await draftFixture(page, name, vaultNumber, mode);
  const bytes = await download(page, "playable", "Vault3.sav");
  verify(bytes, fixtures[name], vaultNumber, mode);
  return {bytes, ids};
}

function exportSurvivalFixture(page, vaultNumber = "644") {
  return exportFixture(page, "production", vaultNumber, "Survival");
}

async function regression(page) {
  await page.getByRole("button", {name:"New Vault", exact:true}).click();
  assert.equal(await control(page, "playable-mode").inputValue(), "Normal", "New Vault starts in Normal mode");
  const {bytes:normal} = await exportFixture(page, "production", "642");
  const {ids} = await exportFixture(page, "consumables", "643");
  const science = String(ids.science);
  const crewSummary = control(page, "crew-summary");
  assert.match(await crewSummary.innerText(), /4 assigned · 3 waiting.*8 vault capacity/);

  await dweller(page, 3).selectOption(science);
  assert.match(await crewSummary.innerText(), /5 assigned/);
  assert.equal(await dweller(page, 4).locator(`option[value="${science}"]`).evaluate(option => option.disabled), true,
    "a single-width work room has two slots");
  await control(page, "undo").click();
  assert.equal(await dweller(page, 3).inputValue(), "");
  assert.equal(await dweller(page, 7).inputValue(), science);

  await control(page, "selected").selectOption(science);
  await control(page, "remove").click();
  assert.equal(await dweller(page, 7).inputValue(), "", "removing a room returns its worker to the waiting draft");
  assert.equal(await addRoom(page, place("diner", "Cafeteria", 2, 10, 1, 2)), ids.science);
  assert.equal(await dweller(page, 7).inputValue(), "", "a reused plan ID does not inherit a worker");
  await control(page, "undo").click();
  await control(page, "undo").click();
  assert.equal(await dweller(page, 7).inputValue(), science, "Undo restores the original room and its worker");

  await control(page, "selected").selectOption(String(ids.living));
  await control(page, "remove").click();
  await control(page, "playable").click();
  assert.match(await control(page, "playable-status").innerText(), /Add Living Quarters/i,
    "the compiler blocks a vault with too few places");
  await control(page, "undo").click();
  assert.match(await crewSummary.innerText(), /4 assigned · 3 waiting/);

  const blueprint = JSON.parse((await download(page, "download", "vault-plan.json")).toString());
  assert.deepEqual(Object.keys(blueprint), ["schema", "rooms"], "blueprints remain portable layout files");

  const extra = await addRoom(page, place("medbay", "MedBay", 1, 16, 1, 1));
  await dweller(page, 3).selectOption(String(extra));
  await control(page, "level").fill("2");
  await control(page, "apply-level").click();
  await control(page, "selected").selectOption(String(ids.medbay));
  await control(page, "other").selectOption(String(extra));
  await control(page, "merge").click();
  assert.equal(await dweller(page, 3).inputValue(), String(ids.medbay), "merging transfers the second room's worker");
  assert.equal(await dweller(page, 5).inputValue(), String(ids.medbay), "the retained room keeps its worker");
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "all assignment controls fit a narrow screen");
  return normal;
}

async function sessionSnapshot(page) {
  return page.evaluate(() => {
    const {fileName, save, session} = angular.element(document.body).scope();
    return {fileName, json:saveJSON.stringify(save), count:session.count, index:session.index};
  });
}

async function survivalRegression(page, source) {
  await page.locator("#sav_file").setInputFiles({
    name:"Source.sav", mimeType:"application/octet-stream", buffer:source
  });
  await page.waitForFunction(() => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === "Source.sav" && !session.loading;
  });
  const original = await sessionSnapshot(page);
  await page.getByRole("button", {name:"New Vault", exact:true}).click();
  const mode = control(page, "playable-mode");
  const ids = await draftFixture(page, "production", "644", "Normal");
  const blueprint = await download(page, "download", "vault-plan.json");

  await mode.selectOption("Survival");
  const crewSummary = control(page, "crew-summary");
  assert.match(await crewSummary.innerText(), /5 assigned · 2 waiting.*8 vault capacity/);
  assert.equal(await dweller(page, 3).inputValue(), String(ids.garden));
  assert.equal(await dweller(page, 5).inputValue(), "");
  const bytes = await download(page, "playable", "Vault3.sav");
  verify(bytes, fixtures.production, "644", "Survival");
  assert.match(await control(page, "playable-status").innerText(), /Survival/);
  assert.deepEqual(await sessionSnapshot(page), original, "New Vault keeps the imported vault and its edit history");
  assert.ok((await download(page, "download", "vault-plan.json")).equals(blueprint), "the blueprint excludes vault mode and crew");

  await dweller(page, 5).selectOption(String(ids.garden));
  assert.equal(await dweller(page, 7).locator(`option[value="${ids.garden}"]`).evaluate(option => option.disabled), true,
    "a full Survival workroom has no slot for another dweller");
  await control(page, "undo").click();
  assert.equal(await dweller(page, 5).inputValue(), "");
  assert.equal(await mode.inputValue(), "Survival");

  // Remove the Garden first so connectivity cannot mask the capacity check.
  for (const room of [ids.garden, ids.living]) {
    await control(page, "selected").selectOption(String(room));
    await control(page, "remove").click();
  }
  await control(page, "playable").click();
  assert.match(await control(page, "playable-status").innerText(), /Vault not exported:.*Add Living Quarters/i);
  await control(page, "undo").click();
  await control(page, "undo").click();

  await mode.selectOption("Normal");
  const normal = await download(page, "playable", "Vault3.sav");
  verify(normal, fixtures.production, "644", "Normal");
  assert.deepEqual(await sessionSnapshot(page), original);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}

module.exports = {addRoom, exportFixture, exportSurvivalFixture};

if (require.main === module) {
  withBrowser(async page => {
    const source = await regression(page);
    await survivalRegression(page, source);
  }).then(() => {
    console.log("PASS: playable Normal and Survival exports, starting assignments, capacity, Undo and blueprint and session isolation");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
