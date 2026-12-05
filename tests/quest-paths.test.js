"use strict";

const assert = require("node:assert/strict");
const build = require("../js/quest-paths.js");
const story = (id, title, line, deps = []) => ({id, title, line, deps, type:0, repeatable:false});
const paths = build([
  story("Start_Diff0", "Start", "Part 1"),
  story("Start_Diff1", "Start", "Part 1"),
  story("First", "First route", "Part 2", ["Start_Diff1"]),
  story("Second", "Second route", "Part 2", ["Start_Diff0", "Unknown"]),
  {...story("Repeat", "Repeatable", "Weekly"), repeatable:true}
]);
assert.deepEqual(paths.lines, ["Part 1", "Part 2"]);
const start = paths.describe("Part 1", null, ["Start_Diff1"]);
assert.equal(start.steps.length, 1);
assert.equal(start.current.recorded, true);
assert.deepEqual(start.current.next.map(step => step.title), ["First route", "Second route"]);
const second = paths.describe("Part 2", "Second", []);
assert.deepEqual(second.current.prerequisites.map(step => [step.title, step.line ?? null]), [["Start", "Part 1"], ["Unknown", null]]);
assert.equal(second.current.recorded, false);
assert.equal(paths.describe("Part 2", "First", null).current.recorded, null);
assert.equal(paths.describe("Missing", null, []).current, null);
console.log("PASS: story quest links, difficulty variants, cross-line navigation data and missing history");
