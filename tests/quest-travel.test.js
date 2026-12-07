"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {codec} = require("./dweller-carry.test.js");
const durations = require("../js/quest-travel-catalog.js");
const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const catalog = new Function(read("js/mission-catalog.js") + "\nreturn missionCatalog;")();
const travel = require("../js/quest-travel.js")(codec, durations, catalog);
const starter = read("presets/PlannerStarter.json");

function fixture() {
  const save = codec.parse(starter);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(row => row.dwellerId > 4);
  for (const dweller of save.dwellers.dwellers.slice(0, 4)) {
    Object.assign(dweller.experience, {currentLevel: 6, experienceValue: 40500});
    Object.assign(dweller.health, {lastLevelUpdated: 6, healthValue: 120, maxHealth: 120});
    dweller.equipedWeapon.id = "HuntingRifle";
  }
  const team = {
    teamType: "Quest", status: "GoingToQuest", actors: [], logs: [], questDone: false, questSucceeded: false,
    isDoingQuest: false, isSkippingTime: false, isForceReturningToVault: false,
    elapsedTimeAliveExploring: 300, elapsedReturningTime: 0, returnTripDuration: 0,
    questteamQuestSeed: 21, retryCount: 0, initialRadDamage: [0, 0],
    notificationID: -1, notificationQuestArrivalID: -1
  };
  const outboundId = 1731, returnId = 3479;
  const outbound = {...team, questteamRandomIdentifier: outboundId, questName: "MajorQuestline_01_Quest_01",
    teamIndex: 0, dwellers: [1, 2], teamEquipment: {storage: {resources: {Nuka: 0, StimPack: 3}}, inventory: {items: []}}};
  const returning = {...team, questteamRandomIdentifier: returnId, questName: "Standalone_51",
    teamIndex: 1, dwellers: [3, 4], status: "ReturningToVault", questDone: true, questSucceeded: true,
    elapsedTimeAliveExploring: 10800, elapsedReturningTime: 201, returnTripDuration: 1001.25,
    teamEquipment: {storage: {resources: {Nuka: 17}}, inventory: {items: [{id: "ToyCar", type: "Junk"}]}}};
  save.vault.wasteland.state.name = "Running";
  save.vault.wasteland.teams.push(outbound, returning);
  save.questTravelControl = codec.parse('{"exactNumber":9007199254740993,"futureSetting":true}');
  return {save, outboundId, returnId, outbound, returning};
}

