"use strict";

// Exercise the import, Family tree controls and encrypted download using synthetic dwellers.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {chromium} = require("playwright");

const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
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

function encrypt(json) {
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  return Buffer.from(Buffer.concat([cipher.update(json, "utf8"), cipher.final()]).toString("base64"));
}

function fixture(replacement = false) {
  const vault = codec.parse(read("presets/NewSave.json"));
  const template = codec.stringify(vault.dwellers.dwellers[0]);
  const noAncestors = [-1, -1, -1, -1, -1, -1];
  function dweller(serializeId, name, lastName, ascendants = noAncestors, partner = -1, lastPartner = -1) {
    return Object.assign(codec.parse(template), {serializeId, name, lastName,
      relations:{relations:[], ascendants:ascendants.slice(), partner, lastPartner}});
  }
  vault.appVersion = " 2.7.0";
  vault.dwellers.dwellers = replacement ? [dweller(1, "Emery", "Quill")] : [
    dweller(1, "Rowan", "Vale", [2, 3, 4, 21000, 5, 9], 6, 7),
    dweller(2, "Tessa", "Vale"), dweller(3, "Morgan", "Vale"),
    dweller(4, "Avery", "Vale"), dweller(5, "Drew", "Vale"),
    dweller(6, "Sage", "Flint"), {...dweller(7, "Lucy", "MacLean"), uniqueData:"L_Lucy"},
    dweller(8, "Ellis", "Vale", [1, 6, 2, 3, -1, -1]),
    dweller(9, "Lee", "Hill"), dweller(9, "Jules", "Hill"),
    dweller(10, "Sam", "Vale", [8, -1, 1, 6, -1, -1])
  ];
  vault.dwellers.id = replacement ? 1 : 10;
  codec.setInteger(vault.timeMgr, "timeSaveDate", 638987654321012345n);
  return codec.stringify(vault);
}

async function upload(page, name, bytes) {
  await page.locator("#sav_file").setInputFiles({name, mimeType:"application/octet-stream", buffer:bytes});
  await page.waitForFunction(expected => {
    const scope = angular.element(document.body).scope();
    return scope.fileName === expected && !scope.session.loading;
  }, name);
}

async function download(page, name) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", {name:"Save vault", exact:true}).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}

async function sessionSnapshot(page) {
  return page.evaluate(() => {
    const {save, session} = angular.element(document.body).scope();
    return {json:saveJSON.stringify(save), count:session.count, index:session.index,
      canUndo:session.canUndo, canRedo:session.canRedo, review:session.review};
  });
}

async function openFamily(page) {
  await page.getByRole("button", {name:"Family tree", exact:true}).click();
  const panel = page.locator("#family");
  await panel.getByRole("heading", {name:"Family tree", exact:true}).waitFor();
  return panel;
}

function relationships(panel, role) {
  return panel.locator(`[data-family-role="${role}"][data-family-link]`);
}

async function selectDweller(panel, name) {
  const picker = panel.locator("#family-dweller");
  const option = picker.getByRole("option", {name});
  await picker.selectOption(await option.getAttribute("value"));
}

