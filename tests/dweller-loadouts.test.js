"use strict";

const assert = require("node:assert/strict");
const {create, prefix} = require("../js/dweller-loadouts.js");

const catalog = {outfits: [{id: "LabCoat"}], weapons: [{id: "HuntingRifle"}, {id: "Fist"}]};

function storageFixture() {
  const data = new Map([["other-preference", "keep"]]);
  return {
    data,
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { data.set(key, value); },
    removeItem(key) { data.delete(key); }
  };
}

{
  const storage = storageFixture();
  const writer = create(() => storage, catalog);
  const reader = create(() => storage, catalog);
  const complete = writer.add("  Patrol  ", {
    outfit: "LabCoat", weapon: "HuntingRifle", selectedDwellers: [123], surname: "Private"
  });
  const partial = reader.add("  Cafe\u0301  ", {outfit: "", weapon: "Fist"});

  assert.deepEqual(complete, {name: "Patrol", outfit: "LabCoat", weapon: "HuntingRifle", available: true});
  assert.deepEqual(partial, {name: "Café", outfit: null, weapon: "Fist", available: true});
  assert.deepEqual(writer.list(), [partial, complete], "separate instances see fresh storage and names sort");
  assert.deepEqual(JSON.parse(storage.getItem(prefix + "patrol")), {
    name: "Patrol", outfit: "LabCoat", weapon: "HuntingRifle"
  });
  assert.throws(() => writer.add("  CAFE\u0301 ", {outfit: "LabCoat"}), /already exists/);
  assert.throws(() => writer.add("Patrol", {weapon: "Fist"}), /already exists/);
  assert.deepEqual(reader.list(), [partial, complete], "duplicate names do not overwrite metadata");

  reader.remove(" PATROL ");
  assert.deepEqual(writer.list(), [partial]);
  assert.throws(() => writer.remove("Patrol"), /no longer available/);
  assert.equal(storage.getItem("other-preference"), "keep");
}

{
  const storage = storageFixture();
  const presets = create(() => storage, catalog);
  for (const name of ["", "   ", "x".repeat(61), "line\nbreak", 1]) {
    assert.throws(() => presets.add(name, {outfit: "LabCoat"}), /loadout name/);
  }
  assert.throws(() => presets.add("Empty", {outfit: "", weapon: null}), /Choose an outfit/);
  assert.throws(() => presets.add("Unknown", {outfit: "Unrecognized"}), /editor catalog/);
  assert.throws(() => presets.add("Wrong slot", {weapon: "LabCoat"}), /editor catalog/);
  assert.throws(() => presets.add("Bad type", {outfit: 5, weapon: "Fist"}), /editor catalog/);
  assert.deepEqual(presets.list(), []);

  const obsolete = {name: "Older gear", outfit: "RemovedOutfit", weapon: null};
  storage.setItem(prefix + "older gear", JSON.stringify(obsolete));
  storage.setItem(prefix + "mismatch", JSON.stringify({name: "Another name", outfit: "LabCoat", weapon: null}));
  storage.setItem(prefix + "damaged", "{");
  storage.setItem(prefix + "extra", JSON.stringify({name: "Extra", outfit: "LabCoat", weapon: null, note: "opaque"}));
  assert.deepEqual(presets.list(), [{...obsolete, available: false}]);
  assert.throws(() => presets.remove("Damaged"), /no longer available/);
  presets.remove("Older gear");
  assert.equal(storage.getItem(prefix + "older gear"), null);
  assert.equal(storage.getItem(prefix + "damaged"), "{");
  assert.equal(storage.getItem("other-preference"), "keep");
}

{
  const inaccessible = create(() => { throw Error("denied"); }, catalog);
  assert.throws(() => inaccessible.list(), /could not be read/);
  assert.throws(() => inaccessible.add("Patrol", {weapon: "Fist"}), /could not be read/);

  const storage = storageFixture();
  const presets = create(() => storage, catalog);
  presets.add("Patrol", {weapon: "Fist"});
  storage.setItem = () => { throw Error("quota"); };
  storage.removeItem = () => { throw Error("denied"); };
  assert.throws(() => presets.add("Scout", {outfit: "LabCoat"}), /could not be saved/);
  assert.throws(() => presets.remove("Patrol"), /could not be deleted/);
  assert.deepEqual(presets.list().map(record => record.name), ["Patrol"]);
}

console.log("PASS: local loadout storage, catalog validation, privacy and storage failures");
