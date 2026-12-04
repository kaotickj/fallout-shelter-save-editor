/* Prepare a selected-dweller edit without writing to the working save. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.dwellerBatch = factory(root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (codec) {
  "use strict";

  // Character minimum experience from the Steam 2.7.0 DwellerLevels assets.
  const minimumXP = [
    null, 0, 3600, 16200, 28350, 40500, 55080, 69660, 84240, 98820, 113400,
    139320, 165240, 191160, 217080, 243000, 267300, 291600, 315900, 340200, 364500,
    388800, 413100, 437400, 461700, 486000, 534600, 583200, 631800, 680400, 729000,
    810000, 891000, 972000, 1053000, 1134000, 1215000, 1296000, 1377000, 1458000,
    1539000, 1684800, 1830600, 1976400, 2122200, 2268000, 2397600, 2527200, 2656800,
    2786400, 2916000
  ];
  const transit = ["WillGoToWasteland", "WillBeEvicted", "IsEvictedWaitingForFollowers"];
  const slotKeys = ["id", "type", "hasBeenAssigned", "hasRandonWeaponBeenAssigned"];
  const own = (record, key) => Object.prototype.hasOwnProperty.call(record, key);
  const isRecord = value => !!value && typeof value === "object" && !Array.isArray(value);
  const supportedVersion = save => typeof save.appVersion === "string" && save.appVersion.trim() === "2.7.0";

  function requireCondition(condition, message) {
    if (!condition) throw Error(message);
  }

  function integer(record, key, min, max) {
    const value = record?.[key];
    return !!record && own(record, key) && Number.isInteger(value) && value >= min && value <= max &&
      codec.numberToken(record, key) === String(value);
  }

  function idSet(list, field, location) {
    requireCondition(Array.isArray(list), "The " + location + " list is unavailable.");
    return new Set(Array.from(list, (row, index) => {
      const owner = field ? row : list;
      const key = field || index;
      requireCondition(integer(owner, key, 0, 32767), "The " + location + " list contains an invalid dweller ID.");
      return owner[key];
    }));
  }

  function eligibility(save) {
    const roster = save?.dwellers?.dwellers;
    const rooms = save?.vault?.rooms;
    const teams = save?.vault?.wasteland?.teams;
    const queue = save?.dwellerSpawner?.dwellersWaiting;
    requireCondition(Array.isArray(roster) && Array.isArray(rooms) && Array.isArray(teams) &&
      Array.isArray(queue) && rooms.every(isRecord) && teams.every(isRecord) && queue.every(isRecord),
      "The roster, entrance queue, rooms or expeditions could not be read.");
    const excluded = new Map();
    function exclude(ids, reason) {
      for (const id of ids) excluded.set(id, reason);
    }
    for (const team of teams) exclude(idSet(team.dwellers, null, "expedition"), "On an expedition");
    exclude(idSet(queue.filter(row => row.charType === "Dweller" || own(row, "dwellerId")), "dwellerId", "entrance queue"), "Waiting at the entrance");
    for (const room of rooms) {
      if (room.type === "LivingQuarters") exclude(idSet(room.children ?? [], "dwellerID", "childhood"), "Child dweller");
      exclude(idSet(room.deadDwellers ?? [], null, "deceased resident"), "Deceased");
    }
    const counts = new Map();
    for (const row of roster) {
      requireCondition(integer(row, "serializeId", 0, 32767), "The roster contains an invalid dweller ID.");
      counts.set(row.serializeId, (counts.get(row.serializeId) || 0) + 1);
    }
    return roster.map((row, index) => {
      const id = row.serializeId;
      let reason = excluded.get(id) || "";
      if (counts.get(id) !== 1) reason = "Duplicate resident ID";
      else if (!reason && (!isRecord(row.health) || row.health.permaDeath !== false ||
        !Number.isFinite(row.health.healthValue) || row.health.healthValue <= 0)) reason = "Living status unavailable";
      else if (!reason && transit.some(key => own(row, key) && row[key] !== false)) reason = "Leaving the vault";
      return {id, index, reason};
    });
  }

  function applyLevel(row, target) {
    requireCondition(Number.isInteger(target) && target >= 1 && target <= 50, "Choose a whole level from 1 to 50.");
    const xp = row.experience;
    requireCondition(isRecord(xp) && integer(xp, "currentLevel", 1, 50), "The current level is invalid.");
    requireCondition(target >= xp.currentLevel, "Choose a level at least as high as the current level.");
    if (target === xp.currentLevel) return null;
    requireCondition(Number.isFinite(xp.experienceValue) && xp.experienceValue >= 0 &&
      xp.experienceValue <= minimumXP[xp.currentLevel + 1] && xp.needLvUp === false &&
      ["storage", "accum", "wastelandExperience"].every(key => integer(xp, key, 0, 0)) &&
      integer(row, "pendingExperienceReward", 0, 0), "Collect the pending experience or level-up in the game first.");
    requireCondition(integer(row.health, "lastLevelUpdated", 1, xp.currentLevel) &&
      Number.isFinite(row.health.maxHealth) && row.health.maxHealth > 0, "The current level and health record do not agree.");
    const previous = xp.currentLevel;
    xp.currentLevel = target;
    xp.experienceValue = minimumXP[target];
    return previous + " → " + target;
  }

  function applyEquipment(row, type, item, catalog) {
    const slot = type === "Outfit" ? "equipedOutfit" : "equipedWeapon";
    const old = row[slot];
    if (old?.id === item.id && old.type === type) return null;
    requireCondition(item.genders === undefined || integer(row, "gender", 1, 2) && item.genders.includes(row.gender),
      "The outfit is unavailable for this dweller.");
    if (type === "Outfit") requireCondition(row.pregnant === false && row.babyReady === false,
      "Outfit changes are unavailable during pregnancy.");
    const absentWeapon = type === "Weapon" && !own(row, slot);
    requireCondition(absentWeapon || isRecord(old) && old.type === type && typeof old.id === "string" && old.id.length > 0 &&
      Object.keys(old).every(key => slotKeys.includes(key)) &&
      ["hasBeenAssigned", "hasRandonWeaponBeenAssigned"].every(key => !own(old, key) || typeof old[key] === "boolean"),
      "The equipped " + type.toLowerCase() + " has an unsupported item record.");
    const oldId = absentWeapon ? "Fist" : old.id;
    if (oldId === item.id) return null;
    const previous = catalog.find(entry => entry.id === oldId)?.name || oldId;
    // Existing flags are used by the equip objectives. Change only the ID.
    if (absentWeapon) row[slot] = {id: item.id, type, hasBeenAssigned: false, hasRandonWeaponBeenAssigned: false};
    else old.id = item.id;
    return previous + " → " + item.name;
  }

  function prepare(save, selection, request, options) {
    requireCondition(Array.isArray(selection) && selection.length && new Set(selection).size === selection.length,
      "Select one or more dwellers.");
    const surname = typeof request.surname === "string" ? request.surname.trim() : "";
    requireCondition(surname.length <= 80 && !/[\u0000-\u001f\u007f]/.test(surname), "Use a surname of up to 80 characters.");
    const level = request.level ?? null;
    requireCondition(level === null || Number.isInteger(level) && level >= 1 && level <= 50, "Choose a whole level from 1 to 50.");
    requireCondition(!(level !== null || request.outfit || request.weapon) || supportedVersion(save),
      "Levels and equipment are available for Fallout Shelter 2.7.0 saves.");
    const outfit = request.outfit ? options.outfits.find(item => item.id === request.outfit) : null;
    const weapon = request.weapon ? options.weapons.find(item => item.id === request.weapon) : null;
    requireCondition((!request.outfit || outfit) && (!request.weapon || weapon), "Choose equipment from the catalog.");
    requireCondition(surname || level !== null || outfit || weapon, "Enter at least one field to change.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    const roster = next.dwellers.dwellers;
    const targets = new Map(eligibility(next).map(person => [person.id, person]));
    const rows = selection.map(id => {
      const person = targets.get(id);
      requireCondition(person && !person.reason, "Dweller #" + id + " is unavailable for this batch.");
      const row = roster[person.index];
      const name = [row.name, row.lastName].filter(value => typeof value === "string" && value).join(" ") || "Dweller";
      const changes = [];
      try {
        if (surname && surname !== row.lastName) {
          requireCondition(!own(row, "lastName") || typeof row.lastName === "string", "The saved surname is invalid.");
          changes.push("Surname: " + (row.lastName || "None") + " → " + surname);
          row.lastName = surname;
        }
        if (level !== null) {
          const change = applyLevel(row, level);
          if (change) changes.push("Level: " + change);
        }
        if (outfit) {
          const change = applyEquipment(row, "Outfit", outfit, options.outfits);
          if (change) changes.push("Outfit: " + change);
        }
        if (weapon) {
          const change = applyEquipment(row, "Weapon", weapon, options.weapons);
          if (change) changes.push("Weapon: " + change);
        }
      } catch (error) {
        throw Error(name + " (#" + id + "): " + error.message);
      }
      return {id, name, changes};
    });
    requireCondition(rows.some(row => row.changes.length), "The selected dwellers already have those values.");
    return {before, after: codec.stringify(next), rows};
  }

  return Object.freeze({eligibility, prepare, supportedVersion, applyLevel});
}));
