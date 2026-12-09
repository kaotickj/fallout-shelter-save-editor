"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const starter = read("presets/PlannerStarter.json");
const button = (page, name) => page.getByRole("button", {name, exact:true});
const review = page => page.locator("#existing-room-preview");
const actionName = {move:"move", build:"build", merge:"merge", upgrade:"upgrade", remove:"removal"};

function fixture() {
  let layout = newVault.starterPlan(starter);
  for (const room of [
    {type:"power", row:0, col:10, size:1, level:1},
    {type:"power", row:0, col:13, size:1, level:2},
    {type:"living", row:0, col:16, size:1, level:1},
    {type:"diner", row:1, col:6, size:1, level:1},
    {type:"water", row:2, col:3, size:1, level:2},
    {type:"water", row:2, col:6, size:1, level:1}
  ]) {
    layout = planner.edit(layout, {action:"add", room});
  }
  const {save} = newVault.compile(starter, layout, {vaultNumber:"642", slot:3, date:new Date("2026-12-05T17:00:00Z")});
  const roomAt = (row, col) => save.vault.rooms.find(room => room.row === row && room.col === col);
  const staffed = roomAt(0, 10);
  const worker = save.dwellers.dwellers[0].serializeId;
  staffed.dwellers.push(worker);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker);
  save.syntheticRoomEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  return {
    bytes:encrypt(codec.stringify(save)),
    staffed:staffed.deserializeID,
    connector:roomAt(0, 13).deserializeID,
    mergeId:roomAt(2, 6).deserializeID,
    mergeOther:roomAt(2, 3).deserializeID,
    removeId:roomAt(1, 6).deserializeID
  };
}

function expectedEdit(json, edit) {
  const save = codec.parse(json);
  const rooms = save.vault.rooms;
  if (edit.action === "build") {
    assert.equal(edit.type, "storage", "the independently specified fixture builds a Storage room");
    const id = ++save.constructMgr.roomDeserializeID;
    rooms.push({
      emergencyDone:false, type:"Storage", class:"Facility", mergeLevel:edit.size, row:edit.row, col:edit.col,
      power:true, roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level:edit.level,
      dwellers:[], deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:id,
      assignedDecoration:"", roomVisibility:false, roomOutline:false
    });
    return {after:codec.stringify(save), roomId:id};
  }
  const sourceIndex = rooms.findIndex(room => room.deserializeID === edit.id);
  assert.ok(sourceIndex >= 0, "the test's source room exists");
  if (edit.action === "remove") {
    rooms.splice(sourceIndex, 1);
  } else if (edit.action === "move") {
    Object.assign(rooms[sourceIndex], {row:edit.row, col:edit.col});
  } else if (edit.action === "upgrade") {
    rooms[sourceIndex].level += 1;
  } else {
    assert.equal(edit.action, "merge");
    const source = rooms[sourceIndex];
    const otherIndex = rooms.findIndex(room => room.deserializeID === edit.other);
    assert.ok(otherIndex >= 0 && sourceIndex !== otherIndex, "the test's merge partner exists and differs");
    const other = rooms[otherIndex];
    source.col = Math.min(source.col, other.col);
    source.mergeLevel += other.mergeLevel;
    source.level = Math.max(source.level, other.level);
    rooms.splice(otherIndex, 1);
  }
  return {after:codec.stringify(save), roomId:edit.id};
}

async function openRoomEdits(page, input) {
  await page.locator("#sav_file").setInputFiles({name:input.filename, mimeType:"application/octet-stream", buffer:input.bytes});
  await page.waitForFunction(filename => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === filename && !session.loading;
  }, input.filename);
  await button(page, "Vault planner").click();
  if (!(await page.locator("#existing-room-action").isVisible())) await button(page, "Edit existing vault").click();
  await page.locator("#existing-room-action").waitFor();
}

const draft = (page, field) => page.locator("#existing-room-" + field);

async function choose(control, value) {
  const option = control.locator(`option[value="${value}"], option[value="number:${value}"], option[value="string:${value}"]`);
  await control.selectOption(await option.getAttribute("value"));
}

async function amount(control, value) {
  if (!(await control.isEnabled())) assert.equal(await control.inputValue(), String(value), "the fixed edit field has the expected value");
  else if (await control.evaluate(element => element.tagName) === "SELECT") await choose(control, value);
  else await control.fill(String(value));
}

async function setEdit(page, edit) {
  const action = draft(page, "action");
  if (await action.isEnabled()) await choose(action, edit.action);
  else assert.equal(await action.inputValue(), edit.action, "the fixed action matches the requested edit");
  if (edit.action === "build") {
    await choose(draft(page, "type"), edit.type);
    for (const [key, value] of [
      ["floor", edit.row + 1], ["column", edit.col + 1], ["size", edit.size], ["level", edit.level]
    ]) await amount(draft(page, key), value);
  } else {
    await choose(draft(page, "selected"), edit.id);
    if (edit.action === "merge" && edit.other !== undefined) await choose(draft(page, "other"), edit.other);
    if (edit.action === "move") {
      await amount(draft(page, "floor"), edit.row + 1);
      await amount(draft(page, "column"), edit.col + 1);
    }
  }
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index};
  });
}

