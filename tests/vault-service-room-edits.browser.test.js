"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEditsAndDownload, assertBlocked, download, openRoomEdits} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const {codec, overseer} = new Function(read("js/save-json.js") + "\n" + read("js/overseer-ops.js") +
  "\nreturn {codec:saveJSON, overseer:overseerOps};")();
const admission = require("../js/dweller-admission.js")(codec, overseer);
const crew = require("../js/new-vault-assignments.js")(admission);
const newVault = require("../js/new-vault.js")(planner, codec, crew);
const decoration = {type:"decoration", nativeType:"DecorationFactory", name:"Decoration workshop",
  row:1, col:0, size:3, level:1, destination:{row:2, col:0}};
const barber = {type:"barber", nativeType:"BarberShop", name:"Barbershop",
  row:1, col:10, size:2, level:1, destination:{row:2, col:10}};
const radio = {type:"radio", nativeType:"Radio", name:"Radio studio",
  row:2, col:10, size:1, level:2, destination:{row:3, col:6}};
const otherRadio = {...radio, col:13, destination:{row:3, col:10}};
const rooms = [otherRadio, radio, barber, decoration];
const actionTargets = {
  move:rooms,
  merge:[otherRadio],
  upgrade:[barber, otherRadio],
  remove:rooms
};

function fixture({date = new Date("2026-12-08T17:00:00Z"), vaultNumber = "654",
  resources = {Energy:100, Food:25, Water:25}} = {}) {
  const starter = codec.parse(read("presets/PlannerStarter.json"));
  starter.vault.rocks = starter.vault.rocks.filter(({r}) => r >= 4);
  const text = codec.stringify(starter);
  const placements = [
    {type:"power", row:0, col:10, size:3, level:3},
    {type:"living", row:0, col:19, size:1, level:1},
    {type:"elevator", row:3, col:9, size:1, level:1},
    ...rooms.map(room => room === radio ? {...room, level:1} : room)
  ];
  const plan = placements.reduce((layout, room) => planner.edit(layout, {action:"add", room}), newVault.starterPlan(text));
  const worker = starter.dwellerSpawner.dwellersWaiting[0].dwellerId;
  const generator = plan.rooms.find(room => room.type === "power").id;
  const {save} = newVault.compile(text, plan, {vaultNumber, slot:3, date, assignments:[{dwellerId:worker, roomId:generator}]});
  // The New Vault compiler already asks users to merge this adjacent pair.
  // Existing saves can retain both rooms until the player chooses to merge.
  save.vault.rooms.find(room => room.type === radio.nativeType && room.col === radio.col).level = radio.level;
  Object.assign(save.vault.storage.resources, resources);
  return encrypt(codec.stringify(save));
}

function roomEdits(bytes, action) {
  const {vault} = codec.parse(decrypt(bytes));
  const idOf = ({nativeType, row, col}) => {
    const room = vault.rooms.find(candidate => candidate.type === nativeType && candidate.row === row && candidate.col === col);
    assert.ok(room, "the fixture room exists at its original position");
    return room.deserializeID;
  };
  return actionTargets[action].map(room => ({
    action, id:idOf(room), name:room.name, ...room.destination,
    ...(action === "merge" ? {other:idOf(radio)} : {})
  }));
}

function exportServiceRoomEdits(page, input, action) {
  return applyRoomEditsAndDownload(page, input, roomEdits(input.bytes, action));
}

async function checkGuards(page, input) {
  const [b, a, barberMove, decorationMove] = roomEdits(input.bytes, "move");
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {...b, col:9}, /overlap/i);
  await assertBlocked(page, input, {...a, col:10}, /disconnect/i);
  await assertBlocked(page, input, {action:"merge", id:barberMove.id}, /fixed.*width/i);
  await assertBlocked(page, input, {action:"merge", id:decorationMove.id}, /fixed.*width/i);
  await assertBlocked(page, input, {action:"upgrade", id:decorationMove.id}, /level 1/i);

  const save = codec.parse(decrypt(input.bytes));
  const firstRadio = save.vault.rooms.find(room => room.deserializeID === a.id);
  firstRadio.onlyIncreaseHappiness = true;
  const differentModes = {filename:"DifferentRadioModes.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, differentModes);
  await assertBlocked(page, differentModes, {action:"merge", id:b.id}, /same.*mode|happiness mode/i);
  firstRadio.onlyIncreaseHappiness = false;
  firstRadio.level = 1;
  const differentLevels = {filename:"DifferentRadioLevels.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, differentLevels);
  await assertBlocked(page, differentLevels, {action:"merge", id:b.id}, /same.*level|matching.*level/i);
  firstRadio.level = radio.level;
  firstRadio.newDwellerReady = true;
  const pending = {filename:"PendingRadio.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, pending);
  await assertBlocked(page, pending, {action:"remove", id:a.id}, /recruit/i);
}

async function checkEdits(page, input, action) {
  const result = await exportServiceRoomEdits(page, input, action);
  for (const _ of result.ids) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores the original bytes");
  for (const _ of result.ids) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the edited bytes");

  const reopened = {filename:"Reopened-" + input.filename, bytes:result.bytes};
  await openRoomEdits(page, reopened);
  const item = id => page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
  for (const [index, id] of result.ids.entries()) {
    if (action === "remove") {
      assert.equal(await item(id).count(), 0, "the removed room stays absent after reimport");
      continue;
    }
    const room = actionTargets[action][index];
    const {row, col} = action === "move" ? room.destination : action === "merge" ? radio : room;
    const size = action === "merge" ? 2 : room.size;
    const level = action === "upgrade" ? room.level + 1 : room.level;
    assert.equal(await item(id).getAttribute("aria-label"),
      `${room.name} · Floor ${row + 1}, column ${col + 1} · level ${level} / size ${size}`);
    assert.equal(await item(id).evaluate(el => el.style.gridColumnEnd), `span ${size * 3}`);
  }
  if (action === "merge") assert.equal(await item(roomEdits(input.bytes, action)[0].other).count(), 0);
  if (action === "upgrade") {
    for (const id of result.ids) await assertBlocked(page, reopened, {action, id}, /maximum upgrade level/i);
  }
}

async function regression(page) {
  const save = codec.parse(decrypt(fixture()));
  save.syntheticServiceRoomEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  const bytes = encrypt(codec.stringify(save));
  await checkGuards(page, {filename:"ServiceRoomChecks.sav", bytes});
  for (const action of Object.keys(actionTargets)) {
    await checkEdits(page, {filename:`ServiceRooms-${action}.sav`, bytes}, action);
  }
}

module.exports = {fixture, roomEdits, exportServiceRoomEdits};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: existing Barbershop, Decoration Workshop and Radio Studio edits, exact encrypted exports, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
