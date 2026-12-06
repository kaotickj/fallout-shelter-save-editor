"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEditsAndDownload, assertBlocked, download, openRoomEdits} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const workshops = [
  {type:"weapon", nativeType:"WeaponFactory", name:"Weapon workshop", row:1, col:0, destination:{row:2, col:0}},
  {type:"outfit", nativeType:"OutfitFactory", name:"Outfit workshop", row:1, col:10, destination:{row:3, col:10}},
  {type:"theme", nativeType:"DesignFactory", name:"Theme workshop", row:2, col:10, destination:{row:3, col:0}}
];

function fixture({date = new Date("2026-12-05T17:00:00Z"), vaultNumber = "653", resources = {Energy:100, Food:25, Water:25}} = {}) {
  const starter = codec.parse(read("presets/PlannerStarter.json"));
  starter.vault.rocks = starter.vault.rocks.filter(({r, c}) => r !== 3 || c !== 3);
  const template = codec.stringify(starter);
  const rooms = [
    {type:"power", row:0, col:10, size:2, level:3},
    {type:"living", row:0, col:16, size:1, level:1},
    {type:"elevator", row:3, col:9, size:1, level:1},
    ...workshops.map(({type, row, col}) => ({type, row, col, size:3, level:2}))
  ];
  const plan = rooms.reduce((layout, room) => planner.edit(layout, {action:"add", room}), newVault.starterPlan(template));
  const {save} = newVault.compile(template, plan, {vaultNumber, slot:3, date});
  Object.assign(save.vault.storage.resources, resources);
  const dweller = save.dwellers.dwellers[0];
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  power.dwellers.push(dweller.serializeId);
  dweller.assigned = true;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== dweller.serializeId);
  return encrypt(codec.stringify(save));
}

function workshopEdits(bytes, action) {
  const {vault} = codec.parse(decrypt(bytes));
  return workshops.map(({nativeType, name, row, col, destination}) => {
    const room = vault.rooms.find(item => item.type === nativeType && item.row === row && item.col === col);
    assert.ok(room, "each fixture contains its workshop");
    assert.deepEqual([room.class, room.mergeLevel, room.level], ["Crafting", 3, 2]);
    return {action, id:room.deserializeID, name, ...destination};
  });
}

function exportWorkshopEdits(page, input, action) {
  return applyRoomEditsAndDownload(page, input, workshopEdits(input.bytes, action));
}

async function checkCraftingState(page, bytes) {
  const [move] = workshopEdits(bytes, "move");
  const save = codec.parse(decrypt(bytes));
  const workshop = save.vault.rooms.find(room => room.deserializeID === move.id);
  const worker = save.dwellers.dwellers[1];
  const taskId = ++save.taskMgr.id;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  worker.savedRoom = -1;
  worker.assigned = true;
  workshop.dwellers = [worker.serializeId];
  workshop.currentStateName = "Working";
  workshop.currentState = {taskId, notificationId:"-1"};
  workshop.CraftingItemId = "BBGun";
  workshop.IngredientItemIds = ["ToyCar", "ToyCar", "DuctTape"];
  workshop.CompletedTime = 17;
  save.taskMgr.tasks.push(codec.parse(`{"id":${taskId},"startTime":23.007123456789012345,"endTime":37,"paused":false,"rescheduleToOldest":true}`));
  const working = encrypt(codec.stringify(save).replace('"CompletedTime":17', '"CompletedTime":17.1234567890123456789'));
  const input = {filename:"WorkingWorkshop.sav", bytes:working};
  for (const action of ["move", "upgrade"]) await applyRoomEditsAndDownload(page, input, [{...move, action}]);
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {action:"remove", id:move.id}, /collect|finish|vacate/i);

  const malformed = codec.parse(decrypt(working));
  malformed.taskMgr.tasks.find(task => task.id === taskId).paused = true;
  const broken = {filename:"InvalidWorkshopTimer.sav", bytes:encrypt(codec.stringify(malformed))};
  await openRoomEdits(page, broken);
  await assertBlocked(page, broken, {action:"upgrade", id:move.id}, /timer|task/i);

  const idle = codec.parse(decrypt(bytes));
  const pending = idle.vault.rooms.find(room => room.deserializeID === move.id);
  pending.CraftingItemId = "BBGun";
  pending.IngredientItemIds = ["ToyCar", "DuctTape"];
  pending.CompletedTime = 17;
  const uncollected = {filename:"PendingWorkshop.sav", bytes:encrypt(codec.stringify(idle))};
  await openRoomEdits(page, uncollected);
  await assertBlocked(page, uncollected, {action:"remove", id:move.id}, /collect|finish|craft/i);

  const assigned = codec.parse(decrypt(bytes));
  const busy = assigned.vault.rooms.find(room => room.deserializeID === move.id);
  assigned.dwellerSpawner.dwellersWaiting = assigned.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  busy.dwellers = [worker.serializeId];
  const occupied = {filename:"OccupiedWorkshop.sav", bytes:encrypt(codec.stringify(assigned))};
  await openRoomEdits(page, occupied);
  await assertBlocked(page, occupied, {action:"remove", id:move.id}, /vacate/i);
}

async function checkEditRoundTrips(page, bytes) {
  for (const action of ["move", "upgrade", "remove"]) {
    const input = {filename:`Workshop-${action}.sav`, bytes};
    const result = await exportWorkshopEdits(page, input, action);
    for (const _ of workshops) await page.locator("#session-undo").click();
    assert.ok((await download(page, "Save vault", input.filename)).equals(bytes), "Undo restores the exact original");
    for (const _ of workshops) await page.locator("#session-redo").click();
    assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact download");

    const reopened = {filename:"Reopened-" + input.filename, bytes:result.bytes};
    await openRoomEdits(page, reopened);
    for (const [index, id] of result.ids.entries()) {
      const workshop = workshops[index];
      const room = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
      if (action === "remove") {
        assert.equal(await room.count(), 0, "a removed workshop stays absent after reimport");
        continue;
      }
      const {row, col} = action === "move" ? workshop.destination : workshop;
      const level = action === "upgrade" ? 3 : 2;
      assert.equal(await room.getAttribute("aria-label"),
        `${workshop.name} · Floor ${row + 1}, column ${col + 1} · level ${level} / size 3`);
      assert.equal(await room.evaluate(element => element.style.gridColumnEnd), "span 9");
    }
    if (action === "upgrade")
      await assertBlocked(page, reopened, {action, id:result.ids[0]}, /maximum upgrade level/i);
  }
}

async function regression(page) {
  const save = codec.parse(decrypt(fixture()));
  save.syntheticWorkshopEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  const bytes = encrypt(codec.stringify(save));
  const input = {filename:"WorkshopChecks.sav", bytes};
  const [weapon] = workshopEdits(bytes, "move");
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {...weapon, col:9}, /overlap/i);
  await assertBlocked(page, input, {...weapon, col:18}, /beyond the vault grid/i);
  await assertBlocked(page, input, {...weapon, row:4, col:10}, /terrain|rock/i);
  await assertBlocked(page, input, {...weapon, row:3, col:12}, /connect/i);
  await assertBlocked(page, input, {action:"merge", id:weapon.id}, /fixed.*nine.column/i);

  await checkEditRoundTrips(page, bytes);
  await checkCraftingState(page, bytes);
  await page.setViewportSize({width:390, height:844});
  await openRoomEdits(page, input);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "workshop editing fits a narrow screen");
}

module.exports = {fixture, workshopEdits, exportWorkshopEdits};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: nine workshop edits, active craft preservation, exact browser downloads, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
