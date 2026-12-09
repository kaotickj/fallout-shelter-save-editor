"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {addRoom} = require("./new-vault-crew.browser.test.js");
const {assertBlocked, download, openRoomEdits, setEdit, snapshot} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const starter = read("presets/PlannerStarter.json");
const button = (page, name) => page.getByRole("button", {name, exact:true});
const control = (page, name) => page.locator("#plan-" + name);
const controls = [
  {type:"power", savedType:"Geothermal", roomClass:"Production", row:0, col:10, size:2, level:3},
  {type:"living", savedType:"LivingQuarters", roomClass:"Facility", row:0, col:16, size:1, level:1}
];
const training = [
  ["weight", "Gym", "Weight room", "Strength", 0, 19, 2, 3],
  ["armory", "Armory", "Armory", "Perception", 1, 6, 1, 1],
  ["fitness", "SuperRoom2", "Fitness room", "Endurance", 1, 10, 3, 2],
  ["lounge", "Bar", "Lounge", "Charisma", 1, 19, 2, 1],
  ["classroom", "Classroom", "Classroom", "Intelligence", 2, 0, 3, 3],
  ["athletics", "Dojo", "Athletics room", "Agility", 2, 10, 2, 1],
  ["game", "Casino", "Game room", "Luck", 2, 16, 1, 2]
].map(([type, savedType, name, stat, row, col, size, level]) =>
  ({type, savedType, name, stat, row, col, size, level, roomClass:"Training"}));
const build = (room, changes = {}) => ({action:"build", ...room, ...changes});
const optionLabel = room => room.stat ? `${room.name} (${room.stat})` : room.name;

function appendExpected(save, room, dwellers = []) {
  const id = ++save.constructMgr.roomDeserializeID;
  const record = {
    emergencyDone:false, type:room.savedType, class:room.roomClass, mergeLevel:room.size, row:room.row, col:room.col,
    power:true, roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level:room.level,
    dwellers, deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:id,
    assignedDecoration:"", roomVisibility:false, roomOutline:false
  };
  if (room.roomClass === "Training") {
    record.slots = [];
    record.dwellerWithPendingCompleteTraining = [];
  } else if (room.roomClass === "Crafting") {
    record.IngredientItemIds = [];
    record.CraftingItemId = null;
    record.CompletedTime = 0;
  } else if (room.roomClass === "Production" || room.roomClass === "Consumable") {
    const zeros = Object.fromEntries(Object.keys(save.vault.storage.resources).map(name => [name, 0]));
    record.storage = {resources:zeros, bonus:zeros};
    record.numberOfProductionCycle = 0;
    record.ExperienceRewardIsDirty = false;
  } else if (room.type === "living") {
    record.partners = [];
    record.children = [];
  } else if (room.type === "radio") {
    record.newDwellerReady = false;
    record.onlyIncreaseHappiness = false;
  }
  save.vault.rooms.push(record);
  return id;
}

async function exportNewVault(page, vaultNumber, checkGuards = false, rooms = training) {
  if (!(await control(page, "load-starter").isVisible())) await button(page, "Vault planner").click();
  await control(page, "load-starter").click();
  if (checkGuards) {
    const weight = training[0];
    await addRoom(page, {...weight, col:0, size:1});
    assert.match(await control(page, "warning-list").innerText(), /reserved terrain/i);
    await button(page, "Download playable vault").click();
    assert.match(await control(page, "playable-status").innerText(), /reserved terrain/i);
    await control(page, "undo").click();
  }
  const ids = {};
  for (const room of [...controls, ...rooms]) {
    if (room.name) assert.equal(await control(page, "type").locator(`option[value="${room.type}"]`).textContent(), optionLabel(room));
    ids[room.type] = await addRoom(page, room);
    assert.match(await control(page, "status").innerText(), /room added/i);
  }
  assert.equal(await control(page, "warning-summary").innerText(), "No layout blockers.");
  const expected = codec.parse(starter);
  const worker = expected.dwellerSpawner.dwellersWaiting[0].dwellerId;
  await control(page, "starting-dweller-" + worker).selectOption(String(ids.power));
  await control(page, "vault-number").fill(vaultNumber);
  await control(page, "vault-slot").selectOption("3");
  const bytes = await download(page, "Download playable vault", "Vault3.sav");
  const json = decrypt(bytes);
  const exported = codec.parse(json);

  expected.vault.VaultName = vaultNumber;
  expected.dwellerSpawner.dwellersWaiting = expected.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker);
  const additions = [...controls, ...rooms].sort((a, b) => a.row - b.row || a.col - b.col);
  for (const room of additions) appendExpected(expected, room, room.type === "power" ? [worker] : []);
  const shift = codec.exactInteger(exported.timeMgr, "timeSaveDate") - codec.exactInteger(expected.timeMgr, "timeSaveDate");
  for (const [record, key] of [
    [expected.timeMgr, "timeSaveDate"], [expected.timeMgr, "timeGameBegin"],
    [expected.vault.emergencyData, "lastWaveTime"], [expected.StatsWindow.vaultData, "measuringSince"]
  ]) codec.setInteger(record, key, codec.exactInteger(record, key) + shift);
  assert.ok(json === codec.stringify(expected),
    "the new-vault download has the exact room records, checked-in starter controls and requested starting crew");
  return bytes;
}

