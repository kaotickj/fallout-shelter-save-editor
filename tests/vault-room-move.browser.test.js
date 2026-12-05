"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const planner = require("../js/vault-plan.js");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const starter = read("presets/PlannerStarter.json");
const button = (page, name) => page.getByRole("button", {name, exact:true});
const roomOnMap = (page, id) => page.locator("#existing-room-grid").locator(`[data-existing-room="${id}"]`);
const roomSelect = page => page.locator("#existing-room-selected");
const review = page => page.locator("#existing-room-preview");

function fixture() {
  let layout = newVault.starterPlan(starter);
  for (const room of [
    {type:"power", row:0, col:10, size:2, level:2},
    {type:"power", row:1, col:6, size:1, level:2},
    {type:"living", row:2, col:6, size:1, level:1},
    {type:"storage", row:2, col:10, size:1, level:1}
  ]) {
    layout = planner.edit(layout, {action:"add", room});
  }
  const {save} = newVault.compile(starter, layout, {vaultNumber:"641", slot:3, date:new Date("2026-12-05T17:00:00Z")});
  const room = save.vault.rooms.find(room => room.type === "Geothermal" && room.row === 0);
  const dwellerId = save.dwellers.dwellers[0].serializeId;
  room.dwellers = [dwellerId];
  room.storage.resources.Energy = 3;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== dwellerId);
  save.syntheticPlannerMove = codec.parse('{"number":9007199254740995,"fraction":0.123456789012345678905}');
  return {filename:"SyntheticRoomMove.sav", bytes:encrypt(codec.stringify(save)), roomId:room.deserializeID};
}

function expectedMove(input, roomId, row, col) {
  const save = codec.parse(decrypt(input.bytes));
  const room = save.vault.rooms.find(entry => entry.deserializeID === roomId);
  assert.ok(room, "selected room ID exists in the original vault");
  assert.ok(row !== room.row || col !== room.col, "test destination differs from the source");
  const before = codec.stringify(save);
  const source = {row:room.row, col:room.col};
  room.row = row;
  room.col = col;
  return {before, source, after:codec.stringify(save)};
}

async function openRoomMove(page, input) {
  await page.locator("#sav_file").setInputFiles({name:input.filename, mimeType:"application/octet-stream", buffer:input.bytes});
  await page.waitForFunction(filename => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === filename && !session.loading;
  }, input.filename);
  await button(page, "Vault planner").click();
  if (!(await roomSelect(page).isVisible())) await button(page, "Edit existing vault").click();
  await roomSelect(page).waitFor();
}

async function selectRoom(page, id) {
  const option = roomSelect(page).locator(`option[value="${id}"], option[value="number:${id}"]`);
  await roomSelect(page).selectOption(await option.getAttribute("value"));
}

async function setDestination(page, row, col) {
  await page.locator("#existing-room-floor").fill(String(row + 1));
  await page.locator("#existing-room-column").fill(String(col + 1));
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), index:session.index, count:session.count};
  });
}

async function download(page, name, filename) {
  const pending = page.waitForEvent("download");
  await button(page, name).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function previewMove(page, row, col) {
  await setDestination(page, row, col);
  await button(page, "Preview room move").click();
  await review(page).waitFor();
}

async function applyRoomMoveAndDownload(page, input, id, row, col) {
  const expected = expectedMove(input, id, row, col);
  const before = await snapshot(page);
  assert.ok(before.json === expected.before, "the uploaded save is read without mutation");
  await selectRoom(page, id);
  await previewMove(page, row, col);
  const text = await review(page).innerText();
  assert.match(text, new RegExp(`floor ${expected.source.row + 1}\\b`, "i"));
  assert.match(text, new RegExp(`floor ${row + 1}\\b`, "i"));
  const previewed = await snapshot(page);
  assert.ok(previewed.json === before.json && previewed.index === before.index && previewed.count === before.count,
    "preparing a move leaves the working vault and history untouched");
  await button(page, "Apply room move").click();
  const after = await snapshot(page);
  assert.equal(after.count, before.count + 1, "the move adds one history entry");
  assert.ok(after.json === expected.after, "the working vault changes only the selected room coordinates");
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === expected.after, "the encrypted download matches the complete expected save");
  return bytes;
}

async function assertBlocked(page, input, row, col, reason) {
  await setDestination(page, row, col);
  await button(page, "Preview room move").click();
  await review(page).waitFor({state:"hidden"});
  const alert = page.locator("#existing-room-error");
  await alert.waitFor();
  assert.match(await alert.innerText(), reason);
  assert.equal(await button(page, "Apply room move").isVisible(), false);
  const clean = await snapshot(page);
  assert.ok(clean.json === codec.stringify(codec.parse(decrypt(input.bytes))), "a blocked move preserves the complete vault");
}

async function regression(page) {
  const input = fixture();
  await button(page, "Vault planner").click();
  await button(page, "Load starter layout").click();
  const originalPlan = await download(page, "Download plan", "vault-plan.json");

  await openRoomMove(page, input);
  assert.equal(await button(page, "Download plan").isVisible(), false);
  assert.equal(await roomOnMap(page, input.roomId).isVisible(), true);
  await roomOnMap(page, input.roomId).click();
  assert.equal(await page.locator("#existing-room-floor").inputValue(), "1");
  assert.equal(await page.locator("#existing-room-column").inputValue(), "11");
  await assertBlocked(page, input, 1, 9, /overlap|occupied/i);
  await assertBlocked(page, input, 3, 3, /rock|terrain/i);
  await assertBlocked(page, input, 1, 0, /merge|same type/i);
  await assertBlocked(page, input, 1, 18, /connect|reachable/i);

  await previewMove(page, 1, 10);
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "preview alone preserves the downloaded save bytes");
  await page.locator("#existing-room-column").fill("12");
  await review(page).waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply room move").isVisible(), false, "typing a new destination discards the prior preview");

  await page.setViewportSize({width:390, height:844});
  const exported = await applyRoomMoveAndDownload(page, input, input.roomId, 1, 10);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "existing layout fits the viewport");
  await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores the exact original download");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(exported), "Redo restores the exact edited download");

  await openRoomMove(page, {filename:"ReopenedRoomMove.sav", bytes:exported});
  await roomOnMap(page, input.roomId).click();
  assert.equal(await page.locator("#existing-room-floor").inputValue(), "2");
  assert.equal(await page.locator("#existing-room-column").inputValue(), "11");
  await button(page, "Blueprint").click();
  assert.ok((await download(page, "Download plan", "vault-plan.json")).equals(originalPlan), "editing an existing vault preserves the separate blueprint");
  const prior = await snapshot(page);
  const blank = codec.parse(decrypt(await download(page, "Download playable vault", "Vault1.sav")));
  assert.equal(blank.vault.VaultName, "001");
  assert.ok(!blank.vault.rooms.some(room => room.type === "Geothermal"), "New Vault exports the blueprint layout");
  assert.ok((await snapshot(page)).json === prior.json, "New Vault leaves the loaded save untouched");
}

module.exports = {openRoomMove, applyRoomMoveAndDownload};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: existing-vault room moves, layout guardrails, stale previews, exact encrypted export, Undo/Redo, and separate blueprints");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
