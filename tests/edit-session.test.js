"use strict";
// The actual vault, seasonal and session controllers run together. Only Angular
// scheduling, file delivery, DOM events and the download destination are faked.
// Every file below is synthetic; the public preset supplies a realistic vault.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const tokens = ["638987654321012345", "9007199254740993", "0.12345678901234567890123456789"];

function harness(options = {}) {
  const queue = [], readers = [], downloads = [], scopes = [], controllers = {}, domEvents = {}, elements = {};
  const alerts = [], confirmations = [], unset = Symbol("unwatched");
  function makeScope(parent) {
    const scope = Object.create(parent || null), watches = [], events = {};
    scope.$root = parent ? parent.$root : scope;
    scope.$applyAsync = callback => queue.push(callback);
    scope.$apply = callback => { if (callback) callback(); digest(); };
    scope.$watch = (expression, callback) => watches.push({expression, callback, last:unset});
    scope.$on = (event, callback) => { (events[event] ||= []).push(callback); };
    scope.$broadcast = (name, value) => scopes.forEach(entry => {
      (entry.events[name] || []).forEach(callback => callback({name}, value));
    });
    scopes.push({scope, watches, events});
    return scope;
  }
  const scope = makeScope(), child = makeScope(scope);
  function digest() {
    for (let pass = 0; pass < 20; pass++) {
      let changed = false;
      for (const entry of scopes) for (const watch of entry.watches) {
        const value = typeof watch.expression === "function" ? watch.expression() :
          watch.expression.split(".").reduce((object, key) => object && object[key], entry.scope);
        if (!Object.is(value, watch.last)) {
          const previous = watch.last; watch.last = value; changed = true;
          watch.callback(value, previous === unset ? value : previous);
        }
      }
      if (!changed) return;
    }
    throw Error("Controller watches did not settle.");
  }
  function flush() {
    for (let pass = 0; pass < 20; pass++) {
      while (queue.length) { const callback = queue.shift(); if (callback) callback(); }
      digest();
      if (!queue.length) return;
    }
    throw Error("Controller queue did not settle.");
  }
  const document = {
    getElementById(id) { return elements[id] ||= {value:"", addEventListener() {}}; },
    addEventListener(name, callback) { (domEvents[name] ||= []).push(callback); },
    removeEventListener(name, callback) { domEvents[name] = (domEvents[name] || []).filter(value => value !== callback); }
  };
  const chain = {ready() {}, on() { return chain; }, get() { return {}; },
    addClass() { return chain; }, removeClass() { return chain; }, each() {}, closest() { return {length:0}; }};
  const context = vm.createContext({
    TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, Blob, atob, btoa, URLSearchParams,
    document, $() { return chain; }, setTimeout() {}, alert(value) { alerts.push(value); },
    confirm(value) { confirmations.push(value); return true; },
    angular:{module() { return {controller(name, callback) { controllers[name] = callback; }, directive() {}}; },
      element() { return {scope() { return scope; }}; }},
    missionCatalog:[],
    FileReader:class {
      constructor() { readers.push(this); }
      readAsArrayBuffer(file) { this.file = file; }
    },
    saveAs(blob, name) { downloads.push({blob, name}); },
    window:{location:{href:"https://example.invalid/", search:""}, CustomEvent:function () {}, dispatchEvent() {}}
  });
  ["aes", "save-json", "edit-history", "backup-files", "season-catalog", "ultracite-season-catalog", "season-ops", "edit-session", "shelter", "season-controller"].forEach(name => {
    vm.runInContext(read("js/" + name + ".js"), context, {filename:"js/" + name + ".js"});
  });
  if (options.historyBudget) {
    const create = context.editHistory.create;
    context.editHistory.create = settings => create({...settings, maxBytes:options.historyBudget});
  }
  controllers.dwellerController(scope);
  controllers.seasonController(child);
  flush();
  const codec = context.saveJSON;
  function source(role, tag = "initial", options = {}) {
    let data;
    if (role === "vault") {
      data = codec.parse(read("presets/NewSave.json"));
      data.appVersion = " 2.7.0"; data.seasonId = "Enclave_26_10";
      codec.setInteger(data.timeMgr, "timeSaveDate", BigInt(tokens[0]));
      data.vault.storage.resources.Nuka = options.caps === undefined ? 111 : options.caps;
      data.syntheticSessionOnly = codec.parse('{"large":' + tokens[1] + ',"fraction":' + tokens[2] + ',"array":[' + tokens[1] + ',null,{"unknown":true}]}');
      data.syntheticSessionOnly.reorder = ["first", "second"];
    } else if (role === "profile") {
      data = codec.parse(JSON.stringify({
        schemaVersion:2, currentSeason:"Enclave_26_10", saveTime:1, currentLevel:2, currentTokens:0,
        allSeasonChallenges:context.seasonCatalog.challenges.map(definition => {
          const requirement = {requirementID:definition.requirementId, satisfied:false};
          if (definition.counter) requirement[definition.counter] = definition.resource ? {[definition.resource]:0} : 0;
          if (definition.className === "RequirementCollectCaps") requirement.isAchievement = false;
          if (definition.className === "RequirementRaiseSpecialLevel") requirement.specificSpecialStat = definition.id === "Enclave_RaiseDwellerIntelligence" ? "Intelligence" : "None";
          return {objectiveID:definition.id, requirements:[requirement], completed:false, incrementLevel:0};
        }),
        completed:[], claimed:[], seasonsData:{Enclave_26_10:{freeRewardsList:[], premiumRewardsList:[]}}
      }));
      codec.setInteger(data, "saveTime", BigInt(tokens[0]));
    } else data = codec.parse('{"season":{"id":"Enclave_26_10","type":0}}');
    data.syntheticTag = tag + " Café 测试 😀";
    const json = codec.stringify(data), encrypted = context.seasonFiles.encode(data);
    const bytes = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(encrypted + "\r\n")]);
    return {name:options.name || (role === "vault" ? "Vault4.sav" : tag + "-" + role + ".dat"), bytes, json};
  }
  function start(role, file) {
    const before = readers.length, input = {name:file.name, size:file.bytes.length, bytes:file.bytes};
    if (role === "vault") context.readVaultFile(input);
    else if (role === "bundle") scope.sessionReadBackup(input);
    else child.readSeasonFile(role, input);
    return readers.length > before ? readers.at(-1) : null;
  }
  function finish(reader, error = false) {
    assert.ok(reader, "the input must have started a real file read");
    if (error) reader.onerror();
    else { reader.result = Uint8Array.from(reader.file.bytes).buffer; reader.onload(); }
  }
  function load(role, file) { finish(start(role, file)); flush(); }
  function bundle(files) {
    const records = Object.create(null);
    for (const [role, file] of Object.entries(files)) {
      records[role] = {name:file.name, base64:file.bytes.toString("base64")};
    }
    return {name:"originals.json", bytes:Buffer.from(context.backupFiles.makeBundle(records))};
  }
  function current() { return codec.stringify(scope.save); }
  function editCaps(value) { scope.save.vault.storage.resources.Nuka = value; digest(); }
  function prepare(target = 49) {
    child.season.acknowledged = true; child.prepareSeasonProgress(target);
    assert.ok(child.season.preview, child.season.status);
  }
  function dispatch(type, target) { (domEvents[type] || []).forEach(callback => callback({target})); }
  async function original(role) {
    const before = downloads.length; scope.sessionDownloadOriginal(role);
    assert.equal(downloads.length, before + 1, scope.session.status);
    return Buffer.from(await downloads.at(-1).blob.arrayBuffer());
  }
  return {context, codec, scope, child, downloads, readers, alerts, confirmations, source, start, finish, load, flush, digest,
    bundle, current, editCaps, prepare, dispatch, original};
}

