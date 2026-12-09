"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEditsAndDownload, assertBlocked, download, openRoomEdits} = require("./vault-room-edits.browser.test.js");
const {fixture, exportUltraciteBuilds} = require("./vault-ultracite-builds.browser.test.js");
const planner = require("../js/vault-plan.js");

const codec = new Function(fs.readFileSync(path.join(__dirname, "../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const mine = {type:"ultracite-mine", nativeType:"UltraciteMining", name:"Ultracite Mine", row:4, col:10, level:1};
const workshop = {type:"ultracite-weapon", nativeType:"UltraciteWeaponFactory", name:"Ultracite Weapon Workshop", row:1, col:10, level:1};
const destination = {row:2, col:10};
const actions = {move:[workshop], upgrade:[mine, workshop], remove:[workshop]};

async function builtFixture(page) {
  const save = codec.parse(decrypt(fixture()));
  save.vault.ultracite = [{r:mine.row, c:mine.col}, {r:6, c:0}];
  save.vault.rocks = save.vault.rocks.filter(({r, c}) =>
    !(r >= 3 && r <= 4 && c === 9) && !save.vault.ultracite.some(deposit => r === deposit.r && c >= deposit.c && c < deposit.c + 9));
  for (const row of [3, 4]) {
    const id = ++save.constructMgr.roomDeserializeID;
    save.vault.rooms.push(newVault.createRoom({type:"elevator", row, col:9, size:1, level:1}, id, []));
  }
  const input = {filename:"FeverFixture.sav", bytes:encrypt(codec.stringify(save))};
  return (await exportUltraciteBuilds(page, input, [mine, workshop])).bytes;
}

function findRoom(save, {nativeType, row, col}) {
  const room = save.vault.rooms.find(candidate => candidate.type === nativeType && candidate.row === row && candidate.col === col);
  assert.ok(room, "the fixture contains the room at its original position");
  assert.equal(room.mergeLevel, 3);
  return room;
}

function roomEdits(bytes, action) {
  const save = codec.parse(decrypt(bytes));
  return actions[action].map(room => ({
    action, id:findRoom(save, room).deserializeID, name:room.name, ...(action === "move" ? destination : {})
  }));
}

function exportUltraciteEdits(page, input, action) {
  return applyRoomEditsAndDownload(page, input, roomEdits(input.bytes, action));
}

async function checkGuards(page, input) {
  const save = codec.parse(decrypt(input.bytes));
  const mineRoom = findRoom(save, mine);
  const workshopRoom = findRoom(save, workshop);
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {action:"move", id:mineRoom.deserializeID, row:mine.row, col:mine.col}, /original deposit|cannot be moved/i);
  await assertBlocked(page, input, {action:"remove", id:mineRoom.deserializeID}, /permanent|cannot be removed/i);
  const [move] = roomEdits(input.bytes, "move");
  await assertBlocked(page, input, {...move, col:9}, /overlap/i);
  await assertBlocked(page, input, {...move, col:17}, /connect the destination/i);
  await assertBlocked(page, input, {...move, row:6, col:0}, /ultracite|reserved terrain/i);

  Object.assign(workshopRoom, {CraftingItemId:"BBGun", IngredientItemIds:["ToyCar"], CompletedTime:1});
  const pending = {filename:"PendingUltraciteCraft.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, pending);
  for (const action of ["move", "upgrade", "remove"]) {
    await assertBlocked(page, pending,
      {action, id:workshopRoom.deserializeID, row:workshop.row, col:workshop.col}, /craft/i);
  }
}

async function checkAction(page, input, action) {
  const result = await exportUltraciteEdits(page, input, action);
  for (const _ of result.ids) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores the original bytes");
  for (const _ of result.ids) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact download");

  await openRoomEdits(page, {filename:"Reopened-" + input.filename, bytes:result.bytes});
  for (const [index, id] of result.ids.entries()) {
    const item = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
    if (action === "remove") {
      assert.equal(await item.count(), 0, "the removed workshop stays absent after reimport");
      continue;
    }
    const room = actions[action][index];
    const {row, col} = action === "move" ? destination : room;
    const level = action === "upgrade" ? 2 : 1;
    assert.equal(await item.getAttribute("aria-label"),
      `${room.name} · Floor ${row + 1}, column ${col + 1} · level ${level} / size 3`);
    assert.equal(await item.evaluate(element => element.style.gridColumnEnd), "span 9");
  }
}

async function regression(page) {
  const bytes = await builtFixture(page);
  await checkGuards(page, {filename:"UltraciteEditChecks.sav", bytes});
  for (const action of Object.keys(actions)) {
    await checkAction(page, {filename:`Ultracite-${action}.sav`, bytes}, action);
  }
}

module.exports = {exportUltraciteEdits};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: seasonal Mine upgrades and Workshop edits, exact downloads, safeguards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
