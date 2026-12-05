"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {fixture, encrypt, decrypt} = require("./admission.browser.test.js");

const codec = new Function(fs.readFileSync(path.join(__dirname, "../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const button = (page, name) => page.getByRole("button", {name, exact:true});
const destination = page => page.locator("#handy-floor-destination");
const preview = page => page.locator("#handy-floor-preview");

function actor(id, roomId) {
  return {characterType:2, actorDataId:null, serializeId:id, name:"Test Handy", canCollect:true,
    willGoToWasteland:false, equipment:{storage:{resources:{Nuka:0, StimPack:0, RadAway:0}, bonus:{Nuka:0}},
      inventory:{items:[]}, dwellers:[], mrHandyList:[], questClues:[], collectedThemes:{themeList:[]}},
    health:100, death:false, savedRoom:roomId, MrHandyVariantID:"MrHandy"};
}

function assignedFixture() {
  const input = fixture();
  const save = codec.parse(input.json);
  const assignments = [[1, 6], [2, 9]];
  save.dwellers.actors = assignments.map(([id, roomId]) => actor(id, roomId));
  save.dwellers.mrhId = 3;
  for (const [id, roomId] of assignments) save.vault.rooms.find(room => room.deserializeID === roomId).mrHandyList = [id];
  const json = codec.stringify(save);
  return {...input, json, bytes:encrypt(json)};
}

async function upload(page, input) {
  await page.locator("#sav_file").setInputFiles({name:input.filename, mimeType:"application/octet-stream", buffer:input.bytes});
  await page.waitForFunction(filename => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === filename && !session.loading;
  }, input.filename);
}

async function showActor(page, id) {
  await page.getByRole("button", {name:/^Others(?:\s|$)/}).click();
  await page.locator(".Others button").filter({hasText:"Actor " + id + " /"}).click();
  await page.locator(".other_info").waitFor();
}

async function openFloorMove(page, id) {
  await showActor(page, id);
  if (!await destination(page).isVisible()) await button(page, "Move to floor").click();
  await destination(page).waitFor();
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
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

function expectedMove(bytes, id, sourceId, targetId) {
  const save = codec.parse(decrypt(bytes));
  const robot = save.dwellers.actors.find(entry => entry.serializeId === id);
  const source = save.vault.rooms.find(room => room.deserializeID === sourceId);
  const target = save.vault.rooms.find(room => room.deserializeID === targetId);
  assert.equal(robot.savedRoom, sourceId);
  assert.ok(source.mrHandyList.includes(id));
  assert.ok(!target.mrHandyList.includes(id));
  source.mrHandyList = source.mrHandyList.filter(member => member !== id);
  target.mrHandyList.push(id);
  robot.savedRoom = targetId;
  return {json:codec.stringify(save), sourceFloor:source.row + 1, targetFloor:target.row + 1};
}

async function previewMove(page, targetId) {
  await destination(page).selectOption(`number:${targetId}`);
  await button(page, "Preview floor move").click();
  await preview(page).waitFor();
}

async function applyMoveAndDownload(page, input, id, sourceId, targetId) {
  const expected = expectedMove(input.bytes, id, sourceId, targetId);
  const before = await snapshot(page);
  await previewMove(page, targetId);
  const text = await preview(page).innerText();
  assert.match(text, new RegExp(`Floor ${expected.sourceFloor}\\b`, "i"));
  assert.match(text, new RegExp(`Floor ${expected.targetFloor}\\b`, "i"));
  const reviewed = await snapshot(page);
  assert.ok(reviewed.json === before.json && reviewed.count === before.count && reviewed.index === before.index,
    "preview preserves the working vault");
  await button(page, "Apply floor move").click();
  assert.match(await page.locator("#handy-status").innerText(), /\[MOVED\]/);
  const after = await snapshot(page);
  assert.equal(after.count, before.count + 1, "floor reassignment adds one Undo step");
  assert.ok(after.json === expected.json, "only the selected actor and its two floor memberships change");
  const result = await download(page, input.filename);
  assert.ok(decrypt(result) === expected.json, "the actual encrypted download preserves the complete save");
  return result;
}

async function regression(page) {
  const input = assignedFixture();
  await upload(page, input);
  await openFloorMove(page, 1);
  const options = await destination(page).locator("option").evaluateAll(nodes => nodes.filter(node => node.value).map(node => node.value));
  assert.deepEqual(options, ["number:8"], "the current and already occupied floors are unavailable");
  await previewMove(page, 8);
  assert.ok((await download(page, input.filename)).equals(input.bytes), "preview leaves the encrypted save untouched");

  await showActor(page, 2);
  await preview(page).waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply floor move").count(), 0, "switching an identically named actor discards the previous preview");
  await openFloorMove(page, 1);

  await page.setViewportSize({width:320, height:844});
  const result = await applyMoveAndDownload(page, input, 1, 6, 8);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "reassignment fits a narrow viewport");
  await page.locator("#session-undo").click();
  assert.ok((await download(page, input.filename)).equals(input.bytes), "Undo restores original encrypted bytes");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, input.filename)).equals(result), "Redo restores the reassigned save exactly");
  await upload(page, {filename:"ReassignedHandy.sav", bytes:result});
  await showActor(page, 1);
  assert.match(await page.locator(".handy-summary").innerText(), /8\s*\/\s*row 1/);
}

module.exports = {upload, openFloorMove, applyMoveAndDownload};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: Mr. Handy floor moves, floor capacity, stale selection, exact encrypted export, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
