"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const button = (page, name) => page.getByRole("button", {name, exact:true});

async function download(page) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

withBrowser(async page => {
  const save = codec.parse(read("presets/PlannerStarter.json"));
  save.vault.inventory.items = codec.parse('[{"id":"032Pistol","type":"Weapon","precision":9007199254740993},{"id":"AlarmClock","type":"Junk"},{"id":"032Pistol","type":"Weapon","precision":9007199254740995},{"id":"DecorationFixture","type":"Decoration"},{"id":"CSVPet","type":"Pet","extraData":{"uniqueName":"=Buddy","bonus":"Health","bonusValue":0.1234567890123456789}}]');
  const original = codec.stringify(save);
  const bytes = encrypt(original);
  await page.locator("#sav_file").setInputFiles({name:"InventorySelection.sav", mimeType:"application/octet-stream", buffer:bytes});
  await button(page, "Inventory").click();
  const table = page.getByRole("region", {name:"Stored inventory table"});
  const search = page.locator("#inv-search");
  await search.fill("032Pistol");
  assert.equal(await table.getByRole("checkbox").count(), 2);
  const exportCSV = async () => {
    const pending = page.waitForEvent("download");
    await button(page, "Export shown inventory CSV").click();
    const file = await pending;
    assert.equal(file.suggestedFilename(), "vault-inventory.csv");
    return fs.readFileSync(await file.path(), "utf8");
  };
  const filtered = await exportCSV();
  const [header, ...rows] = filtered.trim().split("\r\n");
  assert.match(header, /^"Slot","Type","Item ID","Catalog name"/);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /^"1","Weapon","032Pistol","[^"]+"/);
  assert.match(rows[1], /^"3","Weapon","032Pistol","[^"]+"/);
  await search.fill("csvpet");
  assert.match(await exportCSV(), /"5","Pet","CSVPet","","'=Buddy","Health","0\.1234567890123456789"/);
  assert.ok((await download(page)).equals(bytes), "CSV reports leave the encrypted vault exact");
  await search.fill("032Pistol");
  await table.getByRole("checkbox", {name:"Select 032Pistol item 3"}).check();
  await search.fill("AlarmClock");
  await button(page, "Select shown items").click();
  const preview = page.locator("#stored-removal-preview");
  await button(page, "Preview inventory removal").click();
  assert.match(await preview.innerText(), /Remove 2 stored items/);
  assert.ok((await download(page)).equals(bytes), "preview leaves the encrypted save untouched");

  await search.fill("");
  assert.equal(await table.getByRole("checkbox", {name:"Select DecorationFixture item 4"}).isEnabled(), false);
  await table.getByRole("checkbox", {name:"Select 032Pistol item 1"}).check();
  await preview.waitFor({state:"hidden"});
  await table.getByRole("checkbox", {name:"Select 032Pistol item 1"}).uncheck();
  await button(page, "Preview inventory removal").click();
  await button(page, "Apply inventory removal").click();
  const expected = codec.parse(original);
  expected.vault.inventory.items = expected.vault.inventory.items.filter((_, index) => index === 0 || index >= 3);
  const edited = await download(page);
  assert.ok(decrypt(edited) === codec.stringify(expected), "only the chosen instances are removed");
  await page.locator("#session-undo").click();
  assert.ok((await download(page)).equals(bytes), "one Undo restores the exact original");
  await page.locator("#session-redo").click();
  assert.ok((await download(page)).equals(edited), "one Redo restores the exact edited download");
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}).then(() => {
  console.log("PASS: filtered inventory CSV, exact removal, encrypted export, Undo and Redo, and narrow layout");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
