/* Inspect declared save references without changing the working vault. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.saveHealth = factory(root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (codec) {
  "use strict";

  const shortMax = 32767n;
  const longMax = 9223372036854775807n;
  const maxIssues = 80;
  const maxRows = 50000;
  const repairTypes = new Map([
    ["missing-members", "Remove missing IDs from room rosters"],
    ["repeated-members", "Remove repeats within a room roster"],
    ["remembered-rooms", "Clear missing remembered rooms"]
  ]);
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const owns = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

  function integer(owner, key) {
    const value = owner[key];
    if (Number.isSafeInteger(value)) return BigInt(value);
    if (typeof value === "number" && Number.isInteger(value)) {
      try {
        const token = codec.numberToken(owner, key);
        if (/^-?[0-9]{1,20}$/.test(token)) return BigInt(token);
      } catch (_) {
        return null;
      }
    }
    if (typeof value === "string" && /^[+-]?[0-9]{1,20}$/.test(value.trim())) return BigInt(value.trim());
    return null;
  }

  function scan(save, allowRepairs = false) {
    const issues = [], unavailable = new Set();
    const changes = new Map();
    let total = 0, remaining = maxRows;
    const add = (code, path, message) => {
      total++;
      if (issues.length < maxIssues) issues.push({code, path, message});
    };

    function collection(value, label, optional = false) {
      if (value === undefined && optional) return null;
      if (!Array.isArray(value) || value.length > remaining) {
        unavailable.add(label);
        return null;
      }
      remaining -= value.length;
      return value;
    }

    // Read only declared ID fields. The same numeric ID can belong to
    // unrelated dwellers, actors, rooms and tasks.
    const residents = collection(save?.dwellers?.dwellers, "Dweller roster");
    const actors = collection(save?.dwellers?.actors, "Actor roster");
    const rooms = collection(save?.vault?.rooms, "Room records");
    const queue = collection(save?.dwellerSpawner?.dwellersWaiting, "Entrance queue");
    const teams = collection(save?.vault?.wasteland?.teams, "Expedition list");
    const active = collection(save?.taskMgr?.tasks, "Active tasks");
    const paused = collection(save?.taskMgr?.pausedTasks, "Paused tasks");

    function registry(name, max, key, sources) {
      const ids = new Set();
      let sound = sources.every(([rows]) => rows !== null);
      for (const [rows, path] of sources) {
        rows?.forEach((row, index) => {
          const at = path + "/" + index + "/" + key;
          const id = record(row) ? integer(row, key) : null;
          if (id === null || id < 0n || id > max) {
            sound = false;
            return add("invalid-id", at, "Invalid " + name + " ID.");
          }
          if (ids.has(id)) {
            sound = false;
            add("duplicate-id", at, "Duplicate " + name + " ID " + id + ".");
          }
          if (allowRepairs && (typeof row[key] !== "number" || codec.numberToken(row, key) !== String(id))) sound = false;
          ids.add(id);
        });
      }
      // Partial registries cannot establish that an ID is missing.
      return {name, max, sound, ids: sources.every(([rows]) => rows !== null) ? ids : null};
    }

    const dweller = registry("dweller", shortMax, "serializeId", [[residents, "/dwellers/dwellers"]]);
    const actor = registry("actor", shortMax, "serializeId", [[actors, "/dwellers/actors"]]);
    const room = registry("room", longMax, "deserializeID", [[rooms, "/vault/rooms"]]);
    const task = registry("task", longMax, "id", [[active, "/taskMgr/tasks"], [paused, "/taskMgr/pausedTasks"]]);

    function reference(owner, key, kind, path, sentinel, ownership) {
      const id = integer(owner, key);
      if (sentinel !== undefined && id === sentinel) return;
      if (id === null || id < 0n || id > kind.max) {
        add("invalid-reference", path, "Invalid " + kind.name + " reference.");
        return;
      }
      if (kind.ids && !kind.ids.has(id)) {
        add("missing-reference", path, "Missing " + kind.name + " " + id + ".");
        return;
      }
      // Track owners separately within each system. An expedition member can
      // legitimately also be in the entrance queue while returning.
      if (ownership?.ids.has(id)) {
        add("multiple-owners", path, "Duplicate " + kind.name + " " + id + " in " + ownership.label + ".");
      }
      ownership?.ids.add(id);
    }

    function optionalReference(owner, key, kind, path, sentinel) {
      if (record(owner) && owns(owner, key)) reference(owner, key, kind, path + "/" + key, sentinel);
    }

    function rememberChange(type, path, key, id) {
      if (!changes.has(type)) changes.set(type, []);
      changes.get(type).push({path, key, id: String(id)});
    }

    function idList(owner, key, kind, path, label, ownership, repair = false) {
      const rows = collection(owner[key], label, true);
      if (!rows) return;
      const listPath = path + "/" + key;
      rows.forEach((_, index) => reference(rows, index, kind, listPath + "/" + index, undefined, ownership));
      if (!allowRepairs || !repair || !room.sound || !kind.sound) return;
      // A noncanonical numeric token can prevent a lossless change to an array.
      if (!rows.every((value, index) => Number.isSafeInteger(value) && value >= 0 &&
          value <= Number(kind.max) && codec.numberToken(rows, index) === String(value))) return;
      const seen = new Set();
      rows.forEach((value, index) => {
        const id = BigInt(value);
        if (!kind.ids.has(id)) rememberChange("missing-members", listPath, index, id);
        else if (seen.has(id) && kind === dweller) rememberChange("repeated-members", listPath, index, id);
        seen.add(id);
      });
    }

    const roomResidents = {label:"room rosters", ids:new Set()};
    const roomActors = {label:"room robot assignments", ids:new Set()};
    rooms?.forEach((value, index) => {
      if (!record(value)) return;
      const path = "/vault/rooms/" + index;
      idList(value, "dwellers", dweller, path, "Room rosters", roomResidents, true);
      idList(value, "deadDwellers", dweller, path, "Room rosters", roomResidents, true);
      idList(value, "mrHandyList", actor, path, "Room robot assignments", roomActors, true);
      optionalReference(value, "rushTask", task, path, -1n);
      if (value.currentStateName === "Working")
        optionalReference(value.currentState, "taskId", task, path + "/currentState", -1n);
      if (value.type === "LivingQuarters") {
        optionalReference(value.currentState, "breedingTaskId", task, path + "/currentState", -1n);
        collection(value.children, "Nursery records", true)?.forEach((child, position) => {
          const location = path + "/children/" + position;
          if (!record(child)) return add("invalid-record", location, "Invalid nursery record.");
          reference(child, "dwellerID", dweller, location + "/dwellerID");
          optionalReference(child, "taskID", task, location);
        });
      }
      if (value.class === "Training") {
        idList(value, "dwellerWithPendingCompleteTraining", dweller, path, "Pending training records");
        collection(value.slots, "Training slots", true)?.forEach((slot, position) => {
          const location = path + "/slots/" + position;
          if (!record(slot)) return add("invalid-record", location, "Invalid training slot.");
          reference(slot, "dwellerID", dweller, location + "/dwellerID", -2n);
          optionalReference(slot, "taskID", task, location, -2n);
        });
      }
    });

    for (const [rows, kind, collection] of [[residents, dweller, "dwellers"], [actors, actor, "actors"]]) {
      rows?.forEach((value, index) => {
        const path = "/dwellers/" + collection + "/" + index;
        optionalReference(value, "savedRoom", room, path, -1n);
        if (!allowRepairs || !room.sound || !kind.sound || typeof value.savedRoom !== "number") return;
        const id = integer(value, "savedRoom");
        if (id !== null && id >= 0n && id <= room.max && !room.ids.has(id) &&
            codec.numberToken(value, "savedRoom") === String(id))
          rememberChange("remembered-rooms", path, "savedRoom", id);
      });
    }

    const waitingDwellers = {label:"the entrance queue", ids:new Set()};
    const waitingActors = {label:"the entrance queue", ids:new Set()};
    const legacyQueue = record(save?.dwellerSpawner) && owns(save.dwellerSpawner, "dwellersOrderNodes");
    queue?.forEach((value, index) => {
      const path = "/dwellerSpawner/dwellersWaiting/" + index;
      if (!record(value)) return add("invalid-record", path, "Invalid entrance record.");
      if (legacyQueue || ["Dweller", 1, "1"].includes(value.charType))
        reference(value, "dwellerId", dweller, path + "/dwellerId", undefined, waitingDwellers);
      else if (["MrHandy", 2, "2"].includes(value.charType))
        reference(value, "serializeId", actor, path + "/serializeId", undefined, waitingActors);
      else unavailable.add("Unknown entrance record types");
    });

    const expeditionDwellers = {label:"expedition rosters", ids:new Set()};
    const expeditionActors = {label:"expedition rosters", ids:new Set()};
    teams?.forEach((value, index) => {
      const path = "/vault/wasteland/teams/" + index;
      if (!record(value)) return add("invalid-record", path, "Invalid expedition record.");
      idList(value, "dwellers", dweller, path, "Expedition dweller lists", expeditionDwellers);
      idList(value, "actors", actor, path, "Expedition actor lists", expeditionActors);
    });

    return {report: {total, issues, unavailable:[...unavailable]}, changes};
  }

  function repairRestriction(save) {
    if (typeof save?.appVersion !== "string" || save.appVersion.trim() !== "2.7.0" ||
        save?.vault?.VaultMode !== "Normal" || [save.seasonId, save.vault.seasonId].some(id => id != null && id !== ""))
      return "Repairs support Normal vaults saved by Fallout Shelter 2.7.0.";
    if (save.vault.emergencyData?.active !== false) return "Finish the vault incident before repairing saved links.";
    return "";
  }

  function inspect(save) {
    return scan(save).report;
  }

  function inspectRepairs(save) {
    const restriction = repairRestriction(save);
    const {report, changes} = scan(save, !restriction);
    const repairs = [...repairTypes].flatMap(([type, label]) => {
      const count = changes.get(type)?.length;
      return count ? [{type, label, count}] : [];
    });
    return {...report, repairs, restriction};
  }

  function prepareRepair(save, type) {
    const restriction = repairRestriction(save);
    if (restriction) throw Error(restriction);
    const changes = scan(save, true).changes.get(type);
    if (!changes?.length) throw Error("No unambiguous repairs of this kind are available.");
    const before = codec.stringify(save);
    const next = codec.parse(before);
    const byPath = new Map();
    for (const {path, key} of changes) {
      if (!byPath.has(path)) byPath.set(path, new Set());
      byPath.get(path).add(key);
    }
    for (const [path, keys] of byPath) {
      const parts = path.slice(1).split("/");
      const field = parts.pop();
      const owner = parts.reduce((value, key) => value[key], next);
      if (type === "remembered-rooms") owner[field].savedRoom = -1;
      else owner[field] = owner[field].filter((_, index) => !keys.has(index));
    }
    const rows = changes.slice(0, maxIssues).map(({path, key, id}) => ({path: path + "/" + key, id}));
    return {before, after: codec.stringify(next), title: repairTypes.get(type), count: changes.length, rows,
      clearRoom: type === "remembered-rooms"};
  }

  return Object.freeze({inspect, inspectRepairs, prepareRepair});
}));
