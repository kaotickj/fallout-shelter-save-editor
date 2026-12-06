/* Prepare native solo exploration returns and elapsed return edits. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.wastelandTravel = factory(root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (codec) {
  "use strict";

  const maxInt = 2147483647;
  const returnDivisor = 2; // WastelandTeam prefab from Steam 2.7.0, asset level255, path ID 589.
  const record = value => !!value && typeof value === "object" && !Array.isArray(value);
  const flagOff = value => value === false || value === undefined;
  const check = (valid, message) => { if (!valid) throw Error(message); };

  function integer(owner, key, min, max) {
    const value = owner?.[key];
    return Number.isSafeInteger(value) && value >= min && value <= max &&
      codec.numberToken(owner, key) === String(value);
  }

  function ids(list, message) {
    check(Array.isArray(list) && list.every((_, index) => integer(list, index, 0, 32767)), message);
    return list;
  }

  function verifyDwellerAway(save, id) {
    const waiting = save.dwellerSpawner?.dwellersWaiting;
    check(Array.isArray(save.vault.rooms) && Array.isArray(waiting), "The saved vault room or entrance queue list is unavailable.");
    for (const entry of waiting) {
      if (["MrHandy", 2, "2"].includes(entry?.charType)) continue;
      check(["Dweller", 1, "1"].includes(entry?.charType) && integer(entry, "dwellerId", 0, 32767) && entry.dwellerId !== id,
        "The explorer has a conflicting or invalid entrance queue record.");
    }
    for (const room of save.vault.rooms) {
      for (const occupants of [room?.dwellers, room?.deadDwellers]) {
        const message = "The explorer has a conflicting or invalid saved room record.";
        check(!ids(occupants, message).includes(id), message);
      }
      if (room.type === "LivingQuarters") {
        check(Array.isArray(room.children) && room.children.every(child => integer(child, "dwellerID", 0, 32767) && child.dwellerID !== id),
          "The explorer has a conflicting or invalid nursery record.");
      }
    }
  }

  function verifyNoEncounter(wasteland, id) {
    const message = "Resolve the selected explorer's pending encounter in Fallout Shelter first.";
    const cycles = wasteland.cycles;
    check(Array.isArray(cycles), "The Wasteland encounter list is unavailable.");
    for (const type of ["Encounters", "Item", "Junk"]) {
      const matches = cycles.filter(cycle => cycle?.cycleType === type);
      check(matches.length === 1, "The Wasteland encounter list is unavailable.");
      const [cycle] = matches;
      check(!ids(cycle.pendingCycles, message).includes(id), message);
      if (type !== "Item") {
        check(Array.isArray(cycle.inProgress) && cycle.inProgress.every(event => integer(event, "team", 0, 32767) && event.team !== id), message);
      }
    }
  }

  function resolve(save, selected) {
    const vault = save?.vault;
    check(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" && vault?.VaultMode === "Normal" &&
      [save.seasonId, vault.seasonId].every(id => id == null || id === ""),
      "Wasteland travel editing supports Normal Fallout Shelter 2.7.0 vaults.");
    check(vault.emergencyData?.active === false, "Resolve the vault incident in the game before editing travel.");
    const roster = save.dwellers?.dwellers;
    const wasteland = vault.wasteland;
    const teams = wasteland?.teams;
    check(Number.isInteger(selected) && selected >= 0 && selected <= 32767 && Array.isArray(roster) && Array.isArray(teams),
      "Choose an explorer from the current vault.");
    const dwellers = roster.filter(dweller => Number(dweller?.serializeId) === selected);
    const expeditions = teams.filter(team => ids(team?.dwellers, "The expedition list contains an invalid resident ID.").includes(selected));
    check(dwellers.length === 1 && integer(dwellers[0], "serializeId", 0, 32767) && expeditions.length === 1,
      "The explorer needs one identifiable dweller and expedition.");
    const [dweller] = dwellers;
    const [team] = expeditions;
    check(Number.isFinite(dweller.health?.healthValue) && dweller.health.healthValue > 0 && flagOff(dweller.health.permaDeath) &&
      flagOff(dweller.IsEvictedWaitingForFollowers) && flagOff(dweller.WillBeEvicted) && dweller.equipment == null,
      "Choose a living explorer without legacy equipment or an eviction.");
    check(team.teamType === "Explore" && team.dwellers.length === 1 && Array.isArray(team.actors) && !team.actors.length &&
      !Object.hasOwn(team, "mrhandy") && team.isSkippingTime === false && team.isDoingQuest === false &&
      team.questDone === false && team.questSucceeded === false && (team.questName == null || team.questName === ""),
      "Choose a solo expedition outside an active quest or time skip.");
    check(team.status === "Exploring" || team.status === "ReturningToVault", "Only an exploring or returning dweller can edit travel.");
    check(wasteland.state?.name === "Running" && Array.isArray(team.logs) && team.logs.every(line => typeof line === "string") &&
      Array.isArray(team.teamEquipment?.inventory?.items) && record(team.teamEquipment?.storage?.resources) &&
      integer(team, "elapsedTimeAliveExploring", 0, maxInt) && integer(team, "elapsedReturningTime", 0, maxInt) &&
      integer(team, "notificationID", -1, maxInt) && integer(team, "notificationQuestArrivalID", -1, -1) &&
      typeof team.isForceReturningToVault === "boolean", "The expedition has an unsupported travel record.");
    verifyDwellerAway(save, selected);
    verifyNoEncounter(wasteland, selected);
    const info = {name: [dweller.name, dweller.lastName].filter(value => typeof value === "string").join(" ").trim() || "Dweller " + selected};
    if (team.status === "Exploring") {
      check(dweller.equippedPet == null, "Recall pet-equipped explorers in the game. Their return timer uses a follower bonus.");
      check(team.isForceReturningToVault === false && team.returnTripDuration === 0 && team.notificationID === -1 &&
        team.elapsedTimeAliveExploring > 0, "Wait for the expedition to start exploring in the game before recalling it.");
      const duration = Math.fround(Math.fround(team.elapsedTimeAliveExploring) / returnDivisor);
      return {team, info: {...info, action: "recall", seconds: Math.ceil(duration), duration}};
    }
    const duration = team.returnTripDuration;
    check(Number.isFinite(duration) && duration > 0 && duration <= maxInt, "The return trip duration is invalid.");
    const seconds = Math.ceil(duration) - team.elapsedReturningTime;
    check(seconds > 1, "This explorer is already about to arrive. Open the game to finish the return.");
    return {team, info: {...info, action: "shorten", seconds}};
  }

  function prepare(save, selected, action, seconds) {
    const before = codec.stringify(save);
    const next = codec.parse(before);
    const {team, info} = resolve(next, selected);
    check(action === info.action, "Choose the action available for this explorer.");
    if (action === "recall") {
      team.status = "ReturningToVault";
      team.returnTripDuration = info.duration;
      if (team.elapsedReturningTime !== 0) codec.setInteger(team, "elapsedReturningTime", 0n);
      return {before, after: codec.stringify(next), preview: {action, name: info.name, seconds: info.seconds}};
    }
    check(Number.isInteger(seconds) && seconds >= 1 && seconds < info.seconds,
      "Enter a whole number of seconds from 1 to " + (info.seconds - 1) + ".");
    codec.setInteger(team, "elapsedReturningTime", BigInt(Math.ceil(team.returnTripDuration) - seconds));
    return {before, after: codec.stringify(next), preview: {action, name: info.name, was: info.seconds, seconds}};
  }

  return Object.freeze({inspect: (save, selected) => resolve(save, selected).info, prepare});
}));
