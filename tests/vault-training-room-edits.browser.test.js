"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {
  fixture: roomEditFixture, roomEdits, exportRoomEdits, checkEditMatrix
} = require("./vault-specialty-room-edits.browser.test.js");
const {applyRoomEditAndDownload, assertBlocked, openRoomEdits, setEdit} = require("./vault-room-edits.browser.test.js");

const codec = new Function(fs.readFileSync(path.join(__dirname, "../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();

const catalog = [
  {planType:"weight", type:"Gym", name:"Weight room", row:1, size:2},
  {planType:"armory", type:"Armory", name:"Armory", row:2, size:1},
  {planType:"fitness", type:"SuperRoom2", name:"Fitness room", row:3, size:2},
  {planType:"lounge", type:"Bar", name:"Lounge", row:4, size:1},
  {planType:"classroom", type:"Classroom", name:"Classroom", row:5, size:2},
  {planType:"athletics", type:"Dojo", name:"Athletics room", row:6, size:1},
  {planType:"game", type:"Casino", name:"Game room", row:7, size:2}
];

function fixture({date, vaultNumber = "647", resources = {Energy:100, Food:25, Water:25}} = {}) {
  return roomEditFixture({date, vaultNumber, rooms:catalog, resources});
}

const exportTrainingRoomEdits = (page, input, action) => exportRoomEdits(page, input, action, catalog);

async function checkActiveTraining(page, bytes) {
  const save = codec.parse(decrypt(bytes));
  const move = roomEdits(bytes, "move", catalog)[2];
  const room = save.vault.rooms.find(record => record.deserializeID === move.id);
  const worker = save.dwellers.dwellers[1];
  worker.savedRoom = -1;
  worker.assigned = true;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  const taskID = ++save.taskMgr.id;
  room.dwellers.push(worker.serializeId);
  room.currentStateName = "Working";
  room.slots.push({needLvUp:false, dwellerID:worker.serializeId, taskID});
  room.dwellerWithPendingCompleteTraining.push(save.dwellers.dwellers[0].serializeId);
  save.taskMgr.tasks.push(codec.parse(`{"id":${taskID},"paused":false,"startTime":20.0012345678901234567,"endTime":110,"rescheduleToOldest":true}`));

  const staffed = encrypt(codec.stringify(save));
  for (const action of ["move", "upgrade"]) {
    const input = {filename:`ActiveTraining-${action}.sav`, bytes:staffed};
    await applyRoomEditAndDownload(page, input, {...move, action});
  }
  const input = {filename:"ActiveTrainingRemove.sav", bytes:staffed};
  await openRoomEdits(page, input);
  for (const action of ["merge", "remove"]) {
    await assertBlocked(page, input, {action, id:move.id}, /finish pending training and vacate/i);
  }

  room.slots[0].taskID = taskID + 1;
  const broken = {filename:"BrokenTrainingTask.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, broken);
  await assertBlocked(page, broken, {action:"upgrade", id:move.id}, /training.*(?:task|timer|slot)/i);

  const idle = codec.parse(decrypt(bytes));
  const pending = idle.vault.rooms.find(record => record.deserializeID === move.id);
  pending.dwellerWithPendingCompleteTraining.push(idle.dwellers.dwellers[0].serializeId);
  const pendingInput = {filename:"PendingTraining.sav", bytes:encrypt(codec.stringify(idle))};
  await openRoomEdits(page, pendingInput);
  for (const action of ["merge", "remove"]) {
    await assertBlocked(page, pendingInput, {action, id:move.id}, /finish pending training and vacate/i);
  }
}

async function regression(page) {
  const save = codec.parse(decrypt(fixture()));
  save.syntheticTrainingRoomEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  const bytes = encrypt(codec.stringify(save));
  const input = {filename:"TrainingRoomEditChecks.sav", bytes};
  const move = roomEdits(bytes, "move", catalog)[0];
  const merge = roomEdits(bytes, "merge", catalog)[0];
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {...move, col:6}, /overlap/i);
  await assertBlocked(page, input, {action:"upgrade", id:merge.id}, /would merge with an adjacent room/i);

  await checkEditMatrix(page, bytes, "Training", catalog);
  await checkActiveTraining(page, bytes);

  await page.setViewportSize({width:390, height:844});
  await openRoomEdits(page, input);
  await setEdit(page, merge);
  await page.getByRole("button", {name:"Preview room merge", exact:true}).click();
  await page.locator("#existing-room-preview").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the training room preview fits a narrow screen");
}

module.exports = {fixture, exportTrainingRoomEdits};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: all 28 SPECIAL training room edits, active training preservation, exact browser downloads, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
