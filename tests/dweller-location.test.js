"use strict";

const assert = require("node:assert/strict");
const locations = require("../js/dweller-location.js")();
const people = Array.from({length:9}, (_, serializeId) => ({serializeId, health:{healthValue:100}}));
people[7].health.healthValue = 0;
const save = {
  dwellers:{dwellers:people},
  dwellerSpawner:{dwellersWaiting:[{charType:"Dweller", dwellerId:1}, {charType:"MrHandy", serializeId:0}]},
  vault:{rooms:[{row:0, col:10, dwellers:[5]}, {dwellers:[8]}, {dwellers:[8]}], wasteland:{teams:[
    {status:"Exploring", dwellers:[2]}, {status:"ReturningToVault", dwellers:[3]},
    {status:"ReachedQuest", dwellers:[4]}, {status:"ReturnedToVault", dwellers:[6]}
  ]}}
};
const before = JSON.stringify(save);
const report = locations.inspect(save);
assert.deepEqual([...report.values()].map(row => row.status), ["In vault", "At entrance", "Exploring", "Returning",
  "Quest expedition", "Assigned room", "At entrance", "Deceased", "Conflicting records"]);
assert.equal(report.get(5).detail, "Floor 1, column 11");
assert.equal(locations.inspect(null).size, 0);
assert.equal(JSON.stringify(save), before);
console.log("PASS: read-only resident location, actor separation, conflicts and saved expedition states");
