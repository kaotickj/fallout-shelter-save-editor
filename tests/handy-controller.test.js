"use strict";
// Controller-contract tests with the real exact codec and history engine.
// Synthetic operation/session adapters isolate selection and stale-plan guards;
// game schema and transaction implementations have their own regression suites.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function harness(options = {}) {
  const watches = [], events = {}, calls = [], focused = [], unset = Symbol("unwatched");
  let controller;
  const context = vm.createContext({app:{controller(name, callback) {
    assert.equal(name, "handyController"); controller = callback;
  }}});
  if (!options.noDocument) context.document = {getElementById(id) {
    assert.equal(id, "handy-status");
    return {focus() { focused.push(id); }};
  }};
  ["js/save-json.js", "js/edit-history.js", "js/handy-controller.js"].forEach(file => vm.runInContext(read(file), context, {filename:file}));
  const codec = context.saveJSON;
  const source = '{"appVersion":" 2.7.0","dwellers":{"actors":[' +
    '{"serializeId":1,"name":"Synthetic Handy A","syntheticType":"MrHandy","state":"assigned","health":100,"unknown":{"ticks":638987654321012345}},' +
    '{"serializeId":2,"name":"Synthetic Handy B","syntheticType":"MrHandy","state":"assigned","health":90,"unknown":{"ticks":638987654321012301}}],' +
    '"dwellers":[{"serializeId":1,"name":"Unrelated resident"}],"mrhId":9},' +
    '"vault":{"rooms":[{"deserializeID":10,"row":2,"mrHandyList":[1,2]}],"storage":{"resources":{"Nuka":111}},"LunchBoxesByType":[1],"LunchBoxesCount":1},' +
    '"unknown":{"exact":9007199254740993,"fraction":0.123456789012345678901}}';
  const scope = {
    save:codec.parse(source), other:{}, session:{loading:false, error:"", files:[{role:"vault", name:"Synthetic.sav"}, {role:"profile", name:"spd.dat"}]},
    $watch(expression, callback) { watches.push({expression, callback, last:unset}); },
    $on(name, callback) { (events[name] ||= []).push(callback); }
  };
  const history = context.editHistory.create();
  history.reset({vault:codec.stringify(scope.save)});
  function summary(actor, index) { return {index, id:actor.serializeId, name:actor.name, variant:actor.syntheticType, health:actor.health}; }
  const operations = context.handyOps = {
    inspect(save, index) {
      if (options.inspectError) throw Error(options.inspectError);
      const actor = save.dwellers.actors[index];
      if (!actor) return {selected:false, eligible:false, actor:null, state:"", room:null, issues:[], references:[]};
      const eligible = actor.syntheticType === "MrHandy" && actor.state === "assigned";
      return {selected:true, eligible, actor:summary(actor, index), state:actor.state,
        room:{index:0, id:10, row:2},
        issues:eligible ? [] : [{code:"unsupported", message:"Synthetic actor state is unsupported.", path:"/dwellers/actors/" + index}],
        references:[{kind:"room", path:"/vault/rooms/0/mrHandyList", description:"Room 10"}]};
    },
    prepareDelete(save, index) {
      const inspected = this.inspect(save, index);
      if (!inspected.eligible) throw Error("Synthetic operation rejected unsupported actor.");
      const before = codec.stringify(save), next = codec.parse(before);
      next.dwellers.actors.splice(index, 1);
      next.vault.rooms[0].mrHandyList = next.vault.rooms[0].mrHandyList.filter(id => id !== inspected.actor.id);
      return {before:options.badBefore ? "{}" : before, after:codec.stringify(next), actor:inspected.actor,
        state:inspected.state, room:inspected.room,
        changes:[{kind:"actor", path:"/dwellers/actors/" + index, description:"Remove selected actor"}, {kind:"room", path:"/vault/rooms/0/mrHandyList", description:"Remove selected actor's room reference"}],
        counts:{actors:1, roomReferences:1}};
    }
  };
  scope.sessionApplyTransaction = function (before, after, label) {
    calls.push({before, after, label});
    if (options.transactionError) throw Error(options.transactionError);
    assert.equal(codec.stringify(scope.save), before, "Controller must pass the current exact base");
    assert.equal(scope.session.loading, false);
    history.record({vault:after}, {label});
    scope.save = codec.parse(after); scope.other = {};
  };
  function digest() {
    for (let pass = 0; pass < 15; pass++) {
      let changed = false;
      for (const watch of watches) {
        const value = typeof watch.expression === "function" ? watch.expression() :
          watch.expression.split(".").reduce((object, key) => object && object[key], scope);
        if (!Object.is(watch.last, value)) {
          const previous = watch.last; watch.last = value; changed = true;
          watch.callback(value, previous === unset ? value : previous);
        }
      }
      if (!changed) return;
    }
    throw Error("Handy controller watches did not settle.");
  }
  function event(name, value) { (events[name] || []).forEach(callback => callback({name}, value)); }
  function select(index, settle = true) { scope.other = scope.save.dwellers.actors[index] || {}; if (settle) digest(); }
  function current() { return codec.stringify(scope.save); }
  controller(scope); digest();
  return {scope, codec, context, operations, history, calls, focused, digest, event, select, current};
}

