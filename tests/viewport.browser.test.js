// Viewport acceptance checks use the real browser layout, input and download
// paths. The fixture is bundled synthetic data, never a user's private save.
"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {chromium, webkit} = require("playwright");
const root = path.resolve(__dirname, "..");
const artifacts = path.join(root, "test-artifacts");
const mime = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".md":"text/plain", ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".wav":"audio/wav", ".ico":"image/x-icon", ".woff":"font/woff", ".woff2":"font/woff2", ".ttf":"font/ttf"};
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep) || !["GET", "HEAD"].includes(req.method)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, bytes) => error ? res.writeHead(404).end() : res.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(bytes));
});

// Independently decrypt the actual exported file, rather than trusting a UI
// label or invoking the application's save function from test code.
const shelter = fs.readFileSync(path.join(root, "js/shelter.js"), "utf8");
const keyWords = JSON.parse(shelter.match(/var key = (\[[^;]+\]);/)[1]);
const keyBytes = Buffer.alloc(32);
keyWords.forEach((word, index) => keyBytes.writeUInt32BE(word, index * 4));
const ivBytes = Buffer.from(shelter.match(/var iv = sjcl\.codec\.hex\.toBits\("([A-Fa-f0-9]+)"\)/)[1], "hex");
function encrypt(text) {
  const cipher = crypto.createCipheriv("aes-256-cbc", keyBytes, ivBytes);
  return Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("base64");
}
function decrypt(bytes) {
  const decipher = crypto.createDecipheriv("aes-256-cbc", keyBytes, ivBytes);
  return Buffer.concat([decipher.update(Buffer.from(bytes.toString("utf8").trim(), "base64")), decipher.final()]).toString("utf8");
}
const fixture = JSON.parse(fs.readFileSync(path.join(root, "presets/NewSave.json"), "utf8"));
fixture.vault.storage.resources.Nuka = 111;
const encryptedFixture = Buffer.from(encrypt(JSON.stringify(fixture)));
const matrix = [
  {width:1440, height:900, constrained:true},
  {width:1024, height:768, constrained:true},
  {width:768, height:1024, constrained:true, touch:true},
  {width:768, height:640, constrained:true, touch:true},
  {width:390, height:844, constrained:false, touch:true},
  {width:320, height:568, constrained:false, touch:true},
  {width:844, height:390, constrained:false, touch:true},
  {width:667, height:375, constrained:false, touch:true},
  {width:1024, height:500, constrained:false}
];

async function geometry(page) {
  return page.evaluate(() => {
    const bounds = element => {
      const rect = element.getBoundingClientRect();
      return {top:rect.top, bottom:rect.bottom, left:rect.left, right:rect.right, width:rect.width, height:rect.height};
    };
    const scroll = document.querySelector(".terminal-scroll");
    return {
      width:innerWidth, height:innerHeight, pageWidth:document.documentElement.scrollWidth,
      pageHeight:document.documentElement.scrollHeight, pageY:scrollY,
      shell:bounds(document.querySelector(".terminal-shell")),
      screen:bounds(document.querySelector(".terminal-screen")),
      scroll:bounds(scroll), scrollTop:scroll.scrollTop,
      clientWidth:scroll.clientWidth, scrollWidth:scroll.scrollWidth,
      clientHeight:scroll.clientHeight, scrollHeight:scroll.scrollHeight
    };
  });
}

async function assertLayout(page, constrained, label) {
  const size = await geometry(page);
  assert.ok(size.pageWidth <= size.width + 1, label + ": horizontal page overflow " + JSON.stringify(size));
  if (constrained) {
    // Only the constrained region is a clipping viewport. In normal flow,
    // Bootstrap's row gutters extend into the outer screen's existing padding.
    assert.ok(size.scrollWidth <= size.clientWidth + 1, label + ": horizontal screen overflow " + JSON.stringify(size));
    assert.ok(size.shell.top >= -1 && size.shell.bottom <= size.height + 1, label + ": frame must fit the viewport " + JSON.stringify(size));
    assert.ok(size.pageHeight <= size.height + 1, label + ": document must not add a second vertical scrollbar " + JSON.stringify(size));
    assert.ok(size.clientHeight >= 160, label + ": screen must retain usable editing space " + JSON.stringify(size));
    assert.ok(size.scroll.top >= size.screen.top && size.scroll.bottom <= size.screen.bottom + 1, label + ": content must stay within the frame");
  } else {
    assert.ok(size.pageHeight > size.height, label + ": small screens must retain ordinary page scrolling");
    assert.ok(size.scrollHeight <= size.clientHeight + 1, label + ": fallback must not trap content in an inner vertical scroller " + JSON.stringify(size));
  }
  return size;
}

