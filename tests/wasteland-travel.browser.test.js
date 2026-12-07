"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {codec, fixture} = require("./wasteland-travel.test.js");
const button = (page, name) => page.getByRole("button", {name, exact: true});

async function open(page, name, data) {
  await page.locator("#sav_file").setInputFiles({name, mimeType: "application/octet-stream", buffer: data});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, name);
  await page.getByRole("button", {name: /^Explorers\s+2$/}).click();
  await button(page, "Explorer Avery").click();
  await page.locator("#wasteland-travel").waitFor();
}

async function download(page, name) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function run(page) {
  const {save} = fixture();
  const expected = codec.stringify(save);
  const original = encrypt(expected);
  const name = "TravelTimer.sav";
  await open(page, name, original);
  const panel = page.locator("#wasteland-travel");
  const preview = panel.locator("#wasteland-travel-preview");
  await button(page, "Preview recall").click();
  await preview.waitFor();
  assert.match(await preview.innerText(), /begins returning with 601 seconds left/);
  assert.deepEqual(await download(page, name), original, "recall preview preserves original export bytes");
  await button(page, "Apply travel change").click();
  await panel.getByText(/Wasteland travel updated/).waitFor();
  const recalled = await download(page, name);
  const exact = codec.parse(expected);
  const expedition = exact.vault.wasteland.teams[0];
  Object.assign(expedition, {status: "ReturningToVault", returnTripDuration: 600.5, elapsedReturningTime: 0});
  assert.equal(decrypt(recalled), codec.stringify(exact));
  assert.match(await panel.innerText(), /Saved return time is 601 seconds/);

  const remaining = panel.locator("#wasteland-return-seconds");
  await remaining.fill("601");
  assert.equal(await button(page, "Preview return time").isEnabled(), false, "the control disallows increasing the return time");
  await remaining.fill("30");
  await button(page, "Preview return time").click();
  await preview.waitFor();
  assert.match(await preview.innerText(), /from 601 to 30 seconds/);
  await button(page, "Explorer Quinn").click();
  await preview.waitFor({state: "hidden"});
  await page.waitForFunction(() => document.querySelector("#wasteland-travel-heading")?.textContent === "Quest travel");
  assert.match(await panel.textContent(), /Choose a quest team from the current vault/);
  assert.equal(await panel.getByRole("button", {name:"Preview quest travel", exact:true}).count(), 0);
  assert.equal(await button(page, "Preview recall").count(), 0);
  assert.deepEqual(await download(page, name), recalled, "switching expeditions does not apply the preview");

  await button(page, "Explorer Avery").click();
  await remaining.fill("30");
  await button(page, "Preview return time").click();
  await button(page, "Apply travel change").click();
  await panel.getByText(/Wasteland travel updated/).waitFor();
  const shortened = await download(page, name);
  expedition.elapsedReturningTime = 571;
  assert.equal(decrypt(shortened), codec.stringify(exact), "the travel timer edits preserve all unaffected exact numeric tokens and team data");
  await page.locator("#session-undo").click();
  assert.deepEqual(await download(page, name), recalled);
  await page.locator("#session-undo").click();
  assert.deepEqual(await download(page, name), original);
  await page.locator("#session-redo").click();
  await page.locator("#session-redo").click();
  assert.deepEqual(await download(page, name), shortened);
  await open(page, name, shortened);
  await panel.getByText(/Saved return time is 30 seconds/).waitFor();
  assert.deepEqual(await download(page, name), shortened);
}

if (require.main === module) {
  withBrowser(run).then(() => {
    console.log("Wasteland travel Chromium recall, shorten, blocked quest, exact encrypted export and Undo/Redo passed.");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
