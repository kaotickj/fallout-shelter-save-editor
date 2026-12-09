"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const {codec, geometry} = new Function(
  read("js/save-json.js") + "\n" + read("js/handy-ops.js") +
  "\nreturn {codec:saveJSON,geometry:handyOps};")();
const planner = require("../js/vault-plan.js");
const newVault = require("../js/new-vault.js")(planner, codec);
const edits = require("../js/vault-room-move.js")(planner, codec, geometry, newVault);
const starter = read("presets/PlannerStarter.json");
const build = {type:"storage", row:1, col:10, size:2, level:2};
const specialtyRooms = [
  ["reactor", "Energy2", "Production", "Energy"], ["garden", "Hydroponic", "Production", "Food"],
  ["purification", "Water2", "Production", "Water"], ["bottler", "NukaCola", "Production", "Food"],
  ["medbay", "MedBay", "Consumable", "StimPack"], ["science", "ScienceLab", "Consumable", "RadAway"]
];
const trainingRooms = [
  ["weight", "Gym", "Weight room", "Strength"], ["armory", "Armory", "Armory", "Perception"],
  ["fitness", "SuperRoom2", "Fitness room", "Endurance"], ["lounge", "Bar", "Lounge", "Charisma"],
  ["classroom", "Classroom", "Classroom", "Intelligence"], ["athletics", "Dojo", "Athletics room", "Agility"],
  ["game", "Casino", "Game room", "Luck"]
];
const workshops = [
  ["weapon", "WeaponFactory", "Weapon workshop"], ["outfit", "OutfitFactory", "Outfit workshop"],
  ["theme", "DesignFactory", "Theme workshop"]
];

function fixture(extra = []) {
  const rooms = [
    {type:"power", row:0, col:10, size:1, level:1},
    {type:"living", row:0, col:13, size:1, level:1},
    {type:"diner", row:1, col:6, size:1, level:1},
    {type:"water", row:2, col:3, size:1, level:2},
    {type:"water", row:2, col:6, size:1, level:1},
    ...extra
  ];
  const plan = rooms.reduce((draft, room) => planner.edit(draft, {action:"add", room}), newVault.starterPlan(starter));
  const {save} = newVault.compile(starter, plan, {
    vaultNumber:"642", slot:3, date:new Date("2026-12-05T15:45:00Z")
  });
  save.unrelated = codec.parse('{"highPrecision":9007199254740993,"fraction":0.123456789012345678901}');
  return save;
}

function room(save, id) {
  return save.vault.rooms.find(record => record.deserializeID === id);
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const inspected = edits.inspect(save);
  assert.deepEqual(inspected.buildOptions.map(item => item.type).sort(),
    ["barber", "bottler", "decoration", "diner", "elevator", "garden", "living", "medbay", "overseer", "power", "purification",
      "radio", "reactor", "science", "storage", "water", ...trainingRooms.map(([type]) => type),
      ...workshops.map(([type]) => type)].sort());
  assert.ok(inspected.roomEdits[8].canRemove);
  assert.ok(!inspected.roomEdits[3].canRemove);
  assert.deepEqual(inspected.roomEdits[9].mergeTargets, [10]);
  assert.deepEqual(inspected.roomEdits[10].mergeTargets, [9]);

  const built = edits.prepareBuild(save, build);
  const expected = codec.parse(before);
  expected.constructMgr.roomDeserializeID = 11;
  expected.vault.rooms.push({
    emergencyDone:false, type:"Storage", class:"Facility", mergeLevel:2, row:1, col:10, power:true,
    roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level:2, dwellers:[],
    deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
    roomVisibility:false, roomOutline:false
  });
  assert.equal(built.before, before);
  assert.equal(built.after, codec.stringify(expected), "build appends exactly one native room and advances only its allocator");
  assert.equal(built.destination.id, 11);
  assert.equal(built.destination.width, 6);

  const merged = edits.prepareMerge(codec.parse(built.after), 10, 9);
  Object.assign(room(expected, 10), {col:3, mergeLevel:2, level:2});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 9)), 1);
  assert.equal(merged.before, built.after);
  assert.equal(merged.after, codec.stringify(expected), "merge retains the selected ID and higher upgrade, removes only the partner");
  assert.deepEqual([merged.source.id, merged.other.id, merged.destination.id, merged.destination.width], [10, 9, 10, 6]);

  const removed = edits.prepareRemove(codec.parse(merged.after), 8);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 8)), 1);
  assert.equal(removed.before, merged.after);
  assert.equal(removed.after, codec.stringify(expected), "removal splices only the selected room");
  assert.equal(removed.source.id, 8);
  assert.equal(codec.stringify(save), before, "previews never mutate the original save");
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const {buildOptions} = edits.inspect(save);
  const cases = [
    [{type:"barber", label:"Barbershop", minSize:2, maxSize:2, maxLevel:2},
      {type:"BarberShop", class:"Training", slots:[], dwellerWithPendingCompleteTraining:[]}],
    [{type:"decoration", label:"Decoration workshop", minSize:3, maxSize:3, maxLevel:1},
      {type:"DecorationFactory", class:"Crafting", IngredientItemIds:[], CraftingItemId:null, CompletedTime:0}],
    [{type:"radio", label:"Radio studio", minSize:1, maxSize:3, maxLevel:3},
      {type:"Radio", class:"Facility", newDwellerReady:false, onlyIncreaseHappiness:false}]
  ];
  for (const [option, fields] of cases) {
    const {type, label, minSize, maxSize, maxLevel} = option;
    assert.deepEqual(buildOptions.find(item => item.type === type), option);
    for (const [size, level] of [[minSize, 1], [maxSize, maxLevel]]) {
      const result = edits.prepareBuild(save, {...build, type, size, level});
      const expected = codec.parse(edits.prepareBuild(save, {...build, size, level}).after);
      Object.assign(room(expected, 11), fields);
      assert.equal(result.before, before);
      assert.equal(result.after, codec.stringify(expected), `${type} adds only the new room and advances its allocator`);
      assert.deepEqual([result.destination.type, result.destination.label, result.destination.width, result.destination.level],
        [fields.type, label, size * 3, level]);

      const built = codec.parse(result.after);
      const inspected = edits.inspect(built);
      assert.equal(inspected.rooms.find(item => item.id === 11).movable, true);
      const {canMerge, canUpgrade, canRemove} = inspected.roomEdits[11];
      assert.deepEqual([canMerge, canUpgrade, canRemove], [false, level < maxLevel, true]);
    }
    assert.throws(() => edits.prepareBuild(save, {...build, type, size:minSize - 1, level:1}), /size and upgrade level/);
    assert.throws(() => edits.prepareBuild(save, {...build, type, size:maxSize + 1, level:1}), /size and upgrade level/);
  }
  for (const level of [2, 3]) {
    assert.throws(() => edits.prepareBuild(save, {...build, type:"decoration", size:3, level}),
      /Playable export supports this room at level 1 on Steam 2\.7\.0/);
  }
  assert.throws(() => edits.prepareBuild(save, {...build, type:"barber", size:2, level:3}), /size and upgrade level/);
  assert.throws(() => edits.prepareBuild(save, {...build, type:"decoration", size:3, level:4}), /size and upgrade level/);
  assert.throws(() => edits.prepareBuild(save, {...build, type:"radio", size:1, level:4}), /size and upgrade level/);
  const radio = edits.prepareBuild(save, {...build, type:"radio", size:1, level:1});
  assert.throws(() => edits.prepareBuild(codec.parse(radio.after),
    {...build, type:"radio", col:13, size:1, level:1}), /touch a room it can merge with/);
  assert.equal(codec.stringify(save), before, "room build previews preserve the original vault");
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const office = {...build, type:"overseer"};
  const option = edits.inspect(save).buildOptions.find(({type}) => type === office.type);
  assert.deepEqual(option, {type:"overseer", label:"Overseer's Office", minSize:2, maxSize:2, maxLevel:3});
  for (const level of [1, 2, 3]) {
    const result = edits.prepareBuild(save, {...office, level});
    const expected = codec.parse(edits.prepareBuild(save, {...build, level}).after);
    Object.assign(room(expected, 11), {type:"Overseer", class:"Quest"});
    assert.equal(result.before, before);
    assert.equal(result.after, codec.stringify(expected), "the Office build adds only the native room and advances its allocator");
    assert.deepEqual([result.destination.id, result.destination.label, result.destination.width, result.destination.level],
      [11, "Overseer's Office", 6, level]);
    const existing = codec.parse(result.after);
    assert.throws(() => edits.prepareBuild(existing, {...office, row:2}), /Only one Overseer's Office/);
    assert.equal(codec.stringify(existing), result.after, "a duplicate Office attempt preserves the exact save");
    const views = edits.inspect(existing);
    assert.equal(views.rooms.find(({id}) => id === 11).movable, true);
    const {canMerge, canRemove, canUpgrade} = views.roomEdits[11];
    assert.deepEqual([canMerge, canRemove, canUpgrade], [false, true, level < 3]);
  }
  for (const size of [1, 3])
    assert.throws(() => edits.prepareBuild(save, {...office, size}), /size and upgrade level/);
  assert.throws(() => edits.prepareBuild(save, {...office, level:4}), /size and upgrade level/);
  assert.equal(codec.stringify(save), before);
}

