"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {assertBlocked, download, openRoomEdits, setEdit, snapshot} = require("./vault-room-edits.browser.test.js");
const planner = require("../js/vault-plan.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const button = (page, name) => page.getByRole("button", {name, exact:true});
const build = (type, row, col, size, level) => ({action:"build", type, row, col, size, level});
const catalog = {
  reactor: {name:"Nuclear reactor", type:"Energy2", class:"Production"},
  garden: {name:"Garden", type:"Hydroponic", class:"Production"},
  purification: {name:"Water purification", type:"Water2", class:"Production"},
  bottler: {name:"Nuka-Cola bottler", type:"NukaCola", class:"Production"},
  medbay: {name:"Medbay", type:"MedBay", class:"Consumable"},
  science: {name:"Science lab", type:"ScienceLab", class:"Consumable"}
};
const groups = {
  production: [build("reactor", 0, 19, 2, 3), build("garden", 1, 6, 1, 2),
    build("purification", 1, 10, 2, 2), build("bottler", 2, 10, 1, 1)],
  consumables: [build("medbay", 1, 10, 2, 2), build("science", 2, 10, 1, 3)]
};

function fixture() {
  const starter = read("presets/PlannerStarter.json");
  let plan = newVault.starterPlan(starter);
  for (const room of [{type:"power", row:0, col:10, size:2, level:3}, {type:"living", row:0, col:16, size:1, level:1}]) {
    plan = planner.edit(plan, {action:"add", room});
  }
  const {save} = newVault.compile(starter, plan, {vaultNumber:"643", slot:3, date:new Date("2026-12-05T17:00:00Z")});
  const worker = save.dwellers.dwellers[0];
  const power = save.vault.rooms.find(room => room.type === "Geothermal");
  worker.savedRoom = power.deserializeID;
  worker.assigned = true;
  power.dwellers.push(worker.serializeId);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  save.syntheticBuildCatalog = codec.parse('{"integer":9007199254740995,"fraction":0.123456789012345678905}');
  return encrypt(codec.stringify(save));
}

function appendExpected(save, room) {
  const id = ++save.constructMgr.roomDeserializeID;
  const {type, class:kind} = catalog[room.type];
  const zeros = Object.fromEntries(Object.keys(save.vault.storage.resources).map(name => [name, 0]));
  save.vault.rooms.push({
    emergencyDone:false, type, class:kind, mergeLevel:room.size, row:room.row, col:room.col,
    power:true, roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level:room.level,
    dwellers:[], deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:id,
    assignedDecoration:"", roomVisibility:false, roomOutline:false, storage:{resources:zeros, bonus:zeros},
    numberOfProductionCycle:0, ExperienceRewardIsDirty:false
  });
  return id;
}

async function exportBuildGroup(page, input, group) {
  const rooms = groups[group];
  assert.ok(rooms, "the requested fixture group exists");
  const expected = codec.parse(decrypt(input.bytes));
  await openRoomEdits(page, input);
  const ids = [];
  for (const room of rooms) {
    const before = await snapshot(page);
    assert.ok(before.json === codec.stringify(expected), "the working save matches the prior expected state");
    await setEdit(page, room);
    await button(page, "Preview room build").click();
    const review = page.locator("#existing-room-preview");
    await review.waitFor();
    assert.match(await review.innerText(), new RegExp(`Build ${catalog[room.type].name}\\s+Floor ${room.row + 1}, column ${room.col + 1} · level ${room.level} / size ${room.size}`));
    const previewed = await snapshot(page);
    assert.ok(previewed.json === before.json && previewed.index === before.index && previewed.count === before.count,
      "preview leaves the vault and its undo history unchanged");
    await button(page, "Apply room build").click();
    ids.push(appendExpected(expected, room));
    const after = await snapshot(page);
    assert.equal(after.count, before.count + 1, "each room build is one history step");
    assert.ok(after.json === codec.stringify(expected), "only the new room and ID counter changed");
  }
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === codec.stringify(expected), "the browser's encrypted download matches the exact intended save");
  return {bytes, ids};
}

async function regression(page) {
  const bytes = fixture();
  const input = {filename:"BuildCatalogChecks.sav", bytes};
  await openRoomEdits(page, input);
  await assertBlocked(page, input, build("reactor", 0, 0, 1, 1), /reserved terrain/i);
  await assertBlocked(page, input, build("medbay", 1, 9, 1, 2), /overlap/i);
  await assertBlocked(page, input, build("garden", 0, 22, 1, 2), /connect/i);
  await assertBlocked(page, input, build("purification", 0, 22, 2, 2), /beyond the vault grid/i);
  await assertBlocked(page, input, build("science", 2, 10, 1, 4), /size and upgrade level/i);

  await setEdit(page, groups.consumables[0]);
  await button(page, "Preview room build").click();
  await page.locator("#existing-room-preview").waitFor();
  await setEdit(page, groups.consumables[1]);
  await page.locator("#existing-room-preview").waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply room build").isVisible(), false);

  for (const [group, rooms] of Object.entries(groups)) {
    const source = {filename:`BuildCatalog-${group}.sav`, bytes};
    const result = await exportBuildGroup(page, source, group);
    for (const _ of rooms) await page.locator("#session-undo").click();
    assert.ok((await download(page, "Save vault", source.filename)).equals(bytes), "Undo restores the encrypted original byte for byte");
    for (const _ of rooms) await page.locator("#session-redo").click();
    assert.ok((await download(page, "Save vault", source.filename)).equals(result.bytes), "Redo restores the exact edited download");

    const reopened = {filename:`ReopenedBuildCatalog-${group}.sav`, bytes:result.bytes};
    await openRoomEdits(page, reopened);
    for (const [index, id] of result.ids.entries()) {
      const item = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
      assert.match(await item.getAttribute("aria-label"), new RegExp(catalog[rooms[index].type].name, "i"));
    }
    if (group === "production") {
      await assertBlocked(page, reopened, build("bottler", 2, 13, 1, 1), /touch a room it can merge/i);
    }
  }
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the expanded room catalog fits a narrow screen");
}

module.exports = {exportBuildGroup};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: six existing-vault builds, exact encrypted room records, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
