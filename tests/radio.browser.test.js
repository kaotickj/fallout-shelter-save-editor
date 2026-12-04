// Exercise real media decoding with synthetic audio. Never contact a live station.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..");
const artifacts = path.join(root, "test-artifacts");
const stations = {
  goodneighbor: "https://goodneighborblues.com/radio-stream",
  plague: "https://metalfixradio.com/radio-stream"
};
const mime = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".md":"text/plain", ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".wav":"audio/wav", ".ico":"image/x-icon"};
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, body) => {
    if (error) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(body);
  });
});

function makeWave() {
  const rate = 16000, frames = rate * 45, bytes = frames * 2;
  const wav = Buffer.alloc(44 + bytes);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + bytes, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(bytes, 40);
  for (let i = 0; i < frames; i++) wav.writeInt16LE(Math.round(800 * Math.sin(2 * Math.PI * 220 * i / rate)), 44 + i * 2);
  return wav;
}
const wave = makeWave();

function bounded(promise, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label + " timed out")), 8000);
    promise.then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
  });
}

function holdResponse() {
  let begin, release, finish;
  return {
    held: true,
    started: new Promise(resolve => { begin = resolve; }),
    released: new Promise(resolve => { release = resolve; }),
    finished: new Promise(resolve => { finish = resolve; }),
    begin: () => begin(), release: () => release(), finish: () => finish()
  };
}

async function fulfillAudio(route) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range || "");
  let first = 0, last = wave.length - 1, status = 200;
  const headers = {"content-type":"audio/wav", "accept-ranges":"bytes", "cache-control":"no-store", "access-control-allow-origin":"*"};
  if (range) {
    first = Number(range[1]); last = range[2] ? Math.min(Number(range[2]), last) : last; status = 206;
    assert.ok(first <= last && first < wave.length, "Unexpected fixture byte range");
    headers["content-range"] = "bytes " + first + "-" + last + "/" + wave.length;
  }
  const body = wave.subarray(first, last + 1);
  headers["content-length"] = String(body.length);
  await route.fulfill({status, headers, body});
}

async function installStationRoutes(page) {
  const requests = [], modes = {goodneighbor:"ok", plague:"ok"}, blocked = [];
  await page.route("**/*", async route => {
    const url = route.request().url();
    const station = Object.keys(stations).find(key => stations[key] === url);
    if (!station) {
      if (url.startsWith("http://127.0.0.1:") || url.startsWith("data:") || url.startsWith("blob:")) return route.continue();
      blocked.push(url); return route.abort();
    }
    requests.push({station, method:route.request().method(), body:route.request().postData()});
    const mode = modes[station];
    if (mode === "error") return route.fulfill({status:503, contentType:"text/plain", body:"Synthetic station outage"});
    if (mode && mode.held) {
      mode.begin();
      await mode.released;
      // Removing src cancels the old request; fulfilling it may then reject.
      try { await fulfillAudio(route); } catch (_) {} finally { mode.finish(); }
      return;
    }
    return fulfillAudio(route);
  });
  return {requests, modes, blocked};
}

async function ready(page, url) {
  await page.goto(url);
  await page.getByRole("heading", {name:"Welcome, Overseer.", exact:true}).waitFor({state:"visible"});
  await page.locator("#radio-tab").waitFor({state:"visible"});
}
async function openRadio(page) {
  await page.getByRole("button", {name:"Radio", exact:true}).click();
  await page.locator("#radio-panel").getByRole("heading", {name:"Radio", exact:true}).waitFor({state:"visible"});
  assert.equal(await page.locator("#radio-tab").getAttribute("aria-current"), "page");
}
async function state(page, value) {
  await page.waitForFunction(expected => document.getElementById("radio-panel").dataset.radioState === expected, value);
}
async function playing(page, station) {
  await state(page, "playing");
  await page.waitForFunction(expected => {
    const audio = document.getElementById("radio-audio");
    return !audio.paused && audio.readyState >= 2 && audio.currentTime > 0 && audio.currentSrc === expected && !audio.error;
  }, stations[station]);
  assert.equal(await page.locator("#radio-toggle").getAttribute("aria-pressed"), "true");
  await page.getByRole("button", {name:"Stop radio", exact:true}).waitFor({state:"visible"});
}
async function stopped(page) {
  await state(page, "off");
  await page.waitForFunction(() => {
    const audio = document.getElementById("radio-audio");
    return audio.paused && !audio.hasAttribute("src") && audio.readyState === 0;
  });
  assert.equal(await page.locator("#radio-toggle").getAttribute("aria-pressed"), "false");
}
async function noOverflow(page, label) {
  const size = await page.evaluate(() => ({width:document.documentElement.scrollWidth, viewport:innerWidth}));
  assert.ok(size.width <= size.viewport + 1, label + ": horizontal overflow " + JSON.stringify(size));
}
async function assertNoLateStart(page, count) {
  // Give a deliberately delayed, obsolete response a turn to deliver its result.
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(() => window.__radioPlayingCount), count, "A cancelled request restarted playback");
}

