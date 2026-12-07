// Theme preferences must remain local UI state, with optional sound and no
// effect on the loaded vault. The full editor regressions run separately.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..");
const artifacts = path.join(root, "test-artifacts");
const mime = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".md":"text/plain", ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".wav":"audio/wav", ".ico":"image/x-icon" };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(data);
  });
});

async function ready(page, url) {
  await page.goto(url);
  await page.locator("#pipboy-sound").waitFor({state:"visible"});
  await page.waitForFunction(() => !!window.PipboyAudio && !!document.documentElement.dataset.pipboyPalette);
}

async function noOverflow(page, label) {
  const sizes = await page.evaluate(() => ({page:document.documentElement.scrollWidth, viewport:window.innerWidth}));
  assert.ok(sizes.page <= sizes.viewport + 1, label + ": horizontal overflow " + JSON.stringify(sizes));
}

async function openDisplaySettings(page) {
  const details = page.locator("details.device-settings");
  if (!await details.evaluate(element => element.open)) await details.locator("summary").filter({hasText:"Display settings"}).click();
}

async function visibleArtwork(page) {
  const results = await page.locator('img[src*="assets/images/"]').evaluateAll(async images => {
    const visible = images.filter(image => {
      const bounds = image.getBoundingClientRect();
      return bounds.width > 0 && bounds.height > 0 && bounds.top < innerHeight && bounds.bottom > 0;
    });
    return Promise.all(visible.map(async image => {
      try { await image.decode(); } catch (_) {}
      return {src:image.getAttribute("src"), loaded:image.complete && image.naturalWidth > 0, local:new URL(image.currentSrc || image.src).origin === location.origin};
    }));
  });
  for (const result of results) {
    assert.ok(result.loaded, "Visible terminal artwork failed to load: " + result.src);
    assert.ok(result.local, "Terminal artwork must stay local: " + result.src);
  }
}

async function effectSuppressed(page, label) {
  const result = await page.locator("[data-pipboy-effect]").evaluateAll(layers => layers.map(layer => {
    const style = getComputedStyle(layer);
    return {animation:style.animationName, hidden:style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0};
  }));
  assert.ok(result.length > 0, "CRT effect layer missing");
  for (const effect of result) {
    assert.equal(effect.animation, "none", label + ": CRT animation should be suppressed");
    assert.ok(effect.hidden, label + ": CRT overlay should be suppressed");
  }
}

