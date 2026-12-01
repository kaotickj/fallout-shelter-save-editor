// Run with: node tests/unlock-recipes.test.js
// Execute the real browser controller with minimal browser/Angular stubs.
function runTests(source, preset) {
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  function equal(actual, expected, message) {
    check(JSON.stringify(actual) === JSON.stringify(expected), message);
  }
  function editor(save) {
    var scope = {};
    var messages = [];
    var jquery = { ready: function () {}, on: function () { return jquery; } };
    var sjcl = {
      codec: { hex: { toBits: function () {} } },
      beware: { "CBC mode is dangerous because it doesn't protect message integrity.": function () {} }
    };
    var document = { getElementById: function () {
      return { addEventListener: function () {} };
    } };
    var angular = { module: function () {
      return { controller: function (name, controller) { controller(scope); } };
    } };
    new Function("sjcl", "document", "$", "angular", "alert", source)(
      sjcl, document, function () { return jquery; }, angular,
      function (message) { messages.push(message); }
    );
    scope.save = save;
    return { scope: scope, messages: messages };
  }
  function saveWith(survival) {
    return { vault: { LunchBoxesByType: [], wasteland: { teams: [] } }, survivalW: survival };
  }
  var empty = editor(saveWith({ recipes: [] }));
  empty.scope.unlockrecipes();
  var catalog = empty.scope.save.survivalW.recipes.slice();
  check(catalog.length >= 381, "expanded catalog must retain at least 381 recipe IDs");
  check(new Set(catalog).size === catalog.length, "catalog must have unique IDs");
  check(catalog.indexOf("Shotgun_Rusty") !== -1 && catalog.indexOf("PowerArmor_51f") !== -1,
    "weapon and outfit recipes must both be included");

  var legacyMode = editor(saveWith({ recipes: [] }));
  legacyMode.scope.unlockrecipes(true);
  var originalCatalog = legacyMode.scope.save.survivalW.recipes.slice();
  check(originalCatalog.length === 301, "legacy mode must retain 301 IDs");
  equal(catalog.slice(0, 301), originalCatalog, "expanded catalog must retain original IDs and order");
  ["BOSAssaultRifle", "GaussPistol_Focused", "PlasmaCaster", "NCR_Ranger", "Vault33Suit"].forEach(function (id) {
    check(catalog.indexOf(id) !== -1 && originalCatalog.indexOf(id) === -1, "new recipe missing: " + id);
  });
  ["CafeteriaAnniversary", "WeaponFactory_Ultracite", "None", "Fist"].forEach(function (id) {
    check(catalog.indexOf(id) === -1, "non-equipment ID added: " + id);
  });
  var legacyExisting = editor(saveWith({ recipes: ["Vault33Suit", "FutureWeapon_Test"] }));
  legacyExisting.scope.unlockrecipes(true);
  equal(legacyExisting.scope.save.survivalW.recipes, ["Vault33Suit", "FutureWeapon_Test"].concat(originalCatalog),
    "legacy mode must preserve newer unlocked recipes");
  legacyExisting.scope.unlockrecipes(true);
  check(legacyExisting.scope.save.survivalW.recipes.length === 303, "legacy mode must be idempotent");
  legacyExisting.scope.unlockrecipes();
  check(legacyExisting.scope.save.survivalW.recipes.length === catalog.length + 1, "expanded mode adds previously locked recipes");

  var existing = ["FutureWeapon_Test", "PowerArmor_51f", "FutureOutfit_Test", "Shotgun_Rusty"];
  var survival = { recipes: existing.slice(), weapons: ["unchanged"], outfits: ["unchanged"] };
  var e = editor(saveWith(survival));
  var before = JSON.parse(JSON.stringify(e.scope.save));
  e.scope.unlockrecipes();
  var expected = existing.concat(catalog.filter(function (id) { return existing.indexOf(id) === -1; }));
  equal(survival.recipes, expected, "newer and known IDs must be preserved in their original order");
  before.survivalW.recipes = expected;
  equal(e.scope.save, before, "no unrelated save data may change");
  check(new Set(survival.recipes).size === survival.recipes.length, "no new duplicates");
  e.scope.unlockrecipes();
  equal(survival.recipes, expected, "repeat activation must be idempotent");

  var duplicate = editor(saveWith({ recipes: ["FutureWeapon_Test", "FutureWeapon_Test", "Shotgun_Rusty"] }));
  duplicate.scope.unlockrecipes();
  equal(duplicate.scope.save.survivalW.recipes.slice(0, 3),
    ["FutureWeapon_Test", "FutureWeapon_Test", "Shotgun_Rusty"], "existing duplicate data must not be rewritten");

  var populated = editor(saveWith({ recipes: catalog.concat(["FutureOutfit_Test"]) }));
  var complete = populated.scope.save.survivalW.recipes.slice();
  populated.scope.unlockrecipes();
  equal(populated.scope.save.survivalW.recipes, complete, "already complete saves must remain unchanged");

  var legacy = editor(JSON.parse(JSON.stringify(preset)));
  check(legacy.scope.save.survivalW.recipes === undefined, "fixture must omit recipes");
  legacy.scope.unlockrecipes();
  equal(legacy.scope.save.survivalW.recipes, catalog, "bundled legacy preset must initialize recipes");

  [null, {}, "invalid", [123], [{ id: "FutureWeapon_Test" }]].forEach(function (invalid) {
    var bad = editor(saveWith({ recipes: invalid }));
    var before = JSON.stringify(bad.scope.save);
    bad.scope.unlockrecipes();
    check(JSON.stringify(bad.scope.save) === before, "unsupported recipe format must not be modified");
    check(bad.messages[0].indexOf("Unable") === 0, "unsupported recipe format must report failure");
  });
  [undefined, null, [], "invalid"].forEach(function (invalid) {
    var bad = editor(saveWith(invalid));
    var before = JSON.stringify(bad.scope.save);
    bad.scope.unlockrecipes();
    check(JSON.stringify(bad.scope.save) === before, "unsupported survivalW format must not be modified");
    check(bad.messages[0].indexOf("Unable") === 0, "unsupported survivalW format must report failure");
  });
  return "PASS: expanded and legacy catalogs, mode switching, preservation, unrelated data, idempotence, existing duplicates, complete save, legacy preset, invalid formats";
}

if (typeof require !== "undefined" && require.main === module) {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.resolve(__dirname, "..");
  console.log(runTests(fs.readFileSync(path.join(root, "js/recipe-catalog.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "js/shelter.js"), "utf8"),
    JSON.parse(fs.readFileSync(path.join(root, "presets/NewSave.json"), "utf8"))));
}
