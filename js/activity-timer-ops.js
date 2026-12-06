/* Edit native saved work without changing activity ownership or scheduled ticks. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = codec => factory(codec, require("./vault-tasks.js")(codec), require("./activity-timer-data.js"));
  } else {
    root.activityTimerOps = factory(root.saveJSON, root.vaultTasks, root.activityTimerData);
  }
}(typeof globalThis === "object" ? globalThis : this, function (codec, tasks, data) {
  "use strict";

  const workshops = new Map([
    ["WeaponFactory", "Weapon Workshop"], ["OutfitFactory", "Outfit Workshop"], ["DesignFactory", "Theme Workshop"]
  ]);
  const training = new Map([
    ["Gym", [1, "Strength"]], ["Armory", [2, "Perception"]], ["SuperRoom2", [3, "Endurance"]],
    ["Bar", [4, "Charisma"]], ["Classroom", [5, "Intelligence"]], ["Dojo", [6, "Agility"]], ["Casino", [7, "Luck"]]
  ]);
  const recipeSeconds = new Map(Object.entries(data.crafting).map(([room, groups]) =>
    [room, new Map(groups.flatMap(([seconds, ids]) => ids.map(id => [id, seconds])))]));
  const record = value => !!value && typeof value === "object" && !Array.isArray(value);
  const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function exactInteger(object, key, min = 0, max = Number.MAX_SAFE_INTEGER) {
    const n = object?.[key];
    return Number.isSafeInteger(n) && n >= min && n <= max && codec.numberToken(object, key) === String(n);
  }

  function check(condition, message) {
    if (!condition) throw Error(message);
  }

  function dwellerRecords(save) {
    const people = new Map(), assignments = new Map(), away = new Set(), slots = new Map();
    const roster = save.dwellers?.dwellers;
    const waiting = save.dwellerSpawner?.dwellersWaiting;
    const teams = save.vault.wasteland?.teams;
    check(Array.isArray(roster) && Array.isArray(waiting) && Array.isArray(teams),
      "The dweller roster, entrance queue or expedition list is unavailable.");
    for (const dweller of roster) {
      check(exactInteger(dweller, "serializeId", 0, 32767) && !people.has(dweller.serializeId),
        "The vault contains an invalid or duplicate dweller ID.");
      people.set(dweller.serializeId, dweller);
    }
    function declaredId(owner, key, label) {
      check(exactInteger(owner, key, 0, 32767) && people.has(owner[key]),
        "The vault contains an invalid " + label + " dweller reference.");
      return owner[key];
    }

    function declaredIds(list, label) {
      check(Array.isArray(list), "The " + label + " dweller list is unavailable.");
      return list.map((id, index) => declaredId(list, index, label));
    }

    for (const entry of waiting) {
      if (["MrHandy", 2, "2"].includes(entry?.charType)) continue;
      check(["Dweller", 1, "1"].includes(entry?.charType), "The vault contains an unsupported entrance queue record.");
      away.add(declaredId(entry, "dwellerId", "entrance"));
    }
    for (const team of teams) for (const id of declaredIds(team?.dwellers, "expedition")) away.add(id);
    for (const room of save.vault.rooms) {
      for (const id of declaredIds(room?.dwellers, "room assignment")) assignments.set(id, (assignments.get(id) || 0) + 1);
      for (const id of declaredIds(room.deadDwellers, "deceased")) away.add(id);
      if (room.type === "LivingQuarters") {
        check(Array.isArray(room.children), "The nursery dweller list is unavailable.");
        for (const child of room.children) away.add(declaredId(child, "dwellerID", "nursery"));
      }
      if (Array.isArray(room.slots)) for (const slot of room.slots) {
        if (exactInteger(slot, "dwellerID", -2, -2)) continue;
        const id = declaredId(slot, "dwellerID", "training slot");
        slots.set(id, (slots.get(id) || 0) + 1);
      }
      if (Array.isArray(room.dwellerWithPendingCompleteTraining)) {
        for (const id of declaredIds(room.dwellerWithPendingCompleteTraining, "pending training")) {
          slots.set(id, (slots.get(id) || 0) + 1);
        }
      }
    }
    return {people, assignments, away, slots};
  }

  function availableWorker(id, room, records) {
    const dweller = records.people.get(id);
    if (!dweller || !room.dwellers.includes(id) || records.away.has(id) || records.assignments.get(id) !== 1) return false;
    return record(dweller.health) && Number.isFinite(dweller.health.healthValue) && dweller.health.healthValue > 0 &&
      (!owns(dweller.health, "permaDeath") || dweller.health.permaDeath === false) &&
      exactInteger(dweller.experience, "currentLevel", 1, 50) &&
      ["WillGoToWasteland", "WillBeEvicted", "IsEvictedWaitingForFollowers", "wasTemporarilyAssigned"].every(key =>
        !owns(dweller, key) || dweller[key] === false) &&
      (!owns(dweller, "savedRoom") || exactInteger(dweller, "savedRoom", -1) &&
        [-1, room.deserializeID].includes(dweller.savedRoom));
  }

  function status(room, kind, uniqueRoom) {
    if (!uniqueRoom) return "The room ID is missing or duplicated.";
    if (room.class !== kind || !exactInteger(room, "level", 1, 3) || room.roomOutline !== false ||
        room.power !== true || !record(room.currentState)) return "The room needs a supported powered state.";
    if (room.currentStateName !== "Working") return "The room must be working.";
    return "";
  }

  function addCraft(rows, room, key, location, blocked, records, registry) {
    if (!room.CraftingItemId) return;
    const label = workshops.get(room.type) + location;
    const full = recipeSeconds.get(room.type).get(room.CraftingItemId);
    const saved = room.CompletedTime;
    const reason = blocked || (!full ? "This recipe has no verified base work duration." : "") ||
      (!Array.isArray(room.IngredientItemIds) || !room.IngredientItemIds.length ||
        room.IngredientItemIds.some(id => typeof id !== "string" || !id || id.trim() !== id)
        ? "The reserved recipe ingredients are unavailable." : "") ||
      (!room.dwellers.length || !room.dwellers.every(id => availableWorker(id, room, records))
        ? "The workshop needs valid assigned workers." : "") ||
      (!tasks.active(registry, room.currentState, "taskId") ? "The crafting task is missing, paused, shared or outside its saved clock." : "") ||
      (!Number.isFinite(saved) || saved < 0 || Math.fround(saved) >= full
        ? "Collect finished crafts in the game or restart this craft there." : "");
    rows.push({key, label, recipe: room.CraftingItemId, reason, field: "CompletedTime", owner: room,
      saved, full, minimum: 0, unit: "base recipe seconds"});
  }

  function addTraining(rows, room, roomIndex, location, blocked, records, registry) {
    const [index, special] = training.get(room.type);
    const pending = room.dwellerWithPendingCompleteTraining;
    for (const [slotIndex, slot] of (Array.isArray(room.slots) ? room.slots : []).entries()) {
      const id = slot?.dwellerID;
      if (id === -2) continue;
      const dweller = records.people.get(id);
      const name = dweller && [dweller.name, dweller.lastName].filter(value => typeof value === "string").join(" ").trim();
      const label = (name || "Dweller " + (id ?? "unknown")) + " · " + special + location;
      const stats = dweller?.stats?.stats;
      const stat = Array.isArray(stats) && stats.length === 8 ? stats[index] : null;
      const full = data.specialXP[stat?.value];
      const minimum = stat?.value === 1 ? 0 : data.specialXP[stat?.value - 1];
      const saved = stat?.exp;
      const reason = blocked || (slot?.needLvUp !== false || !Array.isArray(pending) || pending.includes(id)
        ? "Collect the pending training in the game before adjusting the timer." : "") ||
        (!exactInteger(slot, "dwellerID", 0, 32767) || records.slots.get(id) !== 1 || !availableWorker(id, room, records)
          ? "The training slot needs one valid resident assigned to this room." : "") ||
        (!tasks.active(registry, slot, "taskID") ? "The training task is missing, paused, shared or outside its saved clock." : "") ||
        (!exactInteger(stat, "value", 1, 9) || !Number.isFinite(saved) || saved < minimum || Math.fround(saved) >= full
          ? "The resident has maxed SPECIAL, pending training or an unsupported XP record." : "");
      rows.push({key: roomIndex + ":" + slotIndex, label, special, nextLevel: stat?.value + 1, reason,
        field: "exp", owner: stat, saved, full, minimum, unit: "SPECIAL XP"});
    }
  }

  function activities(save) {
    const vault = save?.vault;
    check(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" && vault?.VaultMode === "Normal" &&
      [save.seasonId, vault.seasonId].every(id => id == null || id === ""),
      "Activity timers support Normal Fallout Shelter 2.7.0 vaults.");
    check(vault.emergencyData?.active === false, "Resolve the vault incident in the game before adjusting activity timers.");
    check(Array.isArray(vault.rooms), "The vault room list is unavailable.");
    const records = dwellerRecords(save);
    const registry = tasks.read(save);
    const counts = new Map(), rows = [];
    for (const room of vault.rooms) counts.set(room.deserializeID, (counts.get(room.deserializeID) || 0) + 1);
    for (const [index, room] of vault.rooms.entries()) {
      if (!workshops.has(room.type) && !training.has(room.type)) continue;
      const uniqueRoom = exactInteger(room, "deserializeID") && counts.get(room.deserializeID) === 1;
      const location = exactInteger(room, "row", 0, 30) && exactInteger(room, "col", 0, 25)
        ? " (floor " + (room.row + 1) + ", column " + (room.col + 1) + ")" : "";
      if (workshops.has(room.type)) {
        addCraft(rows, room, index + ":craft", location, status(room, "Crafting", uniqueRoom), records, registry);
      } else {
        addTraining(rows, room, index, location, status(room, "Training", uniqueRoom), records, registry);
      }
    }
    return rows;
  }

  const remaining = (row, saved) => 100 * (row.full - saved) / (row.full - row.minimum);

  function describe(row) {
    const {key, label, recipe, special, nextLevel, reason, saved, unit} = row;
    return {key, label, recipe, special, nextLevel, reason, saved, unit,
      remaining: reason ? null : remaining(row, saved)};
  }

  function prepare(save, key, percent) {
    check(Number.isFinite(percent) && percent >= 0.01 && percent <= 100,
      "Enter remaining work from 0.01 to 100 percent.");
    const before = codec.stringify(save);
    const copy = codec.parse(before);
    const row = activities(copy).find(row => row.key === key);
    check(row, "Select an active craft or training slot.");
    check(!row.reason, row.reason);
    const target = Math.fround(row.full - (row.full - row.minimum) * percent / 100);
    check(target >= row.minimum && target < row.full, "Choose a remaining percentage below the completion point.");
    check(target !== Math.fround(row.saved), "This percentage leaves the activity unchanged.");
    row.owner[row.field] = target;
    return {before, after: codec.stringify(copy), preview: {...describe(row), target,
      targetRemaining: remaining(row, target)}};
  }

  return Object.freeze({inspect: save => activities(save).map(describe), prepare});
}));