{
  const h = harness(), before = h.current();
  assert.equal(h.scope.handy.canPrepare, false);
  assert.equal(h.scope.handy.prepare(), false);
  assert.equal(h.scope.handy.preview, null);
  h.select(0);
  const actor = h.scope.other;
  assert.equal(h.scope.handy.inspection.actor.id, 1);
  assert.equal(h.scope.handy.canPrepare, true);
  assert.equal(h.scope.handy.prepare(), true);
  assert.equal(h.scope.handy.canApply, true);
  assert.equal(h.current(), before, "Preview must not mutate any source value");
  assert.equal(h.scope.other, actor, "Selection remains the actual saved actor");
  assert.notEqual(h.scope.handy.preview.actor, actor, "Only an independent presentation summary is exposed");
  assert.equal(Object.hasOwn(h.scope.handy.preview, "before"), false);
  assert.equal(Object.hasOwn(h.scope.handy.preview, "after"), false);
  h.scope.handy.cancel();
  assert.equal(h.current(), before);
  assert.equal(h.calls.length, 0);
  assert.equal(h.scope.handy.preview, null);
  assert.equal(h.scope.handy.canApply, false);
  assert.deepEqual(h.focused, [], "Preview cancellation must not steal focus");
  // A lookalike object is not a selected actor from the current save.
  h.scope.other = h.codec.parse(h.codec.stringify(actor)); h.digest();
  assert.equal(h.scope.handy.inspection.selected, false);
  assert.equal(h.scope.handy.prepare(), false);
  assert.equal(h.current(), before);
}

{
  const h = harness(); h.select(0);
  const before = h.current(), expected = h.operations.prepareDelete(h.scope.save, 0).after;
  assert.equal(h.scope.handy.prepare(), true);
  // UI-facing data cannot change the private transaction or its identity.
  h.scope.handy.preview.actor.name = "Forged preview name";
  h.scope.handy.preview.after = "{}";
  h.scope.handy.preview.changes.length = 0;
  assert.equal(h.scope.handy.apply(), true);
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].before, before);
  assert.equal(h.calls[0].after, expected);
  assert.equal(h.calls[0].label, "Delete Synthetic Handy A (ID 1)");
  assert.equal(h.current(), expected);
  assert.deepEqual(h.focused, ["handy-status"], "Successful deletion moves focus to its persistent result");
  assert.equal(h.scope.save.dwellers.actors.length, 1);
  assert.equal(h.scope.save.dwellers.actors[0].serializeId, 2);
  assert.equal(h.scope.save.dwellers.dwellers[0].serializeId, 1, "Unrelated dweller namespace remains unchanged");
  assert.equal(h.scope.save.dwellers.mrhId, 9);
  assert.equal(h.scope.save.vault.LunchBoxesCount, 1);
  h.digest();
  assert.match(h.scope.handy.status, /^\[DELETED\].*Synthetic Handy A/);
  assert.equal(h.scope.handy.preview, null);
  assert.equal(h.scope.handy.canPrepare, false);
  assert.equal(h.scope.handy.canApply, false);
  assert.equal(h.history.state().count, 2, "One apply requests one transaction/history entry");
  const undone = h.history.undo().vault;
  assert.equal(undone, before);
  h.scope.save = h.codec.parse(undone); h.scope.other = {}; h.digest();
  assert.equal(h.scope.save.dwellers.actors.length, 2);
  assert.doesNotMatch(h.scope.handy.status, /^\[DELETED\]/, "Root Undo must clear the previous deletion result");
  const redone = h.history.redo().vault;
  assert.equal(redone, expected);
  h.scope.save = h.codec.parse(redone); h.scope.other = {}; h.digest();
  assert.equal(h.scope.save.dwellers.actors.length, 1);
  assert.doesNotMatch(h.scope.handy.status, /^\[DELETED\]/, "Redo does not resurrect a stale controller success message");
  for (const token of ["9007199254740993", "0.123456789012345678901", "638987654321012301"]) assert.ok(h.current().includes(token));
  assert.equal(h.scope.handy.apply(), false, "A second click cannot reuse the applied plan");
  assert.equal(h.calls.length, 1);
  h.digest();
  assert.match(h.scope.handy.status, /^\[BLOCKED\]/, "Failed apply must not reuse the previous success status");
}

for (const [label, change] of [
  ["unrelated vault edit", h => { h.scope.save.vault.storage.resources.Nuka = 222; h.digest(); }],
  ["new file selection", h => { h.event("session:input-start", "vault"); }],
  ["companion context change", h => { h.scope.session.files = [{role:"vault", name:"Synthetic.sav"}]; h.digest(); }]
]) {
  const h = harness(); h.select(0); h.scope.handy.prepare(); h.scope.handy.apply(); h.digest();
  assert.match(h.scope.handy.status, /^\[DELETED\]/);
  change(h);
  assert.doesNotMatch(h.scope.handy.status, /^\[DELETED\]/, label + ": clear the previous result without requiring a new selection");
  assert.equal(h.calls.length, 1);
}