async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({headless:true});
  fs.mkdirSync(artifacts, {recursive:true});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440, height:1000}});
    page.on("pageerror", error => errors.push(error.message));
    const audioRequests = [];
    page.on("request", request => { if (request.url().includes("/assets/audio/")) audioRequests.push(request.url()); });
    await ready(page, url);
    assert.equal((await page.evaluate(() => PipboyAudio.getState())).enabled, false, "A first visit must be silent");
    assert.equal(await page.locator("#pipboy-sound").getAttribute("aria-pressed"), "false");
    const casing = () => page.locator(".terminal-shell").evaluate(element => {
      const style = getComputedStyle(element);
      return {paint:style.backgroundColor, clearCoat:style.backgroundImage};
    });
    const caseFinish = await casing();
    assert.equal(caseFinish.paint, "rgb(118, 92, 65)", "The physical casing retains the chosen bronze-tan paint");
    assert.match(caseFinish.clearCoat, /^radial-gradient\((?:ellipse )?310px 108px at 78px 1px,/, "The clear-coat reflection is localized to the upper shoulder");
    assert.equal(await page.locator(".device-wordmark").evaluate(element => getComputedStyle(element).color),
      "rgb(255, 243, 219)", "The physical casing lettering is light ivory");
    assert.equal(await page.locator(".brand h1").evaluate(element => getComputedStyle(element).color),
      "rgb(164, 250, 124)", "The default CRT title stays green");
    await visibleArtwork(page);
    await page.screenshot({path:path.join(artifacts, "1440-pipboy-green.png")});

    // Use the real encrypted import path and retain an unsaved edit while every
    // terminal preference changes. Theme code must not mutate the vault model.
    const fixture = JSON.parse(fs.readFileSync(path.join(root, "presets/NewSave.json"), "utf8"));
    const encrypted = await page.evaluate(save => sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(
      new sjcl.cipher.aes(key), sjcl.codec.utf8String.toBits(JSON.stringify(save)), iv)), fixture);
    await page.locator("#sav_file").setInputFiles({name:"Theme.sav", mimeType:"text/plain", buffer:Buffer.from(encrypted)});
    await page.getByRole("heading", {name:"Vault 000", exact:true}).waitFor({state:"visible"});
    await page.getByLabel("Caps", {exact:true}).first().fill("4242");
    const original = await page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save));
    await openDisplaySettings(page);
    for (const palette of ["amber", "white", "green", "amber"]) {
      await page.getByLabel("Display color", {exact:true}).selectOption(palette);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.pipboyPalette), palette);
      assert.deepEqual(await casing(), caseFinish, "Changing the CRT palette preserves the casing");
      await noOverflow(page, "Desktop " + palette);
    }
    if (await page.evaluate(() => document.documentElement.dataset.pipboyEffects) !== "off") await page.locator("#pipboy-effects").click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.pipboyEffects), "off");
    await effectSuppressed(page, "Effects off");
    assert.deepEqual(audioRequests, [], "Muted import, navigation and settings must not fetch sound files");

    const powerResponse = page.waitForResponse(response => response.url().endsWith("/assets/audio/power.wav"));
    await page.locator("#pipboy-sound").click();
    assert.equal(await page.locator("#pipboy-sound").getAttribute("aria-pressed"), "true");
    assert.equal((await page.evaluate(() => PipboyAudio.getState())).enabled, true);
    assert.ok((await powerResponse).ok(), "Enabling sound must load the local power effect");
    await page.waitForFunction(() => PipboyAudio.getState().availability === "ready");
    // Respect the controller's intentional rapid-click debounce, then require
    // real Web Audio decoding and source start rather than only a changed label.
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => PipboyAudio.play("select")), true, "An enabled local sound must decode and start successfully");
    // Keyboard operation exercises the range's real input/change events.
    await openDisplaySettings(page);
    const volume = page.getByLabel("Sound volume", {exact:true});
    await volume.focus();
    await volume.press("Home");
    await volume.press("ArrowRight");
    await volume.press("ArrowRight");
    const chosenVolume = Number(await volume.inputValue());
    assert.ok(chosenVolume > 0 && chosenVolume <= 100, "Volume range must support keyboard adjustment");
    assert.equal((await page.evaluate(() => PipboyAudio.getState())).volume, chosenVolume / 100);
    await volume.press("Escape");
    assert.equal(await page.locator("details.device-settings").evaluate(element => element.open), false, "Escape must close display settings");
    assert.ok(await page.evaluate(() => document.activeElement.matches("details.device-settings > summary")), "Escape must return focus to the settings summary");
    assert.equal(await page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save)), original, "Display/audio preferences mutated the loaded vault");
    assert.equal(await page.locator("#presetSaveName").inputValue(), "Theme.sav");
    assert.equal(await page.getByLabel("Caps", {exact:true}).first().inputValue(), "4242");
    await page.screenshot({path:path.join(artifacts, "1440-pipboy-amber.png")});

    // Persistence is checked through a page reload, without depending on the
    // implementation's storage keys. Remembering sound must not autoplay.
    audioRequests.length = 0;
    await ready(page, url);
    assert.equal(await page.getByLabel("Display color", {exact:true}).inputValue(), "amber");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.pipboyEffects), "off");
    assert.equal(await page.locator("#pipboy-sound").getAttribute("aria-pressed"), "true");
    assert.equal(Number(await volume.inputValue()), chosenVolume);
    assert.equal((await page.evaluate(() => PipboyAudio.getState())).volume, chosenVolume / 100);
    assert.deepEqual(audioRequests, [], "A remembered sound preference must not autoplay or preload effects");
    await page.locator("#pipboy-sound").click();
    assert.equal((await page.evaluate(() => PipboyAudio.getState())).enabled, false);
    await ready(page, url);
    assert.equal(await page.locator("#pipboy-sound").getAttribute("aria-pressed"), "false");
    await page.close();

    const mobile = await browser.newPage({viewport:{width:320, height:844}});
    mobile.on("pageerror", error => errors.push(error.message));
    await ready(mobile, url);
    await noOverflow(mobile, "320px terminal");
    await openDisplaySettings(mobile);
    await mobile.getByLabel("Display color", {exact:true}).selectOption("white");
    await mobile.locator("#pipboy-effects").click();
    await noOverflow(mobile, "320px display settings");
    await visibleArtwork(mobile);
    await mobile.screenshot({path:path.join(artifacts, "320-pipboy-white.png")});
    await mobile.close();

    const reduced = await browser.newPage({viewport:{width:1440, height:1000}, reducedMotion:"reduce"});
    reduced.on("pageerror", error => errors.push(error.message));
    await ready(reduced, url);
    assert.ok(await reduced.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
    // Even a stored or explicit visual preference cannot bypass the OS setting.
    if (await reduced.evaluate(() => document.documentElement.dataset.pipboyEffects) !== "on") await reduced.locator("#pipboy-effects").click();
    await reduced.getByRole("button", {name:"About", exact:true}).click();
    await effectSuppressed(reduced, "Reduced motion");
    await reduced.close();
    assert.deepEqual(errors, [], "Terminal settings produced browser errors");
    console.log("PASS Pip-Boy: silent default, optional sound, persisted settings, unchanged save, responsive controls and reduced motion");
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