const officeFixture = () => codec.parse(edits.prepareBuild(fixture(), {...build, type:"overseer", level:1}).after);

{
  const save = fixture();
  const mine = {type:"ultracite-mine", row:1, col:10, size:3, level:1};
  const workshop = {type:"ultracite-weapon", row:2, col:10, size:3, level:1};
  assert.throws(() => edits.prepareBuild(save, mine), /Select a supported room type/);
  assert.throws(() => edits.prepareBuild(save, workshop), /Select a supported room type/);

  save.seasonId = "UltraciteFever";
  save.vault.ultracite = [{r:1, c:10}, {r:6, c:17}];
  const before = codec.stringify(save);
  const report = edits.inspect(save);
  assert.equal(report.seasonal, true);
  assert.equal(report.ultraciteTerrain, true);
  assert.deepEqual(report.buildOptions.filter(option => option.type.startsWith("ultracite-")), [
    {type:mine.type, label:"Ultracite Mine", minSize:3, maxSize:3, maxLevel:3},
    {type:workshop.type, label:"Ultracite Weapon Workshop", minSize:3, maxSize:3, maxLevel:3}
  ]);
  assert.deepEqual(report.terrain.filter(tile => tile.row === 1).map(tile => tile.col),
    [10, 11, 12, 13, 14, 15, 16, 17, 18], "one saved anchor reserves all nine tiles");

  const stock = Object.fromEntries(Object.keys(save.vault.storage.resources).map(key => [key, 0]));
  for (const level of [1, 2, 3]) {
    for (const [plan, type, kind, fields] of [
      [mine, "UltraciteMining", "Production", {
        storage:{resources:stock, bonus:stock}, numberOfProductionCycle:0, ExperienceRewardIsDirty:false
      }],
      [workshop, "UltraciteWeaponFactory", "Crafting", {
        IngredientItemIds:[], CraftingItemId:null, CompletedTime:0
      }]
    ]) {
      const expected = codec.parse(before);
      const id = ++expected.constructMgr.roomDeserializeID;
      if (plan === mine) expected.vault.ultracite.shift();
      expected.vault.rooms.push({
        emergencyDone:false, type, class:kind, mergeLevel:3, row:plan.row, col:plan.col, power:true,
        roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level, dwellers:[],
        deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:id, assignedDecoration:"",
        roomVisibility:false, roomOutline:false, ...fields
      });
      const result = edits.prepareBuild(save, {...plan, level});
      assert.equal(result.before, before);
      assert.equal(result.after, codec.stringify(expected), "the build changes only its native room, allocator and any consumed deposit");
      assert.deepEqual([result.destination.id, result.destination.type, result.destination.width, result.destination.level],
        [id, type, 9, level]);
      assert.equal(result.depositsUsed, plan === mine ? 1 : undefined);
      const added = edits.inspect(codec.parse(result.after)).rooms.find(room => room.id === id);
      assert.equal(added.label, report.buildOptions.find(option => option.type === plan.type).label);
    }
  }

  assert.throws(() => edits.prepareBuild(save, {...mine, col:11}), /start of a saved Ultracite deposit/);
  assert.throws(() => edits.prepareBuild(save, {...mine, row:2}), /start of a saved Ultracite deposit/);
  assert.throws(() => edits.prepareBuild(save, {...mine, row:6, col:17}), /Connect the destination/);
  assert.throws(() => edits.prepareBuild(save, {...workshop, row:1, col:17}), /overlaps rocks or reserved terrain/);
  assert.throws(() => edits.prepareBuild(save, {...build, col:17}), /overlaps rocks or reserved terrain/);
  assert.throws(() => edits.prepareBuild(save, {...workshop, level:4}), /size and upgrade level/);
  assert.throws(() => edits.prepareBuild(save, {...workshop, size:2}), /size and upgrade level/);
  assert.equal(codec.stringify(save), before);

  save.seasonId = "UltraciteFever_27_03";
  save.vault.seasonId = save.seasonId;
  assert.equal(edits.inspect(save).seasonal, true);
  save.vault.seasonId = "UltraciteFever";
  assert.throws(() => edits.inspect(save), /Ultracite Fever vaults/);
  delete save.vault.seasonId;
  save.seasonId = "UnqualifiedSeason";
  assert.throws(() => edits.inspect(save), /Enclave and Ultracite Fever vaults/);
  save.seasonId = "UltraciteFever";
  save.vault.VaultMode = "Survival";
  assert.throws(() => edits.inspect(save), /Survival room edits require a nonseasonal vault/);
  save.vault.VaultMode = "Normal";
  save.vault.ultracite.push({r:1, c:11});
  assert.throws(() => edits.inspect(save), /overlapping Ultracite deposits/);
}

for (const seasonId of ["Enclave_26_10", "UltraciteFever", "UltraciteFever_27_03"]) {
  const save = fixture();
  save.seasonId = seasonId;
  save.vault.seasonId = seasonId;
  if (seasonId !== "Enclave_26_10") save.vault.ultracite = [{r:6, c:17}];
  const before = codec.stringify(save);
  const report = edits.inspect(save);
  assert.equal(report.seasonal, true);
  assert.equal(!!report.ultraciteTerrain, seasonId !== "Enclave_26_10");
  assert.equal(report.buildOptions.some(option => option.type === "elevator"), true);
  assert.equal(report.buildOptions.some(option => option.type === "ultracite-mine"), seasonId !== "Enclave_26_10");
  assert.equal(report.rooms.find(({id}) => id === 8).movable, true);
  assert.equal(report.roomEdits[8].canRemove, true);
  assert.equal(report.roomEdits[9].canUpgrade, true);
  assert.deepEqual(report.roomEdits[9].mergeTargets, [10]);
  if (seasonId === "Enclave_26_10")
    assert.throws(() => edits.prepareBuild(save, {...build, type:"ultracite-weapon"}), /Select a supported room type/);

  const placement = {type:"elevator", row:1, col:10, size:1, level:1};
  const expectedBuild = codec.parse(before);
  const id = ++expectedBuild.constructMgr.roomDeserializeID;
  const reference = codec.parse(edits.prepareBuild(fixture(), placement).after);
  expectedBuild.vault.rooms.push(room(reference, id));
  const built = edits.prepareBuild(save, placement);
  assert.equal(built.after, codec.stringify(expectedBuild), "standard seasonal build changes only the room and allocator");
  assert.equal(built.destination.width, 1, "a seasonal elevator occupies one column");

  const expectedMove = codec.parse(before);
  Object.assign(room(expectedMove, 8), {row:1, col:10});
  assert.equal(edits.prepare(save, 8, 1, 10).after, codec.stringify(expectedMove));
  const expectedMerge = codec.parse(before);
  room(expectedMerge, 9).mergeLevel = 2;
  expectedMerge.vault.rooms.splice(expectedMerge.vault.rooms.indexOf(room(expectedMerge, 10)), 1);
  assert.equal(edits.prepareMerge(save, 9, 10).after, codec.stringify(expectedMerge));
  const expectedUpgrade = codec.parse(before);
  room(expectedUpgrade, 9).level = 3;
  assert.equal(edits.prepareUpgrade(save, 9).after, codec.stringify(expectedUpgrade));
  const expectedRemove = codec.parse(before);
  expectedRemove.vault.rooms.splice(expectedRemove.vault.rooms.indexOf(room(expectedRemove, 8)), 1);
  assert.equal(edits.prepareRemove(save, 8).after, codec.stringify(expectedRemove));
  assert.equal(codec.stringify(save), before, "standard seasonal previews preserve the exact original");

  const withStorage = codec.parse(edits.prepareBuild(save, build).after);
  withStorage.vault.inventory.items = Array.from({length:20}, () => ({id:"Wonderglue", type:"Junk"}));
  assert.deepEqual(edits.prepareRemove(withStorage, 11).capacity, {
    before:55, after:20, used:20, unit:"inventory slots"
  });
  withStorage.vault.inventory.items.push({id:"ToyCar", type:"Junk"});
  assert.match(edits.inspect(withStorage).roomEdits[11].removeReason, /20 inventory slots for 21 stored items/);
  assert.throws(() => edits.prepareRemove(withStorage, 11), /20 inventory slots for 21 stored items/);
}

