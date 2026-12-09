"use strict";
// Deterministic controller scheduling tests with synthetic encrypted companions.
// The real codec and operation guards run; only Angular's queue, file delivery
// and the download destination are controlled by this harness.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function harness() {
  const queue = [], readers = [], downloads = [];
  const scope = {
    fileName:"Vault4.sav", save:null,
    $applyAsync(callback) { queue.push(callback); },
    $watch() {} // No watched input changes during these controller-method tests.
  };
  const context = vm.createContext({
    app:{directive() {}, controller(name, callback) { assert.equal(name, "seasonController"); callback(scope); }},
    missionCatalog:[], key:[0, 0, 0, 0, 0, 0, 0, 0], iv:[0, 0, 0, 0],
    FileReader:class {
      constructor() { readers.push(this); }
      readAsText(file) { this.file = file; }
    },
    Blob:class { constructor(parts) { this.text = parts.join(""); } },
    saveAs(blob, name) { downloads.push({text:blob.text, name:name}); },
    window:{CustomEvent:function () {}, dispatchEvent() {}}
  });
  ["js/aes.js", "js/save-json.js", "js/season-catalog.js", "js/ultracite-season-catalog.js", "js/season-ops.js"].forEach(file => {
    vm.runInContext(read(file), context, {filename:file});
  });
  vm.runInContext('sjcl.beware["CBC mode is dangerous because it doesn\'t protect message integrity."]();', context);
  scope.save = context.saveJSON.parse('{"appVersion":"2.7.0","seasonId":"Enclave_26_10","timeMgr":{"timeSaveDate":638000000000000011},"vault":{}}');
  vm.runInContext(read("js/season-controller.js"), context, {filename:"js/season-controller.js"});

  function profile(tag) {
    const data = {
      schemaVersion:2, currentSeason:"Enclave_26_10", saveTime:1, currentLevel:2, currentTokens:0,
      allSeasonChallenges:context.seasonCatalog.challenges.map(definition => {
        const requirement = {requirementID:definition.requirementId, satisfied:false};
        if (definition.counter) requirement[definition.counter] = definition.resource ? {[definition.resource]:0} : 0;
        if (definition.className === "RequirementCollectCaps") requirement.isAchievement = false;
        if (definition.className === "RequirementRaiseSpecialLevel") requirement.specificSpecialStat = definition.id === "Enclave_RaiseDwellerIntelligence" ? "Intelligence" : "None";
        return {objectiveID:definition.id, requirements:[requirement], completed:false, incrementLevel:0};
      }),
      completed:[], claimed:[], seasonsData:{Enclave_26_10:{freeRewardsList:[], premiumRewardsList:[]}},
      syntheticTag:tag
    };
    return JSON.stringify(data).replace('"saveTime":1', '"saveTime":638000000000123456');
  }
  function start(kind, tag) {
    const raw = kind === "profile" ? profile(tag) : JSON.stringify({season:{id:"Enclave_26_10", type:0}, syntheticTag:tag});
    const encrypted = context.seasonFiles.encode(context.saveJSON.parse(raw));
    scope.readSeasonFile(kind, {name:tag + ".dat", size:encrypted.length});
    const reader = readers.at(-1);
    reader.syntheticText = encrypted;
    return reader;
  }
  function finish(reader) { reader.result = reader.syntheticText; reader.onload(); }
  function flush() { while (queue.length) queue.shift()(); }
  function prepare() {
    scope.season.acknowledged = true;
    scope.prepareSeasonProgress(49);
    assert.ok(scope.season.preview, scope.season.status);
  }
  function exportTag() {
    const prior = downloads.length;
    prepare(); scope.downloadSeason();
    assert.equal(downloads.length, prior + 1, scope.season.status);
    const download = downloads.at(-1);
    assert.equal(download.name, "spd-edited.dat");
    const output = context.seasonFiles.decode(download.text);
    assert.equal(output.allSeasonChallenges.find(row => row.objectiveID === "Enclave_SellJunk").requirements[0].currentItems, 49);
    return output.syntheticTag;
  }
  ["profile", "flags"].forEach(kind => { finish(start(kind, "initial-" + kind)); flush(); });
  assert.equal(scope.seasonReport.edit.ok, true);
  return {scope, downloads, start, finish, flush, prepare, exportTag};
}