async function main() {
  {
    const h = harness(), original = h.source("vault"); h.load("vault", original);
    h.editCaps(222);
    const before = h.current(), next = h.codec.parse(before);
    next.vault.storage.resources.Nuka = 333;
    const after = h.codec.stringify(next), count = h.scope.session.count;
    h.scope.sessionReview(); assert.equal(h.scope.session.reviewCurrent, true);
    h.scope.other = h.scope.save.dwellers.dwellers[0];
    h.scope.team = {actor:h.scope.other};
    assert.equal(h.scope.sessionApplyTransaction(before, after, "Selected robot deletion"), true);
    h.digest();
    assert.equal(h.current(), after);
    assert.equal(h.scope.session.count, count + 1, "an atomic replacement is exactly one distinct history action");
    assert.equal(h.scope.session.undoLabel, "Selected robot deletion");
    assert.equal(h.scope.session.reviewCurrent, false); assert.equal(h.scope.session.review, null);
    assert.equal(Object.keys(h.scope.other).length, 0); assert.equal(Object.keys(h.scope.team).length, 0);
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), before);
    h.scope.sessionRedo(); h.digest(); assert.equal(h.current(), after);
    for (const token of tokens) assert.ok(h.current().includes(token));
    assert.deepEqual(await h.original("vault"), original.bytes);
    const unchangedCount = h.scope.session.count;
    assert.throws(() => h.scope.sessionApplyTransaction(before, after, "Stale command"), /changed after/);
    assert.throws(() => h.scope.sessionApplyTransaction(after, after, "No change"), /does not change/);
    assert.throws(() => h.scope.sessionApplyTransaction(after, '{}', "Invalid vault"), /vault|dwellers/i);
    assert.throws(() => h.scope.sessionApplyTransaction(after, before + " ", "Noncanonical vault"), /exact vault snapshot/);
    assert.throws(() => h.scope.sessionApplyTransaction(after, before, ""), /incomplete/);
    assert.equal(h.current(), after); assert.equal(h.scope.session.count, unchangedCount);
    // Recheck data synchronously; no digest or dirty-flag transition is required.
    h.scope.save.vault.storage.resources.Nuka = 444;
    assert.throws(() => h.scope.sessionApplyTransaction(after, before, "Stale command"), /changed after/);
    assert.equal(h.scope.save.vault.storage.resources.Nuka, 444);
    h.digest();
    const pending = h.start("profile", h.source("profile"));
    assert.throws(() => h.scope.sessionApplyTransaction(h.current(), before, "While loading"), /finish loading/);
    h.finish(pending, true); h.flush();
    h.scope.save.vault.storage.resources.Nuka = NaN;
    assert.throws(() => h.scope.sessionApplyTransaction(after, before, "Invalid current vault"), /non-finite/);
  }

  {
    const h = harness({historyBudget:1000}), original = h.source("vault"); h.load("vault", original);
    const before = h.current(), next = h.codec.parse(before);
    next.vault.storage.resources.Nuka = 333;
    const count = h.scope.session.count;
    assert.throws(() => h.scope.sessionApplyTransaction(before, h.codec.stringify(next), "Delete robot"), /Undo space/);
    h.digest();
    assert.equal(h.current(), before, "a destructive command cannot discard its before-state to fit the budget");
    assert.equal(h.scope.session.count, count); assert.equal(h.scope.session.canUndo, false);
    const trimmed = h.scope.session.trimmed;
    h.scope.save.vault.storage.resources.Nuka = 222; // no digest: this input is not recorded yet
    const pending = h.current();
    assert.throws(() => h.scope.sessionApplyTransaction(pending, h.codec.stringify(next), "Delete robot"), /Undo space/);
    assert.equal(h.current(), pending); assert.equal(h.scope.session.count, count);
    assert.equal(h.scope.session.trimmed, trimmed, "a rejected command must not record or prune an unflushed input");
    assert.deepEqual(await h.original("vault"), original.bytes);
  }

  {
    const h = harness(), original = h.source("vault"); h.load("vault", original);
    h.scope.save.vault.storage.resources.Nuka = 222;
    const before = h.current(), next = h.codec.parse(before); next.vault.storage.resources.Nuka = 333;
    const after = h.codec.stringify(next), count = h.scope.session.count;
    const apply = h.context.applyVault; let rejectOnce = true;
    h.context.applyVault = function (...args) {
      apply(...args);
      if (rejectOnce) { rejectOnce = false; throw Error("Synthetic replacement failure"); }
    };
    assert.throws(() => h.scope.sessionApplyTransaction(before, after, "Delete robot"), /replacement failure/);
    assert.equal(h.current(), before, "a replacement failure restores the full pre-command snapshot");
    assert.equal(h.scope.session.count, count, "a failed replacement leaves pending history untouched");
    assert.equal(h.scope.sessionApplyTransaction(before, after, "Delete robot"), true);
    h.digest(); assert.equal(h.scope.session.count, count + 2, "success records the pending field edit and distinct command");
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), before);
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), original.json);
  }

  {
    const h = harness(), original = h.source("vault"); h.load("vault", original);
    assert.equal(h.current(), original.json);
    assert.equal(h.scope.session.count, 1);
    const field = {type:"number", labels:[{textContent:"Caps"}], closest() { return null; }, getAttribute() { return null; }};
    h.dispatch("focusin", field); h.dispatch("input", field); h.editCaps(222);
    h.dispatch("input", field); h.editCaps(333);
    assert.equal(h.scope.session.count, 2, "typing in one focused field is one history entry");
    assert.equal(h.scope.session.undoLabel, "Edit Caps");
    const afterTyping = h.current();
    h.scope.save.syntheticSessionOnly.reorder.reverse(); h.digest();
    const afterArray = h.current();
    assert.notEqual(afterArray, afterTyping);
    h.scope.dweller = h.scope.save.dwellers.dwellers[0];
    h.scope.sessionUndo(); h.digest();
    assert.equal(h.current(), afterTyping);
    assert.equal(Object.keys(h.scope.dweller).length, 0, "undo clears selections that referenced the replaced save");
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), original.json);
    h.scope.sessionRedo(); h.digest(); assert.equal(h.current(), afterTyping);
    h.scope.sessionRedo(); h.digest(); assert.equal(h.current(), afterArray);
    for (const token of tokens) assert.ok(h.current().includes(token), "undo/redo preserves numeric token " + token);
    assert.deepEqual(await h.original("vault"), original.bytes, "original download preserves BOM, ciphertext and line ending bytes");
    h.scope.sessionRestore(); h.digest(); assert.equal(h.current(), original.json);
    assert.equal(h.scope.session.dirty, false);
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), afterArray, "restore original is undoable");
    h.scope.sessionRedo(); h.digest(); assert.equal(h.current(), original.json);
    h.scope.sessionUndo(); h.digest(); h.editCaps(444);
    assert.equal(h.scope.session.canRedo, false, "editing an undone state discards the old redo branch");
  }

  {
    const h = harness(), original = h.source("vault", "initial", {name:"Vault4.sav.bkp"}); h.load("vault", original);
    const section = h.scope.section;
    async function saveCurrent(expected) {
      const before = h.downloads.length, selectedSection = h.scope.section;
      h.scope.download();
      assert.equal(h.downloads.length, before + 1, h.scope.session.status);
      assert.equal(h.scope.section, selectedSection, "Save stays on the current editor tab");
      assert.equal(h.downloads.at(-1).name, "Vault4.sav");
      const exported = h.codec.stringify(h.context.decodeVault(await h.downloads.at(-1).blob.text()));
      assert.equal(exported, expected, "one click exports the exact current state through the real encryption path");
      assert.deepEqual(h.alerts, [], "Save opens no alert");
      assert.deepEqual(h.confirmations, [], "Save asks for no confirmation");
      h.digest();
    }
    await saveCurrent(original.json);
    assert.equal(h.scope.session.review, null, "a fresh import saves without creating a review");
    assert.equal(h.scope.section, section);
    h.codec.setInteger(h.scope.save.syntheticSessionOnly, "large", 9007199254740995n);
    const firstEdit = h.current();
    await saveCurrent(firstEdit); // Includes an edit before Angular's next digest.
    assert.equal(h.scope.session.review, null);
    assert.ok(firstEdit.includes(tokens[2]));

    h.scope.sessionReview(); // Reviewing changes remains an optional action.
    const row = h.scope.session.review.rows.find(value => value.path === "/syntheticSessionOnly/large");
    assert.equal(row.before.text, "9007199254740993"); assert.equal(row.after.text, "9007199254740995");
    assert.equal(h.scope.session.reviewCurrent, true);
    h.scope.save.vault.storage.resources.Nuka = 222;
    const latest = h.current();
    await saveCurrent(latest);
    assert.equal(h.scope.session.reviewCurrent, false, "a stale optional review never blocks saving newer edits");

    h.scope.sessionUndo(); h.digest();
    assert.equal(h.current(), firstEdit);
    const historyCount = h.scope.session.count;
    await saveCurrent(firstEdit);
    await saveCurrent(firstEdit);
    assert.equal(h.scope.session.count, historyCount, "repeated saving adds no history entries");
    assert.equal(h.scope.session.canRedo, true, "saving after Undo preserves the redo branch");
    h.scope.sessionRedo(); h.digest();
    assert.equal(h.current(), latest);
    await saveCurrent(latest);

    const downloads = h.downloads.length;
    h.scope.save.vault.storage.resources.Nuka = NaN; h.digest();
    assert.ok(h.scope.session.error); h.scope.download();
    assert.equal(h.downloads.length, downloads, "invalid numeric input cannot produce a corrupt download");
    assert.ok(h.scope.session.saveError, "a genuine save error can be shown inline on the current tab");
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), latest, "invalid input recovers the latest valid snapshot");
    assert.equal(h.scope.session.error, "");
    assert.equal(h.scope.session.saveError, "");
    await saveCurrent(latest);
  }

  {
    const h = harness(), original = h.source("vault"), profile = h.source("profile"), flags = h.source("flags");
    h.load("vault", original); h.load("profile", profile); h.load("flags", flags);
    assert.equal(h.child.seasonReport.edit.ok, true);
    h.editCaps(222); const edited = h.current(); h.prepare(); h.scope.sessionReview();
    const replacement = h.source("profile", "replacement"), reader = h.start("profile", replacement);
    assert.equal(h.scope.session.loading, true, "file start blocks session actions synchronously");
    assert.equal(h.scope.session.reviewCurrent, false); assert.equal(h.child.season.preview, null);
    h.scope.sessionExport(); h.child.downloadSeason(); assert.equal(h.downloads.length, 0);
    h.finish(reader); h.flush();
    assert.equal(h.current(), edited); assert.equal(h.scope.session.count, 1);
    assert.equal(h.scope.session.canUndo, false); assert.equal(h.scope.session.dirty, true);
    assert.deepEqual(await h.original("vault"), original.bytes, "companion replacement retains the true vault original");
    assert.deepEqual(await h.original("profile"), replacement.bytes);
    h.prepare(); h.child.downloadSeason();
    const prepared = h.context.seasonFiles.decode(await h.downloads.at(-1).blob.text());
    assert.equal(prepared.syntheticTag, "replacement Café 测试 😀");
    assert.equal(prepared.allSeasonChallenges.find(row => row.objectiveID === "Enclave_SellJunk").requirements[0].currentItems, 49);
    assert.deepEqual(await h.original("profile"), replacement.bytes, "seasonal preparation does not mutate its imported original");
    h.scope.sessionRestore(); h.digest(); assert.equal(h.current(), original.json);
    assert.equal(h.child.season.preview, null, "vault replacement invalidates seasonal preparation");
    h.scope.sessionUndo(); h.digest(); assert.equal(h.current(), edited);
    // A failed replacement retains both the previous accepted data and its original.
    h.finish(h.start("profile", {name:"bad.dat", bytes:Buffer.from("not an encrypted save")})); h.flush();
    assert.match(h.child.season.status, /\[BLOCKED\]/);
    assert.equal(h.child.season.files.profile, replacement.name);
    assert.equal(h.child.seasonReport.edit.ok, true);
    assert.deepEqual(await h.original("profile"), replacement.bytes);
  }

  {
    const h = harness(), originals = {vault:h.source("vault"), profile:h.source("profile"), flags:h.source("flags")};
    for (const [role, file] of Object.entries(originals)) h.load(role, file);
    h.editCaps(444); h.prepare();
    h.scope.sessionDownloadBackup();
    const savedBundle = h.context.backupFiles.readBundle(await h.downloads.at(-1).blob.text());
    for (const role of Object.keys(originals)) assert.deepEqual(Buffer.from(savedBundle[role].base64, "base64"), originals[role].bytes);
    assert.equal(h.codec.stringify(h.context.decodeVault(savedBundle.vault.text)), originals.vault.json, "bundle contains original files, not current edits");
    const before = h.current(), beforeCount = h.scope.session.count;
    const replacements = {vault:h.source("vault", "recovered", {caps:777, name:"Recovered.sav"}), profile:h.source("profile", "recovered"), flags:h.source("flags", "recovered")};
    const bad = h.bundle({...replacements, flags:{name:"broken-nvf.dat", bytes:Buffer.from('{"season":"invalid"}')}});
    const reader = h.start("bundle", bad);
    assert.equal(h.child.season.preview, null, "bundle selection clears seasonal preparation immediately");
    assert.equal(h.scope.session.loading, true);
    const downloads = h.downloads.length;
    h.scope.sessionExport(); h.child.downloadSeason(); assert.equal(h.downloads.length, downloads);
    h.finish(reader); h.flush();
    assert.match(h.scope.session.status, /\[BLOCKED\]/);
    assert.equal(h.current(), before, "a last-role validation error cannot replace the working vault");
    assert.equal(h.scope.fileName, originals.vault.name); assert.equal(h.scope.session.count, beforeCount);
    assert.equal(h.child.season.files.profile, originals.profile.name);
    assert.equal(h.child.season.files.flags, originals.flags.name);
    for (const role of Object.keys(originals)) assert.deepEqual(await h.original(role), originals[role].bytes, "invalid bundle preserves " + role);
    // This shape used to pass preflight, then throw during team lookup after the
    // save setter had already replaced the working vault. Neither import path
    // may leave that partially replaced save or companion set behind.
    const malformed = h.codec.parse(replacements.vault.json);
    malformed.dwellers.dwellers[0].serializeId = {valueOf:null, toString:null};
    malformed.vault.wasteland.teams.push({teamIndex:1, dwellers:[1], actors:[]});
    const malformedFile = {name:"Malformed.sav", bytes:Buffer.from(h.context.seasonFiles.encode(malformed))};
    for (const role of ["vault", "bundle"]) {
      h.load(role, role === "vault" ? malformedFile : h.bundle({...replacements, vault:malformedFile}));
      assert.match(h.scope.session.status, /unsupported resident or expedition structure/);
      assert.equal(h.current(), before, role + ": malformed references cannot partly replace the working save");
      assert.equal(h.scope.fileName, originals.vault.name); assert.equal(h.scope.session.count, beforeCount);
      assert.equal(h.child.season.files.profile, originals.profile.name);
      assert.equal(h.child.season.files.flags, originals.flags.name);
      for (const key of Object.keys(originals)) assert.deepEqual(await h.original(key), originals[key].bytes, role + ": malformed references preserve " + key);
    }
    h.load("bundle", h.bundle(replacements));
    assert.equal(h.current(), replacements.vault.json); assert.equal(h.scope.fileName, "Recovered.sav");
    assert.equal(h.scope.session.count, 1); assert.equal(h.scope.session.canUndo, false);
    assert.equal(h.scope.session.dirty, false); assert.equal(h.scope.session.reviewCurrent, false);
    assert.equal(h.child.season.files.profile, replacements.profile.name);
    assert.equal(h.child.season.files.flags, replacements.flags.name);
    assert.equal(h.child.seasonReport.edit.ok, true);
    for (const role of Object.keys(replacements)) assert.deepEqual(await h.original(role), replacements[role].bytes, "valid bundle recovers exact " + role + " bytes");
  }

  {
    const h = harness(), original = h.source("vault"), profile = h.source("profile");
    h.load("vault", original); h.load("profile", profile);
    const recovery = h.bundle({vault:h.source("vault", "obsolete", {caps:999}), profile:h.source("profile", "obsolete")});
    const reader = h.start("bundle", recovery);
    assert.equal(h.start("vault", h.source("vault", "blocked-vault")), null, "a pending bundle excludes overlapping vault reads");
    assert.equal(h.start("profile", h.source("profile", "blocked-profile")), null, "a pending bundle excludes overlapping companion reads");
    h.finish(reader); // Its result is queued, but has not been accepted.
    h.child.clearSeasonFile("profile"); h.flush();
    assert.match(h.scope.session.status, /Another input changed during this read/);
    assert.equal(h.current(), original.json);
    assert.equal(h.child.season.files.profile, "", "stale bundle completion cannot undo an intervening clear");
    assert.equal(h.scope.session.files.some(file => file.role === "profile"), false);
    assert.equal(h.scope.session.loading, false); assert.equal(h.scope.session.bundleLoading, false);
    assert.deepEqual(await h.original("vault"), original.bytes);
    for (const role of ["vault", "profile"]) {
      const slow = h.start(role, h.source(role, "obsolete-slow"));
      const latest = h.source(role, "latest"), fast = h.start(role, latest);
      h.finish(fast); h.flush(); h.finish(slow); h.flush();
      assert.deepEqual(await h.original(role), latest.bytes, role + ": a late old reader cannot overwrite accepted originals");
      if (role === "vault") assert.equal(h.current(), latest.json);
      else assert.equal(h.child.season.files.profile, latest.name);
      const queued = h.start(role, h.source(role, "obsolete-queued")); h.finish(queued);
      const newest = h.source(role, "newest"), next = h.start(role, newest);
      h.finish(next); h.flush();
      assert.deepEqual(await h.original(role), newest.bytes, role + ": a queued old completion cannot overwrite a newer selection");
    }
  }

  {
    const h = harness(), original = h.source("vault"), profile = h.source("profile");
    h.load("vault", original); h.editCaps(222); const valid = h.current();
    h.scope.save.vault.storage.resources.Nuka = NaN; h.digest();
    assert.ok(h.scope.session.error);
    assert.doesNotThrow(() => h.load("profile", profile), "a companion import must settle even when the vault has invalid intermediate input");
    assert.equal(h.scope.session.loading, false);
    assert.equal(h.child.season.loading.profile, false);
    assert.equal(h.child.season.files.profile, profile.name);
    assert.deepEqual(await h.original("profile"), profile.bytes);
    if (h.scope.session.error) { h.scope.sessionUndo(); h.digest(); }
    assert.equal(h.current(), valid, "changing companion context retains or recovers the most recent valid vault");
    h.scope.save.vault.storage.resources.Nuka = NaN; h.digest();
    assert.doesNotThrow(() => h.child.clearSeasonFile("profile"), "clearing a companion also settles invalid intermediate input");
    h.flush();
    assert.equal(h.scope.session.loading, false);
    if (h.scope.session.error) { h.scope.sessionUndo(); h.digest(); }
    assert.equal(h.current(), valid);
    assert.equal(h.scope.session.files.some(file => file.role === "profile"), false);
    assert.equal(h.child.season.files.profile, "");
  }

  console.log("PASS: direct current-state saves, optional review, exact-number history, undoable original restore, companion context replacement, atomic recovery and stale read exclusion");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
