/* Prepare exact layout edits for a loaded vault. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = (planner, codec, geometry, roomFactory) =>
      factory(planner, codec, geometry, roomFactory, require("./vault-room-capacity.js")(codec));
  } else {
    root.vaultRoomMove = factory(root.vaultPlan, root.saveJSON, root.handyOps, root.newVault, root.vaultRoomCapacity);
  }
}(typeof globalThis === "object" ? globalThis : this, function (planner, codec, geometry, roomFactory, capacityModel) {
  "use strict";

  const workRoomLabels = new Map([
    ["Geothermal", planner.catalog.power.label], ["Cafeteria", planner.catalog.diner.label],
    ["WaterPlant", planner.catalog.water.label], ["Energy2", planner.catalog.reactor.label],
    ["Hydroponic", planner.catalog.garden.label], ["Water2", planner.catalog.purification.label],
    ["NukaCola", planner.catalog.bottler.label], ["MedBay", planner.catalog.medbay.label],
    ["ScienceLab", planner.catalog.science.label]
  ]);
  const labels = new Map([
    ...workRoomLabels, ["Entrance", planner.catalog.entrance.label], ["Elevator", planner.catalog.elevator.label],
    ["LivingQuarters", planner.catalog.living.label], ["Storage", planner.catalog.storage.label]
  ]);
  const consumableTypes = new Set(["MedBay", "ScienceLab"]);
  const facilityTypes = new Set(["LivingQuarters", "Storage"]);
  const trainingTypes = new Set(roomFactory?.editableTrainingTypes);
  const workshopTypes = new Set(roomFactory?.editableWorkshopTypes);
  const movableRoomTypes = "ordinary production rooms, Medbay, Science Lab, SPECIAL training rooms, crafting workshops, Storage, Living Quarters, Barbershop, Decoration Workshop, Radio Studio and Overseer's Office.";
  const upgradeableRoomTypes = "ordinary production rooms, Medbay, Science Lab, SPECIAL training rooms, Weapon, Outfit and Theme Workshops, Storage, Living Quarters, Barbershop, Radio Studio and Overseer's Office.";
  const workshopMergeReason = "Crafting workshops have a fixed nine-column width.";
  const unavailableFlags = ["pregnant", "babyReady", "wasTemporarilyAssigned",
    "WillGoToWasteland", "WillBeEvicted", "IsEvictedWaitingForFollowers"];
  const buildOptions = Object.freeze((roomFactory?.buildTypes || []).map(type => {
    const {minSize = 1, maxSize} = planner.catalog[type];
    return Object.freeze({type, label:planner.optionLabel(type), minSize, maxSize, maxLevel:roomFactory.buildMaxLevel(type)});
  }));
  const ultraciteSeasons = new Set(["UltraciteFever", "UltraciteFever_27_03"]);
  const supportedSeasons = new Set(["Enclave_26_10", ...ultraciteSeasons]);
  const mineType = "UltraciteMining";
  const mineMoveReason = "The Ultracite Mine must stay on its original deposit.";
  const mineRemovalReason = "The Ultracite Mine is permanent once built.";
  const seasonalRooms = new Map([
    ["ultracite-mine", {type:mineType, class:"Production", label:"Ultracite Mine"}],
    ["ultracite-weapon", {type:"UltraciteWeaponFactory", class:"Crafting", label:"Ultracite Weapon Workshop"}]
  ]);
  const seasonalClasses = new Map([...seasonalRooms.values()].map(room => [room.type, room.class]));
  const ultraciteBuildOptions = Object.freeze([...seasonalRooms].map(([type, room]) => Object.freeze({
    type, label:room.label, minSize:3, maxSize:3, maxLevel:3
  })));
  const feverBuildOptions = Object.freeze([...buildOptions, ...ultraciteBuildOptions]);
  for (const room of seasonalRooms.values()) labels.set(room.type, room.label);
  const roomFields = [
    "emergencyDone", "type", "class", "mergeLevel", "row", "col", "power", "roomHealth", "mrHandyList",
    "rushTask", "level", "dwellers", "deadDwellers", "currentStateName", "currentState", "deserializeID",
    "assignedDecoration", "roomVisibility", "roomOutline"
  ];
  // Production and Consumable rooms share the same saved storage and production fields.
  const productionFields = new Set([...roomFields, "storage", "numberOfProductionCycle", "ExperienceRewardIsDirty"]);
  const trainingFields = new Set([...roomFields, "slots", "dwellerWithPendingCompleteTraining"]);
  const slotFields = new Set(["needLvUp", "dwellerID", "taskID"]);
  const workshopFields = new Set([...roomFields, "IngredientItemIds", "CraftingItemId", "CompletedTime"]);
  const facilityFields = new Map([
    ["Storage", new Set(roomFields)], ["LivingQuarters", new Set([...roomFields, "children", "partners"])]
  ]);
  const serviceRooms = new Map([
    ["BarberShop", {type:"barber", class:"Training", fields:trainingFields}],
    ["DecorationFactory", {type:"decoration", class:"Crafting", fields:workshopFields}],
    ["Radio", {type:"radio", class:"Facility", fields:new Set([...roomFields, "newDwellerReady", "onlyIncreaseHappiness"])}],
    ["Overseer", {type:"overseer", class:"Quest", fields:new Set(roomFields)}]
  ]);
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

  function zero(owner, key) {
    return owner?.[key] === 0 && /^-?0(?:\.0+)?(?:e[+-]?\d+)?$/i.test(codec.numberToken(owner, key));
  }

  function emptyResources(resources) {
    return record(resources) && Object.keys(resources).length > 0 &&
      Object.keys(resources).every(key => zero(resources, key));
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

  function workerAvailable(id, {residents, assignments, unavailable}, allowedSavedRoom = -1) {
    const dweller = residents.get(id);
    return assignments.get(id) === 1 && !unavailable.has(id) &&
      integer(dweller.experience, "currentLevel", 1, 50) && Number.isFinite(dweller.health?.healthValue) &&
      dweller.health.healthValue > 0 && (dweller.health.permaDeath === false || dweller.health.permaDeath === undefined) &&
      (!own(dweller, "savedRoom") || integer(dweller, "savedRoom", -1) && [-1, allowedSavedRoom].includes(dweller.savedRoom)) &&
      !own(dweller, "dwellerRoom") && !own(dweller, "dwellerPosition") && !own(dweller, "equippedPet") &&
      unavailableFlags.every(flag => !own(dweller, flag) || dweller[flag] === false);
  }

  function taskReferenceId(value) {
    const id = typeof value === "string" && /^[+-]?\d+$/.test(value.trim()) ? Number(value) : value;
    return Number.isSafeInteger(id) && id >= 0 ? id : null;
  }

  function readTasks(save) {
    const active = save.taskMgr?.tasks;
    const paused = save.taskMgr?.pausedTasks;
    const byId = new Map();
    if (!Array.isArray(active) || !Array.isArray(paused)) return {byId, references:new Map()};
    for (const task of active) {
      const id = taskReferenceId(task?.id);
      if (id !== null) byId.set(id, byId.has(id) || !integer(task, "id", 0) ? null : task);
    }
    for (const task of paused) byId.delete(taskReferenceId(task?.id));
    return {byId, references:countTaskReferences(save)};
  }

  function countTaskReferences(save) {
    const counts = new Map();
    function add(value) {
      const id = taskReferenceId(value);
      if (id !== null) counts.set(id, (counts.get(id) || 0) + 1);
    }
    const {vault} = save;
    // Native room and vault callbacks share the saved task ID namespace.
    add(vault.roomConsumption?.taskIdOnline);
    add(vault.roomConsumption?.taskIDShutDown);
    add(vault.dwellerWaterConsumption?.taskIdOnline);
    add(vault.dwellerFoodConsumption?.taskIdOnline);
    add(vault.emergencyData?.randomEventTaskId);
    add(vault.emergencyData?.cicleTaskId);
    add(save.objectiveMgr?.taskID);
    for (const room of vault.rooms) {
      add(room.rushTask);
      add(room.currentState?.taskId);
      add(room.currentState?.rushTaskId);
      add(room.currentState?.breedingTaskId);
      add(room.currentState?.skipTimeTaskId);
      add(room.currentState?.recoveryTaskId);
      if (Array.isArray(room.slots)) for (const slot of room.slots) add(slot?.taskID);
      if (Array.isArray(room.children)) for (const child of room.children) add(child?.taskID);
    }
    return counts;
  }

  function readTerrain(vault, ultracite = vault.ultracite) {
    const terrain = [];
    for (const [cells, kind] of [[vault.rocks, "rock"], [ultracite, "reserved"]]) {
      requireValid(Array.isArray(cells) && cells.every(cell =>
        integer(cell, "r", 0, planner.rows - 1) && integer(cell, "c", 0, planner.cols - 1)),
        "The vault contains unsupported terrain records.");
      for (const cell of cells) terrain.push({row:cell.r, col:cell.c, kind});
    }
    for (let col = 0; col < 3; col++) terrain.push({row:0, col, kind:"reserved"});
    return terrain;
  }

  function roomGeometry(vault, deposits) {
    return geometry.roomGeometry(deposits ? {...vault, ultracite:deposits} : vault);
  }

  function supportedSeason(save) {
    const nested = save.vault.seasonId;
    return supportedSeasons.has(save.seasonId) && (nested == null || nested === "" || nested === save.seasonId) ?
      save.seasonId : null;
  }

  function seasonalDepositCells(vault) {
    // Steam stores the leftmost cell of each nine-column deposit.
    const width = 9;
    requireValid(Array.isArray(vault.ultracite) && vault.ultracite.every(cell =>
      integer(cell, "r", 0, planner.rows - 1) && integer(cell, "c", 0, planner.cols - width)),
      "The vault contains unsupported Ultracite deposit records.");
    const occupied = new Set();
    return vault.ultracite.flatMap(({r, c}) => Array.from({length:width}, (_, offset) => {
      const col = c + offset;
      const key = r * planner.cols + col;
      requireValid(!occupied.has(key), "The vault contains overlapping Ultracite deposits.");
      occupied.add(key);
      return {r, c:col};
    }));
  }

  function mineDepositIndex(vault, {row, col}) {
    const index = vault.ultracite.findIndex(cell => cell.r === row && cell.c === col);
    requireValid(index >= 0, "Place the Ultracite Mine at the start of a saved Ultracite deposit.");
    return index;
  }

  function editableClass(type, ultraciteTerrain = false) {
    if (ultraciteTerrain && seasonalClasses.has(type)) return seasonalClasses.get(type);
    if (roomFactory && serviceRooms.has(type)) return serviceRooms.get(type).class;
    if (facilityTypes.has(type)) return "Facility";
    if (consumableTypes.has(type)) return "Consumable";
    if (workRoomLabels.has(type)) return "Production";
    if (trainingTypes.has(type)) return "Training";
    if (workshopTypes.has(type)) return "Crafting";
  }

  function upgradeLimit(type) {
    const service = serviceRooms.get(type);
    return service ? roomFactory.buildMaxLevel(service.type) : 3;
  }

  function layoutStateReason(room, entry, grid) {
    const service = serviceRooms.has(room.type) || seasonalClasses.has(room.type);
    const validPower = service ? typeof room.power === "boolean" : room.power === true;
    if (grid.reachable.has(entry) && ready(room) && record(room.currentState) && validPower) return "";
    return service ? "The room must be connected and idle with a valid power state." :
      "The room must be connected, powered, and idle or working.";
  }

  function ultraciteTutorialReason(save) {
    return ["PhaseUltraciteWeaponCrafting", 22].includes(save.tutorialManager?.phase) ?
      "Finish the Ultracite crafting tutorial in the game before editing these rooms." : "";
  }

  function officeSceneReason(save) {
    if (["PhaseQuest", "PhaseSeasonalQuest", 10, 33].includes(save.tutorialManager?.phase))
      return "Finish the quest tutorial in the game before editing the Overseer's Office.";
    const scene = save.questDataManager;
    const inactive = scene?.questDone === true || (scene == null &&
      save.questSetup == null && save.questDwellers == null && save.questDwellerSpawner == null);
    if (!inactive || save.vault.wasteland.teams.some(team => team.status === "ResumingSurpriseQuest" ||
        own(team, "isDoingQuest") && team.isDoingQuest !== false))
      return "Return to the vault from the active quest scene before editing the Overseer's Office.";
    return "";
  }

  function officeRemovalReason(save) {
    for (const team of save.vault.wasteland.teams) {
      if (team.teamType === "Quest")
        return "Collect all quest teams in the game before removing the Overseer's Office.";
      if (team.teamType === "Explore" && (["WaitingOnSurpriseQuest", "DeadOnQuest"].includes(team.status) ||
          own(team, "isSkippingTime") && team.isSkippingTime !== false))
        return "Resolve the pending Wasteland quest in the game before removing the Overseer's Office.";
      // Explorers can retain quest names and IDs after returning from a surprise quest.
      if (team.teamType !== "Explore" ||
          !["None", "Exploring", "ReturningToVault", "ReturnedToVault", "Dead", "LeavingVault"].includes(team.status))
        return "The vault has unsupported expedition records for Overseer's Office removal.";
    }
    return "";
  }

  function reasonFor(room, save, grid, entry, workers, tasks, ultraciteTerrain) {
    const {vault} = save;
    const supportedClass = editableClass(room.type, ultraciteTerrain);
    if (!supportedClass) return "Moves support " + movableRoomTypes;
    if (room.type === mineType) return mineMoveReason;
    if (room.class !== supportedClass || !integer(room, "level", 1, upgradeLimit(room.type)) || room.roomOutline !== false)
      return "This room has an unsupported room or upgrade record.";
    if (vault.emergencyData?.active !== false) return "Resolve the vault incident in the game before moving rooms.";
    const layoutReason = layoutStateReason(room, entry, grid);
    if (layoutReason) return layoutReason;
    if (ultraciteTerrain) {
      const tutorialReason = ultraciteTutorialReason(save);
      if (tutorialReason) return tutorialReason;
    }
    if (grid.robotCounts.has(room.row) && grid.robotCounts.get(room.row) > 0)
      return "Move the robot off this floor in the game before changing its patrol layout.";
    if (room.type === "Overseer") {
      const sceneReason = officeSceneReason(save);
      if (sceneReason) return sceneReason;
    }
    if (facilityTypes.has(room.type)) {
      const reason = facilityStateReason(room);
      if (reason) return reason;
      return roomStateReason(room, vault, workers, tasks, room.deserializeID);
    }
    return roomStateReason(room, vault, workers, tasks);
  }

  function facilityStateReason(room) {
    if (room.currentStateName !== "Idle") return "The facility must be idle before moving or editing it.";
    const fields = facilityFields.get(room.type);
    if (Object.keys(room).some(key => !fields.has(key)) || room.roomVisibility !== false ||
        typeof room.assignedDecoration !== "string" || !knownHealth(room.roomHealth) ||
        Object.keys(room.currentState).some(key => key !== "taskId"))
      return "This facility has unsupported saved state.";
    if (room.type === "LivingQuarters" && !inactivePartnerships(room))
      return "Finish active pairing in the Living Quarters before editing it.";
    return "";
  }

  function inactivePartnerships(room) {
    return Array.isArray(room.partners) && room.partners.every(partner =>
      ["Idle", "RaisingBaby", "Ended"].includes(partner?.s));
  }

  function knownHealth(health) {
    return record(health) && Number.isFinite(health.initialValue) && Number.isFinite(health.damageValue) &&
      Object.keys(health).every(key => ["damageValue", "initialValue"].includes(key));
  }

  function validRoomTask(owner, key, tasks) {
    const id = owner[key];
    const task = tasks.byId.get(id);
    return integer(owner, key, 0) && task?.paused === false &&
      Number.isFinite(task.startTime) && Number.isFinite(task.endTime) && task.endTime > task.startTime &&
      tasks.references.get(id) === 1;
  }

  function trainingStateReason(room, workers, tasks) {
    const {slots, dwellerWithPendingCompleteTraining:pending} = room;
    if (Object.keys(room).some(key => !trainingFields.has(key)) || room.roomVisibility !== false ||
        typeof room.assignedDecoration !== "string" || !knownHealth(room.roomHealth) ||
        Object.keys(room.currentState).length || !Array.isArray(slots) || !Array.isArray(pending))
      return "This training room has unsupported saved state.";
    if (new Set(pending).size !== pending.length || !pending.every((id, index) =>
        integer(pending, index, 0, 32767) && workers.residents.has(id)))
      return "This room has an unsupported pending training record.";
    // A room can enter Working before its trainees arrive and get their slots.
    if (room.currentStateName === "Working" ? !room.dwellers.length : slots.length)
      return "This room's training state does not match its assignments.";

    const trainees = new Set();
    for (const slot of slots) {
      if (!record(slot) || Object.keys(slot).some(key => !slotFields.has(key)) ||
          typeof slot.needLvUp !== "boolean" || !integer(slot, "dwellerID", 0, 32767) ||
          !room.dwellers.includes(slot.dwellerID) || trainees.has(slot.dwellerID) || pending.includes(slot.dwellerID))
        return "This room has an unsupported training slot.";
      trainees.add(slot.dwellerID);
      if (!validRoomTask(slot, "taskID", tasks))
        return "This room has an unsupported training timer.";
    }
    return "";
  }

  function craftingStateReason(room, tasks) {
    const {CraftingItemId:recipe, IngredientItemIds:ingredients, CompletedTime:progress, currentState} = room;
    if (Object.keys(room).some(key => !workshopFields.has(key)) || room.roomVisibility !== false ||
        typeof room.assignedDecoration !== "string" || !knownHealth(room.roomHealth))
      return "This workshop has unsupported saved state.";
    if ((recipe !== null && (typeof recipe !== "string" || recipe.trim() !== recipe)) ||
        !Array.isArray(ingredients) || ingredients.some(id => typeof id !== "string" || !id || id.trim() !== id) ||
        !Number.isFinite(progress) || progress < 0)
      return "This workshop has an unsupported recipe, ingredient list, or crafting progress.";
    // The game resets a craft if its recipe and reserved ingredients disagree.
    if (recipe ? !ingredients.length : ingredients.length || !zero(room, "CompletedTime"))
      return "This workshop's recipe does not match its ingredients or crafting progress.";
    if (room.currentStateName === "Idle")
      return Object.keys(currentState).length ? "This idle workshop has unsupported saved state." : "";
    if (!recipe || !room.dwellers.length ||
        Object.keys(currentState).some(key => key !== "taskId" && key !== "notificationId"))
      return "This workshop's crafting state does not match its recipe or assignments.";
    if (own(currentState, "notificationId") && currentState.notificationId !== "-1" &&
        !integer(currentState, "notificationId", -1, 2147483647))
      return "This workshop has an unsupported crafting notification.";
    if (!validRoomTask(currentState, "taskId", tasks))
      return "This workshop has an unsupported crafting timer.";
    return "";
  }

  function serviceStateReason(room, service, vault) {
    if (Object.keys(room).some(key => !service.fields.has(key)) || room.roomVisibility !== false ||
        typeof room.assignedDecoration !== "string" || !knownHealth(room.roomHealth))
      return "This room has unsupported saved state.";

    // These rooms can be moved while unpowered only when no native activity needs reattachment.
    const occupied = room.currentStateName !== "Idle" || Object.keys(room.currentState).length ||
      room.dwellers.length || room.deadDwellers.length;
    if (room.type === "BarberShop") {
      if (!Array.isArray(room.slots) || !Array.isArray(room.dwellerWithPendingCompleteTraining))
        return "This Barbershop has unsupported customization records.";
      if (occupied || room.slots.length || room.dwellerWithPendingCompleteTraining.length)
        return "Finish the Barbershop customization and vacate the room before editing it.";
    } else if (room.type === "DecorationFactory") {
      if (!Array.isArray(room.IngredientItemIds) ||
          (room.CraftingItemId !== null && typeof room.CraftingItemId !== "string") ||
          !Number.isFinite(room.CompletedTime) || room.CompletedTime < 0)
        return "This Decoration Workshop has an unsupported crafting record.";
      if (occupied || room.CraftingItemId || room.IngredientItemIds.length || !zero(room, "CompletedTime"))
        return "Finish and collect the craft or cancel it, then vacate the workshop before editing it.";
    } else if (room.type === "Radio") {
      if (typeof room.newDwellerReady !== "boolean" || typeof room.onlyIncreaseHappiness !== "boolean")
        return "This Radio Studio has unsupported settings.";
      if (room.newDwellerReady) return "Collect the Radio Studio recruit in the game before editing it.";
      if (occupied) return "Wait for the Radio Studio to go idle and vacate it before editing.";
    } else if (room.type === "Overseer") {
      if (vault.rooms.filter(other => other.type === "Overseer").length !== 1)
        return "The vault needs one identifiable Overseer's Office.";
      if (occupied) return "Wait for the Overseer's Office to go idle and vacate it before editing.";
    }
    return "";
  }

  function ultraciteStateReason(room, tasks) {
    const occupied = room.currentStateName !== "Idle" || Object.keys(room.currentState).length ||
      room.dwellers.length || room.deadDwellers.length;
    if (room.type !== mineType) {
      if (occupied || room.CraftingItemId)
        return "Finish and collect the craft or cancel it, then vacate the workshop before editing it.";
      return craftingStateReason(room, tasks);
    }
    if (occupied) return "Finish production and vacate the Ultracite Mine before upgrading it.";
    const cycles = room.numberOfProductionCycle;
    if (Object.keys(room).some(key => !productionFields.has(key)) ||
        room.roomVisibility !== false || !knownHealth(room.roomHealth) ||
        !record(room.storage) || Object.keys(room.storage).some(key => !["resources", "bonus"].includes(key)) ||
        !Number.isSafeInteger(cycles) || cycles < 0 ||
        !/^\d+(?:\.0+)?$/.test(codec.numberToken(room, "numberOfProductionCycle")) ||
        typeof room.ExperienceRewardIsDirty !== "boolean")
      return "This Ultracite Mine has unsupported saved state.";
    if (!emptyResources(room.storage.resources) || !emptyResources(room.storage.bonus))
      return "Collect the Ultracite Mine's stored production and bonus resources before upgrading it.";
    return "";
  }

  function roomStateReason(room, vault, workers, tasks, allowedSavedRoom) {
    if (!integer(room, "rushTask", -1, -1)) return "Finish the room's rush timer in the game before editing it.";
    if (seasonalClasses.has(room.type)) return ultraciteStateReason(room, tasks);
    const service = serviceRooms.get(room.type);
    if (service) return serviceStateReason(room, service, vault);
    if (room.deadDwellers.length || room.dwellers.length > room.mergeLevel * 2 ||
        !room.dwellers.every(id => workerAvailable(id, workers, allowedSavedRoom)))
      return "This room has a deceased or unsupported worker assignment.";
    if (trainingTypes.has(room.type)) return trainingStateReason(room, workers, tasks);
    if (workshopTypes.has(room.type)) return craftingStateReason(room, tasks);
    if (room.currentStateName === "Working") {
      const id = room.currentState.taskId;
      const task = tasks.byId.get(id);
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
    const mode = typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" ? vault?.VaultMode : undefined;
    const hasSeason = [save?.seasonId, vault?.seasonId].some(id => id != null && id !== "");
    const standard = (mode === "Normal" || mode === "Survival") && !hasSeason;
    const season = roomFactory && mode === "Normal" ? supportedSeason(save) : null;
    const seasonal = season !== null;
    const ultraciteTerrain = ultraciteSeasons.has(season);
    requireValid(mode !== "Survival" || !hasSeason, "Existing Survival room edits require a nonseasonal vault.");
    requireValid(standard || seasonal, roomFactory && hasSeason ?
      "Seasonal room edits support Enclave and Ultracite Fever vaults on Fallout Shelter 2.7.0." :
      "Existing room edits support Normal and Survival Fallout Shelter 2.7.0 vaults.");
    requireValid(Array.isArray(vault.rooms) && vault.rooms.every(room => record(room) && Array.isArray(room.mrHandyList) &&
      room.mrHandyList.every((_, index) => integer(room.mrHandyList, index, 0))),
      "The vault contains an invalid room record or robot assignment list.");
    const deposits = ultraciteTerrain ? seasonalDepositCells(vault) : undefined;
    const grid = roomGeometry(vault, deposits);
    const entrance = grid.entries.find(({room}) => room.type === "Entrance");
    requireValid(entrance.room.row === 0 && entrance.room.col === 3, "This vault has an unsupported entrance position.");
    const terrain = readTerrain(vault, deposits);
    const workers = collectWorkers(save, vault.rooms);
    const tasks = readTasks(save);
    const rooms = grid.entries.map(entry =>
      describe(entry.room, entry.width, reasonFor(entry.room, save, grid, entry, workers, tasks, ultraciteTerrain))
    ).sort((a, b) => a.row - b.row || a.col - b.col);
    return {rooms, terrain, grid, workers, tasks, seasonal, ultraciteTerrain};
  }

  function describe(room, width, reason) {
    return {id:room.deserializeID, row:room.row, col:room.col, width, type:room.type,
      label:labels.get(room.type) || roomFactory?.roomLabel?.(room.type) || room.type, movable:!reason, reason,
      level:room.level, size:["Entrance", "Elevator"].includes(room.type) ? 1 : room.mergeLevel};
  }

  function referencedRooms(save) {
    const ids = new Set();
    function add(value) {
      if (typeof value !== "number" && typeof value !== "string") return;
      const id = Number(value);
      if (Number.isSafeInteger(id) && id >= 0) ids.add(id);
    }
    for (const resident of save.dwellers.dwellers) add(resident?.savedRoom);
    if (Array.isArray(save.dwellers.actors)) {
      for (const actor of save.dwellers.actors) add(actor?.savedRoom);
    }
    const happiness = save.happinessManager;
    for (const key of Object.keys(happiness || {})) {
      if (/^room\d+$/.test(key)) add(key.slice(4));
    }
    if (Array.isArray(happiness?.rooms)) happiness.rooms.forEach(add);

    // Kill-enemy requirements serialize each vault room in which a weapon was used.
    const pending = [save.objectiveMgr];
    while (pending.length) {
      const value = pending.pop();
      if (Array.isArray(value)) {
        for (const item of value) pending.push(item);
      } else if (record(value)) {
        if (Array.isArray(value.usedWeapons)) value.usedWeapons.forEach(add);
        for (const item of Object.values(value)) pending.push(item);
      }
    }
    return ids;
  }

  function editReason(room, source, references, ultraciteTerrain) {
    const supportedClass = editableClass(room.type, ultraciteTerrain);
    if (!supportedClass) return "Select an eligible room for merging or removal.";
    if (room.type === mineType) return mineRemovalReason;
    if (source.reason) return source.reason;
    const facility = supportedClass === "Facility";
    const training = supportedClass === "Training";
    const workshop = supportedClass === "Crafting";
    const quest = supportedClass === "Quest";
    const occupied = room.currentStateName !== "Idle" || room.dwellers.length || room.deadDwellers.length;
    if (training && (occupied || room.slots.length || room.dwellerWithPendingCompleteTraining.length))
      return "Finish pending training and vacate the room in the game before merging or removing it.";
    if (workshop && room.CraftingItemId)
      return "Finish and collect the craft or cancel it, then vacate the workshop before removing it.";
    if (occupied)
      return workshop ? "Vacate the workshop before removing it." :
        "Vacate the room and finish production in the game before merging or removing it.";
    if (references.has(source.id)) return "A dweller, happiness event, or objective still references this room.";
    if (facility || training || workshop || quest ? !/^\.*$/.test(room.assignedDecoration) : room.assignedDecoration !== "")
      return "Clear assigned decorations in the game before editing this room.";
    if (!zero(room.roomHealth, "damageValue"))
      return "Repair the room in the game before merging or removing it.";
    if (training || workshop || quest) return "";
    if (facility) {
      if (room.type === "LivingQuarters" && (room.children.length || room.partners.length))
        return "This Living Quarters still has a child or partnership record.";
      return "";
    }
    if (!emptyResources(room.storage?.resources) || !emptyResources(room.storage?.bonus))
      return "Collect the room's stored production and bonus resources in the game first.";
    // Cycle counts and rush flags belong to the room. Pending rush XP is serialized on the dweller.
    const cycles = room.numberOfProductionCycle;
    if (!Number.isSafeInteger(cycles) || cycles < 0 ||
        !/^\d+(?:\.0+)?$/.test(codec.numberToken(room, "numberOfProductionCycle")) ||
        typeof room.ExperienceRewardIsDirty !== "boolean")
      return "This room has an unsupported production history record.";
    if (Object.keys(room).some(key => !productionFields.has(key)) ||
        room.roomVisibility !== false ||
        Object.keys(room.currentState).some(key => key !== "taskId") ||
        !knownHealth(room.roomHealth) ||
        Object.keys(room.storage).some(key => !["resources", "bonus"].includes(key)))
      return "This room has unsupported saved state.";
    return "";
  }

  function touching(first, second) {
    return first.row === second.row &&
      (first.col + first.width === second.col || second.col + second.width === first.col);
  }

  function mergeNeighbor(destination, rooms, excluded) {
    return destination.type !== "Elevator" && rooms.some(other =>
      !excluded.has(other.id) && other.type === destination.type && other.level === destination.level &&
      other.size + destination.size <= 3 && touching(other, destination));
  }

  function mergedRoom(source, other) {
    return {...source, col:Math.min(source.col, other.col), width:source.width + other.width,
      size:source.size + other.size, level:Math.max(source.level, other.level)};
  }

  function mergeBlockReason(type, ultraciteTerrain) {
    if (type === "BarberShop") return "Barbershop has a fixed six-column width.";
    if (type === "Overseer") return "The Overseer's Office has a fixed six-column width.";
    if (ultraciteTerrain && type === mineType) return "The Ultracite Mine has a fixed nine-column footprint.";
    if (workshopTypes.has(type) || type === "DecorationFactory" ||
        ultraciteTerrain && seasonalClasses.get(type) === "Crafting") return workshopMergeReason;
    return "";
  }

  function mergeStateReason(first, second) {
    if (first.type !== "Radio") return "";
    if (first.level !== second.level) return "Radio Studios must be at the same level before merging.";
    if (first.onlyIncreaseHappiness !== second.onlyIncreaseHappiness)
      return "Set both Radio Studios to the same broadcast mode in the game before merging them.";
    return "";
  }

  function capacityRoom(destination) {
    return destination && {type:destination.type, level:destination.level, mergeLevel:destination.size};
  }

  function inspectCapacity(save, seasonal) {
    const byType = new Map();
    return function (affected, destination) {
      const {type} = affected[0];
      if (!facilityTypes.has(type)) return "";
      if (!byType.has(type)) {
        try { byType.set(type, capacityModel.read(save, type, seasonal)); }
        catch (error) { byType.set(type, error.message); }
      }
      const project = byType.get(type);
      if (typeof project === "string") return project;
      try { project(affected, capacityRoom(destination)); }
      catch (error) { return error.message; }
      return "";
    };
  }

  function withRoomCapacity(result, save, affected, seasonal) {
    const {type} = affected[0];
    if (facilityTypes.has(type)) {
      result.capacity = capacityModel.project(save, type, affected, capacityRoom(result.destination), seasonal);
    }
    return result;
  }

  function upgradeReason(entry, destination, save, current) {
    const {vault} = save;
    const {room} = entry;
    const supportedClass = editableClass(room.type, current.ultraciteTerrain);
    if (!supportedClass) return "Upgrades support " + upgradeableRoomTypes;
    const limit = upgradeLimit(room.type);
    if (room.class !== supportedClass || !integer(room, "level", 1, limit) ||
        room.roomOutline !== false || room.roomVisibility !== false)
      return "This room has an unsupported upgrade record.";
    if (room.level === limit)
      return room.type === "DecorationFactory" ? roomFactory.buildLevelReason("decoration", destination.level) :
        "This room is already at the maximum upgrade level.";
    if (vault.emergencyData?.active !== false) return "Resolve the vault incident in the game before upgrading rooms.";
    const layoutReason = layoutStateReason(room, entry, current.grid);
    if (layoutReason) return layoutReason;
    if (current.ultraciteTerrain) {
      const tutorialReason = ultraciteTutorialReason(save);
      if (tutorialReason) return tutorialReason;
    }
    if (room.type === "Overseer") {
      const sceneReason = officeSceneReason(save);
      if (sceneReason) return sceneReason;
    }
    if (facilityTypes.has(room.type) && room.currentStateName !== "Idle") return "The facility must be idle before upgrading it.";
    if (room.type === "LivingQuarters" && (room.dwellers.length > 1 || !inactivePartnerships(room)))
      return "Finish active pairing in the Living Quarters before upgrading it.";
    if (typeof room.assignedDecoration !== "string" || !/^\.*$/.test(room.assignedDecoration))
      return "Clear assigned decorations before upgrading this room.";
    const stateReason = roomStateReason(room, vault, current.workers, current.tasks, room.deserializeID);
    if (stateReason) return stateReason;
    if (mergeNeighbor(destination, current.rooms, new Set([destination.id])))
      return "The upgrade would merge with an adjacent room at the new level.";
    return "";
  }

  function inspect(save) {
    const current = layout(save);
    const {rooms, terrain, grid, seasonal, ultraciteTerrain} = current;
    const references = referencedRooms(save);
    const entries = new Map(grid.entries.map(entry => [entry.room.deserializeID, entry]));
    const reasons = new Map(rooms.map(room => [room.id, editReason(entries.get(room.id).room, room, references, ultraciteTerrain)]));
    const capacityReason = inspectCapacity(save, seasonal);
    const roomEdits = Object.fromEntries(rooms.map(room => {
      const reason = reasons.get(room.id);
      const entry = entries.get(room.id);
      const removeReason = reason || (room.type === "Overseer" ? officeRemovalReason(save) : capacityReason([entry.room]));
      const mergeBlocked = mergeBlockReason(room.type, ultraciteTerrain);
      const mergeTargets = [];
      let blockedMerge = "";
      if (!reason && !mergeBlocked) {
        for (const other of rooms) {
          if (reasons.get(other.id) || other.type !== room.type || room.size + other.size > 3 || !touching(room, other)) continue;
          const destination = mergedRoom(room, other);
          if (mergeNeighbor(destination, rooms, new Set([room.id, other.id]))) continue;
          const otherRoom = entries.get(other.id).room;
          const blocked = mergeStateReason(entry.room, otherRoom) || capacityReason([entry.room, otherRoom], destination);
          if (blocked) blockedMerge ||= blocked;
          else mergeTargets.push(other.id);
        }
      }
      const mergeReason = mergeBlocked || reason || (mergeTargets.length ? "" : blockedMerge);
      const blockedUpgrade = upgradeReason(entry, {...room, level:room.level + 1}, save, current);
      return [room.id, {canMerge:mergeTargets.length > 0, canRemove:!removeReason, editReason:reason,
        mergeTargets, removeReason, mergeReason, canUpgrade:!blockedUpgrade, upgradeReason:blockedUpgrade}];
    }));
    return {rooms, terrain, buildOptions:ultraciteTerrain ? feverBuildOptions : buildOptions, roomEdits,
      ...(seasonal && {seasonal:true}), ...(ultraciteTerrain && {ultraciteTerrain:true})};
  }

  function checkPlacement({row, col, width}, terrain, grid) {
    requireValid(Number.isInteger(row) && row >= 0 && row < planner.rows &&
      Number.isInteger(col) && col >= 0 && col + width <= planner.cols,
      "The destination would extend beyond the vault grid.");
    requireValid(!grid.robotCounts.get(row), "Choose a destination floor with no assigned robot.");
    requireValid(!terrain.some(tile => tile.row === row && tile.col >= col && tile.col < col + width),
      "The destination overlaps rocks or reserved terrain.");
  }

  function checkOverlap({row, col, width}, rooms, excluded) {
    requireValid(!rooms.some(other => !excluded.has(other.id) && other.row === row &&
      other.col < col + width && other.col + other.width > col), "The destination overlaps another room.");
  }

  function checkReachable(vault, grid, destinationId, removedId, disconnectMessage, ultraciteTerrain = false) {
    const newGrid = roomGeometry(vault, ultraciteTerrain ? seasonalDepositCells(vault) : undefined);
    const reachable = new Set([...newGrid.reachable].map(entry => entry.room.deserializeID));
    requireValid(destinationId === null || reachable.has(destinationId),
      "Connect the destination to the vault entrance through existing rooms or elevators.");
    requireValid([...grid.reachable].every(({room}) => room.deserializeID === removedId || reachable.has(room.deserializeID)),
      disconnectMessage);
  }

  function prepare(save, roomId, row, col) {
    const {rooms, terrain, grid, seasonal, ultraciteTerrain} = layout(save);
    const source = rooms.find(room => room.id === roomId);
    requireValid(source, "Select a room in the current vault.");
    requireValid(source.movable, source.reason);
    requireValid(row !== source.row || col !== source.col, "Choose a different location for this room.");
    const destination = {...source, row, col};
    const excluded = new Set([roomId]);
    checkPlacement(destination, terrain, grid);
    checkOverlap(destination, rooms, excluded);
    requireValid(!mergeNeighbor(destination, rooms, excluded),
      "The destination would touch a room it can merge with. Choose another location.");
    const placement = grid.entries.find(({room}) => room.deserializeID === roomId);

    const before = codec.stringify(save);
    const next = codec.parse(before);
    Object.assign(next.vault.rooms[placement.index], {row, col});
    checkReachable(next.vault, grid, roomId, null,
      "This move would disconnect another room from the vault entrance.", ultraciteTerrain);
    return withRoomCapacity({before, after:codec.stringify(next), source, destination}, save, [placement.room], seasonal);
  }

  function prepareBuild(save, plan) {
    const {rooms, terrain, grid, ultraciteTerrain} = layout(save);
    const option = (ultraciteTerrain ? feverBuildOptions : buildOptions).find(item => item.type === plan?.type);
    requireValid(option, "Select a supported room type to build.");
    const {type, row, col, size, level} = plan;
    const seasonalRoom = ultraciteTerrain ? seasonalRooms.get(type) : undefined;
    requireValid(Number.isInteger(size) && size >= option.minSize && size <= option.maxSize &&
      Number.isInteger(level) && level >= 1 && level <= (seasonalRoom ? option.maxLevel : planner.catalog[type].maxLevel),
      "Choose a supported room size and upgrade level.");
    if (!seasonalRoom) {
      const levelReason = roomFactory.buildLevelReason(type, level);
      requireValid(!levelReason, levelReason);
      requireValid(type !== "overseer" || !rooms.some(room => room.type === "Overseer"),
        roomFactory.duplicateOfficeMessage);
    }
    requireValid(save.vault.emergencyData?.active === false, "Resolve the vault incident in the game before building rooms.");
    const counter = save.constructMgr?.roomDeserializeID;
    requireValid(integer(save.constructMgr, "roomDeserializeID", 0, Number.MAX_SAFE_INTEGER - 1) &&
      save.vault.rooms.every(room => room.deserializeID <= counter) && !referencedRooms(save).has(counter + 1),
      "The vault has an invalid or conflicting room ID counter.");
    const resources = save.vault.storage?.resources;
    requireValid(record(resources) && Object.keys(resources).length > 0, "The vault resource ledger is unavailable.");
    const room = roomFactory.createRoom({type, row, col, size, level}, counter + 1, Object.keys(resources), seasonalRoom);
    const mine = type === "ultracite-mine";
    const moveReason = mine ? mineMoveReason : editableClass(room.type, ultraciteTerrain) ? "" : "Moves support " + movableRoomTypes;
    const destination = describe(room, seasonalRoom ? size * 3 : planner.width(plan), moveReason);
    const excluded = new Set();
    const buildTerrain = mine ? readTerrain(save.vault, []) : terrain;
    checkPlacement(destination, buildTerrain, grid);
    const deposit = mine ? mineDepositIndex(save.vault, destination) : -1;
    checkOverlap(destination, rooms, excluded);
    requireValid(!mergeNeighbor(destination, rooms, excluded),
      "The destination would touch a room it can merge with. Choose another location.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    next.constructMgr.roomDeserializeID = room.deserializeID;
    if (mine) next.vault.ultracite.splice(deposit, 1);
    next.vault.rooms.push(room);
    checkReachable(next.vault, grid, room.deserializeID, null, "This build would disconnect another room.", ultraciteTerrain);
    return {before, after:codec.stringify(next), destination, ...(mine && {depositsUsed:1})};
  }

  function selectEditable(layout, id, references, action) {
    const source = layout.rooms.find(room => room.id === id);
    requireValid(source, "Select a room in the current vault.");
    const mergeBlocked = action === "merge" && mergeBlockReason(source.type, layout.ultraciteTerrain);
    requireValid(!mergeBlocked, mergeBlocked);
    const entry = layout.grid.entries.find(({room}) => room.deserializeID === id);
    const reason = editReason(entry.room, source, references, layout.ultraciteTerrain);
    requireValid(!reason, reason);
    return {source, entry};
  }

  function prepareMerge(save, roomId, otherId) {
    const current = layout(save);
    const references = referencedRooms(save);
    const {source, entry} = selectEditable(current, roomId, references, "merge");
    const {source:other, entry:partner} = selectEditable(current, otherId, references, "merge");
    requireValid(source.type === other.type && touching(source, other),
      "Choose an adjacent room of the same type on this floor.");
    requireValid(source.size + other.size <= 3, "A merged room can have at most three units.");
    const mergeReason = mergeStateReason(entry.room, partner.room);
    requireValid(!mergeReason, mergeReason);
    const destination = mergedRoom(source, other);
    requireValid(!mergeNeighbor(destination, current.rooms, new Set([roomId, otherId])),
      "The result would touch another room it can merge with.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    Object.assign(next.vault.rooms[entry.index], {col:destination.col, mergeLevel:destination.size, level:destination.level});
    next.vault.rooms.splice(partner.index, 1);
    checkReachable(next.vault, current.grid, roomId, otherId, "This merge would disconnect another room from the vault entrance.",
      current.ultraciteTerrain);
    return withRoomCapacity({before, after:codec.stringify(next), source, destination, other},
      save, [entry.room, partner.room], current.seasonal);
  }

  function prepareRemove(save, roomId) {
    const current = layout(save);
    const {source, entry} = selectEditable(current, roomId, referencedRooms(save), "remove");
    if (entry.room.type === "Overseer") {
      const reason = officeRemovalReason(save);
      requireValid(!reason, reason);
    }
    const before = codec.stringify(save);
    const next = codec.parse(before);
    next.vault.rooms.splice(entry.index, 1);
    checkReachable(next.vault, current.grid, null, roomId, "This removal would disconnect another room from the vault entrance.",
      current.ultraciteTerrain);
    return withRoomCapacity({before, after:codec.stringify(next), source}, save, [entry.room], current.seasonal);
  }

  function prepareUpgrade(save, roomId) {
    const current = layout(save);
    const source = current.rooms.find(room => room.id === roomId);
    requireValid(source, "Select a room in the current vault.");
    const entry = current.grid.entries.find(({room}) => room.deserializeID === roomId);
    const destination = {...source, level:source.level + 1};
    const reason = upgradeReason(entry, destination, save, current);
    requireValid(!reason, reason);

    // Loading the saved level rebuilds capacity and production stats. The room's ID, task and roster still apply.
    const before = codec.stringify(save);
    const next = codec.parse(before);
    next.vault.rooms[entry.index].level = destination.level;
    return {before, after:codec.stringify(next), source, destination};
  }

  return Object.freeze({inspect, prepare, prepareBuild, prepareMerge, prepareRemove, prepareUpgrade});
}));
