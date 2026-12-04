"use strict";

// Drive selected-dweller edits through the real UI. Use independent AES
// decryption to check the downloaded save, including untouched numeric tokens.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {chromium} = require("playwright");
const planner = require("../js/vault-plan.js");

const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const newVault = require("../js/new-vault.js")(planner, codec);
const source = read("js/shelter.js");
const words = JSON.parse(source.match(/var key = (\[[^;]+\]);/)[1]);
const key = Buffer.alloc(32);
const iv = Buffer.from(source.match(/var iv = sjcl\.codec\.hex\.toBits\("([A-Fa-f0-9]+)"\)/)[1], "hex");
words.forEach((word, index) => key.writeUInt32BE(word, index * 4));

const mime = {
  ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json",
  ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".ico":"image/x-icon",
  ".woff":"font/woff", ".woff2":"font/woff2", ".wav":"audio/wav"
};

function encrypt(json) {
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  return Buffer.from(Buffer.concat([cipher.update(json, "utf8"), cipher.final()]).toString("base64"));
}

function decrypt(bytes) {
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  const cipherText = Buffer.from(bytes.toString("utf8").trim(), "base64");
  return Buffer.concat([decipher.update(cipherText), decipher.final()]).toString("utf8");
}

function expectedEdit(json, ids, edit) {
  const save = codec.parse(json);
  for (const id of ids) {
    const matches = save.dwellers.dwellers.filter(dweller => dweller.serializeId === id);
    assert.equal(matches.length, 1, "unique selected resident ID");
    const dweller = matches[0];
    dweller.lastName = edit.surname;
    dweller.experience.currentLevel = edit.level;
    dweller.experience.experienceValue = edit.xp;
    dweller.equipedOutfit.id = edit.outfit;
    if (dweller.equipedWeapon) dweller.equipedWeapon.id = edit.weapon;
    else dweller.equipedWeapon = {
      id:edit.weapon, type:"Weapon", hasBeenAssigned:false, hasRandonWeaponBeenAssigned:false
    };
  }
  return codec.stringify(save);
}

function fixture() {
  const starter = read("presets/PlannerStarter.json");
  const plan = planner.edit(newVault.starterPlan(starter), {
    action:"add", room:{type:"power", row:0, col:10, size:2, level:1}
  });
  const {save} = newVault.compile(starter, plan, {
    vaultNumber:"135", slot:1, date:new Date("2026-12-04T16:48:00Z")
  });
  const room = save.vault.rooms.find(record => record.type === "Geothermal");
  const names = ["Candidate One", "Candidate Two", "Control Resident", "Waiting Resident"];
  save.dwellers.dwellers.length = names.length;
  save.dwellers.id = names.length;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(record => record.dwellerId === 4);
  for (const [index, dweller] of save.dwellers.dwellers.entries()) {
    dweller.name = names[index];
    dweller.lastName = "Example";
    dweller.equipedOutfit.id = "jumpsuit";
    if (index >= 3) continue;
    dweller.savedRoom = room.deserializeID;
    dweller.assigned = true;
    room.dwellers.push(dweller.serializeId);
  }
  save.dwellers.dwellers[0].equipedOutfit.hasBeenAssigned = true;
  save.dwellers.dwellers[0].equipedWeapon.hasRandonWeaponBeenAssigned = true;
  delete save.dwellers.dwellers[1].equipedWeapon;
  save.syntheticBatchOnly = codec.parse('{"integer":9007199254740993,"fraction":0.123456789012345678901}');
  return codec.stringify(save);
}