async function assertInView(page, locator, constrained, label, partial = false) {
  // Native WebKit focus/caret scrolling can settle after focus() returns.
  // Observe it briefly; never scroll or refocus the target from this assertion.
  const deadline = Date.now() + 1000;
  let rect, size, top, bottom;
  while (true) {
    rect = await locator.boundingBox();
    size = await geometry(page);
    top = constrained ? Math.max(0, size.scroll.top) : 0;
    bottom = constrained ? Math.min(size.height, size.scroll.bottom) : size.height;
    const rendered = rect && rect.width > 0 && rect.height > 0;
    const horizontal = rendered && rect.x >= -1 && rect.x + rect.width <= size.width + 1;
    const vertical = rendered && (partial ? rect.y < bottom && rect.y + rect.height > top : rect.y >= top - 1 && rect.y + rect.height <= bottom + 1);
    if ((horizontal && vertical) || Date.now() >= deadline) break;
    await page.waitForTimeout(50);
  }
  assert.ok(rect && rect.width > 0 && rect.height > 0, label + ": target has no rendered bounds");
  assert.ok(rect.x >= -1 && rect.x + rect.width <= size.width + 1, label + ": target is horizontally clipped " + JSON.stringify(rect));
  assert.ok(partial ? rect.y < bottom && rect.y + rect.height > top : rect.y >= top - 1 && rect.y + rect.height <= bottom + 1,
    label + ": target is outside the visible editing area " + JSON.stringify({rect, top, bottom}));
}

async function resetScroll(page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelector(".terminal-scroll").scrollTop = 0;
  });
}

async function scrollOwnership(page, constrained, label, keyboardOnly = false) {
  const scroller = page.getByRole("region", {name:"Pip-Boy screen", exact:true});
  // Playwright explicitly does not support mouse.wheel in mobile WebKit.
  // Focus the real scroll region first, then reset offsets so native focus
  // movement cannot satisfy the following keyboard-scroll assertion.
  if (keyboardOnly) await scroller.focus();
  await resetScroll(page);
  const before = await geometry(page);
  if (keyboardOnly) {
    await page.keyboard.press("PageDown");
  } else {
    const x = Math.min(before.width - 20, Math.max(20, before.scroll.left + before.scroll.width / 2));
    const y = Math.min(before.height - 30, Math.max(20, before.scroll.top + 70));
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 280);
  }
  await page.waitForFunction(inner => inner ? document.querySelector(".terminal-scroll").scrollTop > 0 : scrollY > 0, constrained);
  // Compositor wheel scrolling can continue after the first nonzero offset.
  // Do not accidentally count its remaining motion as the following keypress.
  await page.evaluate(() => new Promise(resolve => {
    const scroll = document.querySelector(".terminal-scroll");
    let previous = scroll.scrollTop + scrollY, still = 0;
    function frame() {
      const next = scroll.scrollTop + scrollY;
      still = Math.abs(next - previous) < .5 ? still + 1 : 0;
      previous = next;
      if (still >= 6) resolve(); else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }));
  const after = await geometry(page);
  if (constrained) {
    assert.equal(after.pageY, 0, label + ": " + (keyboardOnly ? "keyboard" : "wheel") + " scrolling must leave the document fixed");
    assert.equal(after.shell.top, before.shell.top, label + ": the bezel must remain stationary");
    const oldTop = after.scrollTop;
    await scroller.press("PageDown");
    await page.waitForFunction(previous => document.querySelector(".terminal-scroll").scrollTop > previous, oldTop);
    assert.equal((await geometry(page)).pageY, 0, label + ": keyboard scrolling must leave the document fixed");
  } else {
    assert.equal(after.scrollTop, 0, label + ": fallback scroll belongs to the page");
  }
}

