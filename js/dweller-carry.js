/* Prepare carried-inventory edits for a Normal solo explorer. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.dwellerCarry = factory(root.saveJSON, root.vaultRoomCapacity, root.overseerOps);
}(typeof globalThis === "object" ? globalThis : this, function (codec, capacity, storage) {
  "use strict";

  // Steam 2.7.0 Normal GameParameters.Dweller.DwellerInventoryMaxItems.
  const limit = 100;
  const itemTypes = ["Weapon", "Outfit", "Junk"];
  const expeditionStates = ["Exploring", "ReturningToVault", "ReturnedToVault"];
  const protectedIds = ["Fist", "jumpsuit", "Ultracite"];
  const flagOff = value => value === false || value === undefined;
  const check = (valid, message) => { if (!valid) throw Error(message); };

  function residentId(value) {
    const number = typeof value === "string" && /^(0|[1-9]\d{0,4})$/.test(value) ? Number(value) : value;
    return Number.isInteger(number) && number >= 0 && number <= 32767 ? number : null;
  }

  function usableItem(item) {
    return itemTypes.includes(item.type) && !protectedIds.includes(item.id) &&
      flagOff(item.hasBeenAssigned) && item.extraData == null;
  }

  function resolve(save, selected) {
    check(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" &&
      save.vault?.VaultMode === "Normal" && [save.seasonId, save.vault.seasonId].every(id => id == null || id === ""),
      "Carried inventory editing supports Normal Fallout Shelter 2.7.0 vaults.");
    const id = residentId(selected);
    const roster = save.dwellers?.dwellers;
    const teams = save.vault.wasteland?.teams;
    check(id !== null && Array.isArray(roster) && Array.isArray(teams) &&
      teams.every(team => Array.isArray(team?.dwellers)), "Choose an explorer from the current vault.");
    const dwellers = roster.filter(dweller => residentId(dweller?.serializeId) === id);
    const expedition = teams.filter(team => team.dwellers.some(member => residentId(member) === id));
    check(dwellers.length === 1 && expedition.length === 1, "The explorer needs one identifiable dweller and expedition.");
    const [dweller] = dwellers;
    const [team] = expedition;
    check(Number.isFinite(dweller.health?.healthValue) && dweller.health.healthValue > 0 &&
      flagOff(dweller.health.permaDeath) && flagOff(dweller.IsEvictedWaitingForFollowers) && dweller.equipment == null,
      "Choose a living explorer without legacy equipment or an eviction.");
    check(team.teamType === "Explore" && expeditionStates.includes(team.status) && team.dwellers.length === 1 &&
      Array.isArray(team.actors) && !team.actors.length && !Object.hasOwn(team, "mrhandy") &&
      flagOff(team.isDoingQuest) && flagOff(team.isSkippingTime) && (team.questName == null || team.questName === ""),
      "Choose a solo expedition outside an active quest or time skip.");
    const items = team.teamEquipment?.inventory?.items;
    return {items, used:capacity.countInventorySlots(items)};
  }

  function choices(catalog, type) {
    return catalog ? storage.choices(catalog, type).filter(item => !protectedIds.includes(item.id)) : [];
  }

  function inspect(save, selected) {
    const {items, used} = resolve(save, selected);
    return {
      used, limit,
      items:items.map((item, index) => ({id:item.id, type:item.type, index, removable:usableItem(item)}))
    };
  }

  function prepare(save, selected, draft, catalog) {
    const {items, used} = resolve(save, selected);
    const {add, remove} = draft;
    check(Array.isArray(remove) && new Set(remove).size === remove.length &&
      remove.every(index => Number.isInteger(index) && index >= 0 && index < items.length && usableItem(items[index])),
      "Choose only removable carried items from the current explorer.");
    check(remove.length || add, "Choose an item to add or select carried items to remove.");
    let addition = null;
    if (add) {
      check(itemTypes.includes(add.type) && Number.isInteger(add.quantity) && add.quantity >= 1 && add.quantity <= limit,
        "Enter a whole quantity from 1 to " + limit + ".");
      const known = choices(catalog, add.type).find(item => item.id === add.id);
      check(known, "Choose a known weapon, outfit or junk item.");
      addition = {type:add.type, id:known.id, name:known.name, quantity:add.quantity};
    }
    const usedAfter = used - remove.length + (addition?.quantity || 0);
    check(usedAfter <= used || usedAfter <= limit, "The edit would use " + usedAfter + " of " + limit + " carried slots.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    const nextItems = resolve(next, selected).items;
    const removed = remove.map(index => ({id:items[index].id, type:items[index].type}));
    for (const index of remove.slice().sort((a, b) => b - a)) nextItems.splice(index, 1);
    if (addition) {
      for (let i = 0; i < addition.quantity; i++) nextItems.push(storage.makeItem(addition.id, addition.type));
    }
    const after = codec.stringify(next);
    check(after !== before, "The selection would leave the inventory unchanged.");
    return {before, after, used, usedAfter, addition, removed};
  }

  return Object.freeze({choices, inspect, prepare});
}));
