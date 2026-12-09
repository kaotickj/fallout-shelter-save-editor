"use strict";

const assert = require("node:assert/strict");
const {withBrowser} = require("./batch.browser.test.js");
const {addRoom} = require("./new-vault-crew.browser.test.js");
const {assertBlocked, download, openRoomEdits, setEdit} = require("./vault-room-edits.browser.test.js");
const {fixture, exportNewVault, exportExistingVault} = require("./vault-training-room-builds.browser.test.js");

const office = {
  type:"overseer", savedType:"Overseer", name:"Overseer's Office", roomClass:"Quest",
  row:1, col:10, size:2, level:1
};
const button = (page, name) => page.getByRole("button", {name, exact:true});
const control = (page, name) => page.locator("#plan-" + name);
const build = changes => ({action:"build", ...office, ...changes});

function exportNewOfficeVault(page, vaultNumber, level = 1) {
  return exportNewVault(page, vaultNumber, false, [{...office, level}]);
}

function exportExistingOfficeVault(page, input, level = 3) {
  return exportExistingVault(page, input, [{...office, level}]);
}

async function checkNewVaultGuards(page) {
  await button(page, "Vault planner").click();
  await control(page, "load-starter").click();
  await control(page, "type").selectOption(office.type);
  assert.equal(await control(page, "size").isDisabled(), true);
  assert.equal(await control(page, "size").inputValue(), "2");
  await addRoom(page, {...office, level:4});
  assert.match(await control(page, "status").innerText(), /size or upgrade level/i);

  await addRoom(page, office);
  const duplicate = await addRoom(page, {...office, row:2});
  assert.match(await page.locator("#plan-issue-" + duplicate).innerText(), /only one overseer/i);
  await button(page, "Download playable vault").click();
  assert.match(await control(page, "playable-status").innerText(), /only one overseer/i);
  const blueprint = JSON.parse(await download(page, "Download plan", "vault-plan.json"));
  assert.equal(blueprint.rooms.filter(room => room.type === office.type).length, 2);
}

async function regression(page) {
  await checkNewVaultGuards(page);
  await exportNewOfficeVault(page, "655");

  const bytes = fixture();
  const input = {filename:"OfficeBuilds.sav", bytes};
  await openRoomEdits(page, input);
  await setEdit(page, build({}));
  const size = page.locator("#existing-room-size");
  assert.equal(await size.isDisabled(), true);
  assert.equal(await size.inputValue(), "2");
  await assertBlocked(page, input, build({col:9}), /overlap/i);
  await assertBlocked(page, input, build({col:17}), /connect the destination/i);
  await assertBlocked(page, input, build({level:4}), /size and upgrade level/i);

  const result = await exportExistingOfficeVault(page, input);
  await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(bytes), "Undo restores the exact encrypted original");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact office export");

  const reopened = {filename:"ReopenedOfficeBuild.sav", bytes:result.bytes};
  await openRoomEdits(page, reopened);
  const room = page.locator(`#existing-room-grid [data-existing-room="${result.ids[0]}"]`);
  assert.equal(await room.getAttribute("aria-label"), "Overseer's Office · Floor 2, column 11 · level 3 / size 2");
  assert.equal(await room.evaluate(element => element.style.gridColumnEnd), "span 6");
  await assertBlocked(page, reopened, build({row:2}), /only one overseer/i);
}

module.exports = {exportNewOfficeVault, exportExistingOfficeVault};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: Overseer's Office in both planner modes, single-office guards, exact downloads, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
