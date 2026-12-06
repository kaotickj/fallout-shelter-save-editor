"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {codec, fixture} = require("./activity-timer.test.js");

async function upload(page, name, bytes) {
  await page.locator("#sav_file").setInputFiles({name, mimeType: "application/octet-stream", buffer: bytes});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, name);
  await page.getByRole("button", {name: "Management", exact: true}).click();
  await page.locator("#activity-timers").waitFor();
}

async function download(page, name) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", {name: "Save vault", exact: true}).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function review(page, label, percent) {
  const select = page.locator("#activity-timer-slot");
  const option = select.getByRole("option", {name: label});
  await select.selectOption(await option.getAttribute("value"));
  await page.locator("#activity-timer-percent").fill(percent);
  await page.getByRole("button", {name: "Preview timer", exact: true}).click();
  const preview = page.locator("#activity-timer-preview");
  await preview.waitFor();
  return preview;
}

async function apply(page) {
  await page.getByRole("button", {name: "Apply timer change", exact: true}).click();
  await page.locator("#activity-timer-status").getByText(/Timer updated/).waitFor();
}

withBrowser(async page => {
  const {save, filename, workshop, trainee} = fixture();
  const before = codec.stringify(save);
  const bytes = encrypt(before);
  await upload(page, filename, bytes);

  const draft = await review(page, /BBGun/, "25");
  assert.match(await draft.innerText(), /99.02% → 25.00% remaining/);
  assert.match(await draft.innerText(), /1,295.25 base recipe seconds/);
  assert.deepEqual(await download(page, filename), bytes, "preview keeps the imported export byte-for-byte");
  await apply(page);

  const afterCraft = codec.parse(before);
  afterCraft.vault.rooms.find(room => room.deserializeID === workshop.deserializeID).CompletedTime = 1295.25;
  assert.equal(decrypt(await download(page, filename)), codec.stringify(afterCraft));
  const training = await review(page, /Strength/, "25");
  assert.match(await training.innerText(), /upcoming level 4/);
  assert.match(await training.innerText(), /30,600.00 SPECIAL XP/);
  await apply(page);

  const afterBoth = codec.parse(codec.stringify(afterCraft));
  afterBoth.dwellers.dwellers.find(dweller => dweller.serializeId === trainee.serializeId).stats.stats[1].exp = 30600;
  const exported = await download(page, filename);
  assert.equal(decrypt(exported), codec.stringify(afterBoth), "exports only progress, preserving precision-sensitive data and both callback tasks");

  await review(page, /Strength/, "10");
  await page.locator("#session-undo").click();
  await page.locator("#activity-timer-preview").waitFor({state: "hidden"});
  assert.equal(decrypt(await download(page, filename)), codec.stringify(afterCraft));
  await page.locator("#session-undo").click();
  assert.deepEqual(await download(page, filename), bytes, "undo restores the imported bytes");
  await page.locator("#session-redo").click();
  await page.locator("#session-redo").click();
  assert.deepEqual(await download(page, filename), exported, "redo restores the exact edited export");

  await upload(page, filename, exported);
  assert.match(await page.locator("#activity-timer-slot").innerText(), /BBGun · 25.00% left/);
  assert.match(await page.locator("#activity-timer-slot").innerText(), /Strength.*25.00% left/);
  assert.deepEqual(await download(page, filename), exported, "reimport keeps the edited export byte-for-byte");

  const invalid = codec.parse(before);
  invalid.taskMgr.tasks.find(task => task.id === workshop.currentState.taskId).paused = true;
  const invalidBytes = encrypt(codec.stringify(invalid));
  await upload(page, filename, invalidBytes);
  await page.getByText(/The crafting task is missing, paused, shared or outside its saved clock/).waitFor();
  assert.equal(await page.locator("#activity-timer-slot").getByRole("option", {name: /BBGun/}).count(), 0);
  assert.deepEqual(await download(page, filename), invalidBytes);
}).then(() => {
  console.log("Activity timer browser preview, exact exports, undo/redo and reimport passed.");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