for (const [label, mutate] of [
  ["another field", h => { h.scope.save.vault.storage.resources.Nuka = 222; }],
  ["selected actor state", h => { h.scope.other.state = "unsupported"; }],
  ["selection identity", h => { h.select(1, false); }],
  ["actor position", h => { h.scope.save.dwellers.actors.reverse(); }],
  ["companion context", h => { h.scope.session.files = [{role:"vault", name:"Synthetic.sav"}]; }],
  ["precise token with the same rounded number", h => {
    const numeric = h.scope.save.unknown.exact;
    h.codec.setInteger(h.scope.save.unknown, "exact", 9007199254740992n);
    assert.equal(h.scope.save.unknown.exact, numeric);
  }]
]) {
  const h = harness(); h.select(0); assert.equal(h.scope.handy.prepare(), true);
  mutate(h); const beforeApply = h.current();
  // Deliberately do not digest. The click handler must check current inputs itself.
  assert.equal(h.scope.handy.apply(), false, label);
  assert.equal(h.calls.length, 0, label + ": no transaction with a stale plan");
  assert.deepEqual(h.focused, [], label + ": blocked deletion must not move focus");
  assert.equal(h.current(), beforeApply, label + ": rejection preserves the intervening edit");
  assert.equal(h.scope.handy.preview, null);
  assert.match(h.scope.handy.status, /Prepare a new deletion preview/);
}

{
  const h = harness(); h.select(0); h.scope.handy.prepare();
  h.scope.save.vault.storage.resources.Nuka = 222; h.digest();
  assert.equal(h.scope.handy.preview, null, "An observed source change clears the preview");
  assert.equal(h.scope.handy.canApply, false);
  h.scope.handy.prepare(); h.select(1);
  assert.equal(h.scope.handy.preview, null, "A new selected record clears the old preview");
  assert.equal(h.scope.handy.inspection.actor.id, 2);
  h.scope.handy.prepare();
  h.scope.session.loading = true; h.event("session:input-start", "profile");
  assert.equal(h.scope.handy.preview, null, "Input-start invalidation is synchronous");
  assert.equal(h.scope.handy.canPrepare, false);
  assert.equal(h.scope.handy.prepare(), false);
  assert.equal(h.scope.handy.apply(), false);
  assert.equal(h.calls.length, 0);
  h.scope.session.loading = false; h.digest();
  assert.equal(h.scope.handy.canPrepare, true);
  assert.equal(h.scope.handy.prepare(), true);
  h.scope.session.error = "Synthetic invalid intermediate value"; h.digest();
  assert.equal(h.scope.handy.canPrepare, false);
  assert.equal(h.scope.handy.preview, null);
  assert.equal(h.scope.handy.apply(), false);
}

{
  const h = harness({transactionError:"The history budget cannot retain this deletion's undo state."});
  h.select(0); const before = h.current();
  assert.equal(h.scope.handy.prepare(), true);
  assert.equal(h.scope.handy.apply(), false);
  assert.equal(h.calls.length, 1);
  assert.equal(h.current(), before);
  assert.equal(h.history.state().count, 1);
  assert.equal(h.scope.handy.preview, null);
  assert.match(h.scope.handy.status, /history budget/);
}

for (const options of [{badBefore:true}, {inspectError:"Synthetic schema cannot be inspected."}]) {
  const h = harness(options); h.select(0); const before = h.current();
  assert.equal(h.scope.handy.prepare(), false);
  assert.equal(h.scope.handy.preview, null);
  assert.equal(h.calls.length, 0);
  assert.equal(h.current(), before);
}

{
  const h = harness(); h.select(0);
  h.scope.other.syntheticType = "Unknown actor"; h.digest();
  assert.equal(h.scope.handy.canPrepare, false);
  assert.equal(h.scope.handy.prepare(), false);
  h.scope.other.syntheticType = "MrHandy";
  delete h.scope.sessionApplyTransaction; h.digest();
  assert.equal(h.scope.handy.prepare(), false);
  assert.match(h.scope.handy.status, /Undoable vault transactions are unavailable/);
}

{
  const h = harness(); h.select(0); h.scope.handy.prepare();
  h.event("$destroy");
  assert.equal(h.scope.handy.preview, null);
  assert.equal(h.scope.handy.prepare(), false);
  assert.equal(h.scope.handy.apply(), false);
  assert.equal(h.calls.length, 0);
}

{
  const h = harness({noDocument:true}); h.select(0); h.scope.handy.prepare();
  assert.equal(h.scope.handy.apply(), true, "Controller contract also works without a browser DOM");
  assert.equal(h.calls.length, 1);
}

console.log("PASS: actor identity, immutable preparation, private transaction payloads, pre-digest stale guards, companion invalidation, blocked session states and one deletion transaction");
