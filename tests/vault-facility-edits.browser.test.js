"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEditAndDownload, assertBlocked, download, openRoomEdits, setEdit} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const button = (page, name) => page.getByRole("button", {name, exact:true});
const capacity = page => page.locator("#existing-room-capacity");

function fixture() {
  const starter = read("presets/PlannerStarter.json");
  let plan = newVault.starterPlan(starter);
  for (const room of [
    {type:"power", row:0, col:10, size:2, level:1},
    {type:"diner", row:1, col:6, size:1, level:1},
    {type:"storage", row:1, col:10, size:1, level:1},
    {type:"storage", row:1, col:13, size:1, level:2},
    {type:"living", row:2, col:10, size:1, level:1},
    {type:"living", row:2, col:13, size:1, level:2}
  ]) plan = planner.edit(plan, {action:"add", room});
  const {save} = newVault.compile(starter, plan, {vaultNumber:"642", slot:3, date:new Date("2026-12-05T17:00:00Z")});
  const first = save.dwellers.dwellers[0];
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== first.serializeId);
  const roomAt = (row, col) => save.vault.rooms.find(room => room.row === row && room.col === col).deserializeID;
  save.vault.inventory.items = [{id:"tire", type:"Junk", hasBeenAssigned:false, hasRandonWeaponBeenAssigned:false}];
  save.syntheticFacilityEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  return {save, rooms:{storage:[roomAt(1, 10), roomAt(1, 13)], living:[roomAt(2, 10), roomAt(2, 13)]}};
}

function scenario(roomIds, limits) {
  const [anchor, other] = roomIds;
  const {base, merged, remaining, used, unit} = limits;
  const use = " " + unit + " · " + used + " used";
  return [
    {action:"move", id:other, row:0, col:16, capacity:"Capacity " + base + use},
    {action:"merge", id:anchor, other, capacity:"Capacity " + base + " → " + merged + use},
    {action:"remove", id:other, capacity:"Capacity " + base + " → " + remaining + use}
  ];
}

function input(name, save) {
  return {filename:name + ".sav", bytes:encrypt(codec.stringify(save))};
}

async function verifyExport(page, original, edit) {
  const exported = await applyRoomEditAndDownload(page, original, edit);
  await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", original.filename)).equals(original.bytes),
    "Undo restores the original encrypted bytes");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", original.filename)).equals(exported.bytes),
    "Redo restores the exact encrypted edit");

  await openRoomEdits(page, {filename:"Reopened-" + original.filename, bytes:exported.bytes});
  const room = id => page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
  assert.equal(await room(edit.id).count(), edit.action === "remove" ? 0 : 1);
  if (edit.action === "move") {
    assert.match(await room(edit.id).getAttribute("aria-label"), /Floor 1, column 17/);
  } else if (edit.action === "merge") {
    assert.equal(await room(edit.other).count(), 0);
    assert.match(await room(edit.id).getAttribute("aria-label"), /level 2 \/ size 2/);
  }
}

async function regression(page) {
  const {save, rooms} = fixture();
  await button(page, "Vault planner").click();
  await button(page, "Load starter layout").click();
  const blueprint = await download(page, "Download plan", "vault-plan.json");

  const cases = {
    storage:scenario(rooms.storage, {base:35, merged:45, remaining:20, used:1, unit:"inventory slots"}),
    living:scenario(rooms.living, {base:18, merged:22, remaining:8, used:1, unit:"dweller places"})
  };
  for (const [type, edits] of Object.entries(cases)) {
    for (const edit of edits) await verifyExport(page, input(type + "-" + edit.action, save), edit);
  }

  const fullInventory = codec.parse(codec.stringify(save));
  fullInventory.vault.inventory.items = Array.from({length:21}, () => ({...save.vault.inventory.items[0]}));
  const full = input("FullInventory", fullInventory);
  await openRoomEdits(page, full);
  await assertBlocked(page, full, {action:"remove", id:rooms.storage[1]}, /inventory|storage capacity|slots/i);

  const fullPopulation = codec.parse(codec.stringify(save));
  for (const id of [8, 9]) {
    const extra = codec.parse(codec.stringify(fullPopulation.dwellers.dwellers[0]));
    extra.serializeId = id;
    fullPopulation.dwellers.dwellers.push(extra);
  }
  fullPopulation.dwellers.id = 9;
  fullPopulation.dwellerSpawner.dwellersWaiting = [];
  const fullVault = input("FullPopulation", fullPopulation);
  await openRoomEdits(page, fullVault);
  await assertBlocked(page, fullVault, {action:"remove", id:rooms.living[1]}, /dweller|population|capacity/i);

  const occupied = codec.parse(codec.stringify(save));
  const nursery = occupied.vault.rooms.find(room => room.deserializeID === rooms.living[1]);
  nursery.children.push({dwellerID:occupied.dwellers.dwellers[0].serializeId});
  const nurseryVault = input("Nursery", occupied);
  await openRoomEdits(page, nurseryVault);
  await assertBlocked(page, nurseryVault, {action:"remove", id:rooms.living[1]}, /child|nursery|partner|quarters/i);

  await openRoomEdits(page, input("FacilityPreview", save));
  await setEdit(page, cases.storage[0]);
  await button(page, "Preview room move").click();
  assert.equal(await capacity(page).innerText(), cases.storage[0].capacity);
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the capacity projection fits the narrow screen");
  await page.locator("#existing-room-column").fill("18");
  await capacity(page).waitFor({state:"hidden"});
  await button(page, "Blueprint").click();
  assert.ok((await download(page, "Download plan", "vault-plan.json")).equals(blueprint),
    "existing facility edits preserve the separate blueprint");
}

withBrowser(regression).then(() => {
  console.log("PASS: Storage and Living Quarters moves, merges and removals, projected capacity, exact exports and Undo/Redo");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
