"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const batch = require("../js/dweller-batch.js")(codec);
const catalog = new Function(read("js/pet-catalog.js") + "\nreturn shelterPetCatalog.pets;")();
const pets = require("../js/pet-customization.js")(codec, batch, catalog);

function fixture() {
  const item = {
    id:"boxer_c", type:"Pet", hasBeenAssigned:true,
    extraData:{uniqueName:"Shared name", bonus:"XPBoost", bonusValue:6}
  };
  const stored = codec.parse(codec.stringify(item));
  stored.extraData.future = codec.parse('{"id":9007199254740993,"value":0.123456789012345678901}');
  return {
    appVersion:"2.7.0",
    dwellers:{dwellers:[{
      serializeId:5, name:"Vault", lastName:"Resident",
      health:{healthValue:14, permaDeath:false},
      experience:{currentLevel:1},
      equippedPet:item
    }]},
    dwellerSpawner:{dwellersWaiting:[]},
    vault:{rooms:[], wasteland:{teams:[]}, inventory:{items:[stored, codec.parse(codec.stringify(item))]}}
  };
}

const save = fixture();
const before = codec.stringify(save);
assert.deepEqual(pets.inspect(save).choices.map(pet => pet.key), ["stored:0", "stored:1", "equipped:5"]);
const stored = pets.prepare(save, "stored:0", {name:"Scout", bonus:"12.5"});
const expected = codec.parse(before);
Object.assign(expected.vault.inventory.items[0].extraData, {uniqueName:"Scout", bonusValue:12.5});
assert.equal(stored.before, before);
assert.equal(stored.after, codec.stringify(expected), "only the selected stored instance changes");
assert.equal(codec.stringify(save), before);

const equipped = pets.prepare(save, "equipped:5", {name:"Paws", bonus:"6"});
expected.vault.inventory.items = save.vault.inventory.items;
expected.dwellers.dwellers[0].equippedPet.extraData.uniqueName = "Paws";
assert.equal(equipped.after, codec.stringify(expected), "an equipped pet name need not rewrite its bonus");
for (const bonus of ["", "fifteen", "3", "16", "15.0000001", "1e999"]) {
  assert.throws(() => pets.prepare(save, "equipped:5", {name:"Paws", bonus}), /6 to 15/);
}
assert.throws(() => pets.prepare(save, "equipped:5", {name:"Shared name", bonus:"6.0"}), /before previewing/);
assert.throws(() => pets.prepare(save, "equipped:5", {name:"A\nB", bonus:"6"}), /one line/);
assert.throws(() => pets.prepare(save, "missing", {name:"Paws", bonus:"6"}), /available pet/);
assert.throws(() => pets.prepare({...save, appVersion:"2.6.0"}, "stored:0", {name:"Paws", bonus:"6"}), /2\.7\.0/);
assert.equal(codec.stringify(save), before, "rejected preparations leave the original unchanged");

const others = fixture();
others.dwellerSpawner.dwellersWaiting.push({charType:"Dweller", dwellerId:5});
others.vault.inventory.items[0].id = "unverified_pet";
others.vault.inventory.items[1].extraData.bonus = "DamageBoost";
assert.equal(pets.inspect(others).choices.length, 0);
const fixed = fixture();
Object.assign(fixed.vault.inventory.items[0], {
  id:"akita_r", extraData:{uniqueName:"Beacon", bonus:"MysteriousMagnet", bonusValue:2.5}
});
assert.match(pets.prepare(fixed, "stored:0", {name:"Beacon Two", bonus:"2.5"}).after, /Beacon Two/);
assert.throws(() => pets.prepare(fixed, "stored:0", {name:"Beacon", bonus:"3"}), /2\.5 to 2\.5/);
fixed.vault.wasteland.teams = null;
assert.deepEqual(pets.inspect(fixed).choices.map(pet => pet.key), ["stored:0", "stored:1"]);
assert.match(pets.inspect(fixed).equippedIssue, /expeditions/);
console.log("PASS: concrete pet instances, legal bounds, exact numeric preservation, and guarded targets");
