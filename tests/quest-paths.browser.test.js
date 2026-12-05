"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt} = require("./admission.browser.test.js");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const button = (page, name) => page.getByRole("button", {name, exact:true});

withBrowser(async page => {
  const save = codec.parse(read("presets/PlannerStarter.json"));
  save.completedQuestDataManager = {completedQuests:["SecretAgentQuestline_01_Quest_01"]};
  const bytes = encrypt(codec.stringify(save));
  await page.locator("#sav_file").setInputFiles({name:"QuestPaths.sav", mimeType:"application/octet-stream", buffer:bytes});
  await button(page, "Missions").click();
  await page.locator("#quest-path-line").selectOption({label:"Secret Agent Person"});
  assert.equal(await page.locator("#quest-path-selection").innerText(), "Live Dead Drop");
  assert.equal(await page.getByText("Recorded as completed", {exact:true}).isVisible(), true);
  await button(page, "The Infiltration Game").click();
  assert.equal(await page.locator("#quest-path-selection").innerText(), "The Infiltration Game");
  assert.match(await page.getByRole("list", {name:"Prerequisites"}).innerText(), /Live Dead Drop.*Completed/s);
  await button(page, "Live Dead Drop").click();
  assert.equal(await page.locator("#quest-path-selection").innerText(), "Live Dead Drop");

  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(await file.failure(), null);
  assert.ok(fs.readFileSync(await file.path()).equals(bytes), "browsing quest paths does not change the encrypted vault");
}).then(() => {
  console.log("PASS: quest path navigation, saved prerequisite status, and unchanged encrypted export");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