function test() {
  const {save, outboundId, returnId} = fixture();
  const before = codec.stringify(save).replace('"returnTripDuration":1001.25', '"returnTripDuration":1001.2500000000000042');
  const original = codec.parse(before);
  assert.equal(durations.SecretAgentQuestline_01_Quest_01, 9900);
  assert.equal(durations.MajorQuestline_01_Quest_01, 1800);
  assert.ok(durations.Standalone_51 > 0);
  assert.deepEqual(travel.inspect(original, outboundId), {
    questId: "MajorQuestline_01_Quest_01", title: "The Path of Paula Plumbkin", memberIds: [1, 2], phase: "outbound", seconds: 1500
  });
  const outbound = travel.prepare(original, outboundId, 30);
  const expected = codec.parse(before);
  expected.vault.wasteland.teams[0].elapsedTimeAliveExploring = 1770;
  assert.equal(outbound.before, before);
  assert.equal(outbound.after, codec.stringify(expected), "outbound changes only the saved exploration counter");
  assert.equal(outbound.preview.beforeSeconds, 1500);
  assert.equal(outbound.preview.seconds, 30);

  assert.deepEqual(travel.inspect(original, returnId), {
    questId: "Standalone_51", title: "The De-Buggers", memberIds: [3, 4], phase: "return", seconds: 801
  });
  const returning = travel.prepare(original, returnId, 45);
  const expectedReturn = codec.parse(before);
  expectedReturn.vault.wasteland.teams[1].elapsedReturningTime = 957;
  assert.equal(returning.before, before);
  assert.equal(returning.after, codec.stringify(expectedReturn), "return changes only the saved return counter");
  assert.equal(codec.stringify(original), before, "both preview operations leave the source unchanged");
  assert.equal(travel.inspect(expectedReturn, returnId).seconds, 45);
  assert.equal(travel.prepare(original, returnId, 1).preview.seconds, 1);
  for (const value of [0, 1.5, 801, "45", Infinity]) {
    assert.throws(() => travel.prepare(original, returnId, value), /whole number/);
  }

  const completed = fixture();
  completed.save.questDataManager = {questDone: true, questSucceeded: true, futureRecord: {reward: "untouched"}};
  completed.save.questSetup = {seed: 21};
  completed.save.questDwellers = {dwellers: []};
  const withCompletedScene = travel.prepare(completed.save, returnId, 20);
  assert.deepEqual(codec.parse(withCompletedScene.after).questDataManager, completed.save.questDataManager,
    "completed outer-scene records are preserved on native return trips");
  const recalled = fixture();
  recalled.returning.questDone = false;
  recalled.returning.questSucceeded = false;
  assert.equal(travel.inspect(recalled.save, returnId).seconds, 801);

  const rejected = [
    [({save}) => { save.vault.VaultMode = "Survival"; }, /supports Normal/],
    [({save}) => { save.vault.emergencyData.active = true; }, /vault incident/],
    [({save}) => { save.questDataManager = {questDone: false}; }, /active quest scene/],
    [({save}) => { save.questDwellers = {}; }, /active quest scene/],
    [({save}) => { save.vault.wasteland.state.name = "Idle"; }, /Choose a quest team/],
    [({outbound}) => { outbound.status = "WaitingForQuest"; }, /must be traveling/],
    [({outbound}) => { outbound.status = "ReachedQuest"; }, /must be traveling/],
    [({outbound}) => { outbound.status = "ReturnedToVault"; }, /must be traveling/],
    [({outbound}) => { outbound.teamType = "Explore"; }, /outside a quest scene/],
    [({outbound}) => { outbound.isDoingQuest = true; }, /outside a quest scene/],
    [({outbound}) => { outbound.isSkippingTime = true; }, /outside a quest scene/],
    [({outbound}) => { outbound.actors.push(1); }, /ordinary quest team/],
    [({outbound}) => { outbound.questName = "UnverifiedQuest"; }, /verified Normal/],
    [({outbound}) => { outbound.questName = "TutorialQuest_01"; }, /verified Normal/],
    [({outbound}) => { outbound.questDone = true; }, /completion flags/],
    [({outbound}) => { outbound.dwellers.push(outbound.dwellers[0]); }, /distinct dwellers/],
    [({outbound}) => { outbound.elapsedTimeAliveExploring = 1799; }, /already about to arrive/],
    [({returning}) => { returning.isDoingQuest = true; }, /active quest scene/],
    [({outbound, returning}) => { returning.questteamRandomIdentifier = String(outbound.questteamRandomIdentifier); }, /identifiable team/],
    [({outbound, returning}) => { returning.dwellers.push(outbound.dwellers[0]); }, /another expedition/],
    [({save}) => { save.dwellers.dwellers.push({serializeId: "01"}); }, /living, supported dweller/],
    [({save}) => { save.dwellers.dwellers[0].health.healthValue = 0; }, /living, supported dweller/],
    [({save}) => { save.dwellerSpawner.dwellersWaiting.push({charType: "Dweller", dwellerId: "01"}); }, /entrance queue/],
    [({save}) => { save.vault.rooms[0].dwellers.push("01"); }, /room assignment/],
    [({save}) => { save.vault.wasteland.cycles.find(cycle => cycle.cycleType === "Item").pendingCycles.push(1); }, /pending encounter/],
    [({save}) => { save.vault.wasteland.cycles.find(cycle => cycle.cycleType === "Junk").inProgress.push({team: 2}); }, /pending encounter/]
  ];
  for (const [change, message] of rejected) {
    const rejectedFixture = fixture();
    change(rejectedFixture);
    const snapshot = codec.stringify(rejectedFixture.save);
    assert.throws(() => travel.prepare(rejectedFixture.save, outboundId, 10), message);
    assert.equal(codec.stringify(rejectedFixture.save), snapshot);
  }
  const disguisedTeamId = codec.parse(before.replace('"questteamRandomIdentifier":1731', '"questteamRandomIdentifier":1731.0'));
  assert.throws(() => travel.inspect(disguisedTeamId, outboundId), /identifiable team/);
  const badReturn = fixture();
  badReturn.returning.questSucceeded = false;
  assert.throws(() => travel.inspect(badReturn.save, returnId), /trip duration or quest outcome/);
  console.log("PASS: native quest travel counters, verified durations, exact data, and guarded quest-team states");
}

if (require.main === module) test();
module.exports = {codec, fixture};
