"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {decrypt, encrypt} = require("./admission.browser.test.js");
const {assertBlocked, download, openRoomEdits, setEdit, snapshot} = require("./vault-room-edits.browser.test.js");
const {fixture:normalFixture} = require("./vault-training-room-builds.browser.test.js");

const codec = new Function(fs.readFileSync(path.join(__dirname, "../js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const mine = {action:"build", type:"ultracite-mine", name:"Ultracite Mine", nativeType:"UltraciteMining",
  nativeClass:"Production", row:1, col:10, size:3, level:1};
const workshop = {action:"build", type:"ultracite-weapon", name:"Ultracite Weapon Workshop", nativeType:"UltraciteWeaponFactory",
  nativeClass:"Crafting", row:2, col:10, size:3, level:1};
const button = (page, name) => page.getByRole("button", {name, exact:true});

function fixture(seasonId = "UltraciteFever_27_03") {
  const save = codec.parse(decrypt(normalFixture()));
  save.seasonId = seasonId;
  save.vault.ultracite = [{r:mine.row, c:mine.col}, {r:3, c:0}];
  return encrypt(codec.stringify(save));
}

function buildExpected(save, room) {
  const id = ++save.constructMgr.roomDeserializeID;
  const record = {
    emergencyDone:false, type:room.nativeType, class:room.nativeClass, mergeLevel:room.size, row:room.row, col:room.col,
    power:true, roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level:room.level,
    dwellers:[], deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:id,
    assignedDecoration:"", roomVisibility:false, roomOutline:false
  };
  if (room.type === mine.type) {
    const resources = Object.fromEntries(Object.keys(save.vault.storage.resources).map(name => [name, 0]));
    record.storage = {resources, bonus:resources};
    record.numberOfProductionCycle = 0;
    record.ExperienceRewardIsDirty = false;
    save.vault.ultracite = save.vault.ultracite.filter(({r, c}) => r !== room.row || c !== room.col);
  } else {
    record.IngredientItemIds = [];
    record.CraftingItemId = null;
    record.CompletedTime = 0;
  }
  save.vault.rooms.push(record);
  return id;
}

async function exportUltraciteBuilds(page, input, placements = [mine, workshop]) {
  await openRoomEdits(page, input);
  const expected = codec.parse(decrypt(input.bytes));
  const ids = [];
  for (const placement of placements) {
    const room = {...(placement.type === mine.type ? mine : workshop), ...placement};
    const before = await snapshot(page);
    await setEdit(page, room);
    await button(page, "Preview room build").click();
    const review = page.locator("#existing-room-preview");
    await review.waitFor();
    assert.equal(await page.locator("#existing-room-preview-heading").innerText(), "Build " + room.name);
    assert.match(await review.innerText(), new RegExp(`Floor ${room.row + 1}, column ${room.col + 1} · level ${room.level} / size 3`));
    if (room.type === mine.type) assert.match(await review.innerText(), /uses \d+ Ultracite deposit/i);
    assert.deepEqual(await snapshot(page), before, "preview preserves the exact save and history");
    await button(page, "Apply room build").click();
    ids.push(buildExpected(expected, room));
    const after = await snapshot(page);
    assert.equal(after.count, before.count + 1, "each build creates one history step");
    assert.ok(after.json === codec.stringify(expected), "build changes only the independently expected records");
  }
  const bytes = await download(page, "Save vault", input.filename);
  assert.ok(decrypt(bytes) === codec.stringify(expected), "the encrypted download matches the exact expected save");
  return {bytes, ids};
}

async function regression(page) {
  const input = {filename:"Vault4.sav", bytes:fixture()};
  await openRoomEdits(page, input);
  const action = page.locator("#existing-room-action");
  assert.equal(await action.inputValue(), "build");
  assert.equal(await action.isEnabled(), true);
  assert.equal(await action.locator('option[value="merge"]').isEnabled(), true);
  const feverOptions = await page.locator("#existing-room-type option").allTextContents();
  for (const name of ["Diner", mine.name, workshop.name]) assert.ok(feverOptions.includes(name));
  await assertBlocked(page, input, {...mine, row:2}, /ultracite deposit/i);
  await assertBlocked(page, input, {...mine, col:11}, /start of a saved ultracite deposit/i);
  await assertBlocked(page, input, {...workshop, row:1}, /ultracite|reserved terrain/i);
  await assertBlocked(page, input, {...workshop, col:18}, /beyond the vault grid/i);

  const result = await exportUltraciteBuilds(page, input);
  for (const _ of result.ids) await page.locator("#session-undo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(input.bytes), "Undo restores deposit and original bytes");
  for (const _ of result.ids) await page.locator("#session-redo").click();
  assert.ok((await download(page, "Save vault", input.filename)).equals(result.bytes), "Redo restores the exact download");

  await openRoomEdits(page, {filename:"ReopenedVault4.sav", bytes:result.bytes});
  for (const [index, room] of [mine, workshop].entries()) {
    const item = page.locator(`#existing-room-grid [data-existing-room="${result.ids[index]}"]`);
    assert.equal(await item.getAttribute("aria-label"), `${room.name} · Floor ${room.row + 1}, column ${room.col + 1} · level 1 / size 3`);
    assert.equal(await item.evaluate(element => element.style.gridColumnEnd), "span 9");
  }
  await openRoomEdits(page, {filename:"NormalVault.sav", bytes:normalFixture()});
  assert.equal(await action.isEnabled(), true);
  assert.equal(await action.locator('option[value="merge"]').isEnabled(), true);
  await action.selectOption("build");
  assert.equal(await page.locator('#existing-room-type option[value$="ultracite-mine"], #existing-room-type option[value$="ultracite-weapon"]').count(), 0);

  const earlierFever = {filename:"EarlierFever.sav", bytes:fixture("UltraciteFever")};
  await openRoomEdits(page, earlierFever);
  assert.equal(await action.inputValue(), "build");
  assert.equal(await action.locator('option[value="merge"]').isEnabled(), true);
  assert.deepEqual(await page.locator("#existing-room-type option").allTextContents(), feverOptions);
  await page.locator("#sav_file").setInputFiles({
    name:"UnknownSeason.sav", mimeType:"application/octet-stream", buffer:fixture("UnknownSeason")
  });
  await page.waitForFunction(() => angular.element(document.body).scope().fileName === "UnknownSeason.sav");
  await button(page, "Vault planner").click();
  const error = page.locator("#existing-room-error");
  await error.waitFor();
  assert.match(await error.innerText(), /ultracite fever|supported seasonal/i);
  assert.equal(await action.count(), 0);
}

module.exports = {fixture, exportUltraciteBuilds};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: seasonal Ultracite builds, deposit and mode guards, exact downloads, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