{
  const save = fixture();
  const standardOptions = edits.inspect(save).buildOptions;
  const standardBuild = codec.parse(edits.prepareBuild(save, build).after);
  save.vault.VaultMode = "Survival";
  const before = codec.stringify(save);
  const report = edits.inspect(save);
  assert.deepEqual(report.buildOptions, standardOptions);
  assert.equal(report.seasonal, undefined);
  assert.equal(report.ultraciteTerrain, undefined);
  assert.equal(report.rooms.find(({id}) => id === 8).movable, true);
  assert.equal(report.roomEdits[8].canRemove, true);
  assert.equal(report.roomEdits[9].canUpgrade, true);
  assert.deepEqual(report.roomEdits[9].mergeTargets, [10]);

  const assertExact = (result, update) => {
    const expected = codec.parse(before);
    update(expected);
    assert.equal(result.before, before);
    assert.equal(result.after, codec.stringify(expected), "unrelated Survival state and exact numbers stay intact");
    assert.equal(codec.stringify(save), before);
  };
  assertExact(edits.prepareBuild(save, build), expected => {
    expected.constructMgr.roomDeserializeID++;
    expected.vault.rooms.push(room(standardBuild, 11));
  });
  assertExact(edits.prepare(save, 8, 1, 10), expected => { room(expected, 8).col = 10; });
  assertExact(edits.prepareMerge(save, 9, 10), expected => {
    room(expected, 9).mergeLevel = 2;
    expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 10)), 1);
  });
  assertExact(edits.prepareUpgrade(save, 9), expected => { room(expected, 9).level = 3; });
  assertExact(edits.prepareRemove(save, 8), expected => {
    expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 8)), 1);
  });

  for (const type of ["ultracite-mine", "ultracite-weapon"])
    assert.throws(() => edits.prepareBuild(save, {...build, type}), /Select a supported room type/);
  for (const owner of [save, save.vault]) {
    owner.seasonId = "Enclave_26_10";
    assert.throws(() => edits.inspect(save), /Survival room edits require a nonseasonal vault/);
    delete owner.seasonId;
  }
  save.appVersion = "2.6.0";
  assert.throws(() => edits.inspect(save), /Normal and Survival Fallout Shelter 2\.7\.0/);
}

{
  const save = fixture();
  save.vault.VaultMode = "Survival";
  const withStorage = codec.parse(edits.prepareBuild(save, build).after);
  withStorage.vault.inventory.items = Array.from({length:10}, () => ({id:"Wonderglue", type:"Junk"}));
  assert.deepEqual(edits.prepareRemove(withStorage, 11).capacity, {
    before:45, after:10, used:10, unit:"inventory slots"
  });
  withStorage.vault.inventory.items.push({id:"ToyCar", type:"Junk"});
  assert.match(edits.inspect(withStorage).roomEdits[11].removeReason, /10 inventory slots for 11 stored items/);
  assert.throws(() => edits.prepareRemove(withStorage, 11), /10 inventory slots for 11 stored items/);

  assert.deepEqual(edits.prepareRemove(save, 7).capacity, {before:8, after:0, used:0, unit:"dweller places"});
  save.dwellerSpawner.dwellersWaiting.pop();
  assert.match(edits.inspect(save).roomEdits[7].removeReason, /0 dweller places for 1 residents/);
  assert.throws(() => edits.prepareRemove(save, 7), /0 dweller places for 1 residents/);
}

function ultraciteFixture() {
  const save = fixture();
  save.seasonId = "UltraciteFever_27_03";
  save.vault.ultracite = [{r:1,c:10}, {r:6,c:17}];
  const mine = edits.prepareBuild(save, {type:"ultracite-mine", row:1, col:10, size:3, level:1});
  const workshop = edits.prepareBuild(codec.parse(mine.after), {
    type:"ultracite-weapon", row:2, col:10, size:3, level:1
  });
  return codec.parse(workshop.after);
}

{
  const save = ultraciteFixture();
  const before = codec.stringify(save);
  const report = edits.inspect(save);
  assert.match(report.rooms.find(({id}) => id === 11).reason, /original deposit/i);
  assert.match(report.roomEdits[11].removeReason, /permanent once built/i);
  assert.equal(report.roomEdits[11].canUpgrade, true);
  assert.equal(report.rooms.find(({id}) => id === 12).movable, true);
  assert.deepEqual(
    [report.roomEdits[12].canUpgrade, report.roomEdits[12].canRemove, report.roomEdits[12].canMerge],
    [true, true, false]);
  assert.throws(() => edits.prepare(save, 11, 0, 16), /original deposit/i);
  assert.throws(() => edits.prepareRemove(save, 11), /permanent once built/i);
  assert.throws(() => edits.prepare(save, 12, 6, 17), /reserved terrain/i);
  assert.throws(() => edits.prepareMerge(save, 11, 12), /fixed nine-column footprint/i);
  assert.throws(() => edits.prepareMerge(save, 12, 11), /fixed nine-column width/i);

  const moved = edits.prepare(save, 12, 0, 16);
  const expected = codec.parse(before);
  Object.assign(room(expected, 12), {row:0, col:16});
  assert.equal(moved.before, before);
  assert.equal(moved.after, codec.stringify(expected), "seasonal Workshop move changes only its position");
  let current = moved.after;
  for (const id of [11, 12]) {
    for (const level of [2, 3]) {
      const result = edits.prepareUpgrade(codec.parse(current), id);
      room(expected, id).level = level;
      assert.equal(result.before, current);
      assert.equal(result.after, codec.stringify(expected), "seasonal upgrade changes only the room level");
      current = result.after;
    }
    const capped = codec.parse(current);
    assert.throws(() => edits.prepareUpgrade(capped, id), /maximum upgrade level/i);
    assert.equal(edits.inspect(capped).roomEdits[id].canUpgrade, false);
  }
  const removed = edits.prepareRemove(codec.parse(current), 12);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 12)), 1);
  assert.equal(removed.after, codec.stringify(expected), "seasonal Workshop removal removes only its room record");
  assert.equal(codec.stringify(save), before, "seasonal previews leave their original vault intact");
}

{
  const save = ultraciteFixture();
  const mine = room(save, 11);
  const workshop = room(save, 12);
  const moveWorkshop = () => edits.prepare(save, 12, 0, 16);
  const upgradeWorkshop = () => edits.prepareUpgrade(save, 12);
  const removeWorkshop = () => edits.prepareRemove(save, 12);

  save.tutorialManager.phase = "PhaseUltraciteWeaponCrafting";
  for (const edit of [moveWorkshop, upgradeWorkshop, removeWorkshop, () => edits.prepareUpgrade(save, 11)])
    assert.throws(edit, /finish the Ultracite crafting tutorial/i);
  save.tutorialManager.phase = "Phase5";

  workshop.CraftingItemId = "BBGun";
  workshop.IngredientItemIds = ["ToyCar"];
  workshop.CompletedTime = 10;
  for (const edit of [moveWorkshop, upgradeWorkshop, removeWorkshop])
    assert.throws(edit, /finish and collect the craft/i);
  Object.assign(workshop, {CraftingItemId:"", IngredientItemIds:[], CompletedTime:0, power:false});
  assert.equal(edits.inspect(save).roomEdits[12].canRemove, true);
  workshop.dwellers.push(save.dwellers.dwellers[0].serializeId);
  for (const edit of [moveWorkshop, upgradeWorkshop, removeWorkshop])
    assert.throws(edit, /vacate the workshop/i);
  workshop.dwellers.pop();

  mine.storage.resources.DummyUltracite = 1;
  assert.throws(() => edits.prepareUpgrade(save, 11), /collect the Ultracite Mine's stored production/i);
  mine.storage.resources.DummyUltracite = 0;
  mine.currentStateName = "Working";
  assert.throws(() => edits.prepareUpgrade(save, 11), /finish production and vacate/i);
  mine.currentStateName = "Idle";
  save.dwellers.dwellers[0].savedRoom = 12;
  assert.throws(removeWorkshop, /still references/i);
  save.dwellers.dwellers[0].savedRoom = -1;

  const downstream = newVault.createRoom({type:"storage", row:2, col:19, size:1, level:1},
    ++save.constructMgr.roomDeserializeID, Object.keys(save.vault.storage.resources));
  save.vault.rooms.push(downstream);
  assert.throws(moveWorkshop, /disconnect another room/i);
  assert.throws(removeWorkshop, /disconnect another room/i);
  delete save.seasonId;
  assert.throws(moveWorkshop, /Moves support/i, "seasonal workshop edits stay unavailable in Normal vaults");
  assert.throws(upgradeWorkshop, /Upgrades support/i);
  assert.throws(removeWorkshop, /eligible room/i);
}

{
  const save = officeFixture();
  const id = 11;
  room(save, id).power = false;
  save.questDataManager = {questDone:true, questSucceeded:true};
  save.questSetup = {seed:21};
  save.questDwellers = {dwellers:[]};
  save.questDwellerSpawner = {spawns:[]};
  save.completedQuestDataManager.completedQuests = ["TutorialQuest_01"];
  save.vault.wasteland.teams = [{
    teamType:"Explore", status:"Exploring", dwellers:[1], actors:[], isDoingQuest:false, isSkippingTime:false,
    questName:"Standalone_51", questteamRandomIdentifier:1731, questDone:true, questSucceeded:true
  }];
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(({dwellerId}) => dwellerId !== 1);
  const before = codec.stringify(save);
  const expected = codec.parse(before);
  const moved = edits.prepare(save, id, 2, 10);
  room(expected, id).row = 2;
  assert.equal(moved.after, codec.stringify(expected), "Office move changes only its position");
  assert.equal(moved.destination.width, 6);
  let last = moved.after;
  for (const level of [2, 3]) {
    const previous = codec.parse(last);
    const upgraded = edits.prepareUpgrade(previous, id);
    room(expected, id).level = level;
    assert.equal(upgraded.after, codec.stringify(expected), "Office upgrade changes only its level");
    assert.equal(upgraded.destination.id, id);
    last = upgraded.after;
  }
  assert.throws(() => edits.prepareUpgrade(codec.parse(last), id), /maximum upgrade level/);
  assert.throws(() => edits.prepareMerge(save, id, 8), /fixed six-column width/);
  assert.match(edits.inspect(save).roomEdits[id].mergeReason, /fixed six-column width/);
  const removed = edits.prepareRemove(codec.parse(last), id);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, id)), 1);
  assert.equal(removed.after, codec.stringify(expected),
    "Office removal preserves the ordinary explorer and completed quest history");
  assert.equal(codec.stringify(save), before, "Office previews never mutate their inputs");
}

