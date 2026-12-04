"use strict";
// Actual file inputs, edit controls and downloads; all saves are synthetic.
// The delayed recovery read makes the stale-preview boundary deterministic.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const {chromium} = require("playwright");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const exactJSON = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const definitions = new Function(read("js/season-catalog.js") + "\nreturn seasonCatalog.challenges;")();
const seasonId = "Enclave_26_10";
const marker = "syntheticEditingSessionOnly";
const tokens = ["638987654321012345", "9007199254740993", "0.123456789012345678901"];
const mime = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".md":"text/plain", ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".wav":"audio/wav", ".ico":"image/x-icon", ".woff":"font/woff", ".woff2":"font/woff2", ".ttf":"font/ttf"};
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep) || !["GET", "HEAD"].includes(req.method)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, body) => error ? res.writeHead(404).end() : res.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(body));
});

// Use the public game constants with Node's independent AES implementation.
const source = read("js/shelter.js");
const words = JSON.parse(source.match(/var key = (\[[^;]+\]);/)[1]);
const keyBytes = Buffer.alloc(32), ivBytes = Buffer.alloc(16);
assert.equal(words.length, 8);
words.forEach((word, index) => keyBytes.writeUInt32BE(word, index * 4));
Buffer.from(source.match(/var iv = sjcl\.codec\.hex\.toBits\("([A-Fa-f0-9]+)"\)/)[1], "hex").copy(ivBytes);
function encrypt(text) {
  const cipher = crypto.createCipheriv("aes-256-cbc", keyBytes, ivBytes);
  return Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("base64");
}
function decrypt(bytes) {
  const decipher = crypto.createDecipheriv("aes-256-cbc", keyBytes, ivBytes);
  return Buffer.concat([decipher.update(Buffer.from(bytes.toString("utf8").trim(), "base64")), decipher.final()]).toString("utf8");
}
function canonical(text) { return exactJSON.stringify(exactJSON.parse(text)); }
function originalBytes(text) { return Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(encrypt(text) + "\r\n")]); }
function exactText(value) {
  return JSON.stringify(value)
    .replaceAll('"__session_ticks__"', tokens[0])
    .replaceAll('"__session_integer__"', tokens[1])
    .replaceAll('"__session_fraction__"', tokens[2]);
}
function fixtures() {
  const vault = JSON.parse(read("presets/NewSave.json"));
  vault.appVersion = " 2.7.0";
  vault.seasonId = seasonId;
  vault.vault.storage.resources.Nuka = 111;
  vault.timeMgr.timeSaveDate = "__session_ticks__";
  vault[marker] = {integer:"__session_integer__", fraction:"__session_fraction__", text:"Café 测试 😀", nested:["__session_integer__", {unknown:true}]};
  const profile = {
    schemaVersion:2, currentSeason:seasonId, saveTime:"__session_ticks__", currentLevel:2, currentTokens:0,
    allSeasonChallenges:definitions.map(definition => {
      const requirement = {requirementID:definition.requirementId, satisfied:false};
      if (definition.counter) requirement[definition.counter] = definition.resource ? {[definition.resource]:0} : 0;
      if (definition.className === "RequirementCollectCaps") requirement.isAchievement = false;
      if (definition.className === "RequirementRaiseSpecialLevel") requirement.specificSpecialStat = definition.id === "Enclave_RaiseDwellerIntelligence" ? "Intelligence" : "None";
      return {objectiveID:definition.id, requirements:[requirement], completed:false, incrementLevel:0};
    }),
    completed:[], claimed:[], seasonsData:{[seasonId]:{freeRewardsList:[], premiumRewardsList:[], maxRankAchieved:2}},
    [marker]:{integer:"__session_integer__", fraction:"__session_fraction__"}
  };
  const flags = {season:{id:seasonId, type:0}, [marker]:{integer:"__session_integer__"}};
  const texts = {vault:exactText(vault), profile:exactText(profile), flags:exactText(flags)};
  const names = {vault:"Vault4.sav", profile:"spd.dat", flags:"nvf.dat"};
  return {texts, names, originals:Object.fromEntries(Object.keys(texts).map(role => [role, originalBytes(texts[role])]))};
}
function expectedCaps(text, count) {
  const value = exactJSON.parse(text);
  value.vault.storage.resources.Nuka = count;
  return exactJSON.stringify(value);
}
async function workingText(page) { return page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save)); }
async function assertVault(page, expected, message) {
  const text = await workingText(page);
  assert.equal(text, canonical(expected), message);
  for (const token of tokens) assert.ok(text.includes(token), message + ": exact token " + token);
}
async function changes(page) { await page.getByRole("button", {name:/^Changes(?:\s|$)/}).click(); }
async function caps(page, value) {
  await page.locator("#vault-tab").click();
  const input = page.getByLabel("Caps", {exact:true}).first();
  await input.fill(String(value));
  await input.press("Tab");
  await page.waitForFunction(expected => angular.element(document.body).scope().save.vault.storage.resources.Nuka === expected, value);
}
async function uploadVault(page, name, bytes) {
  await page.locator("#sav_file").setInputFiles({name, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => {
    const scope = angular.element(document.body).scope();
    return scope.fileName === expected && !scope.session.loading;
  }, name);
}
async function season(page) { await page.getByRole("button", {name:"Seasonal", exact:true}).click(); }
async function uploadCompanion(page, role, name, bytes) {
  await season(page);
  await page.locator(role === "profile" ? "#season-profile-file" : "#season-flags-file").setInputFiles({name, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => document.getElementById("season-status").textContent.includes("[OK] " + expected + " loaded locally."), name);
}
async function download(page, selector, filename) {
  const pending = page.waitForEvent("download");
  await page.locator(selector).click();
  const file = await pending;
  assert.equal(await file.failure(), null);
  if (filename) assert.equal(file.suggestedFilename(), filename);
  return fs.readFileSync(await file.path());
}
async function saveVault(page, filename, expected, dialogs, label) {
  const state = () => page.evaluate(() => {
    const scope = angular.element(document.body).scope();
    return {section:scope.section, vault:saveJSON.stringify(scope.save), review:scope.session.review, reviewCurrent:scope.session.reviewCurrent};
  });
  const before = await state(), dialogCount = dialogs.length;
  const pending = page.waitForEvent("download");
  await page.getByRole("button", {name:"Save vault", exact:true}).click();
  const file = await pending;
  assert.equal(await file.failure(), null, label + ": download succeeds");
  assert.equal(file.suggestedFilename(), filename);
  const exported = decrypt(fs.readFileSync(await file.path()));
  assert.equal(canonical(exported), canonical(expected), label + ": one click downloads the current exact vault");
  for (const token of tokens) assert.ok(exported.includes(token), label + ": download retains exact token " + token);
  assert.equal(dialogs.length, dialogCount, label + ": saving must not open a dialog");
  assert.deepEqual(await state(), before, label + ": saving must not change tabs, mutate the vault or create/refresh a review");
}
async function snapshotSession(page) {
  return page.evaluate(() => {
    const scope = angular.element(document.body).scope(), session = scope.session;
    return {vault:saveJSON.stringify(scope.save), fileName:scope.fileName, files:session.files, count:session.count, index:session.index, canUndo:session.canUndo, canRedo:session.canRedo};
  });
}
async function uploadBundle(page, name, bytes, expectedStatus) {
  await changes(page);
  await page.locator("#session-backup-file").setInputFiles({name, mimeType:"application/json", buffer:bytes});
  await page.waitForFunction(prefix => {
    const state = angular.element(document.body).scope().session;
    return !state.bundleLoading && state.status.startsWith(prefix);
  }, expectedStatus);
}
async function prepareSeason(page) {
  await season(page);
  await page.locator("#season-context-confirm").check();
  await page.getByRole("button", {name:"Leave one junk sale remaining", exact:true}).click();
  await page.getByRole("button", {name:"Download spd-edited.dat", exact:true}).waitFor();
}
async function assertSeasonInvalidated(page, label) {
  await season(page);
  assert.equal(await page.getByRole("button", {name:"Download spd-edited.dat", exact:true}).count(), 0, label + ": no stale seasonal download");
  assert.equal(await page.locator("#season-context-confirm").isChecked(), false, label + ": acknowledgement cleared");
}
async function completeLargeReport(page, fixture) {
  const categories = ["weapons", "outfits", "pets", "junk"];
  const bulk = exactJSON.parse(fixture.texts.vault);
  categories.forEach(category => { bulk.survivalW[category] = []; });
  await uploadVault(page, "Collection.sav", originalBytes(exactJSON.stringify(bulk)));
  await page.getByRole("button", {name:"Management", exact:true}).click();
  for (const category of categories) {
    await page.locator("#guide-category").selectOption(category);
    await page.getByRole("button", {name:"Add missing collection entries", exact:true}).click();
    await page.waitForFunction(key => angular.element(document.body).scope().save.survivalW[key].length > 0, category);
  }
  const current = await workingText(page), after = exactJSON.parse(current);
  const expectedCount = categories.reduce((count, category) => count + after.survivalW[category].length, 0);
  assert.ok(expectedCount > 500, "The report regression must exceed the visible table limit");
  await changes(page);
  const review = await page.evaluate(() => angular.element(document.body).scope().session.review);
  assert.equal(review.total, expectedCount);
  assert.equal(review.rows.length, 500);
  assert.equal(review.truncated, true);
  const report = JSON.parse((await download(page, "#session-download-changes", "fsse-vault-changes.json")).toString("utf8"));
  assert.equal(report.total, expectedCount);
  assert.equal(report.changes.length, expectedCount, "Complete report must include changes beyond rows 200 and 500");
  const rows = new Map(report.changes.map(row => [row.path, row]));
  assert.equal(rows.size, expectedCount);
  for (const category of categories) after.survivalW[category].forEach((value, index) => {
    const row = rows.get("/survivalW/" + category + "/" + index);
    assert.ok(row, "Report omitted collection entry " + category + "/" + index);
    assert.equal(row.before.type, "missing");
    assert.equal(row.after.value, value);
  });
  // One button adds many records. Undo must group that operation as one step.
  await page.locator("#session-undo").click();
  const undone = exactJSON.parse(await workingText(page));
  assert.deepEqual(undone.survivalW.junk, []);
  for (const category of categories.slice(0, -1)) assert.deepEqual(undone.survivalW[category], after.survivalW[category]);
  await page.locator("#session-redo").click();
  await assertVault(page, current, "Redo of a bulk management action must restore every exact value");
}

async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:1440, height:1000}, acceptDownloads:true, serviceWorkers:"block"});
    const rejected = [];
    await context.route("**/*", route => {
      const request = route.request(), url = new URL(request.url());
      if (url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      if (url.origin === origin && ["GET", "HEAD"].includes(request.method()) && request.postData() === null) return route.continue();
      rejected.push({origin:url.origin, method:request.method()});
      return route.abort();
    });
    const page = await context.newPage(), errors = [], dialogs = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => { dialogs.push(dialog.message()); return dialog.accept(); });
    await page.addInitScript(() => {
      const Reader = window.FileReader;
      window.FileReader = class extends Reader {
        readAsArrayBuffer(file) {
          if (file.name === "held-session-originals.json") {
            window.__releaseSessionRecovery = () => { delete window.__releaseSessionRecovery; super.readAsArrayBuffer(file); };
          } else super.readAsArrayBuffer(file);
        }
      };
      window.__sessionStorageWrites = [];
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        window.__sessionStorageWrites.push({key:String(key), value:String(value)});
        return setItem.call(this, key, value);
      };
    });
    await page.goto(origin);
    await page.getByRole("heading", {name:"Welcome, Overseer.", exact:true}).waitFor();
    const fixture = fixtures();
    await uploadVault(page, fixture.names.vault, fixture.originals.vault);
    for (const role of ["profile", "flags"]) await uploadCompanion(page, role, fixture.names[role], fixture.originals[role]);
    await assertVault(page, fixture.texts.vault, "Import must preserve the original semantic values");
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().session.review), null, "Freshly imported files have no optional review");
    await saveVault(page, fixture.names.vault, fixture.texts.vault, dialogs, "Fresh save without any review");
    const capsField = page.locator("#field-2");
    await page.locator("#vault-tab").click();
    const importedCaps = await capsField.inputValue();
    for (const invalid of ["", "-1", "9007199254740993"]) {
      await capsField.fill(invalid);
      assert.equal(await capsField.inputValue(), invalid, "An incomplete draft remains editable until blur");
      await assertVault(page, fixture.texts.vault, "Invalid numeric drafts must never enter the working save");
      await saveVault(page, fixture.names.vault, fixture.texts.vault, dialogs, "Save with an invalid number draft");
      assert.equal(await capsField.inputValue(), importedCaps, "Leaving the input restores the saved number");
    }
    await changes(page);
    assert.equal(await page.locator("#session-undo").isDisabled(), true);
    assert.equal(await page.locator("#session-redo").isDisabled(), true);

    await caps(page, 4242);
    const firstEdit = expectedCaps(fixture.texts.vault, 4242);
    await changes(page);
    const review = await page.evaluate(() => angular.element(document.body).scope().session.review);
    assert.equal(review.total, 1, "One resource edit must not produce hidden metadata changes");
    assert.equal(review.rows[0].path, "/vault/storage/resources/Nuka");
    assert.match(await page.locator("#session-review-rows").innerText(), /4242/);
    assert.equal(await page.locator("#session-export").isDisabled(), false);
    assert.equal(await page.locator("#session-export").innerText(), "Download current vault");
    const exported = decrypt(await download(page, "#session-export", fixture.names.vault));
    assert.equal(canonical(exported), firstEdit, "The optional Changes panel download contains only the resource edit");
    for (const token of tokens) assert.ok(exported.includes(token), "Download lost exact token " + token);

    await page.locator("#session-undo").click();
    await assertVault(page, fixture.texts.vault, "Undo must restore the imported values");
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().session.reviewCurrent), false, "Undo marks the optional review stale");
    assert.equal(await page.locator("#session-export").isDisabled(), false, "A stale review must not disable the Changes panel download");
    await saveVault(page, fixture.names.vault, fixture.texts.vault, dialogs, "Save immediately after Undo");
    await page.locator("#session-redo").click();
    await assertVault(page, firstEdit, "Redo must preserve the edited state and exact metadata");
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().session.reviewCurrent), false, "Redo keeps the optional review stale until explicitly refreshed");
    assert.equal(await page.locator("#session-export").isDisabled(), false, "Redo must not require a review before downloading");
    await saveVault(page, fixture.names.vault, firstEdit, dialogs, "Save immediately after Redo");
    await page.locator("#session-review").click();
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().session.reviewCurrent), true, "Review refresh remains an explicit optional action");

    await caps(page, 4343);
    const edited = expectedCaps(fixture.texts.vault, 4343);
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().session.reviewCurrent), false, "A later edit makes the optional review stale");
    assert.deepEqual(await page.evaluate(() => angular.element(document.body).scope().session.review), review, "The optional review still describes the earlier 4242-cap state");
    await saveVault(page, fixture.names.vault, edited, dialogs, "Save latest edit while optional review is stale");
    await changes(page);
    assert.match(await page.locator("#session-review-rows").innerText(), /4343/);

    await page.locator("#session-restore").click();
    await assertVault(page, fixture.texts.vault, "Restore returns to the original imported vault");
    assert.equal(await page.locator("#session-undo").isDisabled(), false, "Restoring the original must itself be undoable");
    await page.locator("#session-undo").click();
    await assertVault(page, edited, "Undo restore returns to the previous edits");

    for (const role of ["vault", "profile", "flags"]) {
      assert.deepEqual(await download(page, '[data-original-role="' + role + '"]', fixture.names[role]), fixture.originals[role], role + ": original download retains exact BOM, ciphertext and CRLF bytes");
    }
    const bundleBytes = await download(page, "#session-download-backup", "fsse-original-backup.json");
    const bundle = JSON.parse(bundleBytes.toString("utf8"));
    assert.equal(bundle.format, "fsse-original-backup");
    assert.equal(bundle.version, 1);
    assert.deepEqual(bundle.records.map(record => record.role).sort(), ["flags", "profile", "vault"]);
    for (const record of bundle.records) {
      assert.equal(record.name, fixture.names[record.role]);
      assert.deepEqual(Buffer.from(record.base64, "base64"), fixture.originals[record.role], "Bundle contains original bytes, never the edited working state");
    }
    const beforeBadCompanion = await snapshotSession(page);
    await prepareSeason(page);
    await page.locator("#season-profile-file").setInputFiles({name:"invalid-profile.dat", mimeType:"application/octet-stream", buffer:Buffer.from("This is not an encrypted companion.")});
    await page.waitForFunction(() => document.getElementById("season-status").textContent.includes("[BLOCKED]") && !angular.element(document.body).scope().session.loading);
    await assertSeasonInvalidated(page, "Rejected companion replacement");
    assert.deepEqual(await snapshotSession(page), beforeBadCompanion, "Rejected companion replacement retains accepted inputs and vault history");
    await changes(page);
    assert.deepEqual(await download(page, '[data-original-role="profile"]', fixture.names.profile), fixture.originals.profile, "Rejected companion replacement retains its exact original backup");
    const beforeBadBundle = await snapshotSession(page);
    const badLateFile = JSON.parse(bundleBytes.toString("utf8"));
    badLateFile.records.find(record => record.role === "flags").base64 = Buffer.from("This is not an encrypted companion.").toString("base64");
    for (const [name, bytes] of [["invalid-json.json", Buffer.from("{broken")], ["invalid-late-file.json", Buffer.from(JSON.stringify(badLateFile))]]) {
      await uploadBundle(page, name, bytes, "[BLOCKED]");
      assert.deepEqual(await snapshotSession(page), beforeBadBundle, "Invalid bundle must not partly replace the vault, input files or history: " + name);
      assert.deepEqual(await download(page, '[data-original-role="vault"]', fixture.names.vault), fixture.originals.vault, "Invalid bundle retains the true original vault");
    }

    await prepareSeason(page);
    await changes(page);
    await page.locator("#presetSaveName").fill("Previous-export.sav");
    await page.locator("#session-backup-file").setInputFiles({name:"held-session-originals.json", mimeType:"application/json", buffer:bundleBytes});
    await page.waitForFunction(() => typeof window.__releaseSessionRecovery === "function");
    await assertSeasonInvalidated(page, "Bundle selection before its FileReader completes");
    await page.evaluate(() => window.__releaseSessionRecovery());
    await page.waitForFunction(() => {
      const state = angular.element(document.body).scope().session;
      return !state.bundleLoading && state.status.startsWith("[RECOVERED]");
    });
    await assertVault(page, fixture.texts.vault, "Bundle recovery loads original values as a new session");
    assert.equal(await page.locator("#presetSaveName").inputValue(), fixture.names.vault, "Recovery must reset the export filename to the recovered vault");
    await assertSeasonInvalidated(page, "Successful bundle recovery");
    await changes(page);
    assert.equal(await page.locator("#session-undo").isDisabled(), true, "A recovered bundle starts new history");
    assert.equal(await page.locator("#session-redo").isDisabled(), true);
    for (const role of ["vault", "profile", "flags"]) assert.deepEqual(await download(page, '[data-original-role="' + role + '"]', fixture.names[role]), fixture.originals[role], "Recovered original remains byte-exact: " + role);

    await caps(page, 5000);
    await prepareSeason(page);
    const replacement = expectedCaps(fixture.texts.vault, 765);
    await uploadVault(page, "Replacement.sav", originalBytes(replacement));
    await assertVault(page, replacement, "A replacement vault becomes the new imported state");
    await assertSeasonInvalidated(page, "Replacement vault");
    await changes(page);
    assert.equal(await page.locator("#session-undo").isDisabled(), true, "A replacement file must not inherit the prior vault's undo state");
    assert.equal(await page.locator("#session-redo").isDisabled(), true);

    await caps(page, 7777);
    await changes(page);
    await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    const violations = await page.evaluate(async () => (await axe.run({runOnly:{type:"tag", values:["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]}})).violations.map(item => ({id:item.id, nodes:item.nodes.map(node => node.target)})));
    assert.deepEqual(violations, [], "Changes and original-file controls must pass the accessibility regression");
    for (const width of [390, 320]) {
      await page.setViewportSize({width, height:844});
      const size = await page.evaluate(() => ({width:document.documentElement.scrollWidth, viewport:innerWidth}));
      assert.ok(size.width <= size.viewport + 1, "Changes view overflows at " + width + "px: " + JSON.stringify(size));
    }
    await page.setViewportSize({width:1440, height:1000});
    await completeLargeReport(page, fixture);
    const expedition = exactJSON.parse(fixture.texts.vault);
    const [first, second, third] = expedition.dwellers.dwellers;
    first.name = "Party First";
    second.name = "Party Second";
    third.name = "Separate Explorer";
    expedition.dwellers.actors = [{serializeId: 77, characterType: 3, name: "Party Pet"}];
    expedition.vault.wasteland.teams = [
      {teamIndex: 9, dwellers: [first.serializeId, second.serializeId], actors: [77], elapsedTimeAliveExploring: 120, returnTripDuration: 40},
      {teamIndex: 9, dwellers: [third.serializeId], actors: [], elapsedTimeAliveExploring: 230, returnTripDuration: 50}
    ];
    const expeditionText = exactJSON.stringify(expedition);
    await uploadVault(page, "Expeditions.sav", originalBytes(expeditionText));
    assert.equal(await page.getByRole("button", {name:/^Mr\. Handies/}).isVisible(), false, "Expedition pets do not appear as Mr. Handies");
    await page.getByRole("button", {name:/^Explorers/}).click();
    await page.getByRole("button", {name:/Party Second/}).click();
    await page.locator("#explorer-elapsed").fill("180");
    expedition.vault.wasteland.teams[0].elapsedTimeAliveExploring = 180;
    const updatedExpedition = exactJSON.stringify(expedition);
    await assertVault(page, updatedExpedition, "Editing a party member changes only that expedition even with a duplicate saved team ID");
    await page.getByRole("button", {name:/Separate Explorer/}).click();
    assert.equal(await page.locator("#explorer-elapsed").inputValue(), "230");
    await saveVault(page, "Expeditions.sav", updatedExpedition, dialogs, "Save selected expedition only");
    const storageWrites = await page.evaluate(() => window.__sessionStorageWrites);
    const fingerprints = [marker, "fsse-original-backup", ...Object.values(fixture.originals).map(bytes => bytes.toString("utf8").trim().slice(0, 100))];
    for (const entry of storageWrites) assert.ok(!fingerprints.some(value => entry.value.includes(value)), "Save contents or history were persisted to browser storage");
    for (const [query, name] of [
      ["?savename=Preset%20Vault.sav&preset=NewSave&view=vault", "Preset Vault.sav"],
      ["?preset=NewSave?savename=Legacy.sav", "Legacy.sav"]
    ]) {
      await page.goto(origin + "/" + query);
      await page.waitForFunction(expected => {
        const scope = angular.element(document.body).scope();
        return scope.fileName === expected && !scope.session.loading;
      }, name);
      assert.equal(await page.locator("#presetSaveName").inputValue(), name);
      assert.equal(await workingText(page), canonical(read("presets/NewSave.json")), "Preset links must load the exact bundled vault");
    }
    assert.deepEqual(errors, [], "Browser errors during editing and recovery");
    assert.deepEqual(rejected, [], "Save editing attempted a remote or non-static request");
    await context.close();
    console.log("PASS: exact exports, numeric drafts, expedition isolation, legacy preset links, history and original-file recovery");
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
