"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const button = (page, name) => page.getByRole("button", {name, exact:true});
const preview = page => page.locator("#existing-room-preview");
const reviewButton = page => button(page, "Preview room upgrade");
const applyButton = page => button(page, "Apply room upgrade");

function fixture() {
  const starter = read("presets/PlannerStarter.json");
  let layout = newVault.starterPlan(starter);
  for (const room of [
    {type:"power", row:0, col:10, size:2, level:1},
    {type:"living", row:0, col:16, size:2, level:1},
    {type:"diner", row:1, col:6, size:1, level:3},
    {type:"storage", row:1, col:10, size:2, level:2},
    {type:"water", row:2, col:3, size:1, level:1},
    {type:"water", row:2, col:6, size:1, level:2}
  ]) {
    layout = planner.edit(layout, {action:"add", room});
  }
  const {save} = newVault.compile(starter, layout, {
    vaultNumber:"642", slot:3, date:new Date("2026-12-05T17:00:00Z")
  });
  const roomAt = (row, col) => save.vault.rooms.find(room => room.row === row && room.col === col);
  const power = roomAt(0, 10);
  const worker = save.dwellers.dwellers[0].serializeId;
  save.dwellers.dwellers[0].savedRoom = power.deserializeID;
  power.dwellers.push(worker);
  power.currentStateName = "Working";
  power.currentState = {taskId:11, notificationId:"-1"};
  power.storage.resources.Energy = 2.75;
  save.taskMgr.id = 11;
  save.taskMgr.tasks.push({id:11, paused:false, startTime:20, endTime:110, rescheduleToOldest:true});
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker);
  save.syntheticRoomUpgrades = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  const rooms = {
    power:power.deserializeID,
    living:roomAt(0, 16).deserializeID,
    maxLevel:roomAt(1, 6).deserializeID,
    storage:roomAt(1, 10).deserializeID,
    wouldMerge:roomAt(2, 3).deserializeID,
    entrance:save.vault.rooms.find(room => room.type === "Entrance").deserializeID
  };
  return {bytes:encrypt(codec.stringify(save)), rooms};
}

function expectedUpgrade(bytes, roomId) {
  const save = codec.parse(decrypt(bytes));
  const before = codec.stringify(save);
  const room = save.vault.rooms.find(room => room.deserializeID === roomId);
  assert.ok(room, "the test's selected room exists");
  const previousLevel = room.level;
  room.level += 1;
  return {before, after:codec.stringify(save), previousLevel, level:room.level};
}

async function openRoomUpgrades(page, input) {
  await page.locator("#sav_file").setInputFiles({
    name:input.filename, mimeType:"application/octet-stream", buffer:input.bytes
  });
  await page.waitForFunction(filename => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === filename && !session.loading;
  }, input.filename);
  await button(page, "Vault planner").click();
  const action = page.locator("#existing-room-action");
  if (!(await action.isVisible())) await button(page, "Edit existing vault").click();
  await action.selectOption("upgrade");
}

async function chooseRoom(page, id) {
  await page.locator("#existing-room-selected").selectOption("number:" + id);
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index};
  });
}

async function download(page, trigger, filename) {
  const pending = page.waitForEvent("download");
  await button(page, trigger).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function applyRoomUpgradeAndDownload(page, input, roomId) {
  await openRoomUpgrades(page, input);
  await chooseRoom(page, roomId);
  const expected = expectedUpgrade(input.bytes, roomId);
  const before = await snapshot(page);
  assert.ok(before.json === expected.before, "opening the vault preserves the full save");
  if (!(await reviewButton(page).isEnabled())) {
    const reason = await page.locator("#existing-room-workspace .help-block").innerText();
    assert.fail("the selected upgrade should be eligible. " + reason);
  }
  await reviewButton(page).click();
  await preview(page).waitFor();
  const detail = await preview(page).innerText();
  assert.match(detail, new RegExp(`level\\s+${expected.previousLevel}\\s*→\\s*(?:level\\s+)?${expected.level}\\b`, "i"));
  const previewed = await snapshot(page);
  assert.ok(previewed.json === before.json && previewed.count === before.count && previewed.index === before.index,
    "previewing an upgrade leaves the full save and history unchanged");
  await applyButton(page).click();
  const after = await snapshot(page);
  assert.equal(after.count, before.count + 1, "the upgrade creates one history step");
  assert.equal(after.index, before.index + 1, "the upgrade advances the current history step");
  assert.ok(after.json === expected.after, "the full save differs only in the selected room's upgrade");
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === expected.after, "the encrypted download contains the independently verified upgrade");
  return {bytes, level:expected.level};
}

