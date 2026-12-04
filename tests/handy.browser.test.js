"use strict";
// Synthetic actors on the public preset. All imports, edits and downloads use
// real UI controls; independent AES checks the actual exported bytes.
const assert = require("node:assert/strict"), crypto = require("node:crypto");
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const {chromium} = require("playwright");
const root = path.resolve(__dirname, ".."), read = name => fs.readFileSync(path.join(root, name), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const source = read("js/shelter.js"), words = JSON.parse(source.match(/var key = (\[[^;]+\]);/)[1]);
const key = Buffer.alloc(32), iv = Buffer.from(source.match(/var iv = sjcl\.codec\.hex\.toBits\("([A-Fa-f0-9]+)"\)/)[1], "hex");
words.forEach((word, index) => key.writeUInt32BE(word, index * 4));
function encrypt(text) {
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  return Buffer.from(Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("base64") + "\r\n");
}
function decrypt(bytes) {
  const cipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  return Buffer.concat([cipher.update(Buffer.from(bytes.toString("utf8").trim(), "base64")), cipher.final()]).toString("utf8");
}
function equipment() {
  return {storage:{resources:{Nuka:0, StimPack:0, RadAway:0}, bonus:{Nuka:0}}, inventory:{items:[]},
    dwellers:[], mrHandyList:[], questClues:[], collectedThemes:{themeList:[]}};
}
function actor(id, room, changes = {}) {
  return {characterType:2, actorDataId:null, serializeId:id, name:"Test Handy", canCollect:true,
    willGoToWasteland:false, equipment:equipment(), health:100, death:false, savedRoom:room,
    MrHandyVariantID:"MrHandy", ...changes};
}
function fixture() {
  const save = codec.parse(read("presets/NewSave.json"));
  save.appVersion = " 2.7.0";
  save.dwellers.actors = [actor(1, 4), actor(6, 5), actor(2, -1), actor(3, -1),
    actor(4, -1, {death:true, health:0}), actor(5, -1, {name:"", MrHandyVariantID:"SnipSnip", actorDataId:"SyntheticSpecial"})];
  save.dwellers.mrhId = 7;
  save.vault.rooms[3].mrHandyList = [1]; save.vault.rooms[4].mrHandyList = [6];
  save.dwellerSpawner.dwellersWaiting.push({newDweller:true, charType:"MrHandy", serializeId:2});
  save.vault.wasteland.teams = [
    {teamIndex:71, actors:[3], dwellers:[], elapsedTimeAliveExploring:123, returnTripDuration:0, teamEquipment:equipment()},
    {teamIndex:72, actors:[], dwellers:[8], elapsedTimeAliveExploring:456, returnTripDuration:0, teamEquipment:equipment()}
  ];
  save.taskMgr = save.taskMgr || {}; save.taskMgr.tasks = save.taskMgr.tasks || [];
  save.taskMgr.tasks.push({id:1, startTime:0, endTime:0, paused:false, rescheduleToOldest:false});
  save.syntheticHandyOnly = codec.parse('{"sameNumericId":1,"integer":9007199254740993,"fraction":0.123456789012345678901,"array":[9007199254740993,2]}');
  codec.setInteger(save.timeMgr, "timeSaveDate", 638987654321012345n);
  const before = codec.stringify(save), after = codec.parse(before);
  after.dwellers.actors.splice(0, 1); after.vault.rooms[3].mrHandyList.splice(0, 1);
  return {before, after:codec.stringify(after), bytes:encrypt(before)};
}
const mime = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".ico":"image/x-icon", ".woff2":"font/woff2", ".woff":"font/woff", ".wav":"audio/wav"};
const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep) || !["GET", "HEAD"].includes(request.method)) { response.writeHead(403).end(); return; }
  fs.readFile(file, (error, bytes) => error ? response.writeHead(404).end() :
    response.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(bytes));
});
async function current(page) { return page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save)); }
async function actors(page) { await page.getByRole("button", {name:/^Others(?:\s|$)/}).click(); }
async function select(page, id) {
  await actors(page);
  await page.locator(".Others button").filter({hasText:"Actor " + id + " /"}).click();
  await page.locator(".handy-summary").waitFor();
}
async function upload(page, name, bytes) {
  await page.locator("#sav_file").setInputFiles({name, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => {
    const scope = angular.element(document.body).scope();
    return scope.fileName === expected && !scope.session.loading;
  }, name);
}
async function download(page, selector) {
  const pending = page.waitForEvent("download"); await page.locator(selector).click();
  const file = await pending; assert.equal(await file.failure(), null);
  return {name:file.suggestedFilename(), bytes:fs.readFileSync(await file.path())};
}
async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:1440, height:1000}, acceptDownloads:true, serviceWorkers:"block"});
    const rejected = [], errors = [], dialogs = [];
    await context.route("**/*", route => {
      const request = route.request(), url = new URL(request.url());
      if (["data:", "blob:"].includes(url.protocol) ||
          (url.origin === origin && ["GET", "HEAD"].includes(request.method()) && request.postData() === null)) return route.continue();
      rejected.push({origin:url.origin, method:request.method()}); return route.abort();
    });
    const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => { dialogs.push(dialog.message()); return dialog.dismiss(); });
    await page.goto(origin);
    const data = fixture();
    await upload(page, "SyntheticHandies.sav", data.bytes);
    await select(page, 1);
    assert.equal(await page.locator(".Others button").count(), 6);
    assert.equal(await page.getByRole("button", {name:"Preview deletion", exact:true}).isDisabled(), false);
    await page.getByRole("button", {name:"Preview deletion", exact:true}).click();
    assert.equal(await page.locator(".handy-cleanup tbody tr").count(), 2);
    assert.match(await page.locator(".handy-preview").innerText(), /actor 1/);
    assert.equal(await current(page), data.before, "preview must not mutate the live save");
    // Identity matters even when two actors share the same display name.
    await select(page, 6);
    assert.equal(await page.locator(".handy-preview").count(), 0);
    await select(page, 1); await page.getByRole("button", {name:"Preview deletion", exact:true}).click();
    await page.locator("#field-29").fill("Changed name");
    await page.locator("#field-29").press("Tab");
    assert.equal(await page.locator(".handy-preview").count(), 0, "editing after preview invalidates it");
    // Reset through a real file input, then test the complete deletion/export.
    await upload(page, "SyntheticHandies-again.sav", data.bytes);
    await select(page, 1); await page.getByRole("button", {name:"Preview deletion", exact:true}).click();
    const count = await page.evaluate(() => angular.element(document.body).scope().session.count);
    await page.getByRole("button", {name:"Delete this Mr. Handy", exact:true}).click();
    assert.equal(await current(page), data.after, "only the actor and its room reference are removed");
    assert.equal(await page.locator(".Others button").count(), 5);
    assert.match(await page.locator(".handy-status").innerText(), /Undo/);
    assert.equal(await page.evaluate(() => document.activeElement.id), "handy-status", "focus follows the removed button to the persistent outcome");
    assert.equal(await page.locator(".other_info").isVisible(), false, "removed selections are cleared");
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().session.count), count + 1);
    const exported = await download(page, '[ng-click="download()"]');
    assert.equal(await page.evaluate(() => angular.element(document.body).scope().section), "Others", "Save vault downloads immediately without changing tabs");
    assert.equal(exported.name, "SyntheticHandies-again.sav");
    assert.equal(codec.stringify(codec.parse(decrypt(exported.bytes))), data.after);
    await page.locator("#session-undo").click(); assert.equal(await current(page), data.before);
    assert.doesNotMatch(await page.locator(".handy-status").textContent(), /\[DELETED\]/, "Undo must clear the obsolete deletion result");
    await page.locator("#session-redo").click(); assert.equal(await current(page), data.after);
    await upload(page, "Roundtrip.sav", exported.bytes); assert.equal(await current(page), data.after);

    // Unsupported states remain inspectable, including a record with no name.
    for (const [id, pattern] of [[2,/waiting|entrance/i], [3,/wasteland|expedition/i], [4,/destroyed|dead|living/i], [5,/variant|ordinary|supported/i]]) {
      await select(page, id);
      assert.equal(await page.getByRole("button", {name:"Preview deletion", exact:true}).isDisabled(), true);
      assert.match(await page.locator(".handy-removal").innerText(), pattern);
      assert.equal(await current(page), data.after);
    }
    // Each projection includes only its actual actor type; no blank rows.
    await page.getByRole("button", {name:/^Mr\. Handies(?:\s|$)/}).click();
    assert.equal(await page.locator(".actors button").count(), 1);
    await page.locator(".actors button").click();
    await page.getByRole("button", {name:"Inspect actor and deletion availability", exact:true}).click();
    assert.match(await page.locator(".handy-summary").innerText(), /In wasteland/);
    assert.equal(await page.getByRole("button", {name:"Preview deletion", exact:true}).isDisabled(), true);

    // A duplicate actor ID must remain visible and be blocked, not crash ngRepeat.
    const duplicate = codec.parse(data.before); duplicate.dwellers.actors[1].serializeId = 1;
    await upload(page, "DuplicateHandies.sav", encrypt(codec.stringify(duplicate)));
    await actors(page); await page.locator(".Others button").first().click();
    assert.equal(await page.locator(".Others button").count(), 6);
    assert.equal(await page.getByRole("button", {name:"Preview deletion", exact:true}).isDisabled(), true);
    assert.match(await page.locator(".handy-issues").innerText(), /Another actor has the selected ID/);

    // A legacy registry can be loaded alongside modern actors by the game.
    // Keep it intact and block deletion before preparing any removal.
    const legacy = codec.parse(data.before);
    legacy.dwellers.mrHandys = [codec.parse(codec.stringify(legacy.dwellers.actors[0]))];
    const legacyText = codec.stringify(legacy);
    await upload(page, "LegacyRegistry.sav", encrypt(legacyText));
    await select(page, 1);
    assert.equal(await page.getByRole("button", {name:"Preview deletion", exact:true}).isDisabled(), true);
    assert.match(await page.locator(".handy-issues").innerText(), /legacy Mr\. Handy registry/);
    assert.equal(await current(page), legacyText, "Legacy-registry rejection must leave the complete save unchanged");

    // Responsive layout and visible controls are checked on the actual preview.
    await upload(page, "ResponsiveHandies.sav", data.bytes);
    await select(page, 1); await page.getByRole("button", {name:"Preview deletion", exact:true}).click();
    fs.mkdirSync(path.join(root, "test-artifacts"), {recursive:true});
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({width, height:1000});
      await page.locator(".handy-preview").scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no horizontal overflow at " + width);
      const button = await page.getByRole("button", {name:"Delete this Mr. Handy", exact:true}).boundingBox();
      assert.ok(button && button.height >= 44 && button.width >= 44);
      await page.screenshot({path:path.join(root, "test-artifacts", "handy-preview-" + width + ".png"), fullPage:true});
    }
    await page.getByRole("button", {name:"Cancel preview", exact:true}).click();
    assert.equal(await current(page), data.before);
    assert.deepEqual(errors, [], "no Angular or page errors");
    assert.deepEqual(dialogs, [], "deletion and one-click saving must not introduce blocking dialogs");
    assert.deepEqual(rejected, [], "the feature makes no network writes or remote requests");
    await context.close();
    console.log("PASS: Handy UI preview, exact encrypted export, namespace preservation, atomic Undo/Redo, stale selection, unsupported states and responsive layout");
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