{
  const save = officeFixture();
  const id = 11;
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(({dwellerId}) => dwellerId !== 1);
  const team = {teamType:"Quest", status:"GoingToQuest", dwellers:[1], actors:[], isDoingQuest:false,
    questName:"MajorQuestline_01_Quest_01", questteamRandomIdentifier:1731};
  save.vault.wasteland.teams.push(team);
  for (const status of ["GoingToQuest", "ReturningToVault", "ReturnedToVault"]) {
    team.status = status;
    const before = codec.stringify(save);
    const view = edits.inspect(save).roomEdits[id];
    assert.equal(view.canUpgrade, true);
    assert.match(view.removeReason, /Collect all quest teams/);
    assert.throws(() => edits.prepareRemove(save, id), /Collect all quest teams/);
    const expected = codec.parse(before);
    room(expected, id).row = 2;
    assert.equal(edits.prepare(save, id, 2, 10).after, codec.stringify(expected), "Office move retains team data");
    room(expected, id).row = 1;
    room(expected, id).level = 2;
    assert.equal(edits.prepareUpgrade(save, id).after, codec.stringify(expected), "Office upgrade retains team data");
    assert.equal(codec.stringify(save), before);
  }
}

for (const [change, reason] of [
  [save => { save.questDataManager = {questDone:false}; }, /active quest scene/],
  [save => { save.questDwellerSpawner = {}; }, /active quest scene/],
  [save => save.vault.wasteland.teams.push({teamType:"Explore", dwellers:[], isDoingQuest:true}), /active quest scene/],
  [save => save.vault.wasteland.teams.push({teamType:"Explore", dwellers:[], status:"ResumingSurpriseQuest"}), /active quest scene/],
  [save => { save.tutorialManager.phase = "PhaseQuest"; }, /Finish the quest tutorial/],
  [save => { save.tutorialManager.phase = "PhaseSeasonalQuest"; }, /Finish the quest tutorial/],
  [save => { room(save, 11).currentState = {taskId:12}; }, /idle and vacate/],
  [save => { room(save, 11).class = "Facility"; }, /unsupported.*record/],
  [save => save.vault.rooms.push({...room(save, 11), deserializeID:12, row:2}), /one identifiable Overseer's Office/]
]) {
  const save = officeFixture();
  change(save);
  const before = codec.stringify(save);
  const view = edits.inspect(save).roomEdits[11];
  assert.match(view.editReason, reason);
  assert.match(view.upgradeReason, reason);
  assert.match(view.removeReason, reason);
  assert.throws(() => edits.prepare(save, 11, 2, 10), reason);
  assert.throws(() => edits.prepareUpgrade(save, 11), reason);
  assert.throws(() => edits.prepareRemove(save, 11), reason);
  assert.equal(codec.stringify(save), before);
}

for (const [change, reason] of [
  [save => save.vault.wasteland.teams.push({teamType:"Explore", dwellers:[], status:"WaitingOnSurpriseQuest"}), /pending Wasteland quest/],
  [save => save.vault.wasteland.teams.push({teamType:"FutureType", dwellers:[], status:"Exploring"}), /unsupported expedition records/],
  [save => { save.dwellers.dwellers[0].savedRoom = 11; }, /still references this room/],
  [save => { room(save, 11).roomHealth.damageValue = 1; }, /Repair the room/]
]) {
  const save = officeFixture();
  change(save);
  const before = codec.stringify(save);
  assert.match(edits.inspect(save).roomEdits[11].removeReason, reason);
  assert.throws(() => edits.prepareRemove(save, 11), reason);
  assert.equal(codec.stringify(save), before);
}

for (const [type, size, maximum, blockedMerge] of [
  ["barber", 2, 2, /fixed six-column width/],
  ["decoration", 3, 1, /fixed nine-column width/],
  ["radio", 2, 3, null]
]) {
  const save = fixture([{type, row:1, col:10, size, level:1}]);
  const service = save.vault.rooms.find(room => room.row === 1 && room.col === 10);
  const id = service.deserializeID;
  service.power = false;
  if (type === "radio") service.onlyIncreaseHappiness = true;
  if (type === "decoration") service.CraftingItemId = "";
  const before = codec.stringify(save);
  const expected = codec.parse(before);
  const statuses = edits.inspect(save).roomEdits[id];
  assert.equal(statuses.canRemove, true);
  assert.equal(statuses.canUpgrade, maximum > 1);
  if (blockedMerge) {
    assert.match(statuses.mergeReason, blockedMerge);
    assert.throws(() => edits.prepareMerge(save, id, 9), blockedMerge);
  }

  const moved = edits.prepare(save, id, 2, 10);
  room(expected, id).row = 2;
  assert.equal(moved.before, before);
  assert.equal(moved.after, codec.stringify(expected), `${type} move keeps all state including the saved power flag`);
  const movedSave = codec.parse(moved.after);
  if (maximum === 1) {
    assert.throws(() => edits.prepareUpgrade(movedSave, id), /Playable export supports this room at level 1/);
  } else {
    let input = movedSave;
    for (let level = 2; level <= maximum; level++) {
      const upgraded = edits.prepareUpgrade(input, id);
      room(expected, id).level = level;
      assert.equal(upgraded.after, codec.stringify(expected), `${type} upgrade changes only its room level`);
      input = codec.parse(upgraded.after);
      if (level === maximum) assert.throws(() => edits.prepareUpgrade(input, id), /maximum upgrade level/);
    }
  }
  const removed = edits.prepareRemove(codec.parse(codec.stringify(expected)), id);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, id)), 1);
  assert.equal(removed.after, codec.stringify(expected), `${type} removal changes only the selected record`);
  assert.equal(codec.stringify(save), before, "all previews preserve the original save");
}

{
  const save = fixture([
    {type:"radio", row:1, col:10, size:1, level:1},
    {type:"radio", row:1, col:13, size:2, level:2}
  ]);
  const [left, right] = save.vault.rooms.filter(room => room.type === "Radio");
  assert.match(edits.inspect(save).roomEdits[left.deserializeID].mergeReason, /same level/);
  assert.throws(() => edits.prepareMerge(save, left.deserializeID, right.deserializeID), /same level/);
  right.level = 1;
  right.onlyIncreaseHappiness = true;
  assert.match(edits.inspect(save).roomEdits[left.deserializeID].mergeReason, /same broadcast mode/);
  assert.throws(() => edits.prepareMerge(save, left.deserializeID, right.deserializeID), /same broadcast mode/);
  left.onlyIncreaseHappiness = true;
  const before = codec.stringify(save);
  const expected = codec.parse(before);
  const merged = edits.prepareMerge(save, right.deserializeID, left.deserializeID);
  room(expected, right.deserializeID).col = 10;
  room(expected, right.deserializeID).mergeLevel = 3;
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, left.deserializeID)), 1);
  assert.deepEqual(edits.inspect(save).roomEdits[right.deserializeID].mergeTargets, [left.deserializeID]);
  assert.equal(merged.before, before);
  assert.equal(merged.after, codec.stringify(expected), "a Radio Studio merge keeps the selected ID and its broadcast settings");
}

for (const [type, size, changes, reason] of [
  ["barber", 2, {slots:[{dwellerID:1, taskID:12, needLvUp:false}]}, /Finish the Barbershop customization/],
  ["barber", 2, {dwellerWithPendingCompleteTraining:[1]}, /Finish the Barbershop customization/],
  ["decoration", 3, {CraftingItemId:"test-decoration", IngredientItemIds:["test-ingredient"]}, /Finish and collect the craft/],
  ["decoration", 3, {CompletedTime:0.25}, /Finish and collect the craft/],
  ["radio", 1, {newDwellerReady:true}, /Collect the Radio Studio recruit/],
  ["radio", 1, {currentStateName:"Working", currentState:{taskId:7}}, /Radio Studio to go idle/],
  ["radio", 1, {currentState:{taskId:7}}, /Radio Studio to go idle/],
  ["radio", 1, {onlyIncreaseHappiness:"false"}, /unsupported settings/],
  ["radio", 1, {power:0}, /valid power state/]
]) {
  const save = fixture([{type, row:1, col:10, size, level:1}]);
  const service = save.vault.rooms.find(room => room.row === 1 && room.col === 10);
  Object.assign(service, changes);
  const id = service.deserializeID;
  const before = codec.stringify(save);
  const report = edits.inspect(save);
  assert.match(report.rooms.find(room => room.id === id).reason, reason);
  assert.equal(report.roomEdits[id].canRemove, false);
  assert.equal(report.roomEdits[id].canUpgrade, false);
  assert.throws(() => edits.prepare(save, id, 2, 10), reason);
  assert.throws(() => edits.prepareRemove(save, id), reason);
  assert.equal(codec.stringify(save), before, "blocked edits preserve the original save");
}

