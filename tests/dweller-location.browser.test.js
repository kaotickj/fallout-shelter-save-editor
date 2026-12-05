"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt} = require("./admission.browser.test.js");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();

withBrowser(async page => {
  const save = codec.parse(read("presets/PlannerStarter.json"));
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.slice(0, 1);
  const bytes = encrypt(codec.stringify(save));
  await page.locator("#sav_file").setInputFiles({name:"DwellerLocations.sav", mimeType:"application/octet-stream", buffer:bytes});
  await page.getByRole("button", {name:/^Dwellers(?:\s|$)/}).click();
  const filter = page.locator("#resident-location");
  const rows = page.locator(".dwellers .list-group-item");
  await filter.selectOption({label:"At entrance"});
  assert.equal(await rows.count(), 1);
  assert.match(await rows.first().innerText(), /At entrance/);
  await filter.selectOption({label:"In vault"});
  assert.equal(await rows.count(), 6);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", {name:"Save vault", exact:true}).click();
  const file = await pending;
  assert.ok(fs.readFileSync(await file.path()).equals(bytes), "location filters preserve every encrypted byte");
}).then(() => {
  console.log("PASS: dweller location labels, filtering and unchanged encrypted export");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
