"use strict";

const assert = require("node:assert/strict");
const {withBrowser} = require("./batch.browser.test.js");
const {addRoom} = require("./new-vault-crew.browser.test.js");
const {assertBlocked, download, openRoomEdits, setEdit} = require("./vault-room-edits.browser.test.js");
const {fixture, exportNewVault, exportExistingVault} = require("./vault-training-room-builds.browser.test.js");

const workshops = [
  {type:"weapon", savedType:"WeaponFactory", name:"Weapon workshop", row:1, col:0, level:1},
  {type:"outfit", savedType:"OutfitFactory", name:"Outfit workshop", row:1, col:10, level:2},
  {type:"theme", savedType:"DesignFactory", name:"Theme workshop", row:2, col:10, level:3}
].map(room => ({...room, roomClass:"Crafting", size:3}));

const button = (page, name) => page.getByRole("button", {name, exact:true});
const control = (page, name) => page.locator("#plan-" + name);
const build = (room, changes = {}) => ({action:"build", ...room, ...changes});
const exportNewWorkshopVault = (page, vaultNumber) => exportNewVault(page, vaultNumber, false, workshops);
const exportExistingWorkshopVault = (page, input) => exportExistingVault(page, input, workshops);

async function checkNewVaultGuards(page) {
  const [weapon, , theme] = workshops;
  await button(page, "Vault planner").click();
  await control(page, "load-starter").click();
  await control(page, "level").fill("3");
  for (const room of workshops) {
    await control(page, "type").selectOption(room.type);
    assert.equal(await control(page, "size").isDisabled(), true);
    assert.equal(await control(page, "size").inputValue(), "3");
  }
  assert.equal(await control(page, "level").inputValue(), "3");
  await addRoom(page, {...theme, level:4});
  assert.match(await control(page, "status").innerText(), /size or upgrade level/i);

  await addRoom(page, {...weapon, col:18});
  assert.match(await control(page, "status").innerText(), /beyond the planning grid/i);
  await addRoom(page, {...weapon, row:3, col:14});
  assert.match(await control(page, "warning-list").innerText(), /crosses rock/i);
  await button(page, "Download playable vault").click();
  assert.match(await control(page, "playable-status").innerText(), /vault not exported/i);
}

async function regression(page) {
  await checkNewVaultGuards(page);
  await exportNewWorkshopVault(page, "652");

  const bytes = fixture();
  const input = {filename:"WorkshopBuilds.sav", bytes};
  const [weapon, , theme] = workshops;
  await openRoomEdits(page, input);
  for (const room of workshops) {
    await setEdit(page, build(room));
    const size = page.locator("#existing-room-size");
    assert.equal(await size.isDisabled(), true);
    assert.equal(await size.inputValue(), "3");
  }
  assert.equal(await page.locator("#existing-room-level").isEnabled(), true);
  await assertBlocked(page, input, build(theme, {level:4}), /size and upgrade level/i);
  await assertBlocked(page, input, build(weapon, {row:0}), /reserved terrain/i);
  await assertBlocked(page, input, build(weapon, {col:8}), /overlap/i);
  await assertBlocked(page, input, build(weapon, {col:18}), /beyond the vault grid/i);
  await assertBlocked(page, input, build(theme, {row:3, col:14}), /overlaps rocks/i);
  await assertBlocked(page, input, build(weapon, {col:12}), /connect the destination/i);

  const result = await exportExistingWorkshopVault(page, input);
  for (const _ of workshops) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(bytes), "Undo restores the exact encrypted original");
  for (const _ of workshops) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact workshop export");

  const reopened = {filename:"ReopenedWorkshopBuilds.sav", bytes:result.bytes};
  await openRoomEdits(page, reopened);
  for (const [index, id] of result.ids.entries()) {
    const {name, row, col, level} = workshops[index];
    const room = page.locator(`#existing-room-grid [data-existing-room="${id}"]`);
    assert.equal(await room.getAttribute("aria-label"), `${name} · Floor ${row + 1}, column ${col + 1} · level ${level} / size 3`);
    assert.equal(await room.evaluate(element => element.style.gridColumnEnd), "span 9");
  }
  await page.setViewportSize({width:390, height:844});
  await setEdit(page, build(theme));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the workshop build controls fit a narrow screen");
}

module.exports = {exportNewWorkshopVault, exportExistingWorkshopVault};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: three workshop builds in both planner modes, fixed nine-tile footprints, exact encrypted downloads, guards, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
