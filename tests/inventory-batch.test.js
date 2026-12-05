"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const overseer = new Function(read("js/overseer-ops.js") + "\nreturn overseerOps;")();
const inventory = require("../js/inventory-batch.js")(codec, overseer);

const original = '{"vault":{"inventory":{"items":[{"id":"032Pistol","type":"Weapon","precision":9007199254740993},{"id":"032Pistol","type":"Weapon","precision":9007199254740995},{"id":"petA","type":"Pet","extraData":{"uniqueName":"Patch","bonusValue":0.123456789012345678901}},{"id":"decoration","type":"Decoration"}]}},"precision":18446744073709551615}';
const save = codec.parse(original);
const edit = inventory.prepare(save, [2, 0]);
assert.equal(edit.before, original);
assert.equal(edit.after, '{"vault":{"inventory":{"items":[{"id":"032Pistol","type":"Weapon","precision":9007199254740995},{"id":"decoration","type":"Decoration"}]}},"precision":18446744073709551615}');
assert.deepEqual(edit.groups, [{label:"032Pistol", type:"Weapon", count:1}, {label:"Patch", type:"Pet", count:1}]);
assert.equal(edit.count, 2);
assert.equal(codec.stringify(save), original);
for (const indices of [[], [0, 0], [-1], ["0"], [0.5], [4], [3]]) {
  assert.throws(() => inventory.prepare(save, indices), /select|inventory entry/i);
  assert.equal(codec.stringify(save), original);
}
save.vault.inventory.items.push(null);
assert.throws(() => inventory.prepare(save, [0]), /unsupported/i);
console.log("PASS: selected inventory removal, exact instance selection and retention, atomic rejection");
