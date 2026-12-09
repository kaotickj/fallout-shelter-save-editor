/* Read inventory and population limits for supported Steam 2.7.0 vaults. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.vaultRoomCapacity = factory(root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (codec) {
  "use strict";

  // Native StorageLevel and LivingQuartersLevel values by upgrade level and merged width.
  const storageSlots = [[10, 20, 30], [15, 35, 75], [25, 55, 125]];
  const dwellingPlaces = [[8, 18, 28], [10, 22, 34], [12, 26, 40]];
  const inventoryBase = 10;
  const seasonalInventoryBase = 20;
  const populationMaximum = 200;
  const own = (record, key) => Object.prototype.hasOwnProperty.call(record, key);
  const record = value => !!value && typeof value === "object" && !Array.isArray(value);

  function check(condition, message) {
    if (!condition) throw Error(message);
  }

  function integer(owner, key, min, max) {
    const value = owner?.[key];
    return Number.isSafeInteger(value) && value >= min && value <= max &&
      codec.numberToken(owner, key) === String(value);
  }

  function roomCapacity(room, type) {
    const label = type === "Storage" ? "Storage" : "Living Quarters";
    check(room?.type === type && integer(room, "level", 1, 3) && integer(room, "mergeLevel", 1, 3),
      "A " + label + " room has an unsupported level or width.");
    const table = type === "Storage" ? storageSlots : dwellingPlaces;
    return table[room.level - 1][room.mergeLevel - 1];
  }

  function totalCapacity(rooms, type, base = 0) {
    // The Ultracite mine adds zero item slots in 2.7.0.
    return rooms.reduce((total, room) => room.type === type ? total + roomCapacity(room, type) : total, base);
  }

  function livingCapacity(rooms) {
    return Math.min(populationMaximum, totalCapacity(rooms, "LivingQuarters"));
  }

  function countPopulation(roster, queued, away) {
    // Dead residents still occupy a place. New arrivals and evicted residents do not.
    let population = 0;
    for (const dweller of roster.values()) {
      if (!dweller.IsEvictedWaitingForFollowers) population++;
    }
    for (const id of queued) {
      if (!away.has(id)) population--;
    }
    check(population >= 0, "The vault population and entrance queue disagree.");
    return population;
  }

  function usedDwellerPlaces(save) {
    const dwellers = save.dwellers?.dwellers;
    const queue = save.dwellerSpawner?.dwellersWaiting;
    const teams = save.vault.wasteland?.teams;
    check(Array.isArray(dwellers) && Array.isArray(queue) && Array.isArray(teams),
      "The roster, entrance queue or expedition list is unavailable.");
    const roster = new Map(), queued = new Set(), away = new Set();
    for (const dweller of dwellers) {
      check(integer(dweller, "serializeId", 0, 32767) && !roster.has(dweller.serializeId) &&
        (!own(dweller, "IsEvictedWaitingForFollowers") || typeof dweller.IsEvictedWaitingForFollowers === "boolean"),
        "The roster contains an unsupported dweller ID or eviction record.");
      roster.set(dweller.serializeId, dweller);
    }
    for (const entry of queue) {
      if (["MrHandy", 2, "2"].includes(entry?.charType) && !own(entry, "dwellerId")) continue;
      check(["Dweller", 1, "1"].includes(entry?.charType) && integer(entry, "dwellerId", 0, 32767) &&
        roster.has(entry.dwellerId) && !queued.has(entry.dwellerId),
        "The entrance queue contains an unknown or duplicate dweller reference.");
      queued.add(entry.dwellerId);
    }
    for (const team of teams) {
      check(Array.isArray(team?.dwellers), "An expedition's dweller list is unavailable.");
      for (const [index, id] of team.dwellers.entries()) {
        check(integer(team.dwellers, index, 0, 32767) && roster.has(id),
          "An expedition contains an unknown dweller reference.");
        away.add(id);
      }
    }
    return countPopulation(roster, queued, away);
  }

  function countInventorySlots(items) {
    check(Array.isArray(items), "The vault inventory could not be read.");
    let slots = 0;
    for (const item of items) {
      check(record(item) && typeof item.id === "string" && item.id !== "" && typeof item.type === "string",
        "The vault inventory contains an unsupported item record.");
      const recipe = ["Weapon", "Outfit", "1", "2"].includes(item.type) && item.extraData?.isRecipe === true;
      if (item.id !== "Ultracite" && !recipe) slots++;
    }
    return slots;
  }

  function read(save, type, seasonal = false) {
    check(type === "Storage" || type === "LivingQuarters", "Choose a supported facility type.");
    const rooms = save?.vault?.rooms;
    check(Array.isArray(rooms) && rooms.every(record), "The vault's rooms could not be read.");
    const inventory = type === "Storage";
    const limit = inventory ? Infinity : populationMaximum;
    const used = inventory ? countInventorySlots(save.vault.inventory?.items) : usedDwellerPlaces(save);
    const base = seasonal ? seasonalInventoryBase : inventoryBase;
    const total = totalCapacity(rooms, type, inventory ? base : 0);
    const before = Math.min(limit, total);
    const unit = inventory ? "inventory slots" : "dweller places";
    const occupancy = inventory ? "stored items" : "residents";

    return (removedRooms, replacementRoom) => {
      const removed = removedRooms.reduce((sum, room) => sum + roomCapacity(room, type), 0);
      const added = replacementRoom ? roomCapacity(replacementRoom, type) : 0;
      const after = Math.min(limit, total - removed + added);
      check(after >= before || used <= after,
        "The edit would leave " + after + " " + unit + " for " + used + " " + occupancy + ".");
      return {before, after, used, unit};
    };
  }

  function project(save, type, removedRooms, replacementRoom, seasonal) {
    return read(save, type, seasonal)(removedRooms, replacementRoom);
  }

  return Object.freeze({countInventorySlots, countPopulation, livingCapacity, project, read});
}));
