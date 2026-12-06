"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const {withBrowser} = require("./batch.browser.test.js");
const {decrypt, encrypt} = require("./admission.browser.test.js");
const {codec, fixture} = require("./family-timers.test.js");

function button(page, name) { return page.getByRole("button", {name, exact:true}); }

async function openVault(page, name, save) {
  const buffer = encrypt(codec.stringify(save));
  await page.locator("#sav_file").setInputFiles({name, mimeType:"application/octet-stream", buffer});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, name);
  await button(page, "Family tree").click();
}

async function readback(page, name) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return decrypt(fs.readFileSync(await file.path()));
}

withBrowser(async page => {
  const filename = "SyntheticFamilyTimers.sav";
  const {save} = fixture();
  const before = codec.stringify(save);
  await openVault(page, filename, save);
  const panel = page.locator("#family-timers");
  const picker = panel.getByLabel("Family timer", {exact:true});
  const seconds = panel.getByLabel("New remaining seconds");
  await picker.waitFor();

  await seconds.fill("30");
  await button(panel, "Preview timer change").click();
  await panel.getByText("Remaining time changes from 120.0 to 30 seconds.").waitFor();
  assert.equal(await readback(page, filename), before, "preview must leave encrypted export unchanged");
  await button(panel, "Cancel").click();
  assert.equal(await button(panel, "Apply family timer change").count(), 0);
  await button(panel, "Preview birth readiness").click();
  await panel.getByText(/game shows the birth icon/).waitFor();
  await button(panel, "Apply family timer change").click();
  await panel.getByRole("status").filter({hasText:"Family timer updated"}).waitFor();
  const expected = codec.parse(before);
  expected.taskMgr.tasks.find(task => task.id === 11).endTime = 71.25;
  const pregnancyApplied = codec.stringify(expected);
  assert.equal(await readback(page, filename), pregnancyApplied);

  await picker.selectOption({label:"Avery Vale (#3) · Grow-up"});
  await button(panel, "Preview grow-up").click();
  await panel.getByText(/game grows the child/).waitFor();
  await button(panel, "Apply family timer change").click();
  expected.taskMgr.tasks.find(task => task.id === 12).endTime = 71.25;
  assert.equal(await readback(page, filename), codec.stringify(expected));
  await page.locator("#session-undo").click();
  assert.equal(await readback(page, filename), pregnancyApplied);
  await page.locator("#session-undo").click();
  assert.equal(await readback(page, filename), before);
  await page.locator("#session-redo").click();
  await page.locator("#session-redo").click();
  assert.equal(await readback(page, filename), codec.stringify(expected));

  await picker.selectOption({label:"Nora Vale (#2) · Pregnancy"});
  const restore = button(panel, "Preview imported timer restore");
  await restore.click();
  await panel.getByText("Remaining time changes from 1.0 to 120 seconds.").waitFor();
  assert.equal(await readback(page, filename), codec.stringify(expected), "restoration preview leaves the save unchanged");
  await button(panel, "Apply family timer change").click();
  await panel.getByRole("status").filter({hasText:"Imported family timer restored"}).waitFor();
  const restored = codec.parse(codec.stringify(expected));
  restored.taskMgr.tasks.find(task => task.id === 11).endTime = 190.25;
  assert.equal(await readback(page, filename), codec.stringify(restored), "restoration keeps the other family timer change");
  assert.equal(await restore.count(), 0);
  await page.locator("#session-undo").click();
  assert.equal(await readback(page, filename), codec.stringify(expected));
  await page.locator("#session-redo").click();
  assert.equal(await readback(page, filename), codec.stringify(restored));

  await picker.selectOption({label:"Avery Vale (#3) · Grow-up"});
  await restore.click();
  await panel.getByText("Remaining time changes from 1.0 to 130.25 seconds.").waitFor();
  await button(panel, "Apply family timer change").click();
  assert.equal(await readback(page, filename), before, "both restored timers reproduce the imported save exactly");

  await openVault(page, "ReimportedFamilyTimers.sav", expected);
  await panel.getByText("This timer has one second or less remaining at the save point.").waitFor();
  assert.equal(await restore.count(), 0, "a new import replaces the original timer baseline");
  assert.equal(await button(panel, "Apply family timer change").count(), 0);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  save.vault.VaultMode = "Hardcore";
  await openVault(page, "UnsupportedFamilyTimers.sav", save);
  await panel.getByText(/supports? Normal vaults/).waitFor();
  assert.equal(await button(panel, "Apply family timer change").count(), 0);
}).then(() => {
  console.log("PASS: pregnancy and grow-up preview, exact encrypted export, timer restore, Undo/Redo, reimport and mode guard");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
