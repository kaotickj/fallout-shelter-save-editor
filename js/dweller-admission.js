/* Prepare room assignments without writing to the working save. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = (codec, overseerOps) => factory(codec, overseerOps, require("./vault-room-capacity.js")(codec));
  } else {
    root.dwellerAdmission = factory(root.saveJSON, root.overseerOps, root.vaultRoomCapacity);
  }
}(typeof globalThis === "object" ? globalThis : this, function (codec, overseerOps, roomCapacity) {
  "use strict";

  const specialIndices = Object.entries({Strength: 1, Perception: 2, Endurance: 3, Intelligence: 5, Agility: 6});
  // Steam 2.7.0 RoomInfo production-stat assignments.
  const production = new Map([
    ["Geothermal", {name: "Power Generator", stat: "Strength"}],
    ["Energy2", {name: "Nuclear Reactor", stat: "Strength"}],
    ["WaterPlant", {name: "Water Treatment", stat: "Perception"}],
    ["Water2", {name: "Water Purification", stat: "Perception"}],
    ["NukaCola", {name: "Nuka-Cola Bottler", stat: "Endurance"}],
    ["MedBay", {name: "Medbay", stat: "Intelligence"}],
    ["ScienceLab", {name: "Science Lab", stat: "Intelligence"}],
    ["Cafeteria", {name: "Diner", stat: "Agility"}],
    ["Hydroponic", {name: "Garden", stat: "Agility"}]
  ]);
  const unavailableFlags = ["pregnant", "babyReady", "wasTemporarilyAssigned",
    "WillGoToWasteland", "WillBeEvicted", "IsEvictedWaitingForFollowers"];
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

  function collectIds(list, roster, label, field) {
    check(Array.isArray(list), "The " + label + " list is unavailable.");
    const ids = new Set();
    for (const [index, item] of list.entries()) {
      const owner = field ? item : list;
      const key = field || index;
      check(integer(owner, key, 0, 32767) && roster.has(owner[key]) && !ids.has(owner[key]),
        "The " + label + " list contains an unknown or duplicate dweller ID.");
      ids.add(owner[key]);
    }
    return ids;
  }

  function scanVault(save, operation, modes = ["Normal"]) {
    const vault = save?.vault;
    check(typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0" &&
      modes.includes(vault?.VaultMode) && [save.seasonId, vault.seasonId].every(id => id == null || id === ""),
      operation + " supports " + modes.join(" and ") + " vaults saved by Fallout Shelter 2.7.0.");
    check(vault.emergencyData?.active === false, "Finish the vault incident in the game before changing room assignments.");
    const arrivals = overseerOps.eligibleWaiting(save);
    const roster = new Map();
    for (const dweller of save.dwellers.dwellers) {
      const id = dweller.serializeId;
      check(integer(dweller, "serializeId", 0, 32767) && !roster.has(id) &&
        (!own(dweller, "IsEvictedWaitingForFollowers") || typeof dweller.IsEvictedWaitingForFollowers === "boolean"),
        "The roster contains an unsupported dweller ID or eviction record.");
      roster.set(id, dweller);
    }
    const away = new Set();
    for (const team of vault.wasteland.teams) {
      for (const id of collectIds(team.dwellers, roster, "expedition")) away.add(id);
    }
    const queued = new Set();
    const queue = save.dwellerSpawner.dwellersWaiting;
    for (const entry of queue) {
      if (["MrHandy", 2, "2"].includes(entry.charType) && !own(entry, "dwellerId")) continue;
      check(["Dweller", 1, "1"].includes(entry.charType) && integer(entry, "dwellerId", 0, 32767) &&
        roster.has(entry.dwellerId) && !queued.has(entry.dwellerId) && !own(entry, "serializeId") &&
        (!own(entry, "newDweller") || typeof entry.newDweller === "boolean"),
        "The entrance queue contains an unknown or duplicate dweller reference.");
      queued.add(entry.dwellerId);
    }

    const rooms = [], quarters = [], memberships = new Map(), unavailable = new Set(), roomIds = new Set();
    check(Array.isArray(vault.rooms) && vault.rooms.every(record), "The vault's rooms could not be read.");
    for (const room of vault.rooms) {
      const id = room.deserializeID;
      check(integer(room, "deserializeID", 0, Number.MAX_SAFE_INTEGER) && !roomIds.has(id),
        "The vault contains an invalid or duplicate room ID.");
      roomIds.add(id);
      const workers = collectIds(room.dwellers, roster, "room occupant");
      const deceased = collectIds(room.deadDwellers, roster, "deceased resident");
      for (const member of workers) memberships.set(member, memberships.has(member) ? null : id);
      for (const member of deceased) unavailable.add(member);
      if (room.type === "LivingQuarters") {
        quarters.push(room);
        for (const child of collectIds(room.children, roster, "childhood", "dwellerID")) unavailable.add(child);
      }
      const destination = production.get(room.type);
      if (!destination || room.power !== true || !["Idle", "Working"].includes(room.currentStateName)) continue;
      check(integer(room, "level", 1, 3) && integer(room, "mergeLevel", 1, 3) &&
        integer(room, "row", 0, Number.MAX_SAFE_INTEGER) && integer(room, "col", 0, Number.MAX_SAFE_INTEGER),
        "A production room has an unsupported level, width or position.");
      const capacity = room.mergeLevel * 2; // Steam 2.7.0 ProductionLevel m_maxDwellerCount at all three levels.
      check(workers.size <= capacity, "A production room already exceeds its worker capacity.");
      rooms.push({id, name: destination.name, row: room.row, col: room.col, stat: destination.stat,
        capacity, occupancy: workers.size, remaining: capacity - workers.size});
    }
    rooms.sort((a, b) => a.row - b.row || a.col - b.col || a.id - b.id);
    return {rooms, quarters, roster, memberships, unavailable, arrivals, queued, away};
  }

  function ordinaryResident(dweller) {
    return record(dweller.health) && Number.isFinite(dweller.health.healthValue) && dweller.health.healthValue > 0 &&
      (!own(dweller.health, "permaDeath") || dweller.health.permaDeath === false) && !own(dweller, "equippedPet") &&
      (!own(dweller, "savedRoom") || integer(dweller, "savedRoom", -1, -1)) &&
      unavailableFlags.every(flag => !own(dweller, flag) || dweller[flag] === false);
  }

  function describeResident(dweller) {
    const attributes = dweller.stats?.stats;
    if (!Array.isArray(attributes) || attributes.length !== 8 ||
        !specialIndices.every(([, index]) => integer(attributes[index], "value", 1, 10))) return null;
    const stats = Object.fromEntries(specialIndices.map(([stat, index]) => [stat, attributes[index].value]));
    const name = [dweller.name, dweller.lastName].filter(part => typeof part === "string" && part.trim()).join(" ");
    const id = dweller.serializeId;
    return {id, name: name || "Dweller " + id, stats};
  }

  function inspectArrivals(save, operation, modes) {
    const {rooms, quarters, roster, memberships, unavailable, arrivals, queued, away} = scanVault(save, operation, modes);
    const capacity = roomCapacity.livingCapacity(quarters);
    const population = roomCapacity.countPopulation(roster, queued, away);
    const people = [];
    for (const {id, dweller} of arrivals) {
      if (memberships.has(id) || unavailable.has(id) || !ordinaryResident(dweller)) continue;
      const person = describeResident(dweller);
      if (person) people.push(person);
    }
    return {people, rooms, population, capacity, remaining: Math.max(0, capacity - population)};
  }

  function inspect(save) {
    return inspectArrivals(save, "Admit to room");
  }

  function inspectStarter(save) {
    return inspectArrivals(save, "Starting dweller assignments", ["Normal", "Survival"]);
  }

  function addRoomReferences(save, unavailable) {
    function add(list, field, label, sentinel) {
      if (list === undefined) return;
      check(Array.isArray(list), "The " + label + " list is unavailable.");
      for (const [index, item] of list.entries()) {
        const owner = field ? item : list;
        const key = field || index;
        check(integer(owner, key, 0, 32767) || integer(owner, key, sentinel, sentinel),
          "The " + label + " list contains an unsupported dweller reference.");
        if (owner[key] >= 0) unavailable.add(owner[key]);
      }
    }
    for (const room of save.vault.rooms) {
      if (room.type === "LivingQuarters") {
        add(room.partners, "m", "partnership", -1);
        add(room.partners, "f", "partnership", -1);
      }
      add(room.slots, "dwellerID", "training slot", -2);
      add(room.dwellerWithPendingCompleteTraining, null, "pending training", -1);
    }
  }

  function roomHappiness(save, unavailable) {
    const manager = save.happinessManager;
    check(manager === undefined || record(manager), "The saved happiness records are unavailable.");
    const matchingRoom = new Set();
    for (const [key, events] of Object.entries(manager || {})) {
      const entry = /^(room|dweller)(\d+)$/.exec(key);
      if (!entry) continue;
      check(Array.isArray(events) && events.every(event => integer(event, "type", -32768, 32767)),
        "A saved happiness event has an unsupported format.");
      if (entry[1] === "dweller" && events.some(event => event.type === 2)) matchingRoom.add(Number(entry[2]));
      if (entry[1] !== "room") continue;
      // Room happiness can retain the ID of the resident who created the effect.
      for (const event of events) {
        if (!own(event, "dc")) continue;
        check(integer(event, "dc", -1, 32767), "A room happiness event has an unsupported creator ID.");
        if (event.dc >= 0) unavailable.add(event.dc);
      }
    }
    return matchingRoom;
  }

  function inspectMoves(save) {
    const {rooms, roster, memberships, unavailable, queued, away} = scanVault(save, "Move to room");
    const roomIds = new Set(rooms.map(room => room.id));
    addRoomReferences(save, unavailable);
    const matchingRoom = roomHappiness(save, unavailable);
    const people = [];
    for (const [id, dweller] of roster) {
      const roomId = memberships.get(id);
      if (!roomIds.has(roomId) || queued.has(id) || away.has(id) || unavailable.has(id) ||
          !ordinaryResident(dweller) || !integer(dweller.experience, "currentLevel", 1, 50) ||
          own(dweller, "dwellerRoom") || own(dweller, "dwellerPosition")) continue;
      const person = describeResident(dweller);
      if (person) people.push({...person, roomId, hasRoomHappiness: matchingRoom.has(id)});
    }
    return {people, rooms};
  }

  function matchSpecial(people, rooms) {
    const groups = [...new Set(rooms.map(room => room.stat))].map(stat => rooms
      .filter(room => room.stat === stat).flatMap(room => Array(room.remaining).fill(room)).slice(0, people.length));
    check(groups.reduce((total, slots) => total + slots.length, 0) >= people.length,
      "The supported rooms do not have enough open worker slots for the selection.");
    const order = new Map(rooms.map((room, index) => [room.id, index]));
    const cache = new Map();
    function findBest(index, used) {
      if (index === people.length) return {score: 0, destinations: []};
      const key = used.join(",");
      if (cache.has(key)) return cache.get(key);
      const choices = groups.map((slots, group) => ({room: slots[used[group]], group}))
        .filter(choice => choice.room).sort((a, b) => order.get(a.room.id) - order.get(b.room.id));
      let best = null;
      for (const {room, group} of choices) {
        const next = used.slice();
        next[group]++;
        const suffix = findBest(index + 1, next);
        const score = people[index].stats[room.stat] + suffix.score;
        if (!best || score > best.score) best = {score, destinations: [room, ...suffix.destinations]};
      }
      cache.set(key, best);
      return best;
    }
    return findBest(0, groups.map(() => 0)).destinations;
  }

  function inspectStaffing(save) {
    const {rooms, quarters, roster, memberships, unavailable, arrivals, queued, away} = scanVault(save, "Auto-staff");
    addRoomReferences(save, unavailable);
    for (const id of roomHappiness(save, unavailable)) unavailable.add(id);
    const capacity = roomCapacity.livingCapacity(quarters);
    const population = roomCapacity.countPopulation(roster, queued, away);
    const eligible = (id, dweller) => !memberships.has(id) && !unavailable.has(id) && !away.has(id) &&
      ordinaryResident(dweller) && integer(dweller.experience, "currentLevel", 1, 50) &&
      !own(dweller, "dwellerRoom") && !own(dweller, "dwellerPosition");
    const people = [];
    for (const [id, dweller] of roster) {
      if (queued.has(id) || !eligible(id, dweller)) continue;
      const person = describeResident(dweller);
      if (person) people.push({...person, waiting: false});
    }
    for (const {id, dweller} of arrivals) {
      if (!eligible(id, dweller)) continue;
      const person = describeResident(dweller);
      if (person) people.push({...person, waiting: true});
    }
    return {people, rooms: rooms.filter(room => room.remaining), population, capacity, remaining: Math.max(0, capacity - population)};
  }

  function staffingMatches(people, rooms, vacancies) {
    const groups = new Map();
    for (const room of rooms) {
      if (!groups.has(room.stat)) groups.set(room.stat, {stat: room.stat, slots: [], node: []});
      const slots = groups.get(room.stat).slots;
      for (let count = 0; count < room.remaining && slots.length < people.length; count++) slots.push(room);
    }
    const source = [], waiting = [], sink = [];
    const candidates = people.map(person => ({person, node: []}));

    function connect(from, to, capacity, cost) {
      const forward = {to, capacity, cost};
      const reverse = {to: from, capacity: 0, cost: -cost, reverse: forward};
      forward.reverse = reverse;
      from.push(forward);
      to.push(reverse);
      return forward;
    }

    // Send one dweller per path. Reverse edges let a later match free an earlier
    // slot, so filling the most spots takes priority over the combined SPECIAL.
    const scoreWeight = people.length + 1;
    connect(source, waiting, vacancies, 0);
    for (const candidate of candidates) {
      const {person, node} = candidate;
      connect(person.waiting ? waiting : source, node, 1, person.waiting ? 1 : 0);
      candidate.choices = [...groups.values()].map(group => ({
        group, edge: connect(node, group.node, 1, -person.stats[group.stat] * scoreWeight)
      }));
    }
    for (const group of groups.values()) connect(group.node, sink, group.slots.length, 0);

    function fillNextSlot() {
      const distance = new Map([[source, 0]]);
      const previous = new Map();
      const queue = [source];
      const queued = new Set(queue);
      for (let index = 0; index < queue.length; index++) {
        const node = queue[index];
        queued.delete(node);
        for (const edge of node) {
          const cost = distance.get(node) + edge.cost;
          if (!edge.capacity || cost >= (distance.get(edge.to) ?? Infinity)) continue;
          previous.set(edge.to, edge);
          distance.set(edge.to, cost);
          if (!queued.has(edge.to)) {
            queued.add(edge.to);
            queue.push(edge.to);
          }
        }
      }
      if (!previous.has(sink)) return false;
      for (let node = sink; node !== source;) {
        const edge = previous.get(node);
        edge.capacity--;
        edge.reverse.capacity++;
        node = edge.reverse.to;
      }
      return true;
    }

    while (fillNextSlot()) {
      // Continue until capacity or eligible dwellers run out.
    }
    const matches = [];
    for (const {person, choices} of candidates) {
      const choice = choices.find(row => row.edge.reverse.capacity);
      if (choice) matches.push({person, room: choice.group.slots.shift()});
    }
    return matches;
  }

  function applyAssignments(save, matches) {
    const before = codec.stringify(save);
    const next = codec.parse(before);
    const admitted = new Set(matches.filter(({person}) => person.waiting).map(({person}) => person.id));
    if (admitted.size) {
      next.dwellerSpawner.dwellersWaiting = next.dwellerSpawner.dwellersWaiting.filter(entry => !admitted.has(entry.dwellerId));
    }
    const nextRooms = new Map(next.vault.rooms.map(room => [room.deserializeID, room]));
    const assignments = matches.map(({person, room}) => {
      nextRooms.get(room.id).dwellers.push(person.id);
      return {id: person.id, name: person.name, roomId: room.id, roomName: room.name,
        stat: room.stat, score: person.stats[room.stat]};
    });
    return {before, after: codec.stringify(next), assignments};
  }

  function prepareStaffing(save, roomId = null) {
    const {people, rooms, population, capacity, remaining} = inspectStaffing(save);
    const destinations = roomId === null ? rooms : rooms.filter(room => room.id === roomId);
    check(destinations.length, "Choose a supported production room with open worker slots.");
    // A Normal vault supports up to 200 residents and ten entrance positions.
    check(people.length <= 210, "The eligible roster exceeds the supported vault and entrance limits.");
    const matches = staffingMatches(people, destinations, remaining);
    check(matches.length, "There are no eligible dwellers or the vault is full for waiting recruits.");
    const admitted = matches.filter(({person}) => person.waiting).length;
    return {...applyAssignments(save, matches), population, capacity, admitted};
  }

  function prepare(save, ids, request) {
    check(Array.isArray(ids) && ids.length > 0, "Select at least one waiting dweller.");
    check(ids.length <= 10 && new Set(ids).size === ids.length, "Select up to ten distinct waiting dwellers.");
    check(request?.mode === "room" || request?.mode === "special", "Choose a room or match dwellers by SPECIAL.");
    const {people, rooms, population, capacity, remaining} = inspect(save);
    const selected = new Set(ids);
    const recruits = people.filter(person => selected.has(person.id));
    check(recruits.length === selected.size, "A selected dweller is unavailable for admission to a room.");
    check(recruits.length <= remaining, "The vault does not have enough population capacity for the selection.");
    let destinations;
    if (request.mode === "room") {
      const room = rooms.find(room => room.id === request.roomId);
      check(room, "Choose a supported production room.");
      check(recruits.length <= room.remaining, "The chosen room does not have enough open worker slots.");
      destinations = recruits.map(() => room);
    } else {
      destinations = matchSpecial(recruits, rooms);
    }

    const matches = recruits.map((person, index) => ({person: {...person, waiting: true}, room: destinations[index]}));
    return {...applyAssignments(save, matches), population, capacity};
  }

  function prepareMove(save, ids, roomId) {
    check(Array.isArray(ids) && ids.length > 0, "Select at least one dweller to move.");
    const selected = new Set(ids);
    check(selected.size === ids.length, "Select distinct dwellers to move.");
    const {people, rooms} = inspectMoves(save);
    const roomById = new Map(rooms.map(room => [room.id, room]));
    const destination = roomById.get(roomId);
    check(destination, "Choose a supported destination room.");
    const movers = people.filter(person => selected.has(person.id));
    check(movers.length === selected.size, "A selected dweller is unavailable to move.");
    check(movers.every(person => person.roomId !== roomId), "A selected dweller already works in the destination room.");
    check(movers.length <= destination.remaining, "The destination room does not have enough open worker slots.");
    check(movers.every(person => !person.hasRoomHappiness || roomById.get(person.roomId).stat === destination.stat),
      "A selected dweller has a saved happiness effect tied to a different room SPECIAL.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    const nextRooms = new Map(next.vault.rooms.map(room => [room.deserializeID, room]));
    const sources = new Set(movers.map(person => person.roomId));
    for (const sourceId of sources) {
      const source = nextRooms.get(sourceId);
      source.dwellers = source.dwellers.filter(id => !selected.has(id));
    }
    nextRooms.get(roomId).dwellers.push(...movers.map(person => person.id));
    const assignments = movers.map(person => ({id: person.id, name: person.name, fromRoomId: person.roomId,
      roomId, stat: destination.stat, score: person.stats[destination.stat]}));
    return {before, after: codec.stringify(next), assignments};
  }

  return {inspect, inspectStarter, prepare, inspectMoves, prepareMove, inspectStaffing, prepareStaffing};
}));
