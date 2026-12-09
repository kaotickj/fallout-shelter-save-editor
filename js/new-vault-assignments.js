/* Resolve New Vault crew choices against the generated room and entrance records. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.newVaultAssignments = factory(root.dwellerAdmission);
}(typeof globalThis === "object" ? globalThis : this, function (admission) {
  "use strict";

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  function inspect(save, roomsByPlanId) {
    const report = admission.inspectStarter(save);
    const bySaveId = new Map(report.rooms.map(room => [room.id, room]));
    const compiledRooms = new Set(save.vault.rooms);
    const mappedRooms = new Set();
    const rooms = [];
    for (const [id, room] of roomsByPlanId) {
      check(compiledRooms.has(room) && !mappedRooms.has(room), "The compiled room references could not be verified.");
      mappedRooms.add(room);
      const eligible = bySaveId.get(room.deserializeID);
      if (eligible) rooms.push({...eligible, id});
    }
    return {...report, rooms};
  }

  function apply(save, roomsByPlanId, assignments) {
    check(Array.isArray(assignments), "Starting dweller assignments must be a list.");
    if (!assignments.length) return;

    const {people, rooms, remaining} = inspect(save, roomsByPlanId);
    const peopleById = new Map(people.map(person => [person.id, person]));
    const roomOptions = new Map(rooms.map(room => [room.id, room]));
    const destinations = new Map();
    const reserved = new Map();
    for (const assignment of assignments) {
      const {dwellerId, roomId} = assignment || {};
      const person = peopleById.get(dwellerId);
      check(person, "Choose a starting dweller who is waiting at the entrance.");
      check(!destinations.has(dwellerId), "Assign each starting dweller to at most one room.");
      const room = roomOptions.get(roomId);
      check(room, "Choose an eligible production room for " + person.name + ".");
      const count = (reserved.get(roomId) || 0) + 1;
      check(count <= room.remaining, room.name + " on floor " + (room.row + 1) + ", column " + (room.col + 1) +
        " does not have enough worker slots.");
      reserved.set(roomId, count);
      destinations.set(dwellerId, roomsByPlanId.get(roomId));
    }
    check(destinations.size <= remaining, "Add Living Quarters for the assigned starting dwellers.");

    // Room membership is authoritative on load. The game initializes workplaces and tasks.
    save.dwellerSpawner.dwellersWaiting = save.dwellerSpawner.dwellersWaiting.filter(entry => !destinations.has(entry.dwellerId));
    for (const person of people) {
      const room = destinations.get(person.id);
      if (room) room.dwellers.push(person.id);
    }
  }

  return Object.freeze({inspect, apply});
}));