async function withBrowser(run) {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root + path.sep) || !["GET", "HEAD"].includes(request.method)) {
      response.writeHead(403).end();
      return;
    }
    fs.readFile(file, (error, bytes) => error ? response.writeHead(404).end() :
      response.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(bytes));
  });
  await new Promise((resolve, reject) => server.on("error", reject).listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:1440, height:1000}, acceptDownloads:true, serviceWorkers:"block"});
    const unexpectedRequests = [];
    await context.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (["data:", "blob:"].includes(url.protocol) ||
          (url.origin === origin && ["GET", "HEAD"].includes(request.method()) && request.postData() === null)) return route.continue();
      unexpectedRequests.push({origin:url.origin, method:request.method()});
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [], dialogs = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => { dialogs.push(dialog.type()); return dialog.dismiss(); });
    await page.goto(origin);
    const result = await run(page);
    assert.deepEqual(errors, [], "no browser errors");
    assert.deepEqual(dialogs, [], "no unexpected browser dialogs");
    assert.deepEqual(unexpectedRequests, [], "no remote requests or network writes");
    return result;
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

function button(page, name) { return page.getByRole("button", {name, exact:true}); }
function resident(page, id) { return page.locator(`input[data-batch-resident="${id}"]`); }

async function upload(page, name, bytes) {
  await page.locator("#sav_file").setInputFiles({name, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => {
    const scope = angular.element(document.body).scope();
    return scope.fileName === expected && !scope.session.loading;
  }, name);
}

async function download(page, name) {
  const pending = page.waitForEvent("download");
  await button(page, "Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function sessionSnapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index,
      canUndo:session.canUndo, canRedo:session.canRedo};
  });
}

async function openBatch(page) {
  await page.getByRole("button", {name:/^Dwellers(?:\s|$)/}).click();
  const surname = page.locator("#batch-surname");
  if (!(await surname.isVisible())) await button(page, "Batch edit").click();
  await surname.waitFor();
}

async function fillEdit(page, edit) {
  await page.locator("#batch-surname").fill(edit.surname);
  await page.locator("#batch-level").fill(String(edit.level));
  for (const [field, id] of [["outfit", edit.outfit], ["weapon", edit.weapon]]) {
    const picker = page.locator("#batch-" + field);
    const option = picker.locator(`option[value="${id}"], option[value="string:${id}"]`);
    await picker.selectOption({value:await option.getAttribute("value")});
  }
}

async function preview(page) {
  await button(page, "Preview batch edit").click();
  await page.locator("#batch-preview").waitFor();
}

async function exportSelected(page, {name, bytes, ids, edit}) {
  await upload(page, name, bytes);
  const before = await sessionSnapshot(page);
  await openBatch(page);
  for (const id of ids) await resident(page, id).check();
  await fillEdit(page, edit);
  await preview(page);
  const afterPreview = await sessionSnapshot(page);
  assert.ok(afterPreview.json === before.json && afterPreview.index === before.index, "preview preserves the save");
  await button(page, "Apply batch edit").click();
  const exported = await download(page, name);
  const expected = expectedEdit(before.json, ids, edit);
  assert.ok(decrypt(exported) === expected, "only the requested fields changed in the encrypted download");
  return exported;
}

