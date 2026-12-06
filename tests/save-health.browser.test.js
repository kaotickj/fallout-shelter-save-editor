"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const {withBrowser} = require("./batch.browser.test.js");
const {encrypt, decrypt} = require("./admission.browser.test.js");
const codec = new Function(fs.readFileSync(require.resolve("../js/save-json.js"),"utf8") + "\nreturn saveJSON;")();
const starter = fs.readFileSync(require.resolve("../presets/PlannerStarter.json"),"utf8");
const original = codec.stringify(codec.parse(starter));
const originalBytes = encrypt(original);

function button(page, name) { return page.getByRole("button",{name,exact:true}); }

async function openVault(page, filename, bytes) {
  await page.locator("#sav_file").setInputFiles({name:filename,mimeType:"application/octet-stream",buffer:bytes});
  await page.waitForFunction(expected => {
    const {fileName, session} = angular.element(document.body).scope();
    return fileName === expected && !session.loading;
  }, filename);
}

async function download(page, filename) {
  const pending = page.waitForEvent("download");
  await button(page,"Save vault").click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), filename);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path());
}
const readback = async (page, filename) => decrypt(await download(page, filename));

withBrowser(async page => {
  const filename = "HealthFixture.sav";
  const summary = page.locator("#save-health-summary");
  const healthy = "No issues found in the checked references.";
  await openVault(page,filename,originalBytes);
  await button(page,"Management").click();
  await summary.filter({hasText:healthy}).waitFor();
  assert.equal(await readback(page,filename), original, "inspection leaves encrypted export exact");

  const edited = codec.parse(original);
  edited.vault.rooms[0].dwellers.push(953);
  const next = codec.stringify(edited);
  await button(page,"Tools").click();
  await button(page,"Edit vault JSON").click();
  await page.locator("#vault-json-draft").fill(next);
  await button(page,"Preview JSON changes").click();
  await button(page,"Apply JSON changes").click();
  await button(page,"Management").click();
  await summary.filter({hasText:"1 issue found."}).waitFor();
  await page.locator("#save-health li").filter({hasText:"Missing dweller 953."}).waitFor();
  assert.equal(await page.locator("#save-health code").textContent(), "/vault/rooms/0/dwellers/0");
  assert.equal(await readback(page,filename), next, "a diagnostic does not block export");

  // Undo and redo refresh the report in place while Management is open.
  await page.locator("#session-undo").click();
  await summary.filter({hasText:healthy}).waitFor();
  await page.locator("#session-redo").click();
  await summary.filter({hasText:"1 issue found."}).waitFor();

  // Legacy controls can write in place without replacing the root save.
  await page.evaluate(() => {
    const scope = angular.element(document.body).scope();
    scope.$apply(() => { scope.save.vault.rooms[0].dwellers[0] = 954; });
  });
  await page.locator("#save-health li").filter({hasText:"Missing dweller 954."}).waitFor();
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  await openVault(page,"HealthReimport.sav",originalBytes);
  await button(page,"Management").click();
  await summary.filter({hasText:healthy}).waitFor();
  assert.equal(await readback(page,"HealthReimport.sav"), original);

  const damaged = codec.parse(original);
  damaged.vault.rooms[0].dwellers = [1, 1, 953];
  damaged.dwellers.dwellers[0].savedRoom = 866;
  const repairFile = "RepairFixture.sav";
  const damagedBytes = encrypt(codec.stringify(damaged));
  await openVault(page,repairFile,damagedBytes);
  await button(page,"Management").click();
  const preview = page.locator("#save-health-preview");
  await button(page,"Remove missing IDs from room rosters (1)").click();
  assert.match(await preview.getByRole("listitem").textContent(), /\/vault\/rooms\/0\/dwellers\/2\s*· 953/);
  assert.ok((await download(page,repairFile)).equals(damagedBytes), "preview leaves encrypted bytes unchanged");
  await button(page,"Cancel repair").click();
  await preview.waitFor({state:"hidden"});
  await button(page,"Remove missing IDs from room rosters (1)").click();
  await page.evaluate(() => {
    const scope = angular.element(document.body).scope();
    scope.$apply(() => { scope.save.vault.rooms[0].dwellers[2] = 954; });
  });
  await preview.waitFor({state:"hidden"});
  assert.match(await page.locator("#save-health-status").innerText(), /vault changed/i);

  for (const name of ["Remove missing IDs from room rosters (1)", "Remove repeats within a room roster (1)", "Clear missing remembered rooms (1)"]) {
    await button(page,name).click();
    await button(page,"Apply repair").click();
    assert.match(await page.locator("#save-health-status").innerText(), /Repaired 1 link/);
  }
  await summary.filter({hasText:healthy}).waitFor();
  const expected = codec.parse(original);
  expected.vault.rooms[0].dwellers = [1];
  const repairedBytes = await download(page,repairFile);
  assert.equal(decrypt(repairedBytes), codec.stringify(expected));
  await page.locator("#session-undo").click();
  await summary.filter({hasText:"1 issue found."}).waitFor();
  assert.match(await page.locator("#save-health li").innerText(), /Missing room 866/);
  await page.locator("#session-redo").click();
  assert.ok((await download(page,repairFile)).equals(repairedBytes), "Redo preserves exact encrypted repair");
  await openVault(page,"RepairedReimport.sav",repairedBytes);
  await button(page,"Management").click();
  await summary.filter({hasText:healthy}).waitFor();
  assert.ok((await download(page,"RepairedReimport.sav")).equals(repairedBytes));
}).then(() => {
  console.log("PASS: live save health, repair previews, stale edit rejection, Undo/Redo and exact export/reimport");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