for (const kind of ["profile", "flags"]) {
  const h = harness();
  assert.equal(h.exportTag(), "initial-profile", "control: the real export path must work before testing its invalidation");
  const replacement = h.start(kind, "replacement-" + kind);
  // No queued Angular callbacks have run. Invalidation must already be effective.
  assert.equal(h.scope.season.preview, null, kind + ": preview cleared synchronously");
  assert.equal(h.scope.season.acknowledged, false, kind + ": acknowledgement cleared synchronously");
  assert.equal(h.scope.season.loading[kind], true);
  assert.equal(h.scope.season.files[kind], "");
  h.scope.downloadSeason();
  assert.equal(h.downloads.length, 1, kind + ": no stale export before queued refresh");
  // Even a direct method call that bypasses the disabled checkbox must not find
  // the old private companion object behind the cleared preview.
  h.scope.season.acknowledged = true;
  h.scope.prepareSeasonProgress(50);
  assert.equal(h.scope.season.preview, null, kind + ": old private input is unavailable during read");
  assert.match(h.scope.season.status, /\[BLOCKED\]/);
  h.scope.season.acknowledged = false;
  h.flush(); h.scope.downloadSeason();
  assert.equal(h.downloads.length, 1, kind + ": no export while the reader is pending");
  h.finish(replacement); h.flush();
  assert.equal(h.scope.season.files[kind], "replacement-" + kind + ".dat");
  assert.equal(h.scope.season.loading[kind], false);
  assert.equal(h.scope.season.acknowledged, false, "finishing a read does not restore prior consent");
  assert.equal(h.exportTag(), kind === "profile" ? "replacement-profile" : "initial-profile");
}

{
  const h = harness();
  // A completion already queued when a newer selection starts is obsolete.
  const queued = h.start("profile", "obsolete-queued");
  h.finish(queued);
  const current = h.start("profile", "current");
  h.finish(current); h.flush();
  assert.equal(h.scope.season.files.profile, "current.dat");
  assert.equal(h.exportTag(), "current");
  // A slower FileReader can also deliver its first completion after the newer
  // selection has finished and been accepted.
  const slow = h.start("profile", "obsolete-slow");
  const newest = h.start("profile", "newest");
  h.finish(newest); h.flush(); h.finish(slow); h.flush();
  assert.equal(h.scope.season.files.profile, "newest.dat");
  assert.equal(h.exportTag(), "newest", "late completion cannot restore superseded data");
}

for (const kind of ["profile", "flags"]) {
  const h = harness(); h.prepare();
  const reader = h.start(kind, "cleared-" + kind);
  h.scope.clearSeasonFile(kind);
  h.flush(); // Includes the now-obsolete queued start callback.
  assert.equal(h.scope.season.loading[kind], false, "queued start cannot undo clear");
  assert.equal(h.scope.season.files[kind], "");
  assert.equal(h.scope.season.preview, null);
  assert.equal(h.scope.seasonReport.edit.ok, false);
  h.finish(reader); h.flush();
  assert.equal(h.scope.season.files[kind], "", "late completion cannot restore a cleared companion");
  assert.equal(h.scope.season.loading[kind], false);
  assert.equal(h.scope.seasonReport.edit.ok, false);
  assert.equal(h.scope.seasonReport.summary[kind === "profile" ? "profileLoaded" : "nvfLoaded"], false);
  assert.equal(h.scope.seasonReport.summary[kind === "profile" ? "nvfLoaded" : "profileLoaded"], true, "other companion remains loaded");
  h.scope.downloadSeason(); assert.equal(h.downloads.length, 0);
}

{
  const h = harness();
  h.prepare();
  h.scope.season.operationId = "Enclave_ScrapItems";
  h.scope.downloadSeason();
  assert.equal(h.downloads.length, 0, "same-target controls cannot download another card's preview");
  h.scope.changeSeasonOperation();
  assert.equal(h.scope.season.preview, null);
  assert.equal(h.scope.season.acknowledged, false);
  assert.equal(h.scope.seasonReport.edit.title, "Scrap weapons or outfits");
  h.scope.prepareSeasonProgress(50);
  assert.equal(h.scope.season.preview, null, "the selected challenge needs its own acknowledgement");
  h.scope.season.acknowledged = true;
  h.scope.prepareSeasonProgress(50);
  assert.equal(h.scope.season.preview.objectiveId, "Enclave_ScrapItems");
  h.scope.downloadSeason();
  assert.equal(h.downloads.length, 1);
}

console.log("PASS: synchronous companion invalidation, blocked pending-read export, superseded reader completions and clear-before-queued-start ordering and challenge-switch invalidation");
