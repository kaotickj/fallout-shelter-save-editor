/* Selected standard Mr. Handy deletion. No expedition, queue or reward edits. */
var handyOps = (function () {
  "use strict";
  var own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  var object = function (value) { return !!value && typeof value === "object" && !Array.isArray(value); };
  var actorKeys = ["characterType", "actorDataId", "serializeId", "name", "canCollect", "willGoToWasteland",
    "equipment", "health", "death", "savedRoom", "MrHandyVariantID"];
  function pointer(path, key) { return path + "/" + String(key).replace(/~/g, "~0").replace(/\//g, "~1"); }
  function keys(value, expected) {
    if (!object(value)) return false;
    var actual = Object.keys(value).filter(function (key) { return key !== "$$hashKey"; });
    return actual.length === expected.length && expected.every(function (key) { return own(value, key); });
  }
  function integer(parent, key, minimum) {
    return parent && own(parent, key) && Number.isSafeInteger(parent[key]) && parent[key] >= minimum &&
      saveJSON.numberToken(parent, key) === String(parent[key]);
  }
  function exactZero(parent, key) {
    return typeof parent[key] === "number" && parent[key] === 0 &&
      /^-?0(?:\.0+)?(?:[eE][+-]?\d+)?$/.test(saveJSON.numberToken(parent, key));
  }

  function analyze(save, actorIndex) {
    var report = {selected:false, eligible:false, actor:null, state:"Unknown", room:null, issues:[], references:[]};
    var data, before, actor, actorPath = pointer("/dwellers/actors", actorIndex), roomReferences = [];
    var recognized = new Set(), issueKeys = new Set(), inWasteland = false, waiting = false;
    function issue(code, message, path) {
      var key = code + " " + path;
      if (!issueKeys.has(key)) { issueKeys.add(key); report.issues.push({code:code, message:message, path:path}); }
    }
    function reference(kind, path, description) { report.references.push({kind:kind, path:path, description:description}); }
    try {
      before = saveJSON.stringify(save);
      data = saveJSON.parse(before);
    } catch (error) {
      issue("save-json", "The current save cannot be preserved exactly: " + error.message, "");
      return {report:report};
    }
    if (!object(data)) {
      issue("save-shape", "Open a supported vault save before selecting a Mr. Handy.", "");
      return {report:report};
    }
    if (typeof data.appVersion !== "string" || data.appVersion.trim() !== "2.7.0")
      issue("unsupported-version", "Deletion currently supports saves reporting game version 2.7.0.", "/appVersion");
    // The game can combine this legacy registry with dwellers.actors on load.
    // Do not infer identity uniqueness or remove records from a mixed registry.
    if (object(data.dwellers) && own(data.dwellers, "mrHandys"))
      issue("legacy-actor-registry", "This save contains a legacy Mr. Handy registry. Resave a copy in the game and recheck deletion availability; do not remove the legacy field by hand.", "/dwellers/mrHandys");
    var actors = data.dwellers && data.dwellers.actors;
    if (!Array.isArray(actors) || !Number.isSafeInteger(actorIndex) || actorIndex < 0 || actorIndex >= actors.length || !object(actors[actorIndex])) {
      issue("selection", "Select an existing actor record from this vault.", "/dwellers/actors");
      return {report:report};
    }
    actor = actors[actorIndex];
    var validId = integer(actor, "serializeId", 0), id = validId ? actor.serializeId : null;
    report.selected = true;
    report.actor = {index:actorIndex, id:id, name:typeof actor.name === "string" ? actor.name : null,
      variant:typeof actor.MrHandyVariantID === "string" ? actor.MrHandyVariantID : null,
      health:typeof actor.health === "number" && Number.isFinite(actor.health) ? actor.health : null};
    if (!keys(actor, actorKeys)) issue("actor-shape", "This actor has missing or unrecognized fields. Its lifecycle is unsupported.", actorPath);
    if (!validId) issue("actor-id", "The selected actor needs a canonical, nonnegative safe integer ID.", pointer(actorPath, "serializeId"));
    actors.forEach(function (entry, index) {
      var path = pointer("/dwellers/actors", index);
      if (!object(entry) || !integer(entry, "serializeId", 0))
        issue("actor-id", "Every actor ID must be an unambiguous canonical integer before deletion.", pointer(path, "serializeId"));
      else if (validId && index !== actorIndex && entry.serializeId === id)
        issue("duplicate-actor-id", "Another actor has the selected ID. Deletion cannot identify one robot safely.", pointer(path, "serializeId"));
    });
    if (actor.characterType !== 2 || actor.actorDataId !== null || actor.MrHandyVariantID !== "MrHandy")
      issue("actor-type", "Deletion supports the standard Mr. Handy only; special actors and variants are read-only.", actorPath);
    if (typeof actor.name !== "string" || typeof actor.canCollect !== "boolean")
      issue("actor-fields", "The selected robot has unsupported name or collection fields.", actorPath);
    if (typeof actor.health !== "number" || !Number.isFinite(actor.health) || actor.health <= 0 || actor.death !== false)
      issue("actor-health", "Destroyed robots and unsupported health states cannot be deleted by this operation.", pointer(actorPath, "health"));
    if (actor.willGoToWasteland !== false)
      issue("actor-transit", "The robot must not be transitioning to the wasteland.", pointer(actorPath, "willGoToWasteland"));

    function emptyArray(value, path) {
      if (!Array.isArray(value) || value.length !== 0)
        issue("equipment-nonempty", "Robot equipment must contain only the supported empty collections.", path);
    }
    var equipment = actor.equipment, equipmentPath = pointer(actorPath, "equipment");
    if (!keys(equipment, ["storage", "inventory", "dwellers", "mrHandyList", "questClues", "collectedThemes"])) {
      issue("equipment-shape", "The robot has unrecognized equipment fields; deletion could discard unsupported contents.", equipmentPath);
    } else {
      if (!keys(equipment.storage, ["resources", "bonus"]))
        issue("equipment-shape", "The robot's resource storage shape is unsupported.", pointer(equipmentPath, "storage"));
      else ["resources", "bonus"].forEach(function (key) {
        var ledger = equipment.storage[key], path = pointer(pointer(equipmentPath, "storage"), key);
        if (!object(ledger)) issue("equipment-shape", "Robot resources must be an object of exact zero values.", path);
        else Object.keys(ledger).forEach(function (resource) {
          if (resource !== "$$hashKey" && !exactZero(ledger, resource))
            issue("equipment-resources", "The robot carries a resource or unsupported resource value. Collect its contents in game first.", pointer(path, resource));
        });
      });
      if (!keys(equipment.inventory, ["items"])) issue("equipment-shape", "The robot's inventory shape is unsupported.", pointer(equipmentPath, "inventory"));
      else emptyArray(equipment.inventory.items, equipmentPath + "/inventory/items");
      ["dwellers", "mrHandyList", "questClues"].forEach(function (key) { emptyArray(equipment[key], pointer(equipmentPath, key)); });
      if (!keys(equipment.collectedThemes, ["themeList"])) issue("equipment-shape", "The robot's collected-theme shape is unsupported.", pointer(equipmentPath, "collectedThemes"));
      else emptyArray(equipment.collectedThemes.themeList, equipmentPath + "/collectedThemes/themeList");
    }

    function referenceArray(list, path, kind, matched) {
      recognized.add(path);
      if (!Array.isArray(list)) {
        issue("reference-shape", "A robot-reference list is missing or malformed; deletion is blocked.", path);
        return;
      }
      list.forEach(function (value, index) {
        var itemPath = pointer(path, index);
        if (!integer(list, index, 0)) issue("reference-id", "Robot-reference lists must use canonical, nonnegative safe integer IDs.", itemPath);
        else if (validId && value === id) matched(itemPath, index, kind);
      });
    }
    var rooms = data.vault && data.vault.rooms;
    if (!Array.isArray(rooms)) issue("room-list", "The vault room list is unsupported.", "/vault/rooms");
    else rooms.forEach(function (room, index) {
      var path = pointer("/vault/rooms", index);
      if (!object(room)) { issue("room-record", "A room record is malformed.", path); return; }
      if (!integer(room, "deserializeID", 0)) issue("room-id", "Room IDs must be canonical, nonnegative safe integers.", pointer(path, "deserializeID"));
      referenceArray(room.mrHandyList, pointer(path, "mrHandyList"), "room", function (itemPath, referenceIndex) {
        reference("room", itemPath, "Assigned robot reference in this room.");
        roomReferences.push({roomIndex:index, referenceIndex:referenceIndex, path:itemPath});
      });
    });
    if (roomReferences.length !== 1)
      issue("room-reference-count", "Deletion requires exactly one room assignment. Unassigned or multiply referenced robots are unsupported.", "/vault/rooms");
    else {
      var placement = roomReferences[0], room = rooms[placement.roomIndex], roomPath = pointer("/vault/rooms", placement.roomIndex);
      report.room = {index:placement.roomIndex, id:integer(room, "deserializeID", 0) ? room.deserializeID : null,
        row:integer(room, "row", 0) ? room.row : null};
      if (!integer(room, "row", 0)) issue("room-row", "The assigned room needs a valid, nonnegative floor row.", pointer(roomPath, "row"));
      if (rooms.filter(function (entry) { return object(entry) && entry.deserializeID === room.deserializeID; }).length !== 1)
        issue("duplicate-room-id", "The assigned room ID is not unique.", pointer(roomPath, "deserializeID"));
      if (!integer(actor, "savedRoom", 0) || actor.savedRoom !== room.deserializeID)
        issue("saved-room", "The robot's saved room and its room assignment do not agree.", pointer(actorPath, "savedRoom"));
    }

    var teams = data.vault && data.vault.wasteland && data.vault.wasteland.teams;
    if (!Array.isArray(teams)) issue("team-list", "The expedition list is missing or unsupported.", "/vault/wasteland/teams");
    else teams.forEach(function (team, index) {
      var path = pointer("/vault/wasteland/teams", index);
      if (!object(team)) { issue("team-record", "An expedition record is malformed.", path); return; }
      referenceArray(team.actors, pointer(path, "actors"), "expedition", function (itemPath) {
        inWasteland = true;
        reference("expedition", itemPath, "Robot is referenced by an expedition.");
        issue("expedition-reference", "Return this robot and collect the expedition in game before deletion.", itemPath);
      });
    });
    var queue = data.dwellerSpawner && data.dwellerSpawner.dwellersWaiting;
    if (!Array.isArray(queue)) issue("queue-list", "The entrance waiting queue is missing or unsupported.", "/dwellerSpawner/dwellersWaiting");
    else queue.forEach(function (entry, index) {
      var path = pointer("/dwellerSpawner/dwellersWaiting", index);
      if (!object(entry) || (entry.charType !== "Dweller" && entry.charType !== "MrHandy")) {
        issue("queue-entry", "An entrance record has an unknown character type.", path); return;
      }
      var robot = entry.charType === "MrHandy", key = robot ? "serializeId" : "dwellerId", alternate = robot ? "dwellerId" : "serializeId";
      if (!integer(entry, key, 0) || own(entry, alternate)) {
        issue("queue-entry", "An entrance record has an ambiguous or malformed character reference.", path); return;
      }
      if (robot && validId && entry.serializeId === id) {
        waiting = true;
        reference("waiting", pointer(path, key), "Robot is referenced by the entrance queue.");
        issue("queue-reference", "Accept and assign the waiting robot in game before deletion.", pointer(path, key));
      }
    });

    // Search only named reference fields, including fields in unknown nested
    // equipment, actors and dwellers. Ordinary dweller IDs are a separate
    // namespace and may equal the selected robot ID; never sweep all numbers.
    function scan(value, path) {
      if (!value || typeof value !== "object") return;
      Object.keys(value).forEach(function (key) {
        if (key === "$$hashKey") return;
        var child = value[key], childPath = pointer(path, key);
        var namedReference = key === "mrHandyList" || key === "mrhandy" || key === "FollowedID" ||
          key === "actors" && childPath !== "/dwellers/actors";
        if (!recognized.has(childPath) && namedReference) {
          function found(itemPath) {
            if (path.indexOf("/vault/wasteland/teams/") === 0) inWasteland = true;
            reference("other", itemPath, "Additional robot reference outside the supported room assignment.");
            issue("other-reference", "The selected robot is referenced outside its supported room assignment.", itemPath);
          }
          if (Array.isArray(child) && key !== "FollowedID") referenceArray(child, childPath, "other", found);
          else if (key !== "mrHandyList" && key !== "actors" && integer(value, key, -1)) {
            if (validId && child === id) found(childPath);
          } else issue("reference-shape", "An additional named robot reference has an unsupported shape.", childPath);
        }
        scan(child, childPath);
      });
    }
    scan(data, "");
    report.state = actor.characterType !== 2 || actor.actorDataId !== null || actor.MrHandyVariantID !== "MrHandy" ? "Unsupported actor" :
      actor.death === true || typeof actor.health === "number" && actor.health <= 0 ? "Destroyed" :
      inWasteland ? "In wasteland" : waiting ? "Waiting at entrance" : actor.willGoToWasteland === true ? "In transit" :
      roomReferences.length === 1 ? "Assigned" : roomReferences.length === 0 ? "Unassigned" : "Unknown";
    report.eligible = report.issues.length === 0;
    return {report:report, before:before, data:data, placement:roomReferences[0]};
  }

  function inspect(save, actorIndex) { return analyze(save, actorIndex).report; }
  function prepareDelete(save, actorIndex) {
    var checked = analyze(save, actorIndex), report = checked.report;
    if (!report.eligible) throw Error(report.issues.map(function (issue) { return issue.message; }).join(" "));
    var copy = checked.data, placement = checked.placement;
    var removed = copy.dwellers.actors.splice(actorIndex, 1)[0];
    var removedReference = copy.vault.rooms[placement.roomIndex].mrHandyList.splice(placement.referenceIndex, 1)[0];
    var after = saveJSON.stringify(copy), restored = saveJSON.parse(after);
    // Reinsert at the exact old positions. The removed object retains its own
    // numeric metadata; the edited reference array was checked to be canonical.
    restored.dwellers.actors.splice(actorIndex, 0, removed);
    restored.vault.rooms[placement.roomIndex].mrHandyList.splice(placement.referenceIndex, 0, removedReference);
    if (saveJSON.stringify(restored) !== checked.before) throw Error("Deletion changed data outside the selected actor and room reference.");
    return {before:checked.before, after:after, actor:report.actor, state:report.state, room:report.room,
      changes:[{kind:"actor", path:pointer("/dwellers/actors", actorIndex), description:"Remove the selected standard Mr. Handy record."},
        {kind:"room-reference", path:placement.path, description:"Remove its one room assignment reference."}],
      counts:{actors:1, roomReferences:1}};
  }
  return {inspect:inspect, prepareDelete:prepareDelete};
})();
