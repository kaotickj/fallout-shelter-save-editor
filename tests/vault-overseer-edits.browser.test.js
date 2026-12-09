"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEditAndDownload, assertBlocked, download, openRoomEdits} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const {codec, overseer} = new Function(read("js/save-json.js") + "\n" + read("js/overseer-ops.js") +
  "\nreturn {codec:saveJSON, overseer:overseerOps};")();
const admission = require("../js/dweller-admission.js")(codec, overseer);
const crew = require("../js/new-vault-assignments.js")(admission);
const newVault = require("../js/new-vault.js")(planner, codec, crew);
const officeName = "Overseer's Office";
const destination = {row:2, col:10};
const actions = ["move", "upgrade", "remove"];

function fixture({date = new Date("2026-12-08T17:00:00Z"), vaultNumber = "657", level = 1,
  resources = {Energy:100, Food:25, Water:25}} = {}) {
  const template = read("presets/PlannerStarter.json");
  const rooms = [
    {type:"power", row:0, col:10, size:2, level:3},
    {type:"living", row:0, col:16, size:1, level:1},
    {type:"overseer", row:1, col:10, size:2, level}
  ];
  const plan = rooms.reduce((layout, room) => planner.edit(layout, {action:"add", room}), newVault.starterPlan(template));
  const generator = plan.rooms.find(room => room.type === "power").id;
  const worker = codec.parse(template).dwellerSpawner.dwellersWaiting[0].dwellerId;
  const {save} = newVault.compile(template, plan, {
    vaultNumber, slot:3, date, assignments:[{dwellerId:worker, roomId:generator}]
  });
  Object.assign(save.vault.storage.resources, resources);
  return encrypt(codec.stringify(save));
}

function officeEdit(bytes, action) {
  const {vault} = codec.parse(decrypt(bytes));
  const office = vault.rooms.find(room => room.type === "Overseer");
  assert.ok(office, "the fixture includes the native office");
  assert.deepEqual([office.class, office.mergeLevel], ["Quest", 2]);
  return {action, id:office.deserializeID, name:officeName, ...(action === "move" ? destination : {})};
}

async function exportOfficeEdit(page, input, action) {
  const result = await applyRoomEditAndDownload(page, input, officeEdit(input.bytes, action));
  return {bytes:result.bytes, ids:[result.roomId]};
}

async function checkGuards(page, input) {
  const move = officeEdit(input.bytes, "move");
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {...move, col:9}, /overlap/i);
  await assertBlocked(page, input, {...move, col:17}, /connect the destination/i);
  await assertBlocked(page, input, {...move, action:"merge"}, /only one|fixed.*width/i);

  const max = {filename:"MaxOffice.sav", bytes:fixture({level:3})};
  await openRoomEdits(page, max);
  await assertBlocked(page, max, officeEdit(max.bytes, "upgrade"), /maximum upgrade level/i);

  const save = codec.parse(decrypt(input.bytes));
  save.questDataManager = {questDone:false};
  const inQuest = {filename:"ActiveQuestScene.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, inQuest);
  for (const action of actions) {
    const edit = officeEdit(inQuest.bytes, action);
    await assertBlocked(page, inQuest, {...edit, row:1}, /quest scene/i);
  }

  delete save.questDataManager;
  const {dwellerId} = save.dwellerSpawner.dwellersWaiting.shift();
  save.vault.wasteland.teams.push({
    teamType:"Quest", status:"ReturnedToVault", dwellers:[dwellerId], actors:[],
    questDone:true, questSucceeded:true, isDoingQuest:false
  });
  const returnedTeam = {filename:"UncollectedQuestTeam.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, returnedTeam);
  await assertBlocked(page, returnedTeam, officeEdit(returnedTeam.bytes, "remove"), /quest team|quest expedition/i);
  for (const action of ["move", "upgrade"]) {
    await exportOfficeEdit(page, returnedTeam, action);
  }
}

async function checkEdit(page, input, action) {
  const {bytes, ids:[id]} = await exportOfficeEdit(page, input, action);
  await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores the original bytes");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(bytes), "Redo restores the edited download");

  await openRoomEdits(page, {filename:"Reopened-" + input.filename, bytes});
  const room = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
  if (action === "remove") {
    assert.equal(await room.count(), 0, "the Office stays absent after reimport");
    return;
  }
  const floor = action === "move" ? 3 : 2;
  const level = action === "upgrade" ? 2 : 1;
  assert.equal(await room.getAttribute("aria-label"), `${officeName} · Floor ${floor}, column 11 · level ${level} / size 2`);
  assert.equal(await room.evaluate(element => element.style.gridColumnEnd), "span 6");
}

async function regression(page) {
  const save = codec.parse(decrypt(fixture()));
  save.syntheticOfficeEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  const bytes = encrypt(codec.stringify(save));
  await checkGuards(page, {filename:"OfficeChecks.sav", bytes});
  for (const action of actions) await checkEdit(page, {filename:`Office-${action}.sav`, bytes}, action);
}

module.exports = {fixture, exportOfficeEdit};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: Overseer's Office move, upgrade and removal, exact downloads, quest guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
