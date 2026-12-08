"use strict";

const assert = require("node:assert/strict");
const {withBrowser} = require("./batch.browser.test.js");
const {addRoom} = require("./new-vault-crew.browser.test.js");
const {assertBlocked, download, openRoomEdits, setEdit} = require("./vault-room-edits.browser.test.js");
const {fixture, exportNewVault, exportExistingVault} = require("./vault-training-room-builds.browser.test.js");

const decoration = {
  type:"decoration", savedType:"DecorationFactory", name:"Decoration workshop", roomClass:"Crafting",
  row:1, col:0, size:3, level:1
};
const barber = {
  type:"barber", savedType:"BarberShop", name:"Barbershop", roomClass:"Training",
  row:1, col:10, size:2, level:2
};
const radio = {
  type:"radio", savedType:"Radio", name:"Radio studio", roomClass:"Facility",
  row:2, col:10, size:3, level:3
};
const newRooms = [decoration, barber, radio];
const existingRooms = [decoration, barber, {...radio, size:2}];
const button = (page, name) => page.getByRole("button", {name, exact:true});
const control = (page, name) => page.locator("#plan-" + name);
const build = (room, changes = {}) => ({action:"build", ...room, ...changes});
const exportNewServiceVault = (page, vaultNumber) => exportNewVault(page, vaultNumber, false, newRooms);
const exportExistingServiceVault = (page, input) => exportExistingVault(page, input, existingRooms);

async function checkNewVaultGuards(page) {
  await button(page, "Vault planner").click();
  await control(page, "load-starter").click();
  for (const [room, invalidLevel] of [[barber, 3], [decoration, 4]]) {
    await control(page, "type").selectOption(room.type);
    assert.equal(await control(page, "size").isDisabled(), true);
    assert.equal(await control(page, "size").inputValue(), String(room.size));
    await addRoom(page, {...room, level:invalidLevel});
    assert.match(await control(page, "status").innerText(), /size or upgrade level/i);
  }
  const workshopId = await addRoom(page, {...decoration, level:3});
  assert.match(await page.locator("#plan-issue-" + workshopId).textContent(), /level 1 on Steam/i);
  await button(page, "Download playable vault").click();
  assert.match(await control(page, "playable-status").innerText(), /vault not exported/i);
  const blueprint = JSON.parse(await download(page, "Download plan", "vault-plan.json"));
  assert.equal(blueprint.rooms.find(room => room.id === workshopId).level, 3, "Blueprints preserve the planned upgrade");
  await control(page, "undo").click();

  await control(page, "type").selectOption("radio");
  assert.equal(await control(page, "size").isEnabled(), true);
  await addRoom(page, {...radio, row:0, col:0, size:1});
  assert.match(await control(page, "warning-list").innerText(), /reserved terrain/i);
  await button(page, "Download playable vault").click();
  assert.match(await control(page, "playable-status").innerText(), /vault not exported/i);
}

async function regression(page) {
  await checkNewVaultGuards(page);
  await exportNewServiceVault(page, "653");

  const bytes = fixture();
  const input = {filename:"ServiceRoomBuilds.sav", bytes};
  await openRoomEdits(page, input);
  for (const room of existingRooms) {
    await setEdit(page, build(room));
    const size = page.locator("#existing-room-size");
    assert.equal(await size.isDisabled(), room.type !== "radio");
    assert.equal(await size.inputValue(), String(room.size));
  }
  await setEdit(page, build(decoration));
  assert.equal(await page.locator("#existing-room-level").isDisabled(), true);
  assert.equal(await page.locator("#existing-room-level").inputValue(), "1");
  await assertBlocked(page, input, build(barber, {level:3}), /size and upgrade level/i);
  await assertBlocked(page, input, build(radio, {col:17}), /connect the destination/i);
  await assertBlocked(page, input, build(decoration, {row:0}), /reserved terrain/i);
  await assertBlocked(page, input, build(barber, {row:0}), /overlap/i);

  const result = await exportExistingServiceVault(page, input);
  for (const _ of existingRooms) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(bytes), "Undo restores the exact encrypted original");
  for (const _ of existingRooms) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact room export");

  await openRoomEdits(page, {filename:"ReopenedServiceRoomBuilds.sav", bytes:result.bytes});
  for (const [index, id] of result.ids.entries()) {
    const {name, row, col, size, level} = existingRooms[index];
    const room = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
    assert.equal(await room.getAttribute("aria-label"), `${name} · Floor ${row + 1}, column ${col + 1} · level ${level} / size ${size}`);
    assert.equal(await room.evaluate(element => element.style.gridColumnEnd), `span ${size * 3}`);
  }
}

module.exports = {exportNewServiceVault, exportExistingServiceVault};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: Barbershop, Decoration Workshop and Radio Studio in both planner modes with exact encrypted downloads, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