async function assertBlocked(page, id, reason) {
  const before = await snapshot(page);
  await chooseRoom(page, id);
  assert.equal(await reviewButton(page).isEnabled(), false);
  assert.match(await page.locator("#existing-room-workspace .help-block").innerText(), reason);
  assert.equal(await applyButton(page).isVisible(), false);
  const after = await snapshot(page);
  assert.ok(after.json === before.json && after.index === before.index && after.count === before.count,
    "an ineligible upgrade leaves the full save and history unchanged");
}

async function regression(page) {
  const {bytes, rooms} = fixture();
  await button(page, "Vault planner").click();
  await button(page, "Load starter layout").click();
  const originalPlan = await download(page, "Download plan", "vault-plan.json");

  const input = {filename:"Upgrade-Checks.sav", bytes};
  await openRoomUpgrades(page, input);
  await assertBlocked(page, rooms.entrance, /upgrade.*support/i);
  await assertBlocked(page, rooms.maxLevel, /maximum upgrade level/i);
  await assertBlocked(page, rooms.wouldMerge, /would merge with an adjacent room/i);

  await chooseRoom(page, rooms.storage);
  await reviewButton(page).click();
  await preview(page).waitFor();
  const map = page.locator("#existing-room-grid");
  const placement = element => [element.style.gridRow, element.style.gridColumn];
  assert.deepEqual(await map.locator(".plan-move-overlay").evaluate(placement),
    await map.locator(`[data-existing-room="${rooms.storage}"]`).evaluate(placement),
    "upgrade preview highlights the selected room's current footprint");
  assert.ok((await download(page, "Save vault", input.filename)).equals(bytes),
    "previewing an upgrade leaves the encrypted download byte-for-byte unchanged");
  await chooseRoom(page, rooms.living);
  await preview(page).waitFor({state:"hidden"});
  assert.equal(await applyButton(page).isVisible(), false, "selecting a different room invalidates the preview");

  for (const type of ["power", "storage", "living"]) {
    const original = {filename:`Upgrade-${type}.sav`, bytes};
    const edited = await applyRoomUpgradeAndDownload(page, original, rooms[type]);
    await page.locator("#session-undo").click();
    assert.ok((await download(page, "Save vault", original.filename)).equals(bytes),
      "Undo restores the original encrypted bytes");
    await page.locator("#session-redo").click();
    assert.ok((await download(page, "Save vault", original.filename)).equals(edited.bytes),
      "Redo restores the exact edited bytes");

    await openRoomUpgrades(page, {filename:`Reopened-${type}.sav`, bytes:edited.bytes});
    const reopenedRoom = await map.locator(`[data-existing-room="${rooms[type]}"]`).getAttribute("aria-label");
    assert.match(reopenedRoom, new RegExp("level " + edited.level + "\\b"), "reimport shows the upgraded level");
    if (type === "storage") await assertBlocked(page, rooms.storage, /maximum upgrade level/i);
    if (type === "power") {
      const upgradedAgain = await applyRoomUpgradeAndDownload(page, {
        filename:"Upgrade-power-again.sav", bytes:edited.bytes
      }, rooms.power);
      assert.equal(upgradedAgain.level, 3);
      await assertBlocked(page, rooms.power, /maximum upgrade level/i);
    }
  }

  await page.setViewportSize({width:390, height:844});
  await chooseRoom(page, rooms.living);
  await reviewButton(page).click();
  await preview(page).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the upgrade preview fits a narrow screen");
  await button(page, "Blueprint").click();
  assert.ok((await download(page, "Download plan", "vault-plan.json")).equals(originalPlan),
    "existing-vault upgrades leave the separate blueprint byte-for-byte unchanged");

  const incident = codec.parse(decrypt(bytes));
  incident.vault.emergencyData.active = true;
  await openRoomUpgrades(page, {filename:"Upgrade-Incident.sav", bytes:encrypt(codec.stringify(incident))});
  await assertBlocked(page, rooms.storage, /resolve the vault incident/i);
}

module.exports = {applyRoomUpgradeAndDownload};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: existing-vault upgrades, disabled merge and max-level cases, exact encrypted exports and Undo/Redo");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