{
  const save = fixture();
  const expectations = {
    power:["Geothermal", "Production"],
    diner:["Cafeteria", "Production"],
    water:["WaterPlant", "Production"],
    living:["LivingQuarters", "Facility"],
    elevator:["Elevator", "Utility"]
  };
  for (const [type, fields] of Object.entries(expectations)) {
    const result = edits.prepareBuild(save, {...build, type, size:1, level:1});
    const created = room(codec.parse(result.after), 11);
    assert.deepEqual([created.type, created.class], fields);
    if (created.class === "Production") {
      const keys = Object.keys(save.vault.storage.resources);
      const empty = Object.fromEntries(keys.map(key => [key, 0]));
      assert.deepEqual(created.storage, {resources:empty, bonus:empty});
    }
    if (type === "living") assert.deepEqual([created.partners, created.children], [[], []]);
    if (type === "elevator") assert.equal(created.withHole, false);
  }
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const emptyResources = Object.fromEntries(Object.keys(save.vault.storage.resources).map(key => [key, 0]));
  for (const [type, nativeType, roomClass] of specialtyRooms) {
    for (const size of [1, 2, 3]) {
      for (const level of [1, 2, 3]) {
        const expected = codec.parse(before);
        expected.constructMgr.roomDeserializeID = 11;
        expected.vault.rooms.push({
          emergencyDone:false, type:nativeType, class:roomClass, mergeLevel:size, row:1, col:10, power:true,
          roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level, dwellers:[],
          deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
          roomVisibility:false, roomOutline:false, storage:{resources:emptyResources, bonus:{...emptyResources}},
          numberOfProductionCycle:0, ExperienceRewardIsDirty:false
        });
        const built = edits.prepareBuild(save, {...build, type, size, level});
        assert.equal(built.before, before);
        assert.equal(built.after, codec.stringify(expected), `${type} appends one room and advances its allocator`);
        assert.deepEqual([built.destination.type, built.destination.width, built.destination.level],
          [nativeType, size * 3, level]);
      }
    }
  }
  assert.equal(codec.stringify(save), before, "new room previews preserve the original vault");
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const {buildOptions} = edits.inspect(save);
  for (const [type, nativeType, label, stat] of trainingRooms) {
    assert.deepEqual(buildOptions.find(item => item.type === type),
      {type, label:`${label} (${stat})`, minSize:1, maxSize:3, maxLevel:3});
    for (const size of [1, 2, 3]) {
      for (const level of [1, 2, 3]) {
        const expected = codec.parse(before);
        expected.constructMgr.roomDeserializeID = 11;
        expected.vault.rooms.push({
          emergencyDone:false, type:nativeType, class:"Training", mergeLevel:size, row:1, col:10, power:true,
          roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level, dwellers:[],
          deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
          roomVisibility:false, roomOutline:false, slots:[], dwellerWithPendingCompleteTraining:[]
        });
        const built = edits.prepareBuild(save, {...build, type, size, level});
        assert.equal(built.before, before);
        assert.equal(built.after, codec.stringify(expected), `${type} appends only its native training room and advances its allocator`);
        assert.deepEqual([built.destination.type, built.destination.label, built.destination.width, built.destination.level],
          [nativeType, label, size * 3, level]);
      }
    }
  }
  assert.equal(codec.stringify(save), before, "training room previews preserve the original vault");
}

{
  const save = fixture();
  const before = codec.stringify(save);
  const {buildOptions} = edits.inspect(save);
  for (const [type, nativeType, label] of workshops) {
    assert.deepEqual(buildOptions.find(item => item.type === type), {type, label, minSize:3, maxSize:3, maxLevel:3});
    for (const level of [1, 2, 3]) {
      const expected = codec.parse(before);
      expected.constructMgr.roomDeserializeID = 11;
      expected.vault.rooms.push({
        emergencyDone:false, type:nativeType, class:"Crafting", mergeLevel:3, row:1, col:10, power:true,
        roomHealth:{damageValue:0, initialValue:0}, mrHandyList:[], rushTask:-1, level, dwellers:[],
        deadDwellers:[], currentStateName:"Idle", currentState:{}, deserializeID:11, assignedDecoration:"",
        roomVisibility:false, roomOutline:false, IngredientItemIds:[], CraftingItemId:null, CompletedTime:0
      });
      const built = edits.prepareBuild(save, {...build, type, size:3, level});
      assert.equal(built.before, before);
      assert.equal(built.after, codec.stringify(expected), `${type} adds exactly one empty workshop and advances its allocator`);
      assert.deepEqual([built.destination.type, built.destination.label, built.destination.width, built.destination.level],
        [nativeType, label, 9, level]);

      const inspected = edits.inspect(codec.parse(built.after));
      assert.equal(inspected.rooms.find(item => item.id === 11).movable, true);
      const {canMerge, canUpgrade, canRemove} = inspected.roomEdits[11];
      assert.deepEqual([canMerge, canUpgrade, canRemove], [false, level < 3, true]);
    }
  }
  assert.equal(codec.stringify(save), before, "workshop previews preserve the original vault");
}

function workshopPlacement(type) {
  return {type, row:1, col:10, size:3, level:2};
}

for (const [type, nativeType, label] of workshops) {
  const save = fixture([workshopPlacement(type)]);
  const workshop = save.vault.rooms.find(record => record.type === nativeType);
  const id = workshop.deserializeID;
  workshop.CraftingItemId = ""; // The game normalizes a new workshop's null recipe ID on save.
  const before = codec.stringify(save);
  const expected = codec.parse(before);

  const moved = edits.prepare(save, id, 2, 10);
  Object.assign(room(expected, id), {row:2, col:10});
  assert.equal(moved.before, before);
  assert.equal(moved.after, codec.stringify(expected), `${type} move changes only its coordinates`);
  assert.deepEqual([moved.destination.id, moved.destination.label, moved.destination.width, moved.destination.level],
    [id, label, 9, 2]);

  const upgraded = edits.prepareUpgrade(codec.parse(moved.after), id);
  room(expected, id).level = 3;
  assert.equal(upgraded.before, moved.after);
  assert.equal(upgraded.after, codec.stringify(expected), `${type} upgrade changes only its level`);
  assert.throws(() => edits.prepareUpgrade(codec.parse(upgraded.after), id), /maximum upgrade level/);

  const removed = edits.prepareRemove(codec.parse(upgraded.after), id);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, id)), 1);
  assert.equal(removed.before, upgraded.after);
  assert.equal(removed.after, codec.stringify(expected), `${type} removal deletes only the selected room`);
  assert.equal(codec.stringify(save), before, "workshop edit previews leave the source vault intact");
}

function specialtyPair(type) {
  return [
    {type, row:1, col:10, size:1, level:1},
    {type, row:1, col:13, size:2, level:2}
  ];
}

for (const [type, nativeType, label] of trainingRooms) {
  const save = fixture(specialtyPair(type));
  const [left, right] = save.vault.rooms.filter(record => record.type === nativeType);
  const id = right.deserializeID;
  const leftId = left.deserializeID;
  const before = codec.stringify(save);
  const {rooms, roomEdits} = edits.inspect(save);
  assert.equal(rooms.find(record => record.id === id).movable, true, `${type} can move`);
  assert.deepEqual(roomEdits[id].mergeTargets, [leftId], `${type} can merge with its neighbor`);
  assert.equal(roomEdits[id].canUpgrade, true);
  assert.equal(roomEdits[id].canRemove, true);

  const moved = edits.prepare(save, id, 2, 10);
  const expectedMove = codec.parse(before);
  Object.assign(room(expectedMove, id), {row:2, col:10});
  assert.equal(moved.before, before);
  assert.equal(moved.after, codec.stringify(expectedMove), `${type} move changes only the coordinates`);
  assert.deepEqual([moved.destination.id, moved.destination.label, moved.destination.width, moved.destination.level],
    [id, label, 6, 2]);

  const merged = edits.prepareMerge(save, id, leftId);
  const expected = codec.parse(before);
  Object.assign(room(expected, id), {col:10, mergeLevel:3});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, leftId)), 1);
  assert.equal(merged.before, before);
  assert.equal(merged.after, codec.stringify(expected), `${type} merge retains the selected ID and higher level`);
  assert.deepEqual([merged.destination.id, merged.destination.width, merged.destination.level], [id, 9, 2]);

  const upgraded = edits.prepareUpgrade(codec.parse(merged.after), id);
  room(expected, id).level = 3;
  assert.equal(upgraded.before, merged.after);
  assert.equal(upgraded.after, codec.stringify(expected), `${type} upgrade changes only the room level`);
  assert.throws(() => edits.prepareUpgrade(codec.parse(upgraded.after), id), /maximum upgrade level/);

  const removed = edits.prepareRemove(codec.parse(upgraded.after), id);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, id)), 1);
  assert.equal(removed.before, upgraded.after);
  assert.equal(removed.after, codec.stringify(expected), `${type} removal changes only the room list`);
  assert.equal(codec.stringify(save), before, "training room previews leave the source vault intact");
}