async function exportExistingVault(page, input, rooms = training) {
  await openRoomEdits(page, input);
  const expected = codec.parse(decrypt(input.bytes));
  const ids = [];
  for (const room of rooms) {
    const before = await snapshot(page);
    assert.ok(before.json === codec.stringify(expected), "the working save matches the expected state");
    await setEdit(page, build(room));
    assert.equal(await page.locator("#existing-room-type option:checked").textContent(), optionLabel(room));
    await button(page, "Preview room build").click();
    const review = page.locator("#existing-room-preview");
    await review.waitFor();
    assert.match(await review.innerText(), new RegExp(`Build ${room.name}\\s+Floor ${room.row + 1}, column ${room.col + 1} · level ${room.level} / size ${room.size}`));
    const previewed = await snapshot(page);
    assert.ok(previewed.json === before.json && previewed.index === before.index && previewed.count === before.count,
      "build preview preserves the exact working save and history");
    await button(page, "Apply room build").click();
    ids.push(appendExpected(expected, room));
    const after = await snapshot(page);
    assert.equal(after.count, before.count + 1, "each room build adds one history step");
    assert.ok(after.json === codec.stringify(expected), "the only changes are the room record and allocated ID");
  }
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === codec.stringify(expected), "the encrypted download matches the exact expected save");
  return {bytes, ids};
}

function fixture() {
  const plan = controls.reduce((layout, room) => planner.edit(layout, {action:"add", room}), newVault.starterPlan(starter));
  const {save} = newVault.compile(starter, plan, {vaultNumber:"645", slot:3, date:new Date("2026-12-05T17:00:00Z")});
  save.syntheticTrainingRoomBuilds = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  return encrypt(codec.stringify(save));
}

async function regression(page) {
  await exportNewVault(page, "646", true);
  const bytes = fixture();
  const input = {filename:"TrainingRoomBuilds.sav", bytes};
  await openRoomEdits(page, input);
  await assertBlocked(page, input, build(training[0], {col:0}), /reserved terrain/i);
  await assertBlocked(page, input, build(training[0], {col:10}), /overlap/i);
  await assertBlocked(page, input, build(training[2], {col:22}), /beyond the vault grid/i);
  await assertBlocked(page, input, build(training[6], {col:19}), /connect/i);

  const result = await exportExistingVault(page, input);
  for (const _ of training) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(bytes), "Undo restores the exact encrypted original");
  for (const _ of training) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact edited download");

  const reopened = {filename:"ReopenedTrainingRoomBuilds.sav", bytes:result.bytes};
  await openRoomEdits(page, reopened);
  for (const [index, id] of result.ids.entries()) {
    const {name, row, col, size, level} = training[index];
    const item = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
    assert.equal(await item.getAttribute("aria-label"), `${name} · Floor ${row + 1}, column ${col + 1} · level ${level} / size ${size}`);
  }
  await assertBlocked(page, reopened, build(training[6], {col:19}), /touch a room it can merge/i);
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the training room catalog fits a narrow screen");
}

module.exports = {fixture, exportNewVault, exportExistingVault};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: seven SPECIAL training builds in both planner modes, exact encrypted downloads, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
