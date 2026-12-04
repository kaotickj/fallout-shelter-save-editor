"use strict";
// Synthetic snapshots only. No browser, private save or persistence dependency.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname, "..");
const codec = new Function(fs.readFileSync(path.join(root, "js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
const historyAPI = new Function("saveJSON", fs.readFileSync(path.join(root, "js/edit-history.js"), "utf8") + "\nreturn editHistory;")(codec);
const snapshot = n => ({vault:'{"caps":' + n + '}', filename:"Vault4.sav"});
const size = (value, label, mergeKey = "") => Buffer.byteLength(JSON.stringify(value), "utf8") + Buffer.byteLength(label, "utf8") + Buffer.byteLength(mergeKey, "utf8");

{
  const before = snapshot(1), after = snapshot(2), key = "focused-😀", label = "Delete robot";
  const budget = size(before, "Caps", key) + size(after, label);
  for (const delta of [-1, 0]) {
    const h = historyAPI.create({maxBytes:budget + delta});
    assert.equal(h.canRetainUndo(after, label), false, "an uninitialized history cannot guarantee Undo");
    h.reset(snapshot(0), "Import"); h.record(before, {label:"Caps", mergeKey:key});
    const state = h.state();
    assert.equal(h.canRetainUndo(after, label), delta === 0, "the exact byte boundary includes the existing merge key");
    assert.deepEqual(h.state(), state, "the budget check cannot prune or otherwise change history");
    if (delta === 0) {
      h.record(after, {label});
      assert.deepEqual(h.undo(), before, "the promised immediate previous state survives pruning");
      assert.equal(h.canRetainUndo(snapshot(3), label), true, "the current Undo position, not the redo tip, is used");
      h.record(snapshot(3), {label}); assert.deepEqual(h.undo(), before);
    }
  }
  const single = historyAPI.create({maxEntries:1}); single.reset(before);
  assert.equal(single.canRetainUndo(after, label), false);
  const h = historyAPI.create(); h.reset(before);
  assert.equal(h.canRetainUndo(before, label), false, "a no-op is not an undoable command");
  assert.throws(() => h.canRetainUndo(after, 123), /labels/);
  assert.throws(() => h.canRetainUndo({vault:1}, label), /string data properties/);

  const pending = historyAPI.create({maxBytes:budget}); pending.reset(snapshot(0), "Import");
  assert.equal(pending.canRetainUndo(after, label, before, {label:"Caps", mergeKey:key}), true);
  const pendingState = pending.state();
  assert.equal(pending.canRetainUndo(after, label, before, {label:"Caps!", mergeKey:key}), false);
  assert.deepEqual(pending.state(), pendingState, "a pending edit is simulated without being recorded or pruned");
  pending.record(before, {label:"Caps", mergeKey:key}); pending.record(after, {label});
  assert.deepEqual(pending.undo(), before);

  const collapse = historyAPI.create({maxBytes:1000}); collapse.reset(snapshot(0), "Long original label");
  collapse.record(before, {label:"Typing", mergeKey:key});
  assert.equal(collapse.canRetainUndo(after, label, snapshot(0), {label:"Typing", mergeKey:key}), true);
  collapse.record(snapshot(0), {label:"Typing", mergeKey:key}); collapse.record(after, {label});
  assert.deepEqual(collapse.undo(), snapshot(0), "coalesced pending input can return to the prior snapshot");
}

{
  const h = historyAPI.create();
  assert.equal(h.current(), null);
  assert.equal(h.original(), null);
  assert.equal(h.undo(), null);
  assert.equal(h.redo(), null);
  assert.equal(h.state().count, 0);
  assert.throws(() => h.record(snapshot(1)), /reset/);
  const input = snapshot(1), resetResult = h.reset(input, "Import");
  input.vault = "mutated input"; resetResult.filename = "mutated result";
  assert.deepEqual(h.current(), snapshot(1), "reset copies its input and result");
  assert.equal(h.record(snapshot(2), {label:"Caps"}), true);
  assert.equal(h.state().undoLabel, "Caps");
  assert.equal(h.state().currentLabel, "Caps");
  assert.deepEqual(h.undo(), snapshot(1));
  assert.equal(h.state().redoLabel, "Caps");
  const redoResult = h.redo(); redoResult.vault = "mutated redo";
  const currentResult = h.current(); currentResult.filename = "mutated current";
  const originalResult = h.original(); originalResult.vault = "mutated original";
  const stateResult = h.state(); stateResult.labels.push("mutated labels");
  assert.deepEqual(h.current(), snapshot(2));
  assert.deepEqual(h.original(), snapshot(1));
  assert.deepEqual(h.state().labels, ["Import", "Caps"]);
  h.undo();
  assert.equal(h.record({filename:"Vault4.sav", vault:'{"caps":1}'}, {label:"No change"}), false, "map key order alone is not an edit");
  assert.equal(h.state().canRedo, true, "ignored no-op preserves redo");
  h.record(snapshot(3), {label:"New branch"});
  assert.equal(h.state().canRedo, false);
  assert.equal(h.redo(), null);
  assert.deepEqual(h.state().labels, ["Import", "New branch"]);
  assert.equal(h.state().bytes, size(snapshot(1), "Import") + size(snapshot(3), "New branch"));
  const before = h.current(), beforeState = h.state();
  assert.throws(() => h.record({vault:1}), /string data properties/);
  assert.throws(() => h.reset(snapshot(8), 8), /labels must be strings/);
  assert.deepEqual(h.current(), before, "failed records/resets are atomic");
  assert.deepEqual(h.state(), beforeState);
  assert.deepEqual(h.original(), snapshot(1));
}

{
  const h = historyAPI.create(); h.reset(snapshot(0), "Import");
  h.record(snapshot(1), {label:"Caps 1", mergeKey:"caps"});
  h.record(snapshot(2), {label:"Caps 2", mergeKey:"caps"});
  assert.equal(h.state().count, 2, "only explicitly related adjacent edits coalesce");
  assert.deepEqual(h.undo(), snapshot(0));
  assert.deepEqual(h.redo(), snapshot(2));
  h.record(snapshot(3), {label:"Caps after redo", mergeKey:"caps"});
  assert.equal(h.state().count, 3, "traversed entries cannot be overwritten by coalescing");
  assert.deepEqual(h.undo(), snapshot(2));
  h.record(snapshot(4), {label:"Caps after undo", mergeKey:"caps"});
  assert.deepEqual(h.state().labels, ["Import", "Caps 2", "Caps after undo"]);
  h.record(snapshot(5), {label:"Command"});
  h.record(snapshot(6), {label:"Caps again", mergeKey:"caps"});
  assert.equal(h.state().count, 5, "commands do not merge with field edits");
  h.record(snapshot(7), {label:"Another command"});
  h.record(snapshot(8), {label:"Another command"});
  assert.equal(h.state().count, 7, "identical command labels do not imply coalescing");
  h.reset(snapshot(0), "Import");
  h.record(snapshot(1), {label:"Typing", mergeKey:"field"});
  h.record(snapshot(0), {label:"Typing", mergeKey:"field"});
  assert.equal(h.state().count, 1, "a coalesced round trip leaves no redundant undo step");
  assert.equal(h.state().bytes, size(snapshot(0), "Import"));
  assert.equal(h.state().canUndo, false);
  // Restore-original is an ordinary undoable action, not a reset.
  h.record(snapshot(9), {label:"Change"});
  h.record(h.original(), {label:"Restore original"});
  assert.deepEqual(h.current(), snapshot(0));
  assert.deepEqual(h.undo(), snapshot(9));
}

{
  const h = historyAPI.create({maxEntries:3}); h.reset(snapshot(0), "Original");
  for (let n = 1; n <= 4; n++) h.record(snapshot(n), {label:"Edit " + n});
  assert.equal(h.state().count, 3);
  assert.equal(h.state().trimmed, 2);
  assert.deepEqual(h.state().labels, ["Edit 2", "Edit 3", "Edit 4"]);
  assert.deepEqual(h.undo(), snapshot(3));
  assert.deepEqual(h.undo(), snapshot(2));
  assert.equal(h.undo(), null);
  assert.deepEqual(h.original(), snapshot(0), "original survives undo-history trimming");
  h.reset(snapshot(8)); assert.equal(h.state().trimmed, 0);
  const a = {vault:'{"name":"A"}'}, b = {vault:'{"name":"Café"}'}, c = {vault:'{"name":"☢😀"}'};
  const budget = size(b, "β") + size(c, "🙂");
  const limited = historyAPI.create({maxEntries:10, maxBytes:budget});
  limited.reset(a, "A"); limited.record(b, {label:"β"}); limited.record(c, {label:"🙂"});
  assert.equal(limited.state().count, 2);
  assert.equal(limited.state().bytes, budget, "UTF-8 budget includes non-ASCII values and labels");
  assert.equal(limited.state().overBudget, false);
  assert.deepEqual(limited.undo(), b, "newest undo retained when the pair fits");
  assert.deepEqual(limited.original(), a);
  const huge = {vault:"x".repeat(1000)}, tiny = historyAPI.create({maxEntries:1, maxBytes:40});
  tiny.reset(a, "A"); tiny.record(huge, {label:"Huge"});
  assert.equal(tiny.state().count, 1);
  assert.equal(tiny.state().canUndo, false);
  assert.equal(tiny.state().overBudget, true, "oversized current snapshot is retained and disclosed");
  assert.deepEqual(tiny.current(), huge);
  assert.deepEqual(tiny.original(), a);
  assert.equal(tiny.state().originalBytes, Buffer.byteLength(JSON.stringify(a)));
  tiny.record(a, {label:"A"});
  assert.equal(tiny.state().overBudget, false);
  assert.equal(tiny.state().bytes, size(a, "A"));
}

{
  const exact = '{"ticks":638987654321012345,"decimal":0.123456789012345678901,"array":[9007199254740993,-0],"unknown":{"value":"retained"}}';
  const initial = {vault:exact, profile:'{"currentItems":0}', flags:'{"season":"Synthetic"}'};
  const h = historyAPI.create(); h.reset(initial, "Import matching set");
  const changed = {vault:exact, profile:'{"currentItems":49}'};
  h.record(changed, {label:"Companion edit and clear flags"});
  changed.vault = "mutated source";
  assert.equal(h.current().vault, exact);
  assert.equal(Object.hasOwn(h.current(), "flags"), false);
  assert.deepEqual(h.undo(), initial, "mixed named snapshots undo together");
  assert.equal(h.redo().profile, '{"currentItems":49}');
  const unusual = Object.create(null);
  unusual.__proto__ = "ordinary snapshot name";
  unusual.constructor = "also ordinary";
  h.reset(unusual);
  assert.equal(Object.getPrototypeOf(h.current()), Object.prototype);
  assert.equal(h.current().__proto__, "ordinary snapshot name");
  assert.equal(h.current().constructor, "also ordinary");
  assert.equal({}.polluted, undefined);
  let accessed = false;
  const getter = Object.defineProperty({}, "vault", {enumerable:true, get() { accessed = true; return exact; }});
  assert.throws(() => h.record(getter), /string data properties/);
  assert.equal(accessed, false, "snapshot copying does not invoke accessors");
  assert.throws(() => h.record(Object.create({vault:exact})), /plain objects/);
  assert.throws(() => h.record({vault:exact}, {mergeKey:7}), /merge keys/);
  assert.throws(() => historyAPI.create({maxEntries:0}), /maxEntries/);
  assert.throws(() => historyAPI.create({maxBytes:Infinity}), /maxBytes/);
}

{
  const before = '{"large":9007199254740993,"decimal":0.123456789012345678901,"exponent":1e+3,"zero":-0,"unknown":{"html":"<script>not code</script>"}}';
  const after = '{"large":9007199254740992,"decimal":0.123456789012345678902,"exponent":1000,"zero":0,"unknown":{"html":"<script>not code</script>"}}';
  const result = historyAPI.diff(before, after);
  assert.equal(result.total, 4, "different exact tokens are visible even when Number rounds identically");
  assert.equal(result.truncated, false);
  assert.deepEqual(result.rows.map(row => row.path), ["/large", "/decimal", "/exponent", "/zero"]);
  assert.deepEqual(result.rows.map(row => row.before.value), ["9007199254740993", "0.123456789012345678901", "1e+3", "-0"]);
  assert.deepEqual(result.rows.map(row => row.after.value), ["9007199254740992", "0.123456789012345678902", "1000", "0"]);
  assert.ok(result.rows.every(row => row.before.type === "number" && row.after.type === "number" && row.type === "changed"));
  assert.equal(historyAPI.diff(before, before).total, 0);
  const scalar = historyAPI.diff("9007199254740993", "9007199254740995").rows[0];
  assert.equal(scalar.path, "");
  assert.equal(scalar.before.text, "9007199254740993");
  assert.equal(scalar.after.text, "9007199254740995", "exact numeric scalar roots get parent metadata");
  const type = historyAPI.diff('{"n":9007199254740993}', '{"n":"9007199254740993"}').rows[0];
  assert.equal(type.before.type, "number"); assert.equal(type.after.type, "string");
  assert.equal(type.before.text, "9007199254740993"); assert.equal(type.after.text, '"9007199254740993"');
  const tokens = codec.parse(before);
  assert.equal(codec.numberToken(tokens, "decimal"), "0.123456789012345678901");
  assert.throws(() => codec.numberToken(tokens, "unknown"), /numeric JSON property/);
  assert.throws(() => codec.numberToken(tokens, "absent"), /numeric JSON property/);
  assert.equal(codec.stringify(tokens), before, "number token access is read-only");
  tokens.large = 9007199254740996;
  assert.throws(() => codec.numberToken(tokens, "large"), /Unsafe integer/);
}

{
  const result = historyAPI.diff('{"keep":null,"gone":null}', '{"keep":null,"added":null}');
  assert.equal(result.total, 2);
  assert.deepEqual(result.rows.map(row => [row.path, row.type, row.before.type, row.after.type]), [
    ["/gone", "removed", "null", "missing"], ["/added", "added", "missing", "null"]
  ]);
  assert.equal(result.rows[0].before.text, "null"); assert.equal(result.rows[0].after.text, "(missing)");
  assert.equal(historyAPI.diff(undefined, "null").rows[0].type, "added");
  assert.equal(historyAPI.diff("null", undefined).rows[0].type, "removed");
  assert.equal(historyAPI.diff(undefined, undefined).total, 0);
  const added = historyAPI.diff("{}", '{"a/b":{"~x":1},"":true,"__proto__":{"polluted":true},"constructor":"<img src=x>"}');
  assert.deepEqual(added.rows.map(row => row.path), ["/a~1b/~0x", "/", "/__proto__/polluted", "/constructor"]);
  assert.equal(added.rows[3].after.value, "<img src=x>", "strings are data, not generated markup");
  assert.equal({}.polluted, undefined);
  const replace = historyAPI.diff('{"node":{"n":9007199254740993}}', '{"node":false}');
  assert.equal(replace.total, 1, "different node types are one atomic replacement");
  assert.equal(replace.rows[0].before.type, "object");
  assert.equal(replace.rows[0].before.value, '{"n":9007199254740993}');
  assert.equal(replace.rows[0].after.type, "boolean");
  assert.equal(historyAPI.diff('{"a":1,"b":null}', ' { "b":null, "a":1 } ').total, 0, "object order/whitespace is not a value change");
  assert.equal(historyAPI.diff('"a"', '"\\u0061"').total, 0);
}

{
  const primitive = historyAPI.diff('[9007199254740993,0.123456789012345678901,-0]', '[0.123456789012345678901,9007199254740993,-0]');
  assert.equal(primitive.total, 2);
  assert.deepEqual(primitive.rows.map(row => row.path), ["/0", "/1"]);
  assert.equal(primitive.rows[0].before.value, "9007199254740993");
  assert.equal(primitive.rows[0].after.value, "0.123456789012345678901");
  const reordered = historyAPI.diff('[{"id":1,"name":"A"},{"id":2,"name":"B"}]', '[{"id":2,"name":"B"},{"id":1,"name":"A"}]');
  assert.equal(reordered.total, 4);
  assert.deepEqual(reordered.rows.map(row => row.path), ["/0/id", "/0/name", "/1/id", "/1/name"]);
  assert.ok(reordered.rows.every(row => row.type === "changed"), "array positions do not imply item identity or moves");
  const added = historyAPI.diff("[]", '[{"id":1,"data":{"score":2}},[]]');
  assert.equal(added.total, 3);
  assert.deepEqual(added.rows.map(row => row.path), ["/0/id", "/0/data/score", "/1"]);
  assert.equal(added.rows[2].after.type, "array"); assert.equal(added.rows[2].after.value, "[]");
  assert.equal(historyAPI.diff('[{"id":1,"data":{"score":2}},[]]', "[]").total, 3);
  const empty = historyAPI.diff("{}", '{"emptyObject":{},"emptyArray":[]}');
  assert.equal(empty.total, 2, "empty container additions are visible");
  assert.equal(historyAPI.diff("{}", "[]").total, 1);
  const bounded = historyAPI.diff('{"a":1,"b":2,"c":3}', '{"a":4,"b":5,"c":6,"d":7}', {limit:2});
  assert.equal(bounded.total, 4); assert.equal(bounded.rows.length, 2); assert.equal(bounded.truncated, true);
  const none = historyAPI.diff("[1,2,3]", "[4,5,6]", {limit:0});
  assert.equal(none.total, 3); assert.equal(none.rows.length, 0); assert.equal(none.truncated, true);
  assert.throws(() => historyAPI.diff("{}", "{}", {limit:-1}), /Diff limit/);
  assert.throws(() => historyAPI.diff("{}", null), /Expected JSON text/);
  for (const invalid of ['1,"extra":2', '1,"value":2', '[1,]', '{"n":1,"n":2}', '1e999', '']) {
    assert.throws(() => historyAPI.diff(invalid, "{}"), "invalid JSON must not pass through scalar wrapping");
  }
}

console.log("PASS: isolated exact snapshots, explicit coalescing, branching undo/redo, count/byte limits, retained originals and bounded typed JSON diffs with exact numeric tokens");
