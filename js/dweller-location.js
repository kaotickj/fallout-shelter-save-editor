/* Resolve roster labels from saved entrance, expedition and room membership. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.dwellerLocation = factory();
}(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const groups = Object.freeze([
    "Assigned room", "In vault", "At entrance", "Exploring", "Returning", "Quest expedition", "Other expedition", "Leaving vault", "Deceased", "Conflicting records"
  ]);
  const list = value => Array.isArray(value) ? value : [];
  const teamGroups = new Map([
    ["Exploring", "Exploring"], ["ReturningToVault", "Returning"], ["ReturnedToVault", "At entrance"],
    ["WaitingForQuest", "Quest expedition"], ["GoingToQuest", "Quest expedition"], ["ReachedQuest", "Quest expedition"],
    ["WaitingOnSurpriseQuest", "Quest expedition"], ["ResumingSurpriseQuest", "Quest expedition"],
    ["LeavingVault", "Leaving vault"], ["Dead", "Deceased"], ["DeadOnQuest", "Deceased"]
  ]);

  function memberships(records) {
    const byResident = new Map();
    for (const record of records) {
      for (const id of new Set(list(record?.dwellers))) {
        byResident.set(id, byResident.has(id) ? null : record);
      }
    }
    return byResident;
  }

  function inspect(save) {
    const people = list(save?.dwellers?.dwellers);
    const teams = memberships(list(save?.vault?.wasteland?.teams));
    const rooms = memberships(list(save?.vault?.rooms));
    const waiting = new Set(list(save?.dwellerSpawner?.dwellersWaiting)
      .filter(entry => ["Dweller", 1, "1"].includes(entry?.charType)).map(entry => entry.dwellerId));
    const result = new Map();
    for (const dweller of people) {
      if (!Number.isInteger(dweller?.serializeId)) continue;
      const id = dweller.serializeId;
      const team = teams.get(id);
      const room = rooms.get(id);
      let status = "In vault", detail = "";
      if (result.has(id) || team === null || room === null) status = "Conflicting records";
      else if (dweller.health?.permaDeath === true || dweller.health?.healthValue === 0) status = "Deceased";
      else if (dweller.IsEvictedWaitingForFollowers === true) status = "Leaving vault";
      else if (team) status = teamGroups.get(team.status) || "Other expedition";
      else if (waiting.has(id)) status = "At entrance";
      else if (room) {
        status = "Assigned room";
        if (Number.isInteger(room.row) && room.row >= 0 && Number.isInteger(room.col) && room.col >= 0)
          detail = "Floor " + (room.row + 1) + ", column " + (room.col + 1);
      }
      result.set(id, {status, detail});
    }
    return result;
  }

  return Object.freeze({inspect, groups});
}));
