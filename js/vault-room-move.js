/* Move one ordinary production room in a loaded Normal vault. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.vaultRoomMove = factory(root.vaultPlan, root.saveJSON, root.handyOps);
}(typeof globalThis === "object" ? globalThis : this, function (planner, codec, geometry) {
  "use strict";

  const production = new Map([
    ["Geothermal", planner.catalog.power.label], ["Cafeteria", planner.catalog.diner.label],
    ["WaterPlant", planner.catalog.water.label], ["Energy2", "Nuclear reactor"],
    ["Hydroponic", "Garden"], ["Water2", "Water purification"], ["NukaCola", "Nuka-Cola bottler"],
    ["MedBay", "Medbay"], ["ScienceLab", "Science lab"]
  ]);
  const labels = new Map([
    ...production, ["Entrance", planner.catalog.entrance.label], ["Elevator", planner.catalog.elevator.label],
    ["LivingQuarters", planner.catalog.living.label], ["Storage", planner.catalog.storage.label]
  ]);
  const unavailableFlags = ["pregnant", "babyReady", "wasTemporarilyAssigned",
    "WillGoToWasteland", "WillBeEvicted", "IsEvictedWaitingForFollowers"];
  const record = value => !!value && typeof value === "object" && !Array.isArray(value);
  const own = (owner, key) => Object.hasOwn(owner, key);
  const ready = room => room.currentStateName === "Idle" || room.currentStateName === "Working";

  function requireValid(condition, message) {
    if (!condition) throw Error(message);
  }

  function integer(owner, key, min, max = Number.MAX_SAFE_INTEGER) {
    const value = owner?.[key];
    return Number.isSafeInteger(value) && value >= min && value <= max &&
      codec.numberToken(owner, key) === String(value);
  }

  function collectWorkers(save, rooms) {
    const residents = new Map(), assignments = new Map(), unavailable = new Set();
    const roster = save.dwellers?.dwellers;
    const waiting = save.dwellerSpawner?.dwellersWaiting;
    const teams = save.vault.wasteland?.teams;
    requireValid(Array.isArray(roster) && Array.isArray(waiting) && Array.isArray(teams),
      "The saved dweller roster, entrance queue or expedition list is unavailable.");
    for (const dweller of roster) {
      requireValid(integer(dweller, "serializeId", 0, 32767) && !residents.has(dweller.serializeId),
        "The vault has an invalid or duplicate dweller ID.");
      residents.set(dweller.serializeId, dweller);
    }

    function validateList(ids, label) {
      requireValid(Array.isArray(ids) && ids.every((id, index) =>
        integer(ids, index, 0, 32767) && residents.has(id)) && new Set(ids).size === ids.length,
        "The vault has an invalid " + label + " list.");
      return ids;
    }

    for (const item of waiting) {
      if (["MrHandy", 2, "2"].includes(item?.charType)) continue;
      requireValid(["Dweller", 1, "1"].includes(item?.charType) &&
        integer(item, "dwellerId", 0, 32767) && residents.has(item.dwellerId),
        "The vault has an invalid entrance dweller reference.");
      unavailable.add(item.dwellerId);
    }
    for (const team of teams) {
      for (const id of validateList(team?.dwellers, "expedition dweller")) unavailable.add(id);
    }
    for (const room of rooms) {
      for (const id of validateList(room.dwellers, "room worker")) {
        assignments.set(id, (assignments.get(id) || 0) + 1);
      }
      for (const id of validateList(room.deadDwellers, "deceased dweller")) unavailable.add(id);
      if (room.type !== "LivingQuarters") continue;
      requireValid(Array.isArray(room.children) && room.children.every(child =>
        integer(child, "dwellerID", 0, 32767) && residents.has(child.dwellerID)),
        "The vault has an invalid child assignment.");
      for (const child of room.children) unavailable.add(child.dwellerID);
    }
    return {residents, assignments, unavailable};
  }

  function workerAvailable(id, {residents, assignments, unavailable}) {
    const dweller = residents.get(id);
    return assignments.get(id) === 1 && !unavailable.has(id) &&
      integer(dweller.experience, "currentLevel", 1, 50) && Number.isFinite(dweller.health?.healthValue) &&
      dweller.health.healthValue > 0 && (dweller.health.permaDeath === false || dweller.health.permaDeath === undefined) &&
      (!own(dweller, "savedRoom") || integer(dweller, "savedRoom", -1, -1)) &&
      !own(dweller, "dwellerRoom") && !own(dweller, "dwellerPosition") && !own(dweller, "equippedPet") &&
      unavailableFlags.every(flag => !own(dweller, flag) || dweller[flag] === false);
  }

  function readTasks(save) {
    const active = save.taskMgr?.tasks;
    const paused = save.taskMgr?.pausedTasks;
    const byId = new Map();
    if (!Array.isArray(active) || !Array.isArray(paused)) return byId;
    for (const task of active) {
      if (!integer(task, "id", 0)) continue;
      byId.set(task.id, byId.has(task.id) ? null : task);
    }
    for (const task of paused) if (integer(task, "id", 0)) byId.delete(task.id);
    return byId;
  }

  function readTerrain(vault) {
    const terrain = [];
    for (const [field, kind] of [["rocks", "rock"], ["ultracite", "reserved"]]) {
      const cells = vault[field];
      requireValid(Array.isArray(cells) && cells.every(cell =>
        integer(cell, "r", 0, planner.rows - 1) && integer(cell, "c", 0, planner.cols - 1)),
        "The vault contains unsupported terrain records.");
      for (const cell of cells) terrain.push({row:cell.r, col:cell.c, kind});
    }
    for (let col = 0; col < 3; col++) terrain.push({row:0, col, kind:"reserved"});
    return terrain;
  }

  function reasonFor(room, vault, grid, entry, workers, tasks) {
    if (!production.has(room.type)) return "Moves support ordinary production rooms.";
    const supportedClass = ["MedBay", "ScienceLab"].includes(room.type) ? "Consumable" : "Production";
    if (room.class !== supportedClass || !integer(room, "level", 1, 3) || room.roomOutline !== false)
      return "This room has an unsupported production or upgrade record.";
    if (vault.emergencyData?.active !== false) return "Resolve the vault incident in the game before moving rooms.";
    if (!grid.reachable.has(entry) || room.power !== true || !ready(room) || !record(room.currentState))
      return "The room must be connected, powered, and idle or working.";
    if (grid.robotCounts.has(room.row) && grid.robotCounts.get(room.row) > 0)
      return "Move the robot off this floor in the game before changing its patrol layout.";
    if (!integer(room, "rushTask", -1, -1)) return "Finish the room's rush timer in the game before moving it.";
    if (room.deadDwellers.length || room.dwellers.length > room.mergeLevel * 2 ||
        !room.dwellers.every(id => workerAvailable(id, workers)))
      return "This room has a deceased or unsupported worker assignment.";
    if (room.currentStateName === "Working") {
      const id = room.currentState.taskId;
      const task = tasks.get(id);
      if (!room.dwellers.length || !integer(room.currentState, "taskId", 0) || task?.paused !== false ||
          !Number.isFinite(task.startTime) || !Number.isFinite(task.endTime) || task.endTime < task.startTime ||
          vault.rooms.some(other => other !== room && (other.currentState?.taskId === id || other.rushTask === id)))
        return "This room has an unsupported production timer.";
    } else if (own(room.currentState, "taskId") && !integer(room.currentState, "taskId", -1, -1)) {
      return "This idle room has an unexpected production task.";
    }
    return "";
  }

  function layout(save) {
    const vault = save?.vault;
    requireValid(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" &&
      vault?.VaultMode === "Normal" && [save.seasonId, vault.seasonId].every(id => id == null || id === ""),
      "Existing room moves support Normal Fallout Shelter 2.7.0 vaults.");
    requireValid(Array.isArray(vault.rooms) && vault.rooms.every(room => record(room) && Array.isArray(room.mrHandyList) &&
      room.mrHandyList.every((_, index) => integer(room.mrHandyList, index, 0))),
      "The vault contains an invalid room record or robot assignment list.");
    const grid = geometry.roomGeometry(vault);
    const entrance = grid.entries.find(({room}) => room.type === "Entrance");
    requireValid(entrance.room.row === 0 && entrance.room.col === 3, "This vault has an unsupported entrance position.");
    const terrain = readTerrain(vault);
    const workers = collectWorkers(save, vault.rooms);
    const tasks = readTasks(save);
    const rooms = grid.entries.map(entry => {
      const {room, width} = entry;
      const reason = reasonFor(room, vault, grid, entry, workers, tasks);
      return {id:room.deserializeID, row:room.row, col:room.col, width, type:room.type,
        label:labels.get(room.type) || room.type, movable:!reason, reason,
        level:room.level, size:["Entrance", "Elevator"].includes(room.type) ? 1 : room.mergeLevel};
    }).sort((a, b) => a.row - b.row || a.col - b.col);
    return {rooms, terrain, grid};
  }

  function inspect(save) {
    const {rooms, terrain} = layout(save);
    return {rooms, terrain};
  }

  function prepare(save, roomId, row, col) {
    const {rooms, terrain, grid} = layout(save);
    const source = rooms.find(room => room.id === roomId);
    requireValid(source, "Select a room in the current vault.");
    requireValid(source.movable, source.reason);
    requireValid(Number.isInteger(row) && row >= 0 && row < planner.rows &&
      Number.isInteger(col) && col >= 0 && col + source.width <= planner.cols,
      "The destination would extend beyond the vault grid.");
    requireValid(row !== source.row || col !== source.col, "Choose a different location for this room.");
    requireValid(!grid.robotCounts.get(row), "Choose a destination floor with no assigned robot.");
    requireValid(!terrain.some(tile => tile.row === row && tile.col >= col && tile.col < col + source.width),
      "The destination overlaps rocks or reserved terrain.");
    const placement = grid.entries.find(({room}) => room.deserializeID === roomId);
    requireValid(!rooms.some(other => other.id !== roomId && other.row === row &&
      other.col < col + source.width && other.col + other.width > col), "The destination overlaps another room.");
    requireValid(!rooms.some(other => other.id !== roomId && other.row === row && other.type === source.type &&
      other.level === source.level && other.size + source.size <= 3 &&
      (other.col + other.width === col || col + source.width === other.col)),
      "The destination would touch a room it can merge with. Choose another location.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    Object.assign(next.vault.rooms[placement.index], {row, col});
    const newGrid = geometry.roomGeometry(next.vault);
    const reachable = new Set([...newGrid.reachable].map(entry => entry.room.deserializeID));
    requireValid(reachable.has(roomId), "Connect the destination to the vault entrance through existing rooms or elevators.");
    requireValid([...grid.reachable].every(entry => reachable.has(entry.room.deserializeID)),
      "This move would disconnect another room from the vault entrance.");
    return {before, after:codec.stringify(next), source, destination:{...source, row, col}};
  }

  return Object.freeze({inspect, prepare});
}));
