"use strict";
// Public-preset and synthetic records only. No private saves or upstream code.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname, ".."), read = name => fs.readFileSync(path.join(root, name), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const ops = new Function("saveJSON", read("js/handy-ops.js") + "\nreturn handyOps;")(codec);

function equipment() {
  return {storage:{resources:{Nuka:0, Water:0, MrHandy:0, FutureResource:0}, bonus:{Nuka:0}},
    inventory:{items:[]}, dwellers:[], mrHandyList:[], questClues:[], collectedThemes:{themeList:[]}};
}
function actor(id, room) {
  return {characterType:2, actorDataId:null, serializeId:id, name:"Synthetic ☢ Handy", canCollect:true,
    willGoToWasteland:false, equipment:equipment(), health:100, death:false, savedRoom:room, MrHandyVariantID:"MrHandy"};
}
function fixture() {
  const save = codec.parse(read("presets/NewSave.json"));
  save.appVersion = " 2.7.0 "; save.seasonId = "SyntheticSeason";
  // Actor and dweller IDs deliberately overlap, including the waiting dwellers.
  save.dwellers.actors = [actor(1, 4), actor(6, 5)]; save.dwellers.mrhId = 7;
  save.vault.rooms[3].mrHandyList = [1]; save.vault.rooms[4].mrHandyList = [6];
  save.vault.wasteland.teams = [{teamIndex:1, actors:[], dwellers:[1], teamEquipment:equipment()}];
  save.taskMgr.tasks = [{id:1, dweller:1, payload:{unknown:true}}];
  save.syntheticUnknown = codec.parse('{"sameNumericId":1,"large":9007199254740993,"fraction":0.12345678901234567890123456789,"numbers":[9007199254740995,1.000000000000000001,-0],"quest":{"id":1},"text":"Café 测试 😀"}');
  save.completedQuestDataManager = {completedQuests:["SyntheticQuest"], unknown:1};
  save.seasonEventData = {currentEvent:1, claimedEvents:[]};
  codec.setInteger(save.timeMgr, "timeSaveDate", 638987654321012345n);
  return codec.parse(codec.stringify(save));
}
function clone(value) { return codec.parse(codec.stringify(value)); }
function changeActorToken(save, from, to) {
  save.dwellers.actors[0] = codec.parse(codec.stringify(save.dwellers.actors[0]).replace(from, to));
}
function blocked(mutator, code, index = 0) {
  const save = fixture(); mutator(save);
  const before = codec.stringify(save), view = ops.inspect(save, index);
  assert.equal(view.eligible, false, "expected rejection: " + code);
  assert.ok(view.issues.some(issue => issue.code === code), JSON.stringify(view.issues));
  assert.throws(() => ops.prepareDelete(save, index), /.+/);
  assert.equal(codec.stringify(save), before, "blocked operation never mutates its source: " + code);
  return view;
}

