"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const {build} = require("../js/family-ops.js")(codec);
const {unique} = new Function(read("js/overseer-catalog.js") + "\nreturn overseerCatalog;")();
const facts = ({status, id, person}) => [status, id, person?.index ?? null];

{
  const roster = codec.parse(`[
    {"serializeId":0,"name":"Zero"},
    {"serializeId":7,"name":"First alias resident","uniqueData":"L_Lucy"},
    {"serializeId":2,"name":"Second branch grandparent"},
    {"serializeId":3,"name":"First branch grandparent"},
    {"serializeId":4,"name":"Child","relations":{"ascendants":[0,-46,3,2000,2,-1],"partner":7,"lastPartner":7}},
    {"serializeId":5,"name":"Grandchild","relations":{"ascendants":[4,-1,0,-1,-1,-1]}},
    {"serializeId":32768,"name":"Child with invalid ID","relations":{"ascendants":[-46,-46,-1,-1,-1,-1]}},
    {"serializeId":9,"name":"First duplicate"},
    {"serializeId":9,"name":"Second duplicate"},
    {"serializeId":10,"relations":{"ascendants":[9,777,-1,-1,-1,-1],"partner":9,"lastPartner":-46}},
    {"serializeId":777,"uniqueData":"UnknownTemplate"}
  ]`);
  const before = codec.stringify(roster);
  const tree = build(roster, unique);
  const child = tree.get(4);
  assert.equal(tree.get(0).person.id, 0);
  assert.deepEqual(child.branches.map(branch => [branch.parent, ...branch.grandparents].map(facts)), [
    [["resolved", 0, 0], ["resolved", 3, 3], ["unresolved", 2000, null]],
    [["resolved", -46, 1], ["resolved", 2, 2], ["unrecorded", null, null]]
  ]);
  assert.deepEqual(tree.get(0).children.map(facts), [["resolved", 4, 4]]);
  assert.deepEqual(tree.get(4).children.map(facts), [["resolved", 5, 5]]);
  assert.deepEqual(tree.get(1).children.map(facts), [["resolved", 4, 4], ["resolved", null, 6]]);
  assert.equal(tree.get(2).children.length, 0);
  assert.deepEqual(facts(child.currentPartner), ["resolved", 7, 1]);
  assert.deepEqual(facts(child.lastPartner), ["resolved", 7, 1]);
  assert.deepEqual(tree.get(9).branches.map(branch => facts(branch.parent)), [
    ["ambiguous", 9, null], ["unresolved", 777, null]
  ]);
  assert.deepEqual(facts(tree.get(9).currentPartner), ["ambiguous", 9, null]);
  assert.deepEqual(facts(tree.get(9).lastPartner), ["invalid", null, null]);
  assert.equal(tree.get(7).childLookupAvailable, false);
  assert.equal(tree.get(10).childLookupAvailable, false);
  assert.notEqual(tree.get(0).person, roster[0]);
  assert.equal(codec.stringify(roster), before);

  const duplicateAlias = build([...roster, {serializeId:11, uniqueData:"L_LucyNewVegas"}], unique);
  assert.deepEqual(facts(duplicateAlias.get(4).branches[1].parent), ["ambiguous", -46, null]);
  assert.deepEqual(facts(duplicateAlias.get(4).currentPartner), ["resolved", 7, 1]);
  assert.equal(duplicateAlias.get(1).childLookupAvailable, false);
}

{
  const roster = codec.parse(`[
    null,
    {"serializeId":1},
    {"serializeId":1.00000000000000001},
    {"serializeId":2,"relations":{"ascendants":[1.00000000000000001,1,-0,32768,-1,-1],"partner":2,"lastPartner":"1"}},
    {"serializeId":3,"relations":{"ascendants":[1,2]}},
    {"serializeId":4,"relations":null}
  ]`);
  const tree = build(roster, unique);
  assert.equal(tree.get(0), null);
  assert.deepEqual(tree.people.map(({index}) => index), [1, 2, 3, 4, 5]);
  assert.equal(tree.get(2).person.id, null);
  const row = tree.get(3);
  assert.deepEqual(row.branches[0].parent, {status:"invalid", id:null, person:null});
  assert.deepEqual(row.branches[0].grandparents.map(({status}) => status), ["invalid", "invalid"]);
  assert.deepEqual(facts(row.branches[1].parent), ["resolved", 1, 1]);
  assert.deepEqual(facts(row.currentPartner), ["self", 2, null]);
  assert.deepEqual(facts(row.lastPartner), ["invalid", null, null]);
  assert.equal(tree.get(1).branches[0].parent.status, "unrecorded");
  assert.equal(tree.get(4).branches[0].parent.status, "invalid");
  assert.equal(tree.get(5).currentPartner.status, "invalid");
}

console.log("PASS: Family tree relationship slots, exact IDs, resident aliases and read-only child lookup");