async function download(page, name, filename) {
  const pending = page.waitForEvent("download");
  await button(page, name).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function applyRoomEdit(page, edit) {
  const before = await snapshot(page);
  const expected = expectedEdit(before.json, edit);
  await setEdit(page, edit);
  const name = actionName[edit.action];
  const preview = button(page, "Preview room " + name);
  if (!(await preview.isEnabled())) {
    const reason = await page.locator("#existing-room-workspace .help-block").innerText();
    assert.fail("The selected room should support " + name + ". " + reason);
  }
  await preview.click();
  await review(page).waitFor();
  if (edit.name) {
    const verb = edit.action.charAt(0).toUpperCase() + edit.action.slice(1);
    assert.equal(await page.locator("#existing-room-preview-heading").innerText(), verb + " " + edit.name);
  }
  if (edit.capacity) assert.equal(await page.locator("#existing-room-capacity").innerText(), edit.capacity);
  const previewed = await snapshot(page);
  assert.ok(previewed.json === before.json && previewed.index === before.index && previewed.count === before.count,
    "preparing a room edit leaves the entire working vault and its history unchanged");
  await button(page, "Apply room " + name).click();
  const after = await snapshot(page);
  assert.equal(after.count, before.count + 1, "the room edit is one history step");
  assert.ok(after.json === expected.after, "only the independently identified room fields change");
  return expected;
}

async function applyRoomEditsAndDownload(page, input, edits) {
  await openRoomEdits(page, input);
  const before = await snapshot(page);
  assert.ok(before.json === codec.stringify(codec.parse(decrypt(input.bytes))), "the uploaded save is read without mutation");
  let after = before.json;
  const ids = [];
  for (const edit of edits) {
    const expected = await applyRoomEdit(page, edit);
    after = expected.after;
    ids.push(expected.roomId);
  }
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === after, "the encrypted download matches the exact expected save");
  return {bytes, ids};
}

async function applyRoomEditAndDownload(page, input, edit) {
  const {bytes, ids:[roomId]} = await applyRoomEditsAndDownload(page, input, [edit]);
  return {bytes, roomId};
}

async function assertBlocked(page, input, edit, reason) {
  const before = await snapshot(page);
  await setEdit(page, edit);
  const action = actionName[edit.action];
  const preview = button(page, "Preview room " + action);
  await preview.waitFor();
  const enabled = await preview.isEnabled();
  const message = enabled
    ? page.locator("#existing-room-error")
    : page.locator("#existing-room-workspace .help-block");
  if (enabled) await preview.click();
  await message.waitFor();
  assert.match(await message.innerText(), reason);
  await review(page).waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply room " + action).isVisible(), false);
  const after = await snapshot(page);
  assert.equal(after.index, before.index, "a blocked room edit adds no history step");
  assert.equal(after.count, before.count, "a blocked room edit leaves the entire history unchanged");
  assert.ok(after.json === codec.stringify(codec.parse(decrypt(input.bytes))),
    "a blocked room edit preserves the entire vault");
}

async function regression(page) {
  const test = fixture();
  await button(page, "Vault planner").click();
  await button(page, "Load starter layout").click();
  const originalPlan = await download(page, "Download plan", "vault-plan.json");

  const input = {filename:"RoomEditChecks.sav", bytes:test.bytes};
  const build = {action:"build", type:"storage", row:1, col:10, size:2, level:2};
  const merge = {action:"merge", id:test.mergeId, other:test.mergeOther};
  const remove = {action:"remove", id:test.removeId};
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {...build, col:9}, /overlap|occupied/i);
  await assertBlocked(page, input, {...build, row:3, col:3}, /rock|terrain/i);
  await assertBlocked(page, input, {...build, col:18}, /connect|reachable/i);
  await assertBlocked(page, input, {...remove, id:test.staffed}, /vacate the room/i);
  await assertBlocked(page, input, {...remove, id:test.connector}, /connect|reachable/i);
  await choose(draft(page, "action"), "merge");
  await choose(draft(page, "selected"), test.removeId);
  assert.equal(await button(page, "Preview room merge").isEnabled(), false);
  assert.match(await page.locator("#existing-room-workspace .help-block").innerText(), /eligible adjacent merge partner/i);

  await setEdit(page, build);
  await button(page, "Preview room build").click();
  await review(page).waitFor();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes),
    "the build preview leaves the encrypted save unchanged");
  await amount(draft(page, "column"), 12);
  await review(page).waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply room build").isVisible(), false);

  for (const edit of [build, merge, remove]) {
    const source = {filename:"RoomCheck-" + edit.action + ".sav", bytes:test.bytes};
    const exported = await applyRoomEditAndDownload(page, source, edit);
    await page.locator("#session-undo").click();
    assert.ok((await download(page, "Save vault", source.filename)).equals(test.bytes),
      "Undo restores the original encrypted bytes");
    await page.locator("#session-redo").click();
    assert.ok((await download(page, "Save vault", source.filename)).equals(exported.bytes),
      "Redo restores the exact edited download");

    await openRoomEdits(page, {filename:"Reopened-" + edit.action + ".sav", bytes:exported.bytes});
    const room = page.locator(`#existing-room-grid [data-existing-room="${exported.roomId}"]`);
    assert.equal(await room.count(), edit.action === "remove" ? 0 : 1, "reimport updates the map");
    if (edit.action === "merge") {
      assert.equal(await page.locator(`#existing-room-grid [data-existing-room="${edit.other}"]`).count(), 0,
        "the absorbed room disappears from the map");
    }
  }
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "room editing fits on a narrow screen");
  await button(page, "Blueprint").click();
  assert.ok((await download(page, "Download plan", "vault-plan.json")).equals(originalPlan),
    "building, merging and removing live rooms leave the separate blueprint intact");
}

module.exports = {applyRoomEdit, applyRoomEditAndDownload, applyRoomEditsAndDownload, assertBlocked, download, openRoomEdits, setEdit, snapshot};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: building, merging and removing rooms in existing vaults, guarded placement, stale preview, exact encrypted exports and Undo/Redo");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