{
  const save = fixture(), before = codec.stringify(save), view = ops.inspect(save, 0);
  assert.equal(view.selected, true); assert.equal(view.eligible, true, JSON.stringify(view.issues));
  assert.equal(view.state, "Assigned");
  assert.deepEqual(view.actor, {index:0, id:1, name:"Synthetic ☢ Handy", variant:"MrHandy", health:100});
  assert.deepEqual(view.room, {index:3, id:4, row:1});
  assert.deepEqual(view.references, [{kind:"room", path:"/vault/rooms/3/mrHandyList/0", description:"Assigned robot reference in this room."}]);
  assert.equal(codec.stringify(save), before, "inspection is read-only");
  const plan = ops.prepareDelete(save, 0), expected = clone(save);
  expected.dwellers.actors = [expected.dwellers.actors[1]];
  expected.vault.rooms[3].mrHandyList = [];
  assert.equal(plan.before, before); assert.equal(plan.after, codec.stringify(expected));
  assert.deepEqual(plan.counts, {actors:1, roomReferences:1});
  assert.deepEqual(plan.changes.map(row => [row.kind, row.path]), [
    ["actor", "/dwellers/actors/0"], ["room-reference", "/vault/rooms/3/mrHandyList/0"]
  ]);
  assert.equal(codec.stringify(save), before, "successful preparation never edits the live save");
  const output = codec.parse(plan.after);
  for (const field of ["dwellers", "id", "mrhId"]) assert.equal(codec.stringify({value:output.dwellers[field]}), codec.stringify({value:save.dwellers[field]}), "preserve the separate dweller namespace and allocator " + field);
  for (const field of ["taskMgr", "completedQuestDataManager", "seasonEventData", "syntheticUnknown", "dwellerSpawner"])
    assert.equal(codec.stringify(output[field]), codec.stringify(save[field]), "preserve " + field);
  assert.equal(codec.stringify(output.vault.wasteland), codec.stringify(save.vault.wasteland), "global cycles, expedition records and team equipment stay unchanged");
  for (const token of ["9007199254740993", "0.12345678901234567890123456789", "[9007199254740995,1.000000000000000001,-0]", "638987654321012345"])
    assert.ok(plan.after.includes(token), "preserve exact imported token " + token);
  // Independently reconstruct the original from the serialized result.
  output.dwellers.actors.splice(0, 0, save.dwellers.actors[0]);
  output.vault.rooms[3].mrHandyList.splice(0, 0, 1);
  assert.equal(codec.stringify(output), before);
  plan.actor.name = "changed result"; plan.room.row = 999; plan.changes[0].path = "changed result";
  assert.equal(codec.stringify(save), before, "returned summaries do not share mutable save objects");
  const second = ops.prepareDelete(save, 1);
  assert.equal(codec.parse(second.after).dwellers.actors[0].serializeId, 1, "selection is by exact index and ID, not shared display name");
}

{
  const save = fixture();
  // A canonical edited array can contain other IDs. Keep their exact positions.
  save.vault.rooms[3].mrHandyList = [8, 1, 9];
  changeActorToken(save, '"health":100', '"health":100.000000000000000001');
  const before = codec.stringify(save), plan = ops.prepareDelete(save, 0), restored = codec.parse(plan.after);
  assert.deepEqual(restored.vault.rooms[3].mrHandyList, [8, 9]);
  restored.dwellers.actors.splice(0, 0, save.dwellers.actors[0]);
  restored.vault.rooms[3].mrHandyList.splice(1, 0, 1);
  assert.equal(codec.stringify(restored), before, "reconstruction retains numeric metadata inside the removed actor");
}

for (const version of [undefined, "2.5.0", "2.7.1", "2.8.0", 2.7, {valueOf:null, toString:null}])
  blocked(save => { save.appVersion = version; }, "unsupported-version");
for (const index of [-1, 2, 0.5, "0", NaN, null]) blocked(() => {}, "selection", index);
assert.equal(ops.inspect(null, 0).selected, false);
assert.equal(ops.inspect({}, 0).eligible, false);

blocked(save => { save.dwellers.actors[0].newLifecycleFlag = false; }, "actor-shape");
blocked(save => { delete save.dwellers.actors[0].canCollect; }, "actor-shape");
blocked(save => { save.dwellers.actors[0].FollowedID = -1; }, "actor-shape");
blocked(save => { save.dwellers.actors[0].$hashKey = "mistyped"; }, "actor-shape");
blocked(save => { save.dwellers.actors[0].canCollect = 1; }, "actor-fields");
blocked(save => { save.dwellers.actors[0].name = {}; }, "actor-fields");
for (const field of ["characterType", "actorDataId", "MrHandyVariantID"]) {
  blocked(save => { save.dwellers.actors[0][field] = field === "characterType" ? 5 : "SyntheticSpecial"; }, "actor-type");
}
assert.equal(blocked(save => { save.dwellers.actors[0].death = true; }, "actor-health").state, "Destroyed");
for (const health of [0, -1, null, "100"]) blocked(save => { save.dwellers.actors[0].health = health; }, "actor-health");
assert.equal(blocked(save => { save.dwellers.actors[0].willGoToWasteland = true; }, "actor-transit").state, "In transit");
blocked(save => { save.dwellers.actors[0].willGoToWasteland = 0; }, "actor-transit");