async function footerReachable(page, constrained, label) {
  const lastLink = page.locator(".site-footer").getByRole("link", {name:"Accessibility", exact:true});
  // Native focus must reveal a deep target in the correct scrolling ancestor.
  await lastLink.focus();
  await assertInView(page, lastLink, constrained, label + " footer focus");
  if (constrained) assert.equal((await geometry(page)).pageY, 0, label + ": focusing the footer must leave the frame fixed");
}

async function settingsReachable(page, label) {
  await page.locator("details.device-settings > summary").click();
  const color = page.getByLabel("Display color", {exact:true});
  await color.selectOption("amber");
  await assertInView(page, color, false, label + " display color");
  const volume = page.getByLabel("Sound volume", {exact:true});
  await volume.focus();
  await volume.press("End");
  assert.equal(Number(await volume.inputValue()), 100, label + ": volume must remain keyboard operable");
  await assertInView(page, volume, false, label + " final settings control");
  await volume.press("Escape");
  assert.equal(await page.locator("details.device-settings").evaluate(element => element.open), false);
  assert.equal(await page.evaluate(() => document.activeElement.matches("details.device-settings > summary")), true);
}

async function ready(page, url) {
  await page.goto(url);
  await page.getByRole("heading", {name:"Welcome, Overseer.", exact:true}).waitFor({state:"visible"});
  await page.waitForFunction(() => !document.getElementById("pipboy-effects").disabled);
  await page.evaluate(() => document.fonts.ready);
}

async function importAndEdit(page, label) {
  await page.locator("#sav_file").setInputFiles({name:"Viewport.sav", mimeType:"application/octet-stream", buffer:encryptedFixture});
  await page.getByRole("heading", {name:"Vault 000", exact:true}).waitFor({state:"visible"});
  const caps = page.getByLabel("Caps", {exact:true}).first();
  await caps.fill("424242");
  await caps.press("Tab");
  await page.waitForFunction(() => angular.element(document.body).scope().save.vault.storage.resources.Nuka === 424242);
  await caps.focus();
  assert.equal(await caps.inputValue(), "424242", label + ": entered value survives focus movement");
  return caps;
}

async function saveOnce(page, dialogs, label) {
  const before = await page.evaluate(() => {
    const scope = angular.element(document.body).scope();
    return {section:scope.section, vault:saveJSON.stringify(scope.save), review:scope.session.review};
  });
  const count = dialogs.length;
  const pending = page.waitForEvent("download");
  await page.getByRole("button", {name:"Save vault", exact:true}).click();
  const download = await pending;
  assert.equal(await download.failure(), null, label + ": download must succeed");
  assert.equal(download.suggestedFilename(), "Viewport.sav");
  const exported = JSON.parse(decrypt(fs.readFileSync(await download.path())));
  assert.equal(exported.vault.storage.resources.Nuka, 424242, label + ": one click must export the edited value");
  assert.equal(dialogs.length, count, label + ": Save vault must not ask a question");
  assert.deepEqual(await page.evaluate(() => {
    const scope = angular.element(document.body).scope();
    return {section:scope.section, vault:saveJSON.stringify(scope.save), review:scope.session.review};
  }), before, label + ": Save vault must not change the active view or require a review");
}

