"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {assertBlocked, download, openRoomEdits} = require("./vault-room-edits.browser.test.js");
const {fixture:standardFixture, exportStandardRoomEdits} = require("./vault-seasonal-standard.browser.test.js");

const codec = new Function(fs.readFileSync(path.join(__dirname, "../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const actions = ["build", "move", "merge", "upgrade", "remove"];

function fixture(options = {}) {
  return standardFixture({vaultNumber:"659", ...options, vaultMode:"Survival"});
}

async function exportSurvivalStandard(page, input, action) {
  assert.equal(codec.parse(decrypt(input.bytes)).vault.VaultMode, "Survival");
  const result = await exportStandardRoomEdits(page, input, action);
  assert.equal(codec.parse(decrypt(result.bytes)).vault.VaultMode, "Survival");
  return result;
}

async function checkGuards(page, input) {
  await openRoomEdits(page, input);
  const action = page.locator("#existing-room-action");
  assert.equal(await action.locator('option[value="merge"]').isEnabled(), true);
  await action.selectOption("build");
  const choices = page.locator("#existing-room-type option");
  assert.equal(await choices.filter({hasText:"Diner"}).count(), 1);
  assert.equal(await choices.filter({hasText:"Ultracite Mine"}).count(), 0);

  const save = codec.parse(decrypt(input.bytes));
  const storage = save.vault.rooms.find(room => room.type === "Storage");
  save.vault.inventory.items = Array.from({length:11}, () => ({id:"BBGun", type:"Weapon"}));
  const full = {filename:"SurvivalFullStorage.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, full);
  await assertBlocked(page, full, {action:"remove", id:storage.deserializeID},
    /would leave 10 inventory slots for 11 stored items/i);

  const diner = save.vault.rooms.find(room => room.type === "Cafeteria");
  const {dwellerId} = save.dwellerSpawner.dwellersWaiting.shift();
  const dead = save.dwellers.dwellers.find(dweller => dweller.serializeId === dwellerId);
  Object.assign(dead.health, {healthValue:0, permaDeath:true});
  diner.deadDwellers.push(dwellerId);
  const casualty = {filename:"SurvivalCasualty.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, casualty);
  await assertBlocked(page, casualty, {action:"remove", id:diner.deserializeID}, /deceased|vacate/i);
  await exportSurvivalStandard(page, casualty, "upgrade");
}

async function checkEdit(page, input, action) {
  const result = await exportSurvivalStandard(page, input, action);
  for (const _ of result.ids) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores the original Survival file");
  for (const _ of result.ids) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact edited file");

  await openRoomEdits(page, {filename:"Reopened-" + input.filename, bytes:result.bytes});
  for (const id of result.ids) {
    assert.equal(await page.locator(`#existing-room-grid [data-existing-room="${id}"]`).count(), action === "remove" ? 0 : 1);
  }
}

async function regression(page) {
  const bytes = fixture();
  await checkGuards(page, {filename:"SurvivalChecks.sav", bytes});
  for (const action of actions) await checkEdit(page, {filename:`Survival-${action}.sav`, bytes}, action);

  await page.locator("#sav_file").setInputFiles({
    name:"ConflictingSurvival.sav", mimeType:"application/octet-stream", buffer:fixture({seasonId:"Enclave_26_10"})
  });
  await page.waitForFunction(() => angular.element(document.body).scope().fileName === "ConflictingSurvival.sav");
  await page.getByRole("button", {name:"Vault planner", exact:true}).click();
  const error = page.locator("#existing-room-error");
  await error.waitFor();
  assert.match(await error.innerText(), /Survival.*season/i);
  assert.equal(await page.locator("#existing-room-action").count(), 0);
}

module.exports = {fixture, exportSurvivalStandard};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: Survival room builds and edits, mode preservation, capacity and casualty guards, exact downloads and Undo/Redo");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
