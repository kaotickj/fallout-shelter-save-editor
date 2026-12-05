"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = name => fs.readFileSync(path.resolve(__dirname, "..", name), "utf8");
const codec = new Function(read("js/save-json.js") + "\nreturn saveJSON;")();
const capacity = require("../js/vault-room-capacity.js")(codec);
const storage = new Function(read("js/overseer-ops.js") + "\nreturn overseerOps;")();
const catalog = new Function(read("js/overseer-catalog.js") + "\nreturn overseerCatalog;")();
const carry = require("../js/dweller-carry.js")(codec, capacity, storage);

const makeItem = (id, type) => ({id,type,hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false});
const withItems = items => ({
  actors: [], dwellers: [], questClues: ["ClueControl"], mrHandyList: ["MrHandy"],
  collectedThemes: {items:[]}, inventory: {items}, storage: {resources:{Nuka:17, StimPack:4, RadAway:2}}
});

function scenario(save) {
  const [first, second] = save.dwellers.dwellers;
  first.name = "Explorer"; first.lastName = "Avery";
  second.name = "Explorer"; second.lastName = "Quinn";
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(
    entry => entry.dwellerId !== first.serializeId && entry.dwellerId !== second.serializeId);
  save.vault.wasteland.teams = [
    {
      dwellers:[first.serializeId], actors:[], teamType:"Explore", status:"Exploring", isDoingQuest:false,
      teamEquipment:withItems([makeItem("AlarmClock","Junk"), makeItem("Wonderglue","Junk"),
        {...makeItem("032Pistol","Weapon"), extraData:{isRecipe:true}}, makeItem("Ultracite","Junk")])
    },
    {
      dwellers:[second.serializeId], actors:[], teamType:"Quest", status:"GoingToQuest", questName:"ControlQuest",
      teamEquipment:withItems([makeItem("ToyCar","Junk")])
    }
  ];
  save.carryControl = codec.parse('{"ticks":638692375687650123,"fraction":0.123456789012345678901}');
  return {save,id:first.serializeId};
}

function verify() {
  const input = scenario(codec.parse(read("presets/PlannerStarter.json")));
  const {save,id} = input;
  const original = codec.stringify(save);
  const current = carry.inspect(save, id);
  assert.equal(current.used, 2, "recipes and Ultracite consume no carried slots");
  assert.deepEqual(current.items.map(row => row.removable), [true,true,false,false]);
  assert.ok(!carry.choices(catalog, "Weapon").some(item => item.id === "Fist"));
  assert.ok(!carry.choices(catalog, "Outfit").some(item => item.id === "jumpsuit"));
  const add = {type:"Junk",id:"ToyCar",quantity:2};
  const edited = carry.prepare(save, id, {add,remove:[0]}, catalog);
  const expected = codec.parse(original);
  const inventory = expected.vault.wasteland.teams[0].teamEquipment.inventory;
  inventory.items.splice(0, 1);
  inventory.items.push(makeItem("ToyCar","Junk"), makeItem("ToyCar","Junk"));
  assert.equal(edited.before, original);
  assert.equal(edited.after, codec.stringify(expected), "only the intended carried items change");
  assert.deepEqual(edited.removed, [{id:"AlarmClock",type:"Junk"}]);
  assert.equal(edited.usedAfter, 3);
  assert.equal(codec.stringify(save), original, "preview and validation leave the working save untouched");

  for (const remove of [[2], [3], [99], [0,0], [-1], ["1"]]) {
    assert.throws(() => carry.prepare(save, id, {add:null,remove}, catalog), /only removable carried items/);
  }
  assert.throws(() => carry.prepare(save, id, {add:{...add,id:"imaginary"},remove:[]}, catalog), /known weapon/);
  assert.throws(() => carry.prepare(save, id, {add:{...add,quantity:1.25},remove:[]}, catalog), /whole quantity/);
  assert.throws(() => carry.prepare(save, id, {add:null,remove:[]}, catalog), /choose an item/i);
  assert.throws(() => carry.inspect(save, save.dwellers.dwellers[1].serializeId), /solo expedition/);

  const team = save.vault.wasteland.teams[0], items = team.teamEquipment.inventory.items;
  items.push(...Array.from({length:98}, () => makeItem("Wonderglue","Junk")));
  assert.equal(carry.inspect(save,id).used, 100);
  assert.throws(() => carry.prepare(save, id, {add,remove:[]}, catalog), /102 of 100/);
  assert.equal(carry.prepare(save, id, {add,remove:[0,1]}, catalog).usedAfter, 100, "replacement up to capacity is allowed");
  items.push(makeItem("Wonderglue","Junk"), makeItem("Wonderglue","Junk"));
  assert.equal(carry.prepare(save,id,{add:null,remove:[0]},catalog).usedAfter, 101, "overflow can be reduced without a forced discard");
  team.status = "ReturnedToVault";
  assert.equal(carry.inspect(save,id).used, 102, "an ordinary explorer waiting at the entrance stays editable");
  team.isDoingQuest = true;
  assert.throws(() => carry.inspect(save,id), /outside an active quest/);
  team.isDoingQuest = false;
  team.actors.push(1);
  assert.throws(() => carry.inspect(save,id), /solo expedition/);
  team.actors.length = 0;
  team.dwellers.push(save.dwellers.dwellers[1].serializeId);
  assert.throws(() => carry.inspect(save,id), /solo expedition/);
  team.dwellers.length = 1;
  save.vault.wasteland.teams.push({...team});
  assert.throws(() => carry.inspect(save,id), /one identifiable/);
  save.vault.VaultMode = "Survival";
  assert.throws(() => carry.inspect(save,id), /Normal Fallout Shelter/);
}

module.exports = {scenario, makeItem, codec};
if (require.main === module) {
  verify();
  console.log("PASS: exact carried gear edits, protected loot, optional replacements, inventory capacity, and expedition eligibility");
}