async function resizingAndText(page, caps, label) {
  await caps.focus();
  const focusedId = await caps.getAttribute("id");
  await page.setViewportSize({width:390, height:420});
  assert.equal(await page.evaluate(() => document.activeElement.id), focusedId, label + ": resizing must retain the active field");
  assert.equal(await caps.inputValue(), "424242");
  // A reduced viewport is a geometry check, not a physical on-screen keyboard.
  // Resizing must keep the active field visible without another user action.
  await assertInView(page, caps, false, label + " reduced-height field");
  await assertLayout(page, false, label + " reduced-height reflow");
  await page.setViewportSize({width:1440, height:900});
  await assertInView(page, caps, true, label + " restored desktop field");
  await assertLayout(page, true, label + " restored desktop");
  const enlargement = await page.addStyleTag({content:"html { font-size: 200% !important; }"});
  await caps.focus();
  await assertLayout(page, true, label + " enlarged text");
  await caps.scrollIntoViewIfNeeded();
  await assertInView(page, caps, true, label + " enlarged-text field");
  await enlargement.evaluate(element => element.remove());
  await page.emulateMedia({media:"print"});
  const printed = await geometry(page);
  assert.ok(printed.scrollHeight <= printed.clientHeight + 1, label + ": printing must expose all screen content");
  await page.emulateMedia({media:"screen"});
}

async function runViewport(browser, engine, spec, url) {
  const {width, height, constrained} = spec;
  const label = engine + " " + width + "x" + height;
  const keyboardOnlyScroll = engine === "webkit" && !!spec.touch;
  const context = await browser.newContext({viewport:{width, height}, hasTouch:!!spec.touch, isMobile:!!spec.touch, acceptDownloads:true, reducedMotion:"reduce"});
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [], dialogs = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", async dialog => { dialogs.push(dialog.message()); await dialog.dismiss(); });
  try {
    await ready(page, url);
    await assertLayout(page, constrained, label + " welcome");
    await page.screenshot({path:path.join(artifacts, "viewport-" + engine + "-" + width + "x" + height + "-welcome.png")});
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.matches(".skip-link")), true, label + ": skip link must stay first in the keyboard sequence");
    await page.keyboard.press("Enter");
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(() => document.activeElement.id), "editor-main");
    await assertInView(page, page.locator("#editor-main"), constrained, label + " skip target", true);
    await assertInView(page, page.getByRole("heading", {name:"Welcome, Overseer.", exact:true}), constrained, label + " skipped-to content");
    await scrollOwnership(page, constrained, label + " welcome", keyboardOnlyScroll);
    await footerReachable(page, constrained, label + " welcome");
    await settingsReachable(page, label);
    await page.getByRole("button", {name:"About", exact:true}).click();
    await page.waitForFunction(() => document.activeElement.matches(".about-panel .panel-heading h2"));
    await assertInView(page, page.locator(".about-panel .panel-heading h2"), constrained, label + " tab heading");
    await page.locator("#vault-tab").click();
    const caps = await importAndEdit(page, label);
    await assertInView(page, caps, constrained, label + " editable field");
    await assertLayout(page, constrained, label + " loaded vault");
    await page.screenshot({path:path.join(artifacts, "viewport-" + engine + "-" + width + "x" + height + "-loaded.png")});
    await scrollOwnership(page, constrained, label + " loaded vault", keyboardOnlyScroll);
    await footerReachable(page, constrained, label + " loaded vault");
    await saveOnce(page, dialogs, label);
    if (width === 1440) await resizingAndText(page, caps, label);
    assert.deepEqual(errors, [], label + ": browser errors");
    assert.deepEqual(dialogs, [], label + ": unexpected dialog");
    console.log("PASS viewport " + label + ": " + (constrained ? "fixed frame / inner scrolling" : "natural page scrolling") + ", focus, settings, direct edited save");
  } catch (error) {
    await page.screenshot({path:path.join(artifacts, "viewport-" + engine + "-" + width + "x" + height + "-failure.png")}).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

async function main() {
  fs.mkdirSync(artifacts, {recursive:true});
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const failures = [];
  try {
    for (const [engine, type] of [["chromium", chromium], ["webkit", webkit]]) {
      const browser = await type.launch({headless:true});
      try {
        for (const spec of matrix) {
          try { await runViewport(browser, engine, spec, url); }
          catch (error) {
            failures.push(engine + " " + spec.width + "x" + spec.height + ": " + error.message);
            console.error(error);
          }
        }
      } finally {
        await browser.close();
      }
    }
  } finally {
    server.close();
  }
  assert.deepEqual(failures, [], "Viewport acceptance failures");
}
main().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