for (const [type, nativeType, roomClass, resource] of specialtyRooms) {
  const save = fixture(specialtyPair(type));
  const [left, right] = save.vault.rooms.filter(record => record.type === nativeType);
  const id = right.deserializeID;
  const leftId = left.deserializeID;
  right.numberOfProductionCycle = 9;
  right.ExperienceRewardIsDirty = true;
  save.vault.storage.resources[resource] = 23;
  const before = codec.stringify(save);
  const info = edits.inspect(save);
  assert.equal(info.rooms.find(record => record.id === id).movable, true, `${type} can move`);
  assert.deepEqual(info.roomEdits[id].mergeTargets, [leftId], `${type} can merge with its neighbor`);
  assert.equal(info.roomEdits[id].canUpgrade, true);
  assert.equal(info.roomEdits[id].canRemove, true);

  const merged = edits.prepareMerge(save, id, leftId);
  const expected = codec.parse(before);
  Object.assign(room(expected, id), {col:10, mergeLevel:3});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, leftId)), 1);
  assert.equal(merged.before, before);
  assert.equal(merged.after, codec.stringify(expected), `${type} merge keeps the selected room and its history`);
  assert.deepEqual([merged.destination.id, merged.destination.width, merged.destination.level], [id, 9, 2]);
  assert.equal(room(expected, id).class, roomClass);

  const upgraded = edits.prepareUpgrade(codec.parse(merged.after), id);
  room(expected, id).level = 3;
  assert.equal(upgraded.before, merged.after);
  assert.equal(upgraded.after, codec.stringify(expected), `${type} upgrade changes only the room level`);
  assert.throws(() => edits.prepareUpgrade(codec.parse(upgraded.after), id), /maximum upgrade level/);

  const removed = edits.prepareRemove(codec.parse(upgraded.after), id);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, id)), 1);
  assert.equal(removed.before, upgraded.after);
  assert.equal(removed.after, codec.stringify(expected), `${type} removal changes only the room list, keeping vault-wide stock`);
  assert.equal(codec.stringify(save), before, "previews leave the source vault intact");

  const resident = save.dwellers.dwellers[0];
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item => item.dwellerId !== resident.serializeId);
  right.dwellers.push(resident.serializeId);
  right.currentStateName = "Working";
  right.currentState = {taskId:81, notificationId:"-1"};
  right.storage.resources = codec.parse(`{"${resource}":1.01234567890123456789}`);
  save.taskMgr.tasks.push({id:81, startTime:20, endTime:110, rescheduleToOldest:true, paused:false});
  const staffedBefore = codec.stringify(save);
  const staffedExpected = codec.parse(staffedBefore);
  const moved = edits.prepare(save, id, 2, 10);
  Object.assign(room(staffedExpected, id), {row:2, col:10});
  assert.equal(moved.before, staffedBefore);
  assert.equal(moved.after, codec.stringify(staffedExpected), `${type} move keeps its ID, worker, timer and stored production`);
  assert.deepEqual([moved.destination.id, moved.destination.width, moved.destination.level], [id, 6, 2]);
  const movedSave = codec.parse(moved.after);
  movedSave.dwellers.dwellers[0].savedRoom = id;
  staffedExpected.dwellers.dwellers[0].savedRoom = id;
  const upgradedStaffed = edits.prepareUpgrade(movedSave, id);
  room(staffedExpected, id).level = 3;
  assert.equal(upgradedStaffed.after, codec.stringify(staffedExpected), `${type} staffed upgrade preserves production`);
  assert.throws(() => edits.prepareRemove(save, id), /Vacate the room/);
  assert.throws(() => edits.prepareMerge(save, id, leftId), /Vacate the room/);
  assert.equal(codec.stringify(save), staffedBefore, "staffed previews and rejected edits leave the save intact");
}

{
  const save = fixture();
  const old = room(save, 10);
  const used = codec.parse(codec.stringify(old).replace('"numberOfProductionCycle":0', '"numberOfProductionCycle":12.00'));
  used.ExperienceRewardIsDirty = true;
  room(save, 9).numberOfProductionCycle = 7;
  save.vault.rooms.splice(save.vault.rooms.indexOf(old), 1, used);
  save.dwellers.dwellers[0].pendingExperienceReward = 15;
  const merged = edits.prepareMerge(save, 10, 9);
  const expected = codec.parse(merged.before);
  Object.assign(room(expected, 10), {col:3, mergeLevel:2, level:2});
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 9)), 1);
  assert.equal(merged.after, codec.stringify(expected), "merging previously used rooms preserves the selected room's history and dweller XP");

  const removed = edits.prepareRemove(codec.parse(merged.after), 10);
  expected.vault.rooms.splice(expected.vault.rooms.indexOf(room(expected, 10)), 1);
  assert.equal(removed.after, codec.stringify(expected), "removing a previously used room leaves dweller XP unchanged");
}

function refuses(operation, pattern, setup = () => {}, extra = []) {
  const save = fixture(extra);
  setup(save);
  const before = codec.stringify(save);
  assert.throws(() => operation(save), pattern);
  assert.equal(codec.stringify(save), before);
}

const buildAt = details => save => edits.prepareBuild(save, {...build, ...details});
const merge = (save, first = 10, second = 9) => edits.prepareMerge(save, first, second);
const remove = save => edits.prepareRemove(save, 8);
refuses(buildAt({type:"entrance"}), /supported room type/);
refuses(buildAt({size:4}), /supported room size/);
refuses(buildAt({type:"elevator", level:2}), /supported room size/);
refuses(buildAt({row:1, col:24}), /beyond the vault grid/);
refuses(buildAt({row:1, col:7}), /overlaps another room/);
refuses(buildAt({row:0, col:0}), /rocks or reserved terrain/);
refuses(buildAt({}), /rocks or reserved terrain/, save => save.vault.rocks.push({r:1,c:10}));
refuses(buildAt({row:2, col:18}), /Connect the destination/);
refuses(buildAt({type:"power", row:0, col:19, size:1, level:1}), /room it can merge with/, undefined,
  [{type:"power", row:0, col:16, size:1, level:1}]);
refuses(buildAt({type:"medbay", col:13, size:1, level:2}), /room it can merge with/, undefined,
  [{type:"medbay", row:1, col:10, size:1, level:2}]);
refuses(buildAt({type:"weight", col:13, size:1, level:2}), /room it can merge with/, undefined,
  [{type:"weight", row:1, col:10, size:1, level:2}]);
refuses(buildAt({type:"athletics", row:1, col:7, size:1}), /overlaps another room/);
refuses(buildAt({type:"fitness", row:1, col:24, size:1}), /beyond the vault grid/);
refuses(buildAt({type:"classroom", row:2, col:18, size:1}), /Connect the destination/);
refuses(buildAt({type:"game", size:4}), /supported room size/);
refuses(buildAt({type:"armory", level:4}), /supported room size/);
for (const [type] of workshops) {
  refuses(buildAt({type, level:1}), /supported room size/);
  refuses(buildAt({type, size:3, level:4}), /supported room size/);
}
refuses(buildAt({type:"weapon", col:18, size:3}), /beyond the vault grid/);
refuses(buildAt({type:"outfit", col:8, size:3}), /overlaps another room/);
refuses(buildAt({type:"weapon", size:3}), /rocks or reserved terrain/, save => save.vault.rocks.push({r:1,c:18}));
refuses(buildAt({}), /destination floor with no assigned robot/, save => room(save, 8).mrHandyList.push(55));
refuses(buildAt({}), /Resolve the vault incident/, save => { save.vault.emergencyData.active = true; });
refuses(buildAt({}), /room ID counter/, save => { save.constructMgr.roomDeserializeID = 8; });
refuses(buildAt({}), /room ID counter/, save => { save.dwellers.dwellers[0].savedRoom = 11; });
refuses(buildAt({}), /resource ledger/, save => { save.vault.storage.resources = null; });

