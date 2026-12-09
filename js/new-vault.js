/* Compile a layout into a new vault using the exact save codec. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.newVault = factory(root.vaultPlan, root.saveJSON, root.newVaultAssignments);
}(typeof globalThis === "object" ? globalThis : this, function (planner, codec, crew) {
  "use strict";

  const supported = {
    elevator: {type:"Elevator", class:"Utility"},
    living: {type:"LivingQuarters", class:"Facility"},
    power: {type:"Geothermal", class:"Production"},
    diner: {type:"Cafeteria", class:"Production"},
    water: {type:"WaterPlant", class:"Production"},
    storage: {type:"Storage", class:"Facility"},
    reactor: {type:"Energy2", class:"Production"},
    garden: {type:"Hydroponic", class:"Production"},
    purification: {type:"Water2", class:"Production"},
    bottler: {type:"NukaCola", class:"Production"},
    medbay: {type:"MedBay", class:"Consumable"},
    science: {type:"ScienceLab", class:"Consumable"},
    weight: {type:"Gym", class:"Training"},
    armory: {type:"Armory", class:"Training"},
    fitness: {type:"SuperRoom2", class:"Training"},
    lounge: {type:"Bar", class:"Training"},
    classroom: {type:"Classroom", class:"Training"},
    athletics: {type:"Dojo", class:"Training"},
    game: {type:"Casino", class:"Training"},
    weapon: {type:"WeaponFactory", class:"Crafting"},
    outfit: {type:"OutfitFactory", class:"Crafting"},
    theme: {type:"DesignFactory", class:"Crafting"},
    barber: {type:"BarberShop", class:"Training", customRoomState:true},
    // Steam 2.7.0's upgraded Decoration Workshop prefabs are missing a machine animation.
    decoration: {type:"DecorationFactory", class:"Crafting", customRoomState:true, playableMaxLevel:1},
    radio: {type:"Radio", class:"Facility", customRoomState:true},
    overseer: {type:"Overseer", class:"Quest"}
  };
  const roomLabels = new Map(Object.entries(supported).map(([key, {type}]) => [type, planner.catalog[key].label]));
  const standardRooms = Object.values(supported).filter(room => !room.customRoomState);
  const editableTrainingTypes = Object.freeze(standardRooms.filter(room => room.class === "Training").map(room => room.type));
  const editableWorkshopTypes = Object.freeze(standardRooms.filter(room => room.class === "Crafting").map(room => room.type));
  const starterTypes = {Entrance:"entrance", Elevator:"elevator"};
  const epochTicks = 621355968000000000n;
  const location = room => "floor " + (room.row + 1) + ", column " + (room.col + 1);
  const placementKey = room => room.type + ":" + room.row + ":" + room.col;
  const tileKey = (row, col) => row * planner.cols + col;
  const buildMaxLevel = type => supported[type].playableMaxLevel ?? planner.catalog[type].maxLevel;
  const duplicateOfficeMessage = "Only one Overseer's Office can be built in a playable vault.";

  function requireValid(condition, message) {
    if (!condition) throw new Error(message);
  }

  function requirePlayableMode(mode) {
    requireValid(mode === "Normal" || mode === "Survival", "Choose Normal or Survival for the new vault.");
  }

  function buildLevelReason(type, level) {
    const limit = buildMaxLevel(type);
    return level > limit ? "Playable export supports this room at level " + limit + " on Steam 2.7.0." : "";
  }

  function starter(text) {
    const save = codec.parse(text);
    requireValid(save?.appVersion?.trim() === "2.7.0" && save.vault?.VaultMode === "Normal" &&
      save.seasonId === "" && (save.vault.seasonId == null || save.vault.seasonId === "") &&
      save.deviceName === "" && save.vault.rooms.length === 5,
      "The bundled Normal starter could not be verified.");

    const ids = new Set(save.vault.rooms.map(room => room.deserializeID));
    const lastId = save.constructMgr.roomDeserializeID;
    requireValid(ids.size === save.vault.rooms.length && Number.isSafeInteger(lastId) &&
      [...ids].every(id => Number.isSafeInteger(id) && id > 0 && id <= lastId) &&
      save.vault.rooms.every(room => !room.dwellers.length && !room.deadDwellers.length && !room.mrHandyList.length) &&
      save.dwellers.actors.length === 0 && save.vault.wasteland.teams.length === 0,
      "The bundled starter room references could not be verified.");
    return save;
  }

  function planFromStarter(save) {
    const plan = planner.newPlan();
    const rooms = save.vault.rooms.filter(room => Object.hasOwn(starterTypes, room.type));
    const entrance = rooms[0];
    requireValid(rooms.length === 4 && entrance?.type === "Entrance" &&
      entrance.row === plan.rooms[0].row && entrance.col === plan.rooms[0].col &&
      rooms.slice(1).every(room => room.type === "Elevator"),
      "The bundled starter layout could not be verified.");
    plan.rooms = rooms.map((room, index) => ({
      id:index + 1, type:starterTypes[room.type], row:room.row, col:room.col, size:1, level:room.level
    }));
    requireValid(!planner.validate(plan).disconnected.length, "The bundled starter elevators are disconnected.");
    return plan;
  }

  function layoutRules(save) {
    const fixedRooms = planFromStarter(save).rooms;
    const fixed = new Set(fixedRooms.map(placementKey));
    const terrain = [
      ...save.vault.rocks.map(({r, c}) => ({row:r, col:c, kind:"rock"})),
      ...save.vault.ultracite.map(({r, c}) => ({row:r, col:c, kind:"reserved"}))
    ];
    // These cells represent the exterior to the left of the starter entrance.
    for (let col = 0; col < 3; col++) terrain.push({row:0, col, kind:"reserved"});
    const blocked = new Map(terrain.map(tile => [tileKey(tile.row, tile.col), tile.kind]));

    function review(plan) {
      const {disconnected} = planner.validate(plan);
      const issues = [];
      for (const roomId of disconnected) {
        issues.push({roomId, message:"Connect every room to the entrance before exporting."});
      }
      const placed = new Map(plan.rooms.map(room => [placementKey(room), room]));
      const missing = fixedRooms.filter(room => !placed.has(placementKey(room)));
      const missingTiles = new Set(missing.map(room => tileKey(room.row, room.col)));
      if (missing.length) {
        const floors = missing.map(room => room.row + 1).join(", ");
        const label = missing.length === 1 ? "floor " : "floors ";
        issues.push({roomId:null, message:"Restore the starter elevators at column 10 on " + label + floors + "."});
      }

      const additions = plan.rooms.filter(room => !fixed.has(placementKey(room)));
      const offices = additions.filter(room => room.type === "overseer");
      if (offices.length > 1) {
        for (const {id} of offices) issues.push({roomId:id, message:duplicateOfficeMessage});
      }
      const neighbors = new Set();
      for (const room of additions) {
        const warn = message => issues.push({roomId:room.id, message});
        if (!Object.hasOwn(supported, room.type)) warn("Available in blueprints only.");
        else {
          const levelReason = buildLevelReason(room.type, room.level);
          if (levelReason) warn(levelReason);
        }
        const width = planner.width(room);
        const crossed = new Set();
        for (let col = room.col; col < room.col + width; col++) {
          const tile = tileKey(room.row, col);
          const kind = blocked.get(tile);
          const cell = location({row:room.row, col});
          if (kind && !crossed.has(kind)) {
            warn("Crosses " + (kind === "rock" ? "rock" : "reserved terrain") + " at " + cell + ".");
            crossed.add(kind);
          }
          if (missingTiles.has(tile)) warn("Covers a required starter elevator at " + cell + ".");
        }
        if (room.type !== "elevator") {
          const right = placed.get(placementKey({type:room.type, row:room.row, col:room.col + width}));
          if (right && room.level === right.level && room.size + right.size <= 3) {
            neighbors.add(room.id);
            neighbors.add(right.id);
          }
        }
      }
      for (const roomId of neighbors) {
        issues.push({roomId, message:"Can merge with an adjacent room of the same type and level. Merge them in the plan or separate them before exporting."});
      }
      additions.sort((a, b) => a.row - b.row || a.col - b.col);
      return {additions, disconnected, issues};
    }
    return {terrain, review};
  }

  function createRoom(room, id, resourceKeys, kind = supported[room.type]) {
    const record = {
      emergencyDone:false, type:kind.type, class:kind.class, mergeLevel:room.size,
      row:room.row, col:room.col, power:true, roomHealth:{damageValue:0, initialValue:0},
      mrHandyList:[], rushTask:-1, level:room.level, dwellers:[], deadDwellers:[],
      currentStateName:"Idle", currentState:{}, deserializeID:id, assignedDecoration:"",
      roomVisibility:false, roomOutline:false
    };
    if (kind.class === "Production" || kind.class === "Consumable") {
      const empty = () => Object.fromEntries(resourceKeys.map(key => [key, 0]));
      record.storage = {resources:empty(), bonus:empty()};
      record.numberOfProductionCycle = 0;
      record.ExperienceRewardIsDirty = false;
    } else if (kind.class === "Training") {
      record.slots = [];
      record.dwellerWithPendingCompleteTraining = [];
    } else if (kind.class === "Crafting") {
      record.IngredientItemIds = [];
      record.CraftingItemId = null;
      record.CompletedTime = 0;
    } else if (room.type === "living") {
      record.partners = [];
      record.children = [];
    } else if (room.type === "radio") {
      record.newDwellerReady = false;
      record.onlyIncreaseHappiness = false;
    } else if (room.type === "elevator") {
      record.withHole = false;
    }
    return record;
  }

  function rebaseClock(save, date) {
    // Fallout Shelter persists DateTime.Now.Ticks as a local wall clock.
    const localMillis = date.getTime() - date.getTimezoneOffset() * 60000;
    requireValid(Number.isSafeInteger(localMillis), "The system clock is unavailable.");
    const now = BigInt(localMillis) * 10000n + epochTicks;
    const delta = now - codec.exactInteger(save.timeMgr, "timeSaveDate");
    for (const [parent, key] of [
      [save.timeMgr, "timeSaveDate"], [save.timeMgr, "timeGameBegin"],
      [save.vault.emergencyData, "lastWaveTime"], [save.StatsWindow.vaultData, "measuringSince"]
    ]) {
      codec.setInteger(parent, key, codec.exactInteger(parent, key) + delta);
    }
  }

  function prepare(text, plan, mode) {
    const save = starter(text);
    save.vault.VaultMode = mode;
    const {additions, issues} = layoutRules(save).review(plan);
    if (issues.length) {
      const {roomId, message} = issues[0];
      const room = plan.rooms.find(room => room.id === roomId);
      const label = room ? planner.catalog[room.type].label + " at " + location(room) + ". " : "";
      throw new Error(label + message);
    }
    const resources = Object.keys(save.vault.storage.resources);
    const roomsByPlanId = new Map();
    for (const room of additions) {
      const id = ++save.constructMgr.roomDeserializeID;
      const record = createRoom(room, id, resources);
      roomsByPlanId.set(room.id, record);
      save.vault.rooms.push(record);
    }
    return {save, roomsByPlanId};
  }

  function assignmentOptions(text, plan, {mode = "Normal"} = {}) {
    requireValid(crew, "Starting dweller assignments are unavailable.");
    requirePlayableMode(mode);
    const {save, roomsByPlanId} = prepare(text, plan, mode);
    return crew.inspect(save, roomsByPlanId);
  }

  function compile(text, plan, {vaultNumber, slot, date = new Date(), mode = "Normal", assignments = []}) {
    requireValid(typeof vaultNumber === "string" && /^[0-9]{3}$/.test(vaultNumber), "Enter a three-digit vault number.");
    requirePlayableMode(mode);
    requireValid(/^[123]$/.test(String(slot)), "Choose a " + mode + " vault slot from 1 to 3.");
    requireValid(Array.isArray(assignments), "Starting dweller assignments are invalid.");
    const {save, roomsByPlanId} = prepare(text, plan, mode);
    if (assignments.length) {
      requireValid(crew, "Starting dweller assignments are unavailable.");
      crew.apply(save, roomsByPlanId, assignments);
    }
    save.vault.VaultName = vaultNumber;
    rebaseClock(save, date);
    return {filename:"Vault" + slot + ".sav", save};
  }

  return Object.freeze({
    starterPlan: text => planFromStarter(starter(text)),
    layoutRules: text => layoutRules(starter(text)),
    assignmentOptions,
    compile,
    createRoom,
    roomLabel: type => roomLabels.get(type),
    editableTrainingTypes,
    editableWorkshopTypes,
    buildMaxLevel,
    buildLevelReason,
    duplicateOfficeMessage,
    buildTypes: Object.freeze(Object.keys(supported))
  });
}));