async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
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
          (url.origin === origin && ["GET", "HEAD"].includes(request.method()))) return route.continue();
      unexpectedRequests.push({origin:url.origin, method:request.method()});
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [], dialogs = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => { dialogs.push(dialog.message()); return dialog.dismiss(); });
    await page.goto(origin);

    const sourceName = "SyntheticFamily.sav";
    const original = fixture();
    const originalBytes = encrypt(original);
    await upload(page, sourceName, originalBytes);
    const pristineSession = await sessionSnapshot(page);
    assert.equal(pristineSession.json, original);
    assert.equal(pristineSession.canUndo, false);
    const initialExport = await download(page, sourceName);
    assert.ok(initialExport.equals(originalBytes), "initial export must reproduce the synthetic encrypted fixture");

    const panel = await openFamily(page);
    await selectDweller(panel, /Rowan Vale/);
    const branches = panel.locator("[data-family-branch]");
    assert.equal(await branches.count(), 2);
    await relationships(branches.nth(0), "parent").getByRole("button", {name:/Tessa Vale/}).waitFor();
    await relationships(branches.nth(0), "grandparent").getByRole("button", {name:/Avery Vale/}).waitFor();
    const unresolved = relationships(branches.nth(0), "grandparent").and(page.locator('[data-family-status="unresolved"]'));
    assert.match(await unresolved.innerText(), /Unresolved ID #21000/);
    assert.equal(await unresolved.getByRole("button").count(), 0);
    await relationships(branches.nth(1), "parent").getByRole("button", {name:/Morgan Vale/}).waitFor();
    await relationships(branches.nth(1), "grandparent").getByRole("button", {name:/Drew Vale/}).waitFor();
    const ambiguous = relationships(branches.nth(1), "grandparent").and(page.locator('[data-family-status="ambiguous"]'));
    assert.match(await ambiguous.innerText(), /Ambiguous ID #9/);
    assert.equal(await ambiguous.getByRole("button").count(), 0);

    const children = relationships(panel, "child");
    assert.equal(await children.count(), 1, "a dweller's grandchild must not be listed as a direct child");
    await children.getByRole("button", {name:/Ellis Vale/}).waitFor();
    await panel.getByText("Current partner", {exact:true}).waitFor();
    await relationships(panel, "current-partner").getByRole("button", {name:/Sage Flint/}).waitFor();
    await panel.getByText("Last recorded partner", {exact:true}).waitFor();
    await relationships(panel, "last-partner").getByRole("button", {name:/Lucy MacLean/}).waitFor();

    await children.getByRole("button", {name:/Ellis Vale/}).click();
    assert.match(await panel.locator("#family-dweller option:checked").innerText(), /Ellis Vale/);
    await page.waitForFunction(() => document.activeElement.id === "family-person");
    await relationships(panel, "parent").getByRole("button", {name:/Rowan Vale/}).press("Enter");
    assert.match(await panel.locator("#family-dweller option:checked").innerText(), /Rowan Vale/);

    for (const width of [390, 320]) {
      await page.setViewportSize({width, height:844});
      const link = relationships(panel, "child").getByRole("button", {name:/Ellis Vale/});
      await link.scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `horizontal overflow at ${width}px`);
      await link.click();
      await relationships(panel, "parent").getByRole("button", {name:/Rowan Vale/}).click();
    }
    assert.deepEqual(await sessionSnapshot(page), pristineSession, "viewing the family tree must leave the save and edit history unchanged");
    assert.ok((await download(page, sourceName)).equals(initialExport), "family navigation must preserve every encrypted export byte");

    await page.getByRole("button", {name:/^Dwellers/}).click();
    await page.locator(".dwellers").getByRole("button", {name:"Ellis Vale", exact:true}).click();
    await page.locator("#field-15").fill("Ellison");
    await openFamily(page);
    const renamedChild = relationships(panel, "child").getByRole("button", {name:/Ellison Vale/});
    await renamedChild.click();
    await page.locator("#session-undo").click();
    await panel.getByRole("heading", {name:"Ellis Vale", exact:true}).waitFor();
    await page.locator("#session-redo").click();
    await panel.getByRole("heading", {name:"Ellison Vale", exact:true}).waitFor();

    const replacementName = "SyntheticReplacement.sav";
    const replacementBytes = encrypt(fixture(true));
    await upload(page, replacementName, replacementBytes);
    await openFamily(page);
    const picker = panel.locator("#family-dweller");
    await panel.getByRole("heading", {name:"Emery Quill", exact:true}).waitFor();
    assert.match(await picker.locator("option:checked").innerText(), /Emery Quill/);
    assert.equal(await picker.getByRole("option", {name:/Rowan Vale|Ellis Vale/}).count(), 0);
    assert.equal(await panel.getByRole("button", {name:/Tessa Vale|Morgan Vale|Ellis Vale/}).count(), 0);
    assert.ok((await download(page, replacementName)).equals(replacementBytes), "replacement family view must export the replacement save unchanged");
    assert.deepEqual(errors, [], "no browser errors");
    assert.deepEqual(dialogs, [], "no browser dialogs");
    assert.deepEqual(unexpectedRequests, [], "no remote requests or network writes");
    await context.close();
    console.log("PASS: Family tree ancestry, unresolved and ambiguous references, partners, children, mobile navigation, history updates, replacement import and unchanged encrypted exports");
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