async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({headless:true});
  fs.mkdirSync(artifacts, {recursive:true});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440, height:1000}, acceptDownloads:true});
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.accept());
    const network = await installStationRoutes(page);
    await ready(page, url);
    const audio = page.locator("#radio-audio");
    assert.equal(await audio.getAttribute("preload"), "none");
    assert.equal(await audio.getAttribute("src"), null);
    assert.equal(await audio.evaluate(element => element.autoplay), false);
    await stopped(page);
    await openRadio(page);
    assert.equal(await page.locator("#radio-status").getAttribute("role"), "status");
    const station = page.getByLabel("Radio station", {exact:true});
    assert.deepEqual(await station.locator("option").evaluateAll(options => options.map(option => [option.value, option.textContent.trim()])), [
      ["goodneighbor", "Goodneighbor Blues"], ["plague", "Plague Radio"]
    ]);
    assert.equal(await station.inputValue(), "goodneighbor");
    assert.equal((await page.locator("#radio-station-name").textContent()).trim(), "Goodneighbor Blues");
    const volume = page.getByLabel("Radio volume", {exact:true});
    assert.equal(await volume.inputValue(), "40");
    assert.equal(await volume.getAttribute("min"), "0");
    assert.equal(await volume.getAttribute("max"), "100");
    assert.equal(await volume.getAttribute("step"), "5");
    await station.selectOption("plague");
    await station.selectOption("goodneighbor");
    assert.deepEqual(network.requests, [], "Opening Radio or tuning while off must not contact a station");

    // Real encrypted import and unsaved edit, including an unknown precise token.
    await page.getByRole("button", {name:/^Vault/}).click();
    const fixture = JSON.parse(fs.readFileSync(path.join(root, "presets/NewSave.json"), "utf8"));
    const fixtureText = JSON.stringify(fixture).replace(/^\{/, '{"radioRegression":{"precise":9007199254740993},');
    const encoded = await page.evaluate(text => sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(
      new sjcl.cipher.aes(key), sjcl.codec.utf8String.toBits(text), iv)), fixtureText);
    await page.locator("#sav_file").setInputFiles({name:"Radio.sav", mimeType:"text/plain", buffer:Buffer.from(encoded)});
    await page.getByRole("heading", {name:"Vault 000", exact:true}).waitFor({state:"visible"});
    await page.getByLabel("Caps", {exact:true}).first().fill("4242");
    const expectedSave = await page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save));
    await openRadio(page);
    await audio.evaluate(element => {
      window.__radioPlayingCount = 0;
      element.addEventListener("playing", () => { window.__radioPlayingCount++; });
    });
    await page.getByRole("button", {name:"Play radio", exact:true}).press("Enter");
    await playing(page, "goodneighbor");
    assert.ok(network.requests.some(request => request.station === "goodneighbor"));
    const effectVolume = await page.evaluate(() => PipboyAudio.getState().volume);
    await volume.focus(); await volume.press("Home"); await volume.press("ArrowRight"); await volume.press("ArrowRight");
    assert.equal(await volume.inputValue(), "10");
    assert.equal(await audio.evaluate(element => element.volume), .1);
    assert.equal((await page.locator("#radio-volume-value").textContent()).trim(), "10%");
    assert.equal(await page.evaluate(() => PipboyAudio.getState().volume), effectVolume, "Radio volume changed interface sound volume");
    await page.locator("#pipboy-sound").click();
    await playing(page, "goodneighbor");
    await page.locator("#pipboy-sound").click();
    await playing(page, "goodneighbor");
    assert.equal(await audio.evaluate(element => element.volume), .1, "Muting effects changed radio volume");
    await page.getByRole("button", {name:"Tools", exact:true}).click();
    assert.equal(await audio.evaluate(element => element.paused), false, "Changing sections stopped the radio");
    await openRadio(page);
    await station.selectOption("plague");
    await playing(page, "plague");
    assert.equal((await page.locator("#radio-station-name").textContent()).trim(), "Plague Radio");
    assert.equal(await audio.evaluate(element => element.volume), .1, "Retuning changed radio volume");
    await page.screenshot({path:path.join(artifacts, "1440-radio-playing.png")});
    await page.getByRole("button", {name:"Stop radio", exact:true}).click();
    await stopped(page);
    await page.getByRole("button", {name:"Play radio", exact:true}).click();
    await playing(page, "plague");
    await page.getByRole("button", {name:"Stop radio", exact:true}).click();
    await stopped(page);

    // Stop a tune whose actual media response has not arrived yet.
    const cancelled = holdResponse(); network.modes.plague = cancelled;
    await page.getByRole("button", {name:"Play radio", exact:true}).click();
    await bounded(cancelled.started, "Pending station request");
    await page.getByRole("button", {name:"Stop radio", exact:true}).click();
    await stopped(page);
    const beforeLate = await page.evaluate(() => window.__radioPlayingCount);
    cancelled.release(); await bounded(cancelled.finished, "Cancelled station response");
    await assertNoLateStart(page, beforeLate);
    await stopped(page);

    // An obsolete station request must not replace a newer successful tune.
    const obsolete = holdResponse(); network.modes.plague = obsolete;
    await page.getByRole("button", {name:"Play radio", exact:true}).click();
    await bounded(obsolete.started, "Old station request");
    await station.selectOption("goodneighbor");
    await playing(page, "goodneighbor");
    const beforeOldStation = await page.evaluate(() => window.__radioPlayingCount);
    obsolete.release(); await bounded(obsolete.finished, "Old station response");
    await assertNoLateStart(page, beforeOldStation);
    await playing(page, "goodneighbor");
    assert.equal(await station.inputValue(), "goodneighbor");
    await page.getByRole("button", {name:"Stop radio", exact:true}).click();
    await stopped(page);

    // A real media error is visible and retryable; volume survives the retry.
    network.modes.plague = "error";
    await station.selectOption("plague");
    await page.getByRole("button", {name:"Play radio", exact:true}).click();
    await state(page, "error");
    assert.equal(await page.locator("#radio-toggle").getAttribute("aria-pressed"), "false");
    assert.match(await page.locator("#radio-status").textContent(), /unavailable|unable|error|failed|retry|could not|cannot|try again/i);
    network.modes.plague = "ok";
    await page.getByRole("button", {name:"Play radio", exact:true}).click();
    await playing(page, "plague");
    assert.equal(await audio.evaluate(element => element.volume), .1);
    await page.getByRole("button", {name:"Stop radio", exact:true}).click();
    await stopped(page);

    assert.equal(await page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save)), expectedSave, "Radio interaction changed unsaved vault data");
    await page.getByRole("button", {name:/^Vault/}).click();
    assert.equal(await page.getByLabel("Caps", {exact:true}).first().inputValue(), "4242");
    await page.getByRole("button", {name:"Save vault", exact:true}).click();
    const pendingDownload = page.waitForEvent("download");
    await page.locator("#session-export").click();
    const download = await pendingDownload;
    assert.equal(download.suggestedFilename(), "Radio.sav");
    const exported = await page.evaluate(data => sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(
      new sjcl.cipher.aes(key), sjcl.codec.base64.toBits(data), iv)), fs.readFileSync(await download.path(), "utf8"));
    assert.equal(await page.evaluate(text => saveJSON.stringify(saveJSON.parse(text)), exported), expectedSave);
    assert.ok(exported.includes("9007199254740993"), "Radio workflow lost an unknown precise field");
    const preferences = await page.evaluate(() => JSON.parse(localStorage.getItem("vas-terminal-radio-v1")));
    assert.deepEqual(Object.keys(preferences).sort(), ["station", "volume"], "Radio must not persist playback intent or vault data");
    assert.equal(preferences.station, "plague");
    const beforeReload = network.requests.length;
    await ready(page, url);
    await stopped(page);
    await openRadio(page);
    assert.equal(await station.inputValue(), "plague");
    assert.equal(await volume.inputValue(), "10");
    assert.equal(await audio.evaluate(element => element.volume), .1);
    assert.equal(network.requests.length, beforeReload, "Remembered station/volume caused autoplay or preloading");
    assert.ok(network.requests.every(request => request.method === "GET" && request.body === null), "Radio sent data beyond a station GET request");
    assert.deepEqual(network.blocked, [], "Unexpected external resource requested");
    await page.close();

    for (const width of [390, 320]) {
      const mobile = await browser.newPage({viewport:{width, height:844}});
      mobile.on("pageerror", error => errors.push(error.message));
      const mobileNetwork = await installStationRoutes(mobile);
      await ready(mobile, url);
      await mobile.getByRole("button", {name:"Radio", exact:true}).focus();
      await mobile.keyboard.press("Enter");
      await mobile.locator("#radio-panel").waitFor({state:"visible"});
      await mobile.getByRole("button", {name:"Play radio", exact:true}).waitFor({state:"visible"});
      const range = mobile.getByLabel("Radio volume", {exact:true});
      await range.focus(); await range.press("Home"); await range.press("ArrowRight");
      assert.equal(await range.inputValue(), "5");
      assert.equal(await mobile.locator("#radio-audio").evaluate(element => element.volume), .05);
      await mobile.getByLabel("Radio station", {exact:true}).selectOption("plague");
      await noOverflow(mobile, width + "px Radio");
      assert.deepEqual(mobileNetwork.requests, [], "Mobile station/volume controls must not start radio");
      await mobile.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
      const violations = await mobile.evaluate(async () => (await axe.run(
        {include:[["#radio-panel"], ["#radio-tab"]]},
        {runOnly:{type:"tag", values:["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]}}
      )).violations.map(item => ({id:item.id, nodes:item.nodes.map(node => node.target)})));
      assert.deepEqual(violations, [], width + "px Radio accessibility");
      await mobile.screenshot({path:path.join(artifacts, width + "-radio.png")});
      await mobile.close();
    }
    assert.deepEqual(errors, [], "Radio produced unhandled browser errors");
    console.log("PASS Radio: explicit playback, real media decoding, two stations, retune/cancellation/error recovery, independent volume, silent persistence, encrypted save preservation and responsive accessibility");
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
