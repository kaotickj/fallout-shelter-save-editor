"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const {withBrowser} = require("./batch.browser.test.js");
const planner = require("../js/vault-plan.js");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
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
  return Buffer.concat([decipher.update(Buffer.from(bytes.toString("utf8").trim(), "base64")), decipher.final()]).toString("utf8");
}

const names = ["Stored Control", "Stored Baseline", "Equipped Baseline"];
function fixture(precise = true) {
  const starter = read("presets/PlannerStarter.json");
  const base = newVault.starterPlan(starter);
  const plan = planner.edit(base, {action:"add", room:{type:"power", row:0, col:10, size:2, level:1}});
  const {save} = newVault.compile(starter, plan, {
    vaultNumber:"641", slot:3, date:new Date()
  });
  const pet = name => ({
    id:"boxer_c", type:"Pet", hasBeenAssigned:false, hasRandonWeaponBeenAssigned:false,
    extraData:{uniqueName:name, bonus:"XPBoost", bonusValue:6}
  });
  const worker = save.dwellers.dwellers.find(dweller => dweller.serializeId === 1);
  worker.equippedPet = pet(names[2]);
  save.vault.rooms.find(room => room.type === "Geothermal").dwellers.push(worker.serializeId);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => entry.dwellerId !== worker.serializeId);
  save.vault.inventory.items = names.slice(0, 2).map(pet);
  if (precise) worker.equippedPet.extraData.synthetic = codec.parse('{ "integer":9007199254740993, "number":0.123456789012345678901 }');
  return codec.stringify(save);
}

const button = (page, name) => page.getByRole("button", {name, exact:true});
const panel = page => page.locator("#pet-customization");
const select = page => page.locator("#pet-customization-instance");
const draftName = page => page.locator("#pet-customization-name");
const draftBonus = page => page.locator("#pet-customization-bonus");
const preview = page => page.locator("#pet-customization-preview");

async function upload(page, input) {
  await page.locator("#sav_file").setInputFiles({name:"Vault3.sav", mimeType:"application/octet-stream", buffer:input});
  await page.waitForFunction(() => angular.element(document.body).scope().fileName === "Vault3.sav");
  await button(page, "Inventory").click();
  await button(page, "Customize pets").click();
  await select(page).waitFor();
}

async function choose(page, name) {
  const option = select(page).getByRole("option", {name: new RegExp("^" + name)});
  await select(page).selectOption(await option.getAttribute("value"));
}

async function download(page) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), "Vault3.sav");
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function exportEdits(page, baseline, regression = false) {
  const source = codec.parse(baseline);
  const encryptedSource = encrypt(baseline);
  await upload(page, encryptedSource);
  await choose(page, names[2]);
  assert.equal(await draftName(page).inputValue(), names[2]);
  assert.equal(await draftBonus(page).inputValue(), "6");

  await draftName(page).fill("Scout");
  if (regression) {
    await draftBonus(page).fill("16");
    await button(page, "Preview pet changes").click();
    assert.match(await panel(page).getByRole("alert").innerText(), /6 to 15/);
    assert.ok((await download(page)).equals(encryptedSource), "invalid draft leaves the exact original save");
  }
  await draftBonus(page).fill("12");
  await button(page, "Preview pet changes").click();
  assert.match(await preview(page).innerText(), /6 → 12/);
  if (regression) {
    assert.ok((await download(page)).equals(encryptedSource), "preview leaves the exact original save");
    await draftName(page).fill("Another draft");
    await preview(page).waitFor({state:"hidden"});
    await draftName(page).fill("Scout");
    await button(page, "Preview pet changes").click();
  }
  await button(page, "Apply pet changes").click();
  const equipped = source.dwellers.dwellers.find(dweller => dweller.serializeId === 1).equippedPet;
  Object.assign(equipped.extraData, {uniqueName:"Scout", bonusValue:12});
  const oneEdit = codec.stringify(source);

  await choose(page, names[1]);
  await draftName(page).fill("Ranger");
  await draftBonus(page).fill("13");
  await button(page, "Preview pet changes").click();
  assert.match(await preview(page).innerText(), /Stored Baseline · storage item 2/);
  await button(page, "Apply pet changes").click();
  Object.assign(source.vault.inventory.items[1].extraData, {uniqueName:"Ranger", bonusValue:13});
  const result = await download(page);
  assert.equal(decrypt(result), codec.stringify(source), "only the selected name and bonus fields change");

  if (regression) {
    await page.locator("#session-undo").click();
    assert.equal(decrypt(await download(page)), oneEdit, "Undo reverses exactly one pet edit");
    await page.locator("#session-undo").click();
    assert.ok((await download(page)).equals(encryptedSource), "two Undo operations restore the original bytes");
    await page.locator("#session-redo").click();
    await page.locator("#session-redo").click();
    assert.ok((await download(page)).equals(result), "Redo restores the same bytes");
    await page.setViewportSize({width:320, height:740});
    await choose(page, "Ranger");
    await draftName(page).fill("New mobile draft");
    await button(page, "Preview pet changes").click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "pet editor fits a narrow viewport");
    await page.locator("#vault-tab").click();
    await page.locator("#field-2").fill("12345");
    await page.locator("#field-2").press("Tab");
    await button(page, "Inventory").click();
    await preview(page).waitFor({state:"hidden"});
    assert.equal(await select(page).inputValue(), "", "an independent vault edit invalidates the selected pet draft");
    source.vault.storage.resources.Nuka = 12345;
    assert.equal(decrypt(await download(page)), codec.stringify(source), "saving after an invalidated draft keeps the independent edit");
  }
  return {baseline: encryptedSource, edited: result};
}

module.exports = {fixture, exportEdits};

if (require.main === module) {
  withBrowser(page => exportEdits(page, fixture(), true)).then(() => {
    console.log("PASS: stored and equipped pet customization, exact encrypted exports, legal bonus checks, Undo/Redo, and mobile layout");
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
