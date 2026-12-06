"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const ops = require("../js/daily-reward-ops.js")(codec, require("../js/vault-tasks.js")(codec));

function fixture() {
  const save = codec.parse(read("presets/PlannerStarter.json"));
  const report = save.taskMgr.tasks.find(task => task.id === save.ratingMgr.dayRatingId);
  const sampling = save.taskMgr.tasks.find(task => task.id === save.ratingMgr.sampleId);
  save.taskMgr.time = save.timeMgr.time = 100000.25;
  Object.assign(report, {startTime: 90000.25, endTime: 176400.25});
  Object.assign(sampling, {startTime: 98200.25, endTime: 101800.25});
  save.ratingMgr.ratings = [{rating: 81, time: 90000.25, collected: true}];
  save.ratingMgr.currentSamples = [78, 84];
  save.sampleExactToken = codec.parse('{"ticks":9007199254740993,"fraction":0.0000000000000000000009}');
  return {save, report, sampling};
}

function check() {
  const {save} = fixture();
  const inspect = ops.inspect(save);
  assert.deepEqual(inspect, {kind: "report", remaining: 76400, recorded: 1, pending: 0, reason: "", minimum: 1, maximum: 76399});
  const before = codec.stringify(save);
  const edited = ops.prepare(save, 1200);
  const expected = codec.parse(before);
  const task = expected.taskMgr.tasks.find(row => row.id === save.ratingMgr.dayRatingId);
  task.startTime = 14800;
  task.endTime = 101200;
  assert.equal(task.endTime - task.startTime, 86400, "load keeps the native 24-hour recurrence");
  assert.equal(edited.before, before);
  assert.equal(edited.after, codec.stringify(expected), "only the report callback endpoints change");
  assert.equal(codec.stringify(save), before, "preview preserves original bytes");
  assert.equal(ops.inspect(expected).remaining, 1200);
  assert.equal(ops.inspect(expected).recorded, 1);
  for (const invalid of [0, -1, NaN, 3.5, 76400, "1"]) assert.throws(() => ops.prepare(save, invalid), /whole number/);

  function blocked(change, reason) {
    const subject = fixture();
    change(subject);
    const original = codec.stringify(subject.save);
    assert.match(ops.inspect(subject.save).reason, reason);
    assert.throws(() => ops.prepare(subject.save, 1200), reason);
    assert.equal(codec.stringify(subject.save), original);
  }
  blocked(({save}) => { save.ratingMgr.ratings[0].collected = false; }, /Collect the existing report rewards/);
  blocked(({save}) => { save.ratingMgr.ratings[0].time = 999999; }, /unsupported format/);
  blocked(({save}) => { save.ratingMgr.currentSamples = []; }, /saved happiness samples/);
  blocked(({save}) => { save.tutorialManager.phase = "Phase3"; }, /Finish the vault tutorial/);
  blocked(({save}) => { save.timeMgr.time += 10; }, /clocks differ/);
  blocked(({report}) => { report.paused = true; }, /unique running 24-hour report/);
  blocked(({report}) => { report.endTime -= 5; }, /unique running 24-hour report/);
  blocked(({save, report}) => { save.taskMgr.tasks.push({...report}); }, /unique running 24-hour report/);
  blocked(({save, report}) => { save.objectiveMgr.taskID = report.id; }, /unique running 24-hour report/);
  blocked(({save, report, sampling}) => {
    save.taskMgr.time = save.timeMgr.time = 1000;
    save.ratingMgr.ratings = [];
    Object.assign(report, {startTime: 0, endTime: 86400});
    Object.assign(sampling, {startTime: 0, endTime: 3600});
  }, /cannot be shortened/);

  save.seasonId = "synthetic-season";
  const next = Date.UTC(2026, 11, 7);
  assert.deepEqual(ops.inspect(save, next), {kind: "chip", ready: true});
  save.dayToDayRewardMgr.states = [{type: 14, next}];
  assert.deepEqual(ops.inspect(save, next - 1), {kind: "chip", ready: false, next});
  assert.deepEqual(ops.inspect(save, next), {kind: "chip", ready: true, next});
  assert.throws(() => ops.prepare(save, 1200), /supports Normal/);
  save.dayToDayRewardMgr.states[0].type = 11;
  assert.match(ops.inspect(save, next).reason, /unsupported format/);
  console.log("Daily reward schedule, exact report edits and seasonal chip readout passed.");
}

if (require.main === module) check();
module.exports = {codec, fixture};
