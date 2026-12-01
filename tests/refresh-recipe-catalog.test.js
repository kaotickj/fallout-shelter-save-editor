// Run with: node tests/refresh-recipe-catalog.test.js
function runRefreshTests(api, legacy, current, discovery) {
  const { fromExports, fromPrefab, buildUpdate, render, parseGenerated } = api;
  function check(ok, message) { if (!ok) throw new Error(message); }
  function rejects(fn, message) { let threw = false; try { fn(); } catch (_) { threw = true; } check(threw, message); }
  const known = [...legacy, ...current.additionalRecipes];
  const version = current.gameVersion;
  const nextVersion = (Number(version.split(".")[0]) + 1) + ".0.0";
  const next = buildUpdate(legacy, current, { gameVersion: nextVersion, ids: [...known, "FutureRecipe_Test"] }, {kind:"test"});
  check(next.additionalRecipes.length === current.additionalRecipes.length + 1, "append one new ID");
  check(next.additionalRecipes[next.additionalRecipes.length - 1] === "FutureRecipe_Test", "new ID missing");
  check(JSON.stringify(next.additionalRecipes.slice(0, -1)) === JSON.stringify(current.additionalRecipes), "existing order changed");
  check(buildUpdate(legacy, next, {gameVersion: nextVersion, ids: [...known, "FutureRecipe_Test"]}, {kind:"test"}) === next, "repeat must be a no-op");
  check(buildUpdate(legacy, current, {gameVersion: version, ids: known}, {kind:"test"}) === current, "same release and IDs must be a no-op");
  rejects(() => buildUpdate(legacy, current, {gameVersion:"0.0.0", ids:known}, {}), "downgrade accepted");
  rejects(() => buildUpdate(legacy, current, {gameVersion:nextVersion, ids:known.slice(1)}, {}), "missing known ID accepted");
  rejects(() => buildUpdate(legacy, current, {gameVersion:nextVersion, ids:[...known, known[0]]}, {}), "duplicate accepted");
  rejects(() => buildUpdate(legacy, current, {gameVersion:nextVersion, ids:[...known, 'invalid; alert(1)']}, {}), "invalid ID accepted");
  const exportData = fromExports({gameVersion:"3.0.0",counts:{recipes:3,weapons:2,outfits:1}}, {recipes:["W","O","Theme"]}, [{id:"W"},{id:"NotCraftable"}], [{id:"O"}]);
  check(JSON.stringify(exportData.ids) === '["W","O"]', "non-item recipe not excluded");
  rejects(() => fromExports({gameVersion:"3.0.0",counts:{recipes:9,weapons:1,outfits:1}}, {recipes:["W","O"]}, [{id:"W"}], [{id:"O"}]), "metadata mismatch accepted");
  const prefab = ["- name: Weapon", "  m_WeaponId: W", "  m_canBeRecipe: 1", "- name: Uncraftable", "  m_WeaponId: NotCraftable", "  m_canBeRecipe: 0", "- name: Outfit", "  m_outfitId: O", "  m_canBeRecipe: 0", "  m_recipeData:", "    m_isInitiallyAvailable: 1", "- name: Theme", "  m_themeId: Theme"].join("\n");
  check(JSON.stringify(fromPrefab(prefab,"3.0.0").ids) === '["W","O"]', "prefab filtering failed");
  rejects(() => fromPrefab("invalid", "3.0.0"), "incomplete prefab accepted");
  check(JSON.stringify(parseGenerated(render(next))) === JSON.stringify(next), "generated catalog roundtrip failed");
  if (discovery) {
    check(discovery.ids.length === known.length && known.every(id => discovery.ids.includes(id)), "initial source mismatch");
  }
  return "PASS: append, idempotence, downgrade and removal guards, invalid inputs, craftability filtering, provenance data and generated catalog";
}
if (typeof require !== "undefined" && require.main === module) {
  const fs = require("node:fs"), path = require("node:path");
  const api = require("../scripts/refresh-recipe-catalog.js");
  const root = path.resolve(__dirname, "..");
  console.log(runRefreshTests(api, api.readLegacy(fs.readFileSync(path.join(root,"js/shelter.js"),"utf8")), api.parseGenerated(fs.readFileSync(path.join(root,"js/recipe-catalog.js"),"utf8"))));
}