refuses(merge, /adjacent room of the same type/, save => {
  room(save, 9).type = "Cafeteria";
});
refuses(merge, /at most three units/, save => {
  room(save, 9).mergeLevel = 3;
  room(save, 9).col = 10;
  room(save, 10).col = 19;
});
refuses(merge, /touch another room it can merge with/, save => {
  const added = {...room(save, 9), col:0, deserializeID:11};
  save.vault.rooms.push(added);
});
refuses(merge, /unsupported saved state/, save => { room(save, 9).unsupported = true; });
refuses(remove, /disconnect another room/, save => {
  save.vault.rooms.push(newVault.createRoom({type:"storage", row:1, col:3, size:1, level:1}, 11, []));
});
refuses(remove, /worker assignment|vacate the room/i, save => room(save, 8).dwellers.push(1));
refuses(remove, /worker assignment/, save => room(save, 8).deadDwellers.push(1));
refuses(remove, /patrol layout/, save => room(save, 4).mrHandyList.push(55));
refuses(remove, /rush timer/, save => { room(save, 8).rushTask = 10; });
refuses(remove, /unexpected production task/, save => { room(save, 8).currentState.taskId = 10; });
refuses(remove, /powered/, save => { room(save, 8).power = false; });
refuses(remove, /Resolve the vault incident/, save => { save.vault.emergencyData.active = true; });
refuses(remove, /assigned decorations/, save => { room(save, 8).assignedDecoration = "123"; });
refuses(remove, /Repair the room/, save => { room(save, 8).roomHealth.damageValue = 1; });
refuses(remove, /stored production and bonus/, save => { room(save, 8).storage.bonus.Food = 1; });
refuses(remove, /stored production and bonus/, save => {
  room(save, 8).storage.resources = codec.parse('{"Food":1e-1000}');
});
refuses(remove, /production history/, save => { room(save, 8).numberOfProductionCycle = 2.5; });
refuses(remove, /still references/, save => { save.dwellers.actors.push({savedRoom:8}); });
refuses(remove, /still references/, save => { save.happinessManager.rooms = [8]; });
refuses(remove, /still references/, save => { save.happinessManager.room8 = []; });
refuses(remove, /still references/, save => { save.objectiveMgr.example = {requirements:[{usedWeapons:[8]}]}; });

for (const [type, nativeType, , resource] of specialtyRooms.filter(([, , roomClass]) => roomClass === "Consumable")) {
  const pair = specialtyPair(type);
  const at = (save, col) => save.vault.rooms.find(room => room.type === nativeType && room.col === col);
  const removeConsumable = save => edits.prepareRemove(save, at(save, 13).deserializeID);
  const mergeConsumables = save => edits.prepareMerge(save, at(save, 13).deserializeID, at(save, 10).deserializeID);
  refuses(removeConsumable, /stored production and bonus/, save => { at(save, 13).storage.resources[resource] = 1; }, pair);
  refuses(mergeConsumables, /stored production and bonus/, save => { at(save, 10).storage.bonus[resource] = 1; }, pair);
  refuses(removeConsumable, /unsupported room or upgrade record/, save => { at(save, 13).class = "Production"; }, pair);
  refuses(mergeConsumables, /still references/, save => { save.dwellers.dwellers[0].savedRoom = at(save, 10).deserializeID; }, pair);
  refuses(save => edits.prepareUpgrade(save, at(save, 10).deserializeID), /would merge with an adjacent room/, undefined, pair);
  refuses(save => edits.prepare(save, at(save, 13).deserializeID, 1, planner.cols - 5), /beyond the vault grid/, undefined, pair);
}

{
  const layout = [workshopPlacement("weapon")];
  const workshopAt = (save, row = 1) => save.vault.rooms.find(record => record.row === row && record.col === 10);
  const id = save => workshopAt(save).deserializeID;
  const moveWorkshop = save => edits.prepare(save, id(save), 2, 10);
  const upgradeWorkshop = save => edits.prepareUpgrade(save, id(save));
  const removeWorkshop = save => edits.prepareRemove(save, id(save));
  refuses(save => edits.prepare(save, id(save), 2, 18), /beyond the vault grid/, undefined, layout);
  refuses(moveWorkshop, /overlaps rocks or reserved terrain/, save => { save.vault.rocks.push({r:2,c:18}); }, layout);
  refuses(moveWorkshop, /destination floor with no assigned robot/, save => {
    save.vault.rooms.find(record => record.type === "Elevator" && record.row === 2).mrHandyList.push(55);
  }, layout);
  refuses(moveWorkshop, /disconnect another room/, undefined, [...layout, {type:"storage", row:1, col:19, size:1, level:1}]);
  refuses(removeWorkshop, /disconnect another room/, undefined, [...layout, {type:"storage", row:1, col:19, size:1, level:1}]);
  refuses(moveWorkshop, /unsupported geometry/, save => { workshopAt(save).mergeLevel = 2; }, layout);
  refuses(removeWorkshop, /still references/, save => { save.dwellers.dwellers[0].savedRoom = id(save); }, layout);
  refuses(removeWorkshop, /assigned decorations/, save => { workshopAt(save).assignedDecoration = "123"; }, layout);
  refuses(removeWorkshop, /Repair the workshop|Repair the room/, save => { workshopAt(save).roomHealth.damageValue = 1; }, layout);
  refuses(save => edits.prepareMerge(save, id(save), workshopAt(save, 2).deserializeID), /fixed nine-column width/i, undefined,
    [...layout, {...workshopPlacement("weapon"), row:2}]);

  for (const operation of [moveWorkshop, upgradeWorkshop, removeWorkshop]) {
    refuses(operation, /room or upgrade record|unsupported upgrade record/, save => { workshopAt(save).class = "Facility"; }, layout);
    refuses(operation, /support|eligible room/i, save => { workshopAt(save).type = "UltraciteWeaponFactory"; }, layout);
    refuses(operation, /powered/, save => { workshopAt(save).power = false; }, layout);
    refuses(operation, /Resolve the vault incident/, save => { save.vault.emergencyData.active = true; }, layout);
  }

  refuses(removeWorkshop, /craft|workshop/i, save => { workshopAt(save).IngredientItemIds.push("ToyCar"); }, layout);
  refuses(removeWorkshop, /craft|workshop/i, save => { workshopAt(save).CraftingItemId = "BBGun"; }, layout);
  refuses(removeWorkshop, /craft|workshop/i, save => { workshopAt(save).CompletedTime = 1; }, layout);
  refuses(removeWorkshop, /craft|workshop/i, save => {
    const workshop = workshopAt(save);
    const progress = codec.stringify(workshop).replace('"CompletedTime":0', '"CompletedTime":1e-1000');
    save.vault.rooms.splice(save.vault.rooms.indexOf(workshop), 1, codec.parse(progress));
  }, layout);
}

function activeWorkshop() {
  const fixtureSave = fixture([workshopPlacement("weapon")]);
  const save = codec.parse(codec.stringify(fixtureSave).replace('"CompletedTime":0', '"CompletedTime":7.01234567890123456789'));
  const workshop = save.vault.rooms.find(record => record.type === "WeaponFactory");
  const worker = save.dwellers.dwellers[0];
  workshop.dwellers.push(worker.serializeId);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item => item.dwellerId !== worker.serializeId);
  workshop.currentStateName = "Working";
  workshop.currentState = {taskId:81, notificationId:"-1"};
  workshop.CraftingItemId = "BBGun";
  workshop.IngredientItemIds = ["ToyCar", "ToyCar"];
  save.taskMgr.tasks.push(codec.parse(
    '{"id":81,"startTime":20.01234567890123456789,"endTime":109.9876543210987654321,"paused":false,"rescheduleToOldest":true}'));
  save.taskMgr.id = 81;
  return {save, workshop, worker};
}

{
  const {save, workshop, worker} = activeWorkshop();
  const id = workshop.deserializeID;
  const before = codec.stringify(save);
  const moved = edits.prepare(save, id, 2, 10);
  const expected = codec.parse(before);
  Object.assign(room(expected, id), {row:2, col:10});
  assert.equal(moved.before, before);
  assert.equal(moved.after, codec.stringify(expected), "move keeps the recipe, ingredients, progress, worker and task exactly");
  assert.equal(codec.stringify(save), before);
  assert.throws(() => edits.prepareRemove(save, id), /craft|vacate/i);

  worker.savedRoom = id;
  workshop.currentState.notificationId = 19;
  const upgradeBefore = codec.stringify(save);
  const upgraded = edits.prepareUpgrade(save, id);
  const expectedUpgrade = codec.parse(upgradeBefore);
  room(expectedUpgrade, id).level = 3;
  assert.equal(upgraded.before, upgradeBefore);
  assert.equal(upgraded.after, codec.stringify(expectedUpgrade), "upgrade keeps the recipe, ingredients, progress, worker and task exactly");
  assert.throws(() => edits.prepare(save, id, 2, 10), /worker assignment/);
  assert.equal(codec.stringify(save), upgradeBefore);
}

{
  const {save, workshop, worker} = activeWorkshop();
  const id = workshop.deserializeID;
  workshop.dwellers = [];
  workshop.currentStateName = "Idle";
  workshop.currentState = {};
  save.taskMgr.tasks.pop();
  const before = codec.stringify(save);

  const moved = edits.prepare(save, id, 2, 10);
  const expectedMove = codec.parse(before);
  Object.assign(room(expectedMove, id), {row:2, col:10});
  assert.equal(moved.after, codec.stringify(expectedMove), "move preserves a queued craft in a vacant idle workshop");

  const upgraded = edits.prepareUpgrade(save, id);
  const expectedUpgrade = codec.parse(before);
  room(expectedUpgrade, id).level = 3;
  assert.equal(upgraded.after, codec.stringify(expectedUpgrade), "upgrade preserves a queued craft in a vacant idle workshop");
  assert.throws(() => edits.prepareRemove(save, id), /craft|workshop/i);
  assert.equal(codec.stringify(save), before);

  workshop.CraftingItemId = "";
  workshop.IngredientItemIds = [];
  workshop.CompletedTime = 0;
  workshop.dwellers = [worker.serializeId];
  assert.throws(() => edits.prepareRemove(save, id), /vacate the workshop/i);
}

