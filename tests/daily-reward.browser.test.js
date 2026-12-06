"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {codec, fixture} = require("./daily-reward.test.js");

withBrowser(async page => {
  const button = name => page.getByRole("button", {name, exact: true});
  const panel = page.locator("#daily-rewards");
  const remaining = page.locator("#daily-report-remaining");
  const input = page.getByRole("spinbutton", {name: "Remaining seconds at last save"});
  const review = button("Preview daily report timer");
  const apply = button("Apply daily report timer");
  const draft = page.locator("#daily-report-preview");
  const fileName = "RewardSchedule.sav";

  async function upload(bytes) {
    await page.locator("#sav_file").setInputFiles({name: fileName, mimeType: "application/octet-stream", buffer: bytes});
    await page.waitForFunction(expected => {
      const {fileName, session} = angular.element(document.body).scope();
      return fileName === expected && !session.loading;
    }, fileName);
    await button("Missions").click();
    await panel.waitFor();
  }

  async function download() {
    const pending = page.waitForEvent("download");
    await button("Save vault").click();
    const file = await pending;
    assert.equal(file.suggestedFilename(), fileName);
    assert.equal(await file.failure(), null);
    return fs.readFileSync(await file.path());
  }

  const {save} = fixture();
  const before = codec.stringify(save);
  const source = encrypt(before);
  await upload(source);
  await remaining.getByText(/76,400 seconds/).waitFor();
  await panel.getByText(/1 of 7 · 0 rewards to collect/).waitFor();

  await input.fill("76400");
  assert.equal(await review.isDisabled(), true);
  await input.fill("1200");
  await review.click();
  await draft.getByText("76,400 → 1,200 seconds remaining at last save", {exact: true}).waitFor();
  assert.deepEqual(await download(), source, "preview keeps the encrypted source byte-for-byte");

  await input.fill("1500");
  await draft.waitFor({state: "hidden"});
  await input.fill("1200");
  await review.click();
  await draft.waitFor();
  await page.setViewportSize({width: 320, height: 820});
  await draft.scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "reward schedule fits a narrow screen");
  await apply.click();
  await panel.getByText(/Daily report timer updated/).waitFor();
  await remaining.getByText(/1,200 seconds/).waitFor();

  const expected = codec.parse(before);
  const task = expected.taskMgr.tasks.find(row => row.id === save.ratingMgr.dayRatingId);
  Object.assign(task, {startTime: 14800, endTime: 101200});
  const edited = await download();
  assert.equal(decrypt(edited), codec.stringify(expected), "the encrypted export changes only the daily task start and end");
  await page.locator("#session-undo").click();
  await remaining.getByText(/76,400 seconds/).waitFor();
  assert.deepEqual(await download(), source, "Undo restores the encrypted source bytes");
  await page.locator("#session-redo").click();
  await remaining.getByText(/1,200 seconds/).waitFor();
  assert.deepEqual(await download(), edited, "Redo restores the encrypted edit");
  await upload(edited);
  await remaining.getByText(/1,200 seconds/).waitFor();
  assert.deepEqual(await download(), edited, "reimport preserves the exact export");

  expected.ratingMgr.ratings[0].collected = false;
  const pendingRewards = encrypt(codec.stringify(expected));
  await upload(pendingRewards);
  await panel.getByText(/Collect the existing report rewards/).waitFor();
  assert.equal(await review.count(), 0);
  assert.deepEqual(await download(), pendingRewards, "viewing an unclaimed report does not edit the vault");

  expected.seasonId = "synthetic-season";
  expected.dayToDayRewardMgr.states = [{type: 14, next: Date.UTC(2099, 11, 7)}];
  const seasonal = encrypt(codec.stringify(expected));
  await upload(seasonal);
  await panel.getByText(/Next daily Spin to Win chip/).waitFor();
  assert.equal(await review.count(), 0);
  assert.deepEqual(await download(), seasonal, "viewing the seasonal chip schedule preserves its clock and currency");
}).then(() => {
  console.log("Daily reward browser inspection, exact export, undo/redo and reimport passed.");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
