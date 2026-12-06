"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {scenario, codec} = require("./dweller-carry.test.js");
const travel = require("../js/wasteland-travel.js")(codec);
const starter = fs.readFileSync(path.join(__dirname, "..", "presets", "PlannerStarter.json"), "utf8");

function fixture() {
  const {save, id} = scenario(codec.parse(starter));
  const wasteland = save.vault.wasteland;
  wasteland.state.name = "Running";
  Object.assign(wasteland.teams[0], codec.parse(`{
    "returnTripDuration":0.00,"elapsedTimeAliveExploring":1201,"elapsedReturningTime":31,
    "isForceReturningToVault":false,"isSkippingTime":false,"questSucceeded":false,"questDone":false,
    "notificationID":-1,"notificationQuestArrivalID":-1,"logs":[]
  }`));
  return {save, id, team: wasteland.teams[0], other: wasteland.teams[1], dweller: save.dwellers.dwellers[0]};
}

function tests() {
  const {save, id} = fixture();
  const before = codec.stringify(save);
  assert.deepEqual(travel.inspect(save, id), {name: "Explorer Avery", action: "recall", seconds: 601, duration: 600.5});
  const recall = travel.prepare(save, id, "recall");
  const expected = codec.parse(before);
  const team = expected.vault.wasteland.teams[0];
  Object.assign(team, {status: "ReturningToVault", returnTripDuration: 600.5, elapsedReturningTime: 0});
  assert.equal(recall.before, before);
  assert.equal(recall.after, codec.stringify(expected), "recall changes only the native fields used by the recall action");
  assert.equal(codec.stringify(save), before, "the preview leaves the save unchanged");
  assert.deepEqual(recall.preview, {name: "Explorer Avery", action: "recall", seconds: 601});

  const returning = codec.parse(recall.after.replace('"returnTripDuration":600.5', '"returnTripDuration":600.500000000000004'));
  returning.dwellers.dwellers[0].equippedPet = {id: "NativeReturnPet", type: "Pet"};
  const returningTeam = returning.vault.wasteland.teams[0];
  returningTeam.isForceReturningToVault = true;
  returningTeam.notificationID = 17;
  const shorten = travel.prepare(returning, id, "shorten", 30);
  const shortened = codec.parse(shorten.before);
  shortened.vault.wasteland.teams[0].elapsedReturningTime = 571;
  assert.equal(shorten.after, codec.stringify(shortened), "return travel changes one native counter only");
  assert.equal(travel.inspect(shortened, id).seconds, 30, "fractional duration is rounded into whole game time");
  assert.equal(codec.numberToken(shortened.vault.wasteland.teams[0], "returnTripDuration"), "600.500000000000004");
  assert.equal(travel.prepare(returning, id, "shorten", 1).preview.seconds, 1);
  for (const value of [0, 1.5, 601, 602, "30"]) assert.throws(() => travel.prepare(returning, id, "shorten", value), /whole number/);
  assert.throws(() => travel.prepare(returning, id, "recall"), /action available/);
  returningTeam.elapsedReturningTime = 600;
  assert.throws(() => travel.prepare(returning, id, "shorten", 1), /about to arrive/);

  const failed = [
    [({save}) => { save.vault.VaultMode = "Survival"; }, /supports Normal/],
    [({save}) => { save.vault.emergencyData.active = true; }, /vault incident/],
    [({team}) => { team.status = "ReturnedToVault"; }, /exploring or returning/],
    [({team}) => { team.isSkippingTime = true; }, /quest or time skip/],
    [({team}) => { team.isDoingQuest = true; }, /quest or time skip/],
    [({team}) => { team.actors.push(1); }, /solo expedition/],
    [({team, other}) => { team.dwellers.push(other.dwellers[0]); }, /solo expedition/],
    [({team, other}) => { other.dwellers[0] = team.dwellers[0]; }, /one identifiable/],
    [({team}) => { team.dwellers[0] = String(team.dwellers[0]); }, /resident ID/],
    [({dweller}) => { dweller.health.healthValue = 0; }, /living explorer/],
    [({dweller}) => { dweller.equippedPet = {id: "NativeReturnPet"}; }, /pet-equipped/],
    [({team}) => { team.elapsedTimeAliveExploring = 0; }, /start exploring/],
    [({team}) => { team.elapsedReturningTime = 1.5; }, /unsupported travel/],
    [({save, id}) => { save.vault.rooms[0].dwellers.push(String(id)); }, /saved room/],
    [({save, id}) => { save.dwellerSpawner.dwellersWaiting.push({charType: "Dweller", dwellerId: id}); }, /entrance queue/],
    [({save, id}) => { save.vault.wasteland.cycles.find(cycle => cycle.cycleType === "Item").pendingCycles.push(id); }, /pending encounter/],
    [({save, id}) => { save.vault.wasteland.cycles.find(cycle => cycle.cycleType === "Junk").inProgress.push({team: String(id)}); }, /pending encounter/]
  ];
  for (const [change, message] of failed) {
    const fixtureData = fixture();
    change(fixtureData);
    const snapshot = codec.stringify(fixtureData.save);
    assert.throws(() => travel.prepare(fixtureData.save, fixtureData.id, "recall"), message);
    assert.equal(codec.stringify(fixtureData.save), snapshot);
  }
  console.log("Solo Wasteland recall, elapsed return, exact edits and blocked-state tests passed.");
}

if (require.main === module) tests();
module.exports = {codec, fixture};
