"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEditsAndDownload, assertBlocked, download, openRoomEdits} = require("./vault-room-edits.browser.test.js");
const {exportExistingVault} = require("./vault-training-room-builds.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const {codec, overseer} = new Function(read("js/save-json.js") + "\n" + read("js/overseer-ops.js") +
  "\nreturn {codec:saveJSON, overseer:overseerOps};")();
const admission = require("../js/dweller-admission.js")(codec, overseer);
const crew = require("../js/new-vault-assignments.js")(admission);
const newVault = require("../js/new-vault.js")(planner, codec, crew);
const enclave = "Enclave_26_10";
const fever = "UltraciteFever_27_03";
const deposits = [{r:6,c:0}, {r:4,c:10}, {r:9,c:15}, {r:11,c:13}];
const power = {type:"power", savedType:"Geothermal", row:0, col:10, size:2, level:3};
const living = {type:"living", savedType:"LivingQuarters", name:"Living quarters", row:0, col:16, size:1, level:1};
const storage = {type:"storage", savedType:"Storage", name:"Storage room", row:1, col:10, size:1, level:1};
const diner = {type:"diner", savedType:"Cafeteria", name:"Diner", row:1, col:6, size:1, level:1};
const water = {type:"water", savedType:"WaterPlant", name:"Water treatment", row:2, col:10, size:1, level:1};
const rightWater = {...water, col:13, level:2};
const builds = [
  {type:"overseer", savedType:"Overseer", name:"Overseer's Office", roomClass:"Quest", row:2, col:3, size:2, level:1},
  {type:"outfit", savedType:"OutfitFactory", name:"Outfit workshop", roomClass:"Crafting", row:1, col:13, size:3, level:2},
  {type:"medbay", savedType:"MedBay", name:"Medbay", roomClass:"Consumable", row:2, col:16, size:2, level:2},
  {type:"weight", savedType:"Gym", name:"Weight room", stat:"Strength", roomClass:"Training", row:0, col:19, size:2, level:1}
];
const actions = ["build", "move", "merge", "upgrade", "remove"];

function fixture({vaultMode = "Normal", seasonId = vaultMode === "Survival" ? "" : enclave,
  date = new Date("2026-12-05T17:00:00Z"), vaultNumber = "658",
  resources = {Energy:100, Food:25, Water:25}} = {}) {
  const starter = codec.parse(read("presets/PlannerStarter.json"));
  const rooms = [power, living, storage, diner, water, rightWater];
  if (seasonId === fever) {
    starter.vault.rocks = starter.vault.rocks.filter(({r, c}) =>
      !(r >= 3 && r <= 6 && c === 9) && !deposits.some(deposit => r === deposit.r && c >= deposit.c && c < deposit.c + 9));
    for (const row of [3, 4, 5, 6]) rooms.push({type:"elevator", row, col:9, size:1, level:1});
  }
  const text = codec.stringify(starter);
  const plan = rooms.reduce((layout, room) => planner.edit(layout, {action:"add", room}), newVault.starterPlan(text));
  const generator = plan.rooms.find(room => room.type === "power").id;
  const worker = starter.dwellerSpawner.dwellersWaiting[0].dwellerId;
  const {save} = newVault.compile(text, plan, {
    vaultNumber, slot:3, date, assignments:[{dwellerId:worker, roomId:generator}]
  });
  save.vault.VaultMode = vaultMode;
  save.seasonId = seasonId;
  save.vault.ultracite = seasonId === fever ? deposits.map(deposit => ({...deposit})) : [];
  Object.assign(save.vault.storage.resources, resources);
  return encrypt(codec.stringify(save));
}

function findRoom(save, {savedType, row, col}) {
  const room = save.vault.rooms.find(candidate => candidate.type === savedType && candidate.row === row && candidate.col === col);
  assert.ok(room, "the fixture has the room at its original position");
  return room;
}

function roomEdits(bytes, action) {
  const save = codec.parse(decrypt(bytes));
  const edit = room => ({action, id:findRoom(save, room).deserializeID, name:room.name});
  const targets = {
    move:[
      {...edit(storage), row:2, col:6},
      {...edit(diner), row:1, col:10}
    ],
    merge:[{...edit(rightWater), other:findRoom(save, water).deserializeID}],
    upgrade:[edit(storage), edit(living)],
    remove:[edit(storage), edit(diner)]
  };
  return targets[action];
}

function exportStandardRoomEdits(page, input, action) {
  if (action === "build") return exportExistingVault(page, input, builds);
  return applyRoomEditsAndDownload(page, input, roomEdits(input.bytes, action));
}

async function checkEdit(page, input, action) {
  const result = await exportStandardRoomEdits(page, input, action);
  for (const _ of result.ids) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores the original bytes");
  for (const _ of result.ids) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact export");

  await openRoomEdits(page, {filename:"Reopened-" + input.filename, bytes:result.bytes});
  const item = id => page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
  if (action === "remove") {
    for (const id of result.ids) assert.equal(await item(id).count(), 0);
  } else {
    for (const id of result.ids) assert.equal(await item(id).count(), 1);
  }
  if (action === "merge") assert.equal(await item(roomEdits(input.bytes, action)[0].other).count(), 0);
}

async function checkGuards(page, input) {
  await openRoomEdits(page, input);
  const actions = page.locator("#existing-room-action");
  assert.equal(await actions.locator('option[value="merge"]').isEnabled(), true);
  await actions.selectOption("build");
  const buildOptions = page.locator("#existing-room-type option");
  assert.equal(await buildOptions.filter({hasText:"Diner"}).count(), 1);
  assert.equal(await buildOptions.filter({hasText:"Ultracite Mine"}).count(), 0);
  const [move] = roomEdits(input.bytes, "move");
  await assertBlocked(page, input, {...move, col:9}, /overlap/i);

  const save = codec.parse(decrypt(input.bytes));
  save.vault.inventory.items = Array.from({length:21}, () => ({id:"BBGun", type:"Weapon"}));
  const full = {filename:"SeasonalFullStorage.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, full);
  const [remove] = roomEdits(full.bytes, "remove");
  await assertBlocked(page, full, remove, /would leave 20 inventory slots for 21 stored items/i);
}

async function regression(page) {
  const input = {filename:"Vault4.sav", bytes:fixture()};
  await checkGuards(page, input);
  for (const action of actions) await checkEdit(page, input, action);

  const feverInput = {filename:"FeverVault4.sav", bytes:fixture({seasonId:fever})};
  await openRoomEdits(page, feverInput);
  const [move] = roomEdits(feverInput.bytes, "move");
  await assertBlocked(page, feverInput, {...move, row:4, col:10}, /reserved terrain|ultracite/i);
  await checkEdit(page, feverInput, "build");
  await checkEdit(page, feverInput, "merge");
}

module.exports = {fixture, exportStandardRoomEdits};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: seasonal standard-room builds and edits, exact exports, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
