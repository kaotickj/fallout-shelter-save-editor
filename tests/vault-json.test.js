"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const history = new Function("saveJSON", read("js/edit-history.js") + "\nreturn editHistory;")(codec);
const {prepare} = require("../js/vault-json.js")(codec, history);

const controller = read("js/shelter.js");
const validate = new Function(controller.slice(controller.indexOf("function validateVault("),
  controller.indexOf("function decodeVault(")) + "\nreturn validateVault;")();
const before = '{"vault":{"wasteland":{"teams":[]},"storage":{"resources":{"Nuka":100}}},' +
  '"dwellers":{"dwellers":[],"actors":[]},"future":{"ticks":638987654321012345,' +
  '"samples":[9007199254740993,-0,0.123456789012345678901]}}';
const pretty = codec.stringify(codec.parse(before), true);

{
  const draft = "\uFEFF" + pretty.replace('"Nuka": 100', '"Nuka": 250').replace('638987654321012345', '638987654321012346');
  const patch = prepare(before, draft, validate);
  assert.equal(patch.before, before);
  assert.equal(patch.after, before.replace('"Nuka":100', '"Nuka":250').replace('638987654321012345', '638987654321012346'));
  assert.deepEqual(patch.review.rows.map(row => [row.path, row.before.value, row.after.value]), [
    ["/vault/storage/resources/Nuka", "100", "250"],
    ["/future/ticks", "638987654321012345", "638987654321012346"]
  ]);
}

{
  const patch = prepare(before, before.replace('9007199254740993,-0', '-0,9007199254740995'), validate);
  assert.equal(patch.after, before.replace('9007199254740993,-0', '-0,9007199254740995'));
  assert.deepEqual(patch.review.rows.map(row => [row.path, row.after.value]), [
    ["/future/samples/0", "-0"], ["/future/samples/1", "9007199254740995"]
  ]);
}

{
  const reordered = codec.parse(before);
  assert.throws(() => prepare(before, codec.stringify({future:reordered.future, dwellers:reordered.dwellers,
    vault:reordered.vault}, true), validate), /No saved values changed/);
  assert.throws(() => prepare(before, pretty, validate), /No saved values changed/);
  assert.throws(() => prepare(before, "\r\n" + before + "\n", validate), /No saved values changed/);
  assert.throws(() => prepare(before, before.replace('"Nuka":100', '"Nuka":1,"Nuka":2'), validate), /Duplicate JSON key/);
  assert.throws(() => prepare(before, before.slice(0, -1), validate), /Invalid or unsupported JSON/);
  assert.throws(() => prepare(before, '{"challengeData":[]}', validate), /not a vault save/);
  assert.throws(() => prepare(before, before.replace('"teams":[]', '"teams":[null]'), validate), /unsupported resident or expedition/);
  assert.throws(() => prepare(before, before.replace('"Nuka":100', '"Nuka":1e999'), validate), /Number exceeds editor range/);
  assert.throws(() => prepare(before, " ".repeat(30000001), validate), /30 MB input limit/);
  assert.throws(() => prepare(before, "é".repeat(15000001), validate), /30 MB input limit/);
}

{
  const patch = prepare(before, before.replace('"Nuka":100', '"Nuka":1e2'), validate);
  assert.equal(patch.review.total, 1);
  assert.equal(patch.review.rows[0].after.value, "1e2");
}

{
  const extra = JSON.stringify(Array.from({length: 510}, (_, index) => index));
  const patch = prepare(before, before.replace('"future":{', '"future":{"extra":' + extra + ','), validate);
  assert.equal(patch.review.rows.length, 500);
  assert.equal(patch.review.total, 510);
  assert.equal(patch.review.truncated, true);
  assert.equal(codec.parse(patch.after).future.extra.length, 510);
}

console.log("PASS: exact vault JSON preparation, numeric tokens, structural validation and bounded review");