blocked(save => { save.dwellers.actors[1].serializeId = 1; }, "duplicate-actor-id");
// A legacy registry is additional game-loaded actor data, including when it
// duplicates the selected modern actor. This operation never rewrites it.
for (const legacyRegistry of [
  () => [],
  save => [clone(save.dwellers.actors[0])],
  save => [clone(save.dwellers.actors[1])],
  () => ({}),
  () => null,
  () => "unsupported registry"
]) {
  const view = blocked(save => { save.dwellers.mrHandys = legacyRegistry(save); }, "legacy-actor-registry");
  assert.ok(view.issues.some(issue => issue.code === "legacy-actor-registry" && issue.path === "/dwellers/mrHandys"));
}
for (const token of ["1e0", "1.0", "9007199254740993", "-0"])
  blocked(save => changeActorToken(save, '"serializeId":1', '"serializeId":' + token), "actor-id");
blocked(save => { save.dwellers.actors[0].serializeId = "1"; }, "actor-id");
blocked(save => { save.dwellers.actors[1].serializeId = null; }, "actor-id");
{
  const save = fixture(); save.dwellers.actors[0].serializeId = 0; save.vault.rooms[3].mrHandyList = [0];
  assert.equal(ops.inspect(save, 0).eligible, true, "canonical zero is a valid actor ID");
  assert.equal(ops.prepareDelete(save, 0).actor.id, 0);
}

blocked(save => { save.vault.rooms[3].mrHandyList = []; }, "room-reference-count");
blocked(save => { save.vault.rooms[2].mrHandyList = [1]; }, "room-reference-count");
blocked(save => { save.vault.rooms[3].mrHandyList = [1, 1]; }, "room-reference-count");
blocked(save => { save.vault.rooms[3].mrHandyList = {id:1}; }, "reference-shape");
blocked(save => { save.vault.rooms[3].mrHandyList = ["1"]; }, "reference-id");
blocked(save => { save.vault.rooms[3].mrHandyList = codec.parse("[1,6.0]"); }, "reference-id");
blocked(save => { save.vault.rooms[3].mrHandyList = codec.parse("[1.0]"); }, "reference-id");
blocked(save => { save.vault.rooms[0].deserializeID = 4; }, "duplicate-room-id");
blocked(save => { save.vault.rooms[3].deserializeID = "4"; }, "room-id");
blocked(save => { save.vault.rooms[3].row = -1; }, "room-row");
blocked(save => { save.vault.rooms[3].row = 1.5; }, "room-row");
blocked(save => { save.dwellers.actors[0].savedRoom = 5; }, "saved-room");
blocked(save => { save.dwellers.actors[0].savedRoom = -1; }, "saved-room");

assert.equal(blocked(save => { save.vault.wasteland.teams[0].actors = [1]; }, "expedition-reference").state, "In wasteland");
blocked(save => { delete save.vault.wasteland.teams; }, "team-list");
blocked(save => { save.vault.wasteland.teams[0].actors = {id:1}; }, "reference-shape");
blocked(save => { save.vault.wasteland.teams[0].actors = ["1"]; }, "reference-id");
for (const value of [1, [1]]) {
  const view = blocked(save => { save.vault.wasteland.teams[0].mrhandy = value; }, "other-reference");
  assert.equal(view.state, "In wasteland");
}
assert.equal(blocked(save => { save.dwellerSpawner.dwellersWaiting.push({charType:"MrHandy", serializeId:1}); }, "queue-reference").state, "Waiting at entrance");
blocked(save => { delete save.dwellerSpawner; }, "queue-list");
blocked(save => { save.dwellerSpawner.dwellersWaiting.push({charType:"Unknown", serializeId:1}); }, "queue-entry");
blocked(save => { save.dwellerSpawner.dwellersWaiting.push({charType:"MrHandy", serializeId:1, dwellerId:1}); }, "queue-entry");
blocked(save => { save.dwellerSpawner.dwellersWaiting.push({charType:"MrHandy", serializeId:"1"}); }, "queue-entry");