for (const corrupt of [
  ({workshop}) => { workshop.CraftingItemId = " "; },
  ({workshop}) => { workshop.IngredientItemIds = [12]; },
  ({workshop}) => { workshop.IngredientItemIds = []; },
  ({workshop}) => { workshop.CompletedTime = -1; },
  ({workshop}) => { workshop.currentState.notificationId = {}; },
  ({workshop}) => { workshop.currentState.unknownTask = 12; },
  ({workshop}) => { workshop.currentStateName = "RoomSkipingTime"; },
  ({save}) => { save.taskMgr.tasks.find(task => task.id === 81).paused = true; },
  ({save}) => { save.taskMgr.tasks.pop(); },
  ({save}) => { save.vault.roomConsumption.taskIdOnline = "81"; }
]) {
  const input = activeWorkshop();
  corrupt(input);
  const {save, workshop} = input;
  const id = workshop.deserializeID;
  const before = codec.stringify(save);
  assert.throws(() => edits.prepare(save, id, 2, 10), /craft|workshop|idle or working/i);
  assert.throws(() => edits.prepareUpgrade(save, id), /craft|workshop|idle or working/i);
  assert.equal(codec.stringify(save), before, "blocked edits leave the malformed workshop save intact");
}

{
  const pair = specialtyPair("fitness");
  const at = (save, col) => save.vault.rooms.find(record => record.type === "SuperRoom2" && record.col === col);
  const moveTraining = save => edits.prepare(save, at(save, 13).deserializeID, 2, 10);
  const mergeTraining = save => edits.prepareMerge(save, at(save, 13).deserializeID, at(save, 10).deserializeID);
  const removeTraining = save => edits.prepareRemove(save, at(save, 13).deserializeID);
  const upgradeTraining = save => edits.prepareUpgrade(save, at(save, 13).deserializeID);
  refuses(moveTraining, /unsupported room or upgrade record/, save => { at(save, 13).class = "Production"; }, pair);
  refuses(upgradeTraining, /would merge with an adjacent room/, save => { at(save, 10).level = 3; }, pair);
  refuses(save => edits.prepare(save, at(save, 13).deserializeID, 2, 13), /touch a room it can merge with/, undefined,
    [...pair, {type:"fitness", row:2, col:10, size:1, level:2}]);
  refuses(moveTraining, /overlaps rocks or reserved terrain/, save => { save.vault.rocks.push({r:2,c:10}); }, pair);
  refuses(moveTraining, /destination floor with no assigned robot/, save => {
    save.vault.rooms.find(record => record.type === "Elevator" && record.row === 2).mrHandyList.push(55);
  }, pair);
  refuses(save => edits.prepare(save, at(save, 10).deserializeID, 2, 10), /disconnect another room/, undefined, pair);
  refuses(save => edits.prepareRemove(save, at(save, 10).deserializeID), /disconnect another room/, undefined, pair);

  for (const field of ["slots", "dwellerWithPendingCompleteTraining", "dwellers"]) {
    const occupied = field === "slots" ? {needLvUp:false, dwellerID:1, taskID:-2} : 1;
    const occupiedRoom = (save, col) => {
      save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item => item.dwellerId !== 1);
      const trainingRoom = at(save, col);
      trainingRoom[field].push(occupied);
      if (field === "dwellers") trainingRoom.currentStateName = "Working";
    };
    refuses(removeTraining, /training|worker assignment|vacate/i, save => occupiedRoom(save, 13), pair);
    refuses(mergeTraining, /training|worker assignment|vacate/i, save => occupiedRoom(save, 13), pair);
    refuses(mergeTraining, /training|worker assignment|vacate/i, save => occupiedRoom(save, 10), pair);
  }
  refuses(removeTraining, /still references/, save => { save.dwellers.actors.push({savedRoom:at(save, 13).deserializeID}); }, pair);
  refuses(mergeTraining, /still references/, save => { save.dwellers.dwellers[0].savedRoom = at(save, 10).deserializeID; }, pair);
}

function activeTraining() {
  const save = fixture(specialtyPair("fitness"));
  const trainingRoom = save.vault.rooms.find(record => record.type === "SuperRoom2" && record.col === 13);
  const trainees = save.dwellers.dwellers.slice(0, 2);
  const pending = save.dwellers.dwellers[2].serializeId;
  const ids = trainees.map(person => person.serializeId);
  const admitted = new Set([...ids, pending]);
  save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(item =>
    !admitted.has(item.dwellerId));
  trainingRoom.currentStateName = "Working";
  trainingRoom.dwellers = ids;
  trainingRoom.slots = [
    {needLvUp:false, dwellerID:ids[0], taskID:81},
    {needLvUp:true, dwellerID:ids[1], taskID:82}
  ];
  trainingRoom.dwellerWithPendingCompleteTraining = [pending];
  save.taskMgr.tasks.push(
    codec.parse('{"id":81,"startTime":20.01234567890123456789,"endTime":109.9876543210987654321,"paused":false,"rescheduleToOldest":true}'),
    {id:82, startTime:20, endTime:110, paused:false, rescheduleToOldest:false}
  );
  save.taskMgr.id = 82;
  return {save, trainingRoom, trainees};
}

{
  const {save, trainingRoom, trainees} = activeTraining();
  const id = trainingRoom.deserializeID;
  const before = codec.stringify(save);
  const moved = edits.prepare(save, id, 2, 10);
  const expected = codec.parse(before);
  Object.assign(room(expected, id), {row:2, col:10});
  assert.equal(moved.before, before);
  assert.equal(moved.after, codec.stringify(expected), "move keeps active and pending training data and exact timer tokens");
  assert.equal(codec.stringify(save), before);

  trainees[0].savedRoom = id;
  const upgradeBefore = codec.stringify(save);
  const upgraded = edits.prepareUpgrade(save, id);
  const expectedUpgrade = codec.parse(upgradeBefore);
  room(expectedUpgrade, id).level = 3;
  assert.equal(upgraded.before, upgradeBefore);
  assert.equal(upgraded.after, codec.stringify(expectedUpgrade), "upgrade keeps active and pending training data and exact timer tokens");
  assert.throws(() => edits.prepare(save, id, 2, 10), /worker assignment|training/i);
  assert.equal(codec.stringify(save), upgradeBefore);
}

{
  const {save, trainingRoom} = activeTraining();
  trainingRoom.slots = [];
  trainingRoom.dwellerWithPendingCompleteTraining = [];
  save.taskMgr.tasks = [];
  const id = trainingRoom.deserializeID;
  const {rooms, roomEdits} = edits.inspect(save);
  assert.equal(rooms.find(record => record.id === id).movable, true, "trainees can still be walking to a Working room");
  assert.equal(roomEdits[id].canUpgrade, true);
  assert.equal(roomEdits[id].canRemove, false);
  assert.equal(roomEdits[id].canMerge, false);
}

for (const corrupt of [
  ({trainingRoom}) => { delete trainingRoom.slots; },
  ({trainingRoom}) => { trainingRoom.dwellerWithPendingCompleteTraining = {}; },
  ({trainingRoom}) => { trainingRoom.slots[0].needLvUp = "true"; },
  ({trainingRoom}) => { trainingRoom.slots[1].dwellerID = trainingRoom.slots[0].dwellerID; },
  ({trainingRoom}) => { trainingRoom.slots[1].taskID = trainingRoom.slots[0].taskID; },
  ({save}) => { save.taskMgr.tasks.find(task => task.id === 81).paused = true; },
  ({save}) => { save.taskMgr.tasks = save.taskMgr.tasks.filter(task => task.id !== 81); },
  ({save}) => { save.taskMgr.tasks.push(codec.parse('{"id":81.0}')); },
  ({save}) => { save.taskMgr.tasks.push({id:"81"}); },
  ({save}) => { room(save, 9).rushTask = 81; },
  ({save}) => { save.vault.roomConsumption.taskIdOnline = "81"; },
  ({save}) => { save.vault.emergencyData.randomEventTaskId = 81; },
  ({save, trainingRoom}) => {
    const other = save.vault.rooms.find(record => record.type === "SuperRoom2" && record !== trainingRoom);
    other.slots.push({needLvUp:false, dwellerID:4, taskID:81});
  }
]) {
  const input = activeTraining();
  corrupt(input);
  const {save, trainingRoom} = input;
  const id = trainingRoom.deserializeID;
  const before = codec.stringify(save);
  assert.throws(() => edits.prepare(save, id, 2, 10), /training/i);
  assert.throws(() => edits.prepareUpgrade(save, id), /training/i);
  assert.equal(codec.stringify(save), before, "blocked edits leave the malformed training save intact");
}

console.log("PASS: loaded-vault room builds and edits, exact training, workshop and Ultracite saves, and layout, worker and destructive edit guards");
