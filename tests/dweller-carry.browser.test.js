"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {scenario, makeItem, codec} = require("./dweller-carry.test.js");
const read = name => fs.readFileSync(path.resolve(__dirname, "..", name), "utf8");
const button = (page, name) => page.getByRole("button", {name, exact:true});

async function download(page, name) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function open(page, filename, bytes) {
  await page.locator("#sav_file").setInputFiles({name:filename, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(name => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === name && !session.loading;
  }, filename);
  await page.getByRole("button", {name:/^Explorers\s+2$/}).click();
  await button(page, "Explorer Avery").click();
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), index:session.index, count:session.count};
  });
}

async function run(page) {
  const clean = codec.stringify(scenario(codec.parse(read("presets/PlannerStarter.json"))).save);
  const input = encrypt(clean);
  const filename = "CarryEditor.sav";
  await open(page, filename, input);
  const panel = page.locator("#explorer-carried");
  const preview = panel.locator("#carry-preview");
  const remove = index => panel.locator(`input[data-carry-remove="${index}"]`);
  assert.match(await panel.innerText(), /2 of 100 carried slots used/);
  assert.equal(await remove(2).count(), 0, "recipe entry stays protected");
  assert.equal(await remove(3).count(), 0, "Ultracite stays protected");
  const before = await snapshot(page);
  assert.equal(before.json, clean);

  await remove(0).check();
  await panel.locator("#carry-type").selectOption("Junk");
  await panel.locator("#carry-item").selectOption("string:ToyCar");
  const quantity = panel.locator("#carry-quantity");
  await quantity.fill("100");
  await button(page, "Preview carried inventory").click();
  assert.match(await panel.locator("#carry-error").innerText(), /101 of 100/);
  assert.deepEqual(await snapshot(page), before, "over-capacity drafts do not write to the save");

  await quantity.fill("2");
  await button(page, "Preview carried inventory").click();
  await preview.waitFor();
  assert.match(await preview.innerText(), /2 → 3/);
  assert.match(await preview.innerText(), /Remove AlarmClock/);
  assert.deepEqual(await snapshot(page), before, "review does not alter the vault or history");
  await quantity.fill("1");
  await preview.waitFor({state:"hidden"});
  await quantity.fill("2");
  await button(page, "Preview carried inventory").click();
  await button(page, "Apply carried inventory").click();

  const expected = codec.parse(clean);
  const items = expected.vault.wasteland.teams[0].teamEquipment.inventory.items;
  items.splice(0, 1);
  items.push(makeItem("ToyCar","Junk"), makeItem("ToyCar","Junk"));
  const after = await snapshot(page);
  assert.equal(after.json, codec.stringify(expected));
  assert.equal(after.count, before.count + 1);
  assert.match(await panel.innerText(), /3 of 100 carried slots used/);
  const exported = await download(page, filename);
  assert.equal(decrypt(exported), after.json, "encrypted download contains the exact edit");

  await page.locator("#session-undo").click();
  assert.ok((await download(page, filename)).equals(input), "Undo restores the exact imported file");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, filename)).equals(exported), "Redo restores the exact modified file");
  await open(page, filename, exported);
  assert.match(await panel.innerText(), /3 of 100 carried slots used/);
  await button(page, "Explorer Quinn").click();
  assert.match(await panel.innerText(), /Choose a solo expedition/);
  assert.equal(await button(page, "Preview carried inventory").isVisible(), false, "quest inventories stay read-only");

  await page.setViewportSize({width:390,height:844});
  await page.getByRole("button", {name:/^Dwellers\s+7$/}).click();
  await button(page, "Explorer Avery").click();
  await button(page, "View expedition inventory").click();
  assert.match(await panel.innerText(), /3 of 100 carried slots used/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "the carried editor fits a narrow screen");
}

withBrowser(run).then(() => {
  console.log("PASS: carried inventory preview, capacity and quest guards, exact encrypted export, Undo/Redo, reimport and narrow layout");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
