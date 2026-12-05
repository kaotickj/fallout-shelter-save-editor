"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {fixture, encrypt, decrypt} = require("./admission.browser.test.js");

const codec = new Function(fs.readFileSync(path.join(__dirname, "../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const button = (page, name) => page.getByRole("button", {name, exact:true});
const worker = (page, id) => page.locator(`input[data-admission-dweller="${id}"]`);
const review = page => page.locator("#admission-preview");

function staffedFixture() {
  const input = fixture();
  const save = codec.parse(input.json);
  const workers = [[1, 6], [2, 8], [3, 9]];
  const ids = new Set(workers.map(([id]) => id));
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => !ids.has(entry.dwellerId));
  for (const [id, room] of workers) save.vault.rooms.find(record => record.deserializeID === room).dwellers = [id];
  const json = codec.stringify(save);
  return {...input, json, bytes:encrypt(json)};
}

function expectedMove(bytes, id, sourceId, targetId) {
  const save = codec.parse(decrypt(bytes));
  const source = save.vault.rooms.find(room => room.deserializeID === sourceId);
  const target = save.vault.rooms.find(room => room.deserializeID === targetId);
  assert.ok(source.dwellers.includes(id));
  source.dwellers = source.dwellers.filter(member => member !== id);
  target.dwellers.push(id);
  return codec.stringify(save);
}

async function openMove(page, input) {
  await page.locator("#sav_file").setInputFiles({name:input.filename, mimeType:"application/octet-stream", buffer:input.bytes});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, input.filename);
  await page.locator("#vault-tab").click();
  const move = button(page, "Move dwellers between rooms");
  if (await move.getAttribute("aria-expanded") !== "true") await move.click();
  await page.locator("#admission").waitFor();
}

async function selectRoom(page, id) {
  await page.locator("#admission-room").selectOption(`number:${id}`);
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index};
  });
}

async function download(page, filename) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), filename);
  assert.equal(await download.failure(), null);
  return fs.readFileSync(await download.path());
}

async function applyMoveAndDownload(page, input, id, sourceId, targetId, rooms) {
  const before = await snapshot(page);
  await worker(page, id).check();
  await selectRoom(page, targetId);
  await button(page, "Preview move").click();
  await review(page).waitFor();
  assert.match(await review(page).getByRole("listitem").innerText(), rooms);
  assert.deepEqual(await snapshot(page), before);
  await button(page, "Apply move").click();
  assert.match(await page.locator("#admission-status").innerText(), /Moved 1 dweller/);
  const after = await snapshot(page);
  assert.equal(after.count, before.count + 1);
  const expected = expectedMove(input.bytes, id, sourceId, targetId);
  assert.ok(after.json === expected, "only the source and destination rosters change");
  const exported = await download(page, input.filename);
  assert.ok(decrypt(exported) === expected, "encrypted download preserves the complete working save");
  return exported;
}

async function regression(page) {
  const input = staffedFixture();
  await openMove(page, input);
  assert.ok(await button(page, "Accept eligible dwellers on reload").isVisible());
  assert.equal(await worker(page, 4).count(), 0, "waiting recruits remain in the admission workflow");
  const search = page.locator("#room-move-search");
  await search.fill("No matching synthetic resident");
  assert.equal(await worker(page, 1).count(), 0);
  await search.fill("");
  const before = await snapshot(page);
  await worker(page, 1).check();
  await worker(page, 2).check();
  await selectRoom(page, 9);
  await button(page, "Preview move").click();
  assert.match(await page.locator("#admission").getByRole("alert").innerText(), /open worker slots|capacity/i);
  assert.deepEqual(await snapshot(page), before);

  await worker(page, 2).uncheck();
  await selectRoom(page, 6);
  await button(page, "Preview move").click();
  assert.match(await page.locator("#admission").getByRole("alert").innerText(), /already works in the destination room/i);
  assert.deepEqual(await snapshot(page), before);

  await selectRoom(page, 9);
  await button(page, "Preview move").click();
  await review(page).waitFor();
  assert.ok((await download(page, input.filename)).equals(input.bytes), "review alone preserves the full encrypted save");
  await selectRoom(page, 8);
  await review(page).waitFor({state:"hidden"});
  await worker(page, 1).uncheck();

  await page.setViewportSize({width:390, height:844});
  const exported = await applyMoveAndDownload(page, input, 1, 6, 9, /Power Generator.*→.*Water Treatment/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.locator("#session-undo").click();
  assert.ok((await download(page, input.filename)).equals(input.bytes));
  await page.locator("#session-redo").click();
  assert.ok((await download(page, input.filename)).equals(exported));
  await openMove(page, {filename:"MovedVault.sav", bytes:exported});
  assert.match(await worker(page, 1).locator("..").innerText(), /Water Treatment/);
}

module.exports = {openMove, applyMoveAndDownload};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: room moves, destination capacity, stale previews, exact encrypted export, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
