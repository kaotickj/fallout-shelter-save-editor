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
const source = read("js/shelter.js");
const key = Buffer.alloc(32);
const iv = Buffer.from(source.match(/var iv = sjcl\.codec\.hex\.toBits\("([A-Fa-f0-9]+)"\)/)[1], "hex");
JSON.parse(source.match(/var key = (\[[^;]+\]);/)[1]).forEach((word, index) => key.writeUInt32BE(word, index * 4));

function encrypt(json) {
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  return Buffer.from(Buffer.concat([cipher.update(json, "utf8"), cipher.final()]).toString("base64"));
}

function decrypt(bytes) {
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  return Buffer.concat([decipher.update(Buffer.from(bytes.toString("utf8").trim(), "base64")), decipher.final()]).toString("utf8");
}

function fixture({housing = true, advanced = false, exactNumbers = true, date = new Date("2026-12-04T16:48:00Z")} = {}) {
  const starter = read("presets/PlannerStarter.json");
  const add = (plan, type, row, col) => planner.edit(plan, {action:"add", room:{type, row, col, size:1, level:1}});
  let plan = add(newVault.starterPlan(starter), "power", 0, 10);
  if (housing) plan = add(plan, "living", 0, 13);
  plan = add(plan, "diner", 1, 10);
  plan = add(plan, "water", 2, 10);
  const {save, filename} = newVault.compile(starter, plan, {vaultNumber:"632", slot:3, date});
  if (advanced) {
    save.vault.rooms.find(room => room.type === "Geothermal").type = "NukaCola";
    const medbay = save.vault.rooms.find(room => room.type === "WaterPlant");
    medbay.type = "MedBay";
    medbay.class = "Consumable";
  }
  const primaryStats = advanced ? [3, 6, 5] : [1, 6, 2];
  const selected = save.dwellers.dwellers.slice(0, 3);
  selected.forEach((dweller, index) => {
    dweller.equipedOutfit.id = "jumpsuit";
    for (const [statIndex, stat] of dweller.stats.stats.entries()) {
      if (statIndex === 0) continue;
      stat.value = statIndex === primaryStats[index] ? 9 : 2;
      stat.mod = 0;
    }
  });
  if (exactNumbers) save.syntheticAdmissionOnly = codec.parse('{"integer":9007199254740993,"fraction":0.123456789012345678901}');
  const json = codec.stringify(save);
  return {filename, json, bytes:encrypt(json), names:selected.map(dweller => dweller.name)};
}

function expectedAdmission(json, assignments) {
  const save = codec.parse(json);
  const admitted = new Set(assignments.map(([dwellerId]) => dwellerId));
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => !admitted.has(entry.dwellerId));
  for (const [dwellerId, roomId] of assignments) {
    save.vault.rooms.find(room => room.deserializeID === roomId).dwellers.push(dwellerId);
  }
  return codec.stringify(save);
}

const button = (page, name) => page.getByRole("button", {name, exact:true});
const checkbox = (page, id) => page.locator(`input[data-admission-dweller="${id}"]`);
const manual = [[1, 6], [2, 6]];
const special = [[1, 6], [2, 8], [3, 9]];
const starterRecommendations = [/Power Generator.*Strength 9/, /Diner.*Agility 9/, /Water Treatment.*Perception 9/];

async function openAdmission(page, {filename, bytes}) {
  await page.locator("#sav_file").setInputFiles({name:filename, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, filename);
  await page.locator("#vault-tab").click();
  assert.ok(await button(page, "Accept eligible dwellers on reload").isVisible(), "legacy admit-all remains available");
  const panel = page.locator("#admission");
  if (!(await panel.isVisible())) await button(page, "Admit to room").click();
  await panel.waitFor();
}

async function snapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index,
      canUndo:session.canUndo, canRedo:session.canRedo};
  });
}

async function chooseRoom(page, id) {
  await page.locator("#admission-mode").selectOption("room");
  const select = page.locator("#admission-room");
  const option = select.locator(`option[value="${id}"], option[value="number:${id}"]`);
  await select.selectOption(await option.getAttribute("value"));
}

async function preview(page) {
  await button(page, "Preview admission").click();
  await page.locator("#admission-preview").waitFor();
}

async function download(page, filename) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function assertBlocked(page, clean, notice) {
  const request = button(page, "Preview admission");
  if (!(await request.isDisabled())) await request.click();
  const panel = page.locator("#admission");
  assert.equal(await panel.locator("#admission-preview").isVisible(), false);
  assert.equal(await button(page, "Apply admission").and(page.locator(":visible:enabled")).count(), 0);
  if (notice) assert.match(await panel.getByRole("alert").innerText(), notice);
  assert.deepEqual(await snapshot(page), clean);
}

async function exportSpecialAdmission(page, input, recommendations = starterRecommendations) {
  await openAdmission(page, input);
  const original = await snapshot(page);
  assert.ok(original.json === input.json, "upload preserves the synthetic baseline exactly");
  await page.locator("#admission-mode").selectOption("special");
  for (const [id] of special) await checkbox(page, id).check();
  await preview(page);
  const rows = page.locator("#admission-preview").getByRole("listitem");
  assert.equal(await rows.count(), recommendations.length);
  for (const [index, name] of input.names.entries()) {
    assert.match(await rows.filter({hasText:name}).innerText(), recommendations[index]);
  }
  assert.deepEqual(await snapshot(page), original, "preview leaves the save and history untouched");
  await button(page, "Apply admission").click();
  assert.match(await page.locator("#admission-status").innerText(), /Assigned 3 dwellers/);
  const edited = await snapshot(page);
  assert.equal(edited.count, original.count + 1, "three admissions form one history entry");
  const exported = await download(page, input.filename);
  const expected = expectedAdmission(input.json, special);
  assert.ok(decrypt(exported) === expected, "download changes only the selected queue entries and the three expected room rosters");
  return exported;
}

