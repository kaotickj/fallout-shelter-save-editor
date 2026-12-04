/* Compile a layout into a new Normal vault using the exact save codec. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.newVault = factory(root.vaultPlan, root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (planner, codec) {
  "use strict";

  const supported = {
    elevator: {type:"Elevator", class:"Utility"},
    living: {type:"LivingQuarters", class:"Facility"},
    power: {type:"Geothermal", class:"Production"},
    diner: {type:"Cafeteria", class:"Production"},
    water: {type:"WaterPlant", class:"Production"}
  };
  const starterTypes = {Entrance:"entrance", Elevator:"elevator"};
  const epochTicks = 621355968000000000n;
  const location = room => "floor " + (room.row + 1) + ", column " + (room.col + 1);
  const placementKey = room => room.type + ":" + room.row + ":" + room.col;
  const tileKey = (row, col) => row * planner.cols + col;

  function requireValid(condition, message) {
    if (!condition) throw new Error(message);
  }

  function starter(text) {
    const save = codec.parse(text);
    requireValid(save?.appVersion?.trim() === "2.7.0" && save.vault?.VaultMode === "Normal" &&
      save.seasonId === "" && save.deviceName === "" && save.vault.rooms.length === 5,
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

  function additionsFor(plan, save) {
    requireValid(!planner.validate(plan).disconnected.length, "Connect every room to the entrance before exporting.");
    const native = planFromStarter(save).rooms;
    const fixed = new Set(native.map(placementKey));
    const placed = new Set(plan.rooms.map(placementKey));
    requireValid(native.every(room => placed.has(placementKey(room))),
      "Keep the three starter elevators at column 10 on floors 1, 2, and 3. Load starter layout to restore them.");

    const blocked = new Set([...save.vault.rocks, ...save.vault.ultracite].map(tile => tileKey(tile.r, tile.c)));
    // The three cells to the left of the entrance represent the exterior.
    for (let col = 0; col < 3; col++) blocked.add(tileKey(0, col));
    const rooms = plan.rooms.filter(room => !fixed.has(placementKey(room)));
    const starts = new Set(rooms.map(placementKey));
    for (const room of rooms) {
      const label = planner.catalog[room.type].label + " at " + location(room);
      requireValid(Object.hasOwn(supported, room.type), label + " is available in blueprints only.");
      requireValid(room.size === 1 && room.level === 1, label + " must be size 1 and level 1 for playable export.");
      const width = planner.width(room);
      for (let col = room.col; col < room.col + width; col++) {
        requireValid(!blocked.has(tileKey(room.row, col)),
          label + " crosses rock or reserved terrain at " + location({row:room.row, col}) + ".");
      }
      if (room.type !== "elevator") {
        const right = placementKey({type:room.type, row:room.row, col:room.col + width});
        requireValid(!starts.has(right), label + " touches a room of the same type. Separate them before exporting.");
      }
    }
    return rooms.sort((a, b) => a.row - b.row || a.col - b.col);
  }

  function createRoom(room, id, resourceKeys) {
    const kind = supported[room.type];
    const record = {
      emergencyDone:false, type:kind.type, class:kind.class, mergeLevel:1,
      row:room.row, col:room.col, power:true, roomHealth:{damageValue:0, initialValue:0},
      mrHandyList:[], rushTask:-1, level:1, dwellers:[], deadDwellers:[],
      currentStateName:"Idle", currentState:{}, deserializeID:id, assignedDecoration:"",
      roomVisibility:false, roomOutline:false
    };
    if (kind.class === "Production") {
      const empty = () => Object.fromEntries(resourceKeys.map(key => [key, 0]));
      record.storage = {resources:empty(), bonus:empty()};
      record.numberOfProductionCycle = 0;
      record.ExperienceRewardIsDirty = false;
    } else if (room.type === "living") {
      record.partners = [];
      record.children = [];
    } else {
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

  function compile(text, plan, {vaultNumber, slot, date = new Date()}) {
    requireValid(typeof vaultNumber === "string" && /^[0-9]{3}$/.test(vaultNumber), "Enter a three-digit vault number.");
    requireValid(/^[123]$/.test(String(slot)), "Choose a Normal vault slot from 1 to 3.");
    const save = starter(text);
    const additions = additionsFor(plan, save);
    const resources = Object.keys(save.vault.storage.resources);
    for (const room of additions) {
      const id = ++save.constructMgr.roomDeserializeID;
      save.vault.rooms.push(createRoom(room, id, resources));
    }
    save.vault.VaultName = vaultNumber;
    rebaseClock(save, date);
    return {filename:"Vault" + slot + ".sav", save};
  }

  return Object.freeze({
    starterPlan: text => planFromStarter(starter(text)),
    compile
  });
}));
