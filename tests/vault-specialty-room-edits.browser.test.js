"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {applyRoomEdit, assertBlocked, download, openRoomEdits, setEdit, snapshot} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const catalog = [
  {planType:"reactor", type:"Energy2", name:"Nuclear reactor", row:1, size:2},
  {planType:"garden", type:"Hydroponic", name:"Garden", row:2, size:1},
  {planType:"purification", type:"Water2", name:"Water purification", row:3, size:2},
  {planType:"bottler", type:"NukaCola", name:"Nuka-Cola bottler", row:4, size:1},
  {planType:"medbay", type:"MedBay", name:"Medbay", row:5, size:2},
  {planType:"science", type:"ScienceLab", name:"Science lab", row:6, size:1}
];

function fixture({date = new Date("2026-12-05T17:00:00Z"), vaultNumber = "644", rooms = catalog, resources = {}} = {}) {
  const starter = codec.parse(read("presets/PlannerStarter.json"));
  const additions = [{type:"power", row:0, col:10, size:2, level:3}];
  const cleared = new Set();
  for (const {planType, row, size} of rooms) {
    const col = 6 - size * 3;
    additions.push({type:planType, row, col, size, level:2}, {type:planType, row, col:6, size:1, level:1});
    if (row > 2) additions.push({type:"elevator", row, col:9, size:1, level:1});
    for (let cell = col; cell < 10 + size * 3; cell++) cleared.add(`${row}:${cell}`);
  }
  starter.vault.rocks = starter.vault.rocks.filter(({r, c}) => !cleared.has(`${r}:${c}`));
  const text = codec.stringify(starter);
  let plan = newVault.starterPlan(text);
  for (const room of additions) plan = planner.edit(plan, {action:"add", room});
  const {save} = newVault.compile(text, plan, {vaultNumber, slot:3, date});
  Object.assign(save.vault.storage.resources, resources);
  const worker = save.dwellers.dwellers[0];
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  worker.savedRoom = power.deserializeID;
  worker.assigned = true;
  power.dwellers.push(worker.serializeId);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  return encrypt(codec.stringify(save));
}

function roomEdits(bytes, action, rooms = catalog) {
  const {vault} = codec.parse(decrypt(bytes));
  return rooms.map(({type, name, row, size}) => {
    const outer = vault.rooms.find(room => room.type === type && room.row === row && room.col === 6 - size * 3);
    const inner = vault.rooms.find(room => room.type === type && room.row === row && room.col === 6);
    assert.ok(outer && inner, "each test floor has its two matching rooms");
    assert.deepEqual([outer.mergeLevel, outer.level, inner.mergeLevel, inner.level], [size, 2, 1, 1]);
    const edit = {action, id:outer.deserializeID, name};
    if (action === "merge") Object.assign(edit, {id:inner.deserializeID, other:outer.deserializeID});
    if (action === "move") Object.assign(edit, {row, col:10});
    return edit;
  });
}

async function exportRoomEdits(page, input, action, rooms = catalog) {
  const edits = roomEdits(input.bytes, action, rooms);
  await openRoomEdits(page, input);
  assert.ok((await snapshot(page)).json === codec.stringify(codec.parse(decrypt(input.bytes))), "the uploaded save is read without mutation");
  let exact;
  for (const edit of edits) {
    const {after} = await applyRoomEdit(page, edit);
    exact = after;
  }
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === exact, "the real encrypted download contains exactly the requested room edits");
  return {bytes, edits};
}

