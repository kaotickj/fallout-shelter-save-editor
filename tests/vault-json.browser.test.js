"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const shelter = read("js/shelter.js");
const key = Buffer.alloc(32);
const iv = Buffer.from(shelter.match(/var iv = sjcl\.codec\.hex\.toBits\("([A-Fa-f0-9]+)"\)/)[1], "hex");
JSON.parse(shelter.match(/var key = (\[[^;]+\]);/)[1]).forEach((word, index) => key.writeUInt32BE(word, index * 4));

function encrypt(json) {
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  return Buffer.from(Buffer.concat([cipher.update(json, "utf8"), cipher.final()]).toString("base64"));
}

function decrypt(bytes) {
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  return Buffer.concat([decipher.update(Buffer.from(bytes.toString("utf8"), "base64")), decipher.final()]).toString("utf8");
}

function fixture() {
  const save = codec.parse(read("presets/NewSave.json"));
  save.vault.storage.resources.Nuka = 111;
  save.syntheticVaultJSONOnly = codec.parse(`{
    "name":"Étage 東京",
    "integer":9007199254740993,
    "fraction":0.123456789012345678901,
    "nested":[9007199254740997,{"keep":true}]
  }`);
  return codec.stringify(save);
}

function requestedDraft(original, caps) {
  const save = codec.parse(original);
  save.vault.storage.resources.Nuka = caps;
  codec.setInteger(save.syntheticVaultJSONOnly, "integer", 9007199254740995n);
  return save;
}

const button = (page, name) => page.getByRole("button", {name, exact:true});
const draft = page => page.locator("#vault-json-draft");
const panel = page => page.locator("#vault-json");
const review = page => page.locator("#vault-json-preview");

async function upload(page, name, bytes) {
  await page.locator("#sav_file").setInputFiles({name, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, name);
}

async function openEditor(page) {
  await button(page, "Tools").click();
  if (!(await draft(page).isVisible())) await button(page, "Edit vault JSON").click();
  await draft(page).waitFor();
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index};
  });
}

async function download(page, filename) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function preview(page) {
  await button(page, "Preview JSON changes").click();
  await review(page).waitFor();
}

async function assertPreviewClosed(page) {
  await review(page).waitFor({state:"hidden"});
  const apply = button(page, "Apply JSON changes");
  assert.equal(await apply.and(page.locator(":enabled")).count(), 0);
}

async function changeCaps(page, amount) {
  await page.locator("#vault-tab").click();
  const caps = page.locator("#field-2");
  await caps.fill(String(amount));
  await caps.press("Tab");
  await page.waitForFunction(expected => angular.element(document.body).scope().save.vault.storage.resources.Nuka === expected, amount);
}

async function regression(page) {
  const filename = "VaultJSON.sav";
  const original = fixture();
  const originalBytes = encrypt(original);
  const requested = requestedDraft(original, 4321);
  const formatted = codec.stringify(requested, true);
  const expected = codec.stringify(requested);

  await upload(page, filename, originalBytes);
  await openEditor(page);
  const clean = await snapshot(page);
  assert.ok(codec.stringify(codec.parse(await draft(page).inputValue())) === original, "editable JSON reflects the exact working vault");

  for (const invalid of ["{", "{}", '{"vault":{},"vault":{},"dwellers":{}}']) {
    await draft(page).fill(invalid);
    await button(page, "Preview JSON changes").click();
    await panel(page).getByRole("alert").waitFor();
    await assertPreviewClosed(page);
    assert.deepEqual(await snapshot(page), clean, "an invalid draft leaves save data and history intact");
  }

  await draft(page).fill(formatted);
  await preview(page);
  const changes = await review(page).innerText();
  assert.match(changes, /\/vault\/storage\/resources\/Nuka/);
  assert.match(changes, /\/syntheticVaultJSONOnly\/integer/);
  assert.match(changes, /9007199254740993/);
  assert.match(changes, /9007199254740995/);
  assert.deepEqual(await snapshot(page), clean, "preview leaves save data and history intact");
  assert.ok((await download(page, filename)).equals(originalBytes), "save during preview downloads the unchanged original bytes");

  await draft(page).fill(formatted + "\n");
  await assertPreviewClosed(page);
  await preview(page);
  await button(page, "Apply JSON changes").click();
  const applied = await snapshot(page);
  assert.equal(applied.count, clean.count + 1, "a multi-field JSON edit creates one history entry");
  assert.ok(applied.json === expected, "the working save contains only the requested changes");
  const editedBytes = await download(page, filename);
  assert.ok(decrypt(editedBytes) === expected, "the encrypted download preserves all numeric tokens and unknown data");

  await page.locator("#session-undo").click();
  assert.ok((await download(page, filename)).equals(originalBytes), "Undo restores exact original encrypted bytes");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, filename)).equals(editedBytes), "Redo restores exact edited encrypted bytes");

  await openEditor(page);
  await button(page, "Reset JSON draft").click();
  await draft(page).fill(codec.stringify(requestedDraft(original, 5678), true));
  await preview(page);
  await changeCaps(page, 9876);
  await button(page, "Tools").click();
  await assertPreviewClosed(page);
  const current = codec.parse(expected);
  current.vault.storage.resources.Nuka = 9876;
  const currentText = codec.stringify(current);
  assert.ok(decrypt(await download(page, filename)) === currentText, "a competing form edit survives the stale JSON preview");
  await openEditor(page);
  await button(page, "Reset JSON draft").click();
  assert.ok(codec.stringify(codec.parse(await draft(page).inputValue())) === currentText, "reset starts from the current vault");

  await draft(page).fill(formatted);
  await preview(page);
  await upload(page, "ReloadedJSON.sav", editedBytes);
  await openEditor(page);
  await assertPreviewClosed(page);
  assert.ok(codec.stringify(codec.parse(await draft(page).inputValue())) === expected, "loading a replacement drops the previous draft");
  await page.setViewportSize({width:320, height:740});
  await draft(page).fill(codec.stringify(requestedDraft(original, 5678), true));
  await preview(page);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "JSON editor and preview fit a narrow viewport");
}

withBrowser(regression).then(() => {
  console.log("PASS: vault JSON drafts, validation, stale previews, exact encrypted exports, Undo/Redo and reimport");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