for (const target of [save => save.dwellers.dwellers[0], save => save.dwellers.actors[1], save => save.syntheticUnknown]) {
  for (const [field, value] of [["mrHandyList", [1]], ["mrhandy", 1], ["FollowedID", 1], ["actors", [1]]])
    blocked(save => { target(save).nested = {[field]:value}; }, "other-reference");
}
blocked(save => { save.dwellers.dwellers[0].equipment.unknown = {mrHandyList:[1]}; }, "other-reference");
blocked(save => { save.dwellers.actors[1].equipment.unknown = {mrhandy:[1]}; }, "other-reference");
blocked(save => { save.dwellers.actors[1].equipment.unknown = {actors:[1]}; }, "other-reference");
blocked(save => { save.syntheticUnknown.actors = {}; }, "reference-shape");
blocked(save => { save.syntheticUnknown.FollowedID = {}; }, "reference-shape");
blocked(save => { save.syntheticUnknown.FollowedID = []; }, "reference-shape");
{
  const view = blocked(save => { save["future/~field"] = {FollowedID:1}; }, "other-reference");
  assert.ok(view.references.some(reference => reference.path === "/future~1~0field/FollowedID"), "diagnostics escape JSON pointer keys");
}

blocked(save => { save.dwellers.actors[0].equipment.unknown = 0; }, "equipment-shape");
blocked(save => { save.dwellers.actors[0].equipment.storage.extra = {}; }, "equipment-shape");
blocked(save => { save.dwellers.actors[0].equipment.inventory.extra = []; }, "equipment-shape");
blocked(save => { save.dwellers.actors[0].equipment.collectedThemes.extra = false; }, "equipment-shape");
for (const collection of ["dwellers", "mrHandyList", "questClues"])
  blocked(save => { save.dwellers.actors[0].equipment[collection] = [6]; }, "equipment-nonempty");
blocked(save => { save.dwellers.actors[0].equipment.inventory.items = [{id:"TestJunk"}]; }, "equipment-nonempty");
blocked(save => { save.dwellers.actors[0].equipment.collectedThemes.themeList = [{id:"TestTheme"}]; }, "equipment-nonempty");
for (const value of [1, -1, "0", null, {}])
  blocked(save => { save.dwellers.actors[0].equipment.storage.resources.Nuka = value; }, "equipment-resources");
blocked(save => { save.dwellers.actors[0].equipment.storage.resources = codec.parse('{"Nuka":1e-999}'); }, "equipment-resources");
{
  const save = fixture();
  save.dwellers.actors[0].equipment.storage.resources = codec.parse('{"Nuka":-0,"FutureResource":0.000e+30}');
  assert.equal(ops.inspect(save, 0).eligible, true, "numeric zero is checked exactly, not by its notation or resource name");
  ops.prepareDelete(save, 0);
}

{
  const save = fixture();
  save.dwellers.actors[0].$$hashKey = "object:123";
  assert.equal(ops.inspect(save, 0).eligible, true, "Angular identity markers are not actor lifecycle fields");
  const imported = fixture();
  imported.dwellers.actors[0] = codec.parse(codec.stringify(imported.dwellers.actors[0]).replace(/}$/, () => ',"$$hashKey":"imported"}'));
  const before = codec.stringify(imported), plan = ops.prepareDelete(imported, 0);
  assert.ok(plan.before.includes('"$$hashKey":"imported"'));
  assert.equal(codec.stringify(imported), before, "an imported hash key is preserved in the original and reconstruction");
}

{
  const save = fixture(); save.syntheticUnknown.invalid = NaN;
  assert.equal(ops.inspect(save, 0).issues[0].code, "save-json");
  assert.throws(() => ops.prepareDelete(save, 0), /preserved exactly/);
  assert.ok(Number.isNaN(save.syntheticUnknown.invalid));
  delete save.syntheticUnknown.invalid; save.syntheticUnknown.circular = save;
  assert.equal(ops.inspect(save, 0).issues[0].code, "save-json");
  assert.throws(() => ops.prepareDelete(save, 0), /Circular/);
  assert.equal(save.syntheticUnknown.circular, save);
}

console.log("PASS: selected assigned Mr. Handy deletion, separate actor IDs, exact patch reconstruction, precision preservation and atomic unsupported-state/reference rejection");