async function regression(page) {
  const input = fixture();
  await openAdmission(page, input);
  const clean = await snapshot(page);
  await chooseRoom(page, 6);
  await assertBlocked(page, clean);

  for (const id of [1, 2, 3]) await checkbox(page, id).check();
  await assertBlocked(page, clean, /chosen room.*open worker slots/i);
  await checkbox(page, 3).uncheck();
  await preview(page);
  assert.deepEqual(await snapshot(page), clean, "manual preview leaves the save and history untouched");
  assert.ok((await download(page, input.filename)).equals(input.bytes), "preview-only download is byte-for-byte unchanged");

  await checkbox(page, 2).uncheck();
  await page.locator("#admission-preview").waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply admission").and(page.locator(":visible:enabled")).count(), 0);
  await checkbox(page, 2).check();
  await preview(page);
  await button(page, "Apply admission").click();
  const expected = expectedAdmission(input.json, manual);
  const edited = await snapshot(page);
  assert.equal(edited.count, clean.count + 1);
  assert.ok(edited.json === expected, "manual admission updates only the selected queue entries and chosen room roster");
  const manualExport = await download(page, input.filename);
  assert.ok(decrypt(manualExport) === expected, "manual admission downloads the expected complete save");
  await page.locator("#session-undo").click();
  assert.ok((await download(page, input.filename)).equals(input.bytes), "Undo restores the exact encrypted input");
  await page.locator("#session-redo").click();
  assert.ok((await download(page, input.filename)).equals(manualExport), "Redo restores the exact encrypted edit");

  const withoutHousing = fixture({housing:false});
  await openAdmission(page, {...withoutHousing, filename:"NoHousing.sav"});
  const zeroCapacity = await snapshot(page);
  await chooseRoom(page, 6);
  await checkbox(page, 1).check();
  await assertBlocked(page, zeroCapacity, /(?:vault|housing|living quarters).*(?:capacity|space|place)/i);

  await page.setViewportSize({width:390, height:844});
  const specialExport = await exportSpecialAdmission(page, input);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "admission fits a mobile viewport");
  await openAdmission(page, {...input, filename:"ReloadedVault.sav", bytes:specialExport});
  assert.equal(await page.locator("input[data-admission-dweller]").count(), 4, "reloaded browser export retains the other four waiting dwellers");

  await exportSpecialAdmission(page, fixture({advanced:true}), [
    /Nuka-Cola Bottler.*Endurance 9/, /Diner.*Agility 9/, /Medbay.*Intelligence 9/
  ]);

  const staffing = codec.parse(input.json);
  staffing.dwellerSpawner.dwellersWaiting = staffing.dwellerSpawner.dwellersWaiting.filter(row => ![1, 4].includes(row.dwellerId));
  staffing.vault.rooms.find(room => room.deserializeID === 6).dwellers.push(4);
  for (const row of staffing.dwellers.dwellers.slice(4)) row.WillBeEvicted = true;
  const staffingJSON = codec.stringify(staffing);
  const staffingBytes = encrypt(staffingJSON);
  const staffingInput = {...input, filename:"StaffingFixture.sav", bytes:staffingBytes};
  await openAdmission(page, staffingInput);
  await button(page, "Auto-staff rooms").click();
  const auto = page.locator("#auto-staff-room");
  const power = auto.locator('option[value="6"], option[value="number:6"]');
  await auto.selectOption(await power.getAttribute("value"));
  await button(page, "Preview staffing").click();
  const proposal = page.locator("#admission-preview");
  assert.equal(await proposal.getByRole("listitem").count(), 1);
  assert.match(await proposal.getByRole("listitem").innerText(), /Power Generator.*Strength 9/);
  await auto.selectOption("");
  await proposal.waitFor({state:"hidden"});
  const beforeStaffing = await snapshot(page);
  await button(page, "Preview staffing").click();
  assert.equal(await proposal.getByRole("listitem").count(), 3);
  assert.match(await proposal.innerText(), /2 from the entrance queue/);
  assert.deepEqual(await snapshot(page), beforeStaffing);
  await button(page, "Apply staffing").click();
  assert.equal((await snapshot(page)).count, beforeStaffing.count + 1);
  const staffed = await download(page, staffingInput.filename);
  assert.equal(decrypt(staffed), expectedAdmission(staffingJSON, [[1, 6], [2, 8], [3, 9]]));
  await page.locator("#session-undo").click();
  assert.ok((await download(page, staffingInput.filename)).equals(staffingBytes));
  await page.locator("#session-redo").click();
  assert.ok((await download(page, staffingInput.filename)).equals(staffed));
  await openAdmission(page, {...staffingInput, bytes:staffed});
  assert.equal((await snapshot(page)).json, decrypt(staffed));
}

module.exports = {fixture, exportSpecialAdmission, encrypt, decrypt};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: selected admission and auto-staffing, capacity guards, stale previews, exact exports, Undo/Redo and reimport");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