async function regression(page) {
  const edit = {surname:"Batchcheck", level:5, xp:40500, outfit:"MilitaryJumpsuit", weapon:"HuntingRifle"};
  const original = fixture(), originalBytes = encrypt(original);
  await upload(page, "SyntheticBatch.sav", originalBytes);
  const clean = await sessionSnapshot(page);
  assert.equal(clean.json, original);
  assert.equal(clean.canUndo, false);

  await openBatch(page);
  await page.locator("#resident-search").fill("Candidate");
  await button(page, "Select visible").click();
  assert.ok(await resident(page, 1).isChecked());
  assert.ok(await resident(page, 2).isChecked());
  await page.locator("#resident-search").fill("Control");
  assert.equal(await resident(page, 3).isChecked(), false);
  await fillEdit(page, edit);
  await page.locator("#batch-level").fill("51");
  const previewButton = button(page, "Preview batch edit");
  if (!(await previewButton.isDisabled())) await previewButton.click();
  assert.equal(await page.locator("#batch-preview").isVisible(), false, "an invalid level cannot disappear from the requested edit");
  assert.deepEqual(await sessionSnapshot(page), clean);
  await fillEdit(page, edit);
  await preview(page);
  const reviewText = await page.locator("#batch-preview").innerText();
  assert.match(reviewText, /Candidate One/);
  assert.match(reviewText, /Candidate Two/);
  assert.doesNotMatch(reviewText, /Control Resident/);
  assert.deepEqual(await sessionSnapshot(page), clean, "preview leaves vault and history untouched");
  assert.ok((await download(page, "SyntheticBatch.sav")).equals(originalBytes), "preview-only export is byte-for-byte unchanged");

  await page.locator("#resident-search").fill("");
  await resident(page, 2).uncheck();
  await page.locator("#batch-preview").waitFor({state:"hidden"});
  assert.equal(await button(page, "Apply batch edit").and(page.locator(":visible:enabled")).count(), 0);
  await resident(page, 2).check();
  await preview(page);

  const replacement = codec.parse(original);
  replacement.dwellers.dwellers[0].name = "Replacement Resident";
  const replacementName = "SyntheticReplacement.sav", replacementBytes = encrypt(codec.stringify(replacement));
  await upload(page, replacementName, replacementBytes);
  assert.ok((await download(page, replacementName)).equals(replacementBytes), "pending preview does not leak into the replacement vault");
  await openBatch(page);
  assert.equal(await page.locator("input[data-batch-resident]:checked").count(), 0);
  assert.equal(await page.locator("#batch-preview").isVisible(), false);

  const exportName = "SyntheticBatchEdited.sav";
  await page.setViewportSize({width:390, height:844});
  const bytes = await exportSelected(page, {name:exportName, bytes:originalBytes, ids:[1, 2], edit});
  const expected = expectedEdit(original, [1, 2], edit);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "batch panel fits a mobile viewport");
  const committed = await sessionSnapshot(page);
  assert.equal(committed.json, expected);
  assert.equal(committed.count, clean.count + 1);
  assert.equal(committed.index, clean.index + 1);

  await page.locator("#session-undo").click();
  assert.equal((await sessionSnapshot(page)).json, original);
  assert.ok((await download(page, exportName)).equals(originalBytes), "Undo restores the exact encrypted original");
  await page.locator("#session-redo").click();
  assert.equal((await sessionSnapshot(page)).json, expected);
  assert.ok((await download(page, exportName)).equals(bytes), "Redo restores the exact encrypted edit");

  await button(page, "Back to individual editing").click();
  await button(page, "Add dwellers").click();
  await page.getByRole("heading", {name:/Add dwellers at vault entrance/}).waitFor();

  const individualName = "IndividualLevel.sav";
  await upload(page, individualName, originalBytes);
  await page.getByRole("button", {name:/^Dwellers(?:\s|$)/}).click();
  await page.getByRole("button", {name:/Candidate One Example/}).click();
  const level = page.locator("#field-22");
  await level.fill("3");
  assert.equal((await sessionSnapshot(page)).json, original, "The individual level remains a draft while typing");
  const raised = codec.parse(original);
  raised.dwellers.dwellers[0].experience.currentLevel = 3;
  raised.dwellers.dwellers[0].experience.experienceValue = 16200;
  const expectedLevel = codec.stringify(raised);
  assert.equal(decrypt(await download(page, individualName)), expectedLevel, "Individual level exports include the matching Steam XP");
  await level.fill("2");
  await level.blur();
  assert.match(await page.locator("#dweller-level-error").innerText(), /at least as high/);
  assert.equal((await sessionSnapshot(page)).json, expectedLevel, "A rejected downgrade preserves level, XP and other records");
}

module.exports = {withBrowser, exportSelected};

if (require.main === module) {
  withBrowser(regression).then(() => {
    console.log("PASS: batch selection across filters, preview and stale guards, exact encrypted export, one-step Undo/Redo and mobile layout");
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
