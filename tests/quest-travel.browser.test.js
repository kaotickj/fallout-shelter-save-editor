"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const {codec} = require("./wasteland-travel.test.js");

const button = (page, name) => page.getByRole("button", {name, exact:true});
const travelPanel = page => page.getByRole("region", {name:"Quest travel"});
const previewButton = page => button(page, "Preview quest travel");

async function openQuest(page, {filename, bytes, member}) {
  await page.locator("#sav_file").setInputFiles({name:filename, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(name => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === name && !session.loading;
  }, filename);
  await page.getByRole("button", {name:/^Explorers\s+\d+$/}).click();
  await button(page, member).click();
  await travelPanel(page).waitFor();
}

async function download(page, filename) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function previewQuestTravel(page, seconds) {
  const panel = travelPanel(page);
  await panel.getByLabel("New time remaining (seconds)").fill(String(seconds));
  await previewButton(panel).click();
  await panel.getByRole("heading", {name:"Review travel change"}).waitFor();
}

async function exportQuestTravel(page, input) {
  const {filename, bytes, seconds, teamId, field, value} = input;
  await openQuest(page, input);
  await previewQuestTravel(page, seconds);
  assert.ok((await download(page, filename)).equals(bytes), "preview preserves the original encrypted vault");
  await button(travelPanel(page), "Apply travel change").click();
  await travelPanel(page).getByText(/Quest travel updated/).waitFor();
  const expected = codec.parse(decrypt(bytes));
  const target = expected.vault.wasteland.teams.filter(team => team.questteamRandomIdentifier === teamId);
  assert.equal(target.length, 1);
  assert.ok(field === "elapsedTimeAliveExploring" || field === "elapsedReturningTime");
  target[0][field] = value;
  const exported = await download(page, filename);
  assert.ok(decrypt(exported) === codec.stringify(expected), "only the selected team's elapsed counter changes");
  return exported;
}

async function regression(page) {
  const {codec:fixtureCodec, fixture} = require("./quest-travel.test.js");
  const {save, outboundId, returnId} = fixture();
  const filename = "SyntheticQuestTravel.sav";
  const original = encrypt(fixtureCodec.stringify(save));
  const member = teamId => {
    const team = save.vault.wasteland.teams.find(row => row.questteamRandomIdentifier === teamId);
    const dweller = save.dwellers.dwellers.find(row => row.serializeId === team.dwellers[0]);
    return [dweller.name, dweller.lastName].filter(Boolean).join(" ");
  };
  const outbound = {filename, bytes:original, member:member(outboundId), teamId:outboundId,
    seconds:30, field:"elapsedTimeAliveExploring", value:1770};
  await openQuest(page, outbound);
  const panel = travelPanel(page);
  await panel.getByText("Saved outbound time is 1,500 seconds.", {exact:true}).waitFor();
  assert.match(await panel.innerText(), /The Path of Paula Plumbkin · 2 dwellers/);
  const seconds = panel.getByLabel("New time remaining (seconds)");
  await seconds.fill("1500");
  assert.ok(await previewButton(panel).isDisabled(), "equal and longer times cannot be applied");
  await seconds.fill("0");
  assert.ok(await previewButton(panel).isDisabled(), "the game advances the last second");
  await previewQuestTravel(page, 30);
  assert.match(await panel.innerText(), /outbound time changes from 1,500 to 30 seconds/);
  await seconds.fill("31");
  await panel.getByRole("heading", {name:"Review travel change"}).waitFor({state:"hidden"});
  await previewQuestTravel(page, 30);
  await button(page, member(returnId)).click();
  await panel.getByRole("heading", {name:"Review travel change"}).waitFor({state:"hidden"});
  await panel.getByText("Saved return time is 801 seconds.", {exact:true}).waitFor();
  assert.ok((await download(page, filename)).equals(original), "selection changes discard the pending travel edit");

  const headedOut = await exportQuestTravel(page, outbound);
  await page.locator("#session-undo").click();
  assert.ok((await download(page, filename)).equals(original), "Undo restores the exact encrypted input");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, filename)).equals(headedOut), "Redo restores the exact outbound export");
  await openQuest(page, {...outbound, bytes:headedOut});
  await panel.getByText("Saved outbound time is 30 seconds.", {exact:true}).waitFor();

  const inbound = {filename, bytes:headedOut, member:member(returnId), teamId:returnId,
    seconds:45, field:"elapsedReturningTime", value:957};
  const comingHome = await exportQuestTravel(page, inbound);
  await page.locator("#session-undo").click();
  assert.ok((await download(page, filename)).equals(headedOut), "Undo restores only the second leg edit");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, filename)).equals(comingHome));
  await openQuest(page, {...inbound, bytes:comingHome});
  await panel.getByText("Saved return time is 45 seconds.", {exact:true}).waitFor();
  await button(page, outbound.member).click();
  await panel.getByText("Saved outbound time is 30 seconds.", {exact:true}).waitFor();
  assert.ok((await download(page, filename)).equals(comingHome), "both edits round-trip exactly");

  const arrived = codec.parse(decrypt(comingHome));
  arrived.vault.wasteland.teams.find(row => row.questteamRandomIdentifier === outboundId).status = "ReachedQuest";
  const arrivedBytes = encrypt(codec.stringify(arrived));
  await openQuest(page, {...outbound, filename:"ArrivedQuest.sav", bytes:arrivedBytes});
  assert.equal(await previewButton(panel).count(), 0, "an arrived quest team has no editable travel");
  assert.equal(await panel.getByRole("button", {name:"Apply travel change"}).count(), 0);
  assert.ok((await download(page, "ArrivedQuest.sav")).equals(arrivedBytes));
  await page.setViewportSize({width:390, height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}

module.exports = {exportQuestTravel, openQuest, previewQuestTravel, download};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: outbound and return quest controls, stale previews, exact exports, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