async function checkEditMatrix(page, bytes, fixtureName, rooms = catalog) {
  for (const action of ["move", "merge", "upgrade", "remove"]) {
    const source = {filename:`${fixtureName}-${action}.sav`, bytes};
    const exported = await exportRoomEdits(page, source, action, rooms);
    for (const _ of exported.edits) await page.locator("#session-undo").click();
    assert.ok((await download(page, "Save vault", source.filename)).equals(bytes), "Undo restores the exact encrypted original");
    for (const _ of exported.edits) await page.locator("#session-redo").click();
    assert.ok((await download(page, "Save vault", source.filename)).equals(exported.bytes), "Redo restores the exact edited download");

    const reopened = {filename:"Reopened-" + source.filename, bytes:exported.bytes};
    await openRoomEdits(page, reopened);
    const room = id => page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
    for (const [index, edit] of exported.edits.entries()) {
      const {name, row, size} = rooms[index];
      if (action === "remove") {
        assert.equal(await room(edit.id).count(), 0, "removed room is absent after reimport");
        continue;
      }
      let label = `${name} · Floor ${row + 1}, column `;
      if (action === "move") label += `11 · level 2 / size ${size}`;
      if (action === "merge") {
        label += `${7 - size * 3} · level 2 / size ${size + 1}`;
        assert.equal(await room(edit.other).count(), 0, "the absorbed room is absent after reimport");
      }
      if (action === "upgrade") label += `${7 - size * 3} · level 3 / size ${size}`;
      assert.equal(await room(edit.id).getAttribute("aria-label"), label, "reimport shows the exact edited footprint and level");
    }
    if (action === "upgrade") await assertBlocked(page, reopened, {action, id:exported.edits[0].id}, /maximum upgrade level/i);
  }
}

async function checkWorkingRoom(page, bytes) {
  const save = codec.parse(decrypt(bytes));
  const science = roomEdits(bytes, "move").find(edit => edit.name === "Science lab");
  const lab = save.vault.rooms.find(room => room.deserializeID === science.id);
  const worker = save.dwellers.dwellers[1];
  worker.savedRoom = -1;
  worker.assigned = true;
  lab.dwellers.push(worker.serializeId);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  const taskId = ++save.taskMgr.id;
  lab.currentStateName = "Working";
  lab.currentState = {taskId, notificationId:"-1"};
  lab.storage.resources.RadAway = 1.25;
  save.taskMgr.tasks.push({id:taskId, paused:false, startTime:20, endTime:110, rescheduleToOldest:true});

  const staffed = encrypt(codec.stringify(save));
  for (const action of ["move", "upgrade"]) {
    const input = {filename:`WorkingLab-${action}.sav`, bytes:staffed};
    await openRoomEdits(page, input);
    const {after} = await applyRoomEdit(page, {...science, action});
    const exported = await download(page, "Save vault", input.filename);
    assert.ok(decrypt(exported) === after, "the export retains the working lab's task, workers and resources");
  }
  const input = {filename:"WorkingLab-Remove.sav", bytes:staffed};
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {action:"remove", id:science.id}, /vacate.*finish production/i);
}

async function regression(page) {
  const save = codec.parse(decrypt(fixture()));
  save.syntheticSpecialtyRoomEdits = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  const bytes = encrypt(codec.stringify(save));
  const input = {filename:"SpecialtyRoomChecks.sav", bytes};
  const medbay = roomEdits(bytes, "move").find(edit => edit.name === "Medbay");
  await openRoomEdits(page, input);
  await assertBlocked(page, input, {...medbay, col:6}, /overlap/i);

  const stored = save.vault.rooms.find(room => room.deserializeID === medbay.id);
  stored.storage.resources.StimPack = 1;
  const storedInput = {filename:"StoredRoomProduction.sav", bytes:encrypt(codec.stringify(save))};
  await openRoomEdits(page, storedInput);
  await assertBlocked(page, storedInput, {action:"remove", id:medbay.id}, /collect.*stored production/i);

  await checkEditMatrix(page, bytes, "Specialty");
  await checkWorkingRoom(page, bytes);

  await page.setViewportSize({width:390, height:844});
  await openRoomEdits(page, {filename:"NarrowSpecialtyRooms.sav", bytes});
  const merge = roomEdits(bytes, "merge").find(edit => edit.name === "Science lab");
  await setEdit(page, merge);
  await page.getByRole("button", {name:"Preview room merge", exact:true}).click();
  await page.locator("#existing-room-preview").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the specialty room preview fits a narrow screen");
}

module.exports = {fixture, roomEdits, exportRoomEdits, checkEditMatrix};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: all 24 specialty room edits, working Science Lab, exact browser downloads, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
