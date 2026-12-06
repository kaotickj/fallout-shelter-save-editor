/* Shorten existing pregnancy and childhood tasks without replacing their callbacks. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = codec => factory(codec, require("./vault-tasks.js")(codec));
  } else {
    root.familyTimers = factory(root.saveJSON, root.vaultTasks);
  }
}(typeof globalThis === "object" ? globalThis : this, function (codec, tasks) {
  "use strict";

  const maxDwellerId = 32767;
  const maxPartnershipTaskId = 2147483647;
  const labels = {birth: "Pregnancy", growth: "Grow-up"};
  const readyReason = "This timer has one second or less remaining at the save point.";
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

  function check(condition, message) {
    if (!condition) throw Error(message);
  }

  function integer(owner, key, max) {
    const value = owner?.[key];
    return Number.isSafeInteger(value) && value >= 0 && value <= max &&
      codec.numberToken(owner, key) === String(value);
  }

  function addOwner(index, id, owner) {
    index.set(id, index.has(id) ? null : owner);
  }

  function vaultStart(save) {
    try {
      const ticks = codec.exactInteger(save.timeMgr, "timeGameBegin");
      return ticks > 0n ? ticks : null;
    } catch (_) {
      return null;
    }
  }

  function scan(save) {
    const vault = save?.vault;
    check(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" &&
      vault?.VaultMode === "Normal" && [save.seasonId, vault.seasonId].every(id => id == null || id === ""),
    "Family timers support Normal vaults saved by Fallout Shelter 2.7.0.");
    check(vault.emergencyData?.active === false, "Resolve the vault incident in the game before editing family timers.");

    const dwellers = save.dwellers?.dwellers;
    const queue = save.dwellerSpawner?.dwellersWaiting;
    const teams = vault.wasteland?.teams;
    const rooms = vault.rooms;
    check(Array.isArray(dwellers) && Array.isArray(rooms) && rooms.every(record) &&
      Array.isArray(queue) && queue.every(record) && Array.isArray(teams) && teams.every(team => Array.isArray(team?.dwellers)),
    "The dweller roster, room records, entrance queue or expedition list is unavailable.");

    const registry = tasks.read(save);
    check(registry.clock !== null && Array.isArray(save.taskMgr.tasks) && Array.isArray(save.taskMgr.pausedTasks),
      "The save has no supported task clock or task list.");

    const unavailable = new Set();
    function markUnavailable(value) {
      const id = typeof value === "string" && /^[+-]?\d+$/.test(value.trim()) ? Number(value) : value;
      if (Number.isSafeInteger(id) && id >= 0 && id <= maxDwellerId) unavailable.add(id);
    }
    for (const entry of queue) markUnavailable(entry.dwellerId);
    for (const team of teams) for (const id of team.dwellers) markUnavailable(id);
    const roster = new Map(), roomIds = new Map(), children = new Map(), partners = new Map();
    for (const dweller of dwellers) {
      if (integer(dweller, "serializeId", maxDwellerId)) addOwner(roster, dweller.serializeId, dweller);
    }
    for (const room of rooms) {
      if (integer(room, "deserializeID", Number.MAX_SAFE_INTEGER)) addOwner(roomIds, room.deserializeID, room);
      if (Array.isArray(room.deadDwellers)) for (const id of room.deadDwellers) markUnavailable(id);
      if (room.type !== "LivingQuarters") continue;
      check(Array.isArray(room.children) && Array.isArray(room.partners),
        "A Living Quarters room is missing its nursery or partnership list.");
      for (const child of room.children) {
        if (integer(child, "dwellerID", maxDwellerId)) addOwner(children, child.dwellerID, {room, owner: child});
      }
      for (const partner of room.partners) {
        if (integer(partner, "f", maxDwellerId)) addOwner(partners, partner.f, {room, owner: partner});
      }
    }

    const candidates = [];
    function add(kind, id, entry) {
      const dweller = roster.get(id), room = entry?.room, owner = entry?.owner;
      const name = [dweller?.name, dweller?.lastName].filter(value => typeof value === "string" && value.trim())
        .map(value => value.trim()).join(" ") || "Dweller";
      const label = name + " (#" + id + ") · " + labels[kind];
      const task = tasks.active(registry, owner, kind === "birth" ? "t" : "taskID");
      let reason = "";
      if (!dweller || unavailable.has(id) || !Number.isFinite(dweller.health?.healthValue) || dweller.health.healthValue <= 0 ||
          dweller.health.permaDeath !== false || own(dweller, "dwellerRoom") ||
          ["WillGoToWasteland", "WillBeEvicted", "IsEvictedWaitingForFollowers"].some(flag =>
            own(dweller, flag) && dweller[flag] !== false)) {
        reason = "This timer requires a living resident in the vault.";
      } else if (kind === "birth" && dweller.babyReady === true) {
        reason = "The birth is already ready. Select the birth icon in the game.";
      } else if (kind === "birth" && (dweller.gender !== 1 || dweller.pregnant !== true ||
                 dweller.babyReady !== false || children.has(id) || owner?.s !== "RaisingBaby" ||
                 !integer(owner, "t", maxPartnershipTaskId) || !integer(owner, "pendingChildren", 3))) {
        reason = "This dweller needs a unique, active game-created pregnancy.";
      } else if (kind === "growth" && (dweller.pregnant !== false || dweller.babyReady !== false || partners.has(id))) {
        reason = "This child has conflicting pregnancy or partnership records.";
      } else if (!room || roomIds.get(room.deserializeID) !== room || room.class !== "Facility" ||
                 room.roomOutline !== false || !["Idle", "Working"].includes(room.currentStateName) || !task) {
        reason = "A unique active timer in completed Living Quarters is required.";
      }
      candidates.push({kind, id, label, remaining: task ? task.endTime - registry.clock : null,
        reason, task, owner, roomId: room?.deserializeID});
    }

    for (const [id, dweller] of roster) {
      if (dweller?.pregnant === true || dweller?.babyReady === true || partners.get(id)?.owner.s === "RaisingBaby")
        add("birth", id, partners.get(id));
    }
    for (const [id, child] of children) add("growth", id, child);
    const gameTime = save.timeMgr?.time;
    const gameClockToken = Number.isFinite(gameTime) && gameTime >= 0 && gameTime < Number.MAX_SAFE_INTEGER ?
      codec.numberToken(save.timeMgr, "time") : null;
    return {candidates, clock: registry.clock, clockToken: codec.numberToken(save.taskMgr, "time"), gameClockToken,
      started: vaultStart(save)};
  }

  function findRow(rows, kind, id) {
    return rows.find(row => row.id === id && row.kind === kind);
  }

  function taskSignature(task) {
    const record = codec.parse(codec.stringify(task));
    delete record.endTime;
    return codec.stringify(record);
  }

  function comparableTask(current, row, baseline) {
    if (row.reason || !baseline || current.started === null || current.started !== baseline.started ||
        current.clockToken !== baseline.clockToken || current.gameClockToken === null ||
        current.gameClockToken !== baseline.gameClockToken)
      return null;
    const original = findRow(baseline.candidates, row.kind, row.id);
    if (!original || original.reason || row.roomId !== original.roomId ||
        codec.stringify(row.owner) !== codec.stringify(original.owner) ||
        taskSignature(row.task) !== taskSignature(original.task) ||
        codec.numberToken(row.task, "endTime") === codec.numberToken(original.task, "endTime")) return null;
    return original;
  }

  function scanBaseline(original) {
    if (!original) return null;
    try { return scan(original); }
    catch (_) { return null; }
  }

  function inspect(save, original) {
    const current = scan(save), baseline = scanBaseline(original);
    return current.candidates.map(row => ({kind: row.kind, id: row.id, label: row.label,
      remaining: row.remaining, reason: row.reason || (row.remaining <= 1 ? readyReason : ""),
      restoreAvailable: comparableTask(current, row, baseline) !== null}));
  }

  function prepare(save, kind, id, seconds) {
    const before = codec.stringify(save);
    const candidate = codec.parse(before);
    const {candidates, clock} = scan(candidate);
    const row = findRow(candidates, kind, id);
    check(row, "Select a saved pregnancy or child first.");
    check(!row.reason, row.reason);
    check(row.remaining > 1, readyReason);
    check(Number.isSafeInteger(seconds) && seconds >= 1 && clock + seconds < row.task.endTime,
      "Enter whole seconds from 1 up to a value below the current remaining time.");
    row.task.endTime = clock + seconds;
    return {before, after: codec.stringify(candidate), from: row.remaining, to: seconds, label: row.label,
      title: kind === "birth" ? "Shorten pregnancy timer" : "Shorten grow-up timer"};
  }

  function prepareRestore(save, original, kind, id) {
    const before = codec.stringify(save);
    const candidate = codec.parse(before);
    const current = scan(candidate);
    const row = findRow(current.candidates, kind, id);
    check(row, "Select a saved pregnancy or child first.");
    check(!row.reason, row.reason);
    const baseline = comparableTask(current, row, scanBaseline(original));
    check(baseline, "This family timer has no matching, changed value on the imported save clock.");
    // The task metadata matches exactly. Reusing the imported record restores its exact endTime token.
    const active = candidate.taskMgr.tasks;
    active[active.indexOf(row.task)] = baseline.task;
    return {before, after: codec.stringify(candidate), from: row.remaining, to: baseline.remaining, label: row.label,
      title: kind === "birth" ? "Restore imported pregnancy timer" : "Restore imported grow-up timer"};
  }

  return Object.freeze({inspect, prepare, prepareRestore});
}));
