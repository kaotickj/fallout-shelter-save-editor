/* Shorten ordinary quest travel by advancing the elapsed counter used by the game. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.questTravel = factory(root.saveJSON, root.questTravelCatalog, root.missionCatalog);
}(typeof globalThis === "object" ? globalThis : this, function (codec, durations, catalog) {
  "use strict";

  const maxInt = 2147483647;
  const maxDwellerId = 32767;
  const maxTeamId = 9999999;
  const titles = new Map((catalog || []).map(({id, title}) => [id, title]));
  const record = value => !!value && typeof value === "object" && !Array.isArray(value);
  const flagOff = value => value === false || value === undefined;
  const check = (valid, message) => { if (!valid) throw Error(message); };

  function integer(owner, key, min, max) {
    const value = owner?.[key];
    return Number.isSafeInteger(value) && value >= min && value <= max &&
      codec.numberToken(owner, key) === String(value);
  }

  function alias(value, id) {
    return (typeof value === "number" || typeof value === "string" && value.trim() !== "") &&
      Number(value) === id;
  }

  function memberList(value) {
    return Array.isArray(value) && value.every((_, index) => integer(value, index, 0, maxDwellerId));
  }

  function verifyMembers(save, team, teams) {
    const members = team.dwellers;
    check(members.length >= 1 && members.length <= 3 && new Set(members).size === members.length,
      "This quest team needs one to three distinct dwellers.");
    const roster = save.dwellers?.dwellers;
    const rooms = save.vault.rooms;
    const queue = save.dwellerSpawner?.dwellersWaiting;
    check(Array.isArray(roster) && Array.isArray(rooms) && Array.isArray(queue),
      "The saved dweller roster, room assignments or entrance queue is unavailable.");
    for (const id of members) {
      const matching = roster.filter(dweller => alias(dweller?.serializeId, id));
      const [dweller] = matching;
      check(matching.length === 1 && integer(dweller, "serializeId", 0, maxDwellerId) &&
        Number.isFinite(dweller.health?.healthValue) && dweller.health.healthValue > 0 &&
        flagOff(dweller.health.permaDeath) && flagOff(dweller.IsEvictedWaitingForFollowers) &&
        flagOff(dweller.WillBeEvicted) && dweller.equipment == null,
        "Every quest team member needs one living, supported dweller record.");
      check(teams.every(other => other === team || !other.dwellers.includes(id)) &&
        queue.every(row => record(row) && !alias(row.dwellerId, id)),
        "A quest team member belongs to another expedition or the entrance queue.");
    }
    const memberIds = new Set(members);
    for (const room of rooms) {
      check(memberList(room?.dwellers) && memberList(room?.deadDwellers) &&
        !room.dwellers.some(id => memberIds.has(id)) && !room.deadDwellers.some(id => memberIds.has(id)),
        "A quest team member has a conflicting or invalid room assignment.");
      if (room.type === "LivingQuarters") {
        check(Array.isArray(room.children) && room.children.every(child =>
          integer(child, "dwellerID", 0, maxDwellerId) && !memberIds.has(child.dwellerID)),
          "A quest team member has a conflicting or invalid nursery record.");
      }
    }
  }

  function verifyEncounters(wasteland, members) {
    check(Array.isArray(wasteland.cycles), "The Wasteland encounter list is unavailable.");
    for (const cycleType of ["Encounters", "Item", "Junk"]) {
      const matching = wasteland.cycles.filter(cycle => cycle?.cycleType === cycleType);
      const [cycle] = matching;
      check(matching.length === 1 && memberList(cycle.pendingCycles) &&
        (cycleType === "Item" || Array.isArray(cycle.inProgress) &&
          cycle.inProgress.every(event => integer(event, "team", 0, maxDwellerId))),
        "The Wasteland encounter list is unavailable.");
      check(!cycle.pendingCycles.some(id => members.includes(id)) &&
        (cycleType === "Item" || !cycle.inProgress.some(event => members.includes(event.team))),
        "Resolve the quest team's pending encounter in Fallout Shelter first.");
    }
  }

  function resolve(save, selected) {
    const vault = save?.vault;
    check(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" &&
      vault?.VaultMode === "Normal" && [save.seasonId, vault.seasonId].every(id => id == null || id === ""),
      "Quest travel editing supports Normal Fallout Shelter 2.7.0 vaults.");
    check(vault.emergencyData?.active === false, "Resolve the vault incident in the game before editing quest travel.");
    const scene = save.questDataManager;
    check(scene?.questDone === true || (scene == null && save.questSetup == null && save.questDwellers == null),
      "Return to the vault from the active quest scene before editing quest travel.");
    const wasteland = vault.wasteland;
    const teams = wasteland?.teams;
    check(Number.isInteger(selected) && selected >= 0 && selected <= maxTeamId &&
      wasteland?.state?.name === "Running" && Array.isArray(teams) &&
      teams.every(team => memberList(team?.dwellers)),
      "Choose a quest team from the current vault.");
    const matching = teams.filter(team => alias(team.questteamRandomIdentifier, selected));
    const [team] = matching;
    check(matching.length === 1 && integer(team, "questteamRandomIdentifier", 0, maxTeamId),
      "This quest team needs one identifiable team record.");
    check(team.teamType === "Quest" && Array.isArray(team.actors) && !team.actors.length &&
      !Object.hasOwn(team, "mrhandy") && team.isDoingQuest === false && team.isSkippingTime === false &&
      team.isForceReturningToVault === false, "Choose an ordinary quest team outside a quest scene or time skip.");
    check(teams.every(other => flagOff(other.isDoingQuest)),
      "Return to the vault from the active quest scene before editing quest travel.");
    check(team.status === "GoingToQuest" || team.status === "ReturningToVault",
      "This quest team must be traveling to the quest or returning to the vault.");
    check(integer(team, "elapsedTimeAliveExploring", 0, maxInt) && integer(team, "elapsedReturningTime", 0, maxInt) &&
      Array.isArray(team.logs) && team.logs.every(line => typeof line === "string") &&
      Array.isArray(team.teamEquipment?.inventory?.items) && record(team.teamEquipment?.storage?.resources),
      "This quest team has an unsupported travel record.");
    const questId = team.questName;
    const duration = typeof questId === "string" && Object.hasOwn(durations, questId) ? durations[questId] : 0;
    check(Number.isInteger(duration) && duration > 0 && duration <= maxInt,
      "This quest has no verified Normal 2.7.0 travel duration.");
    verifyMembers(save, team, teams);
    verifyEncounters(wasteland, team.dwellers);

    const outbound = team.status === "GoingToQuest";
    let finish = duration;
    let counter = "elapsedTimeAliveExploring";
    if (outbound) {
      check(team.questDone === false && team.questSucceeded === false,
        "This outgoing team has conflicting quest completion flags.");
    } else {
      check(typeof team.questDone === "boolean" && team.questSucceeded === team.questDone &&
        Number.isFinite(team.returnTripDuration) && team.returnTripDuration > 0 && team.returnTripDuration <= maxInt,
        "This returning team has an unsupported trip duration or quest outcome.");
      finish = Math.ceil(team.returnTripDuration);
      counter = "elapsedReturningTime";
    }
    const seconds = finish - team[counter];
    check(seconds > 1, "This quest team is already about to arrive. Open the game to finish the trip.");
    const report = {questId, title: titles.get(questId) || questId, memberIds: team.dwellers.slice(),
      phase: outbound ? "outbound" : "return", seconds};
    return {team, report, finish, counter};
  }

  function prepare(save, selected, seconds) {
    const before = codec.stringify(save);
    const next = codec.parse(before);
    const {team, report, finish, counter} = resolve(next, selected);
    check(Number.isInteger(seconds) && seconds >= 1 && seconds < report.seconds,
      "Enter a whole number of seconds from 1 to " + (report.seconds - 1) + ".");
    codec.setInteger(team, counter, BigInt(finish - seconds));
    return {before, after: codec.stringify(next), preview: {...report, beforeSeconds: report.seconds, seconds}};
  }

  return Object.freeze({inspect: (save, selected) => resolve(save, selected).report, prepare});
}));
